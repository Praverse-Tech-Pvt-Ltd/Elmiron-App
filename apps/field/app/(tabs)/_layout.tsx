import type { ReactNode } from 'react';
import { Tabs } from 'expo-router';
import { tokens } from '@fieldforce/ui-tokens';
import { elevationStyle, TabBarIcon, TabBarLabel, useT } from '@fieldforce/ui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { coachingEnabled } from '../../src/features';

/**
 * B1's tab bar: Today · Doctors · Coaching · Me.
 *
 * **Four destinations and no more.** The design fixes the count, and the reason is
 * §04: this is a one-thumb app and the bar sits inside the reach zone, so every
 * extra tab makes all of them smaller. A fifth destination goes inside one of these
 * four, not beside them.
 *
 * The routes keep their paths — `(tabs)` is a group, so `/home` and `/doctors` are
 * still `/home` and `/doctors`, and every existing link and deep link continues to
 * work.
 *
 * **Icons and labels, not icons instead of labels.** This bar carried labels only
 * for three phases, on the grounds that an icon set was weight for decoration.
 * Phase 4 D1 draws all four tabs with a glyph above the word, so the icons are now
 * here — but the reason the old comment gave still binds: §05 says an icon never
 * carries meaning alone, so every `Tabs.Screen` keeps its `title` and the words
 * are what a new MR reads.
 *
 * They are drawn in `View`s rather than pulled from an icon font. `@expo/vector-
 * icons` would reintroduce the tofu hazard the `tabBarIcon` note below describes,
 * and `react-native-svg` is a native module — another prebuild and another Gradle
 * build — for four shapes that are a box, a circle, a bubble and three lines. See
 * `packages/ui/src/TabIcon.tsx`.
 */
export default function TabsLayout(): ReactNode {
  // `FE-W145`. The four labels follow the app language; the bar re-renders when it changes.
  const { t } = useT();
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: tokens.color.accent,
        tabBarInactiveTintColor: tokens.color.textSecondary,
        // FE-W101. The bar as B1 draws it: white, a little taller than the navigator's iOS-sized
        // default so the label has room under the icon well, a soft upward shadow instead of the
        // navigator's grey rule and material `elevation: 8`, and the gesture inset added back
        // because a custom height replaces the one the navigator would have computed.
        tabBarStyle: {
          backgroundColor: tokens.color.surface,
          height: tokens.target.tabBar + insets.bottom,
          paddingTop: tokens.space.xs + 2,
          // Celadon: the bar's top corners are rounded to match the cards, and the hairline rule is
          // dropped, so the bar reads as a surface lifted off the page rather than a ruled strip.
          borderTopWidth: 0,
          borderTopLeftRadius: tokens.radius.card,
          borderTopRightRadius: tokens.radius.card,
          ...elevationStyle('dock'),
        },
        // `FE-W177` / `FE-W179`. The label is drawn by `TabBarLabel`: the tappable step (14, not
        // `label`'s 13.5) in DM Sans, and capped in how far it grows with the system font size,
        // because this bar's height is fixed and an uncapped label would slide under its bottom edge.
        tabBarLabel: ({ color, children, position }) => (
          <TabBarLabel color={color} position={position}>
            {children}
          </TabBarLabel>
        ),
        tabBarIconStyle: { marginBottom: 2 },
        // Explicitly set, exactly as it was when it returned null: leaving it
        // unset renders the platform's placeholder glyph, which arrives as tofu on
        // the OEM font stacks this product targets — the same failure the queue
        // screen's glyph comment warns about. What changed is that the slot now
        // holds a drawn shape instead of nothing.
        tabBarIcon: () => null,
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: t('tabs.today'),
          tabBarIcon: ({ focused }) => <TabBarIcon focused={focused} name="today" />,
        }}
      />
      <Tabs.Screen
        name="doctors"
        options={{
          title: t('tabs.doctors'),
          tabBarIcon: ({ focused }) => <TabBarIcon focused={focused} name="doctors" />,
        }}
      />
      <Tabs.Screen
        name="coaching"
        options={{
          title: t('tabs.coaching'),
          tabBarIcon: ({ focused }) => <TabBarIcon focused={focused} name="coaching" />,
          // FE-D4 1. Out of the bar unless `coachingEnabled` (off by default): its content is mock
          // AI output nothing real produces. `href: null` is expo-router's way to hide a tab.
          ...(coachingEnabled ? {} : { href: null }),
        }}
      />
      <Tabs.Screen
        name="me"
        options={{
          title: t('tabs.me'),
          tabBarIcon: ({ focused }) => <TabBarIcon focused={focused} name="me" />,
        }}
      />
    </Tabs>
  );
}
