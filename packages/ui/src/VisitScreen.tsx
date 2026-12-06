import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { fontFamilyFor, tokens } from '@fieldforce/ui-tokens';
import { Banner } from './Banner';
import { Badge } from './Badge';
import { BodyText, Display, Figure, Heading, Label, Secondary } from './Text';
import { Button } from './Button';
import { Card } from './Card';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import { RecordingIndicator } from './RecordingIndicator';
import { elevationStyle } from './depth';
import { Screen } from './Screen';
import { Spinner } from './Spinner';
import { makeStyles, useTheme } from './theme';
import { useT } from './i18n';
import type { TextKey } from './i18n';

/**
 * Phase 2 B4 → B5 → B6, on one screen.
 *
 * The design splits them: B4 is an arrival prompt fired by a geofence, B5 is the
 * visit, B6 is check-out. `fe-w3-spec.md` §4a rules out background location, so
 * nothing can fire while the app is closed and B4's prompt has no trigger. What is
 * left is one screen for one visit, whose primary action changes as the visit
 * moves — which is closer to what an MR actually holds in their hand anyway: they
 * are looking at the doctor they are standing outside.
 *
 * **The action is disabled while a fix is being taken, and says so.** A check-in
 * pressed twice is two check-ins, and the second one is the MR standing in a
 * doorway wondering whether the first worked.
 *
 * **`blocked` is a sentence, not a boolean.** When a position cannot be had, the MR
 * is told which of the two reasons it is — they refused the permission, or the
 * phone could not see the sky — because those have different remedies and only one
 * of them is about them.
 */
