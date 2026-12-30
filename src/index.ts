export type {
  ClickRequest,
  ClickResponse,
  EventOutcome,
  EventResponse,
  LeadEvent,
  RefundEvent,
  SaleEvent,
  TrackEvent,
} from "./types";
export { SLUG_PATTERN, BASE_RESERVED_SLUGS, isReferralPath, isSafeRelativePath } from "./slugs";
export {
  DEFAULT_AFFILIATE_COOKIE,
  formatAffiliateCookie,
  parseAffiliateCookie,
  readAffiliateCookie,
  type AffiliateCookie,
} from "./cookie";
export {
  RefvoyClient,
  RefvoyError,
  buildEvent,
  type FetchLike,
  type RefvoyClientOptions,
  type TrackLeadInput,
  type TrackRefundInput,
  type TrackSaleInput,
} from "./client";
