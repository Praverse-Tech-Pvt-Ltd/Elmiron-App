import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Client } from 'pg';
import { inRolledBackTransaction, requireDatabase } from './db.js';
import { asUser, inDdlTransaction } from './auth.js';
import { seedFixtures } from './fixtures.js';
import type { FixtureWorld } from './fixtures.js';

/**
 * MR-07 Part D — the tenant boundary is RESTRICTIVE, and this is the pair that proves it.
 *
 * Postgres evaluates a row as
 *
 *     (OR of every applicable PERMISSIVE policy) AND (AND of every applicable RESTRICTIVE)
 *
 * so a permissive policy can only ever ADD access. The tenant predicates MR-06 added were
 * permissive, which meant any future permissive policy on the same table would widen past
 * them — and G-RLS-C would stay green, because that suite tests the tables that exist
 * today against the policies that exist today. The failure would arrive with a change
 * that looked unrelated, written by somebody with no reason to know the tenant boundary
 * lived beside theirs.
 *
 * **Neither behavioural test below is meaningful without the other.** The first shows an
 * over-broad permissive policy failing to widen the boundary; on its own that is also
 * what you get from a `create policy` that silently did nothing. The second removes the
 * restrictive policy and shows the same over-broad policy widening immediately — which is
 * what proves the first was measuring the restriction rather than an inert statement.
 *
 * ---------------------------------------------------------------------------
 * WHY THE PAIR RUNS ON A MIRROR TABLE, AND WHAT COVERS THE REAL ONES
 * ---------------------------------------------------------------------------
 *
 * The first version of this file added `create policy ... on public.doctors using (true)`
 * inside a rolled-back transaction. It passed alone and **deadlocked in a full run** —
 * `create policy` takes ACCESS EXCLUSIVE on the table, and a dozen suites read `doctors`
 * concurrently. `error: deadlock detected`, in the file whose whole purpose is to prove a
 * safety property. A test that makes the rest of the suite flaky is not a control, it is
 * a second defect, and the same family as `audit-atomicity` replacing a shared trigger.
 *
 * So the behavioural pair runs on a table this file creates and drops inside its own
 * transaction, built to mirror the migration exactly: `organisation_id`, RLS enabled and
 * FORCED, one permissive policy standing in for the scoping the real tables have, and one
 * restrictive policy whose expression is copied from
 * `20260908001300_tenant_boundary_restrictive.sql` verbatim.
 *
 * **What it therefore proves is the semantics, not the deployment** — so the last test
 * closes that gap from the catalog: every table carrying a tenant, or reaching one in a
 * single hop, must have a restrictive policy, derived rather than listed. And the real
 * tables' cross-tenant behaviour is already the forty deny cells of `g-rls-c.spec.ts`.
 */

const reachable = await requireDatabase();

let world: FixtureWorld;

beforeAll(async () => {
  if (!reachable) return;
  world = await seedFixtures();
}, 60_000);

/**
 * A mirror of a tenant-scoped table, created inside the caller's transaction.
 *
 * Named uniquely per call so two runs can never collide, and dropped by the rollback
 * rather than by a teardown that could fail and leave the schema dirty.
 */
