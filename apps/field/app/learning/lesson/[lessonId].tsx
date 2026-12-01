import { useCallback, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import type { CompleteLessonResponse } from '@fieldforce/core';
import { LessonFigure, LessonScreen, Screen, t, useLanguage } from '@fieldforce/ui';
import type { LessonView } from '@fieldforce/ui';
import { learningEnabled, lessonTutorEnabled } from '../../../src/features';
import { FIGURES, splitFigures } from '../../../src/learning/figure-keys';
import { FIGURE_SOURCES } from '../../../src/learning/figure-images';
import { LessonTutor } from '../../../src/learning/lesson-tutor';
import { LessonVideo } from '../../../src/learning/lesson-video';
import { appLearningBackend } from '../../../src/learning/backend';
import type { LearningBackend, LessonRow, QuizSummary } from '../../../src/learning/live';
import { failureKind, finishNotice, quizRow } from '../../../src/learning/view';
import { useBack } from '../../../src/navigation/back';
import { usePulledStore } from '../../../src/sync/pulled-store';
import { clockIn, dayMonthIn } from '../../../src/today/territory-day';

/**
 * W2-F B — one lesson, read in full, and "I have finished this lesson". The tick is the SERVER's
 * stamp from `complete_lesson`; with no answer, the screen says nothing was recorded.
 */
type Loaded =
  | { readonly kind: 'loading' }
  | { readonly kind: 'failed'; readonly failure: 'offline' | 'error' }
  | { readonly kind: 'loaded'; readonly lesson: LessonRow | null };

export const Lesson = ({
  lessonId,
  enrolmentId,
  backend = appLearningBackend(),
  tutorEnabled = lessonTutorEnabled,
}: {
  readonly lessonId: string;
  readonly enrolmentId: string;
  readonly backend?: LearningBackend;
  /** The lesson tutor's switch (`EXPO_PUBLIC_LESSON_TUTOR`); injectable for tests. */
  readonly tutorEnabled?: boolean;
}): ReactNode => {
  // `FE-W183`. The screen's own words follow the app's language; a language change repaints it.
  useLanguage();
  const back = useBack();
  const router = useRouter();
  const { zone } = usePulledStore();
  const [loaded, setLoaded] = useState<Loaded>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [recording, setRecording] = useState(false);
  const [recorded, setRecorded] = useState<CompleteLessonResponse | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // `FE-W221`. This lesson's own check, when it has one. It never blocks the lesson: a server with
  // no quizzes, or one that does not answer, simply shows no check.
  const [check, setCheck] = useState<QuizSummary | null>(null);
  // Stable, so the player's poster is signed once per lesson, not on every re-render.
  const videoUrl = useCallback((path: string) => backend.videoUrl(path), [backend]);

  useEffect(() => {
    let live = true;
    backend.lesson(lessonId, enrolmentId).then(
      (lesson) => {
        if (live) setLoaded({ kind: 'loaded', lesson });
      },
      (error: unknown) => {
        if (live) setLoaded({ kind: 'failed', failure: failureKind(error) });
      },
    );
    return () => {
      live = false;
    };
  }, [backend, enrolmentId, lessonId, attempt]);

  useEffect(() => {
    let live = true;
    backend.lessonQuiz(lessonId, enrolmentId).then(
      (quiz) => {
        if (live) setCheck(quiz !== null && quiz.questionCount > 0 ? quiz : null);
      },
      () => {
        if (live) setCheck(null);
      },
    );
    return () => {
      live = false;
    };
  }, [backend, enrolmentId, lessonId, attempt]);

  const finish = (): void => {
    setRecording(true);
    setNotice(null);
    backend.complete(enrolmentId, lessonId).then(
      (ok) => {
        setRecording(false);
        setRecorded(ok);
        setNotice(finishNotice({ ok }));
      },
      (failed: unknown) => {
        setRecording(false);
        setNotice(finishNotice({ failed }));
      },
    );
  };

  const stamp = (iso: string): string =>
    t('learning.stamp', { time: clockIn(iso, zone), date: dayMonthIn(iso, zone) });

  // A lesson names its diagrams on `Figure:` lines; they are drawn above its text, and the lines are
  // taken out of it. A lesson that names none is exactly as it was.
  const split =
    loaded.kind === 'loaded' && loaded.lesson !== null ? splitFigures(loaded.lesson.body) : null;

  const view: LessonView =
    loaded.kind === 'loading'
      ? { kind: 'loading' }
      : loaded.kind === 'failed'
        ? {
            kind: loaded.failure,
            onRetry: () => {
              setLoaded({ kind: 'loading' });
              setAttempt((n) => n + 1);
            },
          }
        : loaded.lesson === null
          ? { kind: 'not_found' }
          : {
              kind: 'reading',
              title: loaded.lesson.title,
              body: split === null ? loaded.lesson.body : split.text,
              minutes:
                loaded.lesson.estimatedMinutes === null
                  ? null
                  : t('learning.minutes', { count: loaded.lesson.estimatedMinutes }),
              // `FE-W127` — a lesson with a clip shows it above its text; a text-only lesson is unchanged.
              media:
                loaded.lesson.video === null &&
                (split === null || split.figures.length === 0) ? null : (
                  <>
                    {(split?.figures ?? []).map((key) => (
                      <LessonFigure
                        key={key}
                        aspectRatio={FIGURES[key].aspectRatio}
                        description={FIGURES[key].description}
                        source={FIGURE_SOURCES[key]}
                      />
                    ))}
                    {loaded.lesson.video === null ? null : (
                      <LessonVideo video={loaded.lesson.video} videoUrl={videoUrl} />
                    )}
                  </>
                ),
              // The server's stamp: from this finish if it just came back, else from the read.
              finished:
                recorded !== null
                  ? stamp(recorded.lessonCompletedAt)
                  : loaded.lesson.completedAt === null
                    ? null
                    : stamp(loaded.lesson.completedAt),
              recording,
              onFinish: finish,
              notice,
              check:
                check === null
                  ? null
                  : {
                      ...quizRow(check),
                      onOpen: () => {
                        router.push(`/learning/quiz/${check.id}?enrolment=${enrolmentId}`);
                      },
                    },
            };

  // `FE-W188`. A pushed screen draws its own way back.
  return (
    <Screen onBack={back} scrollable>
      <LessonScreen view={view} />
      {tutorEnabled && loaded.kind === 'loaded' && loaded.lesson !== null ? (
        <LessonTutor lessonId={lessonId} zone={zone} />
      ) : null}
    </Screen>
  );
};

export default function LessonRoute(): ReactNode {
  const { lessonId, enrolment } = useLocalSearchParams<{ lessonId: string; enrolment: string }>();
  return learningEnabled ? (
    <Lesson enrolmentId={enrolment} lessonId={lessonId} />
  ) : (
    <Redirect href="/home" />
  );
}
