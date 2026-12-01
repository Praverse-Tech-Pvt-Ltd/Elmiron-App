/* eslint-disable @typescript-eslint/no-non-null-assertion -- a parsed fixture is asserted present by the line before */
import { describe, expect, it } from 'vitest';
import { checkCourse, countQuizzes } from '../scripts/load-course.mjs';

/**
 * `BE-W223` — the `:::quiz` block of a course file. Pure: no database, no network. Every refusal is by
 * code and line, before anything is written, like the rest of the course file.
 */
const codes = (problems: { code: string }[]): string[] => problems.map((p) => p.code);
const COURSE = (body: string) => `---\ncourse: Real course\nmarket: any\n---\n${body}`;

const GOOD_LESSON_QUIZ = [
  ':::quiz lesson Check yourself',
  '? What does BPS stand for?',
  '+ Bladder pain syndrome',
  '- Benign prostate syndrome',
  '> BPS is bladder pain syndrome.',
  ':::',
].join('\n');

describe('BE-W223 — a quiz block in a course file', () => {
  it('reads a lesson quiz, takes it out of the lesson text, and defaults the revisit lesson to its own', () => {
    const { course, problems } = checkCourse(
      COURSE(`## M\n### Lesson one\nThe text.\n\n${GOOD_LESSON_QUIZ}\n\nMore text.`),
    );
    expect(problems).toEqual([]);
    const lesson = course.modules[0]!.lessons[0]!;
    expect(lesson.body).toBe('The text.\n\n\n\nMore text.'.replace(/\n{3,}/u, '\n\n\n'));
    expect(lesson.body).not.toContain('BPS');
    expect(lesson.quiz?.kind).toBe('lesson');
    expect(lesson.quiz?.title).toBe('Check yourself');
    expect(lesson.quiz?.passPercent).toBe(80);
    const q = lesson.quiz!.questions[0]!;
    expect(q.prompt).toBe('What does BPS stand for?');
    expect(q.options).toEqual([
      { label: 'Bladder pain syndrome', correct: true },
      { label: 'Benign prostate syndrome', correct: false },
    ]);
    expect(q.explanation).toBe('BPS is bladder pain syndrome.');
    expect(q.lessonTitle).toBe('Lesson one');
  });

  it('reads a module quiz and a final quiz, a pass mark, a revisit lesson, and a multi-line question and explanation', () => {
    const { course, problems } = checkCourse(
      COURSE(
        [
          '## M one',
          '### A',
          'text a',
          '### B',
          'text b',
          ':::quiz module Module one check',
          'pass: 60',
          '? Which is right,',
          'considering the whole lesson?',
          '- wrong',
          '+ right',
          '- also wrong',
          '> First line.',
          'Second line.',
          '@ b',
          ':::',
          '## M two',
          '### C',
          'text c',
          ':::quiz final',
          '? One?',
          '+ yes',
          '- no',
          '> Yes.',
          '@ A',
          ':::',
        ].join('\n'),
      ),
    );
    expect(problems).toEqual([]);
    const mod = course.modules[0]!.quiz!;
    expect(mod.passPercent).toBe(60);
    expect(mod.questions[0]!.prompt).toBe('Which is right, considering the whole lesson?');
    expect(mod.questions[0]!.explanation).toBe('First line. Second line.');
    // The revisit title is normalised to the lesson's own spelling.
    expect(mod.questions[0]!.lessonTitle).toBe('B');
    expect(course.finalQuiz!.title).toBe('Final check');
    expect(course.finalQuiz!.questions[0]!.lessonTitle).toBe('A');
    expect(countQuizzes(course)).toEqual({ quizzes: 2, questions: 2 });
    // Module text is untouched by the block.
    expect(course.modules[0]!.lessons[1]!.body).toBe('text b');
  });

  it.each([
    ['no correct option', '? Q?\n- a\n- b\n> why', 'question_needs_one_correct'],
    ['two correct options', '? Q?\n+ a\n+ b\n> why', 'question_multiple_correct'],
    ['one option', '? Q?\n+ a\n> why', 'question_needs_two_options'],
    ['no explanation', '? Q?\n+ a\n- b', 'question_no_explanation'],
    ['two same options', '? Q?\n+ a\n- A\n> why', 'question_duplicate_option'],
    [
      'seven options',
      `? Q?\n+ a\n${['b', 'c', 'd', 'e', 'f', 'g'].map((x) => `- ${x}`).join('\n')}\n> why`,
      'question_too_many_options',
    ],
    ['an empty question', '?\n+ a\n- b\n> why', 'question_empty'],
    ['a pass mark of 0', 'pass: 0\n? Q?\n+ a\n- b\n> why', 'quiz_bad_pass'],
    ['a pass mark of 101', 'pass: 101\n? Q?\n+ a\n- b\n> why', 'quiz_bad_pass'],
    ['an unknown lesson to revisit', '? Q?\n+ a\n- b\n> why\n@ Nope', 'quiz_unknown_lesson'],
    ['no questions', 'pass: 70', 'quiz_no_questions'],
    ['stray text before a question', 'hello there\n? Q?\n+ a\n- b\n> why', 'quiz_stray_text'],
  ])('refuses %s', (_name, inner, code) => {
    const { problems } = checkCourse(COURSE(`## M\n### L\ntext\n:::quiz lesson\n${inner}\n:::`));
    expect(codes(problems)).toEqual([code]);
  });

  it('refuses a bad kind, a lesson quiz outside a lesson, a module quiz before any module, and duplicates', () => {
    expect(
      codes(
        checkCourse(COURSE('## M\n### L\ntext\n:::quiz exam\n? Q?\n+ a\n- b\n> w\n:::')).problems,
      ),
    ).toEqual(['quiz_bad_kind']);
    expect(codes(checkCourse(COURSE(`## M\n${GOOD_LESSON_QUIZ}\n### L\ntext`)).problems)).toEqual([
      'quiz_outside_lesson',
    ]);
    expect(
      codes(
        checkCourse(COURSE(`:::quiz module\n? Q?\n+ a\n- b\n> w\n:::\n## M\n### L\ntext`)).problems,
      ),
    ).toContain('quiz_outside_module');
    expect(
      codes(
        checkCourse(COURSE(`## M\n### L\ntext\n${GOOD_LESSON_QUIZ}\n${GOOD_LESSON_QUIZ}`)).problems,
      ),
    ).toEqual(['quiz_duplicate']);
    const twoFinals = ':::quiz final\n? Q?\n+ a\n- b\n> w\n:::';
    expect(
      codes(checkCourse(COURSE(`## M\n### L\ntext\n${twoFinals}\n${twoFinals}`)).problems),
    ).toEqual(['quiz_duplicate']);
  });

  it('refuses a block that is never closed, at a heading and at the end of the file', () => {
    expect(
      codes(
        checkCourse(
          COURSE('## M\n### L\ntext\n:::quiz lesson\n? Q?\n+ a\n- b\n> w\n### Next\nmore'),
        ).problems,
      ),
    ).toEqual(['quiz_unclosed']);
    expect(
      codes(checkCourse(COURSE('## M\n### L\ntext\n:::quiz lesson\n? Q?\n+ a\n- b\n> w')).problems),
    ).toEqual(['quiz_unclosed']);
  });

  it('a lesson that names its revisit lesson twice titled the same is ambiguous', () => {
    const { problems } = checkCourse(
      COURSE(
        '## M1\n### Same\ntext\n## M2\n### Same\ntext\n:::quiz final\n? Q?\n+ a\n- b\n> w\n@ Same\n:::',
      ),
    );
    expect(codes(problems)).toEqual(['quiz_ambiguous_lesson']);
  });

  it('a course with no quiz block is exactly as before', () => {
    const { course, problems } = checkCourse(COURSE('## M\n### L\nminutes: 4\nplain text'));
    expect(problems).toEqual([]);
    expect(course.modules[0]!.lessons[0]!.quiz).toBeUndefined();
    expect(course.finalQuiz).toBeUndefined();
    expect(countQuizzes(course)).toEqual({ quizzes: 0, questions: 0 });
  });
});
