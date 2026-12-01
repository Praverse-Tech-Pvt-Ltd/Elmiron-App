import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Client } from 'pg';
import { AnswerQuizQuestionResponseSchema, QUIZ_RPC } from '@fieldforce/core';
import { inRolledBackTransaction, requireDatabase } from './db.js';
import { asOwner, asUser } from './auth.js';
import { seedFixtures } from './fixtures.js';
import type { FixtureUser, FixtureWorld } from './fixtures.js';

/**
 * `BE-W222` — LMS quizzes (`20261201000100_lms_quizzes.sql`).
 *
 * Four properties, each attacked from the side that would break it:
 *
 * 1. **The answer key is never the rep's.** It lives in its own table, admin-only; a rep reads the
 *    questions and options and learns right from wrong only by answering, one question at a time.
 * 2. **A published version's quizzes never change**, and a version cannot be published with a quiz
 *    that has no key — so a rep can never be asked a question the server cannot grade.
 * 3. **Scores are the rep's and the company admin's** (decision C27): a manager and another rep read
 *    no attempt, and a finished attempt is history — append-only, even for the owner.
 * 4. **A quiz never gates the course**: lessons complete and the course finishes without one.
 *
 * Every refusal has its positive control through the same path.
 */

const reachable = await requireDatabase();

let world: FixtureWorld;

beforeAll(async () => {
  if (!reachable) return;
  world = await seedFixtures();
}, 60_000);

const sqlstate = async (client: Client, sql: string, params: unknown[] = []) => {
  await client.query('savepoint probe');
  try {
    await client.query(sql, params);
    await client.query('release savepoint probe');
    return null;
  } catch (error) {
    await client.query('rollback to savepoint probe');
    return (error as { code?: string }).code ?? 'unknown';
  }
};

const rpc = async <T = Record<string, unknown>>(
  client: Client,
  fn: string,
  args: unknown[],
): Promise<T> => {
  const placeholders = args.map((_, i) => `$${String(i + 1)}`).join(', ');
  const r = await client.query<{ result: T }>(
    `select public.${fn}(${placeholders}) as result`,
    args,
  );
  return r.rows[0]?.result as T;
};

interface Built {
  versionId: string;
  moduleId: string;
  lessonIds: [string, string];
  quizId: string;
  questionIds: [string, string];
  /** options[q][0] is the right one for question q; [1] is wrong. */
  options: [[string, string], [string, string]];
}

/**
 * A draft course version with one module, two lessons and a module quiz of two questions — all as the
 * admin. With `keys: false` the answer keys are left out, to show publish refuses that.
 */
