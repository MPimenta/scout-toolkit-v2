import { and, eq, inArray, isNull, or, sql, type SQL } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/lib/db/server';
import {
  activities,
  activityAgeGroups,
  activityChallenges,
  activityEducationalGoals,
  activityGroupSizes,
  activityLocations,
  activitySdgs,
  editSuggestions,
  programEntries,
  reviews,
} from '../../../drizzle/schema';
import { AGE_GROUP_VALUES } from '../../../drizzle/schema/category-values';

import { BULK_MAX_IDS, MISSING_ITEMS, type Dependency, type MissingItem } from './activity-types';

export { BULK_MAX_IDS, MISSING_ITEMS };
export type { Dependency, MissingItem };

export const bulkActionSchema = z.object({
  action: z.enum(['approve', 'unapprove', 'delete']),
  ids: z.array(z.string().uuid()).min(1).max(BULK_MAX_IDS),
});

/** SQL conditions that say an activity lacks one of the things a complete activity has. */
export function missingCondition(item: MissingItem): SQL {
  switch (item) {
    case 'image':
      return or(isNull(activities.image_url), eq(activities.image_url, ''))!;
    case 'format':
      return isNull(activities.format_id);
    case 'focus':
      return isNull(activities.focus_id);
    case 'risk':
      return or(isNull(activities.physical_risk_level), isNull(activities.psychological_risk_level))!;
    case 'objectives':
      // Dirigentes use the Clã objectives and have none of their own: only an activity for another division is missing them.
      return sql`(exists (select 1 from ${activityAgeGroups} where ${activityAgeGroups.activity_id} = ${activities.id} and ${activityAgeGroups.age_group} <> 'leaders')
        and not exists (select 1 from ${activityEducationalGoals} where ${activityEducationalGoals.activity_id} = ${activities.id}))`;
  }
}

/** One boolean per item, so a row can say what it lacks without a query per activity. */
export function missingSelection() {
  return {
    missing_image: sql<boolean>`${missingCondition('image')}`,
    missing_objectives: sql<boolean>`${missingCondition('objectives')}`,
    missing_format: sql<boolean>`${missingCondition('format')}`,
    missing_focus: sql<boolean>`${missingCondition('focus')}`,
    missing_risk: sql<boolean>`${missingCondition('risk')}`,
  };
}

export function missingList(row: {
  missing_image: boolean;
  missing_objectives: boolean;
  missing_format: boolean;
  missing_focus: boolean;
  missing_risk: boolean;
}): MissingItem[] {
  return MISSING_ITEMS.filter((item) => row[`missing_${item}` as const]);
}

export interface ActivityFilters {
  q?: string;
  status?: 'all' | 'pending' | 'published';
  format_id?: string;
  focus_id?: string;
  division?: string;
  source_id?: string;
  missing?: MissingItem;
}

export const activityFilterSchema = z.object({
  format_id: z.string().uuid().optional(),
  focus_id: z.string().uuid().optional(),
  division: z.enum(AGE_GROUP_VALUES).optional(),
  source_id: z.string().uuid().optional(),
  missing: z.enum(MISSING_ITEMS).optional(),
});

/** The filters of the admin list that are not search or status. */
export function filterConditions(filters: ActivityFilters): SQL[] {
  const conditions: SQL[] = [];
  if (filters.format_id) conditions.push(eq(activities.format_id, filters.format_id));
  if (filters.focus_id) conditions.push(or(eq(activities.focus_id, filters.focus_id), eq(activities.secondary_focus_id, filters.focus_id))!);
  if (filters.source_id) conditions.push(eq(activities.source_id, filters.source_id));
  if (filters.division) {
    conditions.push(
      sql`exists (select 1 from ${activityAgeGroups} where ${activityAgeGroups.activity_id} = ${activities.id} and ${activityAgeGroups.age_group} = ${filters.division})`
    );
  }
  if (filters.missing) conditions.push(missingCondition(filters.missing));
  return conditions;
}

/** What depends on each activity: programs (distinct), ratings and edit suggestions. */
type Executor = Pick<typeof db, 'select'>;

