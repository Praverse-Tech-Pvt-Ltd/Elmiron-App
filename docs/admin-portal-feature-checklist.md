# MR admin / manager portal: feature checklist (built vs remaining)

**Purpose.** One page you can edit. Every feature of the MR manager and admin portal, with a box:
`[x]` = built today in `apps/console`, `[ ]` = not built yet (planned), `[?]` = needs your decision first.
Change the boxes and add or delete lines as you like; this file is yours to steer the portal.

Written 11 December 2026 from `apps/console/src/app/*` (the routes that exist) and the four design docs:
`docs/admin-portal-mr-features.md` (what is built), `docs/admin-portal-plan.md` (MR-only plan),
`docs/consolidated-admin-portal.md` (two-app Command Centre), `docs/client/admin-portal-overview.md`.
If a route and this file disagree, the route wins.

**Roles:** **M** = field manager (own territory and below), **A** = admin (whole company).

---

## A. Built today (live in `apps/console`)

### Team (manager and admin)
- [x] **Team working days** `/days` (M, A): who started and ended their day, reps with no day shown too
- [x] **Exceptions** `/exceptions` (M, A): what is off-plan, rep by rep, one day
- [x] **Coverage** `/coverage` (M, A): planned vs completed visits, day or week; counts only, no ranking
- [x] **Live location** `/tracking` (M, A): latest position, map, route trail; refresh about every minute
- [x] **Call report approval** `/reports`, `/reports/[id]` (M, A): queue, open one, approve one or many (not your own)
- [x] **Plan a rep's day** `/planning` (M only; admin never plans)
- [x] **Territories, read-only** `/territories` (M): own subtree and working hours
- [x] **Assign learning** `/learning` (M, A): assign a published course to reps

### Administration (admin)
- [x] **Users and roles** `/users`: list, create login, change role/territory/name, active or inactive, authorise password reset
- [x] **Territories, edit** `/territories`: create, rename, set or clear working hours
- [x] **Planning access** `/planning/access`: let a manager plan outside their subtree, with a reason; revoke
- [x] **Audit log** `/audit`: filter by who, table, action, date; every view is itself audited
- [x] **Retention and purge** `/retention`: what is kept, what will be deleted, when
- [x] **Admin overview (compliance)** `/admin`: consent versions, audit and retention panels

### Governance (admin)
- [x] **Live-location switch and notice** `/tracking`, `/tracking/notice`: company on/off with reason; notice needs a second admin
- [x] **Side-effect (adverse event) reports** `/adverse-events`: statutory clock; reading text needs a typed reason, audited

### Content and AI (admin; two different admins to publish)
- [x] **Courses** `/courses`: publish or retire a course version
- [x] **AI prompts** `/prompts`: submit, approve, reject, retire
- [x] **Product knowledge** `/knowledge`: submit, approve, reject, retire
- [x] **Practice doctors and scenarios** `/practice`: submit, approve, reject
- [x] **Practice feedback** `/practice-feedback`: analysis of each AI-doctor session (admin only)
- [x] **Coaching queue and overrides** `/coaching`, `/coaching/[id]`: ships OFF until the company turns coaching on

---

## B. Remaining: the MD / company-wide Overview (the main gap)

Today almost every screen is one rep, one day. Nothing shows the whole company over time.

### Phase 1: Overview page (backend functions first, then screens)
- [ ] **Overview home** `/overview` for admin (manager keeps coaching queue until agreed)
- [ ] **"Needs attention" strip** on top: off-plan exceptions, overdue call reports, stale sync, unplanned visits to review, adverse-event clock
- [ ] **Period tiles** with previous-period comparison: active reps, days started, visits planned / completed / missed, unplanned visits, call reports submitted / approved / overdue, samples quantity and declared value, distance
- [ ] **Period switcher**: Today, 7 days, 30 days, month, custom (cap about 3 months)
- [ ] **Territory drill-down** `/overview/[territory]`: same tiles per subtree, children in tree order
- [ ] **Sparklines** in plain SVG (no chart library)
- [ ] New database functions `overview_summary`, `overview_daily`, `overview_by_territory` + rollback + spec + Zod shapes
- [ ] Update `docs/client/admin-guide.md`