export interface VisitScreenProps {
  readonly doctorName: string;
  readonly clinic: string | null;
  /**
   * `BE-W176` / `BE-C78`. Set for a visit the rep made without a plan: "Unplanned" and the reason.
   * Read from the visit's own `origin`, never inferred from a missing plan.
   */
  readonly unplanned?: { readonly reason: string } | null;
  /** Opens the phone's own maps app at the clinic. Absent when the clinic has no coordinates. */
  readonly onOpenDirections?: () => void;
  readonly stage: 'before' | 'during' | 'after';
  /**
   * True when the stage rests on a write this device has QUEUED and the server has not yet
   * acknowledged — MR-26 B2/B5.
   *
   * **This exists so the screen can act without claiming.** Offline, `visit.status` cannot
   * move, so before MR-26 a checked-in MR was shown "Not started" and offered nothing but
   * check-in for the rest of the visit. The client may act on a write it watched itself queue;
   * it may NOT describe that write in the words it uses for one the server has confirmed.
   *
   * So the stage advances and the WORDS change: "Checked in - waiting to send", not "You are
   * checked in". A reader who takes the sentence at face value is not misled, which is the
   * whole of the honesty rule.
   *
   * `FE-W39` is the open product question of whether a marker, nothing, or a warning is the
   * right treatment. The marker is the default because it is the only one of the three that
   * cannot be read as a false claim.
   */
  readonly stagePending?: boolean;
  /** Null once there is nothing left to do. */
  readonly actionLabel: string | null;
  readonly onAction: () => void;
  /** A fix is being taken, or the request is in flight. */
  readonly busy?: boolean;
  /** Why the visit cannot be advanced right now, in the MR's words. */
  readonly blocked?: string | null;
  /**
   * MR-50 E1 / `FE-W63`. **Which write the banner is about**, decided when the MR pressed — not
   * read off the stage at render. A queued check-in advances the stage to `during` before this
   * renders, so a stage-derived title announced the queued CHECK-IN as a check-out. Optional:
   * without it the title falls back to the stage, as before.
   */
  readonly blockedWrite?: 'check-in' | 'check-out';
  /** "Checked in 11:56" — the server's clock, formatted by the caller. */
  readonly startedLabel?: string | null;
  /** "17 min" once the visit is finished. */
  readonly durationLabel?: string | null;
  /**
   * W2-B A / `BE-C5` — one plain line when the server could not confirm the clinic.
   *
   * Under the check-in time, in the same card, in the same text style: it is a fact about the
   * check-in, not an alarm. `BE-C5` tells the rep nothing about consequences, and a warning colour
   * would say there are some.
   */
  readonly checkInCaveat?: string | null;
  /**
   * Offered only once the visit is finished. A report written before check-out is a
   * report about a visit that has not happened yet.
   */
  readonly onWriteReport?: () => void;
  /**
   * Phase 3 D6 — the recording bar, when one is running.
   *
   * **It is the first thing on the screen and cannot be scrolled away.** The
   * design cites Apple 2.5.14 and the reason is the doctor across the desk: that
   * audio is being captured has to be visible from wherever the MR has navigated
   * to, not only on the screen that started it.
   *
   * `onStop` keeps the recording; `onStopAndDelete` destroys it. Both are offered
   * because a doctor changing their mind mid-visit must not have to explain
   * themselves, and the MR needs a control that means "gone" rather than "stopped".
   */
  readonly recording?: {
    readonly elapsed: string;
    /** "Recording · agreed at 11:58" — the authority beside the fact. */
    readonly label: string;
    readonly onStop: () => void;
    readonly onStopAndDelete: () => void;
  };
  /**
   * Starts a consultation recording. Absent whenever one may not be started.
   *
   * Optional rather than always-present-and-disabled: a control the MR can see but
   * not use invites them to hunt for the reason. `recordingBlockedReason` carries
   * the sentence instead, and the two are never both present.
   */
  readonly onStartRecording?: () => void;
  /** Why no recording may be started. Shown in place of the control. */
  readonly recordingBlockedReason?: string | null;
  /**
   * MR-53 C1 — what happened to the recording that just stopped.
   *
   * Its own prop rather than folded into `failure`, because "saved on this phone, it will send when
   * you have signal" is not a failure — and rendering it as one would teach an MR to ignore the
   * banner that IS.
   */
  readonly recordingNotice?: string | null;
  /**
   * `FE-W186`. Consultation recording is switched off — for this build or this company — so a
   * doctor's "yes" starts nothing. Said under the answer, in plain words, so the rep never speaks
   * as though audio were being kept. Absent or false, the line is not drawn: a screen that may
   * record (the control is offered) or that could not ask the server must not claim it is off.
   */
  readonly recordingOff?: boolean;
  /** D7. Offered on every visit, consent or not — a voice note has no third party. */
  readonly onRecordVoiceNote?: () => void;
  /**
   * W2-C B / `BE-C36` — flag a possible side effect. Offered once the rep is in the visit, where
   * they would hear of one, and after it, in case it comes up at the door.
   */
  readonly onFlagAdverseEvent?: () => void;
  /**
   * Phase 3 — where the visit stands on the recording question.
   *
   * `unasked` is not "no". It is the ordinary state of a visit nobody has raised it
   * in, and it is why `onAsk` exists separately from an outcome: the MR chooses to
   * hand the phone over, and a screen that nagged them into it would be applying
   * the pressure the consent design spends its whole argument removing.
   */
  readonly consent?: {
    readonly outcome: 'unasked' | 'consented' | 'declined';
    /** "He agreed at 11:58" — the server's clock, formatted by the caller. */
    readonly answeredLabel?: string | null;
    /** Absent once the question has been answered. It is asked once. */
    readonly onAsk?: () => void;
  };
  /**
   * C5. Offered only *during* the visit, which is the opposite constraint to
   * `onWriteReport` and for the mirror-image reason: samples are handed over while
   * the MR is standing there, and `samples_and_inputs` grants insert only, so a
   * line recorded after check-out cannot be corrected once the visit is closed.
   */
  readonly onRecordSamples?: () => void;
  readonly loading?: boolean;
  /** The visit cannot be shown at all. Replaces the screen: there is nothing to act on. */
  readonly failure?: { readonly title: string; readonly detail: string } | null;
  /**
   * FE-D2 6. What the last press produced when it failed: refused, not saved, recording failed.
   * Shown under the heading and never instead of the visit, so the rep can try again, check out
   * or record. The caller clears it when the next action starts.
   */
  readonly actionFailure?: { readonly title: string; readonly detail: string } | null;
  /** `FE-W188`. The screen's Back control (`Screen`'s `onBack`). */
  readonly onBack?: () => void;
}

