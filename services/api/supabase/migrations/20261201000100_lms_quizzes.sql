-- ============================================================================
-- BE-W222 -- LMS quizzes: short multiple-choice checks inside a course.
-- ============================================================================
--
-- `20260924000500_lms_core.sql` left assessments out on purpose: whether a training score may be seen
-- by a manager was open (X2). Decision C27 (`.ai-collab/decisions.md`) settled the buildable half: a
-- score on a LMS assessment is visible to **the rep themselves and the company admin**, never on a
-- manager surface, and there are no team averages or rankings. This migration builds to exactly that.
--
-- **The shape.**
-- * A quiz belongs to one course VERSION and is one of three kinds: `lesson` (a "check yourself" after
--   one lesson), `module` (the end of a module) or `final` (the whole course). One quiz per lesson, per
--   module, per version.
-- * A quiz is questions; a question is options. Exactly one option of a question is correct.
-- * **The answer key is a separate table** (`quiz_question_keys`) that only an admin can read. Reps
--   read a question's text and its options' labels and nothing else, so the key is never in the app
--   until the server has accepted the rep's answer for that question.
-- * **Quiz content is frozen with its version**, the same rule as lessons: every write to a quiz, a
--   question, an option or a key needs the version to be a draft. `publish_course_version` now also
--   refuses a version whose quizzes are incomplete (`quiz_problems`).
--
-- **How a rep answers.** `answer_quiz_question` takes ONE answer, grades it on the server, and returns
-- whether it was right, the right option and the explanation -- so the app can show feedback after each
-- question. An answer is **locked** once given (no second answer to the same question in an attempt);
-- repeating the same answer (a retry after a lost connection) returns the same feedback. The last answer
-- finishes the attempt and stamps its score. A rep may take a quiz as often as they like; every
-- finished attempt is kept (append-only).
--
-- **No gate.** Nothing here stops a course finishing: `complete_lesson` is unchanged. A quiz is a check,
-- not a barrier. A pass mark (`pass_percent`, default 80) only decides whether an attempt reads "passed".
--
-- **Who reads attempts.** The rep who made them, and an admin of the same company. NOT a field manager:
-- `visible_user_ids()` is deliberately not used here (C27, and `constraints.md`: never a score on the
-- manager surface). The restrictive tenant boundary stays on every table.
--
-- Rollback: services/api/rollbacks/20261201000100_lms_quizzes.down.sql

-- ----------------------------------------------------------------------------
-- 1. Tables
-- ----------------------------------------------------------------------------

create table public.quizzes (
  id                uuid primary key default gen_random_uuid(),
  -- Derived from the version by trigger.
  organisation_id   uuid not null references public.organisations (id) on delete restrict,
  course_version_id uuid not null references public.course_versions (id) on delete restrict,
  kind              text not null,
  module_id         uuid references public.course_modules (id) on delete restrict,
  lesson_id         uuid references public.lessons (id) on delete restrict,
  title             text not null,
  pass_percent      integer not null default 80,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint quizzes_title_present check (length(btrim(title)) > 0),
  constraint quizzes_pass_percent_range check (pass_percent between 1 and 100),
  constraint quizzes_kind_names_its_target check (
    (kind = 'lesson' and lesson_id is not null and module_id is null)
    or (kind = 'module' and module_id is not null and lesson_id is null)
    or (kind = 'final' and module_id is null and lesson_id is null)
  )
);

create unique index quizzes_one_per_lesson on public.quizzes (lesson_id) where kind = 'lesson';
create unique index quizzes_one_per_module on public.quizzes (module_id) where kind = 'module';
create unique index quizzes_one_final on public.quizzes (course_version_id) where kind = 'final';
create index quizzes_version_idx on public.quizzes (course_version_id);

