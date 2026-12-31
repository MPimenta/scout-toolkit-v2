/**
 * Applies the reviewed catalogue change sets in `catalogue/changes/*.json` to the database in DATABASE_URL.
 * Run only by the "Catalogue apply" workflow against Preview (CATALOGUE_TARGET=preview). Idempotent.
 *
 *   --dry-run      compute and report, write nothing
 *   --only a,b     apply only these set files (the workflow passes the sets changed by the push)
 *
 * The current state is read in a few bulk queries and compared in memory; each set is then written in one
 * transaction with bulk statements, so a set of a thousand activities takes seconds, not minutes.
 * Output is counts and ids only: the repository and its logs are public, so no activity text is printed.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import postgres from 'postgres';
import {
  changeSetSchema,
  DIVISIONS_WITHOUT_OBJECTIVES,
  orderChangeSets,
  validateChange,
  type AgeGroup,
  type Change,
  type Doubt,
} from '../../src/lib/catalogue/change-set';
import type { ChallengeMatchValue } from '../../drizzle/schema/category-values';

const DIR = path.join(process.cwd(), 'catalogue', 'changes');
const dryRun = process.argv.includes('--dry-run');
const onlyArg = process.argv[process.argv.indexOf('--only') + 1];
const only = process.argv.includes('--only') && onlyArg ? new Set(onlyArg.split(',').map((f) => path.basename(f.trim())).filter(Boolean)) : null;

const RISK_FIELDS = [
  'physical_risk_level',
  'physical_risk',
  'physical_mitigation',
  'psychological_risk_level',
  'psychological_risk',
  'psychological_mitigation',
] as const;
type RiskField = (typeof RISK_FIELDS)[number];
const TEXT_FIELDS = ['description', 'instructions', 'materials'] as const;
type TextField = (typeof TEXT_FIELDS)[number];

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

interface Objective { age_group: string; code: string; behaviour: string | null }
interface ChallengeLink { code: string; match_type: ChallengeMatchValue | null; note: string | null }
interface State {
  id: string;
  updatedAt: Date;
  ageGroups: string[];
  objectives: Objective[];
  challenges: ChallengeLink[];
  risks: Record<RiskField, string | null>;
  texts: Record<TextField, string | null>;
  imageUrl: string | null;
}
interface Target {
  ageGroups: string[];
  objectives: Objective[];
  challenges: ChallengeLink[];
  risks: Record<RiskField, string | null>;
  texts: Record<TextField, string | null>;
  imageUrl: string | null;
}

const sortedJoin = (values: readonly string[]) => [...new Set(values)].sort().join(',');
const objectiveKey = (o: Objective) => `${o.age_group}|${o.code}|${o.behaviour ?? ''}`;
const objectivesKey = (list: readonly Objective[]) => list.map(objectiveKey).sort().join('\n');
const challengesKey = (list: readonly ChallengeLink[]) => list.map((c) => `${c.code}|${c.match_type ?? ''}|${c.note ?? ''}`).sort().join('\n');

async function loadReference() {
  const goals = new Map<string, Set<string>>();
  const goalIds = new Map<string, string>();
  for (const row of await sql<{ id: string; code: string; age_group: string }[]>`
    select g.id, g.code, a.age_group from educational_goals g join educational_goal_age_groups a on a.goal_id = g.id`) {
    goals.set(row.code, (goals.get(row.code) ?? new Set()).add(row.age_group));
    goalIds.set(row.code, row.id);
  }
  const challenges = new Map<string, string>();
  const challengeIds = new Map<string, string>();
  for (const row of await sql<{ id: string; code: string; age_group: string }[]>`select id, code, age_group from challenges`) {
    challenges.set(row.code, row.age_group);
    challengeIds.set(row.code, row.id);
  }
  return { goals, goalIds, challenges, challengeIds };
}

async function loadState(): Promise<Map<string, State>> {
  const byExternal = new Map<string, State>();
  const byId = new Map<string, State>();
  for (const row of await sql<(Record<RiskField | TextField, string | null> & { id: string; external_id: string | null; updated_at: Date; image_url: string | null })[]>`
    select id, external_id, updated_at, image_url, ${sql([...RISK_FIELDS, ...TEXT_FIELDS] as string[])} from activities where external_id is not null`) {
    const risks = Object.fromEntries(RISK_FIELDS.map((f) => [f, row[f] ?? null])) as Record<RiskField, string | null>;
    const texts = Object.fromEntries(TEXT_FIELDS.map((f) => [f, row[f] ?? null])) as Record<TextField, string | null>;
    const state: State = { id: row.id, updatedAt: row.updated_at, ageGroups: [], objectives: [], challenges: [], risks, texts, imageUrl: row.image_url ?? null };
    byExternal.set(row.external_id as string, state);
    byId.set(row.id, state);
  }
  for (const row of await sql<{ activity_id: string; age_group: string }[]>`select activity_id, age_group from activity_age_groups`) {
    byId.get(row.activity_id)?.ageGroups.push(row.age_group);
  }
  for (const row of await sql<{ activity_id: string; code: string; age_group: string; behaviour: string | null }[]>`
    select l.activity_id, g.code, l.age_group, l.observable_behaviour as behaviour
    from activity_educational_goals l join educational_goals g on g.id = l.goal_id`) {
    byId.get(row.activity_id)?.objectives.push({ age_group: row.age_group, code: row.code, behaviour: row.behaviour });
  }
  for (const row of await sql<{ activity_id: string; code: string; match_type: ChallengeMatchValue | null; note: string | null }[]>`
    select l.activity_id, c.code, l.match_type, l.note from activity_challenges l join challenges c on c.id = l.challenge_id`) {
    byId.get(row.activity_id)?.challenges.push({ code: row.code, match_type: row.match_type, note: row.note });
  }
  return byExternal;
}

/** The activity as it would be after the change. Dropping a division drops its links unless the change lists them. */
function targetOf(state: State, change: Change, challengeDivision: ReadonlyMap<string, string>): Target {
  const ageGroups = change.age_groups ? [...new Set(change.age_groups)] : state.ageGroups;
  const keep = new Set(ageGroups);
  const objectives = change.objectives
    ? change.objectives.map((o) => ({ age_group: o.age_group, code: o.code, behaviour: o.behaviour ?? null }))
    : state.objectives.filter((o) => keep.has(o.age_group));
  const linkable = new Set(ageGroups.filter((g) => !DIVISIONS_WITHOUT_OBJECTIVES.has(g as AgeGroup)));
  const current = new Map(state.challenges.map((c) => [c.code, c]));
  const challenges = change.challenges
    ? change.challenges.map((link): ChallengeLink =>
        typeof link === 'string'
          ? { code: link, match_type: current.get(link)?.match_type ?? null, note: current.get(link)?.note ?? null }
          : { code: link.code, match_type: link.match_type, note: link.note },
      )
    : state.challenges.filter((c) => linkable.has(challengeDivision.get(c.code) ?? ''));
  const risks = { ...state.risks };
  for (const field of RISK_FIELDS) if (change.risks && field in change.risks) risks[field] = change.risks[field] ?? null;
  const texts = { ...state.texts };
  for (const field of TEXT_FIELDS) if (change.texts && field in change.texts) texts[field] = change.texts[field] ?? null;
  const imageUrl = change.image_url !== undefined ? change.image_url : state.imageUrl;
  return { ageGroups, objectives, challenges, risks, texts, imageUrl };
}

