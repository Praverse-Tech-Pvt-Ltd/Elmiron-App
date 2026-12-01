import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import type { AnswerQuizQuestionResponse } from '@fieldforce/core';
import { QuizScreen, Screen, t, useLanguage } from '@fieldforce/ui';
import type { QuizLessonLink, QuizOptionView, QuizView } from '@fieldforce/ui';
import { learningEnabled } from '../../../src/features';
import { appLearningBackend } from '../../../src/learning/backend';
import type { LearningBackend, QuizDetail } from '../../../src/learning/live';
import { summariseAttempt } from '../../../src/learning/quiz';
import { failureKind } from '../../../src/learning/view';
import { useBack } from '../../../src/navigation/back';

/**
 * `FE-W221` — take one quiz. One question at a time: the rep chooses, "Check my answer" sends that one
 * answer to the server, and the server grades it, locks it, and says which option was right and why
 * (`answer_quiz_question`). The phone never holds the answer key, and nothing is graded or saved
 * without a signal: with none, the screen says the answer was NOT checked and offers to try again.
 *
 * The attempt belongs to the rep's enrolment. The answer that completes it carries the score, which
 * is the server's. Leaving half-way leaves an unfinished attempt that counts for nothing.
 */
type Loaded =
  | { readonly kind: 'loading' }
  | { readonly kind: 'failed'; readonly failure: 'offline' | 'error' }
  | { readonly kind: 'loaded'; readonly quiz: QuizDetail | null };

type Result = NonNullable<AnswerQuizQuestionResponse['result']>;

export const Quiz = ({
  quizId,
  enrolmentId,
  backend = appLearningBackend(),
}: {
  readonly quizId: string;
  readonly enrolmentId: string;
  readonly backend?: LearningBackend;
}): ReactNode => {
  useLanguage();
  const router = useRouter();
  const back = useBack();
  const [loaded, setLoaded] = useState<Loaded>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [started, setStarted] = useState(false);
  const [index, setIndex] = useState(0);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  // The server's answers so far, one per question.
  const [answers, setAnswers] = useState<readonly AnswerQuizQuestionResponse[]>([]);
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    let live = true;
    backend.quiz(quizId).then(
      (quiz) => {
        if (live) setLoaded({ kind: 'loaded', quiz });
      },
      (error: unknown) => {
        if (live) setLoaded({ kind: 'failed', failure: failureKind(error) });
      },
    );
    return () => {
      live = false;
    };
  }, [backend, quizId, attempt]);

  const begin = (): void => {
    setStarted(true);
    setIndex(0);
    setAttemptId(null);
    setChosen(null);
    setNotice(null);
    setAnswers([]);
    setResult(null);
  };

  const openLesson = (lessonId: string): void => {
    router.push(`/learning/lesson/${lessonId}?enrolment=${enrolmentId}`);
  };

  const viewOf = (): QuizView => {
    if (loaded.kind === 'loading') return { kind: 'loading' };
    if (loaded.kind === 'failed') {
      return {
        kind: loaded.failure,
        onRetry: () => {
          setLoaded({ kind: 'loading' });
          setAttempt((n) => n + 1);
        },
      };
    }
    const quiz = loaded.quiz;
    if (quiz === null || quiz.questions.length === 0) return { kind: 'not_found' };

    if (!started) {
      return {
        kind: 'intro',
        title: quiz.title,
        facts: t('learning.quizFacts', { count: quiz.questions.length, pass: quiz.passPercent }),
        best: null,
        onStart: begin,
      };
    }

    if (result !== null) {
      const summary = summariseAttempt(
        quiz,
        answers.map((a) => ({ questionId: a.questionId, correct: a.correct })),
      );
      const link = (l: {
        readonly lessonId: string;
        readonly title: string;
        readonly missed: number;
        readonly total: number;
      }): QuizLessonLink => ({
        title: l.title,
        detail: t('learning.quizMissedOf', { missed: l.missed, total: l.total }),
        onOpen: () => {
          openLesson(l.lessonId);
        },
      });
      return {
        kind: 'result',
        title: quiz.title,
        percent: result.percent,
        passPercent: result.passPercent,
        correctCount: result.correctCount,
        totalCount: result.totalCount,
        passed: result.passed,
        strengths: summary.strengths.map((l) =>
          t('learning.quizStrengthLine', { lesson: l.title }),
        ),
        revisit: summary.revisit.map(link),
        onRetry: begin,
        onBack: back,
      };
    }

    const question = quiz.questions[index];
    if (question === undefined) return { kind: 'not_found' };
    const answered = answers.find((a) => a.questionId === question.id) ?? null;

    const options: QuizOptionView[] = question.options.map((option) => {
      if (answered === null) {
        return {
          id: option.id,
          label: option.label,
          state: chosen === option.id ? 'selected' : 'idle',
          onPress: checking
            ? undefined
            : () => {
                setChosen(option.id);
                setNotice(null);
              },
        };
      }
      return {
        id: option.id,
        label: option.label,
        state:
          option.id === answered.correctOptionId
            ? 'right'
            : option.id === answered.chosenOptionId
              ? 'wrong'
              : 'dim',
      };
    });

    const check = (): void => {
      if (chosen === null) return;
      setChecking(true);
      setNotice(null);
      backend
        .answerQuiz({ enrolmentId, quizId, attemptId, questionId: question.id, optionId: chosen })
        .then(
          (response) => {
            setChecking(false);
            setAttemptId(response.attemptId);
            setAnswers((prev) => [
              ...prev.filter((a) => a.questionId !== response.questionId),
              response,
            ]);
          },
          (failed: unknown) => {
            setChecking(false);
            setNotice(
              failureKind(failed) === 'offline'
                ? t('learning.quizCheckOffline')
                : t('learning.quizCheckRefused'),
            );
          },
        );
    };

    const last = index === quiz.questions.length - 1;
    const lessonId = answered?.lessonId ?? null;
    return {
      kind: 'question',
      title: quiz.title,
      position: index + 1,
      total: quiz.questions.length,
      prompt: question.prompt,
      options,
      checking,
      onCheck: answered === null && chosen !== null ? check : null,
      notice,
      feedback:
        answered === null
          ? null
          : {
              correct: answered.correct,
              explanation: answered.explanation,
              // A miss points back at the lesson the question tests; a right answer needs no detour.
              revisit:
                answered.correct || lessonId === null
                  ? null
                  : {
                      title: question.lessonTitle ?? t('learning.quizOpenLesson'),
                      detail: t('learning.quizOpenLesson'),
                      onOpen: () => {
                        openLesson(lessonId);
                      },
                    },
              last,
              onNext: () => {
                if (last) {
                  setResult(answered.result);
                } else {
                  setIndex(index + 1);
                  setChosen(null);
                }
              },
            },
    };
  };

  return (
    <Screen onBack={back} scrollable>
      <QuizScreen view={viewOf()} />
    </Screen>
  );
};

export default function QuizRoute(): ReactNode {
  const { quizId, enrolment } = useLocalSearchParams<{ quizId: string; enrolment: string }>();
  return learningEnabled ? (
    <Quiz enrolmentId={enrolment} quizId={quizId} />
  ) : (
    <Redirect href="/home" />
  );
}
