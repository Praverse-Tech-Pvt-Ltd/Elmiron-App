/** Types for W2-H A1's course loader, with `BE-W210`'s lesson videos. */
import type { Problem, Target } from './content-loader.mjs';
import type { ProbeFacts } from './trim-video.mjs';

/** A `Video:` or `Poster:` line; `file`, `bytes` (and a clip's `durationSeconds`) once checked. */
export interface MediaRef {
  path: string;
  line: number;
  file?: string;
  bytes?: number;
  durationSeconds?: number | null;
}

/** `BE-W223` — one `:::quiz` block. */
export interface ParsedQuiz {
  kind: 'lesson' | 'module' | 'final';
  title: string;
  passPercent: number;
  line: number;
  /** The lesson a `lesson` quiz follows (its title), else null. */
  ownerTitle: string | null;
  questions: {
    prompt: string;
    options: { label: string; correct: boolean }[];
    explanation: string;
    /** The lesson this question tests (a lesson's own title), or null. */
    lessonTitle: string | null;
    line: number;
  }[];
}

export interface ParsedCourse {
  title: string;
  market: string;
  product: string;
  summary: string;
  /** `BE-W223` — the course's final quiz, if the file has one. */
  finalQuiz?: ParsedQuiz;
  modules: {
    title: string;
    line: number;
    /** `BE-W223` — the module's quiz, if any. */
    quiz?: ParsedQuiz;
    lessons: {
      /** `BE-W223` — the lesson's own quiz, if any. */
      quiz?: ParsedQuiz;
      title: string;
      minutes: number | null;
      video: MediaRef | null;
      poster: MediaRef | null;
      body: string;
      line: number;
    }[];
  }[];
}
export declare const countQuizzes: (course: ParsedCourse) => { quizzes: number; questions: number };
export declare const checkCourse: (text: string) => { course: ParsedCourse; problems: Problem[] };
export declare const checkCourseMedia: (
  course: ParsedCourse,
  options: {
    baseDir: string;
    sizeOf?: (file: string) => number | null;
    probe?: ((file: string) => ProbeFacts) | null;
  },
) => { problems: Problem[]; notes: string[]; clips: number };
export declare const uploadLessonFile: (input: {
  url: string;
  apiKey: string;
  token: string;
  objectPath: string;
  body: Uint8Array;
  contentType: string;
  fetchImpl?: typeof fetch;
}) => Promise<'uploaded' | 'already there'>;
export declare const loadCourse: (
  course: ParsedCourse,
  target: Target & { baseDir?: string },
) => Promise<{
  courseId: string;
  versionId: string;
  versionNumber: number;
  modules: number;
  lessons: number;
  videos: number;
  quizzes: number;
}>;
