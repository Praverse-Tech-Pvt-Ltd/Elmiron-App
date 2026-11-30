-- ============================================================================
-- The UCPMP cap decision's deadline moves from 6 November 2026 to 1 January 2027
--
-- `20260907000900_ucpmp_cap_decision_deadline.sql` gave the decision a deadline and said how to
-- move it: "set the cap, or file a NEW migration moving the date with a reason in the note".
-- This is that migration. `check:decision-debt` had been failing CI since 6 November 2026.
--
-- ----------------------------------------------------------------------------
-- WHAT CHANGES, AND WHAT DOES NOT
-- ----------------------------------------------------------------------------
--
-- Only the date on which CI starts failing moves. Everything else about the decision is
-- exactly as it was:
--
--   * `ucpmp_sample_cap_quantity` is still unset, and no value is chosen here. Nothing in
--     this repository states what the UCPMP ceiling is, and a number invented to clear a
--     failing check would look enforced while being wrong invisibly.
--   * `enforce_ucpmp_sample_cap()` is still inert: samples are accepted and uncounted, and
--     the samples screen still says so.
--   * The question is unchanged: what is the UCPMP sample cap, on what dimension, and who
--     at the client owns that number?
--
-- `check:decision-debt` warns 21 days before a deadline, so it warns from 11 December 2026
-- and fails from 1 January 2027 unless the cap has been set or the date is moved again.
--
-- The new date was given by the project owner on 30 November 2026. The reason is recorded in
-- the row's note, below, in the words the owner gave, and no further reason is claimed.
--
-- ----------------------------------------------------------------------------
-- WHY A NEW ROW AND NOT AN UPDATE
-- ----------------------------------------------------------------------------
--
-- `app_thresholds` is append-only (a statement-level `reject_mutation` trigger refuses an
-- update or a delete), and `threshold()` reads the row with the latest `effective_from`.
-- So a deferral is a dated, attributable row beside the original rather than a quiet edit,
-- and the history of the deadline stays readable: it was 6 November, and on the day this
-- row took effect it became 1 January.
--
-- Rollback: services/api/rollbacks/20261130000100_ucpmp_cap_decision_deferred_to_2027_01_01.down.sql
-- ============================================================================

insert into public.app_thresholds (key, value, unit, scope, note)
values (
  'ucpmp_sample_cap_decision_due',
  '"2027-01-01T00:00:00Z"'::jsonb,
  'ISO timestamp',
  'global',
  'Deadline moved from 6 November 2026 to 1 January 2027, on the project owner''s '
  'instruction of 30 November 2026. The decision itself is unchanged and still open: what '
  'is the UCPMP sample cap, on what dimension, and who at the client owns that number? '
  'ucpmp_sample_cap_quantity is still unset, enforce_ucpmp_sample_cap() is still inert '
  'and samples are still accepted uncounted. check:decision-debt warns from 11 December '
  '2026 and fails CI from 1 January 2027 unless the cap is set or this date is moved again '
  'by a new row with a later effective_from.'
);
