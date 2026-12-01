import { z } from 'zod';
import { IsoDateTimeSchema, UuidSchema } from '../shared/primitives.js';

/**
 * LMS quizzes -- `BE-W222`, `20261201000100_lms_quizzes.sql`.
 *
 * A quiz is a short multiple-choice check inside a course VERSION: after one lesson (`lesson`), at the
 * end of a module (`module`) or at the end of the course (`final`). Its content is frozen with the
 * version, exactly like a lesson's text.
 *
 * **Scores, and who sees them (decision C27).** A rep sees their own scores and the company admin sees
 * them. A field manager does not, and there are no team averages or rankings. The tables hold that
 * (`quiz_attempts` is selectable by its rep and an admin only); nothing in these schemas puts a score on
 * a manager surface, and `lms.ts` -- which manager-facing reads go through -- carries none.
 *
 * **The answer key is never read by a rep.** A question and its options are table reads
 * (`quizzes`, `quiz_questions`, `quiz_options`); the key lives in `quiz_question_keys`, which only an
 * admin can select. A rep learns whether an answer was right from `answer_quiz_question`, one question
 * at a time, and an answer is locked once given.
 *
 * **Refusals** use the codes the LMS already uses: `28000` not signed in, `42501` not yours, `22023`
 * wrong state (a quiz outside the enrolment's version, an option that is not the question's, a
 * different answer to a question already answered). A client's honest response is "refresh".
 */

export const QUIZ_KINDS = ['lesson', 'module', 'final'] as const;
export const QuizKindSchema = z.enum(QUIZ_KINDS);
export type QuizKind = z.infer<typeof QuizKindSchema>;

/** The default pass mark, in percent. A quiz may set its own (`quizzes.pass_percent`, 1-100). */
export const QUIZ_DEFAULT_PASS_PERCENT = 80;
/** More options than this stops being a quick check on a phone. The loader refuses more. */
export const QUIZ_MAX_OPTIONS = 6;

/** PostgREST RPC names, `POST /rest/v1/rpc/<name>`. */
export const QUIZ_RPC = {
  /** Anyone, for their own enrolment: answer one question; grades it; the last answer finishes the attempt. */
  answerQuizQuestion: 'answer_quiz_question',
} as const;

// ---------------------------------------------------------------------------
// Entities (table reads, camelCase as a client maps them)
// ---------------------------------------------------------------------------

export const QuizSchema = z.object({
  id: UuidSchema,
  organisationId: UuidSchema,
  courseVersionId: UuidSchema,
  kind: QuizKindSchema,
  /** The module a `module` quiz closes, else null. */
  moduleId: UuidSchema.nullable(),
  /** The lesson a `lesson` quiz follows, else null. */
  lessonId: UuidSchema.nullable(),
  title: z.string().min(1),
  passPercent: z.number().int().min(1).max(100),
  createdAt: IsoDateTimeSchema,
  updatedAt: IsoDateTimeSchema,
});
export type Quiz = z.infer<typeof QuizSchema>;

export const QuizQuestionSchema = z.object({
  id: UuidSchema,
  quizId: UuidSchema,
  position: z.number().int().positive(),
  prompt: z.string().min(1),
  /** The lesson this question tests: where a wrong answer sends the rep. Null when none is named. */
  lessonId: UuidSchema.nullable(),
});
export type QuizQuestion = z.infer<typeof QuizQuestionSchema>;

export const QuizOptionSchema = z.object({
  id: UuidSchema,
  questionId: UuidSchema,
  position: z.number().int().positive(),
  label: z.string().min(1),
});
export type QuizOption = z.infer<typeof QuizOptionSchema>;

// ---------------------------------------------------------------------------
// RPC
// ---------------------------------------------------------------------------

export const AnswerQuizQuestionRequestSchema = z.object({
  p_enrolment_id: UuidSchema,
  p_quiz_id: UuidSchema,
  /** Null starts a new attempt; otherwise the open attempt this answer belongs to. */
  p_attempt_id: UuidSchema.nullable(),
  p_question_id: UuidSchema,
  p_option_id: UuidSchema,
});

/** The attempt's totals, present only on the answer that finished it. */
export const QuizAttemptResultSchema = z.object({
  correctCount: z.number().int().nonnegative(),
  totalCount: z.number().int().positive(),
  percent: z.number().int().min(0).max(100),
  passPercent: z.number().int().min(1).max(100),
  passed: z.boolean(),
  finishedAt: IsoDateTimeSchema,
});
export type QuizAttemptResult = z.infer<typeof QuizAttemptResultSchema>;

export const AnswerQuizQuestionResponseSchema = z.object({
  attemptId: UuidSchema,
  quizId: UuidSchema,
  questionId: UuidSchema,
  chosenOptionId: UuidSchema,
  correct: z.boolean(),
  correctOptionId: UuidSchema,
  explanation: z.string().min(1),
  /** The lesson to revisit when the answer was wrong (the question's own), or null. */
  lessonId: UuidSchema.nullable(),
  answered: z.number().int().positive(),
  total: z.number().int().positive(),
  result: QuizAttemptResultSchema.nullable(),
});
export type AnswerQuizQuestionResponse = z.infer<typeof AnswerQuizQuestionResponseSchema>;
