import { index, integer, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { activities } from './activities';
import { user } from './auth';

export const REVIEW_RUN_STATUS_VALUES = ['running', 'done', 'failed'] as const;
export const REVIEW_PROPOSAL_STATUS_VALUES = ['pending', 'decided', 'no_change', 'failed'] as const;
export const REVIEW_FINDING_STATUS_VALUES = ['pending', 'accepted', 'rejected'] as const;
export const REVIEW_DIMENSION_VALUES = ['objectives', 'challenges', 'risks'] as const;
export const REVIEW_KIND_VALUES = ['add', 'remove', 'change', 'note'] as const;
export const REVIEW_SOURCE_VALUES = ['rule', 'model'] as const;
export const REVIEW_LEVEL_VALUES = ['low', 'medium', 'high'] as const;

/** One batch of reviews started by an admin ("review the next 50"). */
export const activityReviewRuns = pgTable('activity_review_runs', {
  id: uuid('id').primaryKey().defaultRandom(),
  started_by: uuid('started_by').references(() => user.id, { onDelete: 'set null' }),
  status: text('status', { enum: REVIEW_RUN_STATUS_VALUES }).notNull().default('running'),
  model: text('model').notNull(),
  rubric_version: text('rubric_version').notNull(),
  requested: integer('requested').notNull().default(0),
  completed: integer('completed').notNull().default(0),
  failed: integer('failed').notNull().default(0),
  input_tokens: integer('input_tokens').notNull().default(0),
  output_tokens: integer('output_tokens').notNull().default(0),
  error: text('error'),
  created_at: timestamp('created_at').notNull().defaultNow(),
  finished_at: timestamp('finished_at'),
});

/** The review of one activity in one run. `activity_updated_at` marks the version that was reviewed. */
export const activityReviewProposals = pgTable('activity_review_proposals', {
  id: uuid('id').primaryKey().defaultRandom(),
  run_id: uuid('run_id').notNull().references(() => activityReviewRuns.id, { onDelete: 'cascade' }),
  activity_id: uuid('activity_id').notNull().references(() => activities.id, { onDelete: 'cascade' }),
  activity_updated_at: timestamp('activity_updated_at').notNull(),
  status: text('status', { enum: REVIEW_PROPOSAL_STATUS_VALUES }).notNull().default('pending'),
  summary: text('summary'),
  error: text('error'),
  created_at: timestamp('created_at').notNull().defaultNow(),
}, (table) => ({
  runIdx: index('activity_review_proposals_run_idx').on(table.run_id),
  activityIdx: index('activity_review_proposals_activity_idx').on(table.activity_id),
  statusIdx: index('activity_review_proposals_status_idx').on(table.status),
}));

/**
 * One suggested change. `target` identifies what it is about: an objective or challenge code, or the
 * risk field name. `suggestion` holds the structured change that is applied when an admin accepts it.
 */
export const activityReviewFindings = pgTable('activity_review_findings', {
  id: uuid('id').primaryKey().defaultRandom(),
  proposal_id: uuid('proposal_id').notNull().references(() => activityReviewProposals.id, { onDelete: 'cascade' }),
  dimension: text('dimension', { enum: REVIEW_DIMENSION_VALUES }).notNull(),
  kind: text('kind', { enum: REVIEW_KIND_VALUES }).notNull(),
  source: text('source', { enum: REVIEW_SOURCE_VALUES }).notNull(),
  target: text('target').notNull(),
  age_group: text('age_group'),
  current_value: text('current_value'),
  suggested_value: text('suggested_value'),
  rationale: text('rationale').notNull(),
  confidence: text('confidence', { enum: REVIEW_LEVEL_VALUES }).notNull().default('medium'),
  severity: text('severity', { enum: REVIEW_LEVEL_VALUES }).notNull().default('medium'),
  status: text('status', { enum: REVIEW_FINDING_STATUS_VALUES }).notNull().default('pending'),
  decided_by: uuid('decided_by').references(() => user.id, { onDelete: 'set null' }),
  decided_at: timestamp('decided_at'),
  decision_reason: text('decision_reason'),
  /** Why the change could not be applied when accepted; null otherwise. */
  apply_note: text('apply_note'),
  extra: jsonb('extra'),
  created_at: timestamp('created_at').notNull().defaultNow(),
}, (table) => ({
  proposalIdx: index('activity_review_findings_proposal_idx').on(table.proposal_id),
  statusIdx: index('activity_review_findings_status_idx').on(table.status),
  dimensionIdx: index('activity_review_findings_dimension_idx').on(table.dimension),
}));

export type ReviewDimension = (typeof REVIEW_DIMENSION_VALUES)[number];
export type ReviewKind = (typeof REVIEW_KIND_VALUES)[number];
export type ReviewLevel = (typeof REVIEW_LEVEL_VALUES)[number];
