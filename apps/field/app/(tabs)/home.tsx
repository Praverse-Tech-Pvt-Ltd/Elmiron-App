import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Redirect, useRouter } from 'expo-router';
import {
  Banner,
  BodyText,
  ListRow,
  PendingSyncSection,
  Screen,
  TodayScreen,
  Title,
  t,
  useLanguage,
} from '@fieldforce/ui';
import { heldAudioIds } from '../../src/sync/upload-conditions';
import { useDataNote, useUploadSnapshot } from '../../src/sync/use-upload-snapshot';
import { useSession } from '../../src/session';
import { loadQueueState, onQueueChanged, queueOwner } from '../../src/sync/async-storage-store';
import { indicatorStateFor } from '../../src/sync/indicator';
import { usePulledStore } from '../../src/sync/pulled-store';
import { doctorsFromStore, pendingVisits, visitsFromStore } from '../../src/sync/selectors';
import type { QueueLoad } from '../../src/sync/async-storage-store';
import { summariseDay } from '../../src/today/plan';
import { visitsAsWitnessed } from '../../src/capture/visit';
import { beatPlanView, onPlanDoctorIds } from '../../src/today/beat-plan-view';
import { clockIn, dayMonthIn } from '../../src/today/territory-day';
import type { TerritoryZone } from '../../src/today/territory-day';
import type { DayOrigin, PullFailure } from '../../src/sync/pulled-store';
import { SESSION_EXPIRED, sessionExpired } from '../../src/sync/explanation';
import { notPermittedDetail, refusedDetail } from '../../src/errors/plain';
import { LiveTrackingHomeControls } from '../../src/tracking/home-controls';
import { LiveTrackingStatusLine } from '../../src/tracking/status-line';
import { removalWording } from '../../src/sync/pull';

/**
 * **`FE-W40` B5. Why there is no day — and an EXPIRED anchor gets its own sentence.**
 *
 * The generic detail says the app could not reach the server, which is true and useless
 * here: the MR has a phone full of their visits and an app refusing to name a date. When
 * the anchor is the reason, say so, and say when it was — "your last sync was yesterday
 * evening" is something a person can act on, and "could not reach the server" is not.
 *
 * **Nothing here asserts a day.** The expired sentence names the instant the server DID
 * give and then declines to extrapolate from it. That is the whole of option D's second
 * half: past the bound, fall back to A's behaviour, but with a reason.
 */
const dayDetail = (origin: DayOrigin, zone: TerritoryZone, failure: PullFailure): string => {
  if (origin.kind === 'expired') {
    return t('today.lastSyncOtherDay', {
      date: dayMonthIn(origin.asOf, zone),
      time: clockIn(origin.asOf, zone),
    });
  }
  return failure.kind === 'refused'
    ? refusedDetail(failure.refusal.sqlState)
    : t('today.unreachable');
};

/**
 * The role-aware shell. Which destinations exist depends on the role in the token.
 *
 * This is navigation, not permission. The server denies what the role may not do
 * whether or not a route is reachable — hiding a row is a courtesy to the user, and
 * if the API ever returns something this app should not show, that is a backend bug
 * to report rather than something to filter away here.
 */
/**
 * `FE-W182`. The role in words for the two roles this shell is shown to. It printed the token's
 * own value — "Signed in as field_manager" — on a client's phone. A role this app does not know is
 * still named exactly as the server issued it: that line is how support sees which role it was.
 */
const signedInLine = (role: string | null): string => {
  switch (role) {
    case 'field_manager':
      return t('home.signedInAsManager');
    case 'admin':
      return t('home.signedInAsAdmin');
    default:
      return t('home.signedInAs', { role: role ?? t('home.unknownRole') });
  }
};

const destinationsFor = (role: string): readonly { title: string; detail: string }[] => {
  switch (role) {
    case 'field_manager':
      return [{ title: t('home.team'), detail: t('home.teamDetail') }];
    default:
      return [{ title: t('home.admin'), detail: t('home.adminDetail') }];
  }
};

