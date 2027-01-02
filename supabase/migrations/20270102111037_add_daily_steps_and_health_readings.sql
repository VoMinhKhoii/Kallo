CREATE TABLE "daily_steps" (
	"user_id" uuid NOT NULL,
	"local_date" date NOT NULL,
	"steps" integer NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "daily_steps_user_id_local_date_pk" PRIMARY KEY("user_id","local_date"),
	CONSTRAINT "daily_steps_steps_check" CHECK ("daily_steps"."steps" >= 0)
);
--> statement-breakpoint
ALTER TABLE "body_weight_log" ADD COLUMN "health_reading_id" text;--> statement-breakpoint
ALTER TABLE "body_weight_log" ADD COLUMN "health_measured_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "user_profiles" ADD COLUMN "weight_typed_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "daily_steps" ADD CONSTRAINT "daily_steps_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_steps" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
REVOKE ALL ON "daily_steps" FROM anon, authenticated;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "daily_steps" TO service_role;
