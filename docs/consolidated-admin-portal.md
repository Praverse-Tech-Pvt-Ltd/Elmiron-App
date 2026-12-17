# Elmiron Command Centre: one admin portal over the MR app and the Patient Care app

**Status: design and clickable prototype. Nothing is built or deployed.** 5 December 2026.
Supersedes the MR-only `docs/admin-portal-plan.md` and absorbs the patient-side
`ADMIN-PORTAL-BUILD-FLOW.md` (in the Patient Care repo). Prototype: `docs/design/admin-portal-prototype.html`
(open it in a browser; all figures in it are invented).

---

## 1. The idea in one paragraph

**Federated at the glass, never in the database.** One portal, one look, one search box, one timeline.
Behind it, two connectors: one to the MR project, one to the Patient Care project. Each call goes to its
own project with the signed-in person's own token for that project. **No server joins an MR row to a
patient row, ever.** The only things the two sides share on screen are *time*, *company-level totals* and
*neutral identifiers such as an order number*. This keeps the rule that the two apps meet at exactly two
one-way points, and it keeps every guard that lives in each database.

## 2. The limit on "every minute detail" (read this first)

You asked for every detail from both apps. The two apps have different promises, so "every detail"
means a different thing on each side. The portal turns this into a visible **data class on every card**.

| Class | Meaning | MR app | Patient Care app |
| --- | --- | --- | --- |
| **L1 Live detail** | row by row, to the minute | visits, check-ins, call reports, samples, mileage, work days, sync events, exceptions, live location where enabled and accepted, courses, audit | orders by order number, payment status, shipments, stock and batches, prescriptions *status*, grievances, refunds |
| **L2 Aggregate** | counts and trends only; groups under 5 show "fewer than 5" | consent rates (as data-quality signals only) | accounts, active accounts, language and age mix, safety-report counts, doctor links, content status, programme usage from patients who allowed it |
| **L3 Never shown** | not in the portal for anyone | rankings, scores, grades, percentiles of reps | dose records, adherence, streaks, diary, bladder diary, food journal, check-in content, prescription images, patient names |
| **L4 Break-glass** | one named person's records | consent text and AI analyses, only through existing reason-and-audit functions | **Out of scope.** It needs new consent, a new privacy notice and legal review (patient plan §9) |

Why: `constraints.md` forbids ranking MRs and admin authorship of field activity; the patient privacy
notice tells patients staff cannot read their entries. A portal that showed L3 would break promises
already made, so it is not "more detail", it is a different product needing a different decision.
**The admin can still see everything that happens, to the minute (L1), and every total (L2).**

## 3. Who sees what

| Role | MR side | Patient side |
| --- | --- | --- |
| **Admin** | whole company, read only | everything L1 and L2, money, audit, exports; read only |
| **Manager** (MR: `field_manager`) | own territory and below (database scope) | none, unless also a programme or operations manager |
| **Programme / operations manager** (patient: new `manager`) | none | L1 purchase progress without money, L2 programme counts |
| **Admin** | company, read-only on field activity | as today plus roles |
| **Pharmacist, operations, safety** | not in the portal | their existing screens, unchanged |

**Admin role on the MR side** is still Decision A of the MR plan: sign in as `admin` for Phase 1; rule on a
read-only `executive` role before wider rollout. On the patient side `md` is already proposed.
A person holds **one staff account per project** with the same email; the portal shows only the
connectors for which they have a role.

## 4. Sign-in across two projects

| Option | How | Verdict |
| --- | --- | --- |
| 1. One screen, two sign-ins | Email + password + authenticator once per project, remembered in the tab only | Works today, no new service. Two codes is clumsy |
| 2. A third-party identity provider both projects trust (Supabase supports this) | One login and one authenticator; each project maps the token to its staff role | Best experience. **Needs a new vendor, so Pratham's approval, and the dependency rule.** Check support on the plan in use |
| 3. Share one Supabase auth | Merge the projects | **No.** The two databases are separate on purpose |

Start with 1; design the shell so 2 is a swap. Either way: 15-minute idle sign-out, session in memory or
tab storage only, authenticator required (the MR local config has MFA off; turn it on for staff).

## 5. Architecture

```
Browser ── Command Centre shell (apps/console, Next.js; new /centre section)
              │
              ├─ MR connector      → MR project   : overview_* functions (new), existing team_* / coverage / audit
              └─ Patient connector → Patient project: mgmt_* functions (new), existing staff_* / admin_* overviews
                     each call: that project's JWT, role + aal2 checked in the database
```

* **Shell lives in `apps/console`**: it already has sign-in, role, server components, tokens and tests.
  Patient connector calls are made from the server with the person's patient-project token, never a
  service key. A static page on Cloudflare Pages cannot host the shell; the patient `staff.html` remains
  for pharmacist and safety work.
* **The page never decides access.** Hiding a card is courtesy; the function refuses.
* **Rollups** (`*_daily_stats`, written by scheduled jobs, numbers only) keep the front page fast and keep
  trends after raw rows are purged. Build only after measuring.
* **Unified event stream** (§6.3) is two separate feeds merged **in the browser** by time. Nothing is
  stored that links them.
* **No new package** for charts in v1: inline SVG. A chart library is an approval.

## 6. The product

### 6.1 Navigation

`Command` (home) · `Field` (MR) · `Programme` (patient) · `Purchases` · `Money` · `People & Territories` ·
`Compliance` · `Audit` · `Alerts` · `Exports`. Left rail on desktop, bottom bar on phone. `Ctrl K` opens
the command palette from anywhere.

