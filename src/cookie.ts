import { SLUG_PATTERN, UUID_PATTERN } from "./slugs";

export const DEFAULT_AFFILIATE_COOKIE = "aff";

export interface AffiliateCookie {
  slug: string;
  clickId: string | null;
}

/** `slug.clickId`, or just `slug` when the click could not be recorded. */
export function formatAffiliateCookie(slug: string, clickId: string | null): string {
  return clickId ? `${slug}.${clickId}` : slug;
}

/** Parses `slug.clickId` or `slug`; null when the slug or click id is malformed. */
export function parseAffiliateCookie(value: string | null | undefined): AffiliateCookie | null {
  if (!value) return null;
  let raw = value.trim();
  try {
    raw = decodeURIComponent(raw);
  } catch {
    return null;
  }
  const dot = raw.indexOf(".");
  const slug = (dot === -1 ? raw : raw.slice(0, dot)).toLowerCase();
  const clickId = dot === -1 ? null : raw.slice(dot + 1).toLowerCase();
  if (!SLUG_PATTERN.test(slug)) return null;
  if (clickId !== null && !UUID_PATTERN.test(clickId)) return null;
  return { slug, clickId };
}

/** Reads and parses the affiliate cookie from a `Cookie` request header. */
export function readAffiliateCookie(
  cookieHeader: string | null | undefined,
  cookieName: string = DEFAULT_AFFILIATE_COOKIE,
): AffiliateCookie | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() !== cookieName) continue;
    let value = part.slice(eq + 1).trim();
    if (value.startsWith('"') && value.endsWith('"') && value.length >= 2) value = value.slice(1, -1);
    return parseAffiliateCookie(value);
  }
  return null;
}