function differs(state: State, target: Target) {
  return {
    ageGroups: sortedJoin(state.ageGroups) !== sortedJoin(target.ageGroups),
    objectives: objectivesKey(state.objectives) !== objectivesKey(target.objectives),
    challenges: challengesKey(state.challenges) !== challengesKey(target.challenges),
    risks: RISK_FIELDS.some((f) => (state.risks[f] ?? null) !== (target.risks[f] ?? null)),
    texts: TEXT_FIELDS.some((f) => (state.texts[f] ?? null) !== (target.texts[f] ?? null)),
    image: (state.imageUrl ?? null) !== (target.imageUrl ?? null),
  };
}

function chunks<T>(rows: T[], size = 1000): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < rows.length; i += size) out.push(rows.slice(i, i + size));
  return out;
}

const QUEUE_MODEL = 'akela-catalogue-review';

/**
 * Puts the set's doubts in the admin review queue (/admin/revisoes) as notes: one run per set, one pending
 * proposal per activity. A set whose run already exists is skipped, so re-runs never queue twice.
 */
async function queueDoubts(setId: string, doubts: readonly Doubt[], state: Map<string, State>): Promise<{ queued: number; missing: number; already: boolean }> {
  const [existing] = await sql<{ id: string }[]>`select id from activity_review_runs where model = ${QUEUE_MODEL} and rubric_version = ${setId}`;
  if (existing) return { queued: 0, missing: 0, already: true };
  const byActivity = new Map<string, Doubt[]>();
  let missing = 0;
  for (const doubt of doubts) {
    if (!state.has(doubt.external_id)) { missing++; continue; }
    byActivity.set(doubt.external_id, [...(byActivity.get(doubt.external_id) ?? []), doubt]);
  }
  if (dryRun) return { queued: byActivity.size, missing, already: false };
  await sql.begin(async (tx) => {
    const [run] = await tx<{ id: string }[]>`
      insert into activity_review_runs (status, model, rubric_version, requested, completed, finished_at)
      values ('done', ${QUEUE_MODEL}, ${setId}, ${byActivity.size}, ${byActivity.size}, now()) returning id`;
    for (const [externalId, list] of byActivity) {
      const activity = state.get(externalId) as State;
      const [proposal] = await tx<{ id: string }[]>`
        insert into activity_review_proposals (run_id, activity_id, activity_updated_at, status, summary)
        values (${run!.id}, ${activity.id}, ${activity.updatedAt}, 'pending', ${'Dúvida da revisão do catálogo (Akela): decide e marca como resolvida.'}) returning id`;
      const rows = list.map((d) => ({
        proposal_id: proposal!.id, dimension: d.dimension, kind: 'note', source: 'model', target: d.target,
        age_group: d.age_group ?? null, rationale: d.question, confidence: 'medium', severity: 'high',
      }));
      await tx`insert into activity_review_findings ${tx(rows)}`;
    }
  });
  return { queued: byActivity.size, missing, already: false };
}

