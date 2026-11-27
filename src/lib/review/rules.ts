import type {
  AgeGroup,
  DraftFinding,
  ReferenceChallenge,
  ReferenceData,
  ReviewContext,
} from './types';

/** The division whose objectives and challenges apply: Dirigentes use the Clã's. */
export function effectiveAgeGroup(group: AgeGroup): AgeGroup {
  return group === 'leaders' ? 'rovers' : group;
}

export function normaliseText(value: string | null | undefined): string {
  return (value ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/** Objectives linked to an activity for a division that the matrix does not define for that division. */
export function checkObjectiveAgeFit(context: ReviewContext, reference: ReferenceData): DraftFinding[] {
  const byCode = new Map(reference.goals.map((goal) => [goal.code, goal]));
  const findings: DraftFinding[] = [];
  for (const link of context.goals) {
    const goal = byCode.get(link.code);
    if (!goal) continue;
    if (goal.age_groups.includes(effectiveAgeGroup(link.age_group))) continue;
    findings.push({
      dimension: 'objectives',
      kind: 'remove',
      source: 'rule',
      target: link.code,
      age_group: link.age_group,
      current_value: `${link.code} ${link.title}`,
      suggested_value: null,
      rationale: `O objetivo ${link.code} não existe na Matriz para esta divisão (só está definido para: ${goal.age_groups.join(', ')}).`,
      confidence: 'high',
      severity: 'medium',
    });
  }
  return findings;
}

/**
 * The challenges the matrix links to this activity's objectives. Per division: strict coverage means every
 * objective the challenge needs is linked; a stored challenge is questioned when it covers less than half.
 */
export function challengeCoverage(
  challenge: ReferenceChallenge,
  goalCodesByDivision: Map<AgeGroup, Set<string>>
): number {
  if (challenge.goal_codes.length === 0) return 0;
  const linked = goalCodesByDivision.get(challenge.age_group) ?? new Set<string>();
  const covered = challenge.goal_codes.filter((code) => linked.has(code)).length;
  return covered / challenge.goal_codes.length;
}

export function checkChallengeConsistency(context: ReviewContext, reference: ReferenceData): DraftFinding[] {
  const goalCodesByDivision = new Map<AgeGroup, Set<string>>();
  for (const link of context.goals) {
    const division = effectiveAgeGroup(link.age_group);
    const set = goalCodesByDivision.get(division) ?? new Set<string>();
    set.add(link.code);
    goalCodesByDivision.set(division, set);
  }
  const stored = new Set(context.challenges.map((challenge) => challenge.code));
  const findings: DraftFinding[] = [];

  for (const challenge of reference.challenges) {
    if (!goalCodesByDivision.has(challenge.age_group)) continue;
    const coverage = challengeCoverage(challenge, goalCodesByDivision);
    if (stored.has(challenge.code) && coverage < 0.5) {
      findings.push({
        dimension: 'challenges',
        kind: 'remove',
        source: 'rule',
        target: challenge.code,
        age_group: challenge.age_group,
        current_value: `${challenge.code} ${challenge.title}`,
        suggested_value: null,
        rationale: `O desafio ${challenge.code} exige os objetivos ${challenge.goal_codes.join(', ')} e a atividade só cobre ${Math.round(coverage * 100)}% deles.`,
        confidence: 'high',
        severity: 'low',
      });
    } else if (!stored.has(challenge.code) && coverage === 1) {
      findings.push({
        dimension: 'challenges',
        kind: 'add',
        source: 'rule',
        target: challenge.code,
        age_group: challenge.age_group,
        current_value: null,
        suggested_value: `${challenge.code} ${challenge.title}`,
        rationale: `A atividade tem todos os objetivos que o desafio ${challenge.code} exige (${challenge.goal_codes.join(', ')}).`,
        confidence: 'high',
        severity: 'low',
      });
    }
  }
  return findings;
}

const RISK_PARTS = [
  { label: 'físico', level: 'physical_risk_level', risk: 'physical_risk', mitigation: 'physical_mitigation' },
  { label: 'psicológico', level: 'psychological_risk_level', risk: 'psychological_risk', mitigation: 'psychological_mitigation' },
] as const;

/** Mitigation texts that appear on this many activities or more count as generic copy. */
export const REPEATED_MITIGATION_THRESHOLD = 5;

/**
 * Mechanical risk checks: a level without a description, a description without a mitigation, and a
 * mitigation that is the same text on many activities. `mitigationCounts` maps a normalised mitigation text
 * to the number of activities that carry it.
 */
export function checkRiskFields(context: ReviewContext, mitigationCounts: Map<string, number>): DraftFinding[] {
  const findings: DraftFinding[] = [];
  for (const part of RISK_PARTS) {
    const level = context[part.level];
    const risk = context[part.risk];
    const mitigation = context[part.mitigation];
    const note = (target: string, rationale: string, severity: 'low' | 'medium' | 'high' = 'medium') =>
      findings.push({
        dimension: 'risks',
        kind: 'note',
        source: 'rule',
        target,
        age_group: null,
        current_value: null,
        suggested_value: null,
        rationale,
        confidence: 'high',
        severity,
      });

    if (level && !normaliseText(risk)) {
      note(part.risk, `Há um nível de risco ${part.label} (${level}) mas falta a descrição do risco.`);
    }
    if (normaliseText(risk) && !normaliseText(mitigation)) {
      note(part.mitigation, `O risco ${part.label} está descrito mas não tem mitigação.`, 'high');
    }
    const repeated = mitigationCounts.get(normaliseText(mitigation)) ?? 0;
    if (normaliseText(mitigation) && repeated >= REPEATED_MITIGATION_THRESHOLD) {
      note(part.mitigation, `Esta mitigação do risco ${part.label} repete-se igual em ${repeated} atividades; provavelmente é genérica.`, 'low');
    }
  }
  return findings;
}

export function runRuleChecks(
  context: ReviewContext,
  reference: ReferenceData,
  mitigationCounts: Map<string, number>
): DraftFinding[] {
  return [
    ...checkObjectiveAgeFit(context, reference),
    ...checkChallengeConsistency(context, reference),
    ...checkRiskFields(context, mitigationCounts),
  ];
}
