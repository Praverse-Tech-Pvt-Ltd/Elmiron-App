import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { BodyText as mockBodyText } from '@fieldforce/ui';
import { LiveRequestError } from '../live-rest';
import type { LearningBackend, QuizDetail } from '../learning/live';

/**
 * `FE-W221` — the quiz route, with the backend injected. What matters: right or wrong is the SERVER's
 * word; a check with no signal says it was not checked and moves nothing on; a locked answer cannot be
 * changed; the result is the server's percent; and a miss points back at the lesson.
 */
const mockPush = jest.fn();
const mockBack = jest.fn();
jest.mock('../live-connection', () => ({ appLiveConnection: () => ({}) }));
jest.mock('expo-router', () => ({
  Redirect: ({ href }: { href: string }) => mockBodyText({ children: `redirect:${href}` }),
  useRouter: () => ({
    push: mockPush,
    back: mockBack,
    canGoBack: () => true,
    replace: jest.fn(),
  }),
  useLocalSearchParams: () => ({}),
}));

import { Quiz } from '../../app/learning/quiz/[quizId]';

const ID = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const QUIZ: QuizDetail = {
  id: ID(1),
  versionId: ID(2),
  kind: 'lesson',
  title: 'Check yourself',
  passPercent: 80,
  questions: [
    {
      id: ID(10),
      position: 1,
      prompt: 'What does BPS stand for?',
      lessonId: ID(20),
      lessonTitle: 'Phenotyping',
      options: [
        { id: ID(11), position: 1, label: 'Bladder pain syndrome' },
        { id: ID(12), position: 2, label: 'Benign prostate syndrome' },
      ],
    },
    {
      id: ID(30),
      position: 2,
      prompt: 'Second question?',
      lessonId: ID(20),
      lessonTitle: 'Phenotyping',
      options: [
        { id: ID(31), position: 1, label: 'Yes' },
        { id: ID(32), position: 2, label: 'No' },
      ],
    },
  ],
};

const verdict = (over: Record<string, unknown>) => ({
  attemptId: ID(99),
  quizId: ID(1),
  questionId: ID(10),
  chosenOptionId: ID(11),
  correct: true,
  correctOptionId: ID(11),
  explanation: 'BPS is bladder pain syndrome.',
  lessonId: ID(20),
  answered: 1,
  total: 2,
  result: null,
  ...over,
});

const backendWith = (over: Partial<LearningBackend>): LearningBackend => ({
  myCourses: jest.fn(async () => Promise.reject(new Error('not expected'))),
  course: jest.fn(async () => Promise.reject(new Error('not expected'))),
  preview: jest.fn(async () => Promise.reject(new Error('not expected'))),
  outline: jest.fn(async () => Promise.reject(new Error('not expected'))),
  lesson: jest.fn(async () => Promise.reject(new Error('not expected'))),
  start: jest.fn(async () => Promise.reject(new Error('not expected'))),
  complete: jest.fn(async () => Promise.reject(new Error('not expected'))),
  videoUrl: jest.fn(async () => Promise.reject(new Error('not expected'))),
  quiz: jest.fn(async () => Promise.resolve(QUIZ)),
  answerQuiz: jest.fn(async () => Promise.reject(new Error('not expected'))),
  lessonQuiz: jest.fn(async () => Promise.resolve(null)),
  ...over,
});

const start = async (backend: LearningBackend): Promise<void> => {
  await render(<Quiz backend={backend} enrolmentId="e1" quizId={ID(1)} />);
  await fireEvent.press(await screen.findByText('Start the quiz'));
};