create table public.quiz_questions (
  id                uuid primary key default gen_random_uuid(),
  organisation_id   uuid not null references public.organisations (id) on delete restrict,
  quiz_id           uuid not null references public.quizzes (id) on delete restrict,
  -- Denormalised from the quiz so the read policy and the freeze check are one lookup.
  course_version_id uuid not null references public.course_versions (id) on delete restrict,
  position          integer not null,
  prompt            text not null,
  -- The lesson this question tests: where the app sends a rep who got it wrong. Optional.
  lesson_id         uuid references public.lessons (id) on delete restrict,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint quiz_questions_position_positive check (position > 0),
  constraint quiz_questions_prompt_present check (length(btrim(prompt)) > 0),
  constraint quiz_questions_position_once unique (quiz_id, position)
);

create index quiz_questions_quiz_idx on public.quiz_questions (quiz_id, position);

create table public.quiz_options (
  id                uuid primary key default gen_random_uuid(),
  organisation_id   uuid not null references public.organisations (id) on delete restrict,
  question_id       uuid not null references public.quiz_questions (id) on delete restrict,
  course_version_id uuid not null references public.course_versions (id) on delete restrict,
  position          integer not null,
  label             text not null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint quiz_options_position_positive check (position > 0),
  constraint quiz_options_label_present check (length(btrim(label)) > 0),
  constraint quiz_options_position_once unique (question_id, position),
  -- So the key's composite foreign key can say "an option OF THIS question".
  constraint quiz_options_id_question_unique unique (id, question_id)
);

create index quiz_options_question_idx on public.quiz_options (question_id, position);

/**
 * The answer key: which option is right, and why. Admin-read only -- a rep never selects from this
 * table; `answer_quiz_question` reads it on their behalf, one answered question at a time.
 */
create table public.quiz_question_keys (
  question_id       uuid primary key references public.quiz_questions (id) on delete restrict,
  organisation_id   uuid not null references public.organisations (id) on delete restrict,
  course_version_id uuid not null references public.course_versions (id) on delete restrict,
  correct_option_id uuid not null,
  explanation       text not null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint quiz_question_keys_explanation_present check (length(btrim(explanation)) > 0),
  constraint quiz_question_keys_option_is_this_questions
    foreign key (correct_option_id, question_id)
    references public.quiz_options (id, question_id) on delete restrict
);

create table public.quiz_attempts (
  id              uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations (id) on delete restrict,
  user_id         uuid not null references public.user_profiles (id) on delete restrict,
  enrolment_id    uuid not null references public.course_enrolments (id) on delete restrict,
  quiz_id         uuid not null references public.quizzes (id) on delete restrict,
  started_at      timestamptz not null default clock_timestamp(),
  -- Null while the attempt is open; the rest are stamped together, by the server, with the last answer.
  finished_at     timestamptz,
  correct_count   integer,
  total_count     integer,
  percent         integer,
  passed          boolean,
  constraint quiz_attempts_finish_is_complete check (
    (finished_at is null and correct_count is null and total_count is null
       and percent is null and passed is null)
    or (finished_at is not null and correct_count is not null and total_count is not null
       and percent is not null and passed is not null)
  ),
  constraint quiz_attempts_counts_sane check (
    correct_count is null or (correct_count >= 0 and total_count > 0 and correct_count <= total_count
      and percent between 0 and 100)
  )
);

create index quiz_attempts_user_quiz_idx on public.quiz_attempts (user_id, quiz_id);
create index quiz_attempts_enrolment_idx on public.quiz_attempts (enrolment_id);

create table public.quiz_attempt_answers (
  id              uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations (id) on delete restrict,
  attempt_id      uuid not null references public.quiz_attempts (id) on delete restrict,
  user_id         uuid not null references public.user_profiles (id) on delete restrict,
  question_id     uuid not null references public.quiz_questions (id) on delete restrict,
  option_id       uuid not null references public.quiz_options (id) on delete restrict,
  is_correct      boolean not null,
  answered_at     timestamptz not null default clock_timestamp(),
  constraint quiz_attempt_answers_once unique (attempt_id, question_id)
);

create index quiz_attempt_answers_attempt_idx on public.quiz_attempt_answers (attempt_id);

