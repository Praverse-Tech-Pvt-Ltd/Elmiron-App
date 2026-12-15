import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { fontFamilyFor, tokens } from '@fieldforce/ui-tokens';
import { BodyText, Display, Eyebrow, Figure, Label, Secondary, Title } from './Text';
import { Badge } from './Badge';
import { Icon } from './Icon';
import { EmptyState } from './EmptyState';
import { FadeIn } from './FadeIn';
import { ProgressSegments } from './ProgressSegments';
import { SkeletonCard } from './Skeleton';
import { Banner } from './Banner';
import { Button } from './Button';
import { Card } from './Card';
import { ListRow } from './ListRow';
import { Screen } from './Screen';
import { Spinner } from './Spinner';
import { SyncQueueIndicator } from './SyncQueueIndicator';
import type { SyncQueueState } from './SyncQueueIndicator';
import { makeStyles } from './theme';
import { useT } from './i18n';

/**
 * Phase 2 B1 — "the screen everything is judged on".
 *
 * The shape of the screen is an argument, not a layout: the next visit is the
 * largest thing, the day's progress sits under it, and the single primary action is
 * pinned at the bottom inside the reach zone (§04) because it is pressed while
 * walking.
 *
 * **What is missing from this component is the point of most of its comments.**
 * B1 also draws a travel estimate ("11 min by bike"), a distance ("2.4 km from
 * here") and a money figure (₹412 earned today). None is here, and none is
 * omitted for effort:
 *
 * - The first two need the device's position while the app is merely open, and
 *   whether this app may take that fix is an open policy question — `fe-w3-spec.md`
 *   §4 forbids writing code against an assumed answer.
 * - The money figure is `daily_mileage()`, computed server-side, with no endpoint
 *   in the contract client today. It is the screen's most load-bearing number and
 *   the worst possible one to invent on the client.
 *
 * The props below are structural for the same reason `QueueScreenProps` is:
 * `packages/ui` cannot import the app's data layer, so the binding's
 * straight-through pass is the compile-time check.
 */
export interface TodayNextVisit {
  readonly doctorName: string;
  readonly clinic: string | null;
  /**
   * MR-14 B4. The clinic address is expected and has not synced yet.
   *
   * Distinguishes "this visit has no clinic address" from "this visit's address has not
   * arrived", which `clinic: null` alone conflated — both rendered as a missing line. The
   * second is a state of the client, not a fact about the day. `clinic` is always null
   * when this is true.
   */
  readonly clinicPending: boolean;
  /** Already formatted by the caller — this component does no clock arithmetic. */
  readonly scheduledLabel: string | null;
  /**
   * MR-49 D2 / `FE-W59`. The MR is already inside this visit. The card then says "Continue",
   * not "Start", and the caller's label is when they checked in, not when it was scheduled --
   * on the Pixel 10 an in-progress visit from the 16th read "Scheduled 13:00 · Start the visit".
   */
  readonly inProgress?: boolean;
}

