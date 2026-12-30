/** Copies of `@refvoy/shared` slugs.ts; `contract.spec.ts` keeps them in sync. */

/** Referral slugs: lowercase letters, digits and interior hyphens, 3–30 characters. */
export const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{1,28})[a-z0-9]$/;

/** Paths no tenant may hand out as a referral slug. */
export const BASE_RESERVED_SLUGS: readonly string[] = [
  // Infrastructure and auth
  "admin", "api", "app", "auth", "login", "logout", "sign-in", "sign-up", "signin", "signup",
  "register", "account", "accounts", "settings", "dashboard", "oauth", "callback", "sso",
  "static", "assets", "public", "_next", "cdn", "www", "mail", "email",
  // Hosts under the platform domain (<slug>.refvoy.com)
  "staging", "staging-admin", "staging-api", "clerk", "clkmail", "refvoy",
  // Common marketing pages
  "pricing", "plans", "features", "blog", "blogs", "docs", "help", "support", "contact",
  "about", "careers", "jobs", "press", "legal", "terms", "privacy", "cookies", "security",
  "status", "changelog", "download", "downloads", "home", "pages", "policies", "faq",
  "affiliate", "affiliates", "partner", "partners", "referral", "referrals", "invite", "join",
  "checkout", "billing", "cart", "buy", "order", "orders",
  // Brands
  "glooin", "gloomin", "signvoy",
  // Locale codes (next-intl and similar)
  "en", "es", "fr", "de", "it", "ja", "pt", "pt-br", "zh", "ko", "nl", "ru", "hi",
];

const BASE_RESERVED_SET = new Set(BASE_RESERVED_SLUGS);

export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Returns the referral slug when `pathname` is exactly one segment (one trailing
 * slash allowed) that matches SLUG_PATTERN after lowercasing and is not reserved.
 */
export function isReferralPath(pathname: string, reservedSlugs: readonly string[] = []): string | null {
  let path = pathname;
  if (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  if (!path.startsWith("/")) return null;
  let segment = path.slice(1);
  if (segment.includes("/")) return null;
  try {
    segment = decodeURIComponent(segment);
  } catch {
    return null;
  }
  const slug = segment.toLowerCase();
  if (!SLUG_PATTERN.test(slug)) return null;
  if (BASE_RESERVED_SET.has(slug)) return null;
  if (reservedSlugs.some((r) => r.trim().toLowerCase() === slug)) return null;
  return slug;
}

/** `to` must be a site-relative path: starts with one slash, never `//` or a scheme. */
export function isSafeRelativePath(path: string): boolean {
  if (!path.startsWith("/") || path.startsWith("//") || path.startsWith("/\\")) return false;
  return !/[\u0000-\u001f]/.test(path);
}