-- ----------------------------------------------------------------------------
-- 2. The freeze, and tenancy derivation
-- ----------------------------------------------------------------------------

/**
 * Quiz content (quizzes, questions, options, keys): the version it belongs to must be a draft for any
 * insert, update or delete -- the same rule as lessons -- and tenant and version are derived from the
 * parent, never taken from the caller. A quiz may only point at a module or lesson of its own version.
 */
create or replace function public.quiz_content_is_draft()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_version_id uuid;
  v_org        uuid;
  v_status     public.course_version_status;
  v_quiz_id    uuid;
begin
  if tg_op = 'DELETE' then
    v_version_id := old.course_version_id;
  elsif tg_table_name = 'quizzes' then
    v_version_id := new.course_version_id;
  elsif tg_table_name = 'quiz_questions' then
    select q.course_version_id into v_version_id from public.quizzes q where q.id = new.quiz_id;
  elsif tg_table_name = 'quiz_options' or tg_table_name = 'quiz_question_keys' then
    select q.course_version_id into v_version_id
      from public.quiz_questions qq
      join public.quizzes q on q.id = qq.quiz_id
     where qq.id = new.question_id;
  end if;

  select v.organisation_id, v.status into v_org, v_status
    from public.course_versions v where v.id = v_version_id;

  if v_status is distinct from 'draft' then
    raise exception 'course version % is %; its quizzes cannot change', v_version_id, v_status
      using errcode = '23514';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;

  if tg_table_name = 'quizzes' then
    if new.module_id is not null and not exists (
         select 1 from public.course_modules m
          where m.id = new.module_id and m.course_version_id = v_version_id) then
      raise exception 'quizzes: module % is not part of this course version', new.module_id
        using errcode = '23514';
    end if;
    if new.lesson_id is not null and not exists (
         select 1 from public.lessons l
          where l.id = new.lesson_id and l.course_version_id = v_version_id) then
      raise exception 'quizzes: lesson % is not part of this course version', new.lesson_id
        using errcode = '23514';
    end if;
    if tg_op = 'UPDATE' and (new.course_version_id is distinct from old.course_version_id
                             or new.kind is distinct from old.kind) then
      raise exception 'quizzes: a quiz cannot move to another version or change kind'
        using errcode = '23514';
    end if;
  elsif tg_table_name = 'quiz_questions' then
    if new.lesson_id is not null and not exists (
         select 1 from public.lessons l
          where l.id = new.lesson_id and l.course_version_id = v_version_id) then
      raise exception 'quiz_questions: lesson % is not part of this course version', new.lesson_id
        using errcode = '23514';
    end if;
    if tg_op = 'UPDATE' and new.quiz_id is distinct from old.quiz_id then
      raise exception 'quiz_questions: a question cannot move to another quiz' using errcode = '23514';
    end if;
    new.course_version_id := v_version_id;
  elsif tg_table_name = 'quiz_options' or tg_table_name = 'quiz_question_keys' then
    if tg_op = 'UPDATE' and new.question_id is distinct from old.question_id then
      raise exception '%: a row cannot move to another question', tg_table_name
        using errcode = '23514';
    end if;
    new.course_version_id := v_version_id;
  end if;

  new.organisation_id := v_org;
  return new;
end;
$$;

create trigger quizzes_is_draft
  before insert or update or delete on public.quizzes
  for each row execute function public.quiz_content_is_draft();
create trigger quiz_questions_is_draft
  before insert or update or delete on public.quiz_questions
  for each row execute function public.quiz_content_is_draft();
create trigger quiz_options_is_draft
  before insert or update or delete on public.quiz_options
  for each row execute function public.quiz_content_is_draft();
create trigger quiz_question_keys_is_draft
  before insert or update or delete on public.quiz_question_keys
  for each row execute function public.quiz_content_is_draft();

