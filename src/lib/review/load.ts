import { and, desc, eq, inArray, isNotNull, notInArray, sql } from 'drizzle-orm';
import { db } from '@/lib/db/server';
import {
  activities,
  activityAgeGroups,
  activityChallenges,
  activityEducationalGoals,
  activityGroupSizes,
  activityLocations,
  activityReviewFindings,
  activityReviewProposals,
  challengeGoals,
  challenges,
  educationalGoalAgeGroups,
  educationalGoals,
} from '../../../drizzle/schema';
import { normaliseText } from './rules';
import type { DecidedFinding } from './lessons';
import type {
  AgeGroup,
  ContextChallenge,
  ContextGoal,
  ReferenceData,
  RiskLevel,
  ReviewContext,
} from './types';

/** Objectives and challenges of the Matriz, with the divisions and objectives they belong to. */
export async function loadReferenceData(): Promise<ReferenceData> {
  const [goalRows, goalAgeRows, challengeRows, challengeGoalRows] = await Promise.all([
    db.select({ id: educationalGoals.id, code: educationalGoals.code, title: educationalGoals.title, description: educationalGoals.description }).from(educationalGoals),
    db.select().from(educationalGoalAgeGroups),
    db.select({ id: challenges.id, code: challenges.code, title: challenges.title, age_group: challenges.age_group }).from(challenges),
    db.select().from(challengeGoals),
  ]);

  const codeById = new Map(goalRows.map((goal) => [goal.id, goal.code]));
  const agesByGoal = new Map<string, AgeGroup[]>();
  for (const row of goalAgeRows) {
    agesByGoal.set(row.goal_id, [...(agesByGoal.get(row.goal_id) ?? []), row.age_group]);
  }
  const goalCodesByChallenge = new Map<string, string[]>();
  for (const row of challengeGoalRows) {
    const code = codeById.get(row.goal_id);
    if (code) goalCodesByChallenge.set(row.challenge_id, [...(goalCodesByChallenge.get(row.challenge_id) ?? []), code]);
  }

  return {
    goals: goalRows.map((goal) => ({
      code: goal.code,
      title: goal.title,
      description: goal.description,
      age_groups: agesByGoal.get(goal.id) ?? [],
    })),
    challenges: challengeRows.map((challenge) => ({
      code: challenge.code,
      title: challenge.title,
      age_group: challenge.age_group,
      goal_codes: goalCodesByChallenge.get(challenge.id) ?? [],
    })),
  };
}

