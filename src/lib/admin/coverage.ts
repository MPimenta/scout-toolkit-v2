import { and, eq, inArray, or, sql, type SQL } from 'drizzle-orm';
import * as XLSX from 'xlsx';
import { db } from '@/lib/db/server';
import {
  activities,
  activityChallenges,
  activityEducationalGoals,
  challengeTypes,
  challenges,
  educationalAreas,
  educationalGoalAgeGroups,
  educationalGoals,
  educationalPaths,
  generalObjectives,
  programEntries,
} from '../../../drizzle/schema';
import { COVERAGE_DIVISIONS, type CoverageDivision } from './divisions';

export { COVERAGE_DIVISIONS, type CoverageDivision } from './divisions';

export interface CoverageFilters {
  division?: string;
  /** Area code, for example "4E". */
  area?: string;
  format_id?: string;
  /** Matches the main or the secondary focus. */
  focus_id?: string;
}

export interface CoverageRow {
  division: CoverageDivision;
  catalogue_count: number;
  programs_count: number;
}

export interface CoverageGoal {
  code: string;
  title: string;
  rows: CoverageRow[];
}

export interface CoverageObjective {
  code: string;
  title: string;
  path_name: string | null;
  goals: CoverageGoal[];
}

export interface Tally {
  pairs: number;
  covered: number;
  uncovered: number;
  /** Share of pairs with at least one approved activity, 0 to 100, one decimal. */
  share: number;
  programs_covered: number;
}

export interface CoverageArea {
  code: string;
  name: string;
  totals: Tally;
  by_division: Partial<Record<CoverageDivision, Tally>>;
  objectives: CoverageObjective[];
}

export interface ChallengeCoverage {
  code: string;
  title: string;
  type: string;
  division: string;
  integration: boolean;
  catalogue_count: number;
  programs_count: number;
}

export interface CoverageResult {
  filters: CoverageFilters;
  totals: Tally;
  by_division: Partial<Record<CoverageDivision, Tally>>;
  areas: CoverageArea[];
  challenges: ChallengeCoverage[];
  /** True when the catalogue has no approved activity, so the page can say so. */
  empty: boolean;
}

export function tally(rows: Array<Pick<CoverageRow, 'catalogue_count' | 'programs_count'>>): Tally {
  const pairs = rows.length;
  const covered = rows.filter((row) => row.catalogue_count > 0).length;
  const programsCovered = rows.filter((row) => row.programs_count > 0).length;
  return {
    pairs,
    covered,
    uncovered: pairs - covered,
    share: pairs === 0 ? 0 : Math.round((covered / pairs) * 1000) / 10,
    programs_covered: programsCovered,
  };
}

/** The activities that count: approved, and matching the format and focus filters. */
function activityConditions(filters: CoverageFilters): SQL[] {
  const conditions: SQL[] = [eq(activities.is_approved, true)];
  if (filters.format_id) conditions.push(eq(activities.format_id, filters.format_id));
  if (filters.focus_id) {
    conditions.push(or(eq(activities.focus_id, filters.focus_id), eq(activities.secondary_focus_id, filters.focus_id))!);
  }
  return conditions;
}

const inAProgram = sql`exists (select 1 from ${programEntries} where ${programEntries.activity_id} = ${activities.id})`;