describe('app/learning/quiz — FE-W221', () => {
  it('the intro says the size, the pass mark and who can see the result — and asks nothing yet', async () => {
    const answerQuiz = jest.fn(async () => Promise.reject(new Error('not expected')));
    await render(<Quiz backend={backendWith({ answerQuiz })} enrolmentId="e1" quizId={ID(1)} />);
    expect(await screen.findByText('2 questions · pass mark 80%')).toBeTruthy();
    expect(screen.getByText(/Only you and your company’s admin/u)).toBeTruthy();
    expect(answerQuiz).not.toHaveBeenCalled();
  });

  it('a quiz the rep cannot read says so; no signal says so, and offers to try again', async () => {
    await render(
      <Quiz
        backend={backendWith({ quiz: jest.fn(async () => Promise.resolve(null)) })}
        enrolmentId="e1"
        quizId={ID(1)}
      />,
    );
    expect(await screen.findByText('Quiz not available')).toBeTruthy();
    await render(
      <Quiz
        backend={backendWith({ quiz: jest.fn(async () => Promise.reject(new TypeError('x'))) })}
        enrolmentId="e1"
        quizId={ID(1)}
      />,
    );
    expect(await screen.findByText('No signal, so this quiz could not be loaded.')).toBeTruthy();
  });

  it('"Check my answer" is offered only once an option is chosen', async () => {
    await start(backendWith({}));
    expect(screen.queryByText('Check my answer')).toBeNull();
    await fireEvent.press(screen.getByText('Bladder pain syndrome'));
    expect(screen.getByText('Check my answer')).toBeTruthy();
  });

  it('a right answer: the server’s word, its explanation, and the next question', async () => {
    const answerQuiz = jest.fn(async () => Promise.resolve(verdict({})));
    await start(backendWith({ answerQuiz }));
    await fireEvent.press(screen.getByText('Bladder pain syndrome'));
    await fireEvent.press(screen.getByText('Check my answer'));
    expect(await screen.findByText('Correct')).toBeTruthy();
    expect(screen.getByText('BPS is bladder pain syndrome.')).toBeTruthy();
    expect(answerQuiz).toHaveBeenCalledWith({
      enrolmentId: 'e1',
      quizId: ID(1),
      attemptId: null,
      questionId: ID(10),
      optionId: ID(11),
    });
    await fireEvent.press(screen.getByText('Next question'));
    expect(await screen.findByText('Second question?')).toBeTruthy();
  });

  it('a wrong answer: marked in words, the right one shown, the lesson offered, the answer locked', async () => {
    const answerQuiz = jest.fn(async () =>
      Promise.resolve(verdict({ correct: false, chosenOptionId: ID(12) })),
    );
    await start(backendWith({ answerQuiz }));
    await fireEvent.press(screen.getByText('Benign prostate syndrome'));
    await fireEvent.press(screen.getByText('Check my answer'));
    expect(await screen.findByText('Not quite')).toBeTruthy();
    expect(screen.getByText('Your answer — not right')).toBeTruthy();
    expect(screen.getByText('Correct answer')).toBeTruthy();
    // Locked: pressing the right one does nothing and does not ask the server again.
    await fireEvent.press(screen.getByText('Bladder pain syndrome'));
    expect(answerQuiz).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByText('Phenotyping'));
    expect(mockPush).toHaveBeenCalledWith(`/learning/lesson/${ID(20)}?enrolment=e1`);
  });

  it('no signal: says the answer was NOT checked, keeps the choice, and moves nothing on', async () => {
    const answerQuiz = jest.fn(async () => Promise.reject(new TypeError('Network request failed')));
    await start(backendWith({ answerQuiz }));
    await fireEvent.press(screen.getByText('Bladder pain syndrome'));
    await fireEvent.press(screen.getByText('Check my answer'));
    expect(await screen.findByText(/No signal, so your answer was not checked/u)).toBeTruthy();
    expect(screen.queryByText('Correct')).toBeNull();
    expect(screen.queryByText('Next question')).toBeNull();
    expect(screen.getByText('Check my answer')).toBeTruthy();
  });

  it('a refusal says the server did not check it', async () => {
    const answerQuiz = jest.fn(async () =>
      Promise.reject(new LiveRequestError(403, '42501', 'no')),
    );
    await start(backendWith({ answerQuiz }));
    await fireEvent.press(screen.getByText('Bladder pain syndrome'));
    await fireEvent.press(screen.getByText('Check my answer'));
    expect(await screen.findByText(/The server did not check this answer/u)).toBeTruthy();
  });

  it('the last answer leads to the SERVER’s result, with strengths and lessons to revisit', async () => {
    const answerQuiz = jest
      .fn()
      .mockImplementationOnce(async () => Promise.resolve(verdict({})))
      .mockImplementationOnce(async () =>
        Promise.resolve(
          verdict({
            questionId: ID(30),
            chosenOptionId: ID(32),
            correct: false,
            correctOptionId: ID(31),
            answered: 2,
            result: {
              correctCount: 1,
              totalCount: 2,
              percent: 50,
              passPercent: 80,
              passed: false,
              finishedAt: '2026-12-01T10:00:00Z',
            },
          }),
        ),
      ) as unknown as LearningBackend['answerQuiz'];
    await start(backendWith({ answerQuiz }));
    await fireEvent.press(screen.getByText('Bladder pain syndrome'));
    await fireEvent.press(screen.getByText('Check my answer'));
    await fireEvent.press(await screen.findByText('Next question'));
    await fireEvent.press(await screen.findByText('No'));
    await fireEvent.press(screen.getByText('Check my answer'));
    await fireEvent.press(await screen.findByText('See my result'));
    expect(await screen.findByText('50%')).toBeTruthy();
    expect(screen.getByText('Not yet')).toBeTruthy();
    expect(screen.getByText('You got 1 of 2 right. The pass mark is 80%.')).toBeTruthy();
    // One of the lesson's two questions was missed: it is to revisit, not a strength.
    expect(screen.getByText('1 of 2 missed')).toBeTruthy();
    expect(screen.queryByText('What you know well')).toBeNull();
    await fireEvent.press(screen.getByText('Back to the course'));
    expect(mockBack).toHaveBeenCalled();
    await waitFor(() => {
      expect(screen.getByText('Try again')).toBeTruthy();
    });
  });
});
