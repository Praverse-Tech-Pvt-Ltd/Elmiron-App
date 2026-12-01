import type { QuizDetail } from './live';

/**
 * `FE-W221` — what a finished quiz says back to the rep, worked out from the answers they gave and
 * nothing else. This is the plain, rule-based "strengths and scope for improvement": no model is
 * involved, so it can never say something the answers do not support.
 *
 * - **Strengths** — lessons every question of which the rep got right.
 * - **To revisit** — lessons with at least one miss, each with how many.
 *
 * A question that names no lesson is counted in the score but belongs to neither list. Scores are the
 * rep's own to see (decision C27): this is shown on their phone only, never on a manager surface.
 */
export interface AnsweredQuestion {
  readonly questionId: string;
  readonly correct: boolean;
}

export interface LessonTally {
  readonly lessonId: string;
  readonly title: string;
  readonly missed: number;
  readonly total: number;
}

export interface AttemptSummary {
  readonly strengths: readonly LessonTally[];
  readonly revisit: readonly LessonTally[];
}

export const summariseAttempt = (
  quiz: Pick<QuizDetail, 'questions'>,
  answers: readonly AnsweredQuestion[],
): AttemptSummary => {
  const byQuestion = new Map(answers.map((a) => [a.questionId, a.correct]));
  const tallies = new Map<string, { title: string; missed: number; total: number }>();
  for (const question of quiz.questions) {
    if (question.lessonId === null) continue;
    const correct = byQuestion.get(question.id);
    // A question not answered says nothing about the lesson.
    if (correct === undefined) continue;
    const tally = tallies.get(question.lessonId) ?? {
      title: question.lessonTitle ?? '',
      missed: 0,
      total: 0,
    };
    tally.total += 1;
    if (!correct) tally.missed += 1;
    tallies.set(question.lessonId, tally);
  }
  const all = [...tallies.entries()].map(([lessonId, tally]) => ({ lessonId, ...tally }));
  return {
    strengths: all.filter((l) => l.missed === 0),
    revisit: all.filter((l) => l.missed > 0).sort((a, b) => b.missed - a.missed),
  };
};
