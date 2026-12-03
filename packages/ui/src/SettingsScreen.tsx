import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { tokens } from '@fieldforce/ui-tokens';
import { Badge } from './Badge';
import { Eyebrow, Label, Secondary, Title } from './Text';
import type { IconName } from './Icon';
import { ListGroup } from './ListGroup';
import { ListRow } from './ListRow';
import { useT } from './i18n';

/**
 * C4 — settings.
 *
 * **A control that appears to work and changes nothing is worse than an absent
 * one.** C4's "Send audio on WiFi only" is the clearest case: an MR who flips it
 * believes their recordings will wait for WiFi, and acts on that belief with their
 * own data plan. Shipping the switch before the upload path exists would make the
 * app lie about something the MR pays for. (`FE-W135`–`FE-W139` built that path, so
 * WiFi-only and the 100 MB note are `available` now; the language rows are not.)
 *
 * So every entry declares whether it governs anything yet. `available` rows are
 * pressable and do what they say; `not-yet` rows are inert, say so, and exist
 * because seeing that WiFi-only is *intended* — and intended to default on — is
 * itself worth something to whoever is reviewing this app.
 *
 * `FE-W142` adds two states for the language rows. `chosen` is the option in use: drawn as one,
 * and not pressable, because pressing it would change nothing. `info` states a fact the rep
 * cannot change here (which languages the consent notice exists in) without pretending it is a
 * setting that is coming later.
 */
export type SettingState = 'available' | 'not-yet' | 'chosen' | 'info';

export interface SettingRow {
  readonly id: string;
  readonly title: string;
  readonly detail: string;
  readonly state: SettingState;
  /** Present only on `available` rows. */
  readonly onPress?: () => void;
  /**
   * `FE-W142`. On a `not-yet` row, what it is waiting for, in place of the generic line — e.g.
   * "Hindi: waiting for translation (0 of 312 done)". Ignored on every other state.
   */
  readonly note?: string;
  /**
   * `FE-W192`. The setting's current position, said in words beside the row's way in — "On",
   * "Off". The WiFi-only and 100 MB rows were drawn as plain destinations ("›"), so Me showed
   * whether a screen existed and not what the switch behind it was set to.
   */
  readonly value?: string;
}

export interface SettingsScreenProps {
  readonly groups: readonly { readonly heading: string; readonly rows: readonly SettingRow[] }[];
  /**
   * `FE-W126`. Shown directly under the title, before every group — the place for a status that must
   * never be silent (live location, `FE-W71`). Above the title, it opened the screen on a banner.
   */
  readonly lead?: ReactNode;
  /**
   * `FE-W192`. Who is signed in, under the title. These phones are shared, and "whose day is this?"
   * is the question to answer before anything else on the page that holds Sign out.
   */
  readonly signedInAs?: string;
}

const styles = StyleSheet.create({
  group: { gap: tokens.space.sm },
  intro: { gap: tokens.space.xxs },
});

/** The icon on each row's tile, by the row's id. A row with no entry wears the document glyph. */
const ROW_ICON: Readonly<Record<string, IconName>> = {
  mileage: 'gauge',
  'day-end': 'flag',
  assistant: 'chat',
  practice: 'bot',
  'product-qa': 'book',
  learning: 'grad',
  'wifi-only': 'wifi',
  'warn-over': 'info',
  'consent-language': 'globe',
  'theme-system': 'eye',
  'theme-light': 'eye',
  'theme-dark': 'eye',
  'live-tracking': 'target',
  location: 'pin',
  battery: 'battery',
  transparency: 'eye',
};

/**
 * UX polish: the same promise, in plain words. It read "Not yet — this setting does not control
 * anything in this build", an engineer's sentence, under a dashed "offline" glyph. The rule it
 * keeps is unchanged: an unbuilt setting says it does nothing, and cannot be pressed.
 */
export const SettingsScreen = ({ groups, lead, signedInAs }: SettingsScreenProps): ReactNode => {
  const { t } = useT();
  return (
    <>
      {/*
        FE-D12 V5. A screen title, like Today's; FE-D7 4 moved the others and missed this one.
        `FE-W192`. It reads "Me", as the tab does: the tab said "Me" and the page said "Settings".
      */}
      <View style={styles.intro}>
        <Title>{t('settings.title')}</Title>
        {signedInAs === undefined ? null : <Secondary>{signedInAs}</Secondary>}
      </View>
      {lead}

      {/*
        Celadon: each group is one white card of rows, each with a green icon tile, under a small-caps
        heading. A destination has a chevron (›), not a green tick: a tick read as "done". The rule
        about unbuilt settings is unchanged — a `not-yet` row says so, wears the grey tile and cannot
        be pressed.
      */}
      {groups.map((group) => (
        <View key={group.heading} style={styles.group}>
          <Eyebrow>{group.heading}</Eyebrow>
          <ListGroup>
            {group.rows.map((row) => {
              const press = row.state === 'available' ? row.onPress : undefined;
              return (
                <ListRow
                  chevron={press !== undefined}
                  icon={ROW_ICON[row.id] ?? 'doc'}
                  iconMuted={row.state === 'not-yet'}
                  key={row.id}
                  title={row.title}
                  {...(row.detail === '' ? {} : { detail: row.detail })}
                  {...(press === undefined ? {} : { onPress: press })}
                  {...(row.value === undefined
                    ? {}
                    : { trailing: <Secondary>{row.value}</Secondary> })}
                >
                  {row.state === 'not-yet' ? (
                    <>
                      <Badge label={t('settings.comingLater')} tone="neutral" />
                      <Label muted>{row.note ?? t('settings.notYet')}</Label>
                    </>
                  ) : null}
                  {row.state === 'chosen' ? (
                    <Badge label={t('settings.inUse')} tone="success" />
                  ) : null}
                </ListRow>
              );
            })}
          </ListGroup>
        </View>
      ))}
    </>
  );
};
