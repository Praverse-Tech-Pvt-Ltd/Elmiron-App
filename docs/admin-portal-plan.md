# Admin portal for managers and the MD — how to build it

**Status: a proposal. Nothing in this file is built.** Written 5 December 2026 after reading the
console (`apps/console`), the migrations, `.ai-collab/constraints.md`, `docs/START-HERE.md` and the
parts of `PROJECT-OVERVIEW.md` that decide what a manager may see. §10 says what was read and what was
not.

---

## 1. The short answer

**Do not start a new app. The portal already exists; it has no top-of-company view.**

`apps/console` (Next.js, Supabase, signed in as the user) is already the web portal for managers and
admins: coaching queue, call-report approval, team exceptions, live location, the team's day, visit
coverage, course assignment, users, territories, audit log. `docs/client/admin-guide.md` is its guide
for managers and admins.

What an MD wants and the console does not give: **one page that shows the whole company (or a whole
region) over time, with a way down into a territory, a team, a rep and a doctor.** Today almost every
screen is one rep, one day, exceptions first. The build is therefore an **Overview section added to the
console**, backed by a small family of new read-only database functions.

Four things in this repository shape the design. Each is a rule, not a preference (§3):

1. **No ranking, score, percentile, grade or leaderboard of reps.** Regulatory line. An MD dashboard's
   usual "top 10 reps" widget is forbidden here.
2. **Admin sees everything but writes no field activity.** Reads of consent records and analyses need a
   stated reason and are audited.
3. **There is no application server.** Access control lives in Postgres. Every new number is a new
   function in a migration, scoped by the database, never by the page.
4. **There are three roles, and "a fourth role may never exist here"** without a decision. There is no
   MD role. §4 (Decision A) is the first thing to settle.

**Recommended path:** Phase 1 (§7) is an Overview page with six to eight numbers, a period switcher and
drill-down by territory, for managers and admins, on the roles that exist. It does not depend on the MD
role decision, because the database scopes every read to whoever is signed in.

---

## 2. What exists, and what is missing

### Who sees what today (from `visible_territory_ids`, migration `20260810000100`)

| Role | Sees |
| --- | --- |
| `mr` | their own territory |
| `field_manager` | their own territory **and every territory beneath it** |
| `admin` | every territory in their company |

So a regional manager over three area managers already sees all three areas. **"Managers and the MD see
different amounts" is a property the database already has**: it is the territory tree. The MD's amount
depends only on which role and which territory they are given (Decision A).

### The console today (`apps/console/src/lib/nav-items.ts` is the list; it is the authority)

| Group | Pages |
| --- | --- |
| Team | coaching queue, call reports, team exceptions, plan a rep's day (managers), live location, the team's day, visit coverage, course assignments |
| Content | knowledge, practice doctors, practice feedback, AI prompts (admins); courses |
| Governance | consent versions, planning access, live location notice, side-effect flags (admins) |
| Administration | users & roles, territories, audit log, retention & purge |

`/` redirects to `/coaching`: the landing page is deliberately the exception queue, "not a team
scoreboard, because there isn't one" (`apps/console/src/app/page.tsx`).

### Reads that already exist (all `SECURITY DEFINER`, scoped to the caller)

| Function | Gives |
| --- | --- |
| `team_activity(date)` | per rep: planned, actual, check-ins, last position, last sync |
| `coverage(from, to)` | per rep per day: planned, completed, missed |
| `team_work_days(date)` | per rep: day opened/closed, visit counts, distance, samples |
| `daily_mileage(from, to, rep?)` | per rep per day: check-ins, distance |
| `team_exceptions(date)`, `overdue_call_reports()` | what is off-plan |
| `live_tracking_overview()` | reps' latest positions (managers and admins) |
| `mr_activity_detail(rep, date)` | one rep, one day |
| `adverse_event_clock_summary()`, `retention_overview(reason)`, `audio_purge_health()`, `sync_queue_status()`, `list_sync_rejections()` | compliance and health (admin) |
| `list_audit_log()` / `search_audit_log()` | audit (admin) |

