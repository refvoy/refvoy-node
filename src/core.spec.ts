import {
  BASE_RESERVED_SLUGS,
  formatAffiliateCookie,
  isReferralPath,
  isSafeRelativePath,
  parseAffiliateCookie,
  RefvoyClient,
  RefvoyError,
  readAffiliateCookie,
} from "./index";

const CLICK_ID = "3f2b8c1e-4d5a-4e6f-9a7b-1c2d3e4f5a6b";

describe("isReferralPath", () => {
  it("matches a single segment slug", () => {
    expect(isReferralPath("/jane")).toBe("jane");
    expect(isReferralPath("/jane-doe-99")).toBe("jane-doe-99");
  });

  it("ignores one trailing slash", () => {
    expect(isReferralPath("/jane/")).toBe("jane");
    expect(isReferralPath("/jane//")).toBeNull();
  });

  it("ignores nested paths and the root", () => {
    expect(isReferralPath("/jane/extra")).toBeNull();
    expect(isReferralPath("/")).toBeNull();
    expect(isReferralPath("")).toBeNull();
  });

  it("normalizes uppercase", () => {
    expect(isReferralPath("/Jane")).toBe("jane");
    expect(isReferralPath("/JANE-DOE/")).toBe("jane-doe");
  });

  it("rejects strings that do not match the slug pattern", () => {
    expect(isReferralPath("/ab")).toBeNull();
    expect(isReferralPath("/-jane")).toBeNull();
    expect(isReferralPath("/jane.png")).toBeNull();
    expect(isReferralPath("/favicon.ico")).toBeNull();
    expect(isReferralPath(`/${"a".repeat(31)}`)).toBeNull();
  });

  it("rejects base reserved slugs", () => {
    expect(isReferralPath("/pricing")).toBeNull();
    expect(isReferralPath("/Login/")).toBeNull();
    for (const reserved of BASE_RESERVED_SLUGS) expect(isReferralPath(`/${reserved}`)).toBeNull();
  });

  it("rejects custom reserved slugs case-insensitively", () => {
    expect(isReferralPath("/recorder", ["recorder"])).toBeNull();
    expect(isReferralPath("/recorder", ["Recorder"])).toBeNull();
    expect(isReferralPath("/jane", ["recorder"])).toBe("jane");
  });
});

describe("isSafeRelativePath", () => {
  it.each(["/", "/pages/pricing", "/a?b=c#d"])("accepts %s", (p) => expect(isSafeRelativePath(p)).toBe(true));
  it.each(["//evil.com", "https://evil.com", "/\\evil.com", "evil.com", "javascript:alert(1)", "/a\nb", ""])(
    "rejects %j",
    (p) => expect(isSafeRelativePath(p)).toBe(false),
  );
});

describe("affiliate cookie helpers", () => {
  it("formats with and without a click id", () => {
    expect(formatAffiliateCookie("jane", CLICK_ID)).toBe(`jane.${CLICK_ID}`);
    expect(formatAffiliateCookie("jane", null)).toBe("jane");
  });

  it("round-trips", () => {
    expect(parseAffiliateCookie(formatAffiliateCookie("jane", CLICK_ID))).toEqual({ slug: "jane", clickId: CLICK_ID });
    expect(parseAffiliateCookie(formatAffiliateCookie("jane", null))).toEqual({ slug: "jane", clickId: null });
  });

  it("rejects malformed values", () => {
    expect(parseAffiliateCookie("")).toBeNull();
    expect(parseAffiliateCookie(null)).toBeNull();
    expect(parseAffiliateCookie("ab")).toBeNull();
    expect(parseAffiliateCookie("jane.not-a-uuid")).toBeNull();
    expect(parseAffiliateCookie(`jane.${CLICK_ID}.x`)).toBeNull();
    expect(parseAffiliateCookie("bad slug")).toBeNull();
  });

  it("reads from a Cookie header", () => {
    const header = `theme=dark; aff=jane.${CLICK_ID}; other=1`;
    expect(readAffiliateCookie(header)).toEqual({ slug: "jane", clickId: CLICK_ID });
    expect(readAffiliateCookie("ref=jane", "ref")).toEqual({ slug: "jane", clickId: null });
    expect(readAffiliateCookie("theme=dark")).toBeNull();
    expect(readAffiliateCookie(undefined)).toBeNull();
    expect(readAffiliateCookie("xaff=jane")).toBeNull();
  });
});

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

const EVENT_RESPONSE = {
  outcome: "recorded",
  reason: null,
  conversionId: "11111111-1111-4111-8111-111111111111",
  commissionId: "22222222-2222-4222-8222-222222222222",
  commissionCents: 600,
};

function client(fetchMock: jest.Mock, extra: Partial<ConstructorParameters<typeof RefvoyClient>[0]> = {}) {
  return new RefvoyClient({
    apiUrl: "https://api.example.com/",
    apiKey: "pk_test",
    fetch: fetchMock as unknown as typeof fetch,
    retryDelayMs: 1,
    ...extra,
  });
}

const sale = {
  customerRef: "cus_1",
  idempotencyKey: "evt_1",
  externalId: "pi_1",
  amountCents: 2000,
  currency: "USD",
};

