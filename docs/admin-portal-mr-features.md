# Elmiron MR app: manager and admin features for the super-admin portal

**What this is.** The list of everything a **field manager** and an **admin** can do in the Elmiron MR app's
web console today, with the database function or table each feature reads or writes. Use it to wire the
MR connector in the super-admin portal (the other connector is the Patient Care app).
**Source of truth is the code**: `apps/console/src/app/<route>/page.tsx`, and the database in
`services/api/supabase/migrations/`. This file was written 8 December 2026; if a route and this file
disagree, the route wins.

Companion design docs (read them for the *why*): `docs/consolidated-admin-portal.md` (the two-app portal),
`docs/admin-portal-plan.md` (MR-only plan).

---

## 1. Connection rules (the four things to get right first)

1. **Database:** the MR company project, Supabase **"elmiron-mr-dev"**, ref `hzkqyvosfxkoxcecojhf`,
   URL `https://hzkqyvosfxkoxcecojhf.supabase.co`. The **publishable key** is the only key the portal needs
   (Supabase dashboard > Project Settings > API Keys). **Never** put a secret / service-role key in the portal.
2. **Sign in as the person, not as a service.** Every call is made with the signed-in manager's or admin's
   own token (`supabase.auth.signInWithPassword`, or the portal's identity option in the consolidated doc).
   Row-level security and the functions below decide *what* they see. **The portal must not add its own
   "who may see whom" logic**, and must not show data the call did not return.
3. **The role comes from the token, not from a guess.** The token carries `app_role`
   (`mr`, `field_manager`, `admin`), `app_territory_id`, `app_is_active`. A token with no `app_role` means
   the account has no profile row: show "not set up", do not crash.
4. **The portal is a viewer plus the listed actions.** An admin never plans a day or writes a visit, and no
   one in the portal ranks or scores reps (see section 9). Both are rules of the product, not of the UI.

Call shape: `POST /rest/v1/rpc/<function>` with `apikey: <publishable key>` and
`Authorization: Bearer <user access token>`; tables are read with PostgREST (`/rest/v1/<table>`), always as the
user, so RLS applies.

---

## 2. Who can do what at a glance

| Area | Field manager | Admin |
| --- | --- | --- |
| Team's working days | Their team | Whole company |
| Exceptions (off-plan, by rep, by day) | Their team | Whole company |
| Coverage (planned vs done visits) | Their team | Whole company |
| Live location and trail | Their territory subtree and reporting line | Whole company |
| Call report approval | Reports of reps in their view | Same, company-wide |
| Plan a rep's day | Own subtree (plus any territory an admin granted) | **No.** Admin never plans |
| Grant / revoke planning access | No | Yes |
| Territories tree | Own subtree, read-only | Whole tree, edit |
| Users and roles | No | Yes |
| Courses, assign learning | Assign (function decides) | Publish / retire, assign |
| Audit log, retention, adverse events | No | Yes (admin only) |
| AI content: prompts, knowledge, practice | No | Yes (draft by one admin, approve by a different one) |
| Practice feedback | **No** | Yes |
| Coaching queue and overrides | Not verified; check `apps/console/src/app/coaching` and the database function (see 4.11) | Yes, when the company turns coaching on |

---

## 3. Manager features (field manager)

### 3.1 Team working days: `/days`
- **What:** for one date, who started their day, who ended it, what each day held; reps with no day appear too.
- **Reads:** `team_work_days(date)`.

### 3.2 Exceptions: `/exceptions`
- **What:** what is off-plan on one day, rep by rep (only the exceptions are returned).
- **Reads:** `team_exceptions(date)`.

### 3.3 Coverage: `/coverage`
- **What:** planned vs completed visits per rep, for a day or a week, each day in the rep's own zone.
- **Reads:** `coverage(...)`. **Not a ranking**; show counts, never a score or order of merit.

### 3.4 Live location: `/tracking`
- **What:** the reps the caller may see with their latest position, age and accuracy; a map and a route trail
  for the chosen rep and day; each position links to Google Maps. Refresh about every minute.
- **Reads:** `live_tracking_overview`, `live_tracking_trail(p_mr_id)`.
- **Shows data only if:** the company switch is on, the rep accepted the current notice, the day is open and
  inside the shift window. Otherwise "No position yet" is correct, not an error.

### 3.5 Call report approval: `/reports`, `/reports/[reportId]`
- **What:** queue of sent call reports waiting for the caller; open one in full; approve one or many.
- **Reads:** `approvable_call_reports(p_limit)`, view `call_report_current`.
- **Writes:** `approve_call_report`, `approve_call_reports_bulk`. A manager cannot approve their own report.

### 3.6 Plan a rep's day: `/planning`
- **What:** pick a rep and a day, pick doctors, save a new plan version. Manager only.
- **Reads:** `plannable_reps`, `plannable_doctors`, `manager_day_review`. **Writes:** `write_plan_version`
  (see `docs/design/MANAGER-PLANS-THE-DAY.md`).

### 3.7 Territories (read-only): `/territories`
- **What:** their own subtree and each territory's working hours. **Reads:** `territory_tree`.

### 3.8 Assign learning: `/learning`
- **What:** assign a published course to reps. **Writes:** `assign_course` (the function checks who may).
  **Reads:** `courses`, `course_versions`, `course_assignments`, `user_profiles`.

---

## 4. Admin features (admin)

### 4.1 Users and roles: `/users`
- **What:** list the company's users; create a login with a role and territory; change role, territory or
  name; switch a user active/inactive; authorise a password reset. Every list view is audited with a reason.
- **Reads:** `admin_list_users`, `territory_tree`.
- **Writes:** `admin_begin_user_creation`, `admin_finish_user_creation`, `admin_cancel_user_creation`,
  `admin_update_user`, `admin_set_user_active`, `admin_authorize_password_reset`.
- **Portal note:** the portal must call these functions, not touch `auth.users` directly.

### 4.2 Territories (edit): `/territories`
- **What:** create, rename territories; set or clear working hours (the shift window that live location and
  check-in obey). **Writes:** `admin_create_territory`, `admin_rename_territory`, `admin_set_territory_hours`,
  `admin_clear_territory_hours`. **Reads:** `territory_tree`.

### 4.3 Planning access: `/planning/access`
- **What:** let a field manager plan beyond their own subtree, for dates, with a reason; revoke it.
- **Writes:** `grant_planning_access`, `revoke_planning_access`.
  **Reads:** `planning_territory_grants`, `planning_territory_grant_revocations`, `territories`, `user_profiles`.

### 4.4 Live-location company switch and notice: `/tracking`, `/tracking/notice`
- **What:** turn live location on or off for the company (with a reason); load the company's own notice text;
  a **second, different admin** approves it (four eyes). Until then reps see a labelled built-in draft.
- **Writes:** `set_live_tracking_enabled(p_enabled, p_reason)`, `propose_live_tracking_notice`,
  `approve_live_tracking_notice`. **Reads:** `live_tracking_notices`.

### 4.5 Audit log: `/audit`
- **What:** read-only log filtered by who, table, action and date, paged; every page view is itself audited.
- **Reads:** `search_audit_log`. Keep the filters in the URL so an auditor can keep a link.

### 4.6 Retention and purge: `/retention`
- **What:** how long data is kept, what the purge worker will delete and when. Read-only.
- **Reads:** `retention_overview`.

### 4.7 Side-effect (adverse event) reports: `/adverse-events`
- **What:** the company's reports and their statutory clock. Reading the text of one report needs a typed
  reason and is audited; the rep's words never go through the portal's server render, a URL or a cache.
- **Reads:** `adverse_event_clock_summary`, `list_adverse_events`, `read_adverse_event(reason)`.

### 4.8 Courses (LMS): `/courses`
- **What:** publish or retire a course version. **Writes:** `publish_course_version`, `retire_course_version`.
  **Reads:** `courses`, `course_versions`, `lessons`.

### 4.9 AI content (needs two different admins)
Each item below is drafted by one admin and approved or rejected by **another**. Nothing goes live on one
person's say-so.
- **Instruction sets / prompts: `/prompts`:** `submit_ai_prompt_version`, `approve_ai_prompt_version`,
  `reject_ai_prompt_version`, `retire_ai_prompt_version`; reads `ai_prompt_versions`.
- **Product knowledge: `/knowledge`:** `submit_knowledge_version`, `approve_knowledge_version`,
  `reject_knowledge_version`, `retire_knowledge_version`; reads `knowledge_document_versions`.
- **Practice personas and scenarios: `/practice`:** `submit_sim_content`, `approve_sim_content`,
  `reject_sim_content`; reads `sim_personas`, `sim_scenarios`, `products`, `markets`.
- **AI on/off and daily limits** are per-organisation settings (`ai_feature_enabled:<feature>`,
  `ai_daily_requests_per_user`) set by script today (`services/api/scripts/ai-switches.mjs`); the portal can
  expose them later, but not before a function with an audit row exists for it.

### 4.10 Practice feedback: `/practice-feedback`
- **What:** the analysis of each AI-doctor practice session. **Admin only**; a field manager reads nothing here.
  **Reads:** `sim_coach_analyses`, `sim_scenarios`, `sim_sessions`, `user_profiles` (RLS decides).

### 4.11 Coaching queue and overrides: `/coaching`, `/coaching/[analysisId]`
- **What:** the queue of automated analyses waiting for a human; the review and the **override** is the
  legally load-bearing action (a person read an automated judgement and decided). The build ships with
  coaching **off**; show this only when the company turns it on.

### 4.12 Admin overview: `/admin`
- **What:** consent versions, audit and retention panels in one place (compliance view, no transcripts, no
  AI output). **Reads:** `user_profiles`, the audit and retention functions above.

---

## 5. Suggested portal screens (MR connector)

| Portal screen | Roles | Data (see section) |
| --- | --- | --- |
| Today across the company: working days, exceptions, coverage | admin, manager | 3.1, 3.2, 3.3 |
| Live map | admin, manager | 3.4 |
| Approvals inbox (call reports) | admin, manager | 3.5 |
| People: users, roles, territories, planning access | admin | 4.1, 4.2, 4.3 |
| Compliance: audit, retention, adverse events, notice, consent | admin | 4.4 to 4.7, 4.12 |
| Learning: courses, assignments | admin, manager (assign) | 3.8, 4.8 |
| AI governance: prompts, knowledge, practice, practice feedback | admin | 4.9, 4.10 |

Start read-only (3.1 to 3.4, 4.5, 4.6). Add the write actions one at a time, each calling its function and
nothing else.

---

## 6. What the portal must never do

- **No rankings, scores, grades or "top reps".** The product forbids ranking MRs; show counts and lists.
- **No admin-authored field activity.** An admin never plans a day, writes a visit, check-in or call report.
- **No reading the database by any other path**: no service-role key, no direct SQL, no joins to the
  Patient Care database. Each project is called separately, with the person's own token for it.
- **No caching of personal data** in the portal's server, a URL or logs (adverse-event text, locations,
  names). Locations are kept 90 days by the database and then purged.