export interface TodayScreenProps {
  /** "Today" — the caller formats it; the device locale is the caller's problem. */
  readonly dayLabel: string;
  /**
   * Celadon: the date, on the right of the title ("30 Nov"). Formatted by the caller, in the
   * territory's zone. Null, or left out, until the server's clock has arrived — the screen then shows
   * the title alone rather than a date this phone's own clock guessed at.
   */
  readonly dateLabel?: string | null;
  /** "Started 8:55 · South Mumbai", or null before the first visit begins. */
  readonly startedLabel: string | null;
  /**
   * **`FE-W40`. "Your day as of 17:45", when the day was restored from disk rather than
   * pulled just now.** Null when the day is live, which is the ordinary case.
   *
   * A separate prop rather than folding it into `startedLabel`, which states a different
   * fact — when the MR's shift began. Putting a staleness claim in the slot that answers
   * "when did you start" would be asserting one thing in the place of another.
   *
   * **This is the honesty half of `FE-W40` and it is not decorative.** The day below it was
   * true at this instant and has not been confirmed since. Without the label the screen
   * shows a restored list that is indistinguishable from a live one, which is precisely the
   * objection recorded against option C in
   * `docs/decisions/FE-W40-cold-start-staleness.md`.
   */
  readonly dayAsOfLabel?: string | null;
  readonly planned: number;
  readonly done: number;
  /**
   * **MR-12 D3. Visits attended where the doctor was not available.**
   *
   * The copy on this screen used to claim SUCCESS -- "2 of 3 visits done", "That's the
   * day done", "Everything on the plan is complete." An MR who drove to three clinics and
   * found three doctors in theatre did their whole job and got congratulated for a day
   * they would describe as wasted. Worse, `done` counted only `completed`, so the same MR
   * read "0 of 3" -- the app telling them they had achieved nothing.
   *
   * The screens now claim ATTENDANCE, which is the thing the MR controls and the thing
   * the record actually proves. `not_met` is surfaced plainly and never as a shortfall:
   * it is attributed to the territory or the doctor and never scored against the MR, which
   * is the term the MR-11 C5 decision was taken on.
   */
  readonly notMet: number;
  /**
   * MR-49 D1 / `FE-W60`. Stops on today's beat plan with no visit yet. Counted into `planned` by
   * the caller; here it stops the screen claiming the plan is done. On the Pixel 10, after one
   * of three stops, Today said "You went to every visit on the plan".
   */
  readonly stillOnPlan?: number;
  readonly next: TodayNextVisit | null;
  /**
   * `null` while the queue has not been read yet (W2-B C): nothing is drawn, because the only
   * honest thing to say about an unread queue is nothing — the empty default said "Everything sent".
   */
  readonly sync: SyncQueueState | null;
  readonly onOpenQueue: () => void;
  /**
   * C10/A9 — "What this app records about me", reachable from home every day and
   * never buried in settings.
   *
   * Optional only because the screen behind it is not built yet, and pointing the
   * link at some other destination would make the app's own transparency promise
   * the first thing it breaks. Omit it and the row is absent; do not aim it
   * elsewhere.
   */
  readonly onOpenTransparency?: () => void;
  /**
   * B1's primary action. It opens the visit, where the MR checks in — it does not
   * check them in from here, because a check-in takes a position and a position is
   * only ever taken on the press that needs it.
   */
  readonly onStartNextVisit?: () => void;
  /**
   * S1. Renders as a line above the day, never as a blocking spinner — "a blocking
   * spinner in a waiting room is a lost visit". Whatever is already known stays on
   * screen underneath it.
   */
  readonly loading?: boolean;
  /** S2's second action: somewhere useful to go when no plan arrived. */
  readonly onFindDoctor?: () => void;
  /**
   * B7. Offered only once the day has nothing left on it — a day-end summary
   * opened at 11am would be reporting a day that is still happening. It is not the
   * primary action even then: the day being over is not something the MR has to
   * act on, and §04 reserves the pinned primary for the thing that is.
   */
  readonly onOpenDayEnd?: () => void;
  /**
   * B3. Deliberately not the primary action: opening the route is looking at the
   * day, not starting a visit, and B1's "Start the trip to Dr Iyer" cannot exist
   * honestly until check-in does.
   */
  readonly onOpenRoute?: () => void;
  /**
   * `BE-W176`. A visit nobody planned -- a doctor who called the rep in. Always offered: it needs
   * no approval (`BE-C78`), and it is never the primary action, which is the plan's next stop.
   */
  readonly onAddUnplannedVisit?: () => void;
  /** A denial or a failure the MR needs to see instead of the day. */
  readonly failure?: { readonly title: string; readonly detail: string } | null;
  /**
   * MR-14 B6 and B8. Things the SERVER said about this sync, in its own words.
   *
   * Two kinds arrive here and both are the server's sentence rather than this component's:
   * the completeness notice when a full re-sync carried no tombstones, and the wording for
   * a record that has left the MR's scope.
   *
   * **Empty must render nothing at all.** The silence is load-bearing: a notice that
   * appears on every sync teaches people to dismiss it, and then it is not there on the
   * sync where it mattered. `noticeFor` returns null when the server omits nothing, and
   * this renders that as an absence rather than as an empty container.
   */
  readonly notices?: readonly { readonly title: string; readonly body: string }[];
  /**
   * UX polish. Asks for the day again. When given, a failure that replaced the day offers
   * "Try again" -- a whole-screen banner with no action was a dead end on the first screen of
   * the day.
   */
  readonly onRetry?: () => void;
  /**
   * Content that belongs on this screen below the day and ABOVE the pinned actions -- the route
   * passes its "Not sent yet" section here, which used to render below the primary button.
   */
  readonly after?: ReactNode;
}

const useStyles = makeStyles((theme) => ({
  // FE-W102. A little air under the day's title before the first card, as B1 sets it.
  head: { gap: tokens.space.xxs, paddingBottom: tokens.space.xs },
  // Celadon: "Today" on the left and the date on the right, on one baseline.
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: tokens.space.md,
  },
  strip: { paddingTop: tokens.space.sm },
  progress: { flexDirection: 'row', alignItems: 'baseline', gap: tokens.space.sm },
  // The new design: a dashed, outlined button in the day's content — an alternative, not the primary.
  unplanned: {
    minHeight: 46,
    borderRadius: 16,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: theme.color.sage,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.space.sm,
  },
  unplannedPressed: { backgroundColor: theme.color.wash },
  unplannedText: {
    fontSize: 14.5,
    lineHeight: 20,
    fontWeight: '600',
    fontFamily: fontFamilyFor('600'),
    color: theme.color.accent,
  },
  progressTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  progressFigure: { flexDirection: 'row', alignItems: 'baseline', gap: tokens.space.sm },
  heroLines: { gap: tokens.space.xs },
  // The hero's top line: the kind of visit on the left, the scheduled time on a mint chip on the right.
  heroHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: tokens.space.sm,
  },
  heroClinic: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  // The single primary action is pinned rather than scrolled to: §04 puts it inside
  // the bottom reach zone, where a thumb already is.
  progressLink: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  progressWords: { alignItems: 'flex-end', gap: tokens.space.xxs },
  routeText: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '600',
    fontFamily: fontFamilyFor('600'),
    color: theme.color.accent,
  },
}));

