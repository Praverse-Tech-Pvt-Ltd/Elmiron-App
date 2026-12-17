-- Managers and admins can play a voice note from their own team / company.
--
-- Until now the audio bucket had no read path at all: "an MR does not download audio back, and a
-- manager never listens to it" (20260815000300). The owner decided on 17 Dec 2026 that a field
-- manager and an admin may play a voice note, so this opens exactly that, and nothing else:
--
--   * VOICE NOTES ONLY. Visit recordings (`recordings`) stay unreadable by anyone in the field.
--   * ROLE: field_manager and admin. An MR keeps no read path to audio.
--   * SCOPE: the voice note's author must be in `visible_user_ids()`, which already carries the
--     tenant boundary (a manager's team, an admin's own organisation, never another company).
--   * LIVE ONLY: uploaded, not destroyed, not due for destruction. Retention is unchanged.
--   * EVERY PLAY IS AUDITED, AND THE AUDIT IS NOT OPTIONAL. The storage rule below opens an object
--     only while the caller has an audit row for that voice note from the last five minutes. The
--     only thing that writes that row is `listen_to_voice_note`, so reading without logging is
--     impossible: there is no path to the file that skips the log.

create or replace function public.listen_to_voice_note(p_voice_note_id uuid)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := (select auth.uid());
  v_role public.app_role;
  v_note public.voice_notes%rowtype;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  select p.role into v_role
    from public.user_profiles p
   where p.id = v_uid and p.is_active is true;

  if v_role is null or v_role not in ('field_manager', 'admin') then
    raise exception 'only a field manager or an admin can play a voice note'
      using errcode = '42501';
  end if;

  select * into v_note from public.voice_notes n where n.id = p_voice_note_id;

  -- One answer for "does not exist" and "not yours to hear", so the call cannot be used to probe
  -- for ids in another team or another company.
  if not found
     or v_note.mr_id not in (select public.visible_user_ids())
     or v_note.upload_status <> 'uploaded'
     or v_note.purge_state <> 'live'
     or v_note.storage_key is null then
    raise exception 'this voice note is not available' using errcode = 'P0002';
  end if;

  insert into public.audit_log (actor_id, actor_role, action, table_name, row_id)
  values (v_uid, v_role, 'select', 'voice_notes', v_note.id::text);

  return v_note.storage_key;
end
$$;

revoke all on function public.listen_to_voice_note(uuid) from public, anon;
grant execute on function public.listen_to_voice_note(uuid) to authenticated;

-- The storage rule asks this. It repeats every check, so a signed URL can only be made for a note
-- the caller may hear AND has just logged hearing.
create or replace function public.may_hear_voice_note_object(p_storage_key text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.voice_notes n
      join public.user_profiles me on me.id = (select auth.uid())
     where n.storage_key = p_storage_key
       and me.is_active is true
       and me.role in ('field_manager', 'admin')
       and n.mr_id in (select public.visible_user_ids())
       and n.upload_status = 'uploaded'
       and n.purge_state = 'live'
       and exists (
         select 1 from public.audit_log a
          where a.actor_id = me.id
            and a.action = 'select'
            and a.table_name = 'voice_notes'
            and a.row_id = n.id::text
            and a.occurred_at > clock_timestamp() - interval '5 minutes'
       )
  );
$$;

revoke all on function public.may_hear_voice_note_object(text) from public, anon;
grant execute on function public.may_hear_voice_note_object(text) to authenticated;

create policy audio_select_manager_voice_note
  on storage.objects for select to authenticated
  using (bucket_id = 'audio' and public.may_hear_voice_note_object(name));