const mirrorTable = async (client: Client): Promise<string> => {
  const name = `mr07_d2_mirror_${randomUUID().replace(/-/g, '').slice(0, 12)}`;
  await client.query(
    // W1-G C1 / BE-W125. NO foreign key to public.organisations, deliberately.
    //
    // `create table ... references public.organisations` takes a SHARE ROW EXCLUSIVE lock on
    // `organisations` -- the one table nearly every other suite inserts into through
    // `seedFixtures()`. That is the cycle CI reported on a DOCS-ONLY commit: this suite waiting
    // for a lock on its own new table while another waited for RowExclusive on `organisations`,
    // each blocking the other (40P01).
    //
    // The key is that the FK buys this test NOTHING. It asserts how a RESTRICTIVE policy composes
    // with a PERMISSIVE one; referential integrity is not part of the claim, and the ids below are
    // real organisation ids either way. Removing it removes the only lock this suite takes on a
    // table anybody else touches.
    `create table public.${name} (
       id uuid primary key,
       organisation_id uuid not null
     )`,
  );
  await client.query(`alter table public.${name} enable row level security`);
  await client.query(`alter table public.${name} force row level security`);
  await client.query(`grant select on public.${name} to authenticated`);

  // Stands in for the scoping the real tables already have — territory-based on
  // `doctors`, subtree-based on `visits`. Permissive, exactly as those are.
  await client.query(
    `create policy ${name}_select_scope on public.${name}
       for select to authenticated
       using (organisation_id = public.current_user_organisation_id())`,
  );
  // Copied verbatim from 20260908001300_tenant_boundary_restrictive.sql.
  await client.query(
    `create policy ${name}_tenant_boundary on public.${name}
       as restrictive for all to authenticated
       using (organisation_id = public.current_user_organisation_id())
       with check (organisation_id = public.current_user_organisation_id())`,
  );

  await client.query(`insert into public.${name} (id, organisation_id) values ($1, $2), ($3, $4)`, [
    randomUUID(),
    world.organisationId,
    randomUUID(),
    world.rivalOrganisationId,
  ]);
  return name;
};

const visibleRows = async (client: Client, table: string, organisationId: string) => {
  const rows = await client.query(`select id from public.${table} where organisation_id = $1`, [
    organisationId,
  ]);
  return rows.rowCount ?? 0;
};

