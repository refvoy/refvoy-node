# @refvoy/node

Official Node.js / TypeScript SDK for [Refvoy](https://www.refvoy.com), affiliate software for SaaS.

[![npm](https://img.shields.io/npm/v/@refvoy/node)](https://www.npmjs.com/package/@refvoy/node)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

- **`@refvoy/node/next`**: `handleAffiliateLink`, which turns `https://example.com/jane?sub=yt&to=/pages/pricing` into a recorded click, an affiliate cookie and a redirect, inside your Next.js `proxy.ts`.
- **`@refvoy/node`**: a framework-agnostic `RefvoyClient` for server-side conversion tracking (`trackLead`, `trackSale`, `trackRefund`) plus cookie and slug helpers.
- **`@refvoy/node/api`**: the raw client generated from the [Refvoy OpenAPI spec](https://github.com/refvoy/openapi), for endpoints the wrapper does not cover.

The API key (`pk_...`) is a server secret. Never ship it to the browser.

## Installation

```bash
npm install @refvoy/node
# or
pnpm add @refvoy/node
```

## Referral links in `proxy.ts`

Call `handleAffiliateLink` first and return its response when it is non-null. It returns `null` for anything that is not a referral link, so the rest of your proxy runs unchanged.

```ts
// proxy.ts
import { NextResponse, type NextRequest } from "next/server";
import { handleAffiliateLink } from "@refvoy/node/next";

const affiliateOptions = {
  apiUrl: process.env.REFVOY_API_URL!, // e.g. https://api.refvoy.com (no /v1)
  apiKey: process.env.REFVOY_API_KEY!,
  cookieDomain: ".example.com",
  // Your own top-level routes, on top of the built-in reserved list (pricing, login, blog, ...).
  reservedSlugs: ["recorder", "editor", "library", "share"],
};

export default async function proxy(request: NextRequest) {
  const affiliate = await handleAffiliateLink(request, affiliateOptions);
  if (affiliate) return affiliate;

  // ...the rest of your proxy
  return NextResponse.next();
}
```

With Clerk (`clerkMiddleware`), do the same inside the handler:

```ts
import { clerkMiddleware } from "@clerk/nextjs/server";
import { handleAffiliateLink } from "@refvoy/node/next";

export default clerkMiddleware(async (auth, request) => {
  const affiliate = await handleAffiliateLink(request, affiliateOptions);
  if (affiliate) return affiliate;
});
```

### What it does

- Only `GET`/`HEAD` requests whose path is exactly one segment (`/jane` or `/jane/`) matching the slug pattern and not in the reserved list are considered. Pass `isKnownRoute(pathname)` to exclude your own dynamic top-level routes (e.g. `/[username]`).
- It posts the click to `POST {apiUrl}/v1/clicks` with a 300ms budget (`timeoutMs`).
  - **200**: 302 redirect to the destination the API returns, keeping other query params (`utm_*`) and dropping `sub`/`to`. The cookie is `slug.clickId`.
  - **404**: returns `null`, so your app renders its normal 404.
  - **Timeout, network error, or any other status**: still redirects (to `to` when it is a safe relative path, else `/`) and sets a slug-only cookie, so attribution falls back to the slug.
- Redirects never leave your origin (`//evil.com`, `https://evil.com`, `/\evil.com` all become `/`).
- Cookie: `aff` (`cookieName`), `Path=/`, `Max-Age` of `cookieDays` (default 60), `SameSite=Lax`, `Secure` on https, **not** httpOnly so client code can read it to pass into checkout. `Domain` is set only when the request host is inside `cookieDomain`, so localhost and preview deployments still get a cookie. The last click wins.
- Responses carry `Cache-Control: no-store`.

## Tracking conversions

```ts
import { RefvoyClient, readAffiliateCookie } from "@refvoy/node";

export const refvoy = new RefvoyClient({
  apiUrl: process.env.REFVOY_API_URL!,
  apiKey: process.env.REFVOY_API_KEY!,
  // retries: 3, timeoutMs: 5000
});
```

Every `track*` call accepts `affiliateCookie` (the raw `aff` cookie value); it fills `clickId` and `affSlug` for you. `occurredAt` defaults to now and accepts a `Date` or ISO string. Calls retry network errors, timeouts, 429 and 5xx with exponential backoff (200ms, 400ms, 800ms plus jitter) and never retry other 4xx. After the final failure they throw a `RefvoyError` with `status` (null for network errors) and `body`, so you can alert or let your webhook provider retry.

The cookie lives in the browser, so capture it when you still have the request: at sign-up, and when creating the Stripe Checkout Session (store it in metadata).

### Lead at sign-up

```ts
import { cookies } from "next/headers";

const aff = (await cookies()).get("aff")?.value;
await refvoy.trackLead({
  customerRef: user.id,
  customerEmail: user.email,
  idempotencyKey: `signup:${user.id}`,
  affiliateCookie: aff,
});
```

### Pass the cookie into Checkout

```ts
const session = await stripe.checkout.sessions.create({
  // ...
  client_reference_id: user.id,
  metadata: { aff: (await cookies()).get("aff")?.value ?? "" },
  subscription_data: { metadata: { aff: (await cookies()).get("aff")?.value ?? "" } },
});
```

### Sales and refunds from a Stripe webhook

Use the **Stripe event id as `idempotencyKey`** (Stripe redelivers events; the API returns the original result for repeats) and the **payment intent id as `externalId`** (refunds reference it).

```ts
import Stripe from "stripe";
import { RefvoyError } from "@refvoy/node";

export async function POST(req: Request) {
  const event = stripe.webhooks.constructEvent(await req.text(), req.headers.get("stripe-signature")!, secret);

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const s = event.data.object as Stripe.Checkout.Session;
        if (s.payment_status !== "paid" || !s.payment_intent) break; // subscriptions: use invoice.paid
        await refvoy.trackSale({
          idempotencyKey: event.id,
          externalId: typeof s.payment_intent === "string" ? s.payment_intent : s.payment_intent.id,
          customerRef: s.client_reference_id ?? String(s.customer),
          customerEmail: s.customer_details?.email ?? undefined,
          amountCents: s.amount_total ?? 0,
          currency: (s.currency ?? "usd").toUpperCase(),
          productName: "Pro",
          occurredAt: new Date(event.created * 1000),
          affiliateCookie: s.metadata?.aff,
        });
        break;
      }
      case "charge.refunded": {
        const charge = event.data.object as Stripe.Charge;
        const full = charge.amount_refunded >= charge.amount;
        await refvoy.trackRefund({
          idempotencyKey: event.id,
          externalId: String(charge.payment_intent),
          customerRef: String(charge.customer),
          // Omit amount for a full refund; partial refunds claw back proportionally.
          ...(full ? {} : { amountCents: charge.amount_refunded, currency: charge.currency.toUpperCase() }),
          occurredAt: new Date(event.created * 1000),
        });
        break;
      }
    }
  } catch (err) {
    if (err instanceof RefvoyError) {
      console.error("refvoy tracking failed", err.status, err.body);
      return new Response("refvoy unavailable", { status: 500 }); // Stripe retries the webhook
    }
    throw err;
  }
  return new Response("ok");
}
```

For subscription renewals, track `invoice.paid` the same way with `externalId: invoice.payment_intent` and the affiliate cookie from `subscription_data.metadata`. Once a customer is attributed, later sales without a cookie are still attributed by `customerRef`.

Each call resolves an `EventResponse`: `{ outcome: "recorded" | "duplicate" | "ignored", reason, conversionId, commissionId, commissionCents }`.

## Helpers

| Export | Purpose |
| --- | --- |
| `readAffiliateCookie(cookieHeader, name = "aff")` | Parse the cookie from a raw `Cookie` header: `{ slug, clickId \| null }` or `null`. |
| `parseAffiliateCookie(value)` / `formatAffiliateCookie(slug, clickId)` | Parse or build `slug.clickId`. |
| `isReferralPath(pathname, reservedSlugs?)` | The slug for a referral path, else `null`. |
| `isSafeRelativePath(path)` | True for site-relative paths only. |
| `SLUG_PATTERN`, `BASE_RESERVED_SLUGS` | Slug rules shared with the Refvoy API. |
| `buildEvent(type, input)` | The exact `/v1/events` payload a `track*` call would send. |

## Generated client

`@refvoy/node/api` exports the typed client generated from the OpenAPI spec. It has no retries or cookie helpers; prefer `RefvoyClient` unless you need an endpoint it does not wrap.

```ts
import { Configuration, IngestApi } from "@refvoy/node/api";

const ingest = new IngestApi(new Configuration({ accessToken: process.env.REFVOY_API_KEY! }));
```

## Links

- [OpenAPI spec](https://github.com/refvoy/openapi)
- [Refvoy](https://www.refvoy.com)
- [Contributing](CONTRIBUTING.md)

## License

MIT
