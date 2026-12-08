-- Vela · Postgres schema
-- GENERATED FILE: DO NOT EDIT. Sources: packages/db/src/schema.ts and sql/*-guards.sql.
-- Regenerate with: pnpm --filter @vela/db export-sql
-- Applied through the migrations in packages/db/migrations (pnpm --filter @vela/db generate).
-- Column meanings, retention rules, and the invariants behind each index are documented in
-- schema.ts and in architecture/03-code-design.md §3.

CREATE TABLE "account_link_challenges" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"user_id" uuid NOT NULL,
	"session_hash" text NOT NULL,
	"family_id" uuid,
	"member_id" uuid,
	"channel_link_id" uuid,
	"channel_identity_hash" text,
	"code_hash" text,
	"approval_requested" boolean DEFAULT false NOT NULL,
	"requester_label" text,
	"approved_at" timestamp with time zone,
	"attempts" smallint DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"completed_at" timestamp with time zone,
	"invalidated_at" timestamp with time zone,
	CONSTRAINT "account_link_challenges_hashes_check" CHECK ("session_hash" ~ '^[0-9a-f]{64}$' and ("channel_identity_hash" is null or "channel_identity_hash" ~ '^[0-9a-f]{64}$') and ("code_hash" is null or "code_hash" ~ '^[0-9a-f]{64}$')),
	CONSTRAINT "account_link_challenges_attempts_check" CHECK ("attempts" between 0 and 5),
	CONSTRAINT "account_link_challenges_binding_check" CHECK (("family_id" is null and "member_id" is null and "channel_link_id" is null and "channel_identity_hash" is null) or ("family_id" is not null and "member_id" is not null and "channel_link_id" is not null and "channel_identity_hash" is not null)),
	CONSTRAINT "account_link_challenges_state_check" CHECK (("completed_at" is null or ("family_id" is not null and "code_hash" is null and "invalidated_at" is null)) and ("invalidated_at" is null or ("code_hash" is null and "completed_at" is null)) and ("code_hash" is null or ("family_id" is not null and "completed_at" is null and "invalidated_at" is null))),
	CONSTRAINT "account_link_challenges_timing_check" CHECK ("expires_at" > "created_at" and "expires_at" <= "created_at" + interval '15 minutes' and ("completed_at" is null or ("completed_at" >= "created_at" and "completed_at" < "expires_at")) and ("invalidated_at" is null or "invalidated_at" >= "created_at"))
);

CREATE TABLE "admin_access_log" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"admin" text NOT NULL,
	"family_id" uuid,
	"member_id" uuid,
	"action" text NOT NULL,
	"what" text NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "admin_access_log_action_check" CHECK ("action" in ('view', 'record_consent', 'record_contact_consent', 'add_contact', 'remove_contact', 'set_away', 'end_away', 'mark_left', 'mark_deceased', 'delete_family', 'send_weekly_read', 'create_invite', 'roster_add', 'roster_remove', 'family_approve', 'family_unapprove', 'weekly_feedback_off', 'weekly_feedback_on', 'care_approve', 'care_drop'))
);

CREATE TABLE "ai_calls" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"family_id" uuid,
	"member_id" uuid,
	"call" text NOT NULL,
	"prompt_version" text NOT NULL,
	"model" text NOT NULL,
	"input_ref" jsonb NOT NULL,
	"output" jsonb,
	"ok" boolean NOT NULL,
	"tokens_in" integer,
	"tokens_out" integer,
	"tokens_cached" integer,
	"latency_ms" integer,
	"cost_usd" numeric(10, 6),
	"at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "answers" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"exchange_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"channel" text NOT NULL,
	"external_id" text,
	"payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"media_id" uuid,
	"transcript" text,
	"transcript_lang" text,
	"summary" text,
	"mood_words" text[] DEFAULT '{}' NOT NULL,
	"mentions" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"flag" boolean DEFAULT false NOT NULL,
	"flag_reason" text,
	"away_until" date,
	"understood_at" timestamp with time zone,
	"processing_attempts" smallint DEFAULT 0 NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"words_expired_at" timestamp with time zone,
	CONSTRAINT "answers_channel_external_id_key" UNIQUE("channel","external_id"),
	CONSTRAINT "answers_kind_check" CHECK ("kind" in ('voice', 'chip', 'photo_pick', 'vote', 'heart', 'text', 'photo', 'fine', 'not_okay', 'sticker', 'other')),
	CONSTRAINT "answers_channel_check" CHECK ("channel" in ('line', 'whatsapp', 'telegram', 'voice', 'app', 'device'))
);

CREATE TABLE "api_request_receipts" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"actor_hash" text NOT NULL,
	"key_hash" text NOT NULL,
	"request_hash" text NOT NULL,
	"result" jsonb,
	"family_id" uuid,
	"member_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "api_request_receipts_actor_key_key" UNIQUE("actor_hash","key_hash"),
	CONSTRAINT "api_request_receipts_hashes_check" CHECK ("actor_hash" ~ '^[0-9a-f]{64}$' and "key_hash" ~ '^[0-9a-f]{64}$' and "request_hash" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "api_request_receipts_expiry_check" CHECK ("expires_at" > "created_at" and "expires_at" <= "created_at" + interval '24 hours'),
	CONSTRAINT "api_request_receipts_result_check" CHECK ("result" is null or jsonb_typeof("result") = 'object'),
	CONSTRAINT "api_request_receipts_member_scope_check" CHECK ("member_id" is null or "family_id" is not null)
);

CREATE TABLE "away_periods" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"member_id" uuid NOT NULL,
	"from_date" date NOT NULL,
	"to_date" date,
	"source" text NOT NULL,
	"set_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone,
	CONSTRAINT "away_periods_source_check" CHECK ("source" in ('organiser', 'member', 'answer', 'pattern'))
);

CREATE TABLE "book_entries" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"family_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"exchange_id" uuid NOT NULL,
	"kept_at" timestamp with time zone NOT NULL,
	"kept_by" uuid,
	"removed_at" timestamp with time zone,
	"removed_by" uuid,
	CONSTRAINT "book_entries_exchange_id_key" UNIQUE("exchange_id")
);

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

CREATE TABLE "channel_links" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"member_id" uuid NOT NULL,
	"channel" text NOT NULL,
	"external_id" text NOT NULL,
	"display_name" text,
	"linked_at" timestamp with time zone DEFAULT now() NOT NULL,
	"blocked_at" timestamp with time zone,
	"meta" jsonb DEFAULT '{}'::jsonb NOT NULL,
	CONSTRAINT "channel_links_channel_external_id_key" UNIQUE("channel","external_id"),
	CONSTRAINT "channel_links_channel_check" CHECK ("channel" in ('line', 'whatsapp', 'telegram', 'voice', 'app', 'device'))
);

CREATE TABLE "chips" (
	"exchange_id" uuid PRIMARY KEY NOT NULL,
	"chips" text[] NOT NULL,
	"prompt_version" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "consents" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"member_id" uuid,
	"contact_id" uuid,
	"subject_ref" text NOT NULL,
	"kind" text NOT NULL,
	"answer" text NOT NULL,
	"text_version" text NOT NULL,
	"lang" text NOT NULL,
	"channel" text NOT NULL,
	"given_at" timestamp with time zone DEFAULT now() NOT NULL,
	"withdrawn_at" timestamp with time zone,
	"evidence" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"subject_deleted_at" timestamp with time zone,
	CONSTRAINT "consents_kind_check" CHECK ("kind" in ('light', 'nearby', 'privacy_notice', 'pilot', 'health_words', 'rich_memories', 'memory_keep', 'care_noticing')),
	CONSTRAINT "consents_answer_check" CHECK ("answer" in ('yes', 'no')),
	CONSTRAINT "consents_subject_ref_check" CHECK ("subject_ref" ~ '^(member|contact):[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' and ("member_id" is null or "subject_ref" = ('member:' || "member_id"::text)) and ("contact_id" is null or "subject_ref" = ('contact:' || "contact_id"::text))),
	CONSTRAINT "consents_withdrawn_at_check" CHECK ("withdrawn_at" is null or "answer" = 'yes'),
	CONSTRAINT "consents_subject_deleted_check" CHECK ("member_id" is not null or "contact_id" is not null or ("subject_deleted_at" is not null and "evidence" - 'chat_id' - 'message_id' - 'text_sha256' - 'recorded_by' = '{}'::jsonb))
);

CREATE TABLE "dead_letters" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"message_id" text NOT NULL,
	"job_type" text NOT NULL,
	"job" jsonb NOT NULL,
	"failed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"replay_requested_at" timestamp with time zone,
	"replayed_at" timestamp with time zone,
	CONSTRAINT "dead_letters_message_id_key" UNIQUE("message_id"),
	CONSTRAINT "dead_letters_job_type_check" CHECK ("job_type" in ('deliver', 'ingest_answer_media', 'ingest_exchange_media', 'understand_answer', 'handle_inbound'))
);

CREATE TABLE "deletions" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"object_type" text NOT NULL,
	"object_id" uuid NOT NULL,
	"content_hash" text NOT NULL,
	"reason" text NOT NULL,
	"deleted_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "deletions_content_hash_check" CHECK ("content_hash" = encode(sha256(convert_to("object_type" || ':' || "object_id"::text, 'UTF8')), 'hex'))
);

CREATE TABLE "events" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "events_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"name" text NOT NULL,
	"family_id" uuid,
	"member_id" uuid,
	"exchange_id" uuid,
	"surface" text,
	"local_time" time,
	"props" jsonb DEFAULT '{}'::jsonb NOT NULL,
	CONSTRAINT "events_name_check" CHECK ("name" in ('family_created', 'member_joined', 'account_linked', 'invite_accepted', 'invite_created', 'consent_given', 'consent_declined', 'stop_said', 'start_said', 'member_left', 'member_left_group', 'member_marked_deceased', 'message_unsent', 'family_deletion_requested', 'device_set_up', 'device_removed', 'ask_composed', 'ask_withdrawn', 'exchange_prepared', 'arrival_delivered', 'arrival_delivery_failed', 'arrival_seen', 'answer_recorded', 'reply_posted', 'readback_delivered', 'readback_played', 'repeat_sent', 'turn_prompt_sent', 'quiet_notice_sent', 'quiet_notice_resolved', 'ask_to_check_sent', 'away_set', 'away_ended', 'flag_raised', 'nearby_contact_added', 'nearby_contact_removed', 'weekly_read_drafted', 'weekly_read_sent', 'weekly_read_opened', 'story_saved', 'care_need_noticed', 'care_need_reviewed', 'care_need_action', 'trial_started', 'plan_started', 'plan_lapsed', 'scheduler_missed', 'scheduler_tick', 'gateway_dropped', 'retention_deleted', 'admin_page_opened'))
);

CREATE TABLE "exchanges" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"family_id" uuid NOT NULL,
	"recipient_id" uuid NOT NULL,
	"asker_id" uuid,
	"on_behalf_of" text,
	"type" text NOT NULL,
	"state" text DEFAULT 'composed' NOT NULL,
	"text" text,
	"text_lang" text DEFAULT 'en' NOT NULL,
	"options" jsonb,
	"media_ids" uuid[] DEFAULT '{}' NOT NULL,
	"voice_hello_id" uuid,
	"drafted_by_vela" boolean DEFAULT false NOT NULL,
	"when_rule" text DEFAULT 'tomorrow' NOT NULL,
	"scheduled_for" date,
	"delivered_at" timestamp with time zone,
	"delivery_failed_at" timestamp with time zone,
	"delivery_late" boolean DEFAULT false NOT NULL,
	"repeated_at" timestamp with time zone,
	"seen_at" timestamp with time zone,
	"answered_at" timestamp with time zone,
	"replied_at" timestamp with time zone,
	"read_back_at" timestamp with time zone,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "exchanges_type_check" CHECK ("type" in ('question', 'photo_choice', 'voice_note', 'word', 'story', 'recipe', 'memory_photo', 'vote', 'hello')),
	CONSTRAINT "exchanges_state_check" CHECK ("state" in ('composed', 'scheduled', 'delivered', 'seen', 'answered', 'replied', 'read_back', 'archived', 'withdrawn')),
	CONSTRAINT "exchanges_when_rule_check" CHECK ("when_rule" in ('tomorrow', 'date', 'whenever', 'now'))
);

CREATE TABLE "families" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"name" text NOT NULL,
	"region" text NOT NULL,
	"country" text NOT NULL,
	"language" text DEFAULT 'en' NOT NULL,
	"plan" text DEFAULT 'free' NOT NULL,
	"story_day" smallint DEFAULT 0 NOT NULL,
	"turns_enabled" boolean DEFAULT true NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "families_region_check" CHECK ("region" in ('apac', 'eu', 'us')),
	CONSTRAINT "families_language_check" CHECK ("language" in ('en', 'zh-TW', 'ja', 'de', 'hi', 'ru')),
	CONSTRAINT "families_plan_check" CHECK ("plan" in ('free', 'light')),
	CONSTRAINT "families_story_day_check" CHECK ("story_day" between 0 and 6)
);

CREATE TABLE "family_channels" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"family_id" uuid NOT NULL,
	"channel" text NOT NULL,
	"conversation_id" text NOT NULL,
	"kind" text NOT NULL,
	"linked_by_member_id" uuid,
	"linked_at" timestamp with time zone DEFAULT now() NOT NULL,
	"unlinked_at" timestamp with time zone,
	"linked_text_sha256" text NOT NULL,
	CONSTRAINT "family_channels_channel_check" CHECK ("channel" in ('line', 'whatsapp', 'telegram', 'voice', 'app', 'device')),
	CONSTRAINT "family_channels_kind_check" CHECK ("kind" in ('private', 'group'))
);

CREATE TABLE "flags" (
	"key" text PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "invites" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"family_id" uuid NOT NULL,
	"invited_by" uuid NOT NULL,
	"for_member_id" uuid,
	"token" text NOT NULL,
	"token_hash" text NOT NULL,
	"channel" text DEFAULT 'link' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"accepted_at" timestamp with time zone,
	"accepted_by" uuid,
	CONSTRAINT "invites_token_hash_key" UNIQUE("token_hash"),
	CONSTRAINT "invites_channel_check" CHECK ("channel" in ('link', 'line', 'whatsapp', 'telegram', 'sms', 'email'))
);

CREATE TABLE "keep_suggestions" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"family_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"exchange_id" uuid NOT NULL,
	"answer_id" uuid NOT NULL,
	"start_offset" integer NOT NULL,
	"end_offset" integer NOT NULL,
	"kind" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"dismissed_at" timestamp with time zone,
	"dismissed_by" uuid,
	CONSTRAINT "keep_suggestions_exchange_id_key" UNIQUE("exchange_id"),
	CONSTRAINT "keep_suggestions_offsets_check" CHECK ("keep_suggestions"."start_offset" >= 0 and "keep_suggestions"."end_offset" > "keep_suggestions"."start_offset" and "keep_suggestions"."end_offset" - "keep_suggestions"."start_offset" <= 2000),
	CONSTRAINT "keep_suggestions_kind_check" CHECK ("kind" in ('preference', 'story', 'humour', 'person', 'moment', 'follow_up'))
);

CREATE TABLE "media" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"family_id" uuid NOT NULL,
	"uploaded_by" uuid,
	"kind" text NOT NULL,
	"storage_key" text,
	"channel" text,
	"provider_file_id" text,
	"provider_unique_id" text,
	"mime" text,
	"bytes" integer,
	"duration_ms" integer,
	"width" integer,
	"height" integer,
	"kept" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone,
	CONSTRAINT "media_storage_key_key" UNIQUE("storage_key"),
	CONSTRAINT "media_kind_check" CHECK ("kind" in ('audio', 'image')),
	CONSTRAINT "media_channel_check" CHECK ("channel" in ('line', 'whatsapp', 'telegram', 'voice', 'app', 'device')),
	CONSTRAINT "media_provider_unique_id_channel_check" CHECK ("provider_unique_id" is null or "channel" is not null),
	CONSTRAINT "media_storage_key_or_provider_file_id_check" CHECK ("storage_key" is not null or "provider_file_id" is not null)
);

CREATE TABLE "members" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"family_id" uuid NOT NULL,
	"user_id" uuid,
	"memory_membership_revision" uuid DEFAULT uuidv7() NOT NULL,
	"role" text DEFAULT 'member' NOT NULL,
	"billing" boolean DEFAULT false NOT NULL,
	"display_name" text NOT NULL,
	"address_form" text,
	"language" text DEFAULT 'en' NOT NULL,
	"tz" text NOT NULL,
	"country" text NOT NULL,
	"age_band" text,
	"relationship" text,
	"interests" text[],
	"reply_ways" text[],
	"talk_rhythm" text,
	"avoid_topics" text[],
	"avoid_words" text[],
	"status" text DEFAULT 'invited' NOT NULL,
	"turns_in" boolean DEFAULT true NOT NULL,
	"primary_surface" text DEFAULT 'app' NOT NULL,
	"light_on" boolean DEFAULT false NOT NULL,
	"weekly_feedback" boolean DEFAULT true NOT NULL,
	"light_consented_at" timestamp with time zone,
	"care_asked_at" timestamp with time zone,
	"care_asked_by" uuid,
	"light_consent_text" text,
	"light_starts_on" date,
	"wake_time" time,
	"arrival_time" time DEFAULT '08:00' NOT NULL,
	"pending_arrival_time" time,
	"pending_arrival_date" date,
	"next_wake_at" timestamp with time zone,
	"quiet_after_min" integer DEFAULT 360 NOT NULL,
	"learning_until" date,
	"suggestions_signed_by" uuid,
	"answer_stats" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"memories_off_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"left_at" timestamp with time zone,
	CONSTRAINT "members_family_id_user_id_key" UNIQUE("family_id","user_id"),
	CONSTRAINT "members_role_check" CHECK ("role" in ('organiser', 'member')),
	CONSTRAINT "members_language_check" CHECK ("language" in ('en', 'zh-TW', 'ja', 'de', 'hi', 'ru')),
	CONSTRAINT "members_age_band_check" CHECK ("age_band" in ('child', 'teen', 'adult', 'elder')),
	CONSTRAINT "members_relationship_check" CHECK ("relationship" in ('mother', 'father', 'grandmother', 'grandfather', 'other')),
	CONSTRAINT "members_interests_check" CHECK ("interests" <@ ARRAY['cooking', 'garden', 'family', 'old_days', 'music', 'festivals', 'films_books', 'friends', 'travel', 'making', 'work', 'sayings']::text[]),
	CONSTRAINT "members_reply_ways_check" CHECK ("reply_ways" <@ ARRAY['text', 'voice', 'photo', 'tap']::text[]),
	CONSTRAINT "members_talk_rhythm_check" CHECK ("talk_rhythm" in ('often', 'sometimes', 'rarely')),
	CONSTRAINT "members_avoid_topics_check" CHECK ("avoid_topics" <@ ARRAY['money', 'health', 'work', 'partner']::text[]),
	CONSTRAINT "members_status_check" CHECK ("status" in ('invited', 'active', 'paused', 'left', 'deceased')),
	CONSTRAINT "members_primary_surface_check" CHECK ("primary_surface" in ('app', 'parent-surface', 'line', 'whatsapp', 'telegram', 'voice'))
);

CREATE TABLE "memory_candidates" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"family_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"source_answer_id" uuid NOT NULL,
	"consent_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"start_offset" integer NOT NULL,
	"end_offset" integer NOT NULL,
	"source_digest" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"dismissed_at" timestamp with time zone,
	"kept_at" timestamp with time zone,
	CONSTRAINT "memory_candidates_source_span_key" UNIQUE("source_answer_id","start_offset","end_offset"),
	CONSTRAINT "memory_candidates_kind_check" CHECK ("kind" in ('preference', 'story', 'humour', 'person', 'moment', 'follow_up')),
	CONSTRAINT "memory_candidates_offsets_check" CHECK ("memory_candidates"."start_offset" >= 0 and "memory_candidates"."end_offset" > "memory_candidates"."start_offset" and "memory_candidates"."end_offset" - "memory_candidates"."start_offset" <= 2000),
	CONSTRAINT "memory_candidates_expiry_check" CHECK ("memory_candidates"."expires_at" > "memory_candidates"."created_at")
);

CREATE TABLE "memory_facts" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"family_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"text" text NOT NULL,
	"on_date" date,
	"source_answer_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone,
	CONSTRAINT "memory_facts_kind_check" CHECK ("kind" in ('date', 'person', 'place', 'health', 'plan', 'preference'))
);

CREATE TABLE "memory_keeps" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"family_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"candidate_id" uuid,
	"source_answer_id" uuid NOT NULL,
	"discovery_consent_id" uuid NOT NULL,
	"keep_consent_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"start_offset" integer NOT NULL,
	"end_offset" integer NOT NULL,
	"quote" text NOT NULL,
	"source_digest" text NOT NULL,
	"lang" text NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	"kept_at" timestamp with time zone NOT NULL,
	"sharing_revision" uuid DEFAULT uuidv7() NOT NULL,
	"removed_at" timestamp with time zone,
	CONSTRAINT "memory_keeps_source_span_key" UNIQUE("source_answer_id","start_offset","end_offset"),
	CONSTRAINT "memory_keeps_candidate_key" UNIQUE("candidate_id"),
	CONSTRAINT "memory_keeps_kind_check" CHECK ("kind" in ('preference', 'story', 'humour', 'person', 'moment', 'follow_up')),
	CONSTRAINT "memory_keeps_offsets_check" CHECK ("memory_keeps"."start_offset" >= 0 and "memory_keeps"."end_offset" > "memory_keeps"."start_offset" and "memory_keeps"."end_offset" - "memory_keeps"."start_offset" <= 2000)
);

CREATE TABLE "memory_permission_presentations" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"member_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"membership_revision" uuid NOT NULL,
	"text_version" text NOT NULL,
	"notice_version" text NOT NULL,
	"lang" text NOT NULL,
	"text_sha256" text NOT NULL,
	"issued_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"consumed_at" timestamp with time zone,
	CONSTRAINT "memory_permission_presentations_sha_check" CHECK ("memory_permission_presentations"."text_sha256" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "memory_permission_presentations_timing_check" CHECK ("memory_permission_presentations"."expires_at" = "memory_permission_presentations"."issued_at" + interval '5 minutes' and ("memory_permission_presentations"."consumed_at" is null or ("memory_permission_presentations"."consumed_at" >= "memory_permission_presentations"."issued_at" and "memory_permission_presentations"."consumed_at" < "memory_permission_presentations"."expires_at")))
);

CREATE TABLE "memory_shares" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"keep_id" uuid NOT NULL,
	"recipient_member_id" uuid NOT NULL,
	"recipient_user_id" uuid NOT NULL,
	"recipient_membership_revision" uuid NOT NULL,
	"sharing_revision" uuid NOT NULL,
	"presentation_id" uuid,
	"confirmation_version" text NOT NULL,
	"fingerprint" text NOT NULL,
	"granted_at" timestamp with time zone NOT NULL,
	CONSTRAINT "memory_shares_keep_recipient_key" UNIQUE("keep_id","recipient_member_id"),
	CONSTRAINT "memory_shares_fingerprint_check" CHECK ("memory_shares"."fingerprint" ~ '^[0-9a-f]{64}$')
);

CREATE TABLE "memory_sharing_presentations" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"keep_id" uuid NOT NULL,
	"owner_user_id" uuid NOT NULL,
	"owner_membership_revision" uuid NOT NULL,
	"recipient_ids" uuid[] NOT NULL,
	"fingerprint" text NOT NULL,
	"issued_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"consumed_at" timestamp with time zone,
	CONSTRAINT "memory_sharing_presentations_fingerprint_check" CHECK ("memory_sharing_presentations"."fingerprint" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "memory_sharing_presentations_audience_check" CHECK (cardinality("memory_sharing_presentations"."recipient_ids") between 1 and 50 and array_position("memory_sharing_presentations"."recipient_ids", null) is null),
	CONSTRAINT "memory_sharing_presentations_timing_check" CHECK ("memory_sharing_presentations"."expires_at" = "memory_sharing_presentations"."issued_at" + interval '5 minutes' and ("memory_sharing_presentations"."consumed_at" is null or ("memory_sharing_presentations"."consumed_at" >= "memory_sharing_presentations"."issued_at" and "memory_sharing_presentations"."consumed_at" < "memory_sharing_presentations"."expires_at")))
);

CREATE TABLE "memory_stories" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"family_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"title_answer_id" uuid NOT NULL,
	"title_start" integer NOT NULL,
	"title_end" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "memory_stories_title_check" CHECK ("memory_stories"."title_start" >= 0 and "memory_stories"."title_end" > "memory_stories"."title_start" and "memory_stories"."title_end" - "memory_stories"."title_start" <= 200)
);

CREATE TABLE "memory_story_moments" (
	"story_id" uuid NOT NULL,
	"exchange_id" uuid NOT NULL,
	CONSTRAINT "memory_story_moments_pkey" PRIMARY KEY("story_id","exchange_id"),
	CONSTRAINT "memory_story_moments_exchange_id_key" UNIQUE("exchange_id")
);

CREATE TABLE "message_refs" (
	"channel" text NOT NULL,
	"conversation_id" text NOT NULL,
	"message_id" text NOT NULL,
	"family_id" uuid NOT NULL,
	"exchange_id" uuid,
	"quiet_event_id" uuid,
	"member_id" uuid,
	"local_date" date,
	"purpose" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "message_refs_pkey" PRIMARY KEY("channel","conversation_id","message_id"),
	CONSTRAINT "message_refs_channel_check" CHECK ("channel" in ('line', 'whatsapp', 'telegram', 'voice', 'app', 'device')),
	CONSTRAINT "message_refs_purpose_check" CHECK ("purpose" in ('arrival', 'repeat', 'turn_prompt', 'answer_post', 'quiet_notice', 'consent', 'ask_confirmation'))
);

CREATE TABLE "metrics_daily" (
	"day" date NOT NULL,
	"family_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"delivered" integer DEFAULT 0 NOT NULL,
	"answered" integer DEFAULT 0 NOT NULL,
	"answer_kind" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"latency_min" integer,
	"replies" integer DEFAULT 0 NOT NULL,
	"read_back" boolean,
	"quiet_notice" boolean DEFAULT false NOT NULL,
	"quiet_outcome" text,
	"away" boolean DEFAULT false NOT NULL,
	"quiet_day" boolean DEFAULT false NOT NULL,
	CONSTRAINT "metrics_daily_pkey" PRIMARY KEY("day","member_id")
);

CREATE TABLE "nearby_contacts" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"family_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"name" text NOT NULL,
	"relation" text,
	"phone" text,
	"channel" text,
	"external_id" text,
	"invite_token_hash" text,
	"invited_by" uuid,
	"consent_requested_at" timestamp with time zone,
	"consented_at" timestamp with time zone,
	"declined_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "nearby_contacts_invite_token_hash_key" UNIQUE("invite_token_hash"),
	CONSTRAINT "nearby_contacts_channel_check" CHECK ("channel" in ('line', 'whatsapp', 'telegram', 'sms')),
	CONSTRAINT "nearby_contacts_reach_consented_check" CHECK (("phone" is not null or "external_id" is not null) = ("consented_at" is not null and "declined_at" is null)),
	CONSTRAINT "nearby_contacts_external_channel_check" CHECK ("external_id" is null or "channel" in ('telegram', 'line'))
);

CREATE TABLE "onboarding_sessions" (
	"channel" text NOT NULL,
	"conversation_id" text NOT NULL,
	"external_user_id" text NOT NULL,
	"step" text NOT NULL,
	"data" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "onboarding_sessions_pkey" PRIMARY KEY("channel","conversation_id"),
	CONSTRAINT "onboarding_sessions_channel_check" CHECK ("channel" in ('line', 'whatsapp', 'telegram', 'voice', 'app', 'device'))
);

CREATE TABLE "outbound" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"member_id" uuid NOT NULL,
	"exchange_id" uuid,
	"kind" text NOT NULL,
	"channel" text NOT NULL,
	"conversation_id" text NOT NULL,
	"local_day" date NOT NULL,
	"idempotency_key" text NOT NULL,
	"actor_id" uuid,
	"payload" jsonb NOT NULL,
	"status" text DEFAULT 'queued' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"external_id" text,
	"error" text,
	"queued_at" timestamp with time zone DEFAULT now() NOT NULL,
	"sent_at" timestamp with time zone,
	"effects_at" timestamp with time zone,
	CONSTRAINT "outbound_idempotency_key_key" UNIQUE("idempotency_key"),
	CONSTRAINT "outbound_kind_check" CHECK ("kind" in ('conversation', 'arrival', 'repeat', 'turn_prompt', 'answer_receipt', 'answer_post', 'quiet_notice', 'quiet_resolved', 'weekly_read', 'ack', 'nearby_ask', 'nearby_auto_ask', 'flag', 'consent', 'onboarding', 'system')),
	CONSTRAINT "outbound_channel_check" CHECK ("channel" in ('line', 'whatsapp', 'telegram', 'voice', 'app', 'device')),
	CONSTRAINT "outbound_status_check" CHECK ("status" in ('queued', 'sent', 'failed', 'dropped')),
	CONSTRAINT "outbound_nearby_ask_actor_check" CHECK ("kind" <> 'nearby_ask' or "actor_id" is not null)
);

CREATE TABLE "photo_box" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"family_id" uuid NOT NULL,
	"media_id" uuid NOT NULL,
	"era" text NOT NULL,
	"caption" text,
	"question" text,
	"added_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "photo_box_media_id_key" UNIQUE("media_id"),
	CONSTRAINT "photo_box_era_check" CHECK ("era" in ('new', 'old'))
);

CREATE TABLE "photo_box_uses" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"exchange_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"box_id" uuid,
	"local_day" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "pilot_families" (
	"family_id" uuid PRIMARY KEY NOT NULL,
	"approved_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "pilot_roster" (
	"telegram_user_id" text PRIMARY KEY NOT NULL,
	"added_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pilot_roster_telegram_user_id_check" CHECK ("pilot_roster"."telegram_user_id" ~ '^[1-9][0-9]{0,12}$')
);

CREATE TABLE "push_devices" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"user_id" uuid NOT NULL,
	"installation_id" uuid NOT NULL,
	"token" text NOT NULL,
	"platform" text NOT NULL,
	"permission" text NOT NULL,
	"quiet_channel_blocked" boolean DEFAULT false NOT NULL,
	"registered_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "push_devices_installation_id_key" UNIQUE("installation_id"),
	CONSTRAINT "push_devices_token_key" UNIQUE("token"),
	CONSTRAINT "push_devices_platform_check" CHECK ("platform" in ('ios', 'android')),
	CONSTRAINT "push_devices_permission_check" CHECK ("permission" in ('granted', 'denied', 'provisional'))
);

CREATE TABLE "push_tickets" (
	"id" text PRIMARY KEY NOT NULL,
	"device_id" uuid NOT NULL,
	"token_sha256" text NOT NULL,
	"outbound_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "push_tickets_token_sha256_check" CHECK ("token_sha256" ~ '^[0-9a-f]{64}$')
);

CREATE TABLE "question_profiles" (
	"family_id" uuid NOT NULL,
	"author_id" uuid NOT NULL,
	"recipient_id" uuid NOT NULL,
	"owner_user_id" uuid NOT NULL,
	"revision" uuid DEFAULT uuidv7() NOT NULL,
	"data" jsonb,
	"notice_version" text NOT NULL,
	"changed_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "question_profiles_pkey" PRIMARY KEY("family_id","author_id","recipient_id"),
	CONSTRAINT "question_profiles_distinct_people" CHECK ("question_profiles"."author_id" <> "question_profiles"."recipient_id"),
	CONSTRAINT "question_profiles_bounded_retention" CHECK ("question_profiles"."expires_at" > "question_profiles"."changed_at" and "question_profiles"."expires_at" <= "question_profiles"."changed_at" + interval '720 hours'),
	CONSTRAINT "question_profiles_data_object" CHECK ("question_profiles"."data" is null or jsonb_typeof("question_profiles"."data") = 'object')
);

CREATE TABLE "quiet_events" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"exchange_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"opened_at" timestamp with time zone DEFAULT now() NOT NULL,
	"notice_in_app_at" timestamp with time zone,
	"notice_push_at" timestamp with time zone,
	"last_notified_at" timestamp with time zone,
	"notify_count" integer DEFAULT 0 NOT NULL,
	"notified_member_ids" uuid[] DEFAULT '{}' NOT NULL,
	"wait_until" timestamp with time zone,
	"ask_to_check" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"resolved_at" timestamp with time zone,
	"outcome" text,
	"resolved_by" uuid,
	"useful" boolean,
	CONSTRAINT "quiet_events_exchange_id_key" UNIQUE("exchange_id"),
	CONSTRAINT "quiet_events_outcome_check" CHECK ("outcome" in ('answered_late', 'away', 'fine_known', 'true_concern', 'unknown'))
);

CREATE TABLE "recipes" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"family_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"title" text NOT NULL,
	"card" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"exchange_ids" uuid[] DEFAULT '{}' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "recipes_status_check" CHECK ("status" in ('draft', 'confirmed'))
);

CREATE TABLE "reminders" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"family_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"about_member_id" uuid NOT NULL,
	"text" text NOT NULL,
	"due_date" date NOT NULL,
	"fact_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"done_at" timestamp with time zone
);

CREATE TABLE "replies" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"exchange_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"text" text,
	"media_id" uuid,
	"channel" text NOT NULL,
	"external_id" text,
	"reacted_message_ids" text[] DEFAULT '{}' NOT NULL,
	"to_recipient" boolean DEFAULT true NOT NULL,
	"read_back_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "replies_kind_check" CHECK ("kind" in ('heart', 'laugh', 'hug', 'text', 'voice', 'photo')),
	CONSTRAINT "replies_channel_check" CHECK ("channel" in ('line', 'whatsapp', 'telegram', 'voice', 'app', 'device'))
);

CREATE TABLE "stories" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"family_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"exchange_id" uuid,
	"question" text NOT NULL,
	"asked_by" uuid,
	"transcript" text,
	"media_id" uuid,
	"kept" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "story_questions" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"lang" text NOT NULL,
	"ordinal" integer NOT NULL,
	"text" text NOT NULL,
	"theme" text NOT NULL
);

CREATE TABLE "subscriptions" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"family_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"payer_user_id" uuid,
	"provider" text NOT NULL,
	"external_id" text,
	"status" text NOT NULL,
	"plan_interval" text,
	"currency" text,
	"price_cents" integer,
	"trial_ends_at" timestamp with time zone,
	"current_period_end" timestamp with time zone,
	"grace_until" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "subscriptions_member_id_key" UNIQUE("member_id"),
	CONSTRAINT "subscriptions_provider_check" CHECK ("provider" in ('trial', 'stripe', 'revenuecat', 'manual')),
	CONSTRAINT "subscriptions_status_check" CHECK ("status" in ('trial', 'active', 'grace', 'lapsed', 'cancelled')),
	CONSTRAINT "subscriptions_plan_interval_check" CHECK ("plan_interval" in ('month', 'year'))
);

CREATE TABLE "suggestions" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"family_id" uuid NOT NULL,
	"for_member_id" uuid,
	"about_member_id" uuid NOT NULL,
	"local_day" date NOT NULL,
	"bank_id" text NOT NULL,
	"type" text NOT NULL,
	"text" text NOT NULL,
	"lang" text,
	"source" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"prompt_version" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"used_at" timestamp with time zone,
	CONSTRAINT "suggestions_type_check" CHECK ("type" in ('question', 'photo_choice', 'voice_note', 'word', 'story', 'recipe', 'memory_photo', 'vote', 'hello')),
	CONSTRAINT "suggestions_lang_check" CHECK ("lang" in ('en', 'zh-TW', 'ja', 'de', 'hi', 'ru'))
);

CREATE TABLE "translations" (
	"object_type" text NOT NULL,
	"object_id" uuid NOT NULL,
	"lang" text NOT NULL,
	"text" text NOT NULL,
	"provider" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "translations_pkey" PRIMARY KEY("object_type","object_id","lang"),
	CONSTRAINT "translations_object_type_check" CHECK ("object_type" in ('exchange', 'answer', 'reply', 'story', 'weekly_read', 'recipe'))
);

CREATE TABLE "turns" (
	"family_id" uuid NOT NULL,
	"local_day" date NOT NULL,
	"recipient_id" uuid NOT NULL,
	"holder_id" uuid,
	"prompted_at" timestamp with time zone,
	"prompt_message_id" text,
	"acted_at" timestamp with time zone,
	CONSTRAINT "turns_pkey" PRIMARY KEY("family_id","local_day","recipient_id")
);

CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"auth_subject" text,
	"deleted_auth_subject_hash" text,
	"email" text,
	"phone" text,
	"display_name" text NOT NULL,
	"language" text DEFAULT 'en' NOT NULL,
	"tz" text DEFAULT 'UTC' NOT NULL,
	"one_moment_a_day" boolean DEFAULT true NOT NULL,
	"reply_notifications" boolean DEFAULT true NOT NULL,
	"turn_reminders" boolean DEFAULT true NOT NULL,
	"privacy_acceptance" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "users_auth_subject_key" UNIQUE("auth_subject"),
	CONSTRAINT "users_deleted_auth_subject_hash_key" UNIQUE("deleted_auth_subject_hash"),
	CONSTRAINT "users_email_key" UNIQUE("email"),
	CONSTRAINT "users_phone_key" UNIQUE("phone"),
	CONSTRAINT "users_language_check" CHECK ("language" in ('en', 'zh-TW', 'ja', 'de', 'hi', 'ru'))
);

CREATE TABLE "waitlist_signups" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"email" text NOT NULL,
	"language" text NOT NULL,
	"role" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "waitlist_signups_email_key" UNIQUE("email"),
	CONSTRAINT "waitlist_signups_email_check" CHECK ("waitlist_signups"."email" = lower("waitlist_signups"."email") and length("waitlist_signups"."email") <= 254),
	CONSTRAINT "waitlist_signups_language_check" CHECK ("language" in ('en', 'zh-TW')),
	CONSTRAINT "waitlist_signups_role_check" CHECK ("waitlist_signups"."role" is null or "role" in ('organiser', 'parent', 'other'))
);

CREATE TABLE "weekly_reads" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"family_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"week_start" date NOT NULL,
	"lines" jsonb NOT NULL,
	"suggestion" text,
	"stats" jsonb NOT NULL,
	"prompt_version" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"sent_lines" jsonb,
	"sent_suggestion" text,
	"sent_at" timestamp with time zone,
	CONSTRAINT "weekly_reads_member_id_week_start_key" UNIQUE("member_id","week_start"),
	CONSTRAINT "weekly_reads_sent_lines_sent_suggestion_sent_at_check" CHECK (("sent_lines" is null) = ("sent_at" is null) and ("sent_suggestion" is null) = ("sent_at" is null))
);

CREATE TABLE "weekly_support_permissions" (
	"member_id" uuid PRIMARY KEY NOT NULL,
	"family_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"revision" uuid NOT NULL,
	"owner_revision" uuid NOT NULL,
	"version" text NOT NULL,
	"notice_version" text NOT NULL,
	"text_sha256" text NOT NULL,
	"state" text NOT NULL,
	"audience" jsonb NOT NULL,
	"given_at" timestamp with time zone NOT NULL,
	CONSTRAINT "weekly_support_permissions_state_check" CHECK ("weekly_support_permissions"."state" in ('yes', 'no', 'withdrawn'))
);

CREATE TABLE "weekly_support_presentations" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"family_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"owner_revision" uuid NOT NULL,
	"text_sha256" text NOT NULL,
	"permission_revision" uuid,
	"audience" jsonb NOT NULL,
	"issued_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone
);

CREATE TABLE "weekly_support_selections" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"family_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"answer_id" uuid NOT NULL,
	"permission_revision" uuid NOT NULL,
	"source_digest" text NOT NULL,
	"template_version" text NOT NULL,
	"kind" text NOT NULL,
	"reviewer_id" uuid NOT NULL,
	"reviewer_revision" uuid NOT NULL,
	"reviewed_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "weekly_support_member_answer_key" UNIQUE("member_id","answer_id"),
	CONSTRAINT "weekly_support_selections_kind_check" CHECK ("weekly_support_selections"."kind" in ('shared_interest', 'company', 'practical_help'))
);

ALTER TABLE "account_link_challenges" ADD CONSTRAINT "account_link_challenges_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "account_link_challenges" ADD CONSTRAINT "account_link_challenges_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "account_link_challenges" ADD CONSTRAINT "account_link_challenges_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "account_link_challenges" ADD CONSTRAINT "account_link_challenges_channel_link_id_channel_links_id_fk" FOREIGN KEY ("channel_link_id") REFERENCES "public"."channel_links"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "ai_calls" ADD CONSTRAINT "ai_calls_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "ai_calls" ADD CONSTRAINT "ai_calls_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "answers" ADD CONSTRAINT "answers_exchange_id_exchanges_id_fk" FOREIGN KEY ("exchange_id") REFERENCES "public"."exchanges"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "answers" ADD CONSTRAINT "answers_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "answers" ADD CONSTRAINT "answers_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "api_request_receipts" ADD CONSTRAINT "api_request_receipts_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "api_request_receipts" ADD CONSTRAINT "api_request_receipts_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "away_periods" ADD CONSTRAINT "away_periods_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "away_periods" ADD CONSTRAINT "away_periods_set_by_members_id_fk" FOREIGN KEY ("set_by") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "book_entries" ADD CONSTRAINT "book_entries_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "book_entries" ADD CONSTRAINT "book_entries_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "book_entries" ADD CONSTRAINT "book_entries_exchange_id_exchanges_id_fk" FOREIGN KEY ("exchange_id") REFERENCES "public"."exchanges"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "book_entries" ADD CONSTRAINT "book_entries_kept_by_members_id_fk" FOREIGN KEY ("kept_by") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "book_entries" ADD CONSTRAINT "book_entries_removed_by_members_id_fk" FOREIGN KEY ("removed_by") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "care_needs" ADD CONSTRAINT "care_needs_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "care_needs" ADD CONSTRAINT "care_needs_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "care_needs" ADD CONSTRAINT "care_needs_answer_id_answers_id_fk" FOREIGN KEY ("answer_id") REFERENCES "public"."answers"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "care_needs" ADD CONSTRAINT "care_needs_opened_by_members_id_fk" FOREIGN KEY ("opened_by") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "care_needs" ADD CONSTRAINT "care_needs_passed_by_members_id_fk" FOREIGN KEY ("passed_by") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "care_needs" ADD CONSTRAINT "care_needs_handled_by_members_id_fk" FOREIGN KEY ("handled_by") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "channel_links" ADD CONSTRAINT "channel_links_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "chips" ADD CONSTRAINT "chips_exchange_id_exchanges_id_fk" FOREIGN KEY ("exchange_id") REFERENCES "public"."exchanges"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "consents" ADD CONSTRAINT "consents_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "consents" ADD CONSTRAINT "consents_contact_id_nearby_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."nearby_contacts"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "exchanges" ADD CONSTRAINT "exchanges_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "exchanges" ADD CONSTRAINT "exchanges_recipient_id_members_id_fk" FOREIGN KEY ("recipient_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "exchanges" ADD CONSTRAINT "exchanges_asker_id_members_id_fk" FOREIGN KEY ("asker_id") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "exchanges" ADD CONSTRAINT "exchanges_voice_hello_id_media_id_fk" FOREIGN KEY ("voice_hello_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "families" ADD CONSTRAINT "families_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "family_channels" ADD CONSTRAINT "family_channels_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "family_channels" ADD CONSTRAINT "family_channels_linked_by_member_id_members_id_fk" FOREIGN KEY ("linked_by_member_id") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "invites" ADD CONSTRAINT "invites_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "invites" ADD CONSTRAINT "invites_invited_by_members_id_fk" FOREIGN KEY ("invited_by") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "invites" ADD CONSTRAINT "invites_for_member_id_members_id_fk" FOREIGN KEY ("for_member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "invites" ADD CONSTRAINT "invites_accepted_by_members_id_fk" FOREIGN KEY ("accepted_by") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "keep_suggestions" ADD CONSTRAINT "keep_suggestions_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "keep_suggestions" ADD CONSTRAINT "keep_suggestions_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "keep_suggestions" ADD CONSTRAINT "keep_suggestions_exchange_id_exchanges_id_fk" FOREIGN KEY ("exchange_id") REFERENCES "public"."exchanges"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "keep_suggestions" ADD CONSTRAINT "keep_suggestions_answer_id_answers_id_fk" FOREIGN KEY ("answer_id") REFERENCES "public"."answers"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "keep_suggestions" ADD CONSTRAINT "keep_suggestions_dismissed_by_members_id_fk" FOREIGN KEY ("dismissed_by") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "media" ADD CONSTRAINT "media_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "media" ADD CONSTRAINT "media_uploaded_by_members_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "members" ADD CONSTRAINT "members_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "members" ADD CONSTRAINT "members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "members" ADD CONSTRAINT "members_care_asked_by_members_id_fk" FOREIGN KEY ("care_asked_by") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "members" ADD CONSTRAINT "members_suggestions_signed_by_members_id_fk" FOREIGN KEY ("suggestions_signed_by") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "memory_candidates" ADD CONSTRAINT "memory_candidates_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "memory_candidates" ADD CONSTRAINT "memory_candidates_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "memory_candidates" ADD CONSTRAINT "memory_candidates_source_answer_id_answers_id_fk" FOREIGN KEY ("source_answer_id") REFERENCES "public"."answers"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "memory_candidates" ADD CONSTRAINT "memory_candidates_consent_id_consents_id_fk" FOREIGN KEY ("consent_id") REFERENCES "public"."consents"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "memory_facts" ADD CONSTRAINT "memory_facts_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "memory_facts" ADD CONSTRAINT "memory_facts_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "memory_facts" ADD CONSTRAINT "memory_facts_source_answer_id_answers_id_fk" FOREIGN KEY ("source_answer_id") REFERENCES "public"."answers"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "memory_keeps" ADD CONSTRAINT "memory_keeps_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "memory_keeps" ADD CONSTRAINT "memory_keeps_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "memory_keeps" ADD CONSTRAINT "memory_keeps_candidate_id_memory_candidates_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "public"."memory_candidates"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "memory_keeps" ADD CONSTRAINT "memory_keeps_source_answer_id_answers_id_fk" FOREIGN KEY ("source_answer_id") REFERENCES "public"."answers"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "memory_keeps" ADD CONSTRAINT "memory_keeps_discovery_consent_id_consents_id_fk" FOREIGN KEY ("discovery_consent_id") REFERENCES "public"."consents"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "memory_keeps" ADD CONSTRAINT "memory_keeps_keep_consent_id_consents_id_fk" FOREIGN KEY ("keep_consent_id") REFERENCES "public"."consents"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "memory_permission_presentations" ADD CONSTRAINT "memory_permission_presentations_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "memory_permission_presentations" ADD CONSTRAINT "memory_permission_presentations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "memory_shares" ADD CONSTRAINT "memory_shares_keep_id_memory_keeps_id_fk" FOREIGN KEY ("keep_id") REFERENCES "public"."memory_keeps"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "memory_shares" ADD CONSTRAINT "memory_shares_recipient_member_id_members_id_fk" FOREIGN KEY ("recipient_member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "memory_shares" ADD CONSTRAINT "memory_shares_recipient_user_id_users_id_fk" FOREIGN KEY ("recipient_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "memory_shares" ADD CONSTRAINT "memory_shares_presentation_id_memory_sharing_presentations_id_fk" FOREIGN KEY ("presentation_id") REFERENCES "public"."memory_sharing_presentations"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "memory_sharing_presentations" ADD CONSTRAINT "memory_sharing_presentations_keep_id_memory_keeps_id_fk" FOREIGN KEY ("keep_id") REFERENCES "public"."memory_keeps"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "memory_sharing_presentations" ADD CONSTRAINT "memory_sharing_presentations_owner_user_id_users_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "memory_stories" ADD CONSTRAINT "memory_stories_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "memory_stories" ADD CONSTRAINT "memory_stories_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "memory_stories" ADD CONSTRAINT "memory_stories_title_answer_id_answers_id_fk" FOREIGN KEY ("title_answer_id") REFERENCES "public"."answers"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "memory_story_moments" ADD CONSTRAINT "memory_story_moments_story_id_memory_stories_id_fk" FOREIGN KEY ("story_id") REFERENCES "public"."memory_stories"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "memory_story_moments" ADD CONSTRAINT "memory_story_moments_exchange_id_exchanges_id_fk" FOREIGN KEY ("exchange_id") REFERENCES "public"."exchanges"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "message_refs" ADD CONSTRAINT "message_refs_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "message_refs" ADD CONSTRAINT "message_refs_exchange_id_exchanges_id_fk" FOREIGN KEY ("exchange_id") REFERENCES "public"."exchanges"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "message_refs" ADD CONSTRAINT "message_refs_quiet_event_id_quiet_events_id_fk" FOREIGN KEY ("quiet_event_id") REFERENCES "public"."quiet_events"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "message_refs" ADD CONSTRAINT "message_refs_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "nearby_contacts" ADD CONSTRAINT "nearby_contacts_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "nearby_contacts" ADD CONSTRAINT "nearby_contacts_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "nearby_contacts" ADD CONSTRAINT "nearby_contacts_invited_by_members_id_fk" FOREIGN KEY ("invited_by") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "outbound" ADD CONSTRAINT "outbound_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "outbound" ADD CONSTRAINT "outbound_exchange_id_exchanges_id_fk" FOREIGN KEY ("exchange_id") REFERENCES "public"."exchanges"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "outbound" ADD CONSTRAINT "outbound_actor_id_members_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "photo_box" ADD CONSTRAINT "photo_box_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "photo_box" ADD CONSTRAINT "photo_box_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "photo_box" ADD CONSTRAINT "photo_box_added_by_members_id_fk" FOREIGN KEY ("added_by") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "photo_box_uses" ADD CONSTRAINT "photo_box_uses_exchange_id_exchanges_id_fk" FOREIGN KEY ("exchange_id") REFERENCES "public"."exchanges"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "photo_box_uses" ADD CONSTRAINT "photo_box_uses_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "photo_box_uses" ADD CONSTRAINT "photo_box_uses_box_id_photo_box_id_fk" FOREIGN KEY ("box_id") REFERENCES "public"."photo_box"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "pilot_families" ADD CONSTRAINT "pilot_families_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "push_devices" ADD CONSTRAINT "push_devices_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "push_tickets" ADD CONSTRAINT "push_tickets_device_id_push_devices_id_fk" FOREIGN KEY ("device_id") REFERENCES "public"."push_devices"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "push_tickets" ADD CONSTRAINT "push_tickets_outbound_id_outbound_id_fk" FOREIGN KEY ("outbound_id") REFERENCES "public"."outbound"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "question_profiles" ADD CONSTRAINT "question_profiles_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "question_profiles" ADD CONSTRAINT "question_profiles_author_id_members_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "question_profiles" ADD CONSTRAINT "question_profiles_recipient_id_members_id_fk" FOREIGN KEY ("recipient_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "question_profiles" ADD CONSTRAINT "question_profiles_owner_user_id_users_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "quiet_events" ADD CONSTRAINT "quiet_events_exchange_id_exchanges_id_fk" FOREIGN KEY ("exchange_id") REFERENCES "public"."exchanges"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "quiet_events" ADD CONSTRAINT "quiet_events_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "quiet_events" ADD CONSTRAINT "quiet_events_resolved_by_members_id_fk" FOREIGN KEY ("resolved_by") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "recipes" ADD CONSTRAINT "recipes_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "recipes" ADD CONSTRAINT "recipes_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "reminders" ADD CONSTRAINT "reminders_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "reminders" ADD CONSTRAINT "reminders_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "reminders" ADD CONSTRAINT "reminders_about_member_id_members_id_fk" FOREIGN KEY ("about_member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "reminders" ADD CONSTRAINT "reminders_fact_id_memory_facts_id_fk" FOREIGN KEY ("fact_id") REFERENCES "public"."memory_facts"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "replies" ADD CONSTRAINT "replies_exchange_id_exchanges_id_fk" FOREIGN KEY ("exchange_id") REFERENCES "public"."exchanges"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "replies" ADD CONSTRAINT "replies_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "replies" ADD CONSTRAINT "replies_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "stories" ADD CONSTRAINT "stories_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "stories" ADD CONSTRAINT "stories_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "stories" ADD CONSTRAINT "stories_exchange_id_exchanges_id_fk" FOREIGN KEY ("exchange_id") REFERENCES "public"."exchanges"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "stories" ADD CONSTRAINT "stories_asked_by_members_id_fk" FOREIGN KEY ("asked_by") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "stories" ADD CONSTRAINT "stories_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_payer_user_id_users_id_fk" FOREIGN KEY ("payer_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "suggestions" ADD CONSTRAINT "suggestions_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "suggestions" ADD CONSTRAINT "suggestions_for_member_id_members_id_fk" FOREIGN KEY ("for_member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "suggestions" ADD CONSTRAINT "suggestions_about_member_id_members_id_fk" FOREIGN KEY ("about_member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "turns" ADD CONSTRAINT "turns_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "turns" ADD CONSTRAINT "turns_recipient_id_members_id_fk" FOREIGN KEY ("recipient_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "turns" ADD CONSTRAINT "turns_holder_id_members_id_fk" FOREIGN KEY ("holder_id") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "weekly_reads" ADD CONSTRAINT "weekly_reads_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "weekly_reads" ADD CONSTRAINT "weekly_reads_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "weekly_support_permissions" ADD CONSTRAINT "weekly_support_permissions_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "weekly_support_permissions" ADD CONSTRAINT "weekly_support_permissions_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "weekly_support_permissions" ADD CONSTRAINT "weekly_support_permissions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "weekly_support_presentations" ADD CONSTRAINT "weekly_support_presentations_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "weekly_support_presentations" ADD CONSTRAINT "weekly_support_presentations_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "weekly_support_presentations" ADD CONSTRAINT "weekly_support_presentations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "weekly_support_selections" ADD CONSTRAINT "weekly_support_selections_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "weekly_support_selections" ADD CONSTRAINT "weekly_support_selections_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "weekly_support_selections" ADD CONSTRAINT "weekly_support_selections_answer_id_answers_id_fk" FOREIGN KEY ("answer_id") REFERENCES "public"."answers"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "weekly_support_selections" ADD CONSTRAINT "weekly_support_selections_reviewer_id_members_id_fk" FOREIGN KEY ("reviewer_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;
CREATE INDEX "account_link_challenges_user_idx" ON "account_link_challenges" USING btree ("user_id");
CREATE INDEX "account_link_challenges_expiry_idx" ON "account_link_challenges" USING btree ("expires_at");
CREATE INDEX "account_link_challenges_completed_idx" ON "account_link_challenges" USING btree ("completed_at");
CREATE INDEX "ai_calls_at_idx" ON "ai_calls" USING btree ("at");
CREATE INDEX "answers_exchange_idx" ON "answers" USING btree ("exchange_id");
CREATE INDEX "answers_member_recent_idx" ON "answers" USING btree ("member_id","received_at" DESC NULLS FIRST);
CREATE INDEX "api_request_receipts_expiry_idx" ON "api_request_receipts" USING btree ("expires_at");
CREATE INDEX "away_active_idx" ON "away_periods" USING btree ("member_id") WHERE "ended_at" is null;
CREATE INDEX "book_entries_family_idx" ON "book_entries" USING btree ("family_id","kept_at");
CREATE INDEX "care_needs_family_idx" ON "care_needs" USING btree ("family_id","created_at");
CREATE INDEX "care_needs_member_idx" ON "care_needs" USING btree ("member_id");
CREATE INDEX "care_needs_status_idx" ON "care_needs" USING btree ("status","created_at");
CREATE INDEX "care_needs_expiry_idx" ON "care_needs" USING btree ("expires_at");
CREATE INDEX "channel_links_member_idx" ON "channel_links" USING btree ("member_id");
CREATE INDEX "consents_subject_ref_idx" ON "consents" USING btree ("subject_ref");
CREATE INDEX "consents_member_latest_idx" ON "consents" USING btree ("member_id","kind","given_at","id");
CREATE INDEX "consents_kind_withdrawn_idx" ON "consents" USING btree ("kind","withdrawn_at");
CREATE INDEX "dead_letters_failed_at_idx" ON "dead_letters" USING btree ("failed_at");
CREATE INDEX "events_family_at_idx" ON "events" USING btree ("family_id","at");
CREATE INDEX "events_name_at_idx" ON "events" USING btree ("name","at");
CREATE UNIQUE INDEX "exchanges_one_per_day" ON "exchanges" USING btree ("recipient_id","scheduled_for") WHERE "scheduled_for" is not null and "state" <> 'withdrawn';
CREATE INDEX "exchanges_queue_idx" ON "exchanges" USING btree ("recipient_id","when_rule","created_at") WHERE "state" = 'composed';
CREATE INDEX "exchanges_family_recent_idx" ON "exchanges" USING btree ("family_id","scheduled_for" DESC NULLS FIRST);
CREATE UNIQUE INDEX "family_channels_channel_conversation_id_idx" ON "family_channels" USING btree ("channel","conversation_id") WHERE "unlinked_at" is null;
CREATE INDEX "keep_suggestions_family_idx" ON "keep_suggestions" USING btree ("family_id","created_at");
CREATE INDEX "keep_suggestions_answer_idx" ON "keep_suggestions" USING btree ("answer_id");
CREATE INDEX "keep_suggestions_expiry_idx" ON "keep_suggestions" USING btree ("expires_at");
CREATE INDEX "media_expiry_idx" ON "media" USING btree ("expires_at") WHERE "kept" = false;
CREATE UNIQUE INDEX "media_family_id_channel_provider_unique_id_idx" ON "media" USING btree ("family_id","channel","provider_unique_id") WHERE "provider_unique_id" is not null;
CREATE INDEX "members_due_idx" ON "members" USING btree ("next_wake_at") WHERE "status" = 'active';
CREATE INDEX "members_family_idx" ON "members" USING btree ("family_id");
CREATE INDEX "memory_candidates_family_page_idx" ON "memory_candidates" USING btree ("family_id","id");
CREATE INDEX "memory_candidates_member_idx" ON "memory_candidates" USING btree ("member_id");
CREATE INDEX "memory_candidates_consent_idx" ON "memory_candidates" USING btree ("consent_id");
CREATE INDEX "memory_candidates_expiry_idx" ON "memory_candidates" USING btree ("expires_at");
CREATE INDEX "memory_facts_family_idx" ON "memory_facts" USING btree ("family_id","on_date");
CREATE INDEX "memory_facts_answer_idx" ON "memory_facts" USING btree ("source_answer_id");
CREATE INDEX "memory_keeps_family_page_idx" ON "memory_keeps" USING btree ("family_id","id");
CREATE INDEX "memory_keeps_member_idx" ON "memory_keeps" USING btree ("member_id");
CREATE INDEX "memory_keeps_discovery_consent_idx" ON "memory_keeps" USING btree ("discovery_consent_id");
CREATE INDEX "memory_keeps_keep_consent_idx" ON "memory_keeps" USING btree ("keep_consent_id");
CREATE INDEX "memory_keeps_removed_idx" ON "memory_keeps" USING btree ("removed_at");
CREATE INDEX "memory_permission_presentations_member_idx" ON "memory_permission_presentations" USING btree ("member_id");
CREATE INDEX "memory_permission_presentations_user_idx" ON "memory_permission_presentations" USING btree ("user_id");
CREATE INDEX "memory_permission_presentations_expiry_idx" ON "memory_permission_presentations" USING btree ("expires_at");
CREATE INDEX "memory_shares_recipient_idx" ON "memory_shares" USING btree ("recipient_member_id");
CREATE INDEX "memory_shares_user_idx" ON "memory_shares" USING btree ("recipient_user_id");
CREATE INDEX "memory_shares_presentation_idx" ON "memory_shares" USING btree ("presentation_id");
CREATE INDEX "memory_sharing_presentations_keep_idx" ON "memory_sharing_presentations" USING btree ("keep_id");
CREATE INDEX "memory_sharing_presentations_owner_idx" ON "memory_sharing_presentations" USING btree ("owner_user_id");
CREATE INDEX "memory_sharing_presentations_recipients_idx" ON "memory_sharing_presentations" USING gin ("recipient_ids");
CREATE INDEX "memory_sharing_presentations_expiry_idx" ON "memory_sharing_presentations" USING btree ("expires_at");
CREATE INDEX "memory_stories_family_idx" ON "memory_stories" USING btree ("family_id","created_at");
CREATE INDEX "memory_stories_member_idx" ON "memory_stories" USING btree ("member_id");
CREATE INDEX "memory_stories_title_answer_idx" ON "memory_stories" USING btree ("title_answer_id");
CREATE UNIQUE INDEX "nearby_contacts_member_external_idx" ON "nearby_contacts" USING btree ("member_id","external_id") WHERE "external_id" is not null;
CREATE UNIQUE INDEX "outbound_budget_idx" ON "outbound" USING btree ("member_id","local_day","kind") WHERE "kind" in ('arrival', 'repeat', 'turn_prompt', 'weekly_read', 'ack', 'answer_receipt') and "status" <> 'dropped';
CREATE INDEX "outbound_pending_idx" ON "outbound" USING btree ("queued_at") WHERE "status" = 'queued';
CREATE INDEX "photo_box_family_idx" ON "photo_box" USING btree ("family_id","created_at");
CREATE INDEX "photo_box_uses_member_day_idx" ON "photo_box_uses" USING btree ("member_id","local_day");
CREATE INDEX "photo_box_uses_box_idx" ON "photo_box_uses" USING btree ("box_id");
CREATE INDEX "photo_box_uses_exchange_idx" ON "photo_box_uses" USING btree ("exchange_id");
CREATE INDEX "push_devices_user_idx" ON "push_devices" USING btree ("user_id");
CREATE INDEX "push_tickets_created_idx" ON "push_tickets" USING btree ("created_at");
CREATE INDEX "push_tickets_device_idx" ON "push_tickets" USING btree ("device_id");
CREATE INDEX "question_profiles_expiry_idx" ON "question_profiles" USING btree ("expires_at");
CREATE INDEX "question_profiles_recipient_idx" ON "question_profiles" USING btree ("recipient_id");
CREATE INDEX "question_profiles_owner_idx" ON "question_profiles" USING btree ("owner_user_id");
CREATE INDEX "quiet_open_idx" ON "quiet_events" USING btree ("member_id") WHERE "resolved_at" is null;
CREATE UNIQUE INDEX "reminders_one_per_fact" ON "reminders" USING btree ("member_id","fact_id");
CREATE INDEX "reminders_member_idx" ON "reminders" USING btree ("member_id","due_date");
CREATE INDEX "replies_exchange_idx" ON "replies" USING btree ("exchange_id");
CREATE UNIQUE INDEX "replies_channel_external_id_idx" ON "replies" USING btree ("channel","external_id") WHERE "external_id" is not null;
CREATE UNIQUE INDEX "replies_one_reaction_idx" ON "replies" USING btree ("exchange_id","member_id","kind") WHERE "kind" in ('heart', 'laugh', 'hug');
CREATE UNIQUE INDEX "suggestions_one_per_day" ON "suggestions" USING btree ("about_member_id","local_day");
CREATE INDEX "weekly_support_presentations_expiry_idx" ON "weekly_support_presentations" USING btree ("expires_at");
CREATE INDEX "weekly_support_selection_expiry_idx" ON "weekly_support_selections" USING btree ("expires_at");

-- Explicit schema names also support the isolated Worker schema generator.
CREATE OR REPLACE FUNCTION "public"."invalidate_memory_keep_source"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  -- Clearing non-health analysis does not change the chosen words (including existing book trim).
  IF NEW.mentions = '{}'::jsonb
     AND (OLD.mentions -> 'health' IS NULL OR OLD.mentions -> 'health' = '[]'::jsonb)
     AND ROW(NEW.payload, NEW.transcript, NEW.transcript_lang, NEW.member_id, NEW.exchange_id,
             NEW.kind, NEW.received_at, NEW.flag, NEW.words_expired_at)
       IS NOT DISTINCT FROM
         ROW(OLD.payload, OLD.transcript, OLD.transcript_lang, OLD.member_id, OLD.exchange_id,
             OLD.kind, OLD.received_at, OLD.flag, OLD.words_expired_at) THEN
    RETURN NEW;
  END IF;
  -- One narrowly defined retention transition, not permission to replace or erase words by hand.
  IF OLD.words_expired_at IS NULL AND NEW.words_expired_at IS NOT NULL
     AND NEW.words_expired_at >= OLD.received_at + interval '720 hours'
     AND NEW.payload = OLD.payload - ARRAY['text', 'choice']
     AND NEW.transcript IS NULL
     AND NEW.transcript_lang IS NOT DISTINCT FROM OLD.transcript_lang
     AND NEW.member_id = OLD.member_id AND NEW.exchange_id = OLD.exchange_id
     AND NEW.kind = OLD.kind AND NEW.received_at = OLD.received_at
     AND NEW.flag = OLD.flag AND NEW.mentions = '{}'::jsonb THEN
    RETURN NEW;
  END IF;
  IF NEW.payload IS DISTINCT FROM OLD.payload
     OR NEW.transcript IS DISTINCT FROM OLD.transcript
     OR NEW.transcript_lang IS DISTINCT FROM OLD.transcript_lang
     OR NEW.member_id IS DISTINCT FROM OLD.member_id
     OR NEW.exchange_id IS DISTINCT FROM OLD.exchange_id
     OR NEW.kind IS DISTINCT FROM OLD.kind OR NEW.received_at IS DISTINCT FROM OLD.received_at
     OR NEW.flag IS DISTINCT FROM OLD.flag OR NEW.mentions IS DISTINCT FROM OLD.mentions
     OR NEW.words_expired_at IS DISTINCT FROM OLD.words_expired_at THEN
    DELETE FROM "public"."memory_keeps" WHERE source_answer_id = OLD.id;
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER memory_keep_source_guard BEFORE UPDATE ON "public"."answers"
FOR EACH ROW EXECUTE FUNCTION "public"."invalidate_memory_keep_source"();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION "public"."invalidate_memory_keep_permission"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_TABLE_NAME = 'consents' THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.kind = 'rich_memories' THEN
        -- Serialize a new consent against a keep using the member lock; a later yes is not a revival.
        PERFORM id FROM "public"."members" WHERE id = NEW.member_id FOR UPDATE;
        DELETE FROM "public"."memory_keeps" WHERE member_id = NEW.member_id
          AND discovery_consent_id <> NEW.id;
      END IF;
    ELSIF NEW.answer <> 'yes' OR NEW.withdrawn_at IS NOT NULL OR NEW.subject_deleted_at IS NOT NULL
       OR NEW.kind IS DISTINCT FROM OLD.kind OR NEW.member_id IS DISTINCT FROM OLD.member_id
       OR NEW.text_version IS DISTINCT FROM OLD.text_version OR NEW.given_at IS DISTINCT FROM OLD.given_at THEN
      DELETE FROM "public"."memory_keeps" WHERE removed_at IS NULL
        AND (discovery_consent_id = OLD.id OR keep_consent_id = OLD.id);
    END IF;
  ELSIF TG_TABLE_NAME = 'members' THEN
    IF NEW.left_at IS NOT NULL OR NEW.status NOT IN ('active', 'paused') OR NEW.family_id <> OLD.family_id THEN
      DELETE FROM "public"."memory_keeps" WHERE member_id = OLD.id;
    END IF;
  ELSIF TG_TABLE_NAME = 'families' THEN
    IF NEW.deleted_at IS NOT NULL THEN
      DELETE FROM "public"."memory_keeps" WHERE family_id = OLD.id;
    END IF;
  ELSIF TG_TABLE_NAME = 'exchanges' THEN
    IF NEW.family_id IS DISTINCT FROM OLD.family_id THEN
      DELETE FROM "public"."memory_keeps" WHERE source_answer_id IN
        (SELECT id FROM "public"."answers" WHERE exchange_id = OLD.id);
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER memory_keep_consent_guard AFTER INSERT OR UPDATE ON "public"."consents"
FOR EACH ROW EXECUTE FUNCTION "public"."invalidate_memory_keep_permission"();
--> statement-breakpoint
CREATE TRIGGER memory_keep_member_guard AFTER UPDATE ON "public"."members"
FOR EACH ROW EXECUTE FUNCTION "public"."invalidate_memory_keep_permission"();
--> statement-breakpoint
CREATE TRIGGER memory_keep_family_guard AFTER UPDATE ON "public"."families"
FOR EACH ROW EXECUTE FUNCTION "public"."invalidate_memory_keep_permission"();
--> statement-breakpoint
CREATE TRIGGER memory_keep_exchange_guard AFTER UPDATE OF family_id ON "public"."exchanges"
FOR EACH ROW EXECUTE FUNCTION "public"."invalidate_memory_keep_permission"();

-- No quote/name copies. These guards invalidate both live grants and pending choices.
CREATE OR REPLACE FUNCTION "public"."invalidate_memory_sharing_member"() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  binding_changed boolean;
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM "public"."memory_sharing_presentations" WHERE recipient_ids @> ARRAY[OLD.id];
    RETURN OLD;
  END IF;
  binding_changed := NEW.user_id IS DISTINCT FROM OLD.user_id
    OR NEW.family_id IS DISTINCT FROM OLD.family_id
    OR NEW.left_at IS DISTINCT FROM OLD.left_at
    OR (NEW.status IN ('active', 'paused')) IS DISTINCT FROM (OLD.status IN ('active', 'paused'))
    OR NEW.memory_membership_revision IS DISTINCT FROM OLD.memory_membership_revision;
  IF binding_changed THEN
    NEW.memory_membership_revision := uuidv7();
    DELETE FROM "public"."memory_sharing_presentations" WHERE recipient_ids @> ARRAY[OLD.id];
    DELETE FROM "public"."memory_shares" WHERE recipient_member_id = OLD.id;
    -- A replacement account must not inherit the author's private kept words or shared choices.
    DELETE FROM "public"."memory_keeps" WHERE member_id = OLD.id;
  ELSIF NEW.display_name IS DISTINCT FROM OLD.display_name THEN
    DELETE FROM "public"."memory_sharing_presentations" WHERE recipient_ids @> ARRAY[OLD.id]
      AND consumed_at IS NULL;
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER memory_sharing_member_guard BEFORE UPDATE OR DELETE ON "public"."members"
FOR EACH ROW EXECUTE FUNCTION "public"."invalidate_memory_sharing_member"();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION "public"."invalidate_memory_sharing_user"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.auth_subject IS DISTINCT FROM OLD.auth_subject OR NEW.deleted_at IS DISTINCT FROM OLD.deleted_at THEN
    -- Do not update member rows before account deletion takes its ordered organiser locks.
    -- Sharing locks the bound user rows first, so a concurrent share cannot survive this purge.
    DELETE FROM "public"."memory_sharing_presentations" WHERE owner_user_id = OLD.id
      OR recipient_ids && ARRAY(SELECT id FROM "public"."members" WHERE user_id = OLD.id);
    DELETE FROM "public"."memory_shares" WHERE recipient_user_id = OLD.id;
    DELETE FROM "public"."memory_keeps" WHERE member_id IN
      (SELECT id FROM "public"."members" WHERE user_id = OLD.id);
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER memory_sharing_user_guard BEFORE UPDATE OF auth_subject, deleted_at ON "public"."users"
FOR EACH ROW EXECUTE FUNCTION "public"."invalidate_memory_sharing_user"();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION "public"."invalidate_memory_sharing_keep"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.removed_at IS NOT NULL OR NEW.sharing_revision IS DISTINCT FROM OLD.sharing_revision THEN
    DELETE FROM "public"."memory_sharing_presentations" WHERE keep_id = OLD.id;
    DELETE FROM "public"."memory_shares" WHERE keep_id = OLD.id;
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER memory_sharing_keep_guard BEFORE UPDATE OF removed_at, sharing_revision ON "public"."memory_keeps"
FOR EACH ROW EXECUTE FUNCTION "public"."invalidate_memory_sharing_keep"();

-- Scope and lifecycle guards for optional, private question drafting profiles.
CREATE FUNCTION question_profiles_check_scope() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM members a
    JOIN members r ON r.id = NEW.recipient_id AND r.family_id = a.family_id
    JOIN families f ON f.id = a.family_id AND f.deleted_at IS NULL
    JOIN users u ON u.id = a.user_id AND u.deleted_at IS NULL
    WHERE a.id = NEW.author_id AND a.family_id = NEW.family_id AND u.id = NEW.owner_user_id
      AND a.left_at IS NULL AND a.status IN ('active', 'paused')
      AND (r.user_id IS NULL OR EXISTS (SELECT 1 FROM users ru WHERE ru.id = r.user_id AND ru.deleted_at IS NULL))
      AND (NEW.data IS NULL OR (a.status = 'active' AND r.status = 'active' AND r.left_at IS NULL
        AND r.light_on AND r.light_consented_at IS NOT NULL))
  ) THEN
    RAISE EXCEPTION 'Question profile scope is invalid' USING ERRCODE = '23514', CONSTRAINT = 'question_profiles_scope';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER question_profiles_scope_guard BEFORE INSERT OR UPDATE ON question_profiles
FOR EACH ROW EXECUTE FUNCTION question_profiles_check_scope();
--> statement-breakpoint
CREATE FUNCTION question_profiles_member_changed() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.family_id IS DISTINCT FROM OLD.family_id OR NEW.user_id IS DISTINCT FROM OLD.user_id
    OR NEW.left_at IS NOT NULL OR NEW.status IN ('left', 'deceased')
    OR (OLD.light_on AND NOT NEW.light_on)
    OR NEW.light_consented_at IS DISTINCT FROM OLD.light_consented_at THEN
    DELETE FROM question_profiles WHERE author_id = OLD.id OR recipient_id = OLD.id;
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER question_profiles_member_cleanup AFTER UPDATE OF family_id, user_id, left_at, status, light_on, light_consented_at ON members
FOR EACH ROW EXECUTE FUNCTION question_profiles_member_changed();
--> statement-breakpoint
CREATE FUNCTION question_profiles_account_changed() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.deleted_at IS NOT NULL OR NEW.auth_subject IS DISTINCT FROM OLD.auth_subject THEN
    DELETE FROM question_profiles WHERE owner_user_id = OLD.id
      OR author_id IN (SELECT id FROM members WHERE user_id = OLD.id)
      OR recipient_id IN (SELECT id FROM members WHERE user_id = OLD.id);
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER question_profiles_account_cleanup AFTER UPDATE OF deleted_at, auth_subject ON users
FOR EACH ROW EXECUTE FUNCTION question_profiles_account_changed();
--> statement-breakpoint
CREATE FUNCTION question_profiles_family_changed() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.deleted_at IS NOT NULL THEN DELETE FROM question_profiles WHERE family_id = OLD.id; END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER question_profiles_family_cleanup AFTER UPDATE OF deleted_at ON families
FOR EACH ROW EXECUTE FUNCTION question_profiles_family_changed();