export const TodayScreen = ({
  dayLabel,
  dateLabel = null,
  startedLabel,
  dayAsOfLabel = null,
  planned,
  notMet,
  done,
  stillOnPlan = 0,
  next,
  sync,
  onOpenQueue,
  onOpenTransparency,
  onStartNextVisit,
  onFindDoctor,
  onOpenRoute,
  onOpenDayEnd,
  onAddUnplannedVisit,
  loading = false,
  failure = null,
  notices = [],
  onRetry,
  after = null,
}: TodayScreenProps): ReactNode => {
  const { t } = useT();
  const styles = useStyles();
  if (failure !== null) {
    return (
      <Screen>
        <Banner
          detail={failure.detail}
          title={failure.title}
          tone="critical"
          {...(onRetry === undefined
            ? {}
            : { action: { label: t('common.tryAgain'), onPress: onRetry } })}
        />
      </Screen>
    );
  }

  // UX polish (§04's reach zone, finally honoured). At most TWO actions are pinned: the one the
  // rep came here for -- start or continue the next visit -- and adding a visit the plan did not
  // have. Everything else is reachable from the content: the next-visit card itself starts the
  // visit, the progress card opens the route, and "what this app records" sits at the end.
  const startLabel =
    next === null
      ? null
      : next.inProgress === true
        ? t('today.continueVisit', { doctor: next.doctorName })
        : t('today.startVisit', { doctor: next.doctorName });
  const footer = (
    <>
      {next === null && planned === 0 && onFindDoctor !== undefined ? (
        <Button label={t('today.findDoctor')} onPress={onFindDoctor} variant="secondary" />
      ) : null}
      {next === null && planned > 0 && stillOnPlan === 0 && onOpenDayEnd !== undefined ? (
        <Button label={t('today.howTodayEnded')} onPress={onOpenDayEnd} variant="secondary" />
      ) : null}
      {startLabel === null || onStartNextVisit === undefined ? null : (
        <Button
          {...(next?.inProgress === true ? { icon: 'back' as const } : {})}
          label={startLabel}
          onPress={onStartNextVisit}
          variant="primary"
        />
      )}
    </>
  );
  const routePress = next !== null || stillOnPlan > 0 ? onOpenRoute : undefined;
  const routeOpen = routePress !== undefined;

  return (
    <Screen scrollable footer={footer}>
      <View style={styles.head}>
        <View style={styles.titleRow}>
          <Title>{dayLabel}</Title>
          {dateLabel === null ? null : <Secondary>{dateLabel}</Secondary>}
        </View>
        {/* FE-W102. B1 sets these at 14.5 under the title — `Secondary`, not a field label. */}
        {dayAsOfLabel === null ? null : <Secondary>{dayAsOfLabel}</Secondary>}
        {startedLabel === null ? null : <Secondary>{startedLabel}</Secondary>}
      </View>

      {/*
        S1. The day underneath stays visible and interactive while this is up: the
        MR is standing in a waiting room, and a screen that blocks until the network
        answers is a visit they do not log.
      */}
      {loading ? <Spinner label={t('today.loading')} /> : null}

      {/*
        B6/B8. Rendered only when the server actually said something. `notices` is empty on
        an ordinary sync and this whole block disappears -- see the prop's comment for why
        that silence is the point rather than an optimisation.
      */}
      {notices.map((item) => (
        <Card key={`${item.title}:${item.body}`}>
          <BodyText>{item.title}</BodyText>
          {/* `FE-W178`. The server's sentence, at the prose step. */}
          <Secondary>{item.body}</Secondary>
        </Card>
      ))}

      {/*
        FE-W102. While the first plan of the day is on its way there is nothing to show yet; the
        day's two cards stand in as placeholders, at their own size, so the screen does not jump
        when the day arrives. The spinner line above still says what is happening.
      */}
      {loading && planned === 0 ? (
        <>
          <SkeletonCard hero />
          <SkeletonCard />
        </>
      ) : null}

      {loading && planned === 0 ? null : (
        <FadeIn index={0}>
          {next === null ? (
            // Two different nulls, and conflating them would be a lie in one direction
            // or the other: a day with no plan (S2) is not a day that has been worked
            // through. S2's copy never says "ask your manager for a beat plan" — that
            // hands the MR's day to somebody else.
            stillOnPlan > 0 ? (
              // MR-49 D1 / `FE-W60`. The plan is not done: stops on it have no visit yet. Said as
              // a count and a way to the route, never as "everyone on the plan".
              <Card>
                <BodyText>{t('today.stopsLeft', { count: stillOnPlan })}</BodyText>
                <Secondary>{t('today.stopsLeftDetail')}</Secondary>
              </Card>
            ) : (
              // FE-W102. Both ends of the day as designed states, words unchanged: no plan is
              // neutral, never a fault; a plan worked through carries the tick it has earned.
              <EmptyState
                detail={
                  planned === 0
                    ? t('today.noPlanDetail')
                    : notMet === 0
                      ? t('today.everyoneDetail')
                      : t('today.everyoneNotMet', { count: notMet })
                }
                kind={planned === 0 ? 'neutral' : 'success'}
                title={planned === 0 ? t('today.noPlan') : t('today.everyone')}
              />
            )
          ) : (
            <Card
              tone="hero"
              {...(onStartNextVisit === undefined ? {} : { onPress: onStartNextVisit })}
            >
              {/* Celadon: the kind of visit on the left, when it is on a mint chip on the right. */}
              <View style={styles.heroHead}>
                <Label>
                  {next.inProgress === true ? t('today.inProgress') : t('today.nextVisit')}
                </Label>
                {next.scheduledLabel === null ? null : (
                  <Badge icon="clock" label={next.scheduledLabel} tone="hero" />
                )}
              </View>
              <View style={styles.heroLines}>
                {/*
                  FE-W102. B1 sets the doctor at 29/600, tracked in: the next visit is the largest
                  thing on the screen. `Display` is the scale's step for that one large line.
                */}
                <Display>{next.doctorName}</Display>
                {next.clinic !== null ? (
                  <View style={styles.heroClinic}>
                    <Icon name="pin" size={16} small />
                    <BodyText>{next.clinic}</BodyText>
                  </View>
                ) : next.clinicPending ? (
                  // MR-14 B4. The address is expected and has not arrived. Said plainly,
                  // because silence here reads as "this visit has no clinic" -- and the one
                  // thing this screen must never do is present an absence as a fact. Never a
                  // wrong address, never an empty one dressed up as an answer.
                  <BodyText>{t('today.addressSyncing')}</BodyText>
                ) : null}
              </View>
            </Card>
          )}
        </FadeIn>
      )}

      {loading && planned === 0 ? null : (
        <FadeIn index={1}>
          <Card {...(routePress === undefined ? {} : { onPress: routePress })}>
            <View style={styles.progressTop}>
              <Eyebrow>{t('today.progressLabel')}</Eyebrow>
              {/* The catalogue's own words already end in the arrow ("See today’s route ›"). */}
              {routeOpen ? <Text style={styles.routeText}>{t('today.seeRoute')}</Text> : null}
            </View>
            <View style={styles.progressFigure}>
              <Figure>{t('common.nOfM', { n: done + notMet, m: planned })}</Figure>
              <Secondary>{t('today.visitsAttended')}</Secondary>
            </View>
            {/* FE-W102. B1's strip: the figure above, drawn. Decorative — the words carry it. */}
            {planned > 0 ? (
              <View style={styles.strip}>
                <ProgressSegments filled={done + notMet} total={planned} />
              </View>
            ) : null}
          </Card>
        </FadeIn>
      )}

      {onAddUnplannedVisit === undefined ? null : (
        <Pressable
          accessibilityRole="button"
          onPress={onAddUnplannedVisit}
          style={({ pressed }) => [styles.unplanned, pressed ? styles.unplannedPressed : null]}
        >
          <Icon name="plus" size={18} small />
          <Text style={styles.unplannedText}>{t('today.addUnplanned')}</Text>
        </Pressable>
      )}

      {sync === null ? null : (
        <FadeIn index={2}>
          <SyncQueueIndicator onPress={onOpenQueue} state={sync} />
        </FadeIn>
      )}

      {after}

      {/*
        `FE-W191`. A row, not a second green link. It sat under "Add an unplanned visit" as two
        identical centred quiet buttons (QA screenshot 06), so the page about what is recorded read
        as one more action. It is a place to read, so it is drawn as one — and it stays on Today,
        never only in Me: C10/A9 keeps it one tap from home every day.
      */}
      {onOpenTransparency === undefined ? null : (
        <ListRow
          detail={t('today.transparencyDetail')}
          icon="lock"
          onPress={onOpenTransparency}
          title={t('today.transparency')}
        />
      )}
    </Screen>
  );
};
