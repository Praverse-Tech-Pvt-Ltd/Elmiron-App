// `FE-W207`: TaskManager needs the screen-off location task defined before anything can start it.
import '../src/tracking/screen-off-task';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { CormorantGaramond_500Medium } from '@expo-google-fonts/cormorant-garamond';
import { BricolageGrotesque_600SemiBold } from '@expo-google-fonts/bricolage-grotesque';
import {
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_600SemiBold,
  DMSans_700Bold,
  useFonts,
} from '@expo-google-fonts/dm-sans';
import { SessionProvider } from '../src/session';
import { AuthGate } from '../src/auth-gate';
import { OutboxFlusher } from '../src/sync/flusher';
import { bindUploadDevice } from '../src/sync/upload-conditions';
import { deviceUpload } from '../src/sync/upload-conditions-device';
import { PulledStoreProvider } from '../src/sync/pulled-store';
import { LiveTrackingProvider } from '../src/tracking/tracker';
import { PushProvider } from '../src/push/push-provider';
import { ZoneCaveatBanner } from '../src/today/ZoneCaveatBanner';
import {
  AppearanceProvider,
  ReduceMotionContext,
  useColorSchemeName,
  useTheme,
} from '@fieldforce/ui';
import { useReduceMotion } from '../src/reduce-motion';
import { loadAppLanguage } from '../src/settings/language-pref';
import { loadAppTheme } from '../src/settings/theme-pref';

/**
 * The four faces Phase 1's scale actually asks for.
 *
 * The keys are what `fontFamilyFor` returns, and they have to match exactly:
 * `useFonts` registers each face under the key it is given, so a mismatch
 * registers nothing and every screen silently falls back to the platform font —
 * which is the defect this whole change exists to fix, and it fails quietly.
 *
 * 100–300 are absent because §03 bans DM Sans below 400 anywhere, and 800/900
 * because nothing in the scale reaches them. Four faces rather than nine is
 * roughly 200KB less to ship and parse on a mid-range phone.
 */
const FACES = {
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_600SemiBold,
  DMSans_700Bold,
  // §03's single Cormorant moment. One face, one weight, one screen — loaded here
  // because `useFonts` registers everything in one call, not because the brand
  // line is part of the working scale.
  CormorantGaramond_500Medium,
  // Celadon's display face (titles, the doctor's name on the hero, the big figures). One weight.
  BricolageGrotesque_600SemiBold,
};

/**
 * How long the first paint will wait for the typeface before going without it.
 *
 * Long enough that a normal load is never seen as a flash of the wrong font,
 * short enough that a hang is a blink rather than a broken app.
 */
const FONT_DEADLINE_MS = 3_000;

/**
 * `FE-W135`. The phone's network and the WiFi-only switch, given to the outbox and the screens that
 * say what is waiting. Bound here, once, because this is the app's root -- as the flusher and the
 * store are mounted here -- and a binding made on any one screen would leave the others guessing.
 */
bindUploadDevice(deviceUpload);

/**
 * The status bar's icons follow the look: dark icons on the pale app, light icons on the dark one. Its
 * own `auto` follows the PHONE's setting, which is not what the rep chose on Me.
 */
function Chrome(): ReactNode {
  const scheme = useColorSchemeName();
  return <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />;
}

/** The stack, over the look's ground so a slide never shows the navigator's own white or black. */
function Navigator({ reduceMotion }: { readonly reduceMotion: boolean }): ReactNode {
  const theme = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: reduceMotion ? 'none' : 'slide_from_right',
        // FE-W101. The ground behind every screen, so a slide never shows the navigator's own colour
        // between the leaving screen and the arriving one. It is the active look's, not a fixed paper.
        contentStyle: { backgroundColor: theme.color.background },
      }}
    />
  );
}

/**
 * `BE-W150` (closed 9 October). There is no start-up gate here any more. FE-D2 2 stopped a release
 * build that had no `EXPO_PUBLIC_API_BASE_URL` -- the address of the `services/mock` API, which no
 * screen calls since every read and write moved to Supabase -- so a correct production build would
 * have refused to start for want of an address nothing uses. The values the app does need,
 * `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_KEY`, are still required: `src/config.ts`
 * (`loadAppConfig`) throws at import on a missing or malformed one, before anything mounts.
 */
export default function RootLayout(): ReactNode {
  return <App />;
}

