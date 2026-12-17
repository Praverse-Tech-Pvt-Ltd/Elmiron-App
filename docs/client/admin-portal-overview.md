# Elmiron Command Centre: proposal and handover

**One place for the admin and managers to see what is happening in both Elmiron apps,
the Field app for medical representatives and the Patient Care app.**

Version 1.0 · 5 December 2026 · Prepared for review and approval

**Design preview:** open `docs/design/admin-portal-prototype.html` in any browser. It is clickable:
switch between Admin, Field manager and Programme manager, change the period, press
Ctrl K to search, and switch light and dark. All names and numbers in it are invented.

---

## 1. What you get

| For | You can |
| --- | --- |
| **The admin** | See both apps on one screen, today or over 30 days; open any item that needs attention; follow what happened minute by minute; see orders, stock, delivery and money; review who did what; export figures |
| **Field managers** | See their own territories and teams: visits planned and completed, call reports, unplanned visits, rep sync, mileage, live location where the company uses it |
| **Programme and operations managers** | See Patient Care progress: accounts, safety report status, doctor links, prescriptions waiting, orders, shipments, stock |

**The home screen puts what needs attention first** (a failed delivery, a rep who has not synced, a
prescription waiting too long, a safety report past its time), then the day's numbers for both apps
side by side, then a minute-by-minute strip and a live feed.

## 2. Main screens

1. **Command**: what needs attention, key numbers with trends, the day's shape, the live feed.
2. **Activity timeline**: every event from both apps in time order, filterable, replayable for any window.
3. **Field team**: zones and territories, a rep's day, coverage, call reports, samples and mileage.
   **Learning**: assigned, due and done; mandatory-training compliance against the 90% target by region; overdue courses; who needs attention, with attempts and escalations; certification and retraining; AI Doctor practice and learning-assistant use. Status and counts, not rankings.
4. **Programme**: Patient Care accounts, activity, safety report status, doctors, content, language mix.
5. **Purchases**: prescription to delivery, time spent in each stage, stock and expiry, shipments.
6. **Money** (Admin only): paid, tax, delivery, refunds, net; test orders clearly labelled.
7. **Compliance**: whether each app is keeping its promises today.
8. **Audit trail**: who did what and when.
9. **Exports and digests**: figures as CSV and a weekly summary email.

Also: one search box for orders, reps and territories; a phone layout; light and dark themes; large
touch targets and strong text contrast; and every figure marked with its app and the time it was last
updated.

## 3. What the portal shows, and what it deliberately does not

You asked to see every detail. The two apps hold different kinds of information, and each carries a
promise that the portal keeps.

| | Field app | Patient Care app |
| --- | --- | --- |
| **Shown in full detail, to the minute** | visits, check-ins, call reports, samples, mileage, work days, sync status, exceptions, audit | order numbers, payment status, delivery, stock, prescription *status*, refunds, grievances |
| **Shown as counts only** | consent patterns (as a data-quality check) | accounts, activity, language and age mix, safety report counts, doctor links, content status |
| **Never shown** | rankings, scores, grades or league tables of reps | doses, adherence, diary entries, symptom content, prescription images, patient names, phones, addresses |

**Why.** For the Field app, ranking representatives is not permitted under the product's rules, so
the portal shows plain counts in territory order, not leaderboards. For the Patient Care app, patients
are told that staff cannot read their personal entries, and the portal keeps that promise in the
database itself, so it cannot be bypassed by a screen change.

**If you also need one named patient's records** (for example for a safety investigation), that is a
separate, larger piece of work: it needs patient consent, a privacy notice update and legal review. It
is not part of this proposal.

### Rep cards and incentives

Every representative appears as a clickable glass card (listed A to Z, never by performance). Opening a card shows that rep's day, visits, call reports, samples, mileage, live location, learning, training marks, practice sessions and certification, and an incentive card that fills in once the incentive measures are agreed.

**Not included, on purpose:** payments or "cuts" to doctors, and tracking which patient ordered what in order to credit a doctor or a representative. Indian pharmaceutical marketing rules (UCPMP 2024) and medical-council rules prohibit rewarding a doctor for recommending or prescribing a product, and tying patient-level orders to a doctor and representative would break the privacy promise made to patients. Representative incentives can be built on field measures (coverage, call quality, training) and on territory-level order totals with no patient identity, once the measures are defined and legal has reviewed them.

## 4. Security

* Staff sign in with a password and an authenticator code; sessions end after 15 minutes idle.
* The admin's view is read only.
* Every figure is produced by a database function that checks who is asking; hiding a button is never
  the protection.
* The two apps stay separate. The portal puts them side by side on screen; it never joins a rep's
  record to a patient's.
* Every export and every sensitive view is written to the audit trail.

## 5. Delivery plan

| Phase | Delivers |
| --- | --- |
| 1 | Command home and the Field team screens |
| 2 | Programme screens, Patient Care roles and counts |
| 3 | Purchases, Money, Audit, Exports, Alerts |
| 4 | Activity timeline, search, saved views, weekly digest |
| 5 | Independent security review, staff training, go-live |

Phases are sized in the delivery schedule once the decisions below are made.

## 6. Decisions we need from you

1. Approve the detail levels in section 3.
2. Confirm who counts as a "manager" for the Patient Care app (we recommend programme and operations
   managers only).
3. Confirm the admin sees money; managers do not.
4. Choose sign-in: one screen with two sign-ins now (recommended), or a single company login later
   (needs an identity service and its approval).
5. Confirm hosting on the company's own paid account before real use.
6. Confirm the weekly digest recipients and wording.
7. Decide whether managers see quiz percentages and practice marks. The Elmiron Learning demo shows them to the manager, the rep and the training team. The Field app's rules do not allow scores or rankings on the manager surface without a ruling, so the portal shows status and attempts only until you decide.

## 7. Before go-live

* The portal shows whatever the apps hold. Until the apps are used in production, it will show test
  data, and it says so on screen.
* Two-factor sign-in must be switched on for all staff accounts.
* An independent security review of every data function is part of Phase 5.

---

*Design preview data is invented. Figures, timings and phase sizes in this document are proposals
for review, not commitments.*
