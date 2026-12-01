-- Rollback for `BE-W222` (20261201000100_lms_quizzes).
--
-- What rolling back MEANS: every quiz, question, option, answer key, attempt and answer is DELETED --
-- attempts are learning history and are not kept anywhere else. Courses and lessons are untouched;
-- a rep sees the lessons exactly as before and no quiz. The course loader's `:::quiz` blocks
-- (`BE-W223`) and the app's quiz screens (`FE-W221`) must be rolled back with this: the loader would
-- write tables that no longer exist, and the course outline would select them and fail.
--
-- `publish_course_version` goes back to the body `20260924000500_lms_core.sql` gave it (no quiz check).
--
-- Apply by hand: psql "$SUPABASE_DB_URL" -f <this file>

drop table if exists public.quiz_attempt_answers;
drop table if exists public.quiz_attempts;
drop table if exists public.quiz_question_keys;
drop table if exists public.quiz_options;
drop table if exists public.quiz_questions;
drop table if exists public.quizzes;

drop function if exists public.answer_quiz_question(uuid, uuid, uuid, uuid, uuid);
drop function if exists public.quiz_problems(uuid);
drop function if exists public.quiz_attempt_rows_are_history();
drop function if exists public.quiz_content_is_draft();

create or replace function public.publish_course_version(p_course_version_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller  record;
  v_version public.course_versions%rowtype;
  v_now     timestamptz := clock_timestamp();
  v_retired uuid[];
begin
  select * into v_caller from public.lms_caller();
  if v_caller.role <> 'admin' then
    raise exception 'only an admin publishes a course version' using errcode = '42501';
  end if;

  select * into v_version from public.course_versions v
   where v.id = p_course_version_id and v.organisation_id = v_caller.organisation_id
   for update;
  if v_version.id is null then
    raise exception 'course version % is not in your organisation', p_course_version_id
      using errcode = '42501';
  end if;
  if v_version.status <> 'draft' then
    raise exception 'course version % is already %', v_version.id, v_version.status
      using errcode = '22023';
  end if;
  if not exists (select 1 from public.lessons l where l.course_version_id = v_version.id) then
    raise exception 'course version % has no lessons', v_version.id using errcode = '22023';
  end if;

  -- The version it supersedes: same course, same market (null matches null).
  with superseded as (
    update public.course_versions v
       set status = 'retired', retired_at = v_now, retired_by_user_id = v_caller.user_id
     where v.course_id = v_version.course_id
       and v.status = 'published'
       and v.market_id is not distinct from v_version.market_id
    returning v.id
  )
  select coalesce(array_agg(id), '{}') into v_retired from superseded;

  update public.course_versions
     set status = 'published', published_at = v_now, published_by_user_id = v_caller.user_id
   where id = v_version.id;

  return jsonb_build_object(
    'courseVersionId', v_version.id,
    'status', 'published',
    'publishedAt', v_now,
    'retiredCourseVersionIds', to_jsonb(v_retired));
end;
$$;
