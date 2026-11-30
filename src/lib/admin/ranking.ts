import { and, asc, desc, eq, gte, or, sql, type SQL } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/lib/db/server';
import { activities, activityAgeGroups, programEntries, programs } from '../../../drizzle/schema';
import { AGE_GROUP_VALUES } from '../../../drizzle/schema/category-values';

export const RANKING_PERIODS = ['all', '30d', '90d', '365d'] as const;
export type RankingPeriod = (typeof RANKING_PERIODS)[number];
export const RANKING_LIST_SIZE = 20;

export const rankingQuerySchema = z.object({
  period: z.enum(RANKING_PERIODS).default('all'),
  division: z.enum(AGE_GROUP_VALUES).optional(),
  format_id: z.string().uuid().optional(),
  focus_id: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(RANKING_LIST_SIZE),
});
export type RankingFilters = z.infer<typeof rankingQuerySchema>;

export interface RankedActivity {
  id: string;
  name: string;
  external_id: string | null;
  /** Distinct programs that contain the activity. */
  programs: number;
  /** Distinct leaders who put it in a program. */
  leaders: number;
}

export interface RankingResult {
  filters: RankingFilters;
  most_used: RankedActivity[];
  least_used: RankedActivity[];
}

/** The date a period starts at, or null for all time. */
export function periodStart(period: RankingPeriod, now = new Date()): Date | null {
  const days = { all: 0, '30d': 30, '90d': 90, '365d': 365 }[period];
  return days === 0 ? null : new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
}

/**
 * Approved activities ranked by how many programs contain them and by how many different leaders
 * put them there. An activity in three entries of the same program counts once. Private programs
 * are counted but never identified: the result holds activity names and counts only.
 */
export async function loadRanking(filters: RankingFilters, now = new Date()): Promise<RankingResult> {
  const since = periodStart(filters.period, now);

  const usage = db
    .select({
      activity_id: programEntries.activity_id,
      program_id: programEntries.program_id,
      user_id: programs.user_id,
    })
    .from(programEntries)
    .innerJoin(programs, eq(programs.id, programEntries.program_id))
    .where(since ? gte(programs.created_at, since) : undefined)
    .as('usage');

  const conditions: SQL[] = [eq(activities.is_approved, true)];
  if (filters.format_id) conditions.push(eq(activities.format_id, filters.format_id));
  if (filters.focus_id) conditions.push(or(eq(activities.focus_id, filters.focus_id), eq(activities.secondary_focus_id, filters.focus_id))!);
  if (filters.division) {
    conditions.push(
      sql`exists (select 1 from ${activityAgeGroups} where ${activityAgeGroups.activity_id} = ${activities.id} and ${activityAgeGroups.age_group} = ${filters.division})`
    );
  }

  const programCount = sql<number>`count(distinct ${usage.program_id})::int`;
  const leaderCount = sql<number>`count(distinct ${usage.user_id})::int`;
  const base = () =>
    db
      .select({
        id: activities.id,
        name: activities.name,
        external_id: activities.external_id,
        programs: programCount,
        leaders: leaderCount,
      })
      .from(activities)
      .leftJoin(usage, eq(usage.activity_id, activities.id))
      .where(and(...conditions))
      .groupBy(activities.id, activities.name, activities.external_id);

  const [mostUsed, leastUsed] = await Promise.all([
    base()
      .having(sql`count(distinct ${usage.program_id}) > 0`)
      .orderBy(desc(programCount), desc(leaderCount), asc(activities.name))
      .limit(filters.limit),
    base().orderBy(asc(programCount), asc(leaderCount), asc(activities.name)).limit(filters.limit),
  ]);

  return { filters, most_used: mostUsed, least_used: leastUsed };
}