/** Attempts and their answers are history: nothing updates or deletes them once written. */
create or replace function public.quiz_attempt_rows_are_history()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_table_name = 'quiz_attempt_answers' then
    raise exception 'quiz_attempt_answers is append-only' using errcode = '23514';
  end if;
  -- An attempt may be finished exactly once, by the server; nothing else about it changes.
  if tg_op = 'DELETE' then
    raise exception 'quiz_attempts is append-only' using errcode = '23514';
  end if;
  if old.finished_at is not null
     or new.id is distinct from old.id
     or new.organisation_id is distinct from old.organisation_id
     or new.user_id is distinct from old.user_id
     or new.enrolment_id is distinct from old.enrolment_id
     or new.quiz_id is distinct from old.quiz_id
     or new.started_at is distinct from old.started_at then
    raise exception 'quiz_attempts: a finished attempt, or its identity, cannot change'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger quiz_attempts_history
  before update or delete on public.quiz_attempts
  for each row execute function public.quiz_attempt_rows_are_history();
create trigger quiz_attempt_answers_history
  before update or delete on public.quiz_attempt_answers
  for each row execute function public.quiz_attempt_rows_are_history();

-- ----------------------------------------------------------------------------
-- 3. Is a version's quiz content complete? Used by publish.
-- ----------------------------------------------------------------------------

/**
 * What is wrong with a version's quizzes, as one sentence per problem; no rows when it is sound.
 * A quiz needs at least one question; a question needs at least two options, a key, and the key's
 * option must be one of them (the composite foreign key guarantees that last part).
 */
create or replace function public.quiz_problems(p_course_version_id uuid)
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select format('quiz "%s" has no questions', q.title)
    from public.quizzes q
   where q.course_version_id = p_course_version_id
     and not exists (select 1 from public.quiz_questions qq where qq.quiz_id = q.id)
  union all
  select format('question %s of quiz "%s" has fewer than two options', qq.position, q.title)
    from public.quiz_questions qq
    join public.quizzes q on q.id = qq.quiz_id
   where q.course_version_id = p_course_version_id
     and (select count(*) from public.quiz_options o where o.question_id = qq.id) < 2
  union all
  select format('question %s of quiz "%s" has no answer key', qq.position, q.title)
    from public.quiz_questions qq
    join public.quizzes q on q.id = qq.quiz_id
   where q.course_version_id = p_course_version_id
     and not exists (select 1 from public.quiz_question_keys k where k.question_id = qq.id);
$$;

/**
 * `publish_course_version` as `20260924000500` made it, plus one refusal: a version whose quizzes are
 * incomplete is not published (22023, the wrong-state code the app already treats as "refresh").
 */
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
  v_problem text;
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
  select p into v_problem from public.quiz_problems(v_version.id) p limit 1;
  if v_problem is not null then
    raise exception 'course version % cannot be published: %', v_version.id, v_problem
      using errcode = '22023';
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

-- ----------------------------------------------------------------------------
-- 4. Answering
-- ----------------------------------------------------------------------------

/**
 * Answer ONE question of a quiz, as the caller, for one of their own enrolments.
 *
 * `p_attempt_id` null starts a new attempt; otherwise it continues the caller's open attempt of this
 * quiz. The answer is graded here, locked, and returned with the right option and the explanation. When
 * every question has an answer the attempt is finished: count, percent and pass are stamped once.
 *
 * Refusals: 28000/42501 from `lms_caller`; 42501 an enrolment or attempt that is not the caller's;
 * 22023 a quiz outside the enrolment's version, a question or option that is not part of the quiz, an
 * attempt already finished, or a question already answered with a DIFFERENT option.
 */
