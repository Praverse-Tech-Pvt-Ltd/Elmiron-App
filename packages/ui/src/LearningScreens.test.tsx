import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { CourseScreen, LessonBody, LessonScreen } from './LearningScreens';

const noop = (): void => undefined;

describe('LearningScreens — W2-F B', () => {
  it('several markets: the rep is told why there is a choice, and each choice names its market', async () => {
    const onIndia = jest.fn();
    await render(
      <CourseScreen
        view={{
          kind: 'can_start',
          title: 'Storage basics',
          starting: false,
          notice: null,
          choices: [
            { label: 'Storage basics — India', onStart: onIndia },
            { label: 'Storage basics — not specific to a market', onStart: noop },
          ],
        }}
      />,
    );
    expect(screen.getByText(/version for more than one market/u)).toBeTruthy();
    await fireEvent.press(screen.getByText('Start: Storage basics — India'));
    expect(onIndia).toHaveBeenCalledTimes(1);
  });

  it('POSITIVE CONTROL: one version — no market prompt, just "Start this course"', async () => {
    await render(
      <CourseScreen
        view={{
          kind: 'can_start',
          title: 'Storage basics',
          starting: false,
          notice: null,
          choices: [{ label: 'Storage basics', onStart: noop }],
        }}
      />,
    );
    expect(screen.getByText('Start this course')).toBeTruthy();
    expect(screen.queryByText(/more than one market/u)).toBeNull();
  });

  it('nothing published: says there is nothing to start, and offers no button', async () => {
    await render(<CourseScreen view={{ kind: 'nothing_published', title: 'Storage basics' }} />);
    expect(screen.getByText(/nothing to start/u)).toBeTruthy();
    expect(screen.queryByText(/Start/u)).toBeNull();
  });

  it('a course reads finished only with the server’s stamp; otherwise its counts', async () => {
    const outline = {
      kind: 'outline' as const,
      title: 'Storage basics',
      done: 2,
      total: 2,
      sections: [],
    };
    const { rerender } = await render(<CourseScreen view={{ ...outline, finished: null }} />);
    expect(screen.getByText('2 of 2 lessons finished')).toBeTruthy();
    expect(screen.queryByText(/Course finished/u)).toBeNull();
    await rerender(<CourseScreen view={{ ...outline, finished: '7 Oct' }} />);
    expect(screen.getByText('Course finished 7 Oct')).toBeTruthy();
  });

  it('a lesson shows "Finished" only with a stamp; without one, the button', async () => {
    const reading = {
      kind: 'reading' as const,
      title: 'Cold chain',
      body: 'Keep below 25 °C.',
      minutes: null,
      recording: false,
      onFinish: noop,
      notice: null,
    };
    const { rerender } = await render(<LessonScreen view={{ ...reading, finished: null }} />);
    expect(screen.getByText('I have finished this lesson')).toBeTruthy();
    expect(screen.queryByText(/Finished —/u)).toBeNull();
    await rerender(<LessonScreen view={{ ...reading, finished: '14:40 on 7 Oct' }} />);
    expect(screen.getByText('Finished — recorded 14:40 on 7 Oct.')).toBeTruthy();
    expect(screen.queryByText('I have finished this lesson')).toBeNull();
  });
});

describe('UX polish — a lesson reads as the author wrote it', () => {
  it('splits paragraphs, renders a heading and bullets, and drops nothing', async () => {
    await render(
      <LessonBody
        body={'Opening paragraph.\n\n# Dosing\n\n- Take with food\n- Once daily\n\nClosing.'}
      />,
    );
    expect(screen.getByText('Opening paragraph.')).toBeTruthy();
    expect(screen.getByText('Dosing')).toBeTruthy();
    // `FE-W184`. The mark and the point are separate elements in a row, so a wrapped point hangs
    // under its own first word instead of running back under the mark. Celadon draws the mark as an
    // accent dot (a view, hidden from screen readers), so there is no "•" to find — and none in the text.
    expect(screen.getByText('Take with food')).toBeTruthy();
    expect(screen.getByText('Once daily')).toBeTruthy();
    expect(screen.queryByText('•')).toBeNull();
    expect(screen.getByText('Closing.')).toBeTruthy();
  });

  it('a body with no blank lines is one paragraph, exactly as before', async () => {
    await render(<LessonBody body={'One line.\nAnother line.'} />);
    expect(screen.getByText('One line.\nAnother line.')).toBeTruthy();
  });

  /**
   * `FE-W193`. "Check yourself" heading questions is the author's section and stays; the same
   * heading with nothing under it — at the end, or straight before the next heading — asks the rep
   * to do something and gives them nothing to do, so it is not drawn.
   */
  it('keeps a heading with its questions, and drops a heading with nothing under it', async () => {
    await render(
      <LessonBody
        body={
          '# Check yourself\n\nWhy is a normal culture often missed?\n\n# Notes\n\n# Summary\n\nDone.\n\n# Further reading'
        }
      />,
    );
    expect(screen.getByText('Check yourself')).toBeTruthy();
    expect(screen.getByText('Why is a normal culture often missed?')).toBeTruthy();
    expect(screen.getByText('Summary')).toBeTruthy();
    expect(screen.queryByText('Notes')).toBeNull();
    expect(screen.queryByText('Further reading')).toBeNull();
  });
});