### What is missing for the MD

| Gap | Why it matters |
| --- | --- |
| No **company or region roll-up over a period** | every function above is per rep and mostly per day |
| No **trend** (this week against last, a month's line) | the only time axis today is "one day" or "Monday to Sunday" |
| No **drill from territory to team to rep** | territories exist as a tree (`territory_tree`) but no page walks it with numbers |
| No **doctor or product view** | `doctors`, `products`, `call_reports.product_ids_discussed` exist; nothing aggregates them |
| No **samples and inputs totals** | `samples_and_inputs` holds kind, item, quantity, declared value; no page sums it |
| No **learning completion by territory** | enrolments, lesson completions and quiz attempts exist per learner |
| No **export** (CSV or PDF) | a search of `apps/console/src` and `e2e` for CSV or `Content-Disposition` finds nothing |
| No **charts** | `apps/console/package.json` has no chart library; only `leaflet` for the map |
| No **digest** | a manager gets nothing unless they open the console; the repo's own notes list digest delivery as left out |

---

## 3. The rules the portal must obey

Each of these is already in the repository. A proposal that breaks one is not "cleverer"; it will be
refused at review (`.ai-collab/constraints.md`: "say so instead of quietly working around it").

| Rule | Source | What it means for the portal |
| --- | --- | --- |
| **No ranking, score, rank, percentile or grade; no ordering reps by performance** | `constraints.md`; `PROJECT-OVERVIEW.md` ("Regulatory line, not a preference"); `20260814000100_manager_surface.sql` header; a test asserts the column names are absent | No "top reps", no league table, no red/green performance colouring, no "vs target %" per rep. List people and territories by **name or tree order**. Plain counts. Comparing **time** (this month against last) is fine; comparing **people** is not |
| **A rep at 100% consent while the team is at 40% is a fraud signal, not a win** | `PROJECT-OVERVIEW.md` (consent anomaly) | Never show consent rate as an achievement. Show it only as the existing data-quality exception |
| **Team-size floor of 8** for the consent-rate comparison | `PROJECT-OVERVIEW.md` | Any new statistic that compares a group needs a stated floor; below it, show nothing rather than a number from three people |
| **Admin: full visibility, never authorship** of field activity | `constraints.md`, reviewer decision 11 Aug 2026 | The portal has **no edit** on visits, check-ins, call reports, consent or analyses. Approving a call report is the manager's existing action, not a new one |
| **Reading consent records or analyses needs a reason (admin) and is audited** | `read_analysis`, `list_consent_records`, `list_analyses` | Dashboards use **aggregates only**. A drill into an individual consent or analysis goes through those existing functions with a reason prompt |
| **No patient or clinical data, ever** | `constraints.md` | The MR app's data is commercial only. "And all" cannot mean patient records (§4, Decision D) |
| **RLS is enforced and forced, and the most sensitive tables have no policy at all** (consent records, analyses, overrides among them) | `.ai-collab/architecture.md` | Never `select` those tables from the console. Add a function that checks the caller, as the existing ones do |
| **Never grant a direct production database session** | `constraints.md` | Rules out pointing Metabase, Superset or Looker at Postgres (§5, option 3) |
| **Every new function: `set search_path = ''`, `statement_timeout`, execute revoked from `anon`** | `constraints.md`, FIX-05/06/07 | A test already fails the build if any function in `public` is `anon`-executable |
| **A view needs `security_invoker = true`** | `constraints.md` | Otherwise one view hands every rep the company's data |
| **A rollback file for every migration, in `services/api/rollbacks/`** | `constraints.md` | CI refuses a migration without one |
| **Adding an enum value takes two migration files** | `constraints.md` | Matters only if Decision A chooses a new role |
| **The clock and the day are the server's; days are counted in the territory's zone** | `constraints.md`; `visit_day()`; `apps/console/src/lib/india-date.ts` | A "day" in a roll-up is `visit_day()`, never `date(created_at)` and never the browser's date. Otherwise a 23:30 visit lands on the wrong day |
| **Ask before adding a dependency** | `constraints.md` | Charts in Phase 1 are hand-drawn SVG (no library). A chart library is Decision E |
| **Ids are minted in `docs/ids.md` before they are cited** | `CLAUDE.md`; `scripts/check-ids.mjs` | This file cites no work-item ids, on purpose: a cited id with no row fails CI. Mint the new ids when the work starts, then cite them |

---

## 4. Decisions to settle before building

None of these blocks Phase 1 except where it says so.

### Decision A — What is the MD, in the database?

| Option | What it takes | Cost | Verdict |
| --- | --- | --- | --- |
| **A1. The MD signs in as `admin`** (own named account) | nothing | An admin can also create users, publish AI prompts, purge, change thresholds. A viewer with those powers is the wrong shape, though every action is audited | **Use for Phase 1 only**, with MFA (§9) |
| **A2. The MD is a `field_manager` on a top-level territory** | a single root territory above all others (check whether the company's tree has one; the schema permits several roots) | The MD inherits manager actions: approve call reports, plan days, assign courses, reopen a day. Not read-only | Stopgap if A1 is refused. Lowers the blast radius, not to zero |
| **A3. A new read-only `executive` role** | A reviewer ruling (the "fourth role" line), then: enum value in one migration and its use in the next; the `custom_access_token_hook` claim; an answer for every place that tests the role. `is_admin()` is on about a hundred lines of the migrations and `'admin'` as a literal on about a hundred more (commands in §10), spread over many function bodies | The largest change in this plan. Every one of those places needs a decision, and a mistake in one is invisible in the others | **The right end state.** Rule on it early; build after Phase 1 |

**Recommendation:** build Phase 1 on the roles that exist. Take A1 for the MD's first weeks. Put A3 to
the reviewer at the Phase 1 demo, with this table.

### Decision B — May a screen compare territories or teams?

The rule forbids ranking **MRs**. A table of territories sorted by visits is a ranking of the managers
and reps inside them by another name. **Default in this plan: territories and teams are listed in tree
order or alphabetically, never sorted by a figure, never coloured by one.** If the MD needs "which
region is slow", ask the reviewer whether an exceptions-style view (flag only what is off its own plan)
meets the need, since that is how the console already answers "who needs help".

### Decision C — Do managers see quiz scores and AI-coach output?

Quiz attempts and AI-coach analyses exist; the manager surface may carry no score or grade. **Default:
learning is shown as counts (assigned, started, completed, overdue), never as marks.** AI-coach
analyses stay where they are (admin only, cited, no score).

### Decision D — What does "and all" mean?

The MR app is one database. The patient app is a **separate project with a separate database** and
the two meet at exactly two one-way points (anonymised aggregates suppressed under five patients; the
adverse-event route, not built). If "all" means the patient app's numbers, they arrive **only** as
those anonymised aggregates. If it means other systems (finance, HR), that is a separate plan.

### Decision E — Charts

A dependency needs approval. **Phase 1 uses server-rendered SVG** (sparklines, bars) with no library; the
numbers stay readable without them. If the MD wants interactive charts, name a library and approve it
(it ships to the browser, so check its weight and licence).

### Decision F — Export, and personal data

An export of rep names, doctors and locations is personal data leaving the system. Decide: who may
export, whether it is audited (recommendation: yes, one audit row per export with the filter used), and
whether doctor names are ever included (recommendation: no, ids and counts only).

### Decision G — Where it is hosted

Per project notes the console runs on a **Hobby** Vercel project, an individual's account. Vercel's
Hobby tier is for personal, non-commercial use (check their current terms). A portal the company's MD
relies on belongs on the company's own paid team. Not a Phase 1 blocker; a go-live blocker.

---

## 5. Architecture

```
MD / manager browser
      │  signs in (Supabase Auth, cookie session)
      ▼
Next.js console  (apps/console, server components)        ← new: /overview, /overview/[territory], …
      │  rpc('overview_…') as the signed-in user, via @fieldforce/core client
      ▼
PostgREST  →  Postgres
                 new read-only functions (security definer, search_path = '')
                    scope = visible_user_ids() / visible territories   ← the same scope as today
                    day   = visit_day()                                 ← the territory's own zone
                    refuse a range wider than ~3 months; statement_timeout
                 existing tables (visits, call_reports, samples_and_inputs, work_days, …)
```

Nothing in the page decides who sees what. The page asks; the function answers for that caller. The
role switch in `nav-items.ts` only decides what is **offered** (its own header says so).

### Options considered

| # | Option | Verdict |
| --- | --- | --- |
| 1 | **Add an Overview section to `apps/console`** | **Recommended.** Reuses sign-in, role, scope, design tokens, tests and deploy. The console's own rule ("exceptions first") is kept: "needs attention" sits above the numbers |
| 2 | A new, separate admin app | No gain. It would re-implement sign-in, scope, the UI kit and CI, and a second place for the access rules to drift |
| 3 | A BI tool (Metabase, Superset, Looker Studio) on the database | **Refused by the rules.** It needs a database role, and a role that bypasses RLS is the "direct database session" the reviewer ruled out. It would also draw exactly the rankings §3 forbids, one click away |
| 4 | Supabase Studio as the "portal" | No: an unscoped table editor with write access |

### Performance, honestly

Phase 1 computes live from `visits`, `call_reports`, `samples_and_inputs` and `work_days`, inside a
`statement_timeout`. **That has not been measured at company scale.** `constraints.md` already records a
table-scan trap on RLS tables (a `LIKE` on 99,968 doctors took 2.2 s), so measure each new function as
the real role with `explain (analyze)`, on a seeded large database, before the demo. If a function is
slow, add a **rollup table written by a scheduled job**, read through a function that applies the scope
(a materialized view cannot carry row-level security). Do not build rollups first.

---

## 6. The screens

Roles: **M** = manager (their subtree), **A** = admin (the whole company). "Existing" means a function
already in the database; "new" means a Phase 1–3 function.

| Screen | Shows | Role | Data |
| --- | --- | --- | --- |
| **Overview** (new landing for admins; managers keep the coaching queue until agreed) | **Needs attention** strip first: off-plan exceptions, overdue call reports, stale sync, unplanned visits awaiting review, adverse-event clock (A). Then tiles for the chosen period: active reps, days started, visits planned / completed / missed, unplanned visits, call reports submitted / approved / overdue, samples and inputs (quantity, declared value), distance. Each tile: the number, the previous period's number, a small line | M, A | existing + **new** `overview_summary`, `overview_daily` |
| **Territory drill-down** `/overview/[territory]` | The same tiles for one territory's subtree; its child territories listed in **tree order**, each with the same numbers; breadcrumb back up | M, A | **new** `overview_by_territory` |
| **A rep** | The existing day review, plus a month calendar: which days were worked, visits and call reports as counts. No score, no colour by quantity | M, A | existing `mr_activity_detail` + **new** per-day series |
| **Doctors and products** | Doctors seen in the period / not seen for N days (a coverage view); call reports by product discussed; objections as free text, shown on the individual report, **not** aggregated into themes without a decision | M, A | **new** |
| **Samples and inputs** | By item and by territory: quantity, declared value; **how many times the cap refused** (`enforce_ucpmp_sample_cap`, `sample_cap_status`) | M, A | **new** |
| **Learning** | Assigned, started, completed, overdue, by course and territory. Counts only (Decision C) | M, A | **new** |
| **Compliance** | Consent captured and withdrawn (counts), adverse-event clock, audio purge health, sync rejections, audit summary. Individual consent or analysis rows open only through the reason prompt | A | existing, summarised |
| **AI usage** | Requests by feature and by status, tokens, latency, allowance warnings. No cost in rupees until a price table exists; the database holds none | A | `ai_requests`, `ai_allowance_warnings` |
| **Exports** | CSV of any table on screen, one audit row per export (Decision F) | M, A | **new** route |
| **Digest** | A weekly summary for the MD (needs a delivery channel; §9) | A | Phase 3 |

**Design notes that follow from the rules.** Order every list by name or tree position. Use one neutral
colour for numbers; keep red for **exceptions and refusals** only, as the console does now. Say "no
data" and "not reported yet" in words rather than as a zero, since an empty day is not a zero day (the
project's own note on the console: "a good day is a state the console must render"). Tables must work at phone
width: an MD will open this on a phone.

---

## 7. Build plan

Sizes are estimates for one developer who knows the repo (S ≈ 1–3 days, M ≈ 1–2 weeks, L ≈ 3+ weeks),
**not measurements**.

### Phase 0 — Settle the ground (S)

* Put Decisions A–G to the operator and reviewer. Rule on A (even if only "A1 for now") and B.
* File the request to the backend track in `docs/contract-requests.md` (the console cannot change the
  database itself; the two tracks mint their own ids). Mint work-item ids in `docs/ids.md` first.
* Ask the MD and two managers **which five questions they ask first on a Monday.** Build those. This is
  the cheapest way to keep the portal from becoming a wall of tiles.
* Make a local database with a lot of data: `pnpm db:start`, then the seed in `docs/START-HERE.md`
  ("Accounts to sign in with"). Build against that, not against the live dev database.

### Phase 1 — Overview for managers and admins (M)

| Package | What | Done when |
| --- | --- | --- |
| P1-a | One migration (+ rollback): `overview_summary(from, to)`, `overview_daily(from, to)`, `overview_by_territory(from, to, parent)`. Scope from the caller; days from `visit_day()`; range capped; neutral ordering done in the function | `pnpm db:reset` applies it from empty; the rollback runs |
| P1-b | A database spec (`services/api/tests`): a manager sees only the subtree; an MR is refused; `anon` is refused; **no column or key named rank, score, percentile or grade**; a positive control proves each refusal fails for the right reason | the spec is green and fails when the scope clause is removed |
| P1-c | The Zod shapes in `packages/core` for the three results | `pnpm --filter @fieldforce/core build` and the console typecheck |
| P1-d | `/overview` and `/overview/[territory]` pages, nav group, period switcher, the "needs attention" strip, the SVG line component | pages render for admin and manager; a rep sees the existing role note |
| P1-e | Text tests (`*-text.test.ts`, like `coverage-text.test.ts`) and a Playwright spec | `pnpm ci:local --with-db` ends `All N step(s) passed`; read the runner lines, not the exit code |
| P1-f | Cross-check: for one seeded week, each tile equals a hand-written SQL query on the same data | recorded in the work item with the query |
| P1-g | Update `docs/client/admin-guide.md` | the page is described in the guide |

### Phase 2 — Depth (L)

Doctors and products, samples and inputs, learning, compliance summary, AI usage (§6). One migration per
area, each with its rollback and its spec. Ship in the order the Monday questions (Phase 0) rank them.

### Phase 3 — Take it out of the browser (M)

CSV export route (a server route handler, as the signed-in user, one audit row per export, row cap).
Weekly digest: needs a channel. `notification_outbox` exists for push to phones; **I did not look for
an email sender, so confirm one exists or choose one**. Saved date ranges.

### Phase 4 — Before the MD relies on it (M)

* Decision A3 built, if ruled: read-only `executive` role, two migrations, role claim, every role
  check answered, a test that the role cannot write anything.
* Rollup tables only if Phase 1/2 measurements say so.
* Production: see §9.
* A short "how to read this page" for the MD, including **what the numbers do not say** (a low count
  is not a verdict on a rep; territories differ).

---

## 8. How to add one number (the recipe in this repository)

1. **Mint an id** in `docs/ids.md`; cite it only after. `node scripts/check-ids.mjs` checks.
2. **Migration** in `services/api/supabase/migrations/` and its **rollback** in
   `services/api/rollbacks/` that says what rolling back means.
3. `security definer`, `set search_path = ''`, `statement_timeout`, scope from the caller,
   `revoke execute … from public, anon`, `grant execute … to authenticated`.
4. **Measure** as the real role: `explain (analyze)` as `authenticated`, not as `postgres`.
5. **Database spec** with a positive control (so a green result is not a vacuous one) and the
   absence-of-ranking assertion.
6. **Schema** in `packages/core`; **page** in `apps/console/src/app/…`, reading as the signed-in user
   (`signedIn()` in `apps/console/src/lib/session.ts`); text kept in a `*-text.ts` file so it can be
   tested.
7. `pnpm hooks:install` once per clone; `pnpm ci:local --with-db` before push. The push hook resets
   your local database and needs the stack up.

---

## 9. Risks and facts the MD should know

| Item | Fact | What to do |
| --- | --- | --- |
| **Real data** | Production has never been deployed (stopped at the backup decision, Q-19, per `docs/START-HERE.md` §5). No real handset has run the app. The company database in use is the dev one | The portal will show seed and test data until reps use the app in production. Say so on the demo; do not let the MD read a test database as a business |
| **MFA is off** | `services/api/supabase/config.toml` sets TOTP `enroll_enabled` and `verify_enabled` to `false`; its comment says MFA needs the Supabase Pro plan. That file is the local config; the hosted project is set separately | An account that reads the whole company's field data should need a second factor. Check the hosted project, and turn it on for admins and the MD before go-live |
| **Tracking data** | Live location is on only where the company turned it on and the notice is approved; reps accept it | The overview must respect the same switch. Show "live location is off for this company", not an empty map |
| **A score by another name** | A tile that turns red under a threshold, per rep, is a grade | Thresholds colour **exceptions** (already in the database as `app_thresholds`), not people |
| **Small groups** | A territory with two reps shows each rep's number | Apply a floor (Decision B) before showing a group statistic |
| **Hosting** | Hobby Vercel project on an individual's account | Decision G |
| **Digest channel** | Not confirmed | Phase 3 |

---

## 10. What this file is based on, and what it is not

**Read:** `CLAUDE.md`; `docs/START-HERE.md`; `.ai-collab/constraints.md` and `architecture.md`;
`apps/console/src/lib/nav-items.ts`, `role.ts`, `session.ts`, `app/page.tsx`, `app/coverage/page.tsx`,
`middleware.ts`, `package.json`; the headers and signatures of the functions in §2's table; the
`visible_territory_ids` body; the `call_reports` and `samples_and_inputs` columns; the `ai_requests`
columns; the `[auth.mfa]` block of `config.toml`; the "no ranking" passages of `PROJECT-OVERVIEW.md`.

**Not read, and so not claimed:** the bodies of most functions in §2 (their signatures and headers
only); `docs/log/*`; the console's browser tests; whether the hosted company database has every
migration applied; whether an email sender exists.

Re-derive anything that changes, instead of trusting a number here:

```bash
ls services/api/supabase/migrations/*.sql | wc -l                  # migrations on disk
grep -c "is_admin()" services/api/supabase/migrations/*.sql | awk -F: '{s+=$2} END {print s}'
grep -c "'admin'"    services/api/supabase/migrations/*.sql | awk -F: '{s+=$2} END {print s}'
grep -n "label:" apps/console/src/lib/nav-items.ts                 # every console page and its roles
grep -rliE "text/csv|content-disposition" apps/console/src         # prints nothing: no export exists
node scripts/check-ids.mjs                                         # every cited id has a row
```
