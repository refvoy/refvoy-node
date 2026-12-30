import { parseAffiliateCookie } from "./cookie";
import type {
  ClickRequest,
  ClickResponse,
  EventResponse,
  LeadEvent,
  RefundEvent,
  SaleEvent,
  TrackEvent,
} from "./types";

export const API_VERSION_PREFIX = "/v1";
export const CLICKS_PATH = "/clicks";
export const EVENTS_PATH = "/events";

export type FetchLike = typeof fetch;

export interface RefvoyClientOptions {
  /** Base URL of the Refvoy API, e.g. `https://api.refvoy.com` (no `/v1`). */
  apiUrl: string;
  /** Tenant API key (`pk_...`). Server-side only. */
  apiKey: string;
  fetch?: FetchLike;
  /** Retries after the first attempt for network errors, timeouts, 429 and 5xx. Default 3. */
  retries?: number;
  /** Per-attempt timeout. Default 5000ms. */
  timeoutMs?: number;
  /** First backoff delay; doubles each retry, plus up to 100ms jitter. Default 200ms. */
  retryDelayMs?: number;
}

/** Thrown after the final failed attempt. `status` is null for network errors and timeouts. */
export class RefvoyError extends Error {
  readonly status: number | null;
  readonly body: unknown;

  constructor(message: string, status: number | null, body: unknown, options?: { cause?: unknown }) {
    super(message);
    this.name = "RefvoyError";
    this.status = status;
    this.body = body;
    if (options?.cause !== undefined) (this as { cause?: unknown }).cause = options.cause;
  }
}

/** Fields common to every tracked event, with conveniences the API does not need. */
interface TrackInputExtras {
  /** Defaults to now. */
  occurredAt?: string | Date;
  /** Raw affiliate cookie value (`slug.clickId`); fills `clickId`/`affSlug` when they are unset. */
  affiliateCookie?: string | null;
}

type WithoutManaged<T> = Omit<T, "type" | "occurredAt">;
export type TrackLeadInput = WithoutManaged<LeadEvent> & TrackInputExtras;
export type TrackSaleInput = WithoutManaged<SaleEvent> & TrackInputExtras;
export type TrackRefundInput = WithoutManaged<RefundEvent> & TrackInputExtras;

export function trimTrailingSlash(url: string): string {
  return url.replace(/\/+$/, "");
}

/** Builds the exact `/v1/events` payload for an input; exported for tests and dry runs. */
export function buildEvent<T extends TrackEvent["type"]>(
  type: T,
  input: TrackLeadInput | TrackSaleInput | TrackRefundInput,
): Extract<TrackEvent, { type: T }> {
  const { affiliateCookie, occurredAt, ...rest } = input;
  const event: Record<string, unknown> = { ...rest, type };
  const at = occurredAt ?? new Date();
  event.occurredAt = at instanceof Date ? at.toISOString() : at;
  const cookie = parseAffiliateCookie(affiliateCookie);
  if (cookie) {
    if (event.affSlug === undefined) event.affSlug = cookie.slug;
    if (event.clickId === undefined && cookie.clickId) event.clickId = cookie.clickId;
  }
  for (const key of Object.keys(event)) if (event[key] === undefined) delete event[key];
  return event as unknown as Extract<TrackEvent, { type: T }>;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function readBody(res: Response): Promise<unknown> {
  const text = await res.text().catch(() => "");
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export class RefvoyClient {
  private readonly apiUrl: string;
  private readonly apiKey: string;
  private readonly fetchImpl: FetchLike;
  private readonly retries: number;
  private readonly timeoutMs: number;
  private readonly retryDelayMs: number;

  constructor(options: RefvoyClientOptions) {
    if (!options.apiUrl) throw new Error("RefvoyClient: apiUrl is required");
    if (!options.apiKey) throw new Error("RefvoyClient: apiKey is required");
    this.apiUrl = trimTrailingSlash(options.apiUrl);
    this.apiKey = options.apiKey;
    this.fetchImpl = options.fetch ?? globalThis.fetch;
    this.retries = Math.max(0, options.retries ?? 3);
    this.timeoutMs = options.timeoutMs ?? 5000;
    this.retryDelayMs = options.retryDelayMs ?? 200;
  }

  /** Records a referral click. Resolves null when the slug is unknown (404). */
  async recordClick(req: ClickRequest): Promise<ClickResponse | null> {
    return this.request<ClickResponse>(CLICKS_PATH, req, { nullOn404: true });
  }

  trackLead(input: TrackLeadInput): Promise<EventResponse> {
    return this.track(buildEvent("lead", input));
  }

  trackSale(input: TrackSaleInput): Promise<EventResponse> {
    return this.track(buildEvent("sale", input));
  }

  trackRefund(input: TrackRefundInput): Promise<EventResponse> {
    return this.track(buildEvent("refund", input));
  }

  /** Sends a fully formed event. */
  async track(event: TrackEvent): Promise<EventResponse> {
    return (await this.request<EventResponse>(EVENTS_PATH, event, { nullOn404: false })) as EventResponse;
  }

  private async request<T>(path: string, payload: unknown, opts: { nullOn404: boolean }): Promise<T | null> {
    const url = `${this.apiUrl}${API_VERSION_PREFIX}${path}`;
    const body = JSON.stringify(payload);
    let lastError: RefvoyError | null = null;

    for (let attempt = 0; attempt <= this.retries; attempt++) {
      if (attempt > 0) {
        const backoff = this.retryDelayMs * 2 ** (attempt - 1) + Math.floor(Math.random() * 100);
        await sleep(backoff);
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      let res: Response;
      try {
        res = await this.fetchImpl(url, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body,
          signal: controller.signal,
        });
      } catch (err) {
        const reason = controller.signal.aborted ? `timed out after ${this.timeoutMs}ms` : String(err);
        lastError = new RefvoyError(`Refvoy API ${path} request failed: ${reason}`, null, null, { cause: err });
        continue;
      } finally {
        clearTimeout(timer);
      }

      if (res.ok) return (await readBody(res)) as T;
      if (res.status === 404 && opts.nullOn404) return null;

      const errorBody = await readBody(res);
      lastError = new RefvoyError(`Refvoy API ${path} responded ${res.status}`, res.status, errorBody);
      const retryable = res.status === 429 || res.status >= 500;
      if (!retryable) throw lastError;
    }

    throw lastError ?? new RefvoyError(`Refvoy API ${path} request failed`, null, null);
  }
}
