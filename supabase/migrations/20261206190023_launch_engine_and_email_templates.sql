CREATE TABLE "email_templates" (
	"key" text NOT NULL,
	"locale" text NOT NULL,
	"description" text NOT NULL,
	"variables" jsonb NOT NULL,
	"default_subject" text NOT NULL,
	"default_html" text NOT NULL,
	"default_text" text NOT NULL,
	"defaults_synced_at" timestamp with time zone DEFAULT now() NOT NULL,
	"override_enabled" boolean DEFAULT false NOT NULL,
	"override_subject" text,
	"override_html" text,
	"override_text" text,
	"override_updated_at" timestamp with time zone,
	"override_updated_by_email" text,
	CONSTRAINT "email_templates_key_locale_pk" PRIMARY KEY("key","locale"),
	CONSTRAINT "email_templates_locale_check" CHECK ("email_templates"."locale" IN ('en', 'vi'))
);
--> statement-breakpoint
CREATE TABLE "launch_missions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"completed_at" timestamp with time zone,
	"reminder_email_sent_at" timestamp with time zone,
	"completion_email_sent_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "launch_missions_kind_check" CHECK ("launch_missions"."kind" IN ('log_meals', 'invite_friends')),
	CONSTRAINT "launch_missions_status_check" CHECK ("launch_missions"."status" IN ('pending', 'completed', 'failed')),
	CONSTRAINT "launch_missions_window_check" CHECK ("launch_missions"."ends_at" > "launch_missions"."starts_at")
);
--> statement-breakpoint
CREATE TABLE "launch_participants" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"lucky_number" smallint NOT NULL,
	"from_waitlist" boolean DEFAULT false NOT NULL,
	"enrolled_at" timestamp with time zone DEFAULT now() NOT NULL,
	"welcome_email_sent_at" timestamp with time zone,
	"prize_granted_at" timestamp with time zone,
	"prize_granted_by_email" text,
	"prize_email_sent_at" timestamp with time zone,
	CONSTRAINT "launch_participants_lucky_number_check" CHECK ("launch_participants"."lucky_number" BETWEEN 1 AND 999)
);
--> statement-breakpoint
ALTER TABLE "premium_settings" ADD COLUMN "launch_starts_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "premium_settings" ADD COLUMN "launch_join_ends_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "premium_settings" ADD COLUMN "waitlist_bonus_days" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "launch_missions" ADD CONSTRAINT "launch_missions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "launch_participants" ADD CONSTRAINT "launch_participants_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "launch_missions_user_kind_key" ON "launch_missions" USING btree ("user_id","kind");--> statement-breakpoint
CREATE INDEX "launch_missions_pending_ends_idx" ON "launch_missions" USING btree ("ends_at") WHERE "launch_missions"."status" = 'pending';--> statement-breakpoint
CREATE INDEX "launch_participants_lucky_number_idx" ON "launch_participants" USING btree ("lucky_number");--> statement-breakpoint
ALTER TABLE "premium_settings" ADD CONSTRAINT "premium_settings_waitlist_bonus_days_check" CHECK ("premium_settings"."waitlist_bonus_days" BETWEEN 0 AND 365);--> statement-breakpoint
ALTER TABLE "launch_participants" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "launch_missions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "email_templates" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
REVOKE ALL ON TABLE "launch_participants" FROM anon, authenticated;--> statement-breakpoint
REVOKE ALL ON TABLE "launch_missions" FROM anon, authenticated;--> statement-breakpoint
REVOKE ALL ON TABLE "email_templates" FROM anon, authenticated;
