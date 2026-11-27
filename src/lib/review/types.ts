import { z } from 'zod';
import { AGE_GROUP_VALUES, RISK_LEVEL_VALUES } from '../../../drizzle/schema/category-values';
import {
  REVIEW_KIND_VALUES,
  REVIEW_LEVEL_VALUES,
  type ReviewDimension,
  type ReviewKind,
  type ReviewLevel,
} from '../../../drizzle/schema/activity-review';

export type AgeGroup = (typeof AGE_GROUP_VALUES)[number];
export type RiskLevel = (typeof RISK_LEVEL_VALUES)[number];

/** The activity fields the reviewer can propose to change, and what each one holds. */
export const RISK_TARGETS = [
  'physical_risk_level',
  'physical_risk',
  'physical_mitigation',
  'psychological_risk_level',
  'psychological_risk',
  'psychological_mitigation',
] as const;
export type RiskTarget = (typeof RISK_TARGETS)[number];

export function isRiskTarget(value: string): value is RiskTarget {
  return (RISK_TARGETS as readonly string[]).includes(value);
}

export function isRiskLevel(value: string): value is RiskLevel {
  return (RISK_LEVEL_VALUES as readonly string[]).includes(value);
}

export function isAgeGroup(value: string): value is AgeGroup {
  return (AGE_GROUP_VALUES as readonly string[]).includes(value);
}

/** One finding as the reviewer (rules or model) produces it, before it is stored. */
export interface DraftFinding {
  dimension: ReviewDimension;
  kind: ReviewKind;
  source: 'rule' | 'model';
  /** Objective or challenge code, or the risk field name. */
  target: string;
  age_group: AgeGroup | null;
  current_value: string | null;
  suggested_value: string | null;
  rationale: string;
  confidence: ReviewLevel;
  severity: ReviewLevel;
}

/** What the model returns through the submit_review tool. */
export const modelFindingSchema = z.object({
  dimension: z.enum(['objectives', 'risks']),
  kind: z.enum(REVIEW_KIND_VALUES),
  target: z.string().min(1).max(60),
  age_group: z.enum(AGE_GROUP_VALUES).nullish(),
  suggested_value: z.string().max(2000).nullish(),
  rationale: z.string().min(1).max(1500),
  confidence: z.enum(REVIEW_LEVEL_VALUES),
  severity: z.enum(REVIEW_LEVEL_VALUES),
});

export const modelOutputSchema = z.object({
  summary: z.string().max(600),
  findings: z.array(modelFindingSchema).max(12),
});

export type ModelOutput = z.infer<typeof modelOutputSchema>;

/** JSON schema of the submit_review tool, kept next to the zod schema it mirrors. */
export const SUBMIT_REVIEW_TOOL = {
  name: 'submit_review',
  description:
    'Submete a revisão da atividade. Usa uma lista de propostas vazia quando as ligações e os riscos estão corretos.',
  input_schema: {
    type: 'object' as const,
    properties: {
      summary: { type: 'string', description: 'Uma ou duas frases com a conclusão da revisão, em português.' },
      findings: {
        type: 'array',
        description: 'Propostas de alteração. Vazio quando não há nada a corrigir.',
        items: {
          type: 'object',
          properties: {
            dimension: { type: 'string', enum: ['objectives', 'risks'] },
            kind: { type: 'string', enum: [...REVIEW_KIND_VALUES] },
            target: {
              type: 'string',
              description:
                'Para objetivos, o código do objetivo (por exemplo 4C.2). Para riscos, um de: ' + RISK_TARGETS.join(', ') + '.',
            },
            age_group: {
              type: ['string', 'null'],
              enum: [...AGE_GROUP_VALUES, null],
              description: 'Divisão a que o objetivo se refere. Obrigatório para objetivos; null para riscos.',
            },
            suggested_value: {
              type: ['string', 'null'],
              description:
                'Para riscos, o novo texto completo, ou o novo nível (' + RISK_LEVEL_VALUES.join(', ') + '). Para objetivos, null.',
            },
            rationale: { type: 'string', description: 'Justificação em português, citando o texto da atividade ou o código da regra (COD-3, POL-3, PPJ-1...).' },
            confidence: { type: 'string', enum: [...REVIEW_LEVEL_VALUES] },
            severity: { type: 'string', enum: [...REVIEW_LEVEL_VALUES] },
          },
          required: ['dimension', 'kind', 'target', 'rationale', 'confidence', 'severity'],
        },
      },
    },
    required: ['summary', 'findings'],
  },
};

/** An objective linked to an activity for one division. */
export interface ContextGoal {
  code: string;
  title: string;
  age_group: AgeGroup;
  behaviour: string | null;
}

export interface ContextChallenge {
  code: string;
  title: string;
  age_group: AgeGroup;
}

/** Everything the reviewer sees about one activity. It deliberately has no user data. */
export interface ReviewContext {
  id: string;
  name: string;
  description: string;
  materials: string;
  instructions: string | null;
  duration_minutes: number;
  effort_level: string;
  age_groups: AgeGroup[];
  locations: string[];
  group_sizes: string[];
  physical_risk_level: RiskLevel | null;
  physical_risk: string | null;
  physical_mitigation: string | null;
  psychological_risk_level: RiskLevel | null;
  psychological_risk: string | null;
  psychological_mitigation: string | null;
  goals: ContextGoal[];
  challenges: ContextChallenge[];
  updated_at: Date;
}

/** Reference data the rules and the prompt need. */
export interface ReferenceGoal {
  code: string;
  title: string;
  description: string | null;
  age_groups: AgeGroup[];
}

export interface ReferenceChallenge {
  code: string;
  title: string;
  age_group: AgeGroup;
  goal_codes: string[];
}

export interface ReferenceData {
  goals: ReferenceGoal[];
  challenges: ReferenceChallenge[];
}