create or replace function public.answer_quiz_question(
  p_enrolment_id uuid,
  p_quiz_id      uuid,
  p_attempt_id   uuid,
  p_question_id  uuid,
  p_option_id    uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller     record;
  v_enrolment  public.course_enrolments%rowtype;
  v_quiz       public.quizzes%rowtype;
  v_attempt    public.quiz_attempts%rowtype;
  v_key        public.quiz_question_keys%rowtype;
  v_question   public.quiz_questions%rowtype;
  v_answer     public.quiz_attempt_answers%rowtype;
  v_total      integer;
  v_answered   integer;
  v_correct    integer;
  v_percent    integer;
  v_result     jsonb := null;
begin
  select * into v_caller from public.lms_caller();

  select * into v_enrolment from public.course_enrolments e
   where e.id = p_enrolment_id and e.user_id = v_caller.user_id;
  if v_enrolment.id is null then
    raise exception 'enrolment % is not yours', p_enrolment_id using errcode = '42501';
  end if;

  select * into v_quiz from public.quizzes q
   where q.id = p_quiz_id and q.course_version_id = v_enrolment.course_version_id;
  if v_quiz.id is null then
    raise exception 'quiz % is not part of this course version', p_quiz_id using errcode = '22023';
  end if;

  select * into v_question from public.quiz_questions qq
   where qq.id = p_question_id and qq.quiz_id = v_quiz.id;
  if v_question.id is null then
    raise exception 'question % is not part of this quiz', p_question_id using errcode = '22023';
  end if;
  if not exists (select 1 from public.quiz_options o
                  where o.id = p_option_id and o.question_id = v_question.id) then
    raise exception 'option % is not an option of this question', p_option_id using errcode = '22023';
  end if;

  if p_attempt_id is null then
    insert into public.quiz_attempts (organisation_id, user_id, enrolment_id, quiz_id)
    values (v_enrolment.organisation_id, v_caller.user_id, v_enrolment.id, v_quiz.id)
    returning * into v_attempt;
  else
    select * into v_attempt from public.quiz_attempts a
     where a.id = p_attempt_id and a.user_id = v_caller.user_id
     for update;
    if v_attempt.id is null then
      raise exception 'attempt % is not yours', p_attempt_id using errcode = '42501';
    end if;
    if v_attempt.quiz_id <> v_quiz.id or v_attempt.enrolment_id <> v_enrolment.id then
      raise exception 'attempt % is not an attempt of this quiz', p_attempt_id using errcode = '22023';
    end if;
  end if;

  select * into v_key from public.quiz_question_keys k where k.question_id = v_question.id;

  -- Locked once given: the same answer again is a retry and gets the same feedback; another is refused.
  select * into v_answer from public.quiz_attempt_answers a
   where a.attempt_id = v_attempt.id and a.question_id = v_question.id;
  if v_answer.id is not null then
    if v_answer.option_id <> p_option_id then
      raise exception 'question % was already answered in this attempt', p_question_id
        using errcode = '22023';
    end if;
  else
    if v_attempt.finished_at is not null then
      raise exception 'attempt % is already finished', v_attempt.id using errcode = '22023';
    end if;
    insert into public.quiz_attempt_answers
      (organisation_id, attempt_id, user_id, question_id, option_id, is_correct)
    values (v_attempt.organisation_id, v_attempt.id, v_caller.user_id, v_question.id, p_option_id,
            p_option_id = v_key.correct_option_id)
    returning * into v_answer;
  end if;

  select count(*) into v_total from public.quiz_questions qq where qq.quiz_id = v_quiz.id;
  select count(*), count(*) filter (where a.is_correct) into v_answered, v_correct
    from public.quiz_attempt_answers a where a.attempt_id = v_attempt.id;

  if v_attempt.finished_at is null and v_answered >= v_total then
    v_percent := round(100.0 * v_correct / v_total);
    update public.quiz_attempts
       set finished_at = clock_timestamp(), correct_count = v_correct, total_count = v_total,
           percent = v_percent, passed = v_percent >= v_quiz.pass_percent
     where id = v_attempt.id
    returning * into v_attempt;
  end if;

  if v_attempt.finished_at is not null then
    v_result := jsonb_build_object(
      'correctCount', v_attempt.correct_count,
      'totalCount', v_attempt.total_count,
      'percent', v_attempt.percent,
      'passPercent', v_quiz.pass_percent,
      'passed', v_attempt.passed,
      'finishedAt', v_attempt.finished_at);
  end if;

  return jsonb_build_object(
    'attemptId', v_attempt.id,
    'quizId', v_quiz.id,
    'questionId', v_question.id,
    'chosenOptionId', v_answer.option_id,
    'correct', v_answer.is_correct,
    'correctOptionId', v_key.correct_option_id,
    'explanation', v_key.explanation,
    'lessonId', v_question.lesson_id,
    'answered', v_answered,
    'total', v_total,
    'result', v_result);
end;
$$;

-- ----------------------------------------------------------------------------
-- 5. Privileges -- revoke before grant
-- ----------------------------------------------------------------------------

revoke all on table
  public.quizzes, public.quiz_questions, public.quiz_options, public.quiz_question_keys,
  public.quiz_attempts, public.quiz_attempt_answers
  from public, anon, authenticated, service_role;

-- Content: an admin writes, through policies (the freeze trigger decides when).
grant select, insert, update, delete on table
  public.quizzes, public.quiz_questions, public.quiz_options, public.quiz_question_keys
  to authenticated;
-- Learning records: read directly, written only through the RPC.
grant select on table public.quiz_attempts, public.quiz_attempt_answers to authenticated;

revoke all on function
  public.quiz_content_is_draft(),
  public.quiz_attempt_rows_are_history(),
  public.quiz_problems(uuid),
  public.answer_quiz_question(uuid, uuid, uuid, uuid, uuid)
  from public, anon, authenticated;

grant execute on function public.answer_quiz_question(uuid, uuid, uuid, uuid, uuid) to authenticated;

-- ----------------------------------------------------------------------------
-- 6. Row-level security
-- ----------------------------------------------------------------------------

alter table public.quizzes enable row level security;
alter table public.quizzes force row level security;
alter table public.quiz_questions enable row level security;
alter table public.quiz_questions force row level security;
alter table public.quiz_options enable row level security;
alter table public.quiz_options force row level security;
alter table public.quiz_question_keys enable row level security;
alter table public.quiz_question_keys force row level security;
alter table public.quiz_attempts enable row level security;
alter table public.quiz_attempts force row level security;
alter table public.quiz_attempt_answers enable row level security;
alter table public.quiz_attempt_answers force row level security;

-- Read: what the version's lessons allow (admins see drafts, everyone else what is published).
create policy quizzes_select_readable on public.quizzes
  for select to authenticated
  using (public.course_version_readable(course_version_id));
create policy quiz_questions_select_readable on public.quiz_questions
  for select to authenticated
  using (public.course_version_readable(course_version_id));
create policy quiz_options_select_readable on public.quiz_options
  for select to authenticated
  using (public.course_version_readable(course_version_id));
-- The key: an admin only. A rep gets it through `answer_quiz_question`, one question at a time.
create policy quiz_question_keys_select_admin on public.quiz_question_keys
  for select to authenticated
  using (public.is_admin() and organisation_id = public.current_user_organisation_id());
-- Attempts and answers: the rep who made them, and the company's admin. NOT a manager (C27).
create policy quiz_attempts_select_own_or_admin on public.quiz_attempts
  for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());
