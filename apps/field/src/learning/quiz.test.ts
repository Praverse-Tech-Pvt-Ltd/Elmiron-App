import { describe, expect, it } from 'vitest';
import { LiveRequestError } from '../live-rest';
import type { LiveConnection } from '../live-rest';
import { createLiveLearningBackend } from './live';
import type { OutlineRows, QuizDetail, QuizSummary } from './live';
import { summariseAttempt } from './quiz';
import { outlineSections, quizRow } from './view';

/**
 * `FE-W221` — the quiz layer's pure parts and its reads, with no phone and no server: the lists a
 * finished quiz hands back, the rows the outline draws, and the live backend against a fake `fetch`.
 */
const ID = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const summary = (over: Partial<QuizSummary> = {}): QuizSummary => ({
  id: 'q1',
  kind: 'module',
  moduleId: 'm1',
  lessonId: null,
  title: 'Module check',
  passPercent: 80,
  questionCount: 5,
  best: null,
  ...over,
});

describe('quizRow', () => {
  it('says the size and the pass mark, and nothing about a result that does not exist', () => {
    expect(quizRow(summary()).detail).toBe('5 questions · pass mark 80%');
    expect(quizRow(summary({ questionCount: 1 })).detail).toBe('1 question · pass mark 80%');
  });

  it('adds the best finished attempt, worded by whether it passed', () => {
    expect(quizRow(summary({ best: { percent: 100, passed: true } })).detail).toBe(
      '5 questions · pass mark 80% · Passed with 100%',
    );
    expect(quizRow(summary({ best: { percent: 60, passed: false } })).detail).toBe(
      '5 questions · pass mark 80% · Best so far 60%',
    );
  });
});

describe('the outline with quizzes', () => {
  const rows = (quizzes?: readonly QuizSummary[]): OutlineRows => ({
    modules: [
      { id: 'm1', position: 1, title: 'One' },
      { id: 'm2', position: 2, title: 'Two' },
    ],
    lessons: [{ id: 'l1', moduleId: 'm1', position: 1, title: 'A', estimatedMinutes: 5 }],
    completedLessonIds: new Set<string>(),
    ...(quizzes === undefined ? {} : { quizzes }),
  });

  it('puts a module quiz under its module and the final check apart', () => {
    const out = outlineSections(
      rows([
        summary({ id: 'qm', moduleId: 'm2' }),
        summary({ id: 'qf', kind: 'final', moduleId: null, title: 'Final check' }),
        summary({ id: 'ql', kind: 'lesson', moduleId: null, lessonId: 'l1' }),
      ]),
    );
    expect(out.sections.map((s) => s.quiz?.id ?? null)).toEqual([null, 'qm']);
    expect(out.finalQuiz?.id).toBe('qf');
  });

  it('a quiz with no questions is not offered, and a server with no quizzes changes nothing', () => {
    expect(outlineSections(rows([summary({ questionCount: 0 })])).sections[0]?.quiz).toBeNull();
    const out = outlineSections(rows());
    expect(out.finalQuiz).toBeNull();
    expect(out.sections.every((s) => s.quiz === null)).toBe(true);
  });
});

describe('summariseAttempt', () => {
  const quiz: Pick<QuizDetail, 'questions'> = {
    questions: [
      { id: 'a', position: 1, prompt: 'A?', lessonId: 'l1', lessonTitle: 'Anatomy', options: [] },
      { id: 'b', position: 2, prompt: 'B?', lessonId: 'l1', lessonTitle: 'Anatomy', options: [] },
      { id: 'c', position: 3, prompt: 'C?', lessonId: 'l2', lessonTitle: 'Drugs', options: [] },
      { id: 'd', position: 4, prompt: 'D?', lessonId: 'l2', lessonTitle: 'Drugs', options: [] },
      { id: 'e', position: 5, prompt: 'E?', lessonId: null, lessonTitle: null, options: [] },
    ],
  };

  it('a lesson with every question right is a strength; a lesson with a miss is to revisit', () => {
    const out = summariseAttempt(quiz, [
      { questionId: 'a', correct: true },
      { questionId: 'b', correct: true },
      { questionId: 'c', correct: true },
      { questionId: 'd', correct: false },
      { questionId: 'e', correct: false },
    ]);
    expect(out.strengths.map((l) => l.title)).toEqual(['Anatomy']);
    expect(out.revisit).toEqual([{ lessonId: 'l2', title: 'Drugs', missed: 1, total: 2 }]);
  });

  it('says nothing of a lesson whose questions were not answered', () => {
    const out = summariseAttempt(quiz, [{ questionId: 'a', correct: true }]);
    expect(out.strengths.map((l) => l.lessonId)).toEqual(['l1']);
    expect(out.revisit).toEqual([]);
  });

  it('orders the lessons to revisit by how much was missed', () => {
    const out = summariseAttempt(quiz, [
      { questionId: 'a', correct: false },
      { questionId: 'c', correct: false },
      { questionId: 'd', correct: false },
    ]);
    expect(out.revisit.map((l) => l.lessonId)).toEqual(['l2', 'l1']);
  });
});

