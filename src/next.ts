import { NextResponse, type NextRequest } from "next/server";
import { API_VERSION_PREFIX, CLICKS_PATH, trimTrailingSlash, type FetchLike } from "./client";
import { DEFAULT_AFFILIATE_COOKIE, formatAffiliateCookie } from "./cookie";
import { isReferralPath, isSafeRelativePath, UUID_PATTERN } from "./slugs";
import type { ClickRequest, ClickResponse } from "./types";

export interface AffiliateLinkOptions {
  /** Base URL of the Refvoy API (no `/v1`). */
  apiUrl: string;
  /** Tenant API key (`pk_...`). */
  apiKey: string;
  /** Default "aff". */
  cookieName?: string;
  /** e.g. ".glooin.com". Only applied when the request host is within it, so localhost and previews still work. */
  cookieDomain?: string;
  /** Default 60. */
  cookieDays?: number;
  /** Tenant-specific top-level routes, on top of the built-in reserved list. */
  reservedSlugs?: string[];
  /** Budget for the click call before falling back. Default 300ms. */
  timeoutMs?: number;
  /** Return true for paths the app serves itself; those are never treated as referral links. */
  isKnownRoute?: (pathname: string) => boolean;
  fetch?: FetchLike;
}

const TIMED_OUT = Symbol("timeout");

function header(request: NextRequest, name: string, max: number): string | undefined {
  const value = request.headers.get(name)?.trim();
  return value ? value.slice(0, max) : undefined;
}

function clientIp(request: NextRequest): string | undefined {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || request.headers.get("x-real-ip")?.trim();
  return ip ? ip.slice(0, 64) : undefined;
}

function cookieDomainFor(hostname: string, domain: string | undefined): string | undefined {
  if (!domain) return undefined;
  const bare = domain.replace(/^\./, "").toLowerCase();
  const host = hostname.toLowerCase();
  return host === bare || host.endsWith(`.${bare}`) ? domain : undefined;
}

async function postClick(
  options: AffiliateLinkOptions,
  payload: ClickRequest,
): Promise<{ kind: "ok"; click: ClickResponse } | { kind: "not_found" } | { kind: "failed" }> {
  const fetchImpl = options.fetch ?? globalThis.fetch;
  const timeoutMs = options.timeoutMs ?? 300;
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<typeof TIMED_OUT>((resolve) => {
    timer = setTimeout(() => {
      controller.abort();
      resolve(TIMED_OUT);
    }, timeoutMs);
  });

  try {
    const call = (async () => {
      const res = await fetchImpl(`${trimTrailingSlash(options.apiUrl)}${API_VERSION_PREFIX}${CLICKS_PATH}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${options.apiKey}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      if (res.status === 404) return { kind: "not_found" as const };
      if (res.status !== 200) return { kind: "failed" as const };
      return { kind: "ok" as const, click: (await res.json()) as ClickResponse };
    })();
    const result = await Promise.race([call, timeout]);
    if (result === TIMED_OUT) {
      call.catch(() => undefined);
      return { kind: "failed" };
    }
    return result;
  } catch {
    return { kind: "failed" };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Handles `https://product.com/<slug>?sub=..&to=..` referral links inside a Next.js
 * proxy/middleware. Returns a redirect that sets the affiliate cookie, or null when
 * the request is not a referral link (let the app handle it normally).
 *
 * Fails open (returns null) if the Refvoy API is unreachable or times out, so
 * unknown paths and 404s are never hijacked with bogus redirects.
 */
export async function handleAffiliateLink(
  request: NextRequest,
  options: AffiliateLinkOptions,
): Promise<NextResponse | null> {
  if (request.method !== "GET" && request.method !== "HEAD") return null;

  const url = new URL(request.url);
  if (options.isKnownRoute?.(url.pathname)) return null;
  const slug = isReferralPath(url.pathname, options.reservedSlugs);
  if (!slug) return null;

  const sub = url.searchParams.get("sub")?.trim() || undefined;
  const to = url.searchParams.get("to") || undefined;
  const landingPath = `${url.pathname}${url.search}`;

  const result = await postClick(options, {
    slug,
    subId: sub?.slice(0, 64),
    ip: clientIp(request),
    ua: header(request, "user-agent", 512),
    referrer: header(request, "referer", 2048),
    landingPath: landingPath.slice(0, 2048),
    to: to && to.length <= 2048 ? to : undefined,
  });

  if (result.kind !== "ok") return null;

  let destination = to && isSafeRelativePath(to) ? to : "/";
  let clickId: string | null = null;
  if (typeof result.click.destination === "string" && isSafeRelativePath(result.click.destination)) {
    destination = result.click.destination;
  }
  if (typeof result.click.clickId === "string" && UUID_PATTERN.test(result.click.clickId)) {
    clickId = result.click.clickId.toLowerCase();
  }

  const target = new URL(destination, url.origin);
  if (target.origin !== url.origin) target.href = new URL("/", url.origin).href;
  const destinationKeys = new Set(target.searchParams.keys());
  for (const [key, value] of url.searchParams) {
    if (key === "sub" || key === "to" || destinationKeys.has(key)) continue;
    target.searchParams.append(key, value);
  }

  const cookieDays =
    typeof result.click.cookieDays === "number" && result.click.cookieDays > 0
      ? result.click.cookieDays
      : (options.cookieDays ?? 60);
  const cookieName = options.cookieName ?? result.click.cookieName ?? DEFAULT_AFFILIATE_COOKIE;

  const response = NextResponse.redirect(target, 302);
  response.headers.set("Cache-Control", "no-store");
  response.cookies.set({
    name: cookieName,
    value: formatAffiliateCookie(slug, clickId),
    domain: cookieDomainFor(url.hostname, options.cookieDomain),
    path: "/",
    maxAge: Math.round(cookieDays * 86400),
    sameSite: "lax",
    secure: url.protocol === "https:",
    httpOnly: false,
  });
  return response;
}