### Phase 2: Depth
- [ ] **A rep's month calendar**: days worked, visit and call-report counts (no score, no colour by quantity)
- [ ] **Doctors and products**: doctors seen / not seen for N days; call reports by product discussed
- [ ] **Samples and inputs**: quantity and declared value by item and territory; how many times the sample cap refused
- [ ] **Learning completion**: assigned, started, completed, overdue by course and territory (counts only, no marks)
- [ ] **Compliance summary**: consent captured / withdrawn counts, adverse-event clock, audio purge health, sync rejections
- [ ] **AI usage**: requests by feature and status, tokens, latency, allowance warnings (no rupee cost yet)
- [ ] **AI on/off and daily limits** as screens (today set by script `services/api/scripts/ai-switches.mjs`; needs an audited function first)

### Phase 3: Out of the browser
- [ ] **CSV export** of any table on screen, one audit row per export, row cap, no doctor names
- [ ] **Weekly digest** for the MD (needs a delivery channel; email sender not confirmed)
- [ ] **Saved date ranges / saved views**

### Phase 4: Before the MD relies on it
- [?] **Read-only `executive` role** (Decision A3): today the MD would sign in as full-power `admin`
- [ ] **Rollup tables** (`*_daily_stats`) only if measurement shows functions are slow
- [ ] **"How to read this page"** for the MD, including what numbers do not say
- [ ] **MFA on** for admin and MD (local config has it off; check hosted project)
- [ ] **Move off the personal Vercel Hobby project** to the company paid team before real use

---

## C. Remaining: the two-app "Command Centre" (only if you want MR + Patient Care in one portal)

Nothing here is built; prototype only: `docs/design/admin-portal-prototype.html`.

- [ ] Shell section `/centre` in `apps/console` with left rail: Command, Field, Programme, Purchases, Money, People & Territories, Compliance, Audit, Alerts, Exports
- [ ] **Command home**: needs-attention strip, pulse (both apps), day-shape strip, 30-day trends, live feed
- [ ] **Activity timeline**: one stream, minute resolution, filter by app/type/territory, time-travel; merged in the browser, never joined in a database
- [ ] **Global search** (order number, rep name, territory, event type; never a patient name)
- [ ] **Command palette** `Ctrl K`
- [ ] **Data-class chip on every card** (L1 live / L2 aggregate) with "as of" time and source function
- [ ] **Programme (patient) screens**: accounts, language/age mix, consent counts, safety reports by status, content status, AI cap usage
- [ ] **Purchases and Money**: funnel, orders, stock by batch, shipments, refunds; Test / Live badge; money for admin only
- [ ] **Alerts** and **Exports** across both apps
- [ ] Patient connector and roles (`mgmt_*` functions in the Patient Care project)
- [ ] Two sign-ins now, one shared login later (needs a new vendor, so your approval)
- [ ] Phone-first layout, light by default with dark, 48 px targets, 7:1 contrast

---

## D. Rules every feature must obey (do not add features that break these)

- No rank, score, percentile, grade, "top reps", red/green by rep, or "vs target %" per rep
- Admin never writes field activity (no planning a day, visits, check-ins, call reports)
- Every number comes from a database function scoped to the signed-in person; the page never decides who sees what
- No service-role key, no direct SQL, no BI tool on the database, no joining MR rows to patient rows
- Counts for groups need a floor; below it show nothing
- No caching of adverse-event text, locations or names in server, URL or logs
- Four-eyes approvals stay: a different admin approves AI content and the live-location notice
- Days are counted in the territory's own zone (`visit_day()`), never the browser date
- Mint an id in `docs/ids.md` before citing it; every migration has a rollback file

---

## E. Decisions waiting on you (tick or write your answer)

- [?] **A. MD role:** admin for now, then a read-only `executive` role? (recommended: admin for Phase 1, rule on `executive` after the demo)
- [?] **B. Compare territories?** Default: listed in tree order, never sorted or coloured by a figure
- [?] **C. Learning scores:** counts only, no marks (default)
- [?] **D. "And all":** only anonymised patient aggregates, or nothing from the patient app?
- [?] **E. Charts:** hand-drawn SVG now, or approve a chart library?
- [?] **F. Export:** who may export, audited, ids and counts only?
- [?] **G. Hosting:** move console to the company's paid team before go-live
- [?] **Monday questions:** ask the MD and two managers for the five questions they ask first on a Monday; build those first

---

## F. Your own additions

Write new feature ideas here, one per line. Mark them `[ ]` and I will fold them into the plan.

- [ ]
- [ ]
- [ ]