export async function loadDependencies(ids: string[], executor: Executor = db): Promise<Dependency[]> {
  if (ids.length === 0) return [];
  const [names, programRows, reviewRows, suggestionRows] = await Promise.all([
    executor.select({ id: activities.id, name: activities.name }).from(activities).where(inArray(activities.id, ids)),
    executor
      .select({ id: programEntries.activity_id, value: sql<number>`count(distinct ${programEntries.program_id})::int` })
      .from(programEntries)
      .where(inArray(programEntries.activity_id, ids))
      .groupBy(programEntries.activity_id),
    executor
      .select({ id: reviews.activity_id, value: sql<number>`count(*)::int` })
      .from(reviews)
      .where(inArray(reviews.activity_id, ids))
      .groupBy(reviews.activity_id),
    executor
      .select({ id: editSuggestions.activity_id, value: sql<number>`count(*)::int` })
      .from(editSuggestions)
      .where(inArray(editSuggestions.activity_id, ids))
      .groupBy(editSuggestions.activity_id),
  ]);
  const of = (rows: Array<{ id: string | null; value: number }>) => new Map(rows.map((row) => [row.id, row.value]));
  const programs = of(programRows);
  const ratings = of(reviewRows);
  const suggestions = of(suggestionRows);
  return names.map((row) => ({
    id: row.id,
    name: row.name,
    programs: programs.get(row.id) ?? 0,
    reviews: ratings.get(row.id) ?? 0,
    suggestions: suggestions.get(row.id) ?? 0,
  }));
}

export type BulkOutcome =
  | { ok: true; affected: number }
  | { ok: false; blockers: Dependency[] };

/**
 * Approve, unapprove or delete many activities in one transaction. A delete is refused as a whole
 * when any of the activities is used by a program, and the ones that block are returned.
 */
export async function applyBulkAction(action: 'approve' | 'unapprove' | 'delete', ids: string[]): Promise<BulkOutcome> {
  const unique = [...new Set(ids)];
  return db.transaction(async (tx) => {
    if (action === 'delete') {
      const used = await tx
        .select({ id: programEntries.activity_id })
        .from(programEntries)
        .where(inArray(programEntries.activity_id, unique))
        .groupBy(programEntries.activity_id);
      if (used.length > 0) {
        const blockers = (await loadDependencies(used.map((row) => row.id!), tx)).filter((row) => row.programs > 0);
        return { ok: false as const, blockers };
      }
      const removed = await tx.delete(activities).where(inArray(activities.id, unique)).returning({ id: activities.id });
      return { ok: true as const, affected: removed.length };
    }
    const changed = await tx
      .update(activities)
      .set({ is_approved: action === 'approve', updated_at: new Date() })
      .where(and(inArray(activities.id, unique), eq(activities.is_approved, action !== 'approve')))
      .returning({ id: activities.id });
    return { ok: true as const, affected: changed.length };
  });
}

/**
 * An unapproved copy of an activity: same text, categories, objectives, SDGs and desafios; no image
 * code from the reference sheet (external id and hash), and no reference from any program.
 */
export async function duplicateActivity(id: string, createdBy: string | null): Promise<{ id: string; name: string } | null> {
  return db.transaction(async (tx) => {
    const [source] = await tx.select().from(activities).where(eq(activities.id, id)).limit(1);
    if (!source) return null;
    const { id: _id, created_at: _created, updated_at: _updated, external_id: _external, external_hash: _hash, created_by: _by, is_approved: _approved, name, ...copy } = source;
    const [created] = await tx
      .insert(activities)
      .values({ ...copy, name: `${name} (cópia)`.slice(0, 300), created_by: createdBy, is_approved: false })
      .returning({ id: activities.id, name: activities.name });

    const copyRows = async <T extends Record<string, unknown>>(rows: T[], insert: (rows: T[]) => Promise<unknown>) => {
      if (rows.length > 0) await insert(rows);
    };
    await copyRows(
      (await tx.select().from(activityAgeGroups).where(eq(activityAgeGroups.activity_id, id))).map((row) => ({ ...row, activity_id: created!.id })),
      (rows) => tx.insert(activityAgeGroups).values(rows)
    );
    await copyRows(
      (await tx.select().from(activityGroupSizes).where(eq(activityGroupSizes.activity_id, id))).map((row) => ({ ...row, activity_id: created!.id })),
      (rows) => tx.insert(activityGroupSizes).values(rows)
    );
    await copyRows(
      (await tx.select().from(activityLocations).where(eq(activityLocations.activity_id, id))).map((row) => ({ ...row, activity_id: created!.id })),
      (rows) => tx.insert(activityLocations).values(rows)
    );
    await copyRows(
      (await tx.select().from(activityEducationalGoals).where(eq(activityEducationalGoals.activity_id, id))).map((row) => ({ ...row, activity_id: created!.id })),
      (rows) => tx.insert(activityEducationalGoals).values(rows)
    );
    await copyRows(
      (await tx.select().from(activitySdgs).where(eq(activitySdgs.activity_id, id))).map((row) => ({ ...row, activity_id: created!.id })),
      (rows) => tx.insert(activitySdgs).values(rows)
    );
    await copyRows(
      (await tx.select().from(activityChallenges).where(eq(activityChallenges.activity_id, id))).map((row) => ({ ...row, activity_id: created!.id })),
      (rows) => tx.insert(activityChallenges).values(rows)
    );
    return created!;
  });
}
