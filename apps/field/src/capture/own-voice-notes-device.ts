import { useCallback, useEffect, useRef, useState } from 'react';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import type { AudioPlayer } from 'expo-audio';
import { t } from '@fieldforce/ui';
import { supabase } from '../supabase';

/**
 * The rep plays back their own voice notes for a visit.
 *
 * **Why this reads the server and not the phone.** A note is deleted from the phone the moment the
 * server accepts it (`push-client.ts`), so by the time anyone wants to hear it, the only copy is the
 * company's. The list is `voice_notes` as the signed-in rep (the row rules show a rep their own and
 * nobody else's); playing one is `listen_to_voice_note`, which checks the note is theirs and writes
 * the audit row, followed by a link that lasts a minute. The file is fetched only on the press.
 *
 * Nothing here can fail a recording: a list that cannot be read is an empty list, and the recorder
 * never waits for it.
 */
export interface OwnNote {
  readonly id: string;
  readonly visitId: string;
  readonly recordedAt: string;
  readonly seconds: number;
}

interface Row {
  readonly id: string;
  readonly visit_id: string;
  readonly recorded_at: string;
  readonly duration_seconds: number;
}

export const useOwnVoiceNotes = (
  /** One visit's notes, oldest first; `null` for all of the rep's notes, newest first. */
  visitId: string | null | undefined,
  /** Bump to read the list again, e.g. after a note has just been sent. */
  refreshKey: number,
): {
  readonly notes: readonly OwnNote[];
  readonly playingId: string | null;
  readonly problem: string | null;
  readonly play: (id: string) => void;
} => {
  const [notes, setNotes] = useState<readonly OwnNote[]>([]);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const player = useRef<AudioPlayer | null>(null);

  const release = useCallback((): void => {
    const current = player.current;
    player.current = null;
    if (current === null) return;
    try {
      current.remove();
    } catch {
      // Already gone: nothing is left playing, which is what was wanted.
    }
  }, []);

  useEffect(() => {
    if (visitId === undefined) return undefined;
    let cancelled = false;
    const base = supabase
      .from('voice_notes')
      .select('id, visit_id, recorded_at, duration_seconds')
      .eq('upload_status', 'uploaded')
      .eq('purge_state', 'live');
    void (
      visitId === null
        ? base.order('recorded_at', { ascending: false }).limit(50)
        : base.eq('visit_id', visitId).order('recorded_at', { ascending: true })
    ).then(({ data, error }) => {
      if (cancelled || error !== null) return;
      setNotes(
        (data as readonly Row[]).map((row) => ({
          id: row.id,
          visitId: row.visit_id,
          recordedAt: row.recorded_at,
          seconds: row.duration_seconds,
        })),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [visitId, refreshKey]);

  // Leaving the screen stops whatever is playing.
  useEffect(() => release, [release]);

  const play = useCallback(
    (id: string): void => {
      if (playingId !== null) return;
      setProblem(null);
      setPlayingId(id);
      void (async () => {
        const asked = await supabase.rpc('listen_to_voice_note', { p_voice_note_id: id });
        if (asked.error !== null || typeof asked.data !== 'string') throw new Error('refused');
        const signed = await supabase.storage.from('audio').createSignedUrl(asked.data, 60);
        if (signed.error !== null) throw new Error('no link');
        // Out of recording mode, so it plays from the loudspeaker rather than the earpiece.
        await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
        release();
        const next = createAudioPlayer(signed.data.signedUrl);
        player.current = next;
        next.addListener('playbackStatusUpdate', (status) => {
          if (!status.didJustFinish || player.current !== next) return;
          release();
          setPlayingId(null);
        });
        next.play();
      })().catch(() => {
        release();
        setPlayingId(null);
        setProblem(t('voiceNote.playFailed'));
      });
    },
    [playingId, release],
  );

  return { notes, playingId, problem, play };
};