describe('the live quiz reads', () => {
  const connection = (
    handle: (url: string, init: RequestInit | undefined) => { status: number; body: unknown },
  ): { c: LiveConnection; urls: string[] } => {
    const urls: string[] = [];
    const fake = ((input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      urls.push(url);
      const { status, body } = handle(url, init);
      return Promise.resolve(new Response(JSON.stringify(body), { status }));
    }) as typeof fetch;
    return {
      c: {
        baseUrl: 'https://x.test',
        apiKey: 'k',
        accessToken: () => Promise.resolve('t'),
        fetch: fake,
      },
      urls,
    };
  };

  it('reads a quiz in position order, with its options and the lesson each question tests', async () => {
    const { c } = connection(() => ({
      status: 200,
      body: [
        {
          id: 'q1',
          course_version_id: 'v1',
          kind: 'lesson',
          title: 'Check yourself',
          pass_percent: 80,
          quiz_questions: [
            {
              id: 'b',
              position: 2,
              prompt: 'Second?',
              lesson_id: 'l1',
              lessons: { title: 'Anatomy' },
              quiz_options: [],
            },
            {
              id: 'a',
              position: 1,
              prompt: 'First?',
              lesson_id: 'l1',
              lessons: { title: 'Anatomy' },
              quiz_options: [
                { id: 'o2', position: 2, label: 'No' },
                { id: 'o1', position: 1, label: 'Yes' },
              ],
            },
          ],
        },
      ],
    }));
    const quiz = await createLiveLearningBackend(c).quiz('q1');
    expect(quiz?.questions.map((q) => q.id)).toEqual(['a', 'b']);
    expect(quiz?.questions[0]?.options.map((o) => o.label)).toEqual(['Yes', 'No']);
    expect(quiz?.questions[0]?.lessonTitle).toBe('Anatomy');
    // The read never asks for the answer key.
    expect(JSON.stringify(quiz)).not.toMatch(/correct|explanation/u);
  });

  it('a quiz the rep cannot read is null, not an error', async () => {
    const { c } = connection(() => ({ status: 200, body: [] }));
    expect(await createLiveLearningBackend(c).quiz('nope')).toBeNull();
  });

  it('a lesson’s check carries the best finished attempt and the question count', async () => {
    const { c } = connection((url) =>
      url.includes('/quiz_attempts')
        ? {
            status: 200,
            body: [
              { quiz_id: 'q1', percent: 40, passed: false },
              { quiz_id: 'q1', percent: 100, passed: true },
            ],
          }
        : {
            status: 200,
            body: [
              {
                id: 'q1',
                kind: 'lesson',
                module_id: null,
                lesson_id: 'l1',
                title: 'Check yourself',
                pass_percent: 80,
                quiz_questions: [{ count: 3 }],
              },
            ],
          },
    );
    const check = await createLiveLearningBackend(c).lessonQuiz('l1', 'e1');
    expect(check).toMatchObject({
      id: 'q1',
      questionCount: 3,
      best: { percent: 100, passed: true },
    });
  });

  it('an older server without quizzes leaves the outline as it was', async () => {
    const { c } = connection((url) =>
      url.includes('/quizzes') || url.includes('/quiz_attempts')
        ? { status: 404, body: { code: '42P01', message: 'no table' } }
        : { status: 200, body: [] },
    );
    const outline = await createLiveLearningBackend(c).outline('v1', 'e1');
    expect(outline.quizzes).toEqual([]);
  });

  it('answering sends the five named arguments and returns the server’s verdict', async () => {
    let sent: unknown;
    const { c, urls } = connection((_url, init) => {
      sent = JSON.parse(typeof init?.body === 'string' ? init.body : '{}');
      return {
        status: 200,
        body: {
          attemptId: ID(1),
          quizId: ID(2),
          questionId: ID(3),
          chosenOptionId: ID(4),
          correct: false,
          correctOptionId: ID(5),
          explanation: 'Because.',
          lessonId: ID(6),
          answered: 1,
          total: 2,
          result: null,
        },
      };
    });
    const verdict = await createLiveLearningBackend(c).answerQuiz({
      enrolmentId: ID(9),
      quizId: ID(2),
      attemptId: null,
      questionId: ID(3),
      optionId: ID(4),
    });
    expect(urls[0]).toContain('/rest/v1/rpc/answer_quiz_question');
    expect(sent).toEqual({
      p_enrolment_id: ID(9),
      p_quiz_id: ID(2),
      p_attempt_id: null,
      p_question_id: ID(3),
      p_option_id: ID(4),
    });
    expect(verdict.correct).toBe(false);
    expect(verdict.correctOptionId).toBe(ID(5));
  });

  it('a refused answer throws, so the screen says it was not checked', async () => {
    const { c } = connection(() => ({ status: 403, body: { code: '42501', message: 'no' } }));
    await expect(
      createLiveLearningBackend(c).answerQuiz({
        enrolmentId: ID(9),
        quizId: ID(2),
        attemptId: null,
        questionId: ID(3),
        optionId: ID(4),
      }),
    ).rejects.toBeInstanceOf(LiveRequestError);
  });
});