type Counts = Record<'applied' | 'unchanged' | 'skipped_edited' | 'skipped_missing' | 'invalid', number>;

async function main() {
  let files: string[] = [];
  try { files = readdirSync(DIR).filter((f) => f.endsWith('.json')); } catch { files = []; }
  if (only) files = files.filter((f) => only.has(f));
  const sets = orderChangeSets(files.map((file) => ({ file, set: changeSetSchema.parse(JSON.parse(readFileSync(path.join(DIR, file), 'utf8'))) })));
  const ref = await loadReference();
  if (sets.length === 0) { console.log('Nenhum conjunto para aplicar.'); return; }

  for (const { file, set } of sets) {
    const state = await loadState();
    const counts: Counts = { applied: 0, unchanged: 0, skipped_edited: 0, skipped_missing: 0, invalid: 0 };
    const problems: string[] = [];
    const writes: { state: State; target: Target; diff: ReturnType<typeof differs> }[] = [];

    for (const change of set.changes) {
      const current = state.get(change.external_id);
      if (!current) { counts.skipped_missing++; problems.push(`${change.external_id}: não existe`); continue; }
      const errors = validateChange(change, current.ageGroups as AgeGroup[], ref);
      if (errors.length > 0) { counts.invalid++; problems.push(`${change.external_id}: ${errors.join('; ')}`); continue; }
      const target = targetOf(current, change, ref.challenges);
      const diff = differs(current, target);
      const changes = Object.values(diff).some(Boolean);
      if (!changes) { counts.unchanged++; continue; }
      if (change.expected_updated_at && current.updatedAt.getTime() !== new Date(change.expected_updated_at).getTime()) {
        counts.skipped_edited++;
        problems.push(`${change.external_id}: editada depois da preparação`);
        continue;
      }
      counts.applied++;
      writes.push({ state: current, target, diff });
    }

    if (!dryRun && writes.length > 0) {
      await sql.begin(async (tx) => {
        const ageIds = writes.filter((w) => w.diff.ageGroups).map((w) => w.state.id);
        if (ageIds.length) {
          await tx`delete from activity_age_groups where activity_id = any(${ageIds}::uuid[])`;
          const rows = writes.filter((w) => w.diff.ageGroups).flatMap((w) => w.target.ageGroups.map((g) => ({ activity_id: w.state.id, age_group: g })));
          for (const part of chunks(rows)) await tx`insert into activity_age_groups ${tx(part)}`;
        }
        const objIds = writes.filter((w) => w.diff.objectives).map((w) => w.state.id);
        if (objIds.length) {
          await tx`delete from activity_educational_goals where activity_id = any(${objIds}::uuid[])`;
          const rows = writes.filter((w) => w.diff.objectives).flatMap((w) =>
            w.target.objectives.map((o) => ({ activity_id: w.state.id, goal_id: ref.goalIds.get(o.code) as string, age_group: o.age_group, observable_behaviour: o.behaviour })),
          );
          for (const part of chunks(rows)) await tx`insert into activity_educational_goals ${tx(part)}`;
        }
        const chIds = writes.filter((w) => w.diff.challenges).map((w) => w.state.id);
        if (chIds.length) {
          await tx`delete from activity_challenges where activity_id = any(${chIds}::uuid[])`;
          const rows = writes.filter((w) => w.diff.challenges).flatMap((w) => w.target.challenges.map((c) => ({ activity_id: w.state.id, challenge_id: ref.challengeIds.get(c.code) as string, match_type: c.match_type, note: c.note })));
          for (const part of chunks(rows)) await tx`insert into activity_challenges ${tx(part)}`;
        }
        for (const w of writes.filter((x) => x.diff.risks)) {
          await tx`update activities set ${tx(w.target.risks, ...RISK_FIELDS)} where id = ${w.state.id}`;
        }
        for (const w of writes.filter((x) => x.diff.texts)) {
          await tx`update activities set ${tx(w.target.texts, ...TEXT_FIELDS)} where id = ${w.state.id}`;
        }
        const clearImage = writes.filter((w) => w.diff.image && w.target.imageUrl === null).map((w) => w.state.id);
        if (clearImage.length) await tx`update activities set image_url = null where id = any(${clearImage}::uuid[])`;
        for (const w of writes.filter((x) => x.diff.image && x.target.imageUrl !== null)) {
          await tx`update activities set image_url = ${w.target.imageUrl} where id = ${w.state.id}`;
        }
        // An image is presentation: an image-only change keeps updated_at (see change-set.ts).
        const ids = writes.filter((w) => w.diff.ageGroups || w.diff.objectives || w.diff.challenges || w.diff.risks || w.diff.texts).map((w) => w.state.id);
        if (ids.length) await tx`update activities set updated_at = now() where id = any(${ids}::uuid[])`;
      });
    }
    console.log(`${file}${dryRun ? ' (simulação)' : ''}: ${JSON.stringify(counts)}`);
    if (set.doubts.length > 0) {
      const queued = await queueDoubts(set.id, set.doubts, await loadState());
      console.log(`  dúvidas: ${queued.already ? 'já na fila' : `${queued.queued} atividades na fila${queued.missing ? `, ${queued.missing} não existem` : ''}`}`);
    }
    for (const problem of problems.slice(0, 200)) console.log(`  ${problem}`);
  }
}

main()
  .catch((error: unknown) => { console.error('Falhou:', error instanceof Error ? error.message : error); process.exitCode = 1; })
  .finally(async () => { await sql.end({ timeout: 5 }); });