describe.skipIf(!reachable)('D2 — a restrictive tenant boundary cannot be widened', () => {
  it('an over-broad PERMISSIVE policy does not widen the boundary', async () => {
    await inDdlTransaction(async (client) => {
      const table = await mirrorTable(client);
      // Added as the owner, the way a well-meaning future migration would add one.
      await client.query(
        `create policy ${table}_over_broad on public.${table}
           for select to authenticated using (true)`,
      );

      await asUser(client, world.users.puneMr);

      expect(
        await visibleRows(client, table, world.rivalOrganisationId),
        'using (true) must not reach another tenant',
      ).toBe(0);

      // THE POSITIVE CONTROL, in the same transaction and through the same policies: the
      // caller can genuinely read this table, so the zero above is a boundary refusing
      // and not a table nobody can see.
      expect(
        await visibleRows(client, table, world.organisationId),
        'the caller can read their own tenant here',
      ).toBe(1);
    });
  });

  it('and with the RESTRICTIVE policy removed, the same policy widens immediately', async () => {
    // The other half of the pair, and the world MR-06 shipped: a permissive tenant
    // predicate, OR-ed with whatever else is on the table.
    await inDdlTransaction(async (client) => {
      const table = await mirrorTable(client);
      await client.query(`drop policy ${table}_tenant_boundary on public.${table}`);
      await client.query(
        `create policy ${table}_over_broad on public.${table}
           for select to authenticated using (true)`,
      );

      await asUser(client, world.users.puneMr);

      expect(
        await visibleRows(client, table, world.rivalOrganisationId),
        'without the restrictive policy, using (true) reaches straight across the tenant',
      ).toBe(1);
    });
  });

  it('the ordinary path is unaffected: an MR still reads their own doctors', async () => {
    // On the REAL table. A restrictive policy that denied everything would satisfy every
    // assertion above perfectly.
    await inRolledBackTransaction(async (client) => {
      await asUser(client, world.users.puneMr);
      const own = await client.query('select id from public.doctors where id = $1', [
        world.doctors.pune,
      ]);
      expect(own.rowCount).toBe(1);
    });
  });

  it('and an admin still administers their own tenant through it', async () => {
    // Also on the real table. The restrictive policy binds `authenticated`, which includes
    // the admin — and an admin is the one user with no territory, so if the expression
    // were wrong for them this is where it would show.
    await inRolledBackTransaction(async (client) => {
      await asUser(client, world.users.admin);
      const own = await client.query('select id from public.doctors where id = $1', [
        world.doctors.south,
      ]);
      expect(own.rowCount, 'an admin reads their own tenant across subtrees').toBe(1);

      const rival = await client.query('select id from public.doctors where id = $1', [
        world.doctors.rival,
      ]);
      expect(rival.rowCount, 'and not another tenant').toBe(0);
    });
  });

  it('every table that carries a tenant has the boundary, derived from the catalog', async () => {
    // A hand-maintained list of tables will eventually be left off one, so this asks the
    // catalog instead. It is also what carries the deployment half of the claim, since the
    // behavioural pair above runs on a mirror: these are the real policies, on the real
    // tables, and the day somebody adds an eighth tenant-carrying table this fails rather
    // than the boundary quietly not covering it.
    await inRolledBackTransaction(async (client) => {
      const rows = await client.query<{ relname: string }>(
        `select c.relname
           from pg_policy p join pg_class c on c.oid = p.polrelid
          where not p.polpermissive
            and c.relname not like 'mr07_d2_mirror_%'
            and c.relname not like 'mr51_c3_mirror_%'
            -- MR-51 C3: a restrictive policy counts only if it reaches the tenant through the
            -- existing helper, so one rewritten to something else drops out of this list.
            and position('current_user_organisation_id()' in pg_get_expr(p.polqual, p.polrelid)) > 0
          order by c.relname`,
      );
      // MR-07 D's seven, plus MR-51 C3's eighteen (BE-W83), plus AI-B1's four catalogue tables
      // (`20260924000400`), AI-B2's seven LMS tables (`20260924000500`), AI-C1's three knowledge
      // tables (`20260924000600`) and AI-D0's two (`20260924000700`). `app_thresholds` is
      // absent on purpose: it is BE-W106, awaiting the operator (C13). W1-M D1 adds
      // `ai_allowance_warnings` (`20261001000200`); W1-N B adds `write_rejections`
      // (`20261001000300`) -- found missing by this test on the first full run, as intended.
      expect(rows.rows.map((r) => r.relname)).toEqual([
        'adverse_event_reports',
        'ai_allowance_warnings',
        'ai_prompt_versions',
        'ai_requests',
        'beat_plan_entries',
        'beat_plans',
        'call_report_approvals',
        'call_reports',
        'check_ins',
        'check_outs',
        'clinic_addresses',
        'consent_text_versions',
        'course_assignments',
        'course_enrolments',
        'course_modules',
        'course_versions',
        'courses',
        // `BE-W195` (`20261013000400`): a phone's push token and a notification each carry the
        // company of the person they belong to.
        'device_push_tokens',
        'doctors',
        'knowledge_chunks',
        'knowledge_document_versions',
        'knowledge_documents',
        'lesson_completions',
        'lessons',
        // `BE-W180` (`20261013000100`): a rep's acceptances and positions carry their company; a
        // notice version carries its company, or none for the engineering draft every company sees.
        'live_tracking_acceptances',
        'live_tracking_notice_versions',
        'location_pings',
        'markets',
        'notification_outbox',
        'organisations',
        // `BE-W171` (`20261009000200`): an admin's planning grant and a manager's reassignment
        // each carry the organisation they were made in.
        'plan_reassignments',
        'planning_territory_grants',
        'product_markets',
        'products',
        // `BE-W222` (`20261201000100`): a quiz, its questions, options and key, and a rep's attempts
        // and answers, each carry the company of the course version they belong to.
        'quiz_attempt_answers',
        'quiz_attempts',
        'quiz_options',
        'quiz_question_keys',
        'quiz_questions',
        'quizzes',
        'recordings',
        'samples_and_inputs',
        'sync_batches',
        'sync_events',
        'sync_item_reinstatements',
        'sync_items',
        'territories',
        'territory_shift_windows',
        'therapy_areas',
        'upload_grants',
        'user_profiles',
        'visit_audio_quarantine',
        'visit_audio_quarantine_clearances',
        'visits',
        'voice_notes',
        // `BE-W190` (`20261013000310`): a rep's working day and a reopening of it each carry the
        // organisation the rep belongs to.
        'work_day_reopenings',
        'work_days',
        'write_rejections',
      ]);
    });
  });
});