export async function loadCoverage(filters: CoverageFilters = {}): Promise<CoverageResult> {
  const division = COVERAGE_DIVISIONS.find((value) => value === filters.division);

  const pairRows = await db
    .select({
      goal_id: educationalGoals.id,
      code: educationalGoals.code,
      title: educationalGoals.title,
      position: educationalGoals.position,
      division: educationalGoalAgeGroups.age_group,
      general_code: generalObjectives.code,
      general_title: generalObjectives.title,
      general_position: generalObjectives.position,
      path_name: educationalPaths.name,
      area_code: educationalAreas.code,
      area_name: educationalAreas.name,
      area_position: educationalAreas.position,
    })
    .from(educationalGoals)
    .innerJoin(educationalGoalAgeGroups, eq(educationalGoalAgeGroups.goal_id, educationalGoals.id))
    .innerJoin(educationalAreas, eq(educationalAreas.id, educationalGoals.area_id))
    .leftJoin(generalObjectives, eq(generalObjectives.id, educationalGoals.general_objective_id))
    .leftJoin(educationalPaths, eq(educationalPaths.id, generalObjectives.path_id))
    .where(
      and(
        inArray(educationalGoalAgeGroups.age_group, [...COVERAGE_DIVISIONS]),
        division ? eq(educationalGoalAgeGroups.age_group, division) : undefined,
        filters.area ? eq(educationalAreas.code, filters.area) : undefined
      )
    );

  const conditions = activityConditions(filters);
  const countsFor = async (extra?: SQL) => {
    const rows = await db
      .select({
        goal_id: activityEducationalGoals.goal_id,
        division: activityEducationalGoals.age_group,
        value: sql<number>`count(distinct ${activityEducationalGoals.activity_id})::int`,
      })
      .from(activityEducationalGoals)
      .innerJoin(activities, eq(activities.id, activityEducationalGoals.activity_id))
      .where(and(...conditions, extra))
      .groupBy(activityEducationalGoals.goal_id, activityEducationalGoals.age_group);
    return new Map(rows.map((row) => [`${row.goal_id}|${row.division}`, row.value]));
  };
  const [catalogueCounts, programCounts] = await Promise.all([countsFor(), countsFor(inAProgram)]);

  // Group: area -> general objective -> goal -> rows (one per division the goal belongs to).
  const areas = new Map<string, CoverageArea>();
  const objectives = new Map<string, CoverageObjective>();
  const goals = new Map<string, CoverageGoal>();
  const rowsByArea = new Map<string, CoverageRow[]>();
  const rowsByDivision = new Map<CoverageDivision, CoverageRow[]>();
  const allRows: CoverageRow[] = [];

  const ordered = [...pairRows].sort(
    (a, b) =>
      a.area_position - b.area_position ||
      a.area_code.localeCompare(b.area_code) ||
      (a.general_position ?? 0) - (b.general_position ?? 0) ||
      a.position - b.position ||
      a.code.localeCompare(b.code, 'pt', { numeric: true })
  );

  for (const pair of ordered) {
    const pairDivision = pair.division as CoverageDivision;
    let area = areas.get(pair.area_code);
    if (!area) {
      area = { code: pair.area_code, name: pair.area_name, totals: tally([]), by_division: {}, objectives: [] };
      areas.set(pair.area_code, area);
    }
    const objectiveKey = `${pair.area_code}|${pair.general_code ?? ''}`;
    let objective = objectives.get(objectiveKey);
    if (!objective) {
      objective = { code: pair.general_code ?? '', title: pair.general_title ?? '', path_name: pair.path_name ?? null, goals: [] };
      objectives.set(objectiveKey, objective);
      area.objectives.push(objective);
    }
    let goal = goals.get(pair.goal_id);
    if (!goal) {
      goal = { code: pair.code, title: pair.title, rows: [] };
      goals.set(pair.goal_id, goal);
      objective.goals.push(goal);
    }
    const key = `${pair.goal_id}|${pairDivision}`;
    const row: CoverageRow = {
      division: pairDivision,
      catalogue_count: catalogueCounts.get(key) ?? 0,
      programs_count: programCounts.get(key) ?? 0,
    };
    goal.rows.push(row);
    allRows.push(row);
    rowsByArea.set(pair.area_code, [...(rowsByArea.get(pair.area_code) ?? []), row]);
    rowsByDivision.set(pairDivision, [...(rowsByDivision.get(pairDivision) ?? []), row]);
  }

  const byDivision: CoverageResult['by_division'] = {};
  for (const value of COVERAGE_DIVISIONS) {
    const rows = rowsByDivision.get(value);
    if (rows) byDivision[value] = tally(rows);
  }
  for (const area of areas.values()) {
    const rows = rowsByArea.get(area.code) ?? [];
    area.totals = tally(rows);
    for (const value of COVERAGE_DIVISIONS) {
      const own = rows.filter((row) => row.division === value);
      if (own.length > 0) area.by_division[value] = tally(own);
    }
    for (const objective of area.objectives) {
      for (const goal of objective.goals) goal.rows.sort((a, b) => COVERAGE_DIVISIONS.indexOf(a.division) - COVERAGE_DIVISIONS.indexOf(b.division));
    }
  }

  const [approved] = await db
    .select({ value: sql<number>`count(*)::int` })
    .from(activities)
    .where(eq(activities.is_approved, true));

  return {
    filters,
    totals: tally(allRows),
    by_division: byDivision,
    areas: [...areas.values()],
    challenges: await loadChallengeCoverage(filters, division),
    empty: (approved?.value ?? 0) === 0,
  };
}