const draftWithQuiz = async (
  client: Client,
  admin: FixtureUser,
  opts: { keys?: boolean } = {},
): Promise<Built> => {
  await asUser(client, admin);
  const courseId = randomUUID();
  await client.query(`insert into public.courses (id, title) values ($1, 'Quiz probe course')`, [
    courseId,
  ]);
  const versionId = randomUUID();
  await client.query(
    `insert into public.course_versions (id, course_id, organisation_id, title)
     values ($1, $2, $3, 'Quiz probe version')`,
    [versionId, courseId, randomUUID()],
  );
  const moduleId = randomUUID();
  await client.query(
    `insert into public.course_modules (id, course_version_id, organisation_id, position, title)
     values ($1, $2, $3, 1, 'Module one')`,
    [moduleId, versionId, randomUUID()],
  );
  const lessonIds: [string, string] = [randomUUID(), randomUUID()];
  for (const [i, id] of lessonIds.entries()) {
    await client.query(
      `insert into public.lessons (id, module_id, course_version_id, organisation_id, position, title, body)
       values ($1, $2, $3, $4, $5, $6, 'Synthetic training text. Describes nobody.')`,
      [id, moduleId, versionId, randomUUID(), i + 1, `Lesson ${String(i + 1)}`],
    );
  }
  const quizId = randomUUID();
  const questionIds: [string, string] = [randomUUID(), randomUUID()];
  const options: Built['options'] = [
    [randomUUID(), randomUUID()],
    [randomUUID(), randomUUID()],
  ];
  await client.query(
    `insert into public.quizzes (id, course_version_id, kind, module_id, title)
     values ($1, $2, 'module', $3, 'Module check')`,
    [quizId, versionId, moduleId],
  );
  for (const [q, questionId] of questionIds.entries()) {
    await client.query(
      `insert into public.quiz_questions (id, quiz_id, position, prompt, lesson_id)
       values ($1, $2, $3, $4, $5)`,
      [questionId, quizId, q + 1, `Question ${String(q + 1)}?`, lessonIds[q]],
    );
    await client.query(
      `insert into public.quiz_options (id, question_id, position, label)
       values ($1, $3, 1, 'Right'), ($2, $3, 2, 'Wrong')`,
      [options[q]?.[0], options[q]?.[1], questionId],
    );
  }
  if (opts.keys !== false) {
    for (const [q, questionId] of questionIds.entries()) {
      await client.query(
        `insert into public.quiz_question_keys (question_id, correct_option_id, explanation)
         values ($1, $2, $3)`,
        [questionId, options[q]?.[0], `Because of lesson ${String(q + 1)}.`],
      );
    }
  }
  return { versionId, moduleId, lessonIds, quizId, questionIds, options };
};

const publishedWithQuiz = async (client: Client, admin: FixtureUser): Promise<Built> => {
  const built = await draftWithQuiz(client, admin);
  await rpc(client, 'publish_course_version', [built.versionId]);
  return built;
};

const enrol = async (client: Client, user: FixtureUser, versionId: string): Promise<string> => {
  await asUser(client, user);
  await rpc(client, 'start_course_version', [versionId]);
  const r = await client.query<{ id: string }>(
    `select id from public.course_enrolments where course_version_id = $1 and user_id = $2`,
    [versionId, user.id],
  );
  return r.rows[0]?.id ?? '';
};

const answer = (
  client: Client,
  enrolmentId: string,
  b: Built,
  attemptId: string | null,
  q: 0 | 1,
  option: 0 | 1,
) =>
  rpc(client, QUIZ_RPC.answerQuizQuestion, [
    enrolmentId,
    b.quizId,
    attemptId,
    b.questionIds[q],
    b.options[q][option],
  ]);

