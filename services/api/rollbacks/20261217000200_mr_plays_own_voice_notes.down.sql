-- Rollback for 20261217000200_mr_plays_own_voice_notes.
--
-- What rolling back MEANS: a rep can no longer play their own voice notes. The two functions go
-- back to the bodies 20261217000100 gave them, which allow a field manager and an admin only. The
-- rep's "Notes you have sent" list and "My voice notes" screen in the app then show their Play
-- buttons but every press fails with "could not be played"; roll the app back with this. Audit
-- rows already written are kept (the log is append-only).
--
-- Apply by hand: psql "$SUPABASE_DB_URL" -f <this file>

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
