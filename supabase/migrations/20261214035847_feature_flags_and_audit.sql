CREATE TABLE "feature_flag_audit" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"flag_key" text NOT NULL,
	"admin_user_id" uuid NOT NULL,
	"admin_email" text NOT NULL,
	"action" text NOT NULL,
	"reason" text NOT NULL,
	"before_state" jsonb NOT NULL,
	"after_state" jsonb NOT NULL,
	"undone_at" timestamp with time zone,
	"undone_by_email" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "feature_flag_audit_action_check" CHECK ("feature_flag_audit"."action" IN ('update', 'undo'))
);
--> statement-breakpoint
CREATE TABLE "feature_flags" (
	"key" text PRIMARY KEY NOT NULL,
	"label" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"rollout_pct" integer DEFAULT 0 NOT NULL,
	"allow_user_ids" uuid[] DEFAULT '{}'::uuid[] NOT NULL,
	"deny_user_ids" uuid[] DEFAULT '{}'::uuid[] NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by_email" text,
	CONSTRAINT "feature_flags_rollout_pct_check" CHECK ("feature_flags"."rollout_pct" BETWEEN 0 AND 100)
);
--> statement-breakpoint
ALTER TABLE "feature_flag_audit" ADD CONSTRAINT "feature_flag_audit_flag_key_feature_flags_key_fk" FOREIGN KEY ("flag_key") REFERENCES "public"."feature_flags"("key") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "feature_flag_audit_flag_key_created_at_idx" ON "feature_flag_audit" USING btree ("flag_key","created_at");--> statement-breakpoint
ALTER TABLE public.feature_flags ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE public.feature_flag_audit ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
REVOKE ALL ON TABLE public.feature_flags, public.feature_flag_audit FROM anon, authenticated;
