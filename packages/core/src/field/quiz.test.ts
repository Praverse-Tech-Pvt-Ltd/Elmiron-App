import { describe, expect, it } from 'vitest';
import {
  AnswerQuizQuestionRequestSchema,
  AnswerQuizQuestionResponseSchema,
  QUIZ_DEFAULT_PASS_PERCENT,
  QUIZ_RPC,
  QuizAttemptResultSchema,
  QuizOptionSchema,
  QuizQuestionSchema,
  QuizSchema,
} from './quiz.js';
import {
  CourseEnrolmentSchema,
  CourseSchema,
  CourseVersionSchema,
  LessonCompletionSchema,
  LessonSchema,
} from './lms.js';

const id = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const at = '2026-12-01T10:00:00.000Z';

describe('LMS quizzes (BE-W222)', () => {
  it('names its one RPC', () => {
    expect(QUIZ_RPC.answerQuizQuestion).toBe('answer_quiz_question');
    expect(QUIZ_DEFAULT_PASS_PERCENT).toBe(80);
  });

  it('parses a quiz row, a question and an option', () => {
    expect(
      QuizSchema.parse({
        id: id(1),
        organisationId: id(2),
        courseVersionId: id(3),
        kind: 'module',
        moduleId: id(4),
        lessonId: null,
        title: 'Module check',
        passPercent: 80,
        createdAt: at,
        updatedAt: at,
      }).kind,
    ).toBe('module');
    expect(
      QuizQuestionSchema.parse({
        id: id(5),
        quizId: id(1),
        position: 1,
        prompt: 'Q?',
        lessonId: null,
      }).position,
    ).toBe(1);
    expect(
      QuizOptionSchema.parse({ id: id(6), questionId: id(5), position: 1, label: 'A' }).label,
    ).toBe('A');
  });

  it('refuses a quiz of an unknown kind or with a pass mark outside 1-100', () => {
    const row = {
      id: id(1),
      organisationId: id(2),
      courseVersionId: id(3),
      kind: 'module',
      moduleId: id(4),
      lessonId: null,
      title: 't',
      passPercent: 80,
      createdAt: at,
      updatedAt: at,
    };
    expect(QuizSchema.safeParse({ ...row, kind: 'exam' }).success).toBe(false);
    expect(QuizSchema.safeParse({ ...row, passPercent: 0 }).success).toBe(false);
    expect(QuizSchema.safeParse({ ...row, passPercent: 101 }).success).toBe(false);
  });

  it('the request takes a null attempt to start one', () => {
    expect(
      AnswerQuizQuestionRequestSchema.parse({
        p_enrolment_id: id(1),
        p_quiz_id: id(2),
        p_attempt_id: null,
        p_question_id: id(3),
        p_option_id: id(4),
      }).p_attempt_id,
    ).toBeNull();
  });

  it('parses an answer in progress (no result) and the answer that finishes the attempt', () => {
    const base = {
      attemptId: id(1),
      quizId: id(2),
      questionId: id(3),
      chosenOptionId: id(4),
      correct: true,
      correctOptionId: id(4),
      explanation: 'Because.',
      lessonId: null,
      answered: 1,
      total: 2,
    };
    expect(AnswerQuizQuestionResponseSchema.parse({ ...base, result: null }).result).toBeNull();
    const finished = AnswerQuizQuestionResponseSchema.parse({
      ...base,
      answered: 2,
      result: {
        correctCount: 1,
        totalCount: 2,
        percent: 50,
        passPercent: 80,
        passed: false,
        finishedAt: at,
      },
    });
    expect(finished.result?.passed).toBe(false);
    expect(QuizAttemptResultSchema.safeParse({ ...finished.result, percent: 101 }).success).toBe(
      false,
    );
  });

  it('puts no score, ranking or average on a manager-facing LMS schema', () => {
    // C27: a score is the rep's and the admin's. The schemas a manager reads (`lms.ts`) stay score-free.
    const forbidden = /(score|grade|rank|percent|rating|passed|average)/i;
    for (const schema of [
      CourseSchema,
      CourseVersionSchema,
      LessonSchema,
      CourseEnrolmentSchema,
      LessonCompletionSchema,
    ]) {
      expect(Object.keys(schema.shape).filter((key) => forbidden.test(key))).toEqual([]);
    }
  });

  it('carries no ranking, percentile or team average on the quiz schemas themselves', () => {
    const forbidden = /(rank|percentile|average|leaderboard|team)/i;
    for (const schema of [
      QuizSchema,
      QuizQuestionSchema,
      QuizOptionSchema,
      QuizAttemptResultSchema,
      AnswerQuizQuestionResponseSchema,
    ]) {
      expect(Object.keys(schema.shape).filter((key) => forbidden.test(key))).toEqual([]);
    }
  });
});
