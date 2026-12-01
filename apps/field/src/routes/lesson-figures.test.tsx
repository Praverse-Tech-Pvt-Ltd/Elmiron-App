import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';
import type { LearningBackend, LessonRow } from '../learning/live';

/**
 * A lesson that names diagrams on `Figure:` lines shows them above its text, with a description a
 * screen reader can read, and never shows the `Figure:` line itself as text.
 */
jest.mock('expo-video', () => ({
  VideoView: () => null,
  useVideoPlayer: () => ({ play: jest.fn(), status: 'idle' }),
}));
jest.mock('../live-connection', () => ({ appLiveConnection: () => ({}) }));
jest.mock('../sync/pulled-store', () => ({
  usePulledStore: () => ({ zone: { timeZone: 'Asia/Kolkata', source: 'territory' } }),
}));
jest.mock('expo-router', () => ({
  Redirect: () => null,
  useRouter: () => ({ push: jest.fn() }),
  useLocalSearchParams: () => ({}),
}));

import { Lesson } from '../../app/learning/lesson/[lessonId]';

const lessonWith = (body: string): LessonRow => ({
  id: 'l1',
  versionId: 'v1',
  title: 'The layers',
  body,
  estimatedMinutes: 8,
  completedAt: null,
  video: null,
});

const backendWith = (lesson: LessonRow): LearningBackend => ({
  myCourses: jest.fn(async () => Promise.reject(new Error('not expected'))),
  course: jest.fn(async () => Promise.reject(new Error('not expected'))),
  preview: jest.fn(async () => Promise.reject(new Error('not expected'))),
  outline: jest.fn(async () => Promise.reject(new Error('not expected'))),
  lesson: jest.fn(async () => Promise.resolve(lesson)),
  start: jest.fn(async () => Promise.reject(new Error('not expected'))),
  complete: jest.fn(async () => Promise.reject(new Error('not expected'))),
  quiz: jest.fn(async () => Promise.resolve(null)),
  answerQuiz: jest.fn(async () => Promise.reject(new Error('not expected'))),
  lessonQuiz: jest.fn(async () => Promise.resolve(null)),
  videoUrl: jest.fn(async () => Promise.reject(new Error('not expected'))),
});

describe('a lesson with figures', () => {
  it('draws the named figure, hides the Figure line, and keeps the text and the finish button', async () => {
    const lesson = lessonWith('Figure: bladder-wall-layers\n\nThe lining is a barrier.');
    await render(<Lesson backend={backendWith(lesson)} enrolmentId="e1" lessonId="l1" />);
    expect(await screen.findByText('The lining is a barrier.')).toBeTruthy();
    expect(screen.getByLabelText(/section through the bladder wall/iu)).toBeTruthy();
    expect(screen.queryByText(/Figure:/u)).toBeNull();
    expect(screen.getByText('I have finished this lesson')).toBeTruthy();
  });

  it('draws two figures in the order named', async () => {
    const lesson = lessonWith('Figure: urinary-system\nFigure: body-anatomy\n\nText.');
    await render(<Lesson backend={backendWith(lesson)} enrolmentId="e1" lessonId="l1" />);
    await screen.findByText('Text.');
    const pictures = screen.getAllByRole('image');
    expect(pictures).toHaveLength(2);
    expect(String(pictures[0]?.props.accessibilityLabel)).toMatch(
      /urinary system from the front/iu,
    );
    expect(String(pictures[1]?.props.accessibilityLabel)).toMatch(/torso/iu);
  });

  it('a lesson that names none is exactly as before: no picture', async () => {
    const lesson = lessonWith('Just text.');
    await render(<Lesson backend={backendWith(lesson)} enrolmentId="e1" lessonId="l1" />);
    await screen.findByText('Just text.');
    expect(screen.queryAllByRole('image')).toHaveLength(0);
  });

  it('an unknown figure name shows no picture and no stray text', async () => {
    const lesson = lessonWith('Figure: heart\n\nText.');
    await render(<Lesson backend={backendWith(lesson)} enrolmentId="e1" lessonId="l1" />);
    await screen.findByText('Text.');
    expect(screen.queryAllByRole('image')).toHaveLength(0);
    expect(screen.queryByText(/Figure:|heart/u)).toBeNull();
  });
});
