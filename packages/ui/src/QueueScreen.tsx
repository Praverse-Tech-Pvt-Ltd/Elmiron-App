import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { fontFamilyFor, tokens } from '@fieldforce/ui-tokens';
import type { DesignTokens } from '@fieldforce/ui-tokens';
import { BodyText, Label, Secondary, Title } from './Text';
import { Banner } from './Banner';
import { Button } from './Button';
import { Card } from './Card';
import { Screen } from './Screen';
import { Spinner } from './Spinner';
import { makeStyles, useTheme } from './theme';
import { t, useT } from './i18n';
import type { TextKey } from './i18n';

/**
 * The upload queue — the MR's only proof their day's work is safe.
 *
 * **A pure function of reducer state.** It takes state, it renders, it decides
 * nothing. Every verdict belongs to the server; this file cannot promote, demote,
 * reorder or retire an item, and there is deliberately no branch here that could.
 *
 * The props are declared structurally rather than imported from the reducer, because
 * the reducer lives in `apps/field` and a package must not depend on an app. A
 * `SyncQueueState` satisfies `QueueScreenProps` by shape, so the route binding passes
 * its state straight through and TypeScript checks the fit at that call site.
 */

/** Attempts after which the row says "still trying" instead of "waiting to send". */
export const LONG_RETRY_AFTER_ATTEMPTS = 3;

export interface QueueScreenRejection {
  /**
   * The coarse queue category, or null when the server sent none — MR-31 B3.
   *
   * Carried rather than rendered: nothing in this component displays it, and the sentence
   * the MR reads comes from `explanation` and `remedy`. Nullable because the absence is
   * now representable all the way from the wire, and a component that narrowed it would be
   * the one place left inventing a value.
   */
  readonly code: string | null;
  /** Backend's sentence. Rendered verbatim; `null` when the server sent none. */
  readonly explanation: string | null;
  /**
   * What the MR should DO about it — MR-17 B1. Rendered under Backend's sentence.
   *
   * **Two different things, deliberately kept apart.** `explanation` is the server's, says
   * what went wrong, and is displayed verbatim. This is the client's, says what to do next,
   * and is derived from the SQLSTATE through `refusalForSqlState` -- so 45001, 45004, 45007
   * and 45008 each get their own, where the queue's `code` collapses all four into
   * `internal_error`.
   *
   * `null` when there is nothing honest to say, which includes every SQLSTATE this build
   * does not recognise. Nothing renders then; a guessed remedy sends the MR to do the wrong
   * thing with no way to tell.
   */
  readonly remedy: string | null;
  readonly deadLettered: boolean;
  /**
   * Server clock, or null when the server sent none. The only timestamp this screen is
   * allowed to show — and since MR-08 C5 it is nullable, because the field used to be
   * filled with the DEVICE clock and rendered behind the words "Server recorded this
   * at". Nothing renders when it is null.
   */
  readonly receivedAt: string | null;
}

export interface QueueScreenItem {
  readonly id: string;
  readonly entity: string;
  readonly status: 'queued' | 'in_flight' | 'synced' | 'conflict' | 'failed';
  readonly attemptCount: number;
  /** Server clock, set when the server took delivery. `null` while still queued. */
  readonly syncedAt?: string | null;
}