- **No bypassing four-eyes.** Approvals need a different admin from the author; do not create a shared or
  "system" admin to approve one's own work.

---

## 7. Test data currently in the company database

For building and checking screens (all in test company "Test Pharma (dev only)", territory TEST-1): logins
for an admin (`test-admin@example.test`), a field manager (`test-manager@example.test`) and MRs
(`test-mr@example.test`, `raj-mr@example.test`, `rajh33720+mr@gmail.com`), three demo doctors, planned demo
visits for 5 to 7 December, a wide demo shift window (04:00 to 23:59), a demo consent notice, and the live
location company switch **on**. The portal's own sign-in test needs a manager or admin whose password you
hold; passwords are not stored in the repository.

---

## 8. Known gaps (so nobody builds on sand)

- **Admin role is full-power.** There is no read-only `executive` role yet; the MR plan lists it as a
  decision to take before wider rollout.
- **AI features answer only after server setup:** two Edge Function secrets (`AI_PROVIDER`, `OPENAI_API_KEY`),
  approved instruction sets, personas and product documents, and the per-organisation AI switches.
- **Live location notice** currently falls back to a labelled draft with blanks until the company's own text
  is loaded and a second admin approves it.
- **Maps in the field app** are off (no key); the console map uses OpenStreetMap and needs no key.
- Function signatures (argument names) are in `packages/core/src` (`*_RPC` constants and the Zod schemas
  next to them); copy them rather than guessing.
