/**
 * Compile-time check that the hand-written SDK types in src/types.ts still match
 * the client generated from the OpenAPI spec. `npm run lint` fails here when the
 * API contract moves and the SDK has not followed. Not shipped in the package.
 */
import type * as gen from "../generated/src/models";
import type * as sdk from "../src/types";

/** The generated models hold date-times as `Date`; on the wire, and in the SDK, they are strings. */
type Wire<T> = T extends unknown ? { [K in keyof T]: T[K] extends Date ? string : T[K] } : never;

/** Fails to compile unless `Sent` is assignable to `Expected`. */
type Accepts<Expected, Sent extends Expected> = Sent;

// What the SDK sends must be accepted by the API.
export type Requests = [
  Accepts<Wire<gen.ClickRequest>, sdk.ClickRequest>,
  Accepts<Wire<gen.LeadEvent>, sdk.LeadEvent>,
  Accepts<Wire<gen.SaleEvent>, sdk.SaleEvent>,
  Accepts<Wire<gen.RefundEvent>, sdk.RefundEvent>,
  Accepts<Wire<gen.EventRequest>, sdk.TrackEvent>,
];

// What the API returns must fit what the SDK promises its callers.
export type Responses = [
  Accepts<sdk.ClickResponse, Wire<gen.ClickResponse>>,
  Accepts<sdk.EventResponse, Wire<gen.EventResponse>>,
];
