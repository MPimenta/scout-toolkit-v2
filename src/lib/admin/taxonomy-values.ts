import { and, eq, isNotNull, or, sql } from 'drizzle-orm';
import { db } from '@/lib/db/server';
import { activities, activityFocuses, activityFormats } from '../../../drizzle/schema';

import type { ValueKind, ValueUsage } from './taxonomy-types';

export type { ValueKind, ValueUsage };

/** Every format or focus with its source (sheet or own) and how many activities use it. */
export async function loadValuesWithUsage(kind: ValueKind): Promise<ValueUsage[]> {
  const counts = new Map<string, number>();
  const add = (rows: Array<{ id: string | null; value: number }>) => {
    for (const row of rows) if (row.id) counts.set(row.id, (counts.get(row.id) ?? 0) + row.value);
  };

  if (kind === 'activity-formats') {
    add(
      await db
        .select({ id: activities.format_id, value: sql<number>`count(*)::int` })
        .from(activities)
        .groupBy(activities.format_id)
    );
    const rows = await db.select().from(activityFormats).orderBy(activityFormats.position, activityFormats.name);
    return rows.map((row) => ({ ...row, usage: counts.get(row.id) ?? 0 }));
  }

  // An activity never has the same focus as main and secondary, so the two counts add up to the activities.
  add(await db.select({ id: activities.focus_id, value: sql<number>`count(*)::int` }).from(activities).groupBy(activities.focus_id));
  add(await db.select({ id: activities.secondary_focus_id, value: sql<number>`count(*)::int` }).from(activities).groupBy(activities.secondary_focus_id));
  const rows = await db.select().from(activityFocuses).orderBy(activityFocuses.position, activityFocuses.name);
  return rows.map((row) => ({ ...row, usage: counts.get(row.id) ?? 0 }));
}

export type MoveOutcome = { ok: true; moved: number } | { ok: false; reason: 'target_missing' | 'same_value' | 'source_missing' };

/**
 * Moves every activity from one own value to another and deletes the value, in one transaction.
 * For focuses, an activity that would end up with the same focus as main and secondary loses the secondary.
 */
export async function moveAndDeleteValue(kind: ValueKind, fromId: string, toId: string): Promise<MoveOutcome> {
  if (fromId === toId) return { ok: false, reason: 'same_value' };
  const table = kind === 'activity-formats' ? activityFormats : activityFocuses;
  return db.transaction(async (tx) => {
    const [source] = await tx.select({ id: table.id }).from(table).where(eq(table.id, fromId)).limit(1);
    if (!source) return { ok: false as const, reason: 'source_missing' as const };
    const [target] = await tx.select({ id: table.id }).from(table).where(eq(table.id, toId)).limit(1);
    if (!target) return { ok: false as const, reason: 'target_missing' as const };

    let moved = 0;
    if (kind === 'activity-formats') {
      const rows = await tx.update(activities).set({ format_id: toId, updated_at: new Date() }).where(eq(activities.format_id, fromId)).returning({ id: activities.id });
      moved = rows.length;
    } else {
      // Count the activities first: an activity with the value as main and secondary cannot exist, so ids are distinct.
      const affected = await tx
        .select({ id: activities.id })
        .from(activities)
        .where(or(eq(activities.focus_id, fromId), eq(activities.secondary_focus_id, fromId)));
      moved = affected.length;
      // Main focus: the target replaces it; a secondary that equals the new main is dropped.
      await tx
        .update(activities)
        .set({
          focus_id: toId,
          secondary_focus_id: sql`case when ${activities.secondary_focus_id} = ${toId}::uuid then null else ${activities.secondary_focus_id} end`,
          updated_at: new Date(),
        })
        .where(eq(activities.focus_id, fromId));
      // Secondary focus: the target replaces it unless it is already the main focus.
      await tx
        .update(activities)
        .set({
          secondary_focus_id: sql`case when ${activities.focus_id} = ${toId}::uuid then null else ${toId}::uuid end`,
          updated_at: new Date(),
        })
        .where(and(eq(activities.secondary_focus_id, fromId), isNotNull(activities.secondary_focus_id)));
    }
    await tx.delete(table).where(eq(table.id, fromId));
    return { ok: true as const, moved };
  });
}
