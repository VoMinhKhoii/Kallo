CREATE TABLE "invite_links" (
	"code" text PRIMARY KEY NOT NULL,
	"owner_id" uuid NOT NULL,
	"group_id" uuid,
	"expires_at" timestamp with time zone DEFAULT clock_timestamp() + interval '7 days' NOT NULL,
	CONSTRAINT "invite_links_group_id_unique" UNIQUE("group_id"),
	CONSTRAINT "invite_links_owner_group_uniq" UNIQUE NULLS NOT DISTINCT("owner_id","group_id"),
	CONSTRAINT "invite_links_code_check" CHECK ("invite_links"."code" ~ '^[2-9bcdfghjkmnpqrstvwxyz]{10}$')
);
--> statement-breakpoint
ALTER TABLE "notifications" DROP CONSTRAINT "notifications_type_check";--> statement-breakpoint
ALTER TABLE "invite_links" ADD CONSTRAINT "invite_links_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invite_links" ADD CONSTRAINT "invite_links_group_owner_fk" FOREIGN KEY ("group_id","owner_id") REFERENCES "public"."chat_group_members"("group_id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_type_check" CHECK ("notifications"."type" IN ('friend.joined', 'group.added', 'group.joined', 'share.invite', 'share.invite_accepted', 'share.reaction', 'share.reply', 'share.logged', 'chat.message', 'coach.nudge', 'streak.milestone', 'recap.ready'));--> statement-breakpoint
ALTER TABLE "invite_links" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
REVOKE ALL ON "invite_links" FROM anon, authenticated;
