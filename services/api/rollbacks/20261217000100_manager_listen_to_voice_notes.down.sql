-- Rollback for 20261217000100_manager_listen_to_voice_notes.
--
-- What rolling back MEANS: nobody can play a voice note again. The storage rule that opened the
-- `audio` bucket to a manager or admin goes, and so do the two functions behind it, so the bucket
-- has no read path at all, as it had before. The `audit_log` rows already written by plays are
-- NOT removed: the log is append-only. Nothing about the audio or its retention changes. The
-- console's "Voice notes" card and the app's playback must be rolled back with this: they would
-- call a function that no longer exists and show "could not be opened".
--
-- Roll back 20261217000200_mr_plays_own_voice_notes FIRST if it was applied (its own file restores
-- the manager-only bodies); this file then removes them.
--
-- Apply by hand: psql "$SUPABASE_DB_URL" -f <this file>

drop policy if exists audio_select_manager_voice_note on storage.objects;
drop function if exists public.may_hear_voice_note_object(text);
drop function if exists public.listen_to_voice_note(uuid);