async function loadChallengeCoverage(filters: CoverageFilters, division?: CoverageDivision): Promise<ChallengeCoverage[]> {
  const conditions = activityConditions(filters);
  const countsFor = async (extra?: SQL) => {
    const rows = await db
      .select({
        challenge_id: activityChallenges.challenge_id,
        value: sql<number>`count(distinct ${activityChallenges.activity_id})::int`,
      })
      .from(activityChallenges)
      .innerJoin(activities, eq(activities.id, activityChallenges.activity_id))
      .where(and(...conditions, extra))
      .groupBy(activityChallenges.challenge_id);
    return new Map(rows.map((row) => [row.challenge_id, row.value]));
  };
  const [catalogueCounts, programCounts] = await Promise.all([countsFor(), countsFor(inAProgram)]);

  const rows = await db
    .select({
      id: challenges.id,
      code: challenges.code,
      title: challenges.title,
      short_title: challenges.short_title,
      type: challengeTypes.name,
      division: challenges.age_group,
      integration: challenges.integration_age_groups,
      position: challenges.position,
    })
    .from(challenges)
    .innerJoin(challengeTypes, eq(challengeTypes.id, challenges.type_id))
    .where(division ? eq(challenges.age_group, division) : undefined);

  return rows
    .map((row) => ({
      code: row.code,
      title: row.short_title ?? row.title,
      type: row.type,
      division: row.division,
      integration: (row.integration ?? []).includes(row.division),
      catalogue_count: catalogueCounts.get(row.id) ?? 0,
      programs_count: programCounts.get(row.id) ?? 0,
      position: row.position,
    }))
    // Gaps first, and among them the ones that are mandatory for integration.
    .sort(
      (a, b) =>
        Number(a.catalogue_count > 0) - Number(b.catalogue_count > 0) ||
        Number(b.integration) - Number(a.integration) ||
        a.code.localeCompare(b.code, 'pt', { numeric: true })
    )
    .map(({ position: _position, ...rest }) => rest);
}

/** One row per objective-division pair of the current view, for the Excel export. */
export function coverageExportRows(result: CoverageResult): Array<Record<string, string | number>> {
  const rows: Array<Record<string, string | number>> = [];
  for (const area of result.areas) {
    for (const objective of area.objectives) {
      for (const goal of objective.goals) {
        for (const row of goal.rows) {
          rows.push({
            Código: goal.code,
            Texto: goal.title,
            Área: `${area.code} ${area.name}`.trim(),
            Divisão: row.division,
            'Atividades no catálogo': row.catalogue_count,
            'Atividades em programas': row.programs_count,
          });
        }
      }
    }
  }
  return rows;
}

export function buildCoverageWorkbook(result: CoverageResult): Buffer {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.json_to_sheet(coverageExportRows(result), { header: ['Código', 'Texto', 'Área', 'Divisão', 'Atividades no catálogo', 'Atividades em programas'] }),
    'Objetivos'
  );
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.json_to_sheet(
      result.challenges.map((challenge) => ({
        Código: challenge.code,
        Desafio: challenge.title,
        Tipo: challenge.type,
        Divisão: challenge.division,
        Integração: challenge.integration ? 'Sim' : '',
        'Atividades no catálogo': challenge.catalogue_count,
        'Atividades em programas': challenge.programs_count,
      }))
    ),
    'Desafios'
  );
  return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
}
