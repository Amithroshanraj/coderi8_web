import { describe, expect, it } from "vitest";
import {
  registrationIndexKey,
  registrationKey,
  type RegistrationStore,
} from "../functions/_shared/webinarState";
import { createRegistrationHandler } from "../functions/webinar-register";
import { webinars } from "../../src/lib/webinarCatalog";

const environment = {
  WEBINAR_IDEMPOTENCY_SECRET: "test-only-idempotency-secret-with-32-chars",
};

const payload = (webinarId = "WEB005", token = "a9be5b11-b51b-4ad3-b38b-13af5a1529ac") => ({
  fullName: "Test Student",
  email: "STUDENT@example.com",
  mobile: "9876543210",
  collegeName: "Example College",
  department: "Computer Science",
  degree: "B.Tech",
  academicYear: "2nd Year",
  webinarId,
  consent: true,
  idempotencyKey: token,
});

class MemoryStore implements RegistrationStore {
  values = new Map<string, { data: string; etag: string }>();
  sequence = 0;

  async getWithMetadata(key: string) {
    const value = this.values.get(key);
    return value ? { ...value } : null;
  }

  async set(
    key: string,
    value: string,
    options: { onlyIfNew: true } | { onlyIfMatch: string },
  ) {
    const previous = this.values.get(key);
    if ("onlyIfNew" in options && previous) return { modified: false };
    if ("onlyIfMatch" in options && previous?.etag !== options.onlyIfMatch) {
      return { modified: false };
    }
    const etag = `etag-${++this.sequence}`;
    this.values.set(key, { data: value, etag });
    return { modified: true, etag };
  }
}

class FailingIndexStore extends MemoryStore {
  failNextRegistrationIndex = true;

  async set(
    key: string,
    value: string,
    options: { onlyIfNew: true } | { onlyIfMatch: string },
  ) {
    if (key.startsWith("registration-index:") && this.failNextRegistrationIndex) {
      this.failNextRegistrationIndex = false;
      throw new Error("simulated index write failure");
    }
    return super.set(key, value, options);
  }
}

function createHarness(options: {
  env?: Record<string, string | undefined>;
  store?: MemoryStore;
} = {}) {
  const store = options.store ?? new MemoryStore();
  const handler = createRegistrationHandler({
    store,
    env: options.env ?? environment,
    now: () => new Date("2026-10-13T00:00:00.000Z"),
  });
  const send = (data: unknown = payload(), ip = "192.0.2.10") =>
    handler(new Request("https://coderi8.com/api/webinar-register", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "https://coderi8.com" },
      body: JSON.stringify(data),
    }), { ip });
  return { handler, send, store };
}

