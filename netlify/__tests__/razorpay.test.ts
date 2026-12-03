import { afterEach, describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";
import { createOrderHandler } from "../functions/create-order";
import { verifyPaymentHandler } from "../functions/verify-payment";
import {
  hashAccessToken,
  orderIndexKey,
  type RegistrationStore,
  type WebinarRegistrationRecord,
} from "../functions/_shared/webinarState";

const credentials = {
  RAZORPAY_KEY_ID: "rzp_test_key",
  RAZORPAY_KEY_SECRET: "test-secret",
};
const accessToken = "a9be5b11-b51b-4ad3-b38b-13af5a1529ac";
const registrationId = "WR-AAAAAAAAAAAAAAAAAAAAAAAA";

function request(path: string, body: unknown) {
  return new Request(`https://coderi8.com${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "https://coderi8.com",
    },
    body: JSON.stringify(body),
  });
}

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
    options: { onlyIfNew?: boolean; onlyIfMatch?: string } = {},
  ) {
    const previous = this.values.get(key);
    if (options.onlyIfNew && previous) return { modified: false };
    if (options.onlyIfMatch && previous?.etag !== options.onlyIfMatch) return { modified: false };
    const etag = `etag-${++this.sequence}`;
    this.values.set(key, { data: value, etag });
    return { modified: true, etag };
  }
}

function registration(overrides: Partial<WebinarRegistrationRecord> = {}): WebinarRegistrationRecord {
  return {
    registrationId,
    accessTokenHash: hashAccessToken(accessToken),
    fullName: "Test Student",
    email: "student@example.com",
    mobile: "9876543210",
    collegeName: "Example College",
    department: "Computer Science",
    degree: "B.Tech",
    academicYear: "2nd Year",
    webinarId: "WEB005",
    webinarName: "Skillverse",
    amount: 14900,
    currency: "INR",
    paymentStatus: "PENDING",
    registrationDate: "2026-10-13T00:00:00.000Z",
    razorpayOrderId: "order_webinar",
    razorpayPaymentId: null,
    paymentVerifiedAt: null,
    orderCreationLeaseUntil: 0,
    updatedAt: "2026-10-13T00:00:00.000Z",
    ...overrides,
  };
}

const signatureFor = (orderId = "order_test", paymentId = "pay_test") =>
  createHmac("sha256", credentials.RAZORPAY_KEY_SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

const providerOrder = (overrides: Record<string, unknown> = {}) => ({
  id: "order_test",
  amount: 99_900,
  currency: "INR",
  status: "paid",
  notes: { course_id: "python-programming", course_name: "Python Programming" },
  ...overrides,
});
const providerPayment = (overrides: Record<string, unknown> = {}) => ({
  id: "pay_test",
  order_id: "order_test",
  amount: 99_900,
  currency: "INR",
  status: "captured",
  ...overrides,
});

afterEach(() => vi.restoreAllMocks());

describe("Razorpay functions", () => {
  it("creates a course order using the server-side course amount", async () => {
    const createOrder = vi.fn(async (options: { amount: number; currency: string }) => ({
      id: "order_test",
      amount: options.amount,
      currency: options.currency,
    }));
    const response = await createOrderHandler({ env: credentials, createOrder })(
      request("/api/create-order", { courseId: "python-programming", amount: 1 }),
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      order_id: "order_test",
      amount: 99_900,
      currency: "INR",
    });
    expect(createOrder).toHaveBeenCalledWith(expect.objectContaining({
      amount: 99_900,
      currency: "INR",
      notes: { course_id: "python-programming", course_name: "Python Programming" },
    }));
  });

  it.each(["unknown", "toString"])("rejects unknown course %s without creating an order", async (courseId) => {
    const createOrder = vi.fn();
    const response = await createOrderHandler({ env: credentials, createOrder })(
      request("/api/create-order", { courseId }),
    );
    expect(response.status).toBe(400);
    expect(createOrder).not.toHaveBeenCalled();
  });

  it.each([
    ["empty order ID", { id: "" }],
    ["non-INR currency", { currency: "USD" }],
    ["incorrect amount", { amount: 100 }],
  ])("rejects a course order response with %s", async (_label, override) => {
    const response = await createOrderHandler({
      env: credentials,
      createOrder: async (options) => ({
        id: "order_test",
        amount: options.amount,
        currency: options.currency,
        ...override,
      }),
    })(request("/api/create-order", { courseId: "python-programming" }));
    expect(response.status).toBe(500);
  });

  it("creates a fixed-price webinar order and stores its server-issued ID", async () => {
    const store = new MemoryStore();
    await store.set(
      `registration:${registrationId}`,
      JSON.stringify(registration({ razorpayOrderId: null })),
      { onlyIfNew: true },
    );
    const createOrder = vi.fn(async (options: { amount: number; currency: "INR" }) => ({
      id: "order_webinar",
      amount: options.amount,
      currency: options.currency,
    }));
    const handler = createOrderHandler({
      env: credentials,
      store,
      createOrder,
      now: () => new Date("2026-12-02T00:00:00.000Z"),
    });
    const response = await handler(request("/api/create-order", {
      productType: "webinar",
      registrationId,
      accessToken,
      amount: 1,
      currency: "USD",
    }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      order_id: "order_webinar",
      amount: 14900,
      currency: "INR",
    });
    expect(createOrder).toHaveBeenCalledWith(expect.objectContaining({
      amount: 14900,
      currency: "INR",
      notes: {
        purpose: "webinar_registration",
        registration_id: registrationId,
        webinar_id: "WEB005",
      },
    }));
    const saved = JSON.parse((await store.getWithMetadata(`registration:${registrationId}`))?.data ?? "{}");
    expect(saved).toMatchObject({
      razorpayOrderId: "order_webinar",
      paymentStatus: "PENDING",
    });
    expect(JSON.parse((await store.getWithMetadata(orderIndexKey("order_webinar")))?.data ?? "{}"))
      .toEqual({ registrationId, orderId: "order_webinar" });
    const retry = await handler(request("/api/create-order", {
      productType: "webinar",
      registrationId,
      accessToken,
    }));
    expect(retry.status).toBe(200);
    expect(await retry.json()).toMatchObject({ order_id: "order_webinar" });
    expect(createOrder).toHaveBeenCalledTimes(1);
  });

  it("does not persist a webinar order if Razorpay returns the wrong amount", async () => {
    const store = new MemoryStore();
    await store.set(
      `registration:${registrationId}`,
      JSON.stringify(registration({ razorpayOrderId: null })),
      { onlyIfNew: true },
    );
    const response = await createOrderHandler({
      env: credentials,
      store,
      createOrder: async (options) => ({
        id: "order_wrong_amount",
        amount: options.amount - 1,
        currency: options.currency,
      }),
    })(request("/api/create-order", {
      productType: "webinar",
      registrationId,
      accessToken,
    }));
    expect(response.status).toBe(500);
    const saved = JSON.parse((await store.getWithMetadata(`registration:${registrationId}`))?.data ?? "{}");
    expect(saved.razorpayOrderId).toBeNull();
    expect(saved.orderCreationLeaseUntil).toBe(0);
  });

  it("returns a controlled error and logs only safe details when order creation and lease cleanup fail", async () => {
    class CleanupFailingStore extends MemoryStore {
      setCalls = 0;

      override async set(
        key: string,
        value: string,
        options: { onlyIfNew?: boolean; onlyIfMatch?: string } = {},
      ) {
        this.setCalls += 1;
        if (this.setCalls === 3) {
          throw Object.assign(new Error("private storage detail"), { code: "BLOB_WRITE_FAILED" });
        }
        return super.set(key, value, options);
      }
    }

    const store = new CleanupFailingStore();
    await store.set(
      `registration:${registrationId}`,
      JSON.stringify(registration({ razorpayOrderId: null })),
      { onlyIfNew: true },
    );
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await createOrderHandler({
      env: credentials,
      store,
      createOrder: async () => {
        throw Object.assign(new Error("private provider detail"), {
          code: "RAZORPAY_TEMPORARY_FAILURE",
          statusCode: 502,
        });
      },
    })(request("/api/create-order", {
      productType: "webinar",
      registrationId,
      accessToken,
    }));

    expect(response.status).toBe(500);
    expect(errorLog.mock.calls).toEqual([
      ["Razorpay webinar order creation failed", {
        code: "RAZORPAY_TEMPORARY_FAILURE",
        statusCode: 502,
      }],
      ["Webinar order-creation lease cleanup failed", { code: "BLOB_WRITE_FAILED" }],
    ]);
  });

  it("rejects a registration without its unguessable access token", async () => {
    const store = new MemoryStore();
    await store.set(`registration:${registrationId}`, JSON.stringify(registration()), { onlyIfNew: true });
    const createOrder = vi.fn();
    const response = await createOrderHandler({ env: credentials, store, createOrder })(
      request("/api/create-order", {
        productType: "webinar",
        registrationId,
        accessToken: "wrong",
      }),
    );
    expect(response.status).toBe(404);
    expect(createOrder).not.toHaveBeenCalled();
  });

  it("verifies Razorpay signature and confirms provider-side order/payment details", async () => {
    const handler = verifyPaymentHandler({
      secret: credentials.RAZORPAY_KEY_SECRET,
      fetchPayment: async () => providerPayment(),
      fetchOrder: async () => providerOrder(),
    });
    const valid = await handler(request("/api/verify-payment", {
      razorpay_order_id: "order_test",
      razorpay_payment_id: "pay_test",
      razorpay_signature: signatureFor(),
    }));
    expect(valid.status).toBe(200);
    expect(await valid.json()).toEqual({ verified: true });

    const invalid = await handler(request("/api/verify-payment", {
      razorpay_order_id: "order_test",
      razorpay_payment_id: "pay_test",
      razorpay_signature: "0".repeat(64),
    }));
    expect(invalid.status).toBe(400);
    expect(await invalid.json()).not.toHaveProperty("verified");
  });

  it("marks a webinar paid only after verifying its order, payment and signature", async () => {
    const store = new MemoryStore();
    await store.set(`registration:${registrationId}`, JSON.stringify(registration()), { onlyIfNew: true });
    const handler = verifyPaymentHandler({
      secret: credentials.RAZORPAY_KEY_SECRET,
      store,
      fetchPayment: async () => providerPayment({
        id: "pay_webinar",
        order_id: "order_webinar",
        amount: 14900,
      }),
      fetchOrder: async () => providerOrder({
        id: "order_webinar",
        amount: 14900,
        notes: {
          purpose: "webinar_registration",
          registration_id: registrationId,
          webinar_id: "WEB005",
        },
      }),
      now: () => new Date("2026-12-02T00:00:00.000Z"),
    });
    const response = await handler(request("/api/verify-payment", {
      productType: "webinar",
      registrationId,
      accessToken,
      razorpay_order_id: "order_webinar",
      razorpay_payment_id: "pay_webinar",
      razorpay_signature: signatureFor("order_webinar", "pay_webinar"),
    }));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      verified: true,
      registrationId,
      paymentStatus: "PAID",
      paymentId: "pay_webinar",
    });
    const saved = JSON.parse((await store.getWithMetadata(`registration:${registrationId}`))?.data ?? "{}");
    expect(saved).toMatchObject({
      paymentStatus: "PAID",
      razorpayPaymentId: "pay_webinar",
      paymentVerifiedAt: "2026-12-02T00:00:00.000Z",
    });

    const replay = await handler(request("/api/verify-payment", {
      productType: "webinar",
      registrationId,
      accessToken,
      razorpay_order_id: "order_webinar",
      razorpay_payment_id: "pay_webinar",
      razorpay_signature: signatureFor("order_webinar", "pay_webinar"),
    }));
    expect(replay.status).toBe(200);
  });

  it("rejects an invalid webinar signature before contacting Razorpay or the database", async () => {
    const store = new MemoryStore();
    await store.set(`registration:${registrationId}`, JSON.stringify(registration()), { onlyIfNew: true });
    const fetchPayment = vi.fn(async () => providerPayment());
    const response = await verifyPaymentHandler({
      secret: credentials.RAZORPAY_KEY_SECRET,
      store,
      fetchPayment,
      fetchOrder: async () => providerOrder(),
    })(request("/api/verify-payment", {
      productType: "webinar",
      registrationId,
      accessToken,
      razorpay_order_id: "order_webinar",
      razorpay_payment_id: "pay_webinar",
      razorpay_signature: "0".repeat(64),
    }));
    expect(response.status).toBe(400);
    expect(fetchPayment).not.toHaveBeenCalled();
  });

  it("rejects webinar amount and order mismatches without recording payment", async () => {
    const store = new MemoryStore();
    await store.set(`registration:${registrationId}`, JSON.stringify(registration()), { onlyIfNew: true });
    const handler = verifyPaymentHandler({
      secret: credentials.RAZORPAY_KEY_SECRET,
      store,
      fetchPayment: async () => providerPayment({
        id: "pay_webinar",
        order_id: "order_webinar",
        amount: 1,
      }),
      fetchOrder: async () => providerOrder({
        id: "order_webinar",
        amount: 1,
        notes: {
          purpose: "webinar_registration",
          registration_id: registrationId,
          webinar_id: "WEB005",
        },
      }),
    });
    const response = await handler(request("/api/verify-payment", {
      productType: "webinar",
      registrationId,
      accessToken,
      razorpay_order_id: "order_webinar",
      razorpay_payment_id: "pay_webinar",
      razorpay_signature: signatureFor("order_webinar", "pay_webinar"),
    }));
    expect(response.status).toBe(400);
    const saved = JSON.parse((await store.getWithMetadata(`registration:${registrationId}`))?.data ?? "{}");
    expect(saved.paymentStatus).toBe("PENDING");
  });

  it("requires order, payment and signature fields", async () => {
    const handler = verifyPaymentHandler({ secret: credentials.RAZORPAY_KEY_SECRET });
    const response = await handler(request("/api/verify-payment", { razorpay_order_id: "order_test" }));
    expect(response.status).toBe(400);
  });
});
