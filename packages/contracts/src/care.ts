/**
 * Care (ADR-63): Vela notices an everyday need she states plainly in her answer, the founder checks
 * it, and her family takes care of it with one tap. Vela never orders, never holds money and never
 * sends her a link: a shop opens on the family member's own phone, and she gets a warm line in their
 * name once they say it is done.
 */
import { z } from "zod";

/** The kinds of need Vela notices. Anything else is not a care need. */
export const CARE_KINDS = ["groceries", "meal", "home_repair", "ride", "pickup", "bill"] as const;
export const CareKind = z.enum(CARE_KINDS);
export type CareKind = z.infer<typeof CareKind>;

/**
 * A need's life: `review` waits for the founder (CARE_REVIEW), `dropped` the founder took out,
 * `open` is on the family's Today, `passed` someone left for a sibling (still open for the others),
 * then one of the ends: `done` (Mom was told), `calling`, `not_needed`, or `declined` (her "no need").
 */
export const CARE_STATUSES = [
  "review",
  "dropped",
  "open",
  "passed",
  "done",
  "calling",
  "not_needed",
  "declined",
] as const;
export const CareStatus = z.enum(CARE_STATUSES);
export type CareStatus = z.infer<typeof CareStatus>;

/** Why the founder dropped a need in review: the accuracy numbers count these. */
export const CARE_DROP_REASONS = [
  "not_a_need",
  "wrong_words",
  "too_sensitive",
  "duplicate",
] as const;
export const CareDropReason = z.enum(CARE_DROP_REASONS);
export type CareDropReason = z.infer<typeof CareDropReason>;

/** Shops whose own app or page opens on the family member's phone. Taiwan only for now. */
export const CARE_SHOPS = ["pxgo", "momo", "foodpanda", "line_go"] as const;
export const CareShop = z.enum(CARE_SHOPS);
export type CareShop = z.infer<typeof CareShop>;

/** What a family member does with a need on Today. */
export const CARE_ACTIONS = ["shop", "done", "call", "sibling", "not_needed"] as const;
export const CareAction = z.enum(CARE_ACTIONS);
export type CareAction = z.infer<typeof CareAction>;

/** Her own state for being noticed: asked and not answered yet, yes, no, or withdrawn. */
export const CARE_CONSENT_STATES = ["none", "asked", "yes", "no", "withdrawn"] as const;
export const CareConsentState = z.enum(CARE_CONSENT_STATES);
export type CareConsentState = z.infer<typeof CareConsentState>;

/** The text version her yes records (`consents.text_version`). */
export const CARE_CONSENT_VERSION = "consent.care_noticing@1";

export const ApiCareShopLink = z.object({ shop: CareShop, url: z.url() });
export type ApiCareShopLink = z.infer<typeof ApiCareShopLink>;

/** One open need on Today, for everyone in her family but her. */
export const ApiCareNeed = z.object({
  id: z.uuid(),
  about_member_id: z.uuid(),
  about_name: z.string(),
  kind: CareKind,
  /** A short line in the family's language, close to her words: "the rice is almost gone". */
  line: z.string(),
  /** Her own words the need rests on, in her language. */
  quote: z.string(),
  noticed_at: z.iso.datetime({ offset: true }),
  /** Set when someone said a sibling will do it; the card stays for everyone else. */
  passed_by_name: z.string().nullable(),
  /** The shop the caller opened from this card, so the card can offer "Done, tell her". */
  opened_shop: CareShop.nullable(),
  shops: z.array(ApiCareShopLink),
  /** What she will read, in her language and the caller's name, if the caller taps "Done". */
  thanks_preview: z.string(),
});
export type ApiCareNeed = z.infer<typeof ApiCareNeed>;

/** One need someone took care of this month: who and how, never an amount. */
export const ApiCareDone = z.object({
  id: z.uuid(),
  about_name: z.string(),
  kind: CareKind,
  /** Null once she said "no need": her words go, the fact that she declined stays. */
  line: z.string().nullable(),
  status: z.enum(["done", "calling", "not_needed", "declined"]),
  by_name: z.string().nullable(),
  at: z.iso.datetime({ offset: true }),
});
export type ApiCareDone = z.infer<typeof ApiCareDone>;

export const ApiCareParent = z.object({
  member_id: z.uuid(),
  name: z.string(),
  state: CareConsentState,
  /** Whether the caller may ask her now (not asked in the last 7 days, no yes or no from her). */
  can_ask: z.boolean(),
});
export type ApiCareParent = z.infer<typeof ApiCareParent>;

/** `GET /v1/families/:familyId/care`. */
export const ApiCare = z.object({
  parents: z.array(ApiCareParent),
  needs: z.array(ApiCareNeed),
  done: z.array(ApiCareDone),
});
export type ApiCare = z.infer<typeof ApiCare>;

/** `POST /v1/families/:familyId/care/ask`: ask her in her chat whether Vela may notice. */
export const AskCare = z.strictObject({ member_id: z.uuid() });
export type AskCare = z.infer<typeof AskCare>;

export const ApiCareAsked = z.object({ member_id: z.uuid(), state: CareConsentState });
export type ApiCareAsked = z.infer<typeof ApiCareAsked>;

/** `POST /v1/care/:needId/actions`. `shop` names the shop opened, and only with action `shop`. */
export const CareActionInput = z
  .strictObject({ action: CareAction, shop: CareShop.optional() })
  .refine((input) => (input.action === "shop") === (input.shop !== undefined), {
    message: "a shop goes with the shop action only",
    path: ["shop"],
  });
export type CareActionInput = z.infer<typeof CareActionInput>;

export const ApiCareActed = z.object({ id: z.uuid(), status: CareStatus });
export type ApiCareActed = z.infer<typeof ApiCareActed>;
