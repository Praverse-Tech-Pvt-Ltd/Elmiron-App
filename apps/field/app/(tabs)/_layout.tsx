import type { ReactNode } from 'react';
import { Tabs } from 'expo-router';
import { FloatingTabBar, useT, useTheme } from '@fieldforce/ui';
import { coachingEnabled } from '../../src/features';

/**
 * The tab navigator: Today · Doctors · Coaching · Me, drawn as Celadon's floating pill.
 *
 * **Four destinations and no more.** The design fixes the count, and the reason is §04: this is a
 * one-thumb app and the bar sits inside the reach zone, so every extra tab makes all of them smaller.
 * A fifth destination goes inside one of these four, not beside them.
 *
 * The routes keep their paths — `(tabs)` is a group, so `/home` and `/doctors` are still `/home` and
 * `/doctors`, and every existing link and deep link continues to work.
 *
 * **The bar itself is `FloatingTabBar`** (`packages/ui`): icons from the approved design's own set,
 * the active tab widened with its word beside it. Every `Tabs.Screen` keeps its `title` — it is what
 * the bar shows on the tab you are on and what a screen reader says for every tab (§05: an icon never
 * carries meaning alone).
 */
export default function TabsLayout(): ReactNode {
  // `FE-W145`. The labels follow the app language; the bar re-renders when it changes.
  const { t } = useT();
  // The ground behind every tab's scene, so a tab switch never shows the navigator's own colour.
  const theme = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: theme.color.background },
      }}
      tabBar={(props) => <FloatingTabBar {...props} />}
    >
      <Tabs.Screen name="home" options={{ title: t('tabs.today') }} />
      <Tabs.Screen name="doctors" options={{ title: t('tabs.doctors') }} />
      <Tabs.Screen
        name="coaching"
        options={{
          title: t('tabs.coaching'),
          // FE-D4 1. Out of the bar unless `coachingEnabled` (off by default): its content is mock
          // AI output nothing real produces. `href: null` is expo-router's way to hide a tab.
          ...(coachingEnabled ? {} : { href: null }),
        }}
      />
      <Tabs.Screen name="me" options={{ title: t('tabs.me') }} />
    </Tabs>
  );
}
