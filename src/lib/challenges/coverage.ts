/**
 * How much of a challenge (desafio) an activity covers, from the objectives the challenge requires and the
 * ones the activity has linked. Computed on read, never stored, so it follows the activity's objectives.
 *
 * complete: nothing missing (the activity fulfils the challenge).
 * partial:  at least half covered, something missing (the activity contributes to it).
 * low:      fewer than half covered (does not count).
 */
export type CoverageBand = 'complete' | 'partial' | 'low';

export interface ChallengeCoverage {
  required: number;
  covered: number;
  missing: string[];
  band: CoverageBand;
}

/** Dirigentes use the objectives of the Clã. */
export function goalDivision(group: string): string {
  return group === 'leaders' ? 'rovers' : group;
}

/** The objective codes linked to an activity, per division (Dirigentes counted with the Clã). */
export function linkedGoalsByDivision(links: ReadonlyArray<{ code: string; age_group: string }>): Map<string, Set<string>> {
  const byDivision = new Map<string, Set<string>>();
  for (const link of links) {
    const division = goalDivision(link.age_group);
    const set = byDivision.get(division) ?? new Set<string>();
    set.add(link.code);
    byDivision.set(division, set);
  }
  return byDivision;
}

export function challengeCoverage(required: readonly string[], linked: ReadonlySet<string>): ChallengeCoverage {
  const codes = [...new Set(required)];
  const missing = codes.filter((code) => !linked.has(code));
  const covered = codes.length - missing.length;
  if (codes.length === 0) return { required: 0, covered: 0, missing: [], band: 'low' };
  const band: CoverageBand = missing.length === 0 ? 'complete' : covered * 2 >= codes.length ? 'partial' : 'low';
  return { required: codes.length, covered, missing, band };
}
