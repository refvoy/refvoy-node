import { NextRequest } from "next/server";
import { handleAffiliateLink, type AffiliateLinkOptions } from "./next";

const CLICK_ID = "3f2b8c1e-4d5a-4e6f-9a7b-1c2d3e4f5a6b";

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

function clickOk(destination = "/pages/pricing") {
  return jest.fn().mockResolvedValue(
    jsonResponse(200, { clickId: CLICK_ID, slug: "jane", destination, deduplicated: false }),
  );
}

function req(url: string, init: { method?: string; headers?: Record<string, string> } = {}) {
  return new NextRequest(url, { method: init.method ?? "GET", headers: init.headers });
}

function opts(fetchMock: jest.Mock, extra: Partial<AffiliateLinkOptions> = {}): AffiliateLinkOptions {
  return { apiUrl: "https://api.example.com", apiKey: "pk_test", fetch: fetchMock as unknown as typeof fetch, ...extra };
}

function setCookie(res: Response): string {
  return res.headers.get("set-cookie") ?? "";
}

describe("handleAffiliateLink: matching", () => {
  it("ignores non-GET/HEAD requests", async () => {
    const fetchMock = clickOk();
    await expect(handleAffiliateLink(req("https://glooin.com/jane", { method: "POST" }), opts(fetchMock))).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("handles HEAD requests", async () => {
    const res = await handleAffiliateLink(req("https://glooin.com/jane", { method: "HEAD" }), opts(clickOk()));
    expect(res?.status).toBe(302);
  });

  it.each(["/jane/extra", "/", "/pricing", "/_next", "/favicon.ico", "/ab"])("ignores %s", async (path) => {
    const fetchMock = clickOk();
    await expect(handleAffiliateLink(req(`https://glooin.com${path}`), opts(fetchMock))).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("ignores custom reserved slugs", async () => {
    const fetchMock = clickOk();
    const res = await handleAffiliateLink(req("https://glooin.com/recorder"), opts(fetchMock, { reservedSlugs: ["recorder"] }));
    expect(res).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("short-circuits when isKnownRoute returns true", async () => {
    const fetchMock = clickOk();
    const isKnownRoute = jest.fn((p: string) => p === "/editor");
    await expect(handleAffiliateLink(req("https://glooin.com/editor"), opts(fetchMock, { isKnownRoute }))).resolves.toBeNull();
    expect(isKnownRoute).toHaveBeenCalledWith("/editor");
    expect(fetchMock).not.toHaveBeenCalled();
    await expect(handleAffiliateLink(req("https://glooin.com/jane"), opts(fetchMock, { isKnownRoute }))).resolves.not.toBeNull();
  });

  it("accepts a trailing slash and uppercase", async () => {
    const fetchMock = clickOk();
    const res = await handleAffiliateLink(req("https://glooin.com/Jane/"), opts(fetchMock));
    expect(res?.status).toBe(302);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).slug).toBe("jane");
  });
});

describe("handleAffiliateLink: recorded click", () => {
  it("posts the click and redirects with the cookie", async () => {
    const fetchMock = clickOk("/pages/pricing");
    const request = req("https://glooin.com/jane?sub=yt&to=/pages/pricing&utm_source=youtube&utm_medium=video", {
      headers: {
        "x-forwarded-for": "203.0.113.7, 10.0.0.1",
        "x-real-ip": "10.0.0.2",
        "user-agent": "Mozilla/5.0",
        referer: "https://youtube.com/watch?v=1",
      },
    });
    const res = await handleAffiliateLink(request, opts(fetchMock, { cookieDomain: ".glooin.com" }));

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.example.com/v1/clicks");
    expect(init.method).toBe("POST");
    expect(init.headers.Authorization).toBe("Bearer pk_test");
    expect(init.signal).toBeDefined();
    expect(JSON.parse(init.body)).toEqual({
      slug: "jane",
      subId: "yt",
      ip: "203.0.113.7",
      ua: "Mozilla/5.0",
      referrer: "https://youtube.com/watch?v=1",
      landingPath: "/jane?sub=yt&to=/pages/pricing&utm_source=youtube&utm_medium=video",
      to: "/pages/pricing",
    });

    expect(res?.status).toBe(302);
    const location = new URL(res!.headers.get("location")!);
    expect(location.origin).toBe("https://glooin.com");
    expect(location.pathname).toBe("/pages/pricing");
    expect(location.searchParams.get("utm_source")).toBe("youtube");
    expect(location.searchParams.get("utm_medium")).toBe("video");
    expect(location.searchParams.has("sub")).toBe(false);
    expect(location.searchParams.has("to")).toBe(false);
    expect(res!.headers.get("cache-control")).toBe("no-store");

    const cookie = setCookie(res!);
    expect(cookie).toContain(`aff=jane.${CLICK_ID}`);
    expect(cookie).toMatch(/Domain=\.?glooin\.com/i);
    expect(cookie).toMatch(/Path=\//);
    expect(cookie).toMatch(/Max-Age=5184000/);
    expect(cookie).toMatch(/SameSite=lax/i);
    expect(cookie).toMatch(/Secure/);
    expect(cookie).not.toMatch(/HttpOnly/i);
  });

  it("uses x-real-ip when x-forwarded-for is absent and keeps destination query params", async () => {
    const fetchMock = clickOk("/pages/pricing?plan=pro");
    const res = await handleAffiliateLink(
      req("http://localhost:3000/jane?plan=basic&utm_campaign=x", { headers: { "x-real-ip": "198.51.100.1" } }),
      opts(fetchMock, { cookieName: "ref", cookieDays: 30, cookieDomain: ".glooin.com" }),
    );
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).ip).toBe("198.51.100.1");
    const location = new URL(res!.headers.get("location")!);
    expect(location.origin).toBe("http://localhost:3000");
    expect(location.searchParams.get("plan")).toBe("pro");
    expect(location.searchParams.get("utm_campaign")).toBe("x");
    const cookie = setCookie(res!);
    expect(cookie).toContain(`ref=jane.${CLICK_ID}`);
    expect(cookie).toMatch(/Max-Age=2592000/);
    expect(cookie).not.toMatch(/Secure/);
    expect(cookie).not.toMatch(/Domain=/i);
  });

  it("never follows an off-site destination from the API", async () => {
    const res = await handleAffiliateLink(req("https://glooin.com/jane"), opts(clickOk("//evil.com/x")));
    expect(new URL(res!.headers.get("location")!).href).toBe("https://glooin.com/");
  });
});

describe("handleAffiliateLink: failures", () => {
  it("returns null on 404", async () => {
    const fetchMock = jest.fn().mockResolvedValue(jsonResponse(404, { message: "Not found" }));
    await expect(handleAffiliateLink(req("https://glooin.com/nobody"), opts(fetchMock))).resolves.toBeNull();
  });

  it("fails open (returns null) on timeout so unknown paths are not hijacked", async () => {
    const fetchMock = jest.fn(() => new Promise<Response>(() => undefined));
    const started = Date.now();
    const res = await handleAffiliateLink(req("https://glooin.com/jane?to=/pages/pricing&sub=yt"), opts(fetchMock, { timeoutMs: 20 }));
    expect(Date.now() - started).toBeLessThan(1000);
    expect(res).toBeNull();
  });

  it.each([
    ["network error", () => Promise.reject(new TypeError("fetch failed"))],
    ["5xx", () => Promise.resolve(jsonResponse(503, {}))],
  ])("fails open (returns null) on %s", async (_label, impl) => {
    const res = await handleAffiliateLink(req("https://glooin.com/jane?utm_source=x"), opts(jest.fn(impl)));
    expect(res).toBeNull();
  });

  it("uses cookieDays and cookieName returned by the API when provided", async () => {
    const fetchMock = jest.fn().mockResolvedValue(
      jsonResponse(200, { clickId: CLICK_ID, slug: "jane", destination: "/", deduplicated: false, cookieDays: 90, cookieName: "sv_aff" }),
    );
    const res = await handleAffiliateLink(req("https://signvoy.com/jane"), opts(fetchMock));
    const cookie = setCookie(res!);
    expect(cookie).toContain(`sv_aff=jane.${CLICK_ID}`);
    expect(cookie).toMatch(/Max-Age=7776000/);
  });
});
