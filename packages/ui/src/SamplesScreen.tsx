import type { ReactNode } from 'react';
import { View } from 'react-native';
import { tokens } from '@fieldforce/ui-tokens';
import { Banner } from './Banner';
import { BodyText, Figure, Label, Secondary, Title } from './Text';
import { Button } from './Button';
import { Card } from './Card';
import { Select } from './Select';
import { Screen } from './Screen';
import { Spinner } from './Spinner';
import { Stepper } from './Stepper';
import { TextField } from './TextField';
import { useT } from './i18n';
import { makeStyles } from './theme';
import type { TextKey } from './i18n';

/**
 * Phase 2 C5 — what the MR left behind.
 *
 * **The cap is drawn as a meter and is not one here, and that is the whole
 * argument of this file.** C5 shows "6 of 12 packs" against the UCPMP monthly cap
 * and says the cap "is a hard stop — the app won't let you go past it". No cap
 * exists to enforce: `samples_and_inputs` has no limit column, no check
 * constraint and no function that computes one, and the RLS policy grants a plain
 * insert. `SampleAndInputSchema` calls the caps "enforced server-side", which is
 * an intention rather than a description of the schema in the repo today.
 *
 * A meter drawn from a number this app invented would be the most dangerous
 * possible thing on this screen: an MR who believes the app is holding a
 * compliance line stops holding it themselves, and the first they hear otherwise
 * is a UCPMP finding with their name on it. So `cap` is optional, `capNote` is
 * required, and when nothing authoritative supplies the ceiling the screen says
 * plainly that it is not counting. The meter is built and ready for the day an
 * endpoint answers — see `Stepper`'s `max`, which is wired the same way.
 *
 * **The declared value is asked for rather than assumed.** C5 draws no money
 * field, but `CreateSampleAndInputRequest.declaredValueInr` is required and there
 * is no product catalogue anywhere in the contract to resolve it from. The two
 * options were to ask the MR or to post a zero. A zero is a false declaration in
 * a table that is audit-logged by trigger and append-only by grant, and the MR is
 * the one person who actually knows what they handed over — this is their
 * declaration to make, so the field exists and says so. `MileageScreen` names its
 * missing rupee figure for the same reason; the difference is that this one is a
 * write, which is why it is asked for instead of merely explained.
 *
 * **Nothing here is editable after it is sent.** The grant is `select, insert` and
 * the audit trigger fires on all three verbs; a correction is a new row. The
 * screen therefore has no edit affordance for anything already recorded, because
 * offering one would promise something the database refuses.
 */
export type SampleLineKind = 'sample' | 'input';

export interface SampleLine {
  readonly id: string;
  readonly kind: SampleLineKind;
  readonly itemName: string;
  readonly quantity: number;
  /**
   * As typed, not as a number.
   *
   * A half-entered "12." is a valid thing to be holding mid-keystroke and is not a
   * number; storing it as one would round it away under the MR's thumb. The
   * caller parses it once, on send, where a failure can be shown against the line
   * that caused it.
   */
  readonly declaredValueInr: string;
  /** What is wrong with this line and what right looks like. */
  readonly error?: string;
}

export type SampleLinePatch = Partial<
  Pick<SampleLine, 'kind' | 'itemName' | 'quantity' | 'declaredValueInr'>
>;

/** The monthly ceiling, when something authoritative has supplied one. */
export interface SamplesCap {
  readonly used: number;
  readonly limit: number;
  /** "packs" — the unit the limit counts, in the MR's words. */
  readonly unitLabel: string;
}

export interface SamplesScreenProps {
  readonly doctorName: string;
  /** "14 August" — formatted by the caller. This component does no date work. */
  readonly dateLabel: string;
  readonly lines: readonly SampleLine[];
  readonly onChangeLine: (id: string, patch: SampleLinePatch) => void;
  readonly onAddLine: () => void;
  /** Absent on the only remaining line: a screen with nothing on it has no purpose. */
  readonly onRemoveLine: (id: string) => void;
  readonly onRecord: () => void;
  /**
   * What the app is and is not checking against the UCPMP cap. Required, and
   * required to stay required — see the note at the top of this file.
   */
  readonly capNote: string;
  /** Omit until an endpoint computes it. Never assemble one on the device. */
  readonly cap?: SamplesCap | null;
  readonly busy?: boolean;
  /** "Saved on this phone…" — a completion, not a failure. */
  readonly saved?: string | null;
  readonly loading?: boolean;
  readonly failure?: { readonly title: string; readonly detail: string } | null;
  /**
   * FE-D2 6. Why the last press could not go ahead. Shown above the form and never instead of
   * it; the caller clears it on the next press.
   */
  readonly actionFailure?: { readonly title: string; readonly detail: string } | null;
  /** UX polish. Back to the visit once the lines are recorded -- the outcome was a dead end. */
  readonly onDone?: () => void;
  /** `FE-W188`. The screen's Back control (`Screen`'s `onBack`). */
  readonly onBack?: () => void;
}

/** `FE-W152`. Keys, not words: the labels are read at render, in the app's current language. */
const KIND_OPTIONS: readonly { readonly value: SampleLineKind; readonly label: TextKey }[] = [
  { value: 'sample', label: 'samples.kindSample' },
  { value: 'input', label: 'samples.kindInput' },
];