const useStyles = makeStyles((theme) => ({
  head: { gap: tokens.space.xs },
  foot: { gap: tokens.space.sm },
  /**
   * `FE-W190`. Four cells in one row, whose widths never depend on their state. The chips sized to
   * their words, so each "✓" a finished step gained widened its chip and pushed "Report" onto a
   * second line part-way through a visit (QA 19, 39).
   *
   * `FE-W198`. Four EQUAL cells were the next defect: at 360dp each is 79pt, and "With the doctor"
   * wrapped to two lines while "Report" sat in a cell twice its width (15 October re-check). Each
   * cell now starts at its own words plus a tick slot every state reserves (`tickSlot`), and the
   * row's spare width is shared out equally -- so a cell is as wide as its label needs, and still
   * no wider when its step is done. The label is "With doctor", and the side padding is `xxs`.
   */
  // Celadon: four equal columns — icon tile over its word — with a thin line running behind the tiles.
  steps: { flexDirection: 'row' },
  stepsLine: {
    position: 'absolute',
    left: '12.5%',
    right: '12.5%',
    top: 20,
    height: 2,
    backgroundColor: theme.color.wash,
  },
  step: { flex: 1, alignItems: 'center', gap: tokens.space.sm },
  stepTile: {
    width: 42,
    height: 42,
    borderRadius: tokens.radius.tile,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDone: { backgroundColor: theme.color.successFill },
  stepNow: { backgroundColor: theme.color.accent, ...elevationStyle('accent', theme.elevation) },
  stepLater: { backgroundColor: theme.color.wash },
  stepText: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '600',
    fontFamily: fontFamilyFor('600'),
    textAlign: 'center',
    flexShrink: 1,
  },
  directionsRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  // `FE-W180`. Pulled left by the screen's gutter and no further, so the pressed fill reaches the
  // screen's edge and stops there. It was pulled back by the button's whole 24pt padding to line
  // the label up with the name above — which, against a 16pt gutter, drew the pressed fill 8pt off
  // the screen. The label now sits 8pt inside the name's edge.
  directions: { alignSelf: 'flex-start', marginLeft: -tokens.space.md },
  figureRow: { flexDirection: 'row', alignItems: 'baseline', gap: tokens.space.sm },
}));

// `FE-W150`. Keys, read at render, so a language change repaints the stage line.
const STAGE_WORDS: Record<VisitScreenProps['stage'], TextKey> = {
  before: 'visit.stageBefore',
  during: 'visit.stageDuring',
  after: 'visit.stageAfter',
};

/**
 * The same three stages, for a write the server has not acknowledged yet.
 *
 * Deliberately DIFFERENT SENTENCES rather than the confirmed ones with a badge beside them:
 * a badge is easy to miss and easy to strip, and the claim lives in the sentence. "You are
 * checked in" asserts a server fact; "Checked in - waiting to send" asserts what this device
 * did, which is exactly what is known.
 *
 * `before` has no pending form and never will: nothing has been queued in that state, so
 * there is nothing to be pending about. It is present so the lookup is total.
 */
const STAGE_WORDS_PENDING: Record<VisitScreenProps['stage'], TextKey> = {
  before: 'visit.stageBefore',
  during: 'visit.stageDuringPending',
  after: 'visit.stageAfterPending',
};

type StepState = 'done' | 'now' | 'later';

/** Which icon each step wears, in the order the visit goes: in, with the doctor, out, report. */
const STEP_ICON: Readonly<Record<string, IconName>> = {
  'visit.stepCheckIn': 'login',
  'visit.stepWithDoctor': 'steth',
  'visit.stepCheckOut': 'logout',
  'visit.stepReport': 'doc',
};

