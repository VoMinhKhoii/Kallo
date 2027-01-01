CREATE TABLE "chat_group_links" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"group_id" uuid NOT NULL,
	"owner_id" uuid NOT NULL,
	"expires_at" timestamp with time zone DEFAULT clock_timestamp() + interval '7 days' NOT NULL,
	CONSTRAINT "chat_group_links_group_id_unique" UNIQUE("group_id")
);
--> statement-breakpoint
CREATE TABLE "chat_group_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"link_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"requested_at" timestamp with time zone DEFAULT now() NOT NULL,
	"declined_at" timestamp with time zone,
	CONSTRAINT "group_request_link_user_uniq" UNIQUE("link_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "chat_group_members" ADD COLUMN "group_link_receipt" text;--> statement-breakpoint
ALTER TABLE "chat_group_links" ADD CONSTRAINT "group_link_owner_fk" FOREIGN KEY ("group_id","owner_id") REFERENCES "public"."chat_group_members"("group_id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_group_requests" ADD CONSTRAINT "chat_group_requests_link_id_chat_group_links_id_fk" FOREIGN KEY ("link_id") REFERENCES "public"."chat_group_links"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_group_requests" ADD CONSTRAINT "chat_group_requests_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "group_requests_user_idx" ON "chat_group_requests" USING btree ("user_id");--> statement-breakpoint
ALTER TABLE "chat_group_links" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
REVOKE ALL ON "chat_group_links" FROM anon, authenticated;--> statement-breakpoint
ALTER TABLE "chat_group_requests" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
REVOKE ALL ON "chat_group_requests" FROM anon, authenticated;