function App(): ReactNode {
  const [fontsLoaded, fontError] = useFonts(FACES);
  const reduceMotion = useReduceMotion();

  /**
   * The first paint waits for the faces — but never indefinitely.
   *
   * Rendering first and letting the fonts swap in reflows every screen a beat
   * after it appears, and on sign-in that moves the field the MR is already
   * typing into. So the first paint waits.
   *
   * **It waits with a deadline, and that is not belt-and-braces.** `useFonts`
   * reports loaded or failed; it does not promise to do either. On the first run
   * of the dev build this hook did neither for as long as anyone watched, and the
   * app sat on a white screen with no error, no log and a live JS bundle — the
   * gate below was the whole cause. An app that renders nothing for ever because
   * a typeface did not arrive is worse in every way than one that renders in the
   * platform font, so after `FONT_DEADLINE_MS` it gives up waiting and paints.
   *
   * `fontError` is the same judgement for the case the hook does report: a missing
   * typeface is cosmetic, and this app is used in the field, so refusing to start
   * over one would turn a cosmetic failure into a total one.
   */
  const [waitedLongEnough, setWaitedLongEnough] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setWaitedLongEnough(true);
    }, FONT_DEADLINE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, []);

  /**
   * `FE-W142`. The phone's chosen language, read before the first paint so a Hindi reader is never
   * shown a screen of English first. Under the same deadline as the faces: a storage read that
   * never answers costs a blink, and the app then paints in English (`loadAppLanguage` never
   * throws; a failed read is English).
   */
  const [languageRead, setLanguageRead] = useState(false);
  useEffect(() => {
    void loadAppLanguage().finally(() => {
      setLanguageRead(true);
    });
  }, []);

  /**
   * The phone's chosen look (light, dark or the phone's own), read at the same moment and under the
   * same deadline, so a rep who chose dark is never shown the pale app first. `loadAppTheme` never
   * throws; a failed read is light, the default.
   */
  const [themeRead, setThemeRead] = useState(false);
  useEffect(() => {
    void loadAppTheme().finally(() => {
      setThemeRead(true);
    });
  }, []);

  if (!waitedLongEnough && (!languageRead || !themeRead || (!fontsLoaded && fontError === null))) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <AppearanceProvider>
        {/*
        FE-W101. The one answer to "Remove animations", handed to every shared component that
        animates, so a screen of animated blocks asks the platform once rather than once each.
      */}
        <ReduceMotionContext.Provider value={reduceMotion}>
          <SessionProvider>
            <AuthGate>
              {/*
            Inside AuthGate, so a signed-out session never pushes queued work with
            no token; and at the root, so an MR's offline check-ins go from whatever
            screen they happen to be on.
          */}
              <OutboxFlusher>
                {/*
              MR-14 B1. The pull's caller, at the root for the same reason the flusher is:
              every screen that reads the day reads it from here, and mounting it on one
              screen would leave the next one reading nothing. Inside AuthGate, so a
              signed-out session never pulls with no token.
            */}
                <PulledStoreProvider>
                  {/*
                `FE-W71`. The live tracker, at the root for the reason the flusher is: it must keep
                its state across screens, and it watches only while the app is on screen. Inside
                AuthGate, so it never asks anything with no token. A passthrough unless the build
                has `EXPO_PUBLIC_LIVE_TRACKING=true` and the user is a rep.
              */}
                  <LiveTrackingProvider>
                    {/*
                  `FE-W86`. Push registration after sign-in, and opening a tapped notification.
                  Inside AuthGate for the token; a passthrough unless `EXPO_PUBLIC_PUSH=true`.
                */}
                    <PushProvider>
                      <Chrome />
                      {/*
                `FE-W45`, second half. Eleven screens render a date in the territory zone and
                none of them read its `source`, so a UTC fallback has been indistinguishable
                from a real answer. One banner here rather than eleven edits, for the same
                reason the flusher and the store are here: this is where the zone lives.
              */}
                      <ZoneCaveatBanner />
                      {/*
                FE-D7 3. ONE transition for every stack screen. The design specifies none, and
                the native stack's 'default' is whatever the Android version does, so it would
                differ between the emulator and a rep's phone. With "Remove animations" on,
                none at all. Tab switches stay instant, as before.
              */}
                      <Navigator reduceMotion={reduceMotion} />
                    </PushProvider>
                  </LiveTrackingProvider>
                </PulledStoreProvider>
              </OutboxFlusher>
            </AuthGate>
          </SessionProvider>
        </ReduceMotionContext.Provider>
      </AppearanceProvider>
    </SafeAreaProvider>
  );
}