### 6.2 Command (home): exceptions first, then the pulse

1. **Needs attention** strip (the console's own principle): safety reports overdue, prescriptions waiting
   past a limit, failed payments or shipments, stale rep sync, overdue call reports, unplanned visits to
   review, low stock, retention job stalled. Each item says *what*, *how long*, *who owns it*, and opens
   the exact list.
2. **Pulse**: today's numbers from both apps in two columns with the same shape: *people active, things
   done, things waiting, things failed*.
3. **Day shape**: one strip, minute resolution, field check-ins and orders on the same time axis.
4. **Trend row**: 30-day sparklines, each against the previous 30 days (time against time, never person
   against person).
5. **Live feed**: the last events, newest first.

### 6.3 Activity timeline (the "every minute" feature)

A single stream, filterable by app, type, territory, actor class, with pause and time-travel
("show me 14:20 to 14:40 yesterday"). Actors are shown as **rep name (MR side)**, **staff name**,
**"a patient" (never named)**. Examples: *Check-in · Rep A · Clinic X · 10:42*, *Call report approved by
Manager B · 10:51*, *Order PC-1069 paid · 10:53*, *Shipment failed PC-1071 · 11:07*. Every row opens a
side panel with that event's allowed fields only.

### 6.4 Field (MR)

Territory tree with the same tiles per node (tree order, never sorted by figure); a rep day view (map +
timeline of visits, call reports, samples, mileage, sync health); coverage as planned / completed / not
seen counts; call-report queue; unplanned visits; live location with the company switch and notice state;
courses by completion count; exceptions. Per the rules: **no rank, score, percentile, grade, red-green by
rep, "top reps", or "vs target %"**.

### 6.5 Programme (patient)

Accounts and active accounts, language and age mix (small-number rule), consent choice counts, doctors
and links by status, safety reports by status and oldest age (no text), Learn content by status, AI
assistant usage against its cap. **Never** dose, adherence, streak, diary-family or risk wording.

### 6.6 Purchases and Money

Funnel from prescription under review to delivered, median and slowest time per stage, orders list (order
number, dates, status, payment status, quantity; total for Admin), stock by batch with expiry, shipments by
status, refunds, returns and grievances. Money (Admin, admin): paid, GST, delivery, refunds, net by day,
week and month, with a **Test / Live** badge so test orders are never read as sales. No name, phone,
address or pincode appears anywhere in the portal.

### 6.7 Compliance and Audit

Consent captured and withdrawn (counts), adverse-event clock, audio retention and purge health, sync
rejections, upload health, privacy-notice versions. Audit: who did what and when across both projects
(ids, action names, times), search and filter, export of counts only, **every export writes an audit row**.

### 6.8 Cross-cutting UX

* **Global search**: order number, rep name, territory, doctor-link id, event type. Never a patient name.
* **Command palette**: jump, filter, switch period, export, toggle theme.
* **Period switcher** everywhere: Today, 7d, 30d, month, custom (cap about 3 months).
* **Data-class chip on every card**: `MR · L1`, `Patient · L2`, plus "as of 10:42 IST" and the source function.
* **Saved views** and a **weekly digest** (neutral wording: "Items need your attention. Sign in.").
* **States are words, not zeros**: "No data yet", "Not reported", "Live location is off for this company".
* **Accessibility**: 48 px targets, 7:1 text contrast, never colour alone (icon + word + colour), keyboard
  complete, reduced-motion respected. **Light by default, dark available**, as both apps now do.
* **Phone first for the admin**: cards stack, tables become card rows, the bottom bar replaces the rail.
* **Honest empties for the dev database**: a banner "Development data" until production exists.

## 7. Build order

| Phase | What | Size* |
| --- | --- | --- |
| 0 | Decisions: Admin role on MR side; manager meaning; money visibility; small-number limit; sign-in option; hosting plan; chart library | S |
| 1 | Shell + Command home + Field overview (MR functions, specs, rollback files); patient connector stubbed with sample data | M |
| 2 | Patient roles and `mgmt_*` counts (patient plan M2, M3), Programme screens | M |
| 3 | Purchases, Money, Audit, Exports, Alerts (patient plan M5, M6) | L |
| 4 | Activity timeline, global search, command palette, saved views, digest | M |
| 5 | Hardening: independent read of every function, MFA on, production deploy, Admin guide | M |

*One developer, estimate only.

Per-task recipe and rules: MR `docs/admin-portal-plan.md` §8; patient plan §8. Mint ids before citing.

## 8. Decisions needed from you

1. **Level of detail**: accept L1/L2/L3 as in §2? (Anything beyond is a separate, larger project.)
2. **Admin on the MR side**: admin for now, or rule on a read-only role now?
3. **Who is a manager** on the patient side (programme and operations only)?
4. **Sign-in**: option 1 now, option 2 later?
5. **Where the shell lives**: `apps/console` (recommended) or a new app.
6. **Money**: Admin and admin only?
7. **Hosting**: the console is on a personal Hobby project; move to the company's paid team before real use.

## 9. What I checked, and what I did not

Read: the MR repo (console, roles, scope functions, rules) and the patient plan and its latest progress
entries. **Not read:** the 680 KB patient progress log beyond its latest entries; the patient migrations;
whether the hosted patient project supports third-party sign-in. Nothing was run against a database.