export interface QueueScreenProps {
  readonly items: readonly QueueScreenItem[];
  readonly rejections: Readonly<Record<string, QueueScreenRejection>>;
  /** Overridable so a test can move the threshold without editing the component. */
  readonly longRetryAfterAttempts?: number;
  /**
   * S3's "Try again now". Absent until something can actually retry — a button
   * that does nothing on the screen reporting a failure is the cruellest possible
   * place for one.
   */
  readonly onRetry?: () => void;
  /**
   * S3's "Tell the help desk". Absent until there is a help desk to tell. `FE-W195`: the route
   * passes it when the build names one (`EXPO_PUBLIC_SUPPORT_EMAIL` / `_PHONE`).
   */
  readonly onContactSupport?: () => void;
  /**
   * `FE-W191`. "Last sent at 14:05" under "Everything is sent" — the server's time for the newest
   * delivery, already in the territory's clock. Null when the server has stamped nothing.
   */
  readonly lastSentLabel?: string | null;
  /** `FE-W188`. The screen's Back control. */
  readonly onBack?: () => void;
  /**
   * MR-28 C2 — what happened when the MR last pressed "Try again now", if it failed.
   *
   * `onRetry` does a network thing in the route, because `packages/ui` has no client. So
   * the route is also the only place that learns the retry could not even START — the
   * queue could not be read, the client could not be built — and it had nowhere to put
   * that. It put it nowhere: the press was silent, on the one screen an MR opens when they
   * already suspect something is wrong.
   *
   * This is deliberately NOT a queue state. Nothing here may promote, demote or reorder a
   * row, and a failed retry changes none of them; it is a sentence about the last press,
   * which is why it arrives as a prop rather than being derived from `items`.
   */
  readonly retryFailure?: string;
  /**
   * FE-D2 4 — whether the queue has been READ, which is not the same as whether it is empty.
   *
   * `reading`: the disk read has not answered, so nothing about what was sent is known. The screen
   * says it is reading and makes no claim. `unreadable`: the read failed; the caller's banner says
   * so, and "Everything is sent" must not appear under it. `read` (the default): `items` is the
   * queue, and an empty one really is "Everything is sent".
   */
  readonly readState?: 'reading' | 'unreadable' | 'read';
  /**
   * `FE-W136`. Audio that "Send audio on WiFi only" is holding RIGHT NOW -- the route knows the
   * switch and the network; this screen does not. Those rows say "Waiting for WiFi", are never
   * counted as stuck (nothing was tried), and a neutral block above them says how many.
   *
   * `onSendNow` sends them over the network the phone is on, this once. **A secondary action, not a
   * primary**: this screen still has no primary, and the design's own rule -- "the MR never spends
   * their data without being told first" -- is kept by stating the size in the button's label when
   * it is known (`sizeLabel`, e.g. "2.1 MB").
   */
  readonly waitingForWifi?: {
    readonly ids: readonly string[];
    readonly sizeLabel?: string | null;
    readonly onSendNow?: () => void;
  };
}

export type QueueRowState =
  'sent' | 'waiting' | 'waiting-wifi' | 'waiting-long' | 'refused' | 'needs-attention';

/**
 * Which of the five states a row is in.
 *
 * Exported so the presentation rule can be asserted directly rather than only
 * through rendered text. **`waiting` and `waiting-long` are the same underlying
 * state** — the server has not answered either — and the only difference is what the
 * MR is told. Nothing downstream may branch on the distinction.
 */
export const rowStateFor = (
  item: QueueScreenItem,
  rejection: QueueScreenRejection | undefined,
  longRetryAfterAttempts: number = LONG_RETRY_AFTER_ATTEMPTS,
  /** `FE-W136`. Held by "Send audio on WiFi only": not tried, so never "Still trying". */
  heldForWifi = false,
): QueueRowState => {
  if (rejection !== undefined) return rejection.deadLettered ? 'needs-attention' : 'refused';
  if (item.status === 'synced') return 'sent';
  if (heldForWifi && item.status === 'queued') return 'waiting-wifi';
  return item.attemptCount >= longRetryAfterAttempts ? 'waiting-long' : 'waiting';
};

/**
 * S3 — what is stuck, and what got through despite it.
 *
 * **Scoping the damage is the whole job of this block.** An MR who sees "upload
 * failed" at 19:10 has no way to tell whether their day's work exists. Naming the
 * entities that did go through, and the ones that did not, is the difference
 * between a bad evening and a re-entered day.
 *
 * `refused` items are deliberately NOT counted here. A refusal is the server
 * answering, and the row already carries its sentence verbatim; folding it into
 * "won't go" would turn a decision into a malfunction.
 *
 * Returns `null` when nothing is stuck, so the caller renders no block at all
 * rather than an empty reassurance.
 */
