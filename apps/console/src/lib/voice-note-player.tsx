'use client';

import { useState } from 'react';
import type { ReactNode } from 'react';
import { browserClient } from './supabase';
import { Body } from './ui';
import { btn } from './theme-css';

/**
 * Play one voice note — a field manager for their team's, an admin for their company's.
 *
 * Two steps, and the first is the one that matters: `listen_to_voice_note` checks the caller may
 * hear this note and WRITES THE AUDIT ROW; the storage rule only opens the file for someone who has
 * just written one. So there is no path to the audio that is not logged. The file is fetched only on
 * the click, never when the page loads, and the link lasts a minute.
 */

export interface VoiceNoteItem {
  readonly id: string;
  /** Already formatted for the screen, e.g. "17 Dec, 12:22". */
  readonly when: string;
  readonly seconds: number;
}

type State =
  | { readonly kind: 'idle' }
  | { readonly kind: 'loading' }
  | { readonly kind: 'ready'; readonly url: string }
  | { readonly kind: 'failed'; readonly message: string };

const length = (seconds: number): string =>
  seconds < 60
    ? `${String(seconds)} sec`
    : `${String(Math.floor(seconds / 60))} min ${String(seconds % 60)} sec`;

const refusal = (message: string): string =>
  message.includes('only a field manager')
    ? 'Only a field manager or an admin can play a voice note.'
    : message.includes('not available')
      ? 'This voice note is not available. It may be outside your team, still uploading, or already deleted.'
      : 'The voice note could not be opened. Try again in a moment.';

const Item = ({ note }: { readonly note: VoiceNoteItem }): ReactNode => {
  const [state, setState] = useState<State>({ kind: 'idle' });

  const open = (): void => {
    setState({ kind: 'loading' });
    const client = browserClient();
    void client.rpc('listen_to_voice_note', { p_voice_note_id: note.id }).then(
      async ({ data, error }) => {
        if (error !== null || typeof data !== 'string') {
          setState({ kind: 'failed', message: refusal(error?.message ?? '') });
          return;
        }
        const signed = await client.storage.from('audio').createSignedUrl(data, 60);
        if (signed.error !== null) {
          setState({ kind: 'failed', message: refusal('') });
          return;
        }
        setState({ kind: 'ready', url: signed.data.signedUrl });
      },
      () => {
        setState({ kind: 'failed', message: refusal('') });
      },
    );
  };

  return (
    <li className="ff-voice-note">
      <Body>
        {note.when} · {length(note.seconds)}
      </Body>
      {state.kind === 'ready' ? (
        <audio autoPlay controls src={state.url} style={{ width: '100%' }} />
      ) : (
        <button
          className={btn('primary')}
          disabled={state.kind === 'loading'}
          onClick={open}
          type="button"
        >
          {state.kind === 'loading' ? 'Opening…' : 'Play'}
        </button>
      )}
      {state.kind === 'failed' ? <Body muted>{state.message}</Body> : null}
    </li>
  );
};

export const VoiceNotePlayer = ({
  notes,
}: {
  readonly notes: readonly VoiceNoteItem[];
}): ReactNode => (
  <ul className="ff-plain-list">
    {notes.map((n) => (
      <Item key={n.id} note={n} />
    ))}
  </ul>
);