describe.skipIf(!reachable)('BE-W222 — authoring and publishing a quiz', () => {
  it('an admin writes a quiz in a draft; publishing is refused until every question has its key', async () => {
    await inRolledBackTransaction(async (client) => {
      const b = await draftWithQuiz(client, world.users.admin, { keys: false });
      await asUser(client, world.users.admin);
      expect(
        await sqlstate(client, 'select public.publish_course_version($1)', [b.versionId]),
      ).toBe('22023');
      // Positive control: the same version publishes once the keys are in.
      for (const [q, questionId] of b.questionIds.entries()) {
        await client.query(
          `insert into public.quiz_question_keys (question_id, correct_option_id, explanation)
           values ($1, $2, 'why')`,
          [questionId, b.options[q]?.[0]],
        );
      }
      const published = await rpc<{ status: string }>(client, 'publish_course_version', [
        b.versionId,
      ]);
      expect(published.status).toBe('published');
    });
  });

  it('a key must name an option of its own question, and a question tests a lesson of its own version', async () => {
    await inRolledBackTransaction(async (client) => {
      const b = await draftWithQuiz(client, world.users.admin, { keys: false });
      await asUser(client, world.users.admin);
      expect(
        await sqlstate(
          client,
          `insert into public.quiz_question_keys (question_id, correct_option_id, explanation)
           values ($1, $2, 'x')`,
          [b.questionIds[0], b.options[1][0]],
        ),
      ).toBe('23503');
      // Positive control: its own option is accepted.
      expect(
        await sqlstate(
          client,
          `insert into public.quiz_question_keys (question_id, correct_option_id, explanation)
           values ($1, $2, 'x')`,
          [b.questionIds[0], b.options[0][0]],
        ),
      ).toBeNull();

      // A lesson of ANOTHER version is not testable here.
      const other = await draftWithQuiz(client, world.users.admin);
      await asUser(client, world.users.admin);
      expect(
        await sqlstate(
          client,
          `insert into public.quiz_questions (quiz_id, position, prompt, lesson_id)
           values ($1, 3, 'x', $2)`,
          [b.quizId, other.lessonIds[0]],
        ),
      ).toBe('23514');
      expect(
        await sqlstate(
          client,
          `insert into public.quiz_questions (quiz_id, position, prompt, lesson_id)
           values ($1, 3, 'x', $2)`,
          [b.quizId, b.lessonIds[0]],
        ),
      ).toBeNull();
    });
  });

  it('a rep, a manager and another company write no quiz content', async () => {
    await inRolledBackTransaction(async (client) => {
      const b = await publishedWithQuiz(client, world.users.admin);
      for (const user of [world.users.puneMr, world.users.westManager, world.users.rivalAdmin]) {
        await asUser(client, user);
        expect(
          await sqlstate(
            client,
            `insert into public.quizzes (course_version_id, kind, module_id, title)
             values ($1, 'module', $2, 'x')`,
            [b.versionId, b.moduleId],
          ),
          user.email,
        ).toBe('42501');
      }
    });
  });

  it('once published, a version’s quizzes and keys are frozen — even for the admin', async () => {
    await inRolledBackTransaction(async (client) => {
      const b = await draftWithQuiz(client, world.users.admin);
      // Positive control: editable while a draft.
      await asUser(client, world.users.admin);
      expect(
        await sqlstate(
          client,
          `update public.quiz_question_keys set explanation = 'edited' where question_id = $1`,
          [b.questionIds[0]],
        ),
      ).toBeNull();
      await rpc(client, 'publish_course_version', [b.versionId]);
      await asUser(client, world.users.admin);
      expect(
        await sqlstate(
          client,
          `update public.quiz_question_keys set explanation = 'again' where question_id = $1`,
          [b.questionIds[0]],
        ),
      ).toBe('23514');
      expect(
        await sqlstate(
          client,
          `insert into public.quizzes (course_version_id, kind, title) values ($1, 'final', 'x')`,
          [b.versionId],
        ),
      ).toBe('23514');
    });
  });
});

describe.skipIf(!reachable)('BE-W222 — what a rep can and cannot read', () => {
  it('a rep reads a published quiz, its questions and options — and NO answer key', async () => {
    await inRolledBackTransaction(async (client) => {
      const b = await publishedWithQuiz(client, world.users.admin);
      await asUser(client, world.users.puneMr);
      const quizzes = await client.query(`select 1 from public.quizzes where id = $1`, [b.quizId]);
      const options = await client.query(
        `select 1 from public.quiz_options where question_id = $1`,
        [b.questionIds[0]],
      );
      const keys = await client.query(`select 1 from public.quiz_question_keys`);
      expect(quizzes.rowCount).toBe(1);
      expect(options.rowCount).toBe(2);
      expect(keys.rowCount).toBe(0);
      // The admin, by contrast, reads the key (positive control for the rule above).
      await asUser(client, world.users.admin);
      const adminKeys = await client.query(
        `select 1 from public.quiz_question_keys where question_id = $1`,
        [b.questionIds[0]],
      );
      expect(adminKeys.rowCount).toBe(1);
    });
  });

  it('a draft quiz is invisible to a rep', async () => {
    await inRolledBackTransaction(async (client) => {
      const b = await draftWithQuiz(client, world.users.admin);
      await asUser(client, world.users.puneMr);
      const r = await client.query(`select 1 from public.quizzes where id = $1`, [b.quizId]);
      expect(r.rowCount).toBe(0);
    });
  });

  it('another company reads nothing of it', async () => {
    await inRolledBackTransaction(async (client) => {
      const b = await publishedWithQuiz(client, world.users.admin);
      await asUser(client, world.users.rivalMr);
      for (const table of ['quizzes', 'quiz_questions', 'quiz_options']) {
        const r = await client.query(`select 1 from public.${table}`);
        expect(r.rowCount, table).toBe(0);
      }
      expect(b.quizId).toBeTruthy();
    });
  });
});

