-- Rollback for 20261130000100_ucpmp_cap_decision_deferred_to_2027_01_01.sql
-- Apply by hand: psql "$SUPABASE_DB_URL" -f <this file>
--
-- Puts the UCPMP cap decision's deadline back to 6 November 2026, which is in the past: after this,
-- `check:decision-debt` fails CI again until the cap is set or the date is moved by a new migration.
--
-- The deferral row is NOT deleted. `app_thresholds` is append-only and enforced by a
-- statement-level `reject_mutation` trigger, so a delete would be refused with 23001 and this file
-- would fail halfway (the same reasoning is in the down files of 20260907000900 and 20260817000200).
-- Instead this APPENDS a row that restores the original date with a later `effective_from`, which is
-- the one that `threshold()` then reads. The history stays honest: it was 6 November, it was moved to
-- 1 January, and it was put back.

insert into public.app_thresholds (key, value, unit, scope, note)
values (
  'ucpmp_sample_cap_decision_due',
  '"2026-11-06T00:00:00Z"'::jsonb,
  'ISO timestamp',
  'global',
  'Rollback of 20261130000100: the deadline is back to its original 6 November 2026. The '
  'decision is still open: what is the UCPMP sample cap, on what dimension, and who at the '
  'client owns that number?'
);
