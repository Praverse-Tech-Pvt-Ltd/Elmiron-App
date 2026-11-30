import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { FloatingTabBar } from './FloatingTabBar';
import type { FloatingTabBarProps } from './FloatingTabBar';

/**
 * The floating pill navigation. The cases are the ones that would be wrong without anyone noticing:
 * a tab the app keeps hidden appearing anyway, and the words going missing for a screen reader.
 */
const ROUTES = [
  { key: 'home-1', name: 'home' },
  { key: 'doctors-1', name: 'doctors' },
  { key: 'coaching-1', name: 'coaching' },
  { key: 'me-1', name: 'me' },
] as const;

const bar = (over: { index?: number; hideCoaching?: 'href' | 'style' | 'none' } = {}) => {
  const emit = jest.fn(() => ({ defaultPrevented: false }));
  const navigate = jest.fn();
  const coachingOptions =
    over.hideCoaching === 'href'
      ? { title: 'Coaching', href: null }
      : over.hideCoaching === 'style'
        ? // What expo-router actually hands the navigator for `href: null`.
          { title: 'Coaching', tabBarItemStyle: { display: 'none' as const } }
        : { title: 'Coaching' };
  const props: FloatingTabBarProps = {
    state: { index: over.index ?? 0, routes: ROUTES },
    descriptors: {
      'home-1': { options: { title: 'Today' } },
      'doctors-1': { options: { title: 'Doctors' } },
      'coaching-1': { options: coachingOptions },
      'me-1': { options: { title: 'Me' } },
    },
    navigation: { emit, navigate },
  };
  return { props, emit, navigate };
};

describe('the floating tab bar', () => {
  it('shows the word of the tab you are on and only that one', async () => {
    await render(<FloatingTabBar {...bar({ index: 1 }).props} />);
    expect(screen.getByText('Doctors')).toBeTruthy();
    expect(screen.queryByText('Today')).toBeNull();
    expect(screen.queryByText('Me')).toBeNull();
  });

  it('still names every tab, and says which is selected, to a screen reader', async () => {
    await render(<FloatingTabBar {...bar({ index: 0 }).props} />);
    expect(screen.getByLabelText('Today')).toBeTruthy();
    expect(screen.getByLabelText('Doctors')).toBeTruthy();
    expect(screen.getByLabelText('Me')).toBeTruthy();
    expect(screen.getByLabelText('Today').props['accessibilityState']).toEqual({ selected: true });
    expect(screen.getByLabelText('Me').props['accessibilityState']).toEqual({ selected: false });
  });

  it('draws a tab that is not hidden', async () => {
    await render(<FloatingTabBar {...bar({ hideCoaching: 'none' }).props} />);
    expect(screen.getByLabelText('Coaching')).toBeTruthy();
  });

  it.each(['href', 'style'] as const)(
    'never draws a tab the app hides (%s) — the Coaching tab is off in this build',
    async (hideCoaching) => {
      await render(<FloatingTabBar {...bar({ hideCoaching }).props} />);
      expect(screen.queryByLabelText('Coaching')).toBeNull();
      expect(screen.getByLabelText('Today')).toBeTruthy();
      expect(screen.getByLabelText('Me')).toBeTruthy();
    },
  );

  it('opens another tab on a press, and does nothing on the one you are on', async () => {
    const { props, emit, navigate } = bar({ index: 0, hideCoaching: 'style' });
    await render(<FloatingTabBar {...props} />);
    await fireEvent.press(screen.getByLabelText('Me'));
    expect(emit).toHaveBeenCalledWith({
      type: 'tabPress',
      target: 'me-1',
      canPreventDefault: true,
    });
    expect(navigate).toHaveBeenCalledWith('me');

    navigate.mockClear();
    await fireEvent.press(screen.getByLabelText('Today'));
    expect(navigate).not.toHaveBeenCalled();
  });
});
