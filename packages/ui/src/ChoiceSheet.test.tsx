import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { ChoiceSheet } from './ChoiceSheet';

/**
 * The sheet a row opens its choices in: the options only while open, one checked, a press chooses.
 */
const options = [
  { value: 'system', label: 'System default', detail: 'Follows your phone.' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const;

describe('ChoiceSheet', () => {
  it('shows nothing while it is closed', async () => {
    await render(
      <ChoiceSheet
        onChoose={() => undefined}
        onDismiss={() => undefined}
        options={options}
        title="Appearance"
        value="light"
        visible={false}
      />,
    );
    expect(screen.queryByText('Dark')).toBeNull();
  });

  it('lists every option under its title, with a detail only where it has one', async () => {
    await render(
      <ChoiceSheet
        onChoose={() => undefined}
        onDismiss={() => undefined}
        options={options}
        title="Appearance"
        value="light"
        visible
      />,
    );
    expect(screen.getByText('Appearance')).toBeTruthy();
    expect(screen.getByText('System default')).toBeTruthy();
    expect(screen.getByText('Follows your phone.')).toBeTruthy();
    expect(screen.getByText('Light')).toBeTruthy();
    expect(screen.getByText('Dark')).toBeTruthy();
  });

  it('marks the option in force with a check and as selected, and no other', async () => {
    await render(
      <ChoiceSheet
        onChoose={() => undefined}
        onDismiss={() => undefined}
        options={options}
        title="Appearance"
        value="dark"
        visible
      />,
    );
    expect(
      screen.getAllByTestId('choice-chosen-check', { includeHiddenElements: true }),
    ).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Dark', selected: true })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Light', selected: false })).toBeTruthy();
  });

  it('reports the option that is pressed, and only that one', async () => {
    const chosen = jest.fn();
    await render(
      <ChoiceSheet
        onChoose={chosen}
        onDismiss={() => undefined}
        options={options}
        title="Appearance"
        value="light"
        visible
      />,
    );
    await fireEvent.press(screen.getByText('Dark'));
    expect(chosen).toHaveBeenCalledTimes(1);
    expect(chosen).toHaveBeenCalledWith('dark');
  });
});