export interface QueueStuckSummary {
  readonly count: number;
  readonly stuckEntities: readonly string[];
  readonly sentEntities: readonly string[];
}

export const stuckSummaryFor = (
  items: readonly QueueScreenItem[],
  rejections: Readonly<Record<string, QueueScreenRejection>>,
  longRetryAfterAttempts: number = LONG_RETRY_AFTER_ATTEMPTS,
): QueueStuckSummary | null => {
  const stuck = items.filter((item) => {
    const state = rowStateFor(item, rejections[item.id], longRetryAfterAttempts);
    return state === 'waiting-long' || state === 'needs-attention';
  });
  if (stuck.length === 0) return null;

  const unique = (values: readonly string[]): readonly string[] => [...new Set(values)].sort();

  return {
    count: stuck.length,
    stuckEntities: unique(stuck.map((item) => item.entity)),
    sentEntities: unique(
      items.filter((item) => item.status === 'synced').map((item) => item.entity),
    ),
  };
};

/**
 * PLACEHOLDER GLYPHS.
 *
 * Basic Unicode symbols, deliberately not emoji: emoji presentation varies across
 * Android OEM font stacks and can render as tofu on exactly the Xiaomi/Oppo/Vivo
 * ROMs this product targets. Real icons arrive with the brand assets.
 *
 * Each is decorative and hidden from screen readers — the text label carries the
 * meaning. Without that, TalkBack announces "heavy check mark, Sent", which is how
 * icon-plus-label satisfies a checklist while being worse for the person it is for.
 */
const GLYPH: Readonly<Record<QueueRowState, string>> = {
  sent: '\u2713',
  waiting: '\u21BB',
  'waiting-wifi': '\u21BB',
  'waiting-long': '\u25F7',
  refused: '\u2715',
  'needs-attention': '\u2298',
};

/**
 * `FE-W191`. The glyph's ink. "Sent" carries the success green it has everywhere else — the tick on
 * a done stop, a visit's done step — and was the one grey tick in the app (QA screenshot 53). Every
 * other state keeps the muted ink: waiting is never coloured as a fault (§05).
 */
const glyphInk = (state: QueueRowState, theme: DesignTokens): string =>
  state === 'sent' ? theme.color.success : theme.color.textSecondary;

/**
 * The text label. Meaning is never carried by colour or glyph alone. `FE-W153`: keys, read at
 * render in the app's current language.
 */
const LABEL: Readonly<Record<QueueRowState, TextKey>> = {
  sent: 'queue.stateSent',
  waiting: 'queue.stateWaiting',
  // `FE-W136`. Neutral, like waiting: the MR chose this, and nothing is wrong.
  'waiting-wifi': 'queue.stateWaitingWifi',
  'waiting-long': 'queue.stateWaitingLong',
  refused: 'queue.stateRefused',
  'needs-attention': 'queue.stateNeedsAttention',
};