describe("RefvoyClient", () => {
  it("posts events with auth, JSON and the type set", async () => {
    const fetchMock = jest.fn().mockResolvedValue(jsonResponse(200, EVENT_RESPONSE));
    const res = await client(fetchMock).trackSale({ ...sale, affiliateCookie: `jane.${CLICK_ID}` });
    expect(res).toEqual(EVENT_RESPONSE);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.example.com/v1/events");
    expect(init.method).toBe("POST");
    expect(init.headers.Authorization).toBe("Bearer pk_test");
    expect(init.headers["Content-Type"]).toBe("application/json");
    const body = JSON.parse(init.body);
    expect(body).toMatchObject({ type: "sale", ...sale, affSlug: "jane", clickId: CLICK_ID });
    expect(body.affiliateCookie).toBeUndefined();
    expect(typeof body.occurredAt).toBe("string");
  });

  it("does not override explicit clickId/affSlug and ignores invalid cookies", async () => {
    const fetchMock = jest.fn().mockResolvedValue(jsonResponse(200, EVENT_RESPONSE));
    const c = client(fetchMock);
    await c.trackLead({ customerRef: "u1", idempotencyKey: "k", affSlug: "bob", affiliateCookie: "jane" });
    await c.trackLead({ customerRef: "u1", idempotencyKey: "k2", affiliateCookie: "%%%" });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).affSlug).toBe("bob");
    const second = JSON.parse(fetchMock.mock.calls[1][1].body);
    expect(second.affSlug).toBeUndefined();
    expect(second.clickId).toBeUndefined();
  });

  it("recordClick returns the click, or null on 404", async () => {
    const click = { clickId: CLICK_ID, slug: "jane", destination: "/", deduplicated: false };
    const fetchMock = jest.fn().mockResolvedValueOnce(jsonResponse(200, click)).mockResolvedValueOnce(jsonResponse(404, {}));
    const c = client(fetchMock);
    await expect(c.recordClick({ slug: "jane" })).resolves.toEqual(click);
    await expect(c.recordClick({ slug: "nobody" })).resolves.toBeNull();
    expect(fetchMock.mock.calls[0][0]).toBe("https://api.example.com/v1/clicks");
  });

  it("retries 5xx, 429 and network errors, then succeeds", async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce(jsonResponse(503, { message: "down" }))
      .mockResolvedValueOnce(jsonResponse(429, {}))
      .mockRejectedValueOnce(new TypeError("fetch failed"))
      .mockResolvedValueOnce(jsonResponse(200, EVENT_RESPONSE));
    await expect(client(fetchMock).trackSale(sale)).resolves.toEqual(EVENT_RESPONSE);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it("throws RefvoyError with status and body after the final failure", async () => {
    const fetchMock = jest.fn().mockImplementation(async () => jsonResponse(500, { message: "boom" }));
    const err = await client(fetchMock, { retries: 2 }).trackSale(sale).catch((e) => e);
    expect(err).toBeInstanceOf(RefvoyError);
    expect(err.status).toBe(500);
    expect(err.body).toEqual({ message: "boom" });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("never retries a 400", async () => {
    const fetchMock = jest.fn().mockResolvedValue(jsonResponse(400, { message: ["bad"] }));
    const err = await client(fetchMock).trackSale(sale).catch((e) => e);
    expect(err).toBeInstanceOf(RefvoyError);
    expect(err.status).toBe(400);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not retry a 401 and surfaces null status for network failures", async () => {
    const unauthorized = jest.fn().mockResolvedValue(jsonResponse(401, {}));
    await expect(client(unauthorized).trackLead({ customerRef: "u", idempotencyKey: "k" })).rejects.toMatchObject({ status: 401 });
    expect(unauthorized).toHaveBeenCalledTimes(1);

    const offline = jest.fn().mockRejectedValue(new TypeError("fetch failed"));
    await expect(client(offline, { retries: 1 }).trackLead({ customerRef: "u", idempotencyKey: "k" })).rejects.toMatchObject({
      status: null,
    });
    expect(offline).toHaveBeenCalledTimes(2);
  });

  it("times out a hung attempt and retries it", async () => {
    const fetchMock = jest
      .fn()
      .mockImplementationOnce(
        (_url: string, init: RequestInit) =>
          new Promise((_resolve, reject) => init.signal?.addEventListener("abort", () => reject(new Error("aborted")))),
      )
      .mockResolvedValueOnce(jsonResponse(200, EVENT_RESPONSE));
    await expect(client(fetchMock, { timeoutMs: 20 }).trackSale(sale)).resolves.toEqual(EVENT_RESPONSE);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("uses exponential backoff with jitter", async () => {
    jest.useFakeTimers();
    try {
      jest.spyOn(Math, "random").mockReturnValue(0);
      const fetchMock = jest.fn().mockImplementation(async () => jsonResponse(502, {}));
      const c = new RefvoyClient({ apiUrl: "https://api.example.com", apiKey: "pk", fetch: fetchMock as unknown as typeof fetch });
      const promise = c.trackSale(sale).catch((e) => e);
      await jest.advanceTimersByTimeAsync(0);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      await jest.advanceTimersByTimeAsync(199);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      await jest.advanceTimersByTimeAsync(1);
      expect(fetchMock).toHaveBeenCalledTimes(2);
      await jest.advanceTimersByTimeAsync(400);
      expect(fetchMock).toHaveBeenCalledTimes(3);
      await jest.advanceTimersByTimeAsync(799);
      expect(fetchMock).toHaveBeenCalledTimes(3);
      await jest.advanceTimersByTimeAsync(1);
      expect(fetchMock).toHaveBeenCalledTimes(4);
      const err = await promise;
      expect(err).toBeInstanceOf(RefvoyError);
      expect(err.status).toBe(502);
    } finally {
      jest.restoreAllMocks();
      jest.useRealTimers();
    }
  });
});