/**
 * MR-51 C3 — the same pair for the predicate the eighteen BE-W83 tables use.
 *
 * Those tables carry no organisation column, so their boundary reaches the tenant through the MR who
 * owns the row: `mr_id in (select p.id from user_profiles p where p.organisation_id =
 * current_user_organisation_id())`. The pair above proves a restrictive `organisation_id =` works; it
 * says nothing about THIS shape, whose subquery runs under the caller's RLS on `user_profiles`. So
 * the mirror carries an `mr_id`, the permissive policy is the real tables' `visible_user_ids()`
 * scoping, and the restrictive expression is copied from `20260922000300` verbatim.
 */
const mrMirrorTable = async (client: Client): Promise<string> => {
  const name = `mr51_c3_mirror_${randomUUID().replace(/-/g, '').slice(0, 12)}`;
  await client.query(`create table public.${name} (id uuid primary key, mr_id uuid not null)`);
  await client.query(`alter table public.${name} enable row level security`);
  await client.query(`alter table public.${name} force row level security`);
  await client.query(`grant select on public.${name} to authenticated`);
  await client.query(
    `create policy ${name}_select_own_or_team on public.${name}
       for select to authenticated
       using (mr_id in (select public.visible_user_ids()))`,
  );
  // Copied verbatim from 20260922000300_tenant_boundary_direct_tables.sql.
  await client.query(
    `create policy ${name}_tenant_boundary on public.${name}
       as restrictive for all to authenticated
       using (mr_id in (select p.id from public.user_profiles p
                         where p.organisation_id = public.current_user_organisation_id()))
       with check (mr_id in (select p.id from public.user_profiles p
                              where p.organisation_id = public.current_user_organisation_id()))`,
  );
  await client.query(`insert into public.${name} (id, mr_id) values ($1, $2), ($3, $4)`, [
    randomUUID(),
    world.users.puneMr.id,
    randomUUID(),
    world.users.rivalMr.id,
  ]);
  return name;
};

const rowsOf = async (client: Client, table: string, mrId: string): Promise<number> =>
  (await client.query(`select id from public.${table} where mr_id = $1`, [mrId])).rowCount ?? 0;

describe.skipIf(!reachable)('MR-51 C3 — the mr_id-shaped boundary cannot be widened', () => {
  it('an over-broad PERMISSIVE policy does not reach another tenant through it', async () => {
    await inDdlTransaction(async (client) => {
      const table = await mrMirrorTable(client);
      await client.query(
        `create policy ${table}_over_broad on public.${table}
           for select to authenticated using (true)`,
      );
      await asUser(client, world.users.admin);

      expect(await rowsOf(client, table, world.users.rivalMr.id), 'another tenant').toBe(0);
      // Positive control, same transaction, same policies: the admin's own tenant is readable.
      expect(await rowsOf(client, table, world.users.puneMr.id), 'own tenant').toBe(1);
    });
  });

  it('and with that restrictive policy removed, the same policy widens immediately', async () => {
    await inDdlTransaction(async (client) => {
      const table = await mrMirrorTable(client);
      await client.query(`drop policy ${table}_tenant_boundary on public.${table}`);
      await client.query(
        `create policy ${table}_over_broad on public.${table}
           for select to authenticated using (true)`,
      );
      await asUser(client, world.users.admin);

      expect(await rowsOf(client, table, world.users.rivalMr.id), 'reaches across').toBe(1);
    });
  });
});
