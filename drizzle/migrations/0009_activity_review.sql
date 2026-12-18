CREATE TABLE "activity_review_findings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"proposal_id" uuid NOT NULL,
	"dimension" text NOT NULL,
	"kind" text NOT NULL,
	"source" text NOT NULL,
	"target" text NOT NULL,
	"age_group" text,
	"current_value" text,
	"suggested_value" text,
	"rationale" text NOT NULL,
	"confidence" text DEFAULT 'medium' NOT NULL,
	"severity" text DEFAULT 'medium' NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"decided_by" uuid,
	"decided_at" timestamp,
	"decision_reason" text,
	"apply_note" text,
	"extra" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "activity_review_proposals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"run_id" uuid NOT NULL,
	"activity_id" uuid NOT NULL,
	"activity_updated_at" timestamp NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"summary" text,
	"error" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "activity_review_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"started_by" uuid,
	"status" text DEFAULT 'running' NOT NULL,
	"model" text NOT NULL,
	"rubric_version" text NOT NULL,
	"requested" integer DEFAULT 0 NOT NULL,
	"completed" integer DEFAULT 0 NOT NULL,
	"failed" integer DEFAULT 0 NOT NULL,
	"input_tokens" integer DEFAULT 0 NOT NULL,
	"output_tokens" integer DEFAULT 0 NOT NULL,
	"error" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"finished_at" timestamp
);
--> statement-breakpoint
ALTER TABLE "activity_review_findings" ADD CONSTRAINT "activity_review_findings_proposal_id_activity_review_proposals_id_fk" FOREIGN KEY ("proposal_id") REFERENCES "public"."activity_review_proposals"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_review_findings" ADD CONSTRAINT "activity_review_findings_decided_by_user_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_review_proposals" ADD CONSTRAINT "activity_review_proposals_run_id_activity_review_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."activity_review_runs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_review_proposals" ADD CONSTRAINT "activity_review_proposals_activity_id_activities_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."activities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_review_runs" ADD CONSTRAINT "activity_review_runs_started_by_user_id_fk" FOREIGN KEY ("started_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "activity_review_findings_proposal_idx" ON "activity_review_findings" USING btree ("proposal_id");--> statement-breakpoint
CREATE INDEX "activity_review_findings_status_idx" ON "activity_review_findings" USING btree ("status");--> statement-breakpoint
CREATE INDEX "activity_review_findings_dimension_idx" ON "activity_review_findings" USING btree ("dimension");--> statement-breakpoint
CREATE INDEX "activity_review_proposals_run_idx" ON "activity_review_proposals" USING btree ("run_id");--> statement-breakpoint
CREATE INDEX "activity_review_proposals_activity_idx" ON "activity_review_proposals" USING btree ("activity_id");--> statement-breakpoint
CREATE INDEX "activity_review_proposals_status_idx" ON "activity_review_proposals" USING btree ("status");