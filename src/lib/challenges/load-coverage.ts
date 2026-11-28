import { inArray, eq } from 'drizzle-orm';
import { db } from '@/lib/db/server';
import { challengeGoals, educationalGoals } from '../../../drizzle/schema';
import { challengeCoverage, goalDivision, linkedGoalsByDivision, type CoverageBand } from './coverage';

export interface ChallengeCoverageView {
  required: number;
  covered: number;
  band: CoverageBand;
  missing: { code: string; title: string }[];
}

/** Coverage of each linked challenge by the objectives the activity has (one query, whatever the count). */
export async function loadChallengeCoverage(
  linked: ReadonlyArray<{ id: string; age_group: string }>,
  activityGoals: ReadonlyArray<{ code: string; age_group: string }>
): Promise<Map<string, ChallengeCoverageView>> {
  const result = new Map<string, ChallengeCoverageView>();
  if (linked.length === 0) return result;

  const rows = await db
    .select({ challenge_id: challengeGoals.challenge_id, code: educationalGoals.code, title: educationalGoals.title })
    .from(challengeGoals)
    .innerJoin(educationalGoals, eq(educationalGoals.id, challengeGoals.goal_id))
    .where(inArray(challengeGoals.challenge_id, linked.map((challenge) => challenge.id)));

  const requiredByChallenge = new Map<string, { code: string; title: string }[]>();
  for (const row of rows) {
    requiredByChallenge.set(row.challenge_id, [...(requiredByChallenge.get(row.challenge_id) ?? []), { code: row.code, title: row.title }]);
  }

  const linkedByDivision = linkedGoalsByDivision(activityGoals);
  for (const challenge of linked) {
    const required = requiredByChallenge.get(challenge.id) ?? [];
    const coverage = challengeCoverage(
      required.map((goal) => goal.code),
      linkedByDivision.get(goalDivision(challenge.age_group)) ?? new Set<string>()
    );
    const titles = new Map(required.map((goal) => [goal.code, goal.title]));
    result.set(challenge.id, {
      required: coverage.required,
      covered: coverage.covered,
      band: coverage.band,
      missing: coverage.missing.map((code) => ({ code, title: titles.get(code) ?? '' })),
    });
  }
  return result;
}