/**
 * One step of the visit, as Celadon draws it: an icon on a square tile with its word beneath. The
 * step the rep is on is the accent tile with a white icon; a finished one is the soft green with the
 * accent icon; one still to come is the recessed wash. The state is also in the words a screen reader
 * hears (`spoken`), so the colour never carries it alone.
 */
const StepCell = ({
  icon,
  label,
  state,
  spoken,
}: {
  readonly icon: IconName;
  readonly label: string;
  readonly state: StepState;
  readonly spoken: string;
}): ReactNode => {
  const theme = useTheme();
  const styles = useStyles();
  return (
    <View accessible accessibilityLabel={spoken} style={styles.step}>
      <View
        style={[
          styles.stepTile,
          state === 'done' ? styles.stepDone : state === 'now' ? styles.stepNow : styles.stepLater,
        ]}
      >
        <Icon
          color={
            state === 'now'
              ? theme.color.onAccent
              : state === 'done'
                ? theme.color.accent
                : theme.color.textSecondary
          }
          name={icon}
          size={24}
        />
      </View>
      <Text
        style={[
          styles.stepText,
          { color: state === 'later' ? theme.color.textSecondary : theme.color.accent },
        ]}
      >
        {label}
      </Text>
    </View>
  );
};

export const VisitScreen = ({
  doctorName,
  clinic,
  unplanned = null,
  onOpenDirections,
  stage,
  stagePending = false,
  actionLabel,
  onAction,
  busy = false,
  blocked = null,
  blockedWrite,
  startedLabel = null,
  durationLabel = null,
  checkInCaveat = null,
  onWriteReport,
  onRecordSamples,
  onStartRecording,
  recordingBlockedReason = null,
  recordingNotice = null,
  recordingOff = false,
  onRecordVoiceNote,
  onFlagAdverseEvent,
  recording,
  consent,
  loading = false,
  failure = null,
  actionFailure = null,
  onBack,
}: VisitScreenProps): ReactNode => {
  const { t } = useT();
  const theme = useTheme();
  const styles = useStyles();
  // `FE-W188`. Spread rather than passed, so an absent handler stays absent.
  const back = onBack === undefined ? {} : { onBack };
  if (failure !== null) {
    return (
      <Screen {...back}>
        <Banner detail={failure.detail} title={failure.title} tone="critical" />
      </Screen>
    );
  }

  // UX polish. Where the rep is in the visit, as four steps they can see at once. Derived only
  // from the stage this screen already has -- the report step reads "next" after check-out and
  // claims nothing about whether one was filed, which this screen is not told.
  const steps: readonly {
    readonly key: TextKey;
    readonly label: string;
    readonly state: StepState;
  }[] = [
    {
      key: 'visit.stepCheckIn',
      label: t('visit.stepCheckIn'),
      state: stage === 'before' ? 'now' : 'done',
    },
    {
      key: 'visit.stepWithDoctor',
      label: t('visit.stepWithDoctor'),
      state: stage === 'during' ? 'now' : stage === 'after' ? 'done' : 'later',
    },
    {
      key: 'visit.stepCheckOut',
      label: t('visit.stepCheckOut'),
      state: stage === 'after' ? 'done' : 'later',
    },
    {
      key: 'visit.stepReport',
      label: t('visit.stepReport'),
      state: stage === 'after' ? 'now' : 'later',
    },
  ];

  // Only the action the rep is here for is pinned: the stage's own step, or the report after it.
  const footer =
    actionLabel === null && !(stage === 'after' && onWriteReport !== undefined) ? null : (
      <>
        {stage === 'after' && onWriteReport !== undefined ? (
          <Button label={t('visit.writeReport')} onPress={onWriteReport} />
        ) : null}
        {actionLabel === null ? null : (
          <Button
            label={busy ? t('visit.findingPosition') : actionLabel}
            loading={busy}
            onPress={onAction}
            // Celadon: the check-in wears the pin, the check-out the arrow leaving a door.
            {...(stage === 'before'
              ? { icon: 'pin' as const }
              : stage === 'during'
                ? { icon: 'logout' as const }
                : {})}
          />
        )}
      </>
    );

  const duringActions = [
    stage === 'during' && consent?.outcome === 'unasked' && consent.onAsk !== undefined,
    stage === 'during' && recording === undefined && onStartRecording !== undefined,
    stage !== 'before' && onRecordVoiceNote !== undefined,
    stage !== 'before' && onFlagAdverseEvent !== undefined,
    stage === 'during' && onRecordSamples !== undefined,
  ].some(Boolean);

  return (
    <Screen scrollable footer={footer} {...back}>
      {recording === undefined ? null : (
        <>
          {/*
            First in the tree, so it sits above everything else on the screen. The
            MR can scroll the visit; they cannot scroll this out of sight.
          */}
          <RecordingIndicator elapsed={recording.elapsed} state="recording" />
          <Label muted>{recording.label}</Label>
          <View style={styles.foot}>
            <Button
              label={t('visit.stopRecording')}
              onPress={recording.onStop}
              variant="secondary"
            />
            {/*
              `destructive`, and §05 puts a destructive control outside the reach
              zone deliberately — a resting thumb must not be able to destroy a
              recording the doctor agreed to.
            */}
            <Button
              label={t('visit.stopAndDelete')}
              onPress={recording.onStopAndDelete}
              variant="destructive"
            />
          </View>
        </>
      )}

      <View style={styles.head}>
        <Display>{doctorName}</Display>
        {clinic === null ? null : (
          <View style={styles.directionsRow}>
            <Icon color={theme.color.textSecondary} name="pin" size={16} small />
            <Secondary>{clinic}</Secondary>
          </View>
        )}
        {unplanned === null ? null : (
          <>
            <Badge label={t('visit.unplanned')} tone="info" />
            <Secondary>{unplanned.reason}</Secondary>
          </>
        )}
        {onOpenDirections === undefined ? null : (
          <View style={styles.directions}>
            <Button
              icon="nav"
              label={t('visit.directions')}
              onPress={onOpenDirections}
              variant="quiet"
            />
          </View>
        )}
      </View>

      <Card>
        <View accessibilityLabel={t('visit.progress')} style={styles.steps}>
          <View pointerEvents="none" style={styles.stepsLine} />
          {steps.map((step) => (
            <StepCell
              icon={STEP_ICON[step.key] ?? 'doc'}
              key={step.key}
              label={step.label}
              spoken={
                step.state === 'done'
                  ? t('visit.stepDone', { step: step.label })
                  : step.state === 'now'
                    ? t('visit.stepNow', { step: step.label })
                    : step.label
              }
              state={step.state}
            />
          ))}
        </View>
      </Card>

      {actionFailure === null ? null : (
        <Banner detail={actionFailure.detail} title={actionFailure.title} tone="critical" />
      )}

      {loading ? <Spinner label={t('visit.loading')} /> : null}

      <Card tone={stage === 'during' ? 'hero' : 'default'}>
        {/*
          `FE-W190`. One line where there were two saying the same thing: a confirmed check-in with
          its time reads "Checked in 15:29", not "You are checked in" above it. The stage's own
          words stay whenever they add something — "waiting to send", "Visit finished", or a
          check-in whose time has not arrived yet.
        */}
        {stage === 'during' && !stagePending && startedLabel !== null ? null : (
          <Label muted>{t((stagePending ? STAGE_WORDS_PENDING : STAGE_WORDS)[stage])}</Label>
        )}
        {durationLabel === null ? null : (
          <View style={styles.figureRow}>
            <Figure>{durationLabel}</Figure>
            {/* `FE-W178`. A figure's caption is `Secondary`, as Today's "visits attended" is. */}
            <Secondary>{t('visit.withTheDoctor')}</Secondary>
          </View>
        )}
        {startedLabel === null ? null : <BodyText>{startedLabel}</BodyText>}
        {checkInCaveat === null ? null : <BodyText>{checkInCaveat}</BodyText>}
      </Card>

      {consent === undefined || consent.outcome === 'unasked' ? null : (
        /*
          D5, and the note under it is the specification: "Read what is not here."
          No warning colour, no "are you sure", no note about consent rate, no
          explanation of what was lost, no change of tone. A declined visit is one
          of three ordinary completions — `ConsentOutcomeSchema` says so and the
          database carries no penalty flag — so this is the plainest card on the
          screen and it is the same card either way.
        */
        <Card>
          <BodyText>
            {/* W2-B B1. "He agreed" assumed the doctor's gender; the app does not know it. */}
            {consent.outcome === 'declined' ? t('visit.consentDeclined') : t('visit.consentAgreed')}
          </BodyText>
          {consent.answeredLabel == null ? null : <Label muted>{consent.answeredLabel}</Label>}
          {consent.outcome === 'consented' && recording === undefined && recordingOff ? (
            // The MR must not be left believing audio is being captured. `FE-W186`: said as what
            // it is, recording switched off, and not as "not in this build", which is the
            // developers' word for it. A sentence, so `Secondary` (`FE-W189`).
            <Secondary>{t('visit.recordingSwitchedOff')}</Secondary>
          ) : null}
        </Card>
      )}

      {blocked === null ? null : (
        // Not `critical`: a phone that cannot see a satellite, or an MR who has not
        // granted a permission, is not a failure of theirs. §02 keeps critical for
        // genuine failures, and this is a condition with a remedy.
        <Banner
          detail={blocked}
          /*
            MR-26 B4. **The title follows the STAGE.** It was hardcoded "This check-in cannot
            be sent yet", so an MR who checked out with no signal was told their CHECK-IN
            could not be sent -- about a departure, naming an arrival.
            This is defect 8's shape exactly: a message assembled from a fixed part and a
            variable part, where fixing the variable part is not fixing the message. MR-18 B3
            rewrote the call-report copy for the same reason, corrected the caller-supplied
            detail, and left the hardcoded title behind. Same defect, same file-shape, second
            instance -- which is why the rule is going into gotchas rather than just the fix.
            `before` is the only stage that can produce a check-in, so it is the only one that
            may say so.
          */
          title={
            (blockedWrite ?? (stage === 'before' ? 'check-in' : 'check-out')) === 'check-in'
              ? t('visit.checkInNotSent')
              : t('visit.checkOutNotSent')
          }
          tone="attention"
        />
      )}

      {recordingNotice === null ? null : (
        <Banner detail={recordingNotice} title={t('visit.recordingTitle')} tone="info" />
      )}
      {stage === 'during' && recording === undefined && recordingBlockedReason !== null ? (
        // The reason instead of the control. §02 keeps `attention` for a
        // condition with a remedy — a doctor who said no is not a failure.
        <Banner detail={recordingBlockedReason} title={t('visit.noRecording')} tone="attention" />
      ) : null}

      {duringActions ? (
        <View style={styles.foot}>
          <Heading>
            {stage === 'during' ? t('visit.duringThisVisit') : t('visit.afterThisVisit')}
          </Heading>
          {stage === 'during' && consent?.outcome === 'unasked' && consent.onAsk !== undefined ? (
            <Button
              label={t('visit.askAboutRecording')}
              onPress={consent.onAsk}
              variant="secondary"
            />
          ) : null}
          {stage === 'during' && recording === undefined && onStartRecording !== undefined ? (
            <Button
              label={t('visit.recordThisVisit')}
              onPress={onStartRecording}
              variant="secondary"
            />
          ) : null}
          {stage === 'during' && onRecordSamples !== undefined ? (
            <Button
              label={t('visit.recordSamples')}
              onPress={onRecordSamples}
              variant="secondary"
            />
          ) : null}
          {stage !== 'before' && onRecordVoiceNote !== undefined ? (
            <Button
              label={t('visit.recordVoiceNote')}
              onPress={onRecordVoiceNote}
              variant="secondary"
            />
          ) : null}
          {stage !== 'before' && onFlagAdverseEvent !== undefined ? (
            <Button
              label={t('visit.flagSideEffect')}
              onPress={onFlagAdverseEvent}
              variant="secondary"
            />
          ) : null}
        </View>
      ) : null}
    </Screen>
  );
};