const useStyles = makeStyles((theme) => ({
  row: {
    paddingVertical: tokens.space.md,
    paddingHorizontal: tokens.space.md,
    // `FE-W184`. The card radius every other row has; it was the 4pt `sm`.
    borderRadius: tokens.radius.card,
    backgroundColor: theme.color.surface,
    gap: tokens.space.xs,
    // §04's absolute floor for anything tappable, from the token rather than as a
    // literal. A queue row is read more than it is tapped, so it sits at the floor
    // and not at the 70 §05 gives a visit row.
    minHeight: tokens.target.floor,
    justifyContent: 'center',
  },
  // `FE-W179`. Top-aligned: the glyph carries the label's own line height, so it sits on the label's
  // first line — on its baseline — and stays there when a translated state wraps.
  statusLine: { flexDirection: 'row', alignItems: 'flex-start', gap: tokens.space.sm },
  glyph: {
    color: theme.color.textSecondary,
    fontSize: tokens.typography.body.size,
    lineHeight: tokens.typography.body.lineHeight,
    fontWeight: '500',
    fontFamily: fontFamilyFor('500'),
  },
  empty: { gap: tokens.space.sm },
  /**
   * S3 is "the only critical colour in the whole flow", and it earns it: an upload
   * that has been tried and refused to go is a genuine failure, unlike waiting,
   * offline or refused-by-the-server, which are all normal states.
   */
  stuck: {
    borderRadius: tokens.radius.well,
    backgroundColor: theme.color.criticalFill,
    borderLeftWidth: 4,
    borderLeftColor: theme.color.critical,
    padding: tokens.space.md,
    gap: tokens.space.xs,
  },
  reassurance: {
    borderTopWidth: 1,
    borderTopColor: theme.color.hairline,
    paddingTop: tokens.space.sm,
    gap: tokens.space.xxs,
  },
  actions: { flexDirection: 'row', gap: tokens.space.sm, paddingTop: tokens.space.xs },
  grow: { flex: 1 },
}));

/**
 * UX polish. What each kind of saved work is CALLED, in the rep's words. The rows and the stuck
 * summary printed the outbox's own names -- `call_report`, `sample_and_input`, `consent_record` --
 * which told a rep that something technical was stuck rather than which piece of their day.
 * An entity this map does not know is still shown, de-underscored, rather than hidden.
 */
const ENTITY_WORDS: Readonly<Record<string, TextKey>> = {
  visit: 'queue.entityVisit',
  check_in: 'queue.entityCheckIn',
  check_out: 'queue.entityCheckOut',
  consent_record: 'queue.entityConsentRecord',
  call_report: 'queue.entityCallReport',
  sample_and_input: 'queue.entitySampleAndInput',
  voice_note: 'queue.entityVoiceNote',
  recording: 'queue.entityRecording',
  adverse_event: 'queue.entityAdverseEvent',
  // `BE-W190`. "Start my day" or "End my day", waiting to go.
  work_day: 'queue.entityWorkDay',
};

/**
 * `FE-W153`. In the app's current language; an entity this build does not know is the outbox's own
 * name, de-underscored -- a code, not a word, so it is not in the catalogue.
 */
export const entityWords = (entity: string): string => {
  const key = ENTITY_WORDS[entity];
  return key === undefined
    ? `${entity.charAt(0).toUpperCase()}${entity.slice(1).replace(/_/gu, ' ')}`
    : t(key);
};

/**
 * The same words inside a sentence: "Stuck: call report and samples left." Lower-cased, except the
 * doctor's answer, which opens with a word that keeps its capital. Lower-casing is a no-op in
 * Devanagari, so a translation is shown as written.
 */
const inSentence = (entity: string): string => {
  const words = entityWords(entity);
  return entity === 'consent_record' ? words : words.toLowerCase();
};

const list = (values: readonly string[]): string =>
  values.length <= 1
    ? (values[0] ?? '')
    : t('queue.listAnd', {
        rest: values.slice(0, -1).join(', '),
        last: values[values.length - 1] ?? '',
      });

/**
 * The block S3 puts above the rows.
 *
 * Everything in it is a fact about the queue the MR is looking at. There is no
 * "things to try" list unless there is something to try with — advice to "get on
 * WiFi and tap Send" on a screen with no Send button is advice that cannot be
 * followed.
 */
