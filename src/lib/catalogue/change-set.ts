/**
 * Catalogue change sets: reviewed edits to activities, kept in the repo as JSON under `catalogue/changes/`
 * and applied to the Preview database by `scripts/catalogue/apply-change-sets.ts` (workflow "Catalogue apply").
 *
 * A change names the activity by its external id and gives the full new value of each field it touches:
 * a field that is absent stays as it is. Applying the same set twice changes nothing the second time.
 */
import { z } from 'zod';
import { AGE_GROUP_VALUES, CHALLENGE_MATCH_VALUES, RISK_LEVEL_VALUES } from '../../../drizzle/schema/category-values';

export const ageGroupSchema = z.enum(AGE_GROUP_VALUES);

const objectiveSchema = z.object({
  age_group: ageGroupSchema,
  code: z.string().min(2).max(20),
  behaviour: z.string().max(600).nullish(),
});

const risksSchema = z
  .object({
    physical_risk_level: z.enum(RISK_LEVEL_VALUES).nullable(),
    physical_risk: z.string().max(2000).nullable(),
    physical_mitigation: z.string().max(3000).nullable(),
    psychological_risk_level: z.enum(RISK_LEVEL_VALUES).nullable(),
    psychological_risk: z.string().max(2000).nullable(),
    psychological_mitigation: z.string().max(3000).nullable(),
  })
  .partial();

/**
 * The activity's own texts. Each one given replaces the whole field. The repository is public: sets that carry
 * texts are committed encrypted (catalogue/private/*.json.enc) and decrypted only on the workflow runner.
 */
const textsSchema = z
  .object({
    description: z.string().min(1).max(2000),
    instructions: z.string().min(1).max(12000).nullable(),
    materials: z.string().min(1).max(2000),
  })
  .partial();

const challengeCodeSchema = z.string().min(3).max(12);

/**
 * A desafio link. A bare code keeps the link's current match type and note (or none on a new link);
 * the object form sets them.
 */
const challengeLinkSchema = z.union([
  challengeCodeSchema,
  z.object({
    code: challengeCodeSchema,
    match_type: z.enum(CHALLENGE_MATCH_VALUES),
    note: z.string().min(1).max(400),
  }),
]);

export type ChallengeLinkInput = z.infer<typeof challengeLinkSchema>;

/** The code of a desafio link in either form. */
export const challengeCode = (link: ChallengeLinkInput): string => (typeof link === 'string' ? link : link.code);

export const changeSchema = z.object({
  external_id: z.string().regex(/^ATV-\d{4}$/),
  /** The activity's updated_at when the change was prepared; a later admin edit makes the change skip. */
  expected_updated_at: z.string().datetime().nullish(),
  age_groups: z.array(ageGroupSchema).min(1).optional(),
  objectives: z.array(objectiveSchema).optional(),
  challenges: z.array(challengeLinkSchema).optional(),
  risks: risksSchema.optional(),
  texts: textsSchema.optional(),
  /**
   * The activity's own image: a path served by the app or an https URL; null removes it, and the activity
   * then shows a brand placeholder (decision 19). An image is presentation, not reviewed content: an
   * image-only change keeps the activity's updated_at, so changes prepared against it still apply.
   */
  image_url: z.union([z.null(), z.string().max(500).regex(/^(\/(?!\/)|https:\/\/)/)]).optional(),
  reason: z.string().max(1500).optional(),
});

/** A question only an admin can settle; it goes to the review queue (/admin/revisoes) as a note. */
export const doubtSchema = z.object({
  external_id: z.string().regex(/^ATV-\d{4}$/),
  dimension: z.enum(['objectives', 'challenges', 'risks']),
  /** What the doubt is about: a division, an objective or desafio code, or a risk field. */
  target: z.string().min(1).max(60),
  age_group: ageGroupSchema.nullish(),
  question: z.string().min(1).max(1500),
});

export const changeSetSchema = z
  .object({
    version: z.literal(1),
    id: z.string().regex(/^\d{4}-\d{2}-\d{2}-[a-z0-9-]+$/),
    description: z.string().min(1).max(600),
    changes: z.array(changeSchema).default([]),
    doubts: z.array(doubtSchema).default([]),
  })
  .refine((set) => set.changes.length + set.doubts.length > 0, { message: 'empty change set' });

export type Doubt = z.infer<typeof doubtSchema>;

export type Change = z.infer<typeof changeSchema>;
export type ChangeSet = z.infer<typeof changeSetSchema>;
export type AgeGroup = z.infer<typeof ageGroupSchema>;

/**
 * The Matriz defines objectives and desafios only for the youth divisions. From December 2026 the
 * Dirigentes tag is a judgement on the activity alone: no objectives or desafios are linked for it.
 */
export const DIVISIONS_WITHOUT_OBJECTIVES: ReadonlySet<AgeGroup> = new Set<AgeGroup>(['leaders']);

export interface Reference {
  /** objective code -> divisions it belongs to */
  goals: ReadonlyMap<string, ReadonlySet<string>>;
  /** desafio code -> its division */
  challenges: ReadonlyMap<string, string>;
}

/** Problems that make a change unsafe to apply (unknown codes, objectives or desafios outside the activity's divisions). */
export function validateChange(change: Change, currentAgeGroups: readonly AgeGroup[], ref: Reference): string[] {
  const errors: string[] = [];
  const divisions = new Set(change.age_groups ?? currentAgeGroups);
  for (const objective of change.objectives ?? []) {
    const belongs = ref.goals.get(objective.code);
    if (DIVISIONS_WITHOUT_OBJECTIVES.has(objective.age_group)) errors.push(`${objective.code}: ${objective.age_group} não tem objetivos`);
    else if (!belongs) errors.push(`objetivo desconhecido ${objective.code}`);
    else if (!belongs.has(objective.age_group)) errors.push(`${objective.code} não é objetivo de ${objective.age_group}`);
    if (!divisions.has(objective.age_group)) errors.push(`${objective.code} para ${objective.age_group}, divisão que a atividade não tem`);
  }
  const seen = new Set<string>();
  for (const objective of change.objectives ?? []) {
    const key = `${objective.age_group}:${objective.code}`;
    if (seen.has(key)) errors.push(`objetivo repetido ${key}`);
    seen.add(key);
  }
  const divisionsForChallenges = new Set([...divisions].filter((d) => !DIVISIONS_WITHOUT_OBJECTIVES.has(d)));
  const seenChallenges = new Set<string>();
  for (const code of (change.challenges ?? []).map(challengeCode)) {
    if (seenChallenges.has(code)) errors.push(`desafio repetido ${code}`);
    seenChallenges.add(code);
    const division = ref.challenges.get(code);
    if (!division) errors.push(`desafio desconhecido ${code}`);
    else if (!divisionsForChallenges.has(division as AgeGroup)) errors.push(`desafio ${code} é de ${division}, divisão que a atividade não tem`);
  }
  return errors;
}

/** Sets are applied in file-name order, which starts with the date. */
export function orderChangeSets<T extends { file: string }>(sets: readonly T[]): T[] {
  return [...sets].sort((a, b) => a.file.localeCompare(b.file));
}