/**
 * `FE-W193`. Before a course is started, its page says what it is: the version's summary, how many
 * lessons, and how long — not a title above a button.
 */
describe('a course before it is started (FE-W193)', () => {
  it('shows the summary and what the course holds above "Start this course"', async () => {
    await render(
      <CourseScreen
        view={{
          kind: 'can_start',
          title: 'Storage basics',
          summary: 'How to keep stock cold from the depot to the clinic.',
          facts: '6 lessons · about 30 min',
          starting: false,
          notice: null,
          choices: [{ label: 'Storage basics', onStart: noop }],
        }}
      />,
    );
    expect(screen.getByText('How to keep stock cold from the depot to the clinic.')).toBeTruthy();
    expect(screen.getByText('6 lessons · about 30 min')).toBeTruthy();
    expect(screen.getByText('Start this course')).toBeTruthy();
  });

  it('with neither, it is the title and the button, as before', async () => {
    await render(
      <CourseScreen
        view={{
          kind: 'can_start',
          title: 'Storage basics',
          summary: null,
          facts: null,
          starting: false,
          notice: null,
          choices: [{ label: 'Storage basics', onStart: noop }],
        }}
      />,
    );
    expect(screen.getByText('Storage basics')).toBeTruthy();
    expect(screen.getByText('Start this course')).toBeTruthy();
  });
  it('FE-W221: a module check and the course check are rows that open their quiz; none, none', async () => {
    const onModule = jest.fn();
    const onFinal = jest.fn();
    const base = {
      kind: 'outline' as const,
      title: 'Storage basics',
      done: 0,
      total: 1,
      finished: null,
    };
    const { rerender } = await render(
      <CourseScreen
        view={{
          ...base,
          finalQuiz: {
            title: 'Final check',
            detail: '10 questions · pass mark 80%',
            onOpen: onFinal,
          },
          sections: [
            {
              title: 'Module one',
              quiz: {
                title: 'Module check',
                detail: '5 questions · pass mark 80%',
                onOpen: onModule,
              },
              lessons: [{ id: 'l1', title: 'A', detail: 'To do', onOpen: noop }],
            },
          ],
        }}
      />,
    );
    await fireEvent.press(screen.getByText('Module check'));
    await fireEvent.press(screen.getByText('Final check'));
    expect(onModule).toHaveBeenCalledTimes(1);
    expect(onFinal).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Course check')).toBeTruthy();
    await rerender(
      <CourseScreen
        view={{
          ...base,
          sections: [
            {
              title: 'Module one',
              lessons: [{ id: 'l1', title: 'A', detail: 'To do', onOpen: noop }],
            },
          ],
        }}
      />,
    );
    expect(screen.queryByText('Course check')).toBeNull();
    expect(screen.queryByText('Module check')).toBeNull();
  });

  it('FE-W221: a lesson with a check offers it under the finish button; one without is as before', async () => {
    const onOpen = jest.fn();
    const reading = {
      kind: 'reading' as const,
      title: 'Phenotyping',
      body: 'Read this.',
      minutes: null,
      finished: null,
      recording: false,
      onFinish: noop,
      notice: null,
    };
    const { rerender } = await render(
      <LessonScreen
        view={{
          ...reading,
          check: { title: 'Phenotyping check', detail: '3 questions · pass mark 80%', onOpen },
        }}
      />,
    );
    expect(screen.getByText('I have finished this lesson')).toBeTruthy();
    expect(screen.getByText('Check yourself')).toBeTruthy();
    await fireEvent.press(screen.getByText('Phenotyping check'));
    expect(onOpen).toHaveBeenCalledTimes(1);
    await rerender(<LessonScreen view={reading} />);
    expect(screen.queryByText('3 questions · pass mark 80%')).toBeNull();
  });
});
