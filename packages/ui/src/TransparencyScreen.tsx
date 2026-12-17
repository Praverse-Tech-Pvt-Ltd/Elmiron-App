import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { tokens } from '@fieldforce/ui-tokens';
import { BodyText, Display, Heading, Label, Secondary } from './Text';
import { Icon } from './Icon';
import { ListGroup } from './ListGroup';
import { ListRow } from './ListRow';
import { makeStyles } from './theme';
import { Button } from './Button';
import { Card } from './Card';
import { StatusGlyph } from './StatusGlyph';
import { t, useT } from './i18n';
import type { TextKey } from './i18n';

/**
 * Phase 2 A9 / C3 — "Everything, before you ask."
 *
 * **The `state` field is the whole reason this component is not a static block of
 * copy.** A9 lists what the app records. The list is only worth showing if it is
 * true, and today most of it is not: this app takes no position fix, records no
 * audio and stores no voice note, because the policy decision behind location is
 * open (`fe-w3-spec.md` §4) and capture lands in FE-W4. A screen that promised
 * "Where you are, during your shift" today would be describing a capability the
 * app does not have — on the one screen whose entire value is that it does not
 * overstate.
 *
 * So each row says which of three things it is: something happening now, something
 * the app cannot do yet, or something that will never happen. The design's own
 * note is that the **never** block matters more than the list above it — "field-
 * force fear is about the phone in their pocket after 7pm" — so it renders last,
 * whole, and is not a row that can be scrolled past among the others.
 *
 * C3's live counts (148 location points, 9 check-ins) and its "Who has looked"
 * audit trail are not here. Neither has a source in the contract client, and the
 * design marks the audit trail "Not in the brief — it needs your call".
 */
export type TransparencyState =
  /** Happening now, with this build. */
  | 'active'
  /** Designed, not built. Named so the MR is not told it is already running. */
  | 'not-yet'
  /** Never, by design. */
  | 'never';

export interface TransparencyEntry {
  readonly title: string;
  readonly detail: string;
  readonly state: TransparencyState;
}

export interface TransparencyScreenProps {
  /**
   * One sentence stating what is true right now, above the list. Present when the
   * honest answer differs from what the list describes — as it does today, when
   * none of the capture below is built.
   */
  readonly preamble?: string;
  readonly entries: readonly TransparencyEntry[];
  /** The "what we never record" sentence, verbatim. */
  readonly neverRecorded: string;
  readonly onContinue?: () => void;
  readonly continueLabel?: string;
  /** `FE-W192`. "Step 4 of 4", when this screen ends first run. */
  readonly stepLine?: string;
}

const styles = StyleSheet.create({
  intro: { gap: tokens.space.xs },
  row: { flexDirection: 'row', gap: tokens.space.sm, alignItems: 'flex-start' },
  rowText: { flex: 1, gap: tokens.space.xxs },
  // The never block is a card of its own, at the end, in the ink surface — it is
  // the answer to the question the MR actually came with.
  neverHead: { flexDirection: 'row', alignItems: 'center', gap: tokens.space.sm },
});

const MARK = { active: 'success', 'not-yet': 'offline', never: 'critical' } as const;

const useMarkStyles = makeStyles((theme) => ({
  // The new design: a ticked mint disc for what is happening, a dashed ring for what is not yet on.
  disc: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: theme.color.successFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.8,
    borderStyle: 'dashed',
    borderColor: theme.color.attention,
  },
}));

const Marker = ({ state }: { readonly state: TransparencyState }): ReactNode => {
  const styles = useMarkStyles();
  if (state === 'active') {
    return (
      <View style={styles.disc}>
        <Icon name="check" size={14} small />
      </View>
    );
  }
  if (state === 'not-yet') return <View style={styles.ring} />;
  return <StatusGlyph kind={MARK[state]} large />;
};

const NOTE: Readonly<Record<TransparencyState, TextKey | null>> = {
  active: null,
  'not-yet': 'transparency.notYet',
  never: null,
};

export const TransparencyScreen = ({
  preamble,
  entries,
  neverRecorded,
  onContinue,
  continueLabel,
  stepLine,
}: TransparencyScreenProps): ReactNode => {
  useT();
  return (
    <>
      <View style={styles.intro}>
        {stepLine === undefined ? null : <Label muted>{stepLine}</Label>}
        <Display>{t('settings.transparencyDetail')}</Display>
        {/* FE-D12 item 1. The promise that followed ("It never changes without telling you") had
          nothing behind it, and this screen had gone stale unannounced. The fact stays. */}
        <Secondary>{t('transparency.openAnyTime')}</Secondary>
      </View>

      {preamble === undefined ? null : (
        <Card>
          <BodyText>{preamble}</BodyText>
        </Card>
      )}

      <ListGroup>
        {entries.map((entry) => {
          const note = NOTE[entry.state];
          return (
            <ListRow
              detail={entry.detail}
              key={entry.title}
              leading={<Marker state={entry.state} />}
              title={entry.title}
            >
              {note === null ? null : <Secondary>{t(note)}</Secondary>}
            </ListRow>
          );
        })}
      </ListGroup>

      <Card tone="hero">
        <View style={styles.neverHead}>
          <Heading>{t('transparency.neverHeading')}</Heading>
        </View>
        <BodyText>{neverRecorded}</BodyText>
      </Card>

      {onContinue === undefined ? null : (
        <Button label={continueLabel ?? t('transparency.startFirstDay')} onPress={onContinue} />
      )}
    </>
  );
};