/**
 * An MR's home is their day — Phase 2 B1, which replaces the "My day — FE-W3"
 * placeholder row that stood here.
 *
 * Every other role keeps the destination shell. A rep's day view is not a manager's
 * home, and rendering one for them would be a screen pretending to be about work
 * they do not do.
 */
const MrToday = (): ReactNode => {
  // `FE-W145`. Subscribed, so a language change repaints Today and every line built below.
  useLanguage();
  const router = useRouter();
  // `FE-W44`. The LOAD, not the state: an unreadable queue is not an empty one, and
  // "Everything sent" over a queue this app could not read is the worst thing it says.
  // W2-B C / `BE-W151`. `null` until the first read lands. This started as an EMPTY queue, so every
  // mount drew "Everything sent" before the queue had been read at all -- seen on the emulator.
  const [queue, setQueue] = useState<QueueLoad | null>(null);
  // MR-14 B2/B3. The day comes from the store the pull maintains, not from
  // `createClientForScenario()`. This line is the read conversion.
  const {
    store,
    status,
    notice,
    failure: pullFailure,
    removals,
    zone,
    today,
    dayOrigin,
    refresh,
    serverTime,
  } = usePulledStore();
  // `FE-W136`. What WiFi-only is holding right now, so the sync line can say "waiting for WiFi".
  const uploadSnapshot = useUploadSnapshot();
  // `FE-W138`. The month's note, when the MR asked for it and this app's uploads passed 100 MB.
  const dataNote = useDataNote(serverTime);

  useEffect(() => {
    // B2. The queue is read on every visit to this screen rather than once, because
    // an MR who checks in offline and comes straight back here must see the item
    // waiting — a home screen that says "everything sent" over an unsent check-in
    // is the single most damaging thing this app could tell them.
    //
    // W2-B C / `BE-W151`. **It was not.** The effect ran once per MOUNT and a tab stays mounted, so
    // offline on the emulator this screen said "Everything sent" over six queued writes -- the
    // sentence above, verbatim. Now it re-reads whenever the queue is written: work queued on another
    // screen, a flush that lands while this one is in view, a change of who is signed in.
    let live = true;
    const read = (): void => {
      void loadQueueState().then((next) => {
        if (live) setQueue(next);
      });
    };
    read();
    const stop = onQueueChanged(read);
    return () => {
      live = false;
      stop();
    };
  }, []);

  // B5. `done` and `notMet` are the SERVER's visit statuses, carried through
  // `summariseDay` unchanged. An MR who found three doctors unavailable reads three
  // not-met and no congratulation -- the count is attendance, never a score.
  // A2. `today` is the server's instant in the territory's zone. Until it arrives there
  // is no day to summarise, and the handset must not supply one -- so the screen shows
  // its loading state rather than a day computed from the wrong clock.
  //
  // MR-49 D1 / `FE-W60`. The day also includes today's PLAN stops that have no visit yet --
  // chosen by the same `beatPlanView` the Beat plan screen and the Doctors chip use, so there
  // is one definition of "today's plan". `null` (not settled, or no plan) is no stops.
  // W2-C A2 / `BE-W154`. The visits as this phone WITNESSED them: offline, a visit the rep had
  // finished was still "Next visit" here. The sync line on this screen says what is unsent.
  const visits = visitsAsWitnessed(
    visitsFromStore(store),
    queue?.kind === 'loaded' ? queue.state.items : [],
  );
  const planDoctorIds =
    onPlanDoctorIds(
      beatPlanView({
        status,
        today,
        plans: [...store.beat_plan.values()],
        entries: [...store.beat_plan_entry.values()],
        visits,
        doctors: doctorsFromStore(store),
      }),
    ) ?? new Set<string>();
  const summary =
    today === null ? null : summariseDay(visits, doctorsFromStore(store), today, planDoctorIds);
  const startedAt = summary?.startedAt ?? null;
  const next = summary?.next ?? null;

  // B6 and B8, through one channel. `notice` is null on an ordinary sync and the
  // removals list is empty, so this is an empty array and TodayScreen renders nothing
  // -- the silence B6 requires, asserted rather than assumed.
  const notices = [
    ...(notice === null ? [] : [{ title: notice.title, body: notice.body }]),
    // B8. `removalWording` says "no longer yours" for out_of_scope and never
    // "deleted" -- false for a reassignment, and dangerously so for consent.
    ...removals.map((removal) => ({
      title: removal.reason === 'out_of_scope' ? t('today.recordMoved') : t('today.recordRemoved'),
      // `FE-W144`. Worded now, from the reason, so it follows a language change.
      body: removalWording(removal.reason),
    })),
  ];

  // A refusal is its own state, never an empty day. An empty day and a refused one
  // look identical to an MR, and only one of them means they can stop working.
  // **MR-26 B4. A failed refresh is not an empty day.** Third instance of this, and the one
  // that matters most, because Today is where an MR starts.
  //
  // The banner was keyed on `pullFailure` alone, so a refresh failing hid a day the app
  // already had. The case that matters is the ordinary one: an MR working with the app open
  // walks into a basement, the next background pull fails, and the day they were reading
  // vanishes underneath them. With visits in the store the day is STALE, not absent, and
  // staleness is the sync indicator's job -- it is already on this screen and hides nothing.
  //
  // **What this deliberately does NOT change, because it must not: a COLD START offline.**
  // `today` comes from the pull's `serverTime` and is not persisted, so after a restart with
  // no signal `summary` is null and this banner still fires. That is CORRECT. MR-15 A2's rule
  // is that the territory's day comes from the SERVER's clock, never the handset's -- an app
  // that guessed the date from the device would put visits on the wrong day, which is the
  // defect `territory-day.ts` exists to prevent. With no server clock the app does not know
  // what day it is, and saying so is the only honest answer.
  //
  // That leaves a real gap -- an MR who cold-starts in a basement sees no day at all -- and it
  // is registered as FE-W40 rather than closed here, because closing it means deciding whether
  // a persisted `serverTime` plus elapsed time is an acceptable substitute for asking, and that
  // trades against the exact rule above.
  //
  // `not_permitted` stays unconditional. That is a server DECISION about this MR's access,
  // not a silence, and it must be shown even over a cached plan.
  const nothingToShow = summary === null;
  const failure =
    pullFailure === null
      ? null
      : sessionExpired(pullFailure)
        ? SESSION_EXPIRED
        : pullFailure.kind === 'refused' && pullFailure.refusal.code === 'not_permitted'
          ? {
              title: t('today.noAccess'),
              detail: notPermittedDetail(),
            }
          : nothingToShow
            ? {
                title: t('today.couldNotLoad'),
                detail: dayDetail(dayOrigin, zone, pullFailure),
              }
            : null;

  /**
   * `BE-W176` — unplanned visits this phone made that the server has not put on a day yet. NOT part of
   * Today: MR-47 keeps the day the server's, so they are listed apart, with no day, and leave this list
   * when the pull returns the server's copy. A refused one opens the queue screen, where the refusal
   * and the outbox's own recovery are.
   */
  const pending = pendingVisits(
    queue?.kind === 'loaded' ? queue.state : { items: [], rejections: {} },
    visitsFromStore(store),
    queueOwner(),
  ).map((entry) => {
    const doctor = doctorsFromStore(store).find((d) => d.id === entry.visit.doctorId);
    const clinic = doctor?.clinicAddresses.find((c) => c.id === entry.visit.clinicAddressId);
    return {
      id: entry.visit.id,
      doctorName: doctor?.fullName ?? t('today.doctorNotOnPhone'),
      clinic: clinic === undefined ? null : `${clinic.label}, ${clinic.city}`,
      reason: entry.visit.unplannedReason ?? '',
      state: entry.state,
      problem: entry.problem,
    };
  });

  return (
    <TodayScreen
      dayLabel={t('today.title')}
      // Celadon: the date beside the title, from the server's clock in the territory's zone — never
      // this phone's own clock, which is what the rest of this screen is careful not to trust.
      dateLabel={serverTime === null ? null : dayMonthIn(serverTime, zone)}
      startedLabel={
        startedAt === null ? null : t('today.started', { time: clockIn(startedAt, zone) })
      }
      dayAsOfLabel={
        dayOrigin.kind === 'anchored'
          ? t('today.dayAsOf', { time: clockIn(dayOrigin.asOf, zone) })
          : null
      }
      planned={summary?.planned ?? 0}
      done={summary?.done ?? 0}
      notMet={summary?.notMet ?? 0}
      stillOnPlan={summary?.stillOnPlan ?? 0}
      next={
        next === null
          ? null
          : {
              doctorName: next.doctorName,
              clinic: next.clinic,
              // B4. "Not arrived yet" is not the same as "there is none".
              clinicPending: next.clinicPending,
              // MR-49 D2 / `FE-W59`. A visit the MR is inside says when they checked in; the
              // schedule of another day read as "Scheduled 13:00" for a visit under way.
              scheduledLabel: next.inProgress
                ? next.startedAt === null
                  ? null
                  : t('today.checkedIn', { time: clockIn(next.startedAt, zone) })
                : next.scheduledFor === null
                  ? null
                  : t('today.scheduled', { time: clockIn(next.scheduledFor, zone) }),
              inProgress: next.inProgress,
            }
      }
      sync={
        queue === null
          ? null
          : indicatorStateFor(
              queue,
              zone,
              queue.kind === 'loaded' ? heldAudioIds(queue.state.items, uploadSnapshot).length : 0,
            )
      }
      onOpenQueue={() => {
        router.push('/queue');
      }}
      onOpenTransparency={() => {
        router.push('/transparency');
      }}
      onFindDoctor={() => {
        router.push('/doctors');
      }}
      onOpenRoute={() => {
        router.push('/beat-plan');
      }}
      onOpenDayEnd={() => {
        router.push('/day-end');
      }}
      onAddUnplannedVisit={() => {
        router.push('/unplanned-visit');
      }}
      {...(next === null
        ? {}
        : {
            onStartNextVisit: () => {
              router.push(`/visit/${next.visitId}`);
            },
          })}
      loading={status === 'loading' || today === null}
      failure={failure}
      notices={notices}
      onRetry={refresh}
      after={
        <>
          {/*
            `FE-W138`. "A note on home, nothing stops working." Attention, never critical: going over
            is the MR's information, not a failure. The way out is the setting itself.
          */}
          {dataNote === null ? null : (
            <Banner
              tone="attention"
              title={dataNote.title}
              detail={dataNote.detail}
              action={{
                label: t('today.dataSettings'),
                onPress: () => {
                  router.push('/data-settings');
                },
              }}
            />
          )}
          {/* `FE-W71`. Live location says what it is doing; nothing when the build has it off. */}
          <LiveTrackingStatusLine
            compact
            onOpen={() => {
              router.push('/live-tracking');
            }}
          />
          {/* `FE-W220`. Start and stop from here, once the notice is accepted. */}
          <LiveTrackingHomeControls
            onOpenLocation={() => {
              router.push('/onboarding/location');
            }}
          />
          <PendingSyncSection
            items={pending}
            onOpen={(item) => {
              router.push(item.state === 'refused' ? '/queue' : `/visit/${item.id}`);
            }}
          />
        </>
      }
    />
  );
};

export default function Home(): ReactNode {
  useLanguage();
  const { status, role } = useSession();

  if (status === 'signed-out') return <Redirect href="/sign-in" />;

  // An MR's Today owns its Screen, so its actions can be pinned (`TodayScreen`'s footer).
  if (role === 'mr') return <MrToday />;

  return (
    <Screen scrollable>
      {/* `FE-W178`. A screen's title is `Title`, as on every other tab; `Heading` is a card's. */}
      <Title>{t('today.title')}</Title>
      <BodyText muted>{signedInLine(role)}</BodyText>
      {destinationsFor(role ?? 'mr').map((destination) => (
        <ListRow key={destination.title} title={destination.title} detail={destination.detail} />
      ))}
    </Screen>
  );
}
