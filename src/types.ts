/**
 * Mirrors of the ingest contracts in `@refvoy/shared` (contracts/ingest.ts).
 * The SDK is published standalone, so these are duplicated; `contract.spec.ts`
 * checks that payloads built here still satisfy the shared schemas.
 */

/** POST /v1/clicks request body. */
export interface ClickRequest {
  slug: string;
  subId?: string;
  ip?: string;
  ua?: string;
  referrer?: string;
  landingPath?: string;
  /** Requested destination; ignored by the API unless it is a safe relative path. */
  to?: string;
}

/** POST /v1/clicks response (200). The API answers 404 for unknown or inactive slugs. */
export interface ClickResponse {
  clickId: string;
  slug: string;
  /** Relative path to redirect to: `to` if safe, else the link's destination. */
  destination: string;
  /** True when this IP + user agent already clicked this link in the last 24h. */
  deduplicated: boolean;
  /** Cookie duration in days from the link's program. */
  cookieDays?: number;
  /** Cookie name configured on the tenant (default `aff`). */
  cookieName?: string;
}

interface EventBase {
  /** The product's stable id for the customer (user id or Stripe customer id). */
  customerRef: string;
  customerEmail?: string;
  /** From the affiliate cookie (`slug.clickId`), when available. */
  clickId?: string;
  affSlug?: string;
  /** Unique per tenant; a repeat returns the original result. Use the provider event id. */
  idempotencyKey: string;
  /** ISO 8601 date-time with offset. */
  occurredAt: string;
}

export interface LeadEvent extends EventBase {
  type: "lead";
  externalId?: string;
}

export interface SaleEvent extends EventBase {
  type: "sale";
  /** The payment's id (Stripe payment intent / invoice). Refunds reference it. */
  externalId: string;
  amountCents: number;
  /** 3-letter uppercase ISO code, e.g. "USD". */
  currency: string;
  productName?: string;
}

export interface RefundEvent extends EventBase {
  type: "refund";
  /** The `externalId` of the sale being refunded. */
  externalId: string;
  /** Omit for a full refund. Partial refunds claw back proportionally. */
  amountCents?: number;
  currency?: string;
}

export type TrackEvent = LeadEvent | SaleEvent | RefundEvent;

export type EventOutcome = "recorded" | "duplicate" | "ignored";

export interface EventResponse {
  outcome: EventOutcome;
  /**
   * Why an event was ignored: `no_attribution`, `cookie_expired`, `self_referral`,
   * `outside_recurring_window`, `affiliate_inactive`, `sale_not_found`.
   */
  reason: string | null;
  conversionId: string | null;
  commissionId: string | null;
  commissionCents: number | null;
}