describe.skipIf(!reachable)('BE-W222 — answering', () => {
  it('the server grades one answer at a time, returns the key and the lesson, and finishes on the last', async () => {
    await inRolledBackTransaction(async (client) => {
      const b = await publishedWithQuiz(client, world.users.admin);
      const enrolmentId = await enrol(client, world.users.puneMr, b.versionId);
      await asUser(client, world.users.puneMr);

      const first = AnswerQuizQuestionResponseSchema.parse(
        await answer(client, enrolmentId, b, null, 0, 0),
      );
      expect(first).toMatchObject({
        correct: true,
        correctOptionId: b.options[0][0],
        explanation: 'Because of lesson 1.',
        lessonId: b.lessonIds[0],
        answered: 1,
        total: 2,
        result: null,
      });

      const last = AnswerQuizQuestionResponseSchema.parse(
        await answer(client, enrolmentId, b, first.attemptId, 1, 1),
      );
      expect(last.correct).toBe(false);
      expect(last.correctOptionId).toBe(b.options[1][0]);
      expect(last.result).toMatchObject({
        correctCount: 1,
        totalCount: 2,
        percent: 50,
        passPercent: 80,
        passed: false,
      });
    });
  });

  it('an answer is locked: the same answer again is a retry, a different one is refused', async () => {
    await inRolledBackTransaction(async (client) => {
      const b = await publishedWithQuiz(client, world.users.admin);
      const enrolmentId = await enrol(client, world.users.puneMr, b.versionId);
      await asUser(client, world.users.puneMr);
      const first = await answer(client, enrolmentId, b, null, 0, 0);
      const attemptId = first['attemptId'] as string;

      const again = await answer(client, enrolmentId, b, attemptId, 0, 0);
      expect(again).toMatchObject({ correct: true, answered: 1 });

      expect(
        await sqlstate(client, 'select public.answer_quiz_question($1,$2,$3,$4,$5)', [
          enrolmentId,
          b.quizId,
          attemptId,
          b.questionIds[0],
          b.options[0][1],
        ]),
      ).toBe('22023');
    });
  });

  it('an option of another question, and someone else’s enrolment, are refused', async () => {
    await inRolledBackTransaction(async (client) => {
      const b = await publishedWithQuiz(client, world.users.admin);
      const enrolmentId = await enrol(client, world.users.puneMr, b.versionId);
      await asUser(client, world.users.puneMr);
      expect(
        await sqlstate(client, 'select public.answer_quiz_question($1,$2,null,$3,$4)', [
          enrolmentId,
          b.quizId,
          b.questionIds[1],
          b.options[0][0],
        ]),
      ).toBe('22023');
      // Positive control: the right pairing is accepted.
      expect(
        await sqlstate(client, 'select public.answer_quiz_question($1,$2,null,$3,$4)', [
          enrolmentId,
          b.quizId,
          b.questionIds[1],
          b.options[1][0],
        ]),
      ).toBeNull();

      await asUser(client, world.users.nagpurMr);
      expect(
        await sqlstate(client, 'select public.answer_quiz_question($1,$2,null,$3,$4)', [
          enrolmentId,
          b.quizId,
          b.questionIds[0],
          b.options[0][0],
        ]),
      ).toBe('42501');
    });
  });

  it('a retry is a second attempt; both are kept, and the better can pass', async () => {
    await inRolledBackTransaction(async (client) => {
      const b = await publishedWithQuiz(client, world.users.admin);
      const enrolmentId = await enrol(client, world.users.puneMr, b.versionId);
      await asUser(client, world.users.puneMr);
      const a1 = await answer(client, enrolmentId, b, null, 0, 1);
      await answer(client, enrolmentId, b, a1['attemptId'] as string, 1, 1);
      const a2 = await answer(client, enrolmentId, b, null, 0, 0);
      const done = await answer(client, enrolmentId, b, a2['attemptId'] as string, 1, 0);
      expect(done['result']).toMatchObject({ percent: 100, passed: true });
      const kept = await client.query(
        `select 1 from public.quiz_attempts where finished_at is not null`,
      );
      expect(kept.rowCount).toBe(2);
    });
  });
});