create policy quiz_attempt_answers_select_own_or_admin on public.quiz_attempt_answers
  for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

-- Write: content, admin only, own organisation.
create policy quizzes_admin_write on public.quizzes
  for all to authenticated
  using (public.is_admin() and organisation_id = public.current_user_organisation_id())
  with check (public.is_admin() and organisation_id = public.current_user_organisation_id());
create policy quiz_questions_admin_write on public.quiz_questions
  for all to authenticated
  using (public.is_admin() and organisation_id = public.current_user_organisation_id())
  with check (public.is_admin() and organisation_id = public.current_user_organisation_id());
create policy quiz_options_admin_write on public.quiz_options
  for all to authenticated
  using (public.is_admin() and organisation_id = public.current_user_organisation_id())
  with check (public.is_admin() and organisation_id = public.current_user_organisation_id());
create policy quiz_question_keys_admin_write on public.quiz_question_keys
  for all to authenticated
  using (public.is_admin() and organisation_id = public.current_user_organisation_id())
  with check (public.is_admin() and organisation_id = public.current_user_organisation_id());

-- The boundary, RESTRICTIVE, on every table -- expression copied from `20260908001300`.
create policy quizzes_tenant_boundary on public.quizzes
  as restrictive for all to authenticated
  using (organisation_id = public.current_user_organisation_id())
  with check (organisation_id = public.current_user_organisation_id());