const useStyles = makeStyles((theme) => ({
  head: { gap: tokens.space.xxs },
  lines: { gap: tokens.space.md },
  meter: { flexDirection: 'row', alignItems: 'baseline', gap: tokens.space.sm },
  track: {
    height: tokens.space.sm,
    borderRadius: tokens.radius.sm,
    backgroundColor: theme.color.wash,
    overflow: 'hidden',
  },
  fill: { height: '100%', backgroundColor: theme.color.accent },
  foot: { gap: tokens.space.sm },
}));

/** Clamped, because a server that reports 13 of 12 must not draw past the track. */
const fillWidth = (cap: SamplesCap): `${number}%` => {
  if (cap.limit <= 0) return '0%';
  return `${String(Math.min(100, Math.round((cap.used / cap.limit) * 100)))}%` as `${number}%`;
};

export const SamplesScreen = ({
  doctorName,
  dateLabel,
  lines,
  onChangeLine,
  onAddLine,
  onRemoveLine,
  onRecord,
  capNote,
  cap = null,
  busy = false,
  saved = null,
  loading = false,
  failure = null,
  actionFailure = null,
  onDone,
  onBack,
}: SamplesScreenProps): ReactNode => {
  const { t } = useT();
  const styles = useStyles();
  const back = onBack === undefined ? {} : { onBack };
  if (failure !== null) {
    return (
      <Screen {...back}>
        <Title>{t('samples.title')}</Title>
        <Banner detail={failure.detail} title={failure.title} tone="critical" />
      </Screen>
    );
  }

  const removable = lines.length > 1;
  const kindOptions = KIND_OPTIONS.map((option) => ({
    value: option.value,
    label: t(option.label),
  }));

  return (
    <Screen
      scrollable
      {...back}
      footer={
        <View style={styles.foot}>
          {saved === null ? null : (
            // Not a banner with a warning tone: the work landed. §02 keeps the
            // coloured tones for conditions the MR still has to do something about.
            //
            // FE-D12 item 4. Here, beside the button just pressed. At the top of the form it was
            // off-screen by the time the rep pressed Record, and all they saw was the form clearing.
            <>
              <Banner detail={saved} title={t('samples.recordedTitle')} tone="info" />
              {onDone === undefined ? null : (
                <Button label={t('common.backToVisit')} onPress={onDone} variant="secondary" />
              )}
            </>
          )}
          <Button
            label={t('samples.record')}
            loading={busy}
            loadingLabel={t('samples.recording')}
            note={t('samples.recordNote')}
            onPress={onRecord}
          />
        </View>
      }
    >
      <View style={styles.head}>
        <Title>{t('samples.title')}</Title>
        {/* `FE-W178`. The line under a screen title is `Secondary`, as on the call report. */}
        <Secondary>{`${doctorName} · ${dateLabel}`}</Secondary>
      </View>

      {actionFailure === null ? null : (
        <Banner detail={actionFailure.detail} title={actionFailure.title} tone="critical" />
      )}

      {loading ? <Spinner label={t('samples.loading')} /> : null}

      <View style={styles.lines}>
        {lines.map((line) => (
          <Card key={line.id}>
            <TextField
              autoCapitalize="sentences"
              help={t('samples.itemHelp')}
              label={t('samples.itemLabel')}
              onChangeText={(itemName) => {
                onChangeLine(line.id, { itemName });
              }}
              value={line.itemName}
              {...(line.error === undefined ? {} : { error: line.error })}
            />

            <Select
              label={t('samples.kindLabel')}
              onChange={(kind) => {
                onChangeLine(line.id, { kind: kind === 'input' ? 'input' : 'sample' });
              }}
              options={kindOptions}
              value={line.kind}
            />

            <Stepper
              label={t('samples.packs')}
              onChange={(quantity) => {
                onChangeLine(line.id, { quantity });
              }}
              value={line.quantity}
            />

            <TextField
              help={t('samples.valueHelp')}
              keyboardType="number-pad"
              label={t('samples.valueLabel')}
              onChangeText={(declaredValueInr) => {
                onChangeLine(line.id, { declaredValueInr });
              }}
              value={line.declaredValueInr}
            />

            {removable ? (
              // `destructive` and placed at the end of the card rather than beside
              // the primary action: §05 keeps a removal out of the reach zone so a
              // resting thumb cannot delete a line the MR just typed.
              <Button
                label={t('samples.remove')}
                onPress={() => {
                  onRemoveLine(line.id);
                }}
                variant="destructive"
              />
            ) : null}
          </Card>
        ))}
      </View>

      <Button label={t('samples.add')} onPress={onAddLine} variant="secondary" />

      <Card>
        {/* Plain words first; the regulation's name stays, for whoever is asked about it. */}
        <Label muted>{t('samples.capHeading')}</Label>
        {cap === null ? null : (
          <>
            <View style={styles.meter}>
              <Figure>{String(cap.used)}</Figure>
              {/* `FE-W178`. A figure's caption is `Secondary`, as Today's "visits attended" is. */}
              <Secondary>{t('samples.capOf', { limit: cap.limit, unit: cap.unitLabel })}</Secondary>
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, { width: fillWidth(cap) }]} />
            </View>
          </>
        )}
        <BodyText>{capNote}</BodyText>
      </Card>
    </Screen>
  );
};