/** How many activities carry each (normalised) mitigation text, to spot copied generic text. */
export async function loadMitigationCounts(): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  const rows = await db
    .select({ physical: activities.physical_mitigation, psychological: activities.psychological_mitigation })
    .from(activities);
  for (const row of rows) {
    for (const text of [row.physical, row.psychological]) {
      const key = normaliseText(text);
      if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  return counts;
}

/** Loads full review contexts for the given activities. Author and other user data are never selected. */
export async function loadReviewContexts(ids: string[]): Promise<ReviewContext[]> {
  if (ids.length === 0) return [];
  const [activityRows, ageRows, locationRows, sizeRows, goalRows, challengeRows] = await Promise.all([
    db
      .select({
        id: activities.id,
        name: activities.name,
        description: activities.description,
        materials: activities.materials,
        instructions: activities.instructions,
        duration: activities.approximate_duration_minutes,
        effort: activities.effort_level,
        physical_risk_level: activities.physical_risk_level,
        physical_risk: activities.physical_risk,
        physical_mitigation: activities.physical_mitigation,
        psychological_risk_level: activities.psychological_risk_level,
        psychological_risk: activities.psychological_risk,
        psychological_mitigation: activities.psychological_mitigation,
        updated_at: activities.updated_at,
      })
      .from(activities)
      .where(inArray(activities.id, ids)),
    db.select().from(activityAgeGroups).where(inArray(activityAgeGroups.activity_id, ids)),
    db.select().from(activityLocations).where(inArray(activityLocations.activity_id, ids)),
    db.select().from(activityGroupSizes).where(inArray(activityGroupSizes.activity_id, ids)),
    db
      .select({
        activity_id: activityEducationalGoals.activity_id,
        age_group: activityEducationalGoals.age_group,
        behaviour: activityEducationalGoals.observable_behaviour,
        code: educationalGoals.code,
        title: educationalGoals.title,
      })
      .from(activityEducationalGoals)
      .innerJoin(educationalGoals, eq(educationalGoals.id, activityEducationalGoals.goal_id))
      .where(inArray(activityEducationalGoals.activity_id, ids)),
    db
      .select({
        activity_id: activityChallenges.activity_id,
        code: challenges.code,
        title: challenges.title,
        age_group: challenges.age_group,
      })
      .from(activityChallenges)
      .innerJoin(challenges, eq(challenges.id, activityChallenges.challenge_id))
      .where(inArray(activityChallenges.activity_id, ids)),
  ]);

  const group = <T extends { activity_id: string }>(rows: T[]) => {
    const map = new Map<string, T[]>();
    for (const row of rows) map.set(row.activity_id, [...(map.get(row.activity_id) ?? []), row]);
    return map;
  };
  const ages = group(ageRows);
  const locations = group(locationRows);
  const sizes = group(sizeRows);
  const goals = group(goalRows);
  const challengeLinks = group(challengeRows);

  return activityRows.map((row) => ({
    id: row.id,
    name: row.name,
    description: row.description,
    materials: row.materials,
    instructions: row.instructions,
    duration_minutes: row.duration,
    effort_level: row.effort,
    age_groups: (ages.get(row.id) ?? []).map((item) => item.age_group),
    locations: (locations.get(row.id) ?? []).map((item) => item.location),
    group_sizes: (sizes.get(row.id) ?? []).map((item) => item.group_size),
    physical_risk_level: row.physical_risk_level as RiskLevel | null,
    physical_risk: row.physical_risk,
    physical_mitigation: row.physical_mitigation,
    psychological_risk_level: row.psychological_risk_level as RiskLevel | null,
    psychological_risk: row.psychological_risk,
    psychological_mitigation: row.psychological_mitigation,
    goals: (goals.get(row.id) ?? []).map(
      (goal): ContextGoal => ({ code: goal.code, title: goal.title, age_group: goal.age_group, behaviour: goal.behaviour })
    ),
    challenges: (challengeLinks.get(row.id) ?? []).map(
      (challenge): ContextChallenge => ({ code: challenge.code, title: challenge.title, age_group: challenge.age_group })
    ),
    updated_at: row.updated_at,
  }));
}

/** The next approved activities that have never been reviewed, in a stable order. */
export async function selectNextActivityIds(limit: number): Promise<string[]> {
  const reviewed = db.select({ id: activityReviewProposals.activity_id }).from(activityReviewProposals);
  const rows = await db
    .select({ id: activities.id })
    .from(activities)
    .where(and(eq(activities.is_approved, true), notInArray(activities.id, reviewed)))
    .orderBy(sql`${activities.external_id} asc nulls last`, activities.created_at, activities.id)
    .limit(limit);
  return rows.map((row) => row.id);
}

export async function countUnreviewedActivities(): Promise<number> {
  const reviewed = db.select({ id: activityReviewProposals.activity_id }).from(activityReviewProposals);
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(activities)
    .where(and(eq(activities.is_approved, true), notInArray(activities.id, reviewed)));
  return row?.count ?? 0;
}

/** Recent human decisions, newest first, for the feedback loop in the prompt. */
export async function loadRecentDecisions(limit = 120): Promise<DecidedFinding[]> {
  const rows = await db
    .select({
      dimension: activityReviewFindings.dimension,
      kind: activityReviewFindings.kind,
      target: activityReviewFindings.target,
      rationale: activityReviewFindings.rationale,
      suggested_value: activityReviewFindings.suggested_value,
      status: activityReviewFindings.status,
      decision_reason: activityReviewFindings.decision_reason,
    })
    .from(activityReviewFindings)
    .where(and(inArray(activityReviewFindings.status, ['accepted', 'rejected']), isNotNull(activityReviewFindings.decided_at)))
    .orderBy(desc(activityReviewFindings.decided_at))
    .limit(limit);
  return rows.flatMap((row) =>
    row.status === 'accepted' || row.status === 'rejected' ? [{ ...row, status: row.status }] : []
  );
}
