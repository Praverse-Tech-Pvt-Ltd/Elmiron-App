import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fontFamilyFor, tokens } from '@fieldforce/ui-tokens';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import { elevationStyle } from './depth';
import { MAX_FONT_SCALE } from './Text';
import { makeStyles, useTheme } from './theme';

/**
 * Celadon's navigation: a floating pill, not a bar across the bottom.
 *
 * A white rounded pill, inset 16 from each edge and lifted off the page by its shadow. Every
 * destination is an icon; the one you are on grows wider, takes a soft green fill and shows its word
 * beside the icon. That is the approved design's `pill` navigation.
 *
 * **The words are still there for everyone who does not see them.** §05 says an icon never carries
 * meaning alone, and the design shows only the active tab's word, so every tab keeps its label as
 * its accessible name and the selected one says it is selected. A new MR who cannot guess an icon
 * reads the word on the tab they are on, and a screen reader reads all of them.
 *
 * **The props are structural, not React Navigation's own types**, for the same reason
 * `TodayScreenProps` is: `packages/ui` cannot import the app's navigator. `BottomTabBarProps` passes
 * straight through, which is the compile-time check.
 */
export interface FloatingTabRoute {
  readonly key: string;
  readonly name: string;
}

export interface FloatingTabBarProps {
  readonly state: { readonly index: number; readonly routes: readonly FloatingTabRoute[] };
  readonly descriptors: Readonly<
    Record<
      string,
      {
        readonly options: {
          readonly title?: string | undefined;
          /** `null` is expo-router's way to keep a route out of the bar... */
          readonly href?: string | null | undefined;
          /**
           * ...but expo-router consumes `href` and hands the navigator `display: 'none'` here instead, so
           * this is what actually arrives. Both are honoured: a tab declared hidden must never be drawn.
           */
          readonly tabBarItemStyle?: StyleProp<ViewStyle> | undefined;
        };
      }
    >
  >;
  readonly navigation: {
    readonly emit: (event: {
      readonly type: 'tabPress';
      readonly target: string;
      readonly canPreventDefault: true;
    }) => { readonly defaultPrevented: boolean };
    readonly navigate: (name: string) => void;
  };
}

/** Which icon each route wears. A route with no entry is left out of the bar rather than drawn blank. */
const ROUTE_ICON: Readonly<Record<string, IconName>> = {
  home: 'calc',
  doctors: 'steth',
  coaching: 'chat',
  me: 'user',
};

const useStyles = makeStyles((theme) => ({
  // The page ground behind the pill, so the gap around it is the page and not the navigator's own.
  wrap: { backgroundColor: theme.color.background, paddingHorizontal: tokens.space.md },
  pill: {
    height: 68,
    borderRadius: 30,
    backgroundColor: theme.color.surface,
    borderWidth: 1,
    borderColor: theme.color.hairline,
    padding: 6,
    gap: 4,
    flexDirection: 'row',
    ...elevationStyle('floating', theme.elevation),
  },
  tab: {
    flex: 1,
    borderRadius: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.space.sm,
  },
  active: { flex: 1.6, backgroundColor: theme.color.successFill },
  pressed: { backgroundColor: theme.color.wash },
  label: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '600',
    fontFamily: fontFamilyFor('600'),
    color: theme.color.accent,
  },
}));

export const FloatingTabBar = ({
  state,
  descriptors,
  navigation,
}: FloatingTabBarProps): ReactNode => {
  const theme = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.wrap, { paddingBottom: tokens.space.md + insets.bottom }]}>
      <View accessibilityRole="tablist" style={styles.pill}>
        {state.routes.map((route, index) => {
          const options = descriptors[route.key]?.options;
          const icon = ROUTE_ICON[route.name];
          if (options === undefined || icon === undefined) return null;
          const itemStyle = options.tabBarItemStyle;
          const hidden =
            options.href === null ||
            (itemStyle !== undefined && StyleSheet.flatten(itemStyle).display === 'none');
          if (hidden) return null;
          const focused = state.index === index;
          const title = options.title ?? route.name;
          const onPress = (): void => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
          };
          return (
            <Pressable
              accessibilityLabel={title}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              key={route.key}
              onPress={onPress}
              style={({ pressed }) => [
                styles.tab,
                focused ? styles.active : null,
                pressed && !focused ? styles.pressed : null,
              ]}
            >
              <Icon
                color={focused ? theme.color.accent : theme.color.textSecondary}
                name={icon}
                size={24}
              />
              {focused ? (
                <Text maxFontSizeMultiplier={MAX_FONT_SCALE} numberOfLines={1} style={styles.label}>
                  {title}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
};
