CREATE TABLE "voice_review_samples" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"sample_id" uuid NOT NULL,
	"consent_version" text NOT NULL,
	"consented_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone DEFAULT now() + interval '167 hours' NOT NULL,
	"wav_base64" text,
	"transcript" text,
	CONSTRAINT "voice_review_samples_bounded" CHECK (
      ("voice_review_samples"."wav_base64" IS NULL) = ("voice_review_samples"."transcript" IS NULL)
      AND length("voice_review_samples"."wav_base64") BETWEEN 1 AND 853392
      AND length("voice_review_samples"."transcript") BETWEEN 1 AND 2000
      AND "voice_review_samples"."expires_at" <= "voice_review_samples"."consented_at" + interval '167 hours'
    )
);
--> statement-breakpoint
ALTER TABLE "voice_review_samples" ADD CONSTRAINT "voice_review_samples_user_id_user_profiles_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user_profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "voice_review_samples_expiry_idx" ON "voice_review_samples" USING btree ("expires_at");
ALTER TABLE public.voice_review_samples ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.voice_review_samples FROM PUBLIC, anon, authenticated;