create policy quiz_questions_tenant_boundary on public.quiz_questions
  as restrictive for all to authenticated
  using (organisation_id = public.current_user_organisation_id())
  with check (organisation_id = public.current_user_organisation_id());
create policy quiz_options_tenant_boundary on public.quiz_options
  as restrictive for all to authenticated
  using (organisation_id = public.current_user_organisation_id())
  with check (organisation_id = public.current_user_organisation_id());
create policy quiz_question_keys_tenant_boundary on public.quiz_question_keys
  as restrictive for all to authenticated
  using (organisation_id = public.current_user_organisation_id())
  with check (organisation_id = public.current_user_organisation_id());
create policy quiz_attempts_tenant_boundary on public.quiz_attempts
  as restrictive for all to authenticated
  using (organisation_id = public.current_user_organisation_id())
  with check (organisation_id = public.current_user_organisation_id());
create policy quiz_attempt_answers_tenant_boundary on public.quiz_attempt_answers
  as restrictive for all to authenticated
  using (organisation_id = public.current_user_organisation_id())
  with check (organisation_id = public.current_user_organisation_id());

-- ----------------------------------------------------------------------------
-- 7. Self-checks
-- ----------------------------------------------------------------------------

do $$
declare
  v_table text;
begin
  foreach v_table in array array['quizzes', 'quiz_questions', 'quiz_options', 'quiz_question_keys',
                                 'quiz_attempts', 'quiz_attempt_answers'] loop
    if not (select c.relforcerowsecurity from pg_class c
             where c.oid = format('public.%I', v_table)::regclass) then
      raise exception 'BE-W222: RLS is not forced on %', v_table;
    end if;
    if has_table_privilege('anon', format('public.%I', v_table), 'select')
       or has_table_privilege('authenticated', format('public.%I', v_table), 'truncate') then
      raise exception 'BE-W222: % is reachable by anon, or truncatable', v_table;
    end if;
    if not exists (select 1 from pg_policy p
                    where p.polrelid = format('public.%I', v_table)::regclass
                      and not p.polpermissive and p.polname = v_table || '_tenant_boundary') then
      raise exception 'BE-W222: % has no restrictive tenant boundary', v_table;
    end if;
  end loop;

  -- Attempts are written only through the RPC.
  foreach v_table in array array['quiz_attempts', 'quiz_attempt_answers'] loop
    if has_table_privilege('authenticated', format('public.%I', v_table), 'insert')
       or has_table_privilege('authenticated', format('public.%I', v_table), 'update')
       or has_table_privilege('authenticated', format('public.%I', v_table), 'delete') then
      raise exception 'BE-W222: % must be written only through answer_quiz_question', v_table;
    end if;
  end loop;

  if has_function_privilege('anon', 'public.answer_quiz_question(uuid,uuid,uuid,uuid,uuid)', 'execute') then
    raise exception 'BE-W222: answer_quiz_question is executable by anon';
  end if;

  -- The key is not readable by a policy meant for reps: the only SELECT policy on it names is_admin().
  if exists (select 1 from pg_policy p
              where p.polrelid = 'public.quiz_question_keys'::regclass
                and p.polcmd = 'r' and p.polpermissive
                and pg_get_expr(p.polqual, p.polrelid) not like '%is_admin%') then
    raise exception 'BE-W222: quiz_question_keys has a SELECT policy that is not admin-only';
  end if;
end;
$$;