const StuckBlock = ({
  summary,
  onRetry,
  onContactSupport,
}: {
  readonly summary: QueueStuckSummary;
  readonly onRetry?: (() => void) | undefined;
  readonly onContactSupport?: (() => void) | undefined;
}): ReactNode => {
  useT();
  const styles = useStyles();
  return (
    <View accessibilityRole="alert" accessible style={styles.stuck}>
      <BodyText>{t('queue.wontGo', { count: summary.count })}</BodyText>
      {/* `FE-W189`. Sentences, at the prose step; round 1 left the block's lines at `Label`. */}
      <Secondary>
        {t('queue.stuck', { things: list(summary.stuckEntities.map(inSentence)) })}
      </Secondary>

      <View style={styles.reassurance}>
        {summary.sentEntities.length === 0 ? null : (
          <Secondary>
            {t('queue.wentThrough', { things: list(summary.sentEntities.map(inSentence)) })}
          </Secondary>
        )}
        {/*
        Said out loud, because the MR is the person most likely to assume otherwise.
        It is also literally true of this system: there is no ranking, score or
        percentile anywhere to count it against, and the backend has tests asserting
        those columns do not exist.
      */}
        <Secondary>{t('queue.notAgainstYou')}</Secondary>
      </View>

      {onRetry === undefined && onContactSupport === undefined ? null : (
        <View style={styles.actions}>
          {onRetry === undefined ? null : (
            <View style={styles.grow}>
              <Button label={t('queue.tryAgainNow')} onPress={onRetry} variant="secondary" />
            </View>
          )}
          {onContactSupport === undefined ? null : (
            <View style={styles.grow}>
              <Button label={t('queue.tellHelpDesk')} onPress={onContactSupport} variant="quiet" />
            </View>
          )}
        </View>
      )}
    </View>
  );
};

/**
 * `FE-W136`. How many recordings are waiting for WiFi, and -- when the route can do it -- the way to
 * send them now. Offline's dashed wash, because waiting is a normal state (§05: never red).
 */
const WifiBlock = ({
  count,
  sizeLabel,
  onSendNow,
}: {
  readonly count: number;
  readonly sizeLabel: string | null;
  readonly onSendNow: (() => void) | undefined;
}): ReactNode => {
  useT();
  return (
    <Card tone="offline">
      <BodyText>{t('queue.wifiWaiting', { count })}</BodyText>
      <Secondary>{t('queue.wifiDetail')}</Secondary>
      {onSendNow === undefined ? null : (
        <Button
          label={
            sizeLabel === null ? t('queue.sendNow') : t('queue.sendNowSize', { size: sizeLabel })
          }
          onPress={onSendNow}
          variant="secondary"
        />
      )}
    </Card>
  );
};

const QueueRow = ({
  item,
  rejection,
  longRetryAfterAttempts,
  heldForWifi,
}: {
  readonly item: QueueScreenItem;
  readonly rejection: QueueScreenRejection | undefined;
  readonly longRetryAfterAttempts: number;
  readonly heldForWifi: boolean;
}): ReactNode => {
  useT();
  const theme = useTheme();
  const styles = useStyles();
  const state = rowStateFor(item, rejection, longRetryAfterAttempts, heldForWifi);
  return (
    <View style={styles.row}>
      <View style={styles.statusLine}>
        {/* Decorative. The label beside it is what a screen reader announces. */}
        <Text
          importantForAccessibility="no"
          accessibilityElementsHidden
          style={[styles.glyph, { color: glyphInk(state, theme) }]}
        >
          {GLYPH[state]}
        </Text>
        <BodyText>{t(LABEL[state])}</BodyText>
      </View>
      <Label muted>{entityWords(item.entity)}</Label>
      {rejection === undefined ? null : (
        <>
          {/* Backend's sentence, verbatim. Never reworded, truncated or wrapped. */}
          {rejection.explanation === null ? null : <BodyText>{rejection.explanation}</BodyText>}
          {/*
            The client's half: what to do next. Under the server's sentence, because the
            MR needs to know what happened before what to do about it.
          */}
          {rejection.remedy === null ? null : <BodyText>{rejection.remedy}</BodyText>}
          {/*
            The server's clock, and ONLY the server's. No duration is computed anywhere
            on this screen, and nothing is rendered when the server sent no timestamp --
            this line used to print the device's clock behind the words "Server recorded
            this at", which is the app telling an MR something the server never said.
          */}
          {rejection.receivedAt === null ? null : (
            <Label muted>{t('queue.serverRecorded', { time: rejection.receivedAt })}</Label>
          )}
          {rejection.deadLettered ? <Secondary>{t('queue.canResend')}</Secondary> : null}
          {/*
            The reference support asks for. The fallback sentence has always said "Report the
            code below to support" -- and nothing below it showed one.
          */}
          {rejection.code === null ? null : (
            <Label muted>{t('queue.reference', { code: rejection.code })}</Label>
          )}
        </>
      )}
    </View>
  );
};

