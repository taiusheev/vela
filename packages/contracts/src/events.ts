/**
 * Append-only product and operational events (spec §18). Events carry kinds, types, durations,
 * and outcomes: never message content, transcripts, or names.
 */
import { z } from "zod";

export const EVENT_NAMES = [
  // lifecycle
  "family_created",
  "member_joined",
  "account_linked",
  "invite_accepted",
  /** The founder created a new invite for a family on the admin page (`create_invite`). */
  "invite_created",
  "consent_given",
  "consent_declined",
  "stop_said",
  "start_said",
  /** A member became `left`: they left the family group, or the founder marked them left. */
  "member_left",
  /** An organiser or the kept-light member left the family group; their membership is unchanged. */
  "member_left_group",
  "member_marked_deceased",
  /** Someone unsent a message Vela stored (LINE, 05-line-flows D6); its words and file are gone. */
  "message_unsent",
  "family_deletion_requested",
  /** Her phone was set up for the parent surface by an organiser, or taken off it (ADR-35). */
  "device_set_up",
  "device_removed",
  // the exchange
  "ask_composed",
  "ask_withdrawn",
  "exchange_prepared",
  "arrival_delivered",
  "arrival_delivery_failed",
  "arrival_seen",
  "answer_recorded",
  "reply_posted",
  "readback_delivered",
  "readback_played",
  "repeat_sent",
  "turn_prompt_sent",
  // the light
  "quiet_notice_sent",
  "quiet_notice_resolved",
  "ask_to_check_sent",
  "away_set",
  "away_ended",
  "flag_raised",
  "nearby_contact_added",
  "nearby_contact_removed",
  "weekly_read_drafted",
  "weekly_read_sent",
  "weekly_read_opened",
  "story_saved",
  /**
   * Care (ADR-63), counted without words: props carry the need's kind and, for a review or an
   * action, its outcome. `care_need_noticed` when the model's need passed code's checks;
   * `care_need_reviewed` when the founder approved (edited or not) or dropped it;
   * `care_need_action` when a family member acted on the card or she said "no need".
   */
  "care_need_noticed",
  "care_need_reviewed",
  "care_need_action",
  // plans
  "trial_started",
  "plan_started",
  "plan_lapsed",
  // operations
  "scheduler_missed",
  "scheduler_tick",
  "gateway_dropped",
  "retention_deleted",
  /** The founder opened a family's records on the admin page (`admin_access_log` action `view`). */
  "admin_page_opened",
] as const;
export const EventName = z.enum(EVENT_NAMES);
export type EventName = z.infer<typeof EventName>;

const PropValue = z.union([z.string().max(200), z.number(), z.boolean(), z.null()]);

export const DomainEvent = z.object({
  name: EventName,
  familyId: z.uuid().optional(),
  memberId: z.uuid().optional(),
  exchangeId: z.uuid().optional(),
  surface: z.string().optional(),
  /** Flat, content-free properties. */
  props: z.record(z.string(), PropValue).default({}),
});
export type DomainEvent = z.input<typeof DomainEvent>;