describe("webinar registration function", () => {
  it("creates a PENDING Netlify Blob record and a monthly export index", async () => {
    const { send, store } = createHarness();
    const response = await send();
    const body = await response.json();
    expect(response.status).toBe(201);
    expect(body).toMatchObject({ webinarId: "WEB005", paymentStatus: "PENDING" });
    expect(body.registrationId).toMatch(/^WR-[0-9A-F]{24}$/);
    expect(body).not.toHaveProperty("whatsappGroupUrl");

    const record = JSON.parse(
      store.values.get(registrationKey(body.registrationId))?.data ?? "{}",
    );
    expect(record).toMatchObject({
      registrationId: body.registrationId,
      email: "student@example.com",
      paymentStatus: "PENDING",
      amount: 14900,
      currency: "INR",
      razorpayOrderId: null,
    });
    expect(record.accessTokenHash).not.toBe(payload().idempotencyKey);
    expect(store.values.get(registrationIndexKey(record.registrationDate, body.registrationId))?.data)
      .toBe(body.registrationId);
  });

  it("does not depend on Apps Script or any outbound registration service", async () => {
    const { send, store } = createHarness();
    const response = await send();
    expect(response.status).toBe(201);
    expect([...store.values.keys()].some((key) => key.startsWith("registration:"))).toBe(true);
    expect([...store.values.keys()].some((key) => key.startsWith("registration-index:"))).toBe(true);
  });

  it("rejects invalid form data on the server", async () => {
    const { send, store } = createHarness();
    const response = await send({ ...payload(), mobile: "123", email: "not-an-email" });
    const body = await response.json();
    expect(response.status).toBe(400);
    expect(body.fieldErrors).toHaveProperty("email");
    expect(body.fieldErrors).toHaveProperty("mobile");
    expect([...store.values.keys()].filter((key) => key.startsWith("registration:"))).toHaveLength(0);
  });

  it.each([
    ["missing idempotency secret", { WEBINAR_IDEMPOTENCY_SECRET: undefined }],
    ["short idempotency secret", { WEBINAR_IDEMPOTENCY_SECRET: "too-short" }],
  ])("fails closed with %s", async (_label, env) => {
    const { send, store } = createHarness({ env });
    const response = await send();
    expect(response.status).toBe(503);
    expect(store.values.size).toBe(0);
  });

  it("returns a saved result for a repeated token without duplicating registration", async () => {
    const { send, store } = createHarness();
    const first = await send();
    const retry = await send();
    expect(first.status).toBe(201);
    expect(retry.status).toBe(200);
    expect((await retry.json()).replayed).toBe(true);
    expect([...store.values.keys()].filter((key) => key.startsWith("registration:"))).toHaveLength(1);
  });

  it("repairs a failed monthly index write when the same submission retries", async () => {
    const store = new FailingIndexStore();
    const { send } = createHarness({ store });
    expect((await send()).status).toBe(503);
    expect([...store.values.keys()].filter((key) => key.startsWith("registration:"))).toHaveLength(1);

    const retry = await send();
    expect(retry.status).toBe(201);
    expect([...store.values.keys()].filter((key) => key.startsWith("registration:"))).toHaveLength(1);
    expect([...store.values.keys()].filter((key) => key.startsWith("registration-index:"))).toHaveLength(1);
  });

  it("rejects a second registration for the same normalized email and webinar", async () => {
    const { send, store } = createHarness();
    expect((await send()).status).toBe(201);
    const second = await send(payload("WEB005", "a9be5b11-b51b-4ad3-b38b-13af5a1529ad"));
    expect(second.status).toBe(409);
    expect([...store.values.keys()].filter((key) => key.startsWith("registration:"))).toHaveLength(1);
  });

  it("rejects webinar IDs that are not configured", async () => {
    const { send, store } = createHarness();
    expect((await send()).status).toBe(201);
    expect((await send(payload("WEB001", "a9be5b11-b51b-4ad3-b38b-13af5a1529ad"))).status).toBe(400);
    expect([...store.values.keys()].filter((key) => key.startsWith("registration:"))).toHaveLength(1);
  });

  it("rejects concurrent duplicate submissions while preserving one record", async () => {
    const { send, store } = createHarness();
    const [first, second] = await Promise.all([
      send(payload("WEB005", "a9be5b11-b51b-4ad3-b38b-13af5a1529ac")),
      send(payload("WEB005", "a9be5b11-b51b-4ad3-b38b-13af5a1529ad")),
    ]);
    expect([first.status, second.status].sort()).toEqual([201, 409]);
    expect([...store.values.keys()].filter((key) => key.startsWith("registration:"))).toHaveLength(1);
  });

  it("limits repeated attempts from one client", async () => {
    const { send } = createHarness();
    const responses = [];
    for (let index = 0; index < 6; index += 1) {
      const token = `a9be5b11-b51b-4ad3-b38b-${String(index).padStart(12, "0")}`;
      responses.push(await send(payload("WEB005", token)));
    }
    expect(responses[5].status).toBe(429);
  });

  it("rejects cross-origin browser requests", async () => {
    const { handler } = createHarness();
    const crossOrigin = await handler(new Request("https://coderi8.com/api/webinar-register", {
      method: "POST",
      headers: { origin: "https://attacker.example" },
      body: JSON.stringify(payload()),
    }), { ip: "192.0.2.10" });
    expect(crossOrigin.status).toBe(403);
  });

  it("allows an explicitly configured origin behind a local proxy", async () => {
    const { handler } = createHarness();
    const previousAllowedOrigins = process.env.WEB_ALLOWED_ORIGINS;
    process.env.WEB_ALLOWED_ORIGINS = "https://arab-home-lending-entry.trycloudflare.com";
    try {
      const response = await handler(new Request("http://localhost:65074/api/webinar-register", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://arab-home-lending-entry.trycloudflare.com",
        },
        body: JSON.stringify(payload()),
      }), { ip: "192.0.2.10" });
      expect(response.status).toBe(201);
    } finally {
      if (previousAllowedOrigins === undefined) {
        delete process.env.WEB_ALLOWED_ORIGINS;
      } else {
        process.env.WEB_ALLOWED_ORIGINS = previousAllowedOrigins;
      }
    }
  });

  it("returns only configured webinar IDs", () => {
    expect(webinars.map((webinar) => webinar.id)).toEqual(["WEB005"]);
  });
});