export const QueueScreen = ({
  items,
  rejections,
  longRetryAfterAttempts = LONG_RETRY_AFTER_ATTEMPTS,
  onRetry,
  onContactSupport,
  retryFailure,
  readState = 'read',
  waitingForWifi,
  lastSentLabel = null,
  onBack,
}: QueueScreenProps): ReactNode => {
  useT();
  const theme = useTheme();
  const styles = useStyles();
  const outstanding = items.filter((item) => item.status !== 'synced');
  const held = new Set(waitingForWifi?.ids ?? []);
  const heldHere = outstanding.filter(
    (item) => held.has(item.id) && item.status === 'queued' && rejections[item.id] === undefined,
  );
  // `FE-W136`. Held audio was never tried, so it is never "won't go" -- whatever an older attempt
  // count says. Only the stuck block is told to look past it.
  const refusedHere = outstanding.some((item) => rejections[item.id] !== undefined);
  const summary = stuckSummaryFor(
    items.filter((item) => !heldHere.includes(item)),
    rejections,
    longRetryAfterAttempts,
  );

  return (
    <Screen scrollable {...(onBack === undefined ? {} : { onBack })}>
      <Title>{t('queue.title')}</Title>

      {retryFailure === undefined ? null : (
        <Banner detail={retryFailure} title={t('queue.nothingSentTitle')} tone="critical" />
      )}

      {summary === null ? null : (
        <StuckBlock onContactSupport={onContactSupport} onRetry={onRetry} summary={summary} />
      )}

      {readState !== 'read' || heldHere.length === 0 ? null : (
        <WifiBlock
          count={heldHere.length}
          sizeLabel={waitingForWifi?.sizeLabel ?? null}
          onSendNow={waitingForWifi?.onSendNow}
        />
      )}

      {readState === 'reading' ? <Spinner label={t('queue.reading')} /> : null}

      {readState !== 'read' ? null : outstanding.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.statusLine}>
            <Text
              importantForAccessibility="no"
              accessibilityElementsHidden
              style={[styles.glyph, { color: glyphInk('sent', theme) }]}
            >
              {GLYPH.sent}
            </Text>
            {/* Reassuring, not an error. Nothing waiting is the good outcome. */}
            <BodyText>{t('queue.everythingSent')}</BodyText>
          </View>
          <BodyText muted>{t('queue.nothingWaiting')}</BodyText>
          {lastSentLabel === null ? null : <Secondary>{lastSentLabel}</Secondary>}
        </View>
      ) : (
        // Rendered in the order given. The long-retry threshold changes what a row
        // SAYS and never where it sits, because position is read as priority and
        // priority is a verdict the server owns.
        outstanding.map((item) => (
          <QueueRow
            key={item.id}
            item={item}
            rejection={rejections[item.id]}
            longRetryAfterAttempts={longRetryAfterAttempts}
            heldForWifi={heldHere.includes(item)}
          />
        ))
      )}

      {/*
        `FE-W195`. A refusal the rep cannot fix says "give the reference to your help desk" on its row;
        with no stuck block above, the way to do that is here. With a stuck block it is in the block.
      */}
      {summary !== null || onContactSupport === undefined || !refusedHere ? null : (
        <Button label={t('queue.tellHelpDesk')} onPress={onContactSupport} variant="quiet" />
      )}
    </Screen>
  );
};
