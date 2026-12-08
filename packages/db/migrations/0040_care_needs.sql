CREATE TABLE "care_needs" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"family_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"answer_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"quote" text,
	"line" text,
	"item" text,
	"status" text NOT NULL,
	"edited" boolean DEFAULT false NOT NULL,
	"reviewed_at" timestamp with time zone,
	"drop_reason" text,
	"opened_shop" text,
	"opened_by" uuid,
	"passed_by" uuid,
	"handled_by" uuid,
	"handled_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "care_needs_answer_kind_key" UNIQUE("answer_id","kind"),
	CONSTRAINT "care_needs_kind_check" CHECK ("kind" in ('groceries', 'meal', 'home_repair', 'ride', 'pickup', 'bill')),
	CONSTRAINT "care_needs_status_check" CHECK ("status" in ('review', 'dropped', 'open', 'passed', 'done', 'calling', 'not_needed', 'declined')),
	CONSTRAINT "care_needs_drop_reason_check" CHECK ("drop_reason" in ('not_a_need', 'wrong_words', 'too_sensitive', 'duplicate')),
	CONSTRAINT "care_needs_opened_shop_check" CHECK ("opened_shop" in ('pxgo', 'momo', 'foodpanda', 'line_go'))
);
--> statement-breakpoint
ALTER TABLE "admin_access_log" DROP CONSTRAINT "admin_access_log_action_check";--> statement-breakpoint
ALTER TABLE "consents" DROP CONSTRAINT "consents_kind_check";--> statement-breakpoint
ALTER TABLE "events" DROP CONSTRAINT "events_name_check";--> statement-breakpoint
ALTER TABLE "members" ADD COLUMN "care_asked_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "members" ADD COLUMN "care_asked_by" uuid;--> statement-breakpoint
ALTER TABLE "care_needs" ADD CONSTRAINT "care_needs_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "care_needs" ADD CONSTRAINT "care_needs_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "care_needs" ADD CONSTRAINT "care_needs_answer_id_answers_id_fk" FOREIGN KEY ("answer_id") REFERENCES "public"."answers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "care_needs" ADD CONSTRAINT "care_needs_opened_by_members_id_fk" FOREIGN KEY ("opened_by") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "care_needs" ADD CONSTRAINT "care_needs_passed_by_members_id_fk" FOREIGN KEY ("passed_by") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "care_needs" ADD CONSTRAINT "care_needs_handled_by_members_id_fk" FOREIGN KEY ("handled_by") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "care_needs_family_idx" ON "care_needs" USING btree ("family_id","created_at");--> statement-breakpoint
CREATE INDEX "care_needs_member_idx" ON "care_needs" USING btree ("member_id");--> statement-breakpoint
CREATE INDEX "care_needs_status_idx" ON "care_needs" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "care_needs_expiry_idx" ON "care_needs" USING btree ("expires_at");--> statement-breakpoint
ALTER TABLE "members" ADD CONSTRAINT "members_care_asked_by_members_id_fk" FOREIGN KEY ("care_asked_by") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "admin_access_log" ADD CONSTRAINT "admin_access_log_action_check" CHECK ("action" in ('view', 'record_consent', 'record_contact_consent', 'add_contact', 'remove_contact', 'set_away', 'end_away', 'mark_left', 'mark_deceased', 'delete_family', 'send_weekly_read', 'create_invite', 'roster_add', 'roster_remove', 'family_approve', 'family_unapprove', 'weekly_feedback_off', 'weekly_feedback_on', 'care_approve', 'care_drop'));--> statement-breakpoint
ALTER TABLE "consents" ADD CONSTRAINT "consents_kind_check" CHECK ("kind" in ('light', 'nearby', 'privacy_notice', 'pilot', 'health_words', 'rich_memories', 'memory_keep', 'care_noticing'));--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_name_check" CHECK ("name" in ('family_created', 'member_joined', 'account_linked', 'invite_accepted', 'invite_created', 'consent_given', 'consent_declined', 'stop_said', 'start_said', 'member_left', 'member_left_group', 'member_marked_deceased', 'message_unsent', 'family_deletion_requested', 'device_set_up', 'device_removed', 'ask_composed', 'ask_withdrawn', 'exchange_prepared', 'arrival_delivered', 'arrival_delivery_failed', 'arrival_seen', 'answer_recorded', 'reply_posted', 'readback_delivered', 'readback_played', 'repeat_sent', 'turn_prompt_sent', 'quiet_notice_sent', 'quiet_notice_resolved', 'ask_to_check_sent', 'away_set', 'away_ended', 'flag_raised', 'nearby_contact_added', 'nearby_contact_removed', 'weekly_read_drafted', 'weekly_read_sent', 'weekly_read_opened', 'story_saved', 'care_need_noticed', 'care_need_reviewed', 'care_need_action', 'trial_started', 'plan_started', 'plan_lapsed', 'scheduler_missed', 'scheduler_tick', 'gateway_dropped', 'retention_deleted', 'admin_page_opened'));