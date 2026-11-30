import { RISK_SCALE_TEXT, RUBRIC_TEXT } from './knowledge/rubric';
import { SAFEGUARDING_TEXT } from './knowledge/safeguarding';
import type { AgeGroup, DraftFinding, ReferenceData, ReviewContext } from './types';
import { effectiveAgeGroup } from './rules';

export const DIVISION_NAMES: Record<AgeGroup, string> = {
  cub_scouts: 'Alcateia (6-10)',
  scouts: 'Tribo de Escoteiros (10-14)',
  adventurers: 'Tribo de Exploradores (14-17)',
  rovers: 'Clã (17-21)',
  leaders: 'Dirigentes (21+)',
};

export const EFFORT_NAMES: Record<string, string> = { low: 'baixo', medium: 'médio', high: 'alto' };

export interface SystemBlock {
  type: 'text';
  text: string;
  cache_control?: { type: 'ephemeral' };
}

/** The shared instructions. The first block never changes between activities, so it is cached. */
export function buildSystemBlocks(lessons: string): SystemBlock[] {
  const blocks: SystemBlock[] = [
    {
      type: 'text',
      text: [RUBRIC_TEXT, RISK_SCALE_TEXT, SAFEGUARDING_TEXT].join('\n\n'),
      cache_control: { type: 'ephemeral' },
    },
  ];
  if (lessons.trim()) blocks.push({ type: 'text', text: lessons });
  return blocks;
}

function field(label: string, value: string | null | undefined): string {
  const text = (value ?? '').trim();
  return `${label}: ${text || '(vazio)'}`;
}

/** Objectives defined for the activity's divisions, so the model can only add valid ones. */
export function validGoalsText(context: ReviewContext, reference: ReferenceData): string {
  const divisions = new Set(context.age_groups.map(effectiveAgeGroup));
  for (const link of context.goals) divisions.add(effectiveAgeGroup(link.age_group));
  const lines: string[] = [];
  for (const division of divisions) {
    const goals = reference.goals.filter((goal) => goal.age_groups.includes(division));
    lines.push(`Objetivos válidos para ${DIVISION_NAMES[division]} (usa age_group="${division}"):`);
    for (const goal of goals) lines.push(`- ${goal.code} ${goal.title}`);
  }
  return lines.join('\n');
}

/**
 * The user message for one activity. It is built field by field from an allow-list: no author, user id,
 * name or email is ever part of it. Everything between <atividade> tags is data to review.
 */
export function buildUserMessage(
  context: ReviewContext,
  reference: ReferenceData,
  ruleFindings: DraftFinding[]
): string {
  const linked = context.goals.length
    ? context.goals
        .map((goal) => `- ${goal.code} ${goal.title} [${goal.age_group}]${goal.behaviour ? ` — comportamento: ${goal.behaviour}` : ''}`)
        .join('\n')
    : '(nenhum)';
  const challenges = context.challenges.length
    ? context.challenges.map((challenge) => `- ${challenge.code} ${challenge.title} [${challenge.age_group}]`).join('\n')
    : '(nenhum)';
  const checks = ruleFindings.length
    ? ruleFindings.map((finding) => `- (${finding.dimension}) ${finding.rationale}`).join('\n')
    : '(sem diferenças)';

  return [
    '<atividade>',
    field('Nome', context.name),
    field('Descrição', context.description),
    field('Instruções', context.instructions),
    field('Materiais', context.materials),
    `Duração: ${context.duration_minutes} min. Esforço: ${EFFORT_NAMES[context.effort_level] ?? context.effort_level}.`,
    `Divisões: ${context.age_groups.map((group) => DIVISION_NAMES[group]).join('; ') || '(não indicadas)'}.`,
    `Local: ${context.locations.join(', ') || '(não indicado)'}. Tamanho do grupo: ${context.group_sizes.join(', ') || '(não indicado)'}.`,
    '',
    `Risco físico, nível: ${context.physical_risk_level ?? '(vazio)'}`,
    field('Risco físico', context.physical_risk),
    field('Mitigação física', context.physical_mitigation),
    `Risco psicológico, nível: ${context.psychological_risk_level ?? '(vazio)'}`,
    field('Risco psicológico', context.psychological_risk),
    field('Mitigação psicológica', context.psychological_mitigation),
    '',
    'Objetivos ligados:',
    linked,
    '',
    'Desafios ligados (calculados por regras, só para contexto):',
    challenges,
    '</atividade>',
    '',
    'Verificações automáticas já feitas por código (não as repitas como propostas; podes comentá-las):',
    checks,
    '',
    validGoalsText(context, reference),
    '',
    'Revê esta atividade e chama submit_review.',
  ].join('\n');
}
