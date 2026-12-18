import {
  challengeCoverage,
  goalDivision,
  linkedGoalsByDivision,
  type ChallengeCoverage,
} from '@/lib/challenges/coverage';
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
 * Challenges against the objectives the activity has for the challenge's division (see `challengeCoverage`).
 * A complete or a partial coverage both count as a valid link; the activity fulfils the first and contributes to the second.
 *
 * - Linked and under half covered: suggest removing it.
 * - Not linked and complete: suggest adding it (high confidence).
 * - Not linked and partial: suggest adding it (medium confidence) only when the division has no complete challenge, and
 *   only the best partial coverage. This is the relaxed rule the reference sheet uses, so the two agree.
 * - Linked and partial: valid, no finding (the activity page shows it as partial).
 */
export function checkChallengeConsistency(context: ReviewContext, reference: ReferenceData): DraftFinding[] {
  const linkedByDivision = linkedGoalsByDivision(context.goals);
  const stored = new Set(context.challenges.map((challenge) => challenge.code));
  const findings: DraftFinding[] = [];

  const byDivision = new Map<AgeGroup, { challenge: ReferenceChallenge; coverage: ChallengeCoverage }[]>();
  for (const challenge of reference.challenges) {
    const linked = linkedByDivision.get(goalDivision(challenge.age_group));
    if (!linked) continue;
    const entries = byDivision.get(challenge.age_group) ?? [];
    entries.push({ challenge, coverage: challengeCoverage(challenge.goal_codes, linked) });
    byDivision.set(challenge.age_group, entries);
  }

  for (const entries of byDivision.values()) {
    const hasComplete = entries.some((entry) => entry.coverage.band === 'complete');
    const partials = entries.filter((entry) => entry.coverage.band === 'partial');
    const bestRatio = Math.max(0, ...partials.map((entry) => entry.coverage.covered / entry.coverage.required));

    for (const { challenge, coverage } of entries) {
      const isStored = stored.has(challenge.code);
      if (isStored && coverage.band === 'low') {
        findings.push({
          dimension: 'challenges',
          kind: 'remove',
          source: 'rule',
          target: challenge.code,
          age_group: challenge.age_group,
          current_value: `${challenge.code} ${challenge.title}`,
          suggested_value: null,
          rationale: `O desafio ${challenge.code} exige os objetivos ${challenge.goal_codes.join(', ')} e a atividade só cobre ${coverage.covered} de ${coverage.required}.`,
          confidence: 'high',
          severity: 'low',
        });
      } else if (!isStored && coverage.band === 'complete') {
        findings.push({
          dimension: 'challenges',
          kind: 'add',
          source: 'rule',
          target: challenge.code,
          age_group: challenge.age_group,
          current_value: null,
          suggested_value: `${challenge.code} ${challenge.title}`,
          rationale: `A atividade cumpre o desafio ${challenge.code}: tem todos os objetivos que ele exige (${challenge.goal_codes.join(', ')}).`,
          confidence: 'high',
          severity: 'low',
        });
      } else if (!isStored && coverage.band === 'partial' && !hasComplete && coverage.covered / coverage.required === bestRatio) {
        findings.push({
          dimension: 'challenges',
          kind: 'add',
          source: 'rule',
          target: challenge.code,
          age_group: challenge.age_group,
          current_value: null,
          suggested_value: `${challenge.code} ${challenge.title}`,
          rationale: `A atividade contribui para o desafio ${challenge.code}: cobre ${coverage.covered} de ${coverage.required} objetivos e falta ${coverage.missing.join(', ')}.`,
          confidence: 'medium',
          severity: 'low',
        });
      }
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
