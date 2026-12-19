/**
 * Applies the reviewed catalogue change sets in `catalogue/changes/*.json` to the database in DATABASE_URL.
 * Run only by the "Catalogue apply" workflow against Preview (CATALOGUE_TARGET=preview). Idempotent.
 *
 *   --dry-run   validate and report, write nothing
 *
 * Output is counts and ids only: the repository and its logs are public, so no activity text is printed.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import postgres from 'postgres';
import { changeSetSchema, orderChangeSets, validateChange, type AgeGroup, type Change } from '../../src/lib/catalogue/change-set';

const DIR = path.join(process.cwd(), 'catalogue', 'changes');
const dryRun = process.argv.includes('--dry-run');

if (process.env['CATALOGUE_TARGET'] !== 'preview') {
  console.error('Recusado: CATALOGUE_TARGET tem de ser "preview".');
  process.exit(2);
}
const url = process.env['DATABASE_URL'];
if (!url) {
  console.error('DATABASE_URL em falta.');
  process.exit(2);
}
const sql = postgres(url, { max: 1 });

type Counts = Record<'applied' | 'unchanged' | 'skipped_edited' | 'skipped_missing' | 'invalid', number>;

async function loadReference() {
  const goals = new Map<string, Set<string>>();
  for (const row of await sql<{ code: string; age_group: string }[]>`
    select g.code, a.age_group from educational_goals g join educational_goal_age_groups a on a.goal_id = g.id`) {
    goals.set(row.code, (goals.get(row.code) ?? new Set()).add(row.age_group));
  }
  const challenges = new Map<string, string>();
  for (const row of await sql<{ code: string; age_group: string }[]>`select code, age_group from challenges`) challenges.set(row.code, row.age_group);
  return { goals, challenges };
}

async function applyChange(tx: postgres.TransactionSql, activityId: string, change: Change): Promise<boolean> {
  let changed = false;
  if (change.age_groups) {
    const current = (await tx<{ age_group: string }[]>`select age_group from activity_age_groups where activity_id = ${activityId}`).map((r) => r.age_group).sort();
    const target = [...new Set(change.age_groups)].sort();
    if (current.join() !== target.join()) {
      await tx`delete from activity_age_groups where activity_id = ${activityId}`;
      for (const group of target) await tx`insert into activity_age_groups (activity_id, age_group) values (${activityId}, ${group})`;
      // Links for a division the activity no longer has go with it, unless the change lists objectives itself.
      if (!change.objectives) await tx`delete from activity_educational_goals where activity_id = ${activityId} and age_group <> all(${target})`;
      if (!change.challenges) {
        await tx`delete from activity_challenges l using challenges c
          where l.challenge_id = c.id and l.activity_id = ${activityId} and c.age_group <> all(${target})`;
      }
      changed = true;
    }
  }
  if (change.objectives) {
    const current = await tx<{ code: string; age_group: string; behaviour: string | null }[]>`
      select g.code, l.age_group, l.observable_behaviour as behaviour
      from activity_educational_goals l join educational_goals g on g.id = l.goal_id where l.activity_id = ${activityId}`;
    const key = (o: { code: string; age_group: string; behaviour?: string | null }) => `${o.age_group}|${o.code}|${o.behaviour ?? ''}`;
    if (current.map(key).sort().join('\n') !== change.objectives.map(key).sort().join('\n')) {
      await tx`delete from activity_educational_goals where activity_id = ${activityId}`;
      for (const o of change.objectives) {
        await tx`insert into activity_educational_goals (activity_id, goal_id, age_group, observable_behaviour)
          select ${activityId}, id, ${o.age_group}, ${o.behaviour ?? null} from educational_goals where code = ${o.code}`;
      }
      changed = true;
    }
  }
  if (change.challenges) {
    const current = (await tx<{ code: string }[]>`
      select c.code from activity_challenges l join challenges c on c.id = l.challenge_id where l.activity_id = ${activityId}`).map((r) => r.code).sort();
    const target = [...new Set(change.challenges)].sort();
    if (current.join() !== target.join()) {
      await tx`delete from activity_challenges where activity_id = ${activityId}`;
      for (const code of target) await tx`insert into activity_challenges (activity_id, challenge_id) select ${activityId}, id from challenges where code = ${code}`;
      changed = true;
    }
  }
  if (change.risks && Object.keys(change.risks).length > 0) {
    const [row] = await tx<Record<string, string | null>[]>`select * from activities where id = ${activityId}`;
    const diff = Object.entries(change.risks).filter(([field, value]) => (row?.[field] ?? null) !== (value ?? null));
    if (diff.length > 0) {
      const patch = Object.fromEntries(diff);
      await tx`update activities set ${tx(patch)} where id = ${activityId}`;
      changed = true;
    }
  }
  if (changed) await tx`update activities set updated_at = now() where id = ${activityId}`;
  return changed;
}

/** Runs the change inside a savepoint that is always rolled back, and says whether it would change anything. */
async function wouldChange(tx: postgres.TransactionSql, activityId: string, change: Change): Promise<boolean> {
  let changed = false;
  await tx
    .savepoint(async (sp) => {
      changed = await applyChange(sp, activityId, change);
      throw new Error('rollback');
    })
    .catch(() => undefined);
  return changed;
}

async function main() {
  const files = existsDir(DIR) ? readdirSync(DIR).filter((f) => f.endsWith('.json')) : [];
  const sets = orderChangeSets(files.map((file) => ({ file, set: changeSetSchema.parse(JSON.parse(readFileSync(path.join(DIR, file), 'utf8'))) })));
  const ref = await loadReference();
  for (const { file, set } of sets) {
    const counts: Counts = { applied: 0, unchanged: 0, skipped_edited: 0, skipped_missing: 0, invalid: 0 };
    const problems: string[] = [];
    await sql.begin(async (tx) => {
      for (const change of set.changes) {
        const [activity] = await tx<{ id: string; updated_at: Date }[]>`select id, updated_at from activities where external_id = ${change.external_id}`;
        if (!activity) { counts.skipped_missing++; problems.push(`${change.external_id}: não existe`); continue; }
        const groups = (await tx<{ age_group: AgeGroup }[]>`select age_group from activity_age_groups where activity_id = ${activity.id}`).map((r) => r.age_group);
        const errors = validateChange(change, groups, ref);
        if (errors.length > 0) { counts.invalid++; problems.push(`${change.external_id}: ${errors.join('; ')}`); continue; }
        if (change.expected_updated_at && activity.updated_at.toISOString() !== new Date(change.expected_updated_at).toISOString()) {
          // Already at the target (an earlier run of this set) counts as unchanged; anything else is an admin edit.
          if (await wouldChange(tx, activity.id, change)) { counts.skipped_edited++; problems.push(`${change.external_id}: editada depois da preparação`); }
          else counts.unchanged++;
          continue;
        }
        if (dryRun) {
          if (await wouldChange(tx, activity.id, change)) counts.applied++; else counts.unchanged++;
          continue;
        }
        if (await applyChange(tx, activity.id, change)) counts.applied++; else counts.unchanged++;
      }
    });
    console.log(`${file}${dryRun ? ' (simulação)' : ''}: ${JSON.stringify(counts)}`);
    for (const problem of problems.slice(0, 200)) console.log(`  ${problem}`);
  }
}

function existsDir(dir: string): boolean {
  try { return readdirSync(dir) !== undefined; } catch { return false; }
}

main()
  .catch((error: unknown) => { console.error('Falhou:', error instanceof Error ? error.message : error); process.exitCode = 1; })
  .finally(async () => { await sql.end({ timeout: 5 }); });