describe.skipIf(!reachable)('BE-W222 — who sees a score, and history', () => {
  it('the rep and the company admin read an attempt; a manager, another rep and another company do not (C27)', async () => {
    await inRolledBackTransaction(async (client) => {
      const b = await publishedWithQuiz(client, world.users.admin);
      const enrolmentId = await enrol(client, world.users.puneMr, b.versionId);
      await asUser(client, world.users.puneMr);
      const first = await answer(client, enrolmentId, b, null, 0, 0);
      await answer(client, enrolmentId, b, first['attemptId'] as string, 1, 0);

      const count = async (user: FixtureUser, table: string): Promise<number> => {
        await asUser(client, user);
        return (await client.query(`select 1 from public.${table}`)).rowCount ?? 0;
      };
      for (const table of ['quiz_attempts', 'quiz_attempt_answers']) {
        expect(await count(world.users.puneMr, table), `rep ${table}`).toBeGreaterThan(0);
        expect(await count(world.users.admin, table), `admin ${table}`).toBeGreaterThan(0);
        expect(await count(world.users.westManager, table), `manager ${table}`).toBe(0);
        expect(await count(world.users.nagpurMr, table), `other rep ${table}`).toBe(0);
        expect(await count(world.users.rivalAdmin, table), `rival admin ${table}`).toBe(0);
      }
    });
  });

  it('a finished attempt is history: no role can rewrite it, and not even the owner', async () => {
    await inRolledBackTransaction(async (client) => {
      const b = await publishedWithQuiz(client, world.users.admin);
      const enrolmentId = await enrol(client, world.users.puneMr, b.versionId);
      await asUser(client, world.users.puneMr);
      const first = await answer(client, enrolmentId, b, null, 0, 0);
      await answer(client, enrolmentId, b, first['attemptId'] as string, 1, 0);

      expect(await sqlstate(client, `update public.quiz_attempts set percent = 0`)).toBe('42501');
      await asOwner(client, async () => {
        expect(await sqlstate(client, `update public.quiz_attempts set percent = 0`)).toBe('23514');
        expect(await sqlstate(client, `delete from public.quiz_attempt_answers`)).toBe('23514');
      });
    });
  });
});

describe.skipIf(!reachable)('BE-W222 — a quiz never gates the course', () => {
  it('every lesson completes and the course finishes without a quiz being taken', async () => {
    await inRolledBackTransaction(async (client) => {
      const b = await publishedWithQuiz(client, world.users.admin);
      const enrolmentId = await enrol(client, world.users.puneMr, b.versionId);
      await asUser(client, world.users.puneMr);
      await rpc(client, 'complete_lesson', [enrolmentId, b.lessonIds[0]]);
      const done = await rpc<{ courseCompletedAt: string | null }>(client, 'complete_lesson', [
        enrolmentId,
        b.lessonIds[1],
      ]);
      expect(done.courseCompletedAt).not.toBeNull();
    });
  });
});
