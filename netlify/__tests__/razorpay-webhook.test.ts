import { createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import {
  hashAccessToken,
  orderIndexKey,
  type RegistrationStore,
  type WebinarRegistrationRecord,
} from "../functions/_shared/webinarState";
import {
  razorpayWebhookHandler,
  type WebhookDependencies,
} from "../functions/razorpay-webhook";
import type { RazorpayOrder, RazorpayPayment } from "../functions/verify-payment";

const webhookSecret = "test-webhook-secret";
const accessToken = "a9be5b11-b51b-4ad3-b38b-13af5a1529ac";
const registrationId = "WR-AAAAAAAAAAAAAAAAAAAAAAAA";
const orderId = "order_webinar";

class MemoryStore implements RegistrationStore {
  values = new Map<string, { data: string; etag: string }>();
  version = 0;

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
    const etag = `etag-${++this.version}`;
    this.values.set(key, { data: value, etag });
    return { modified: true, etag };
  }
}

function registration(
  status: WebinarRegistrationRecord["paymentStatus"] = "PENDING",
): WebinarRegistrationRecord {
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
    paymentStatus: status,
    registrationDate: "2026-12-02T00:00:00.000Z",
    razorpayOrderId: orderId,
    razorpayPaymentId: null,
    paymentVerifiedAt: null,
    orderCreationLeaseUntil: 0,
    updatedAt: "2026-12-02T00:00:00.000Z",
  };
}

function webhookEvent(
  event: "payment.captured" | "payment.failed" | "order.paid",
  paymentId = "pay_webinar",
  status = event === "payment.captured" ? "captured" : "failed",
) {
  return {
    event,
    payload: {
      payment: {
        entity: {
          id: paymentId,
          order_id: orderId,
          amount: 14900,
          currency: "INR",
          status,
        },
      },
    },
  };
}

function signedRequest(event: unknown, secret = webhookSecret) {
  const rawBody = JSON.stringify(event);
  const signature = createHmac("sha256", secret).update(rawBody).digest("hex");
  return new Request("https://coderi8.com/api/razorpay-webhook", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-razorpay-signature": signature,
    },
    body: rawBody,
  });
}

function prepareStore(status: WebinarRegistrationRecord["paymentStatus"] = "PENDING") {
  const store = new MemoryStore();
  const record = registration(status);
  store.values.set(`registration:${registrationId}`, {
    data: JSON.stringify(record),
    etag: "registration-etag",
  });
  store.values.set(orderIndexKey(orderId), {
    data: JSON.stringify({ registrationId, orderId }),
    etag: "index-etag",
  });
  return store;
}

function apiPayment(
  paymentId = "pay_webinar",
  status = "captured",
): RazorpayPayment {
  return {
    id: paymentId,
    order_id: orderId,
    amount: 14900,
    currency: "INR",
    status,
  };
}

function apiOrder(status = "paid"): RazorpayOrder {
  return {
    id: orderId,
    amount: 14900,
    currency: "INR",
    status,
    notes: {
      purpose: "webinar_registration",
      registration_id: registrationId,
      webinar_id: "WEB005",
    },
  };
}

function createHandler(store: MemoryStore, overrides: Partial<WebhookDependencies> = {}) {
  return razorpayWebhookHandler({
    secret: webhookSecret,
    store,
    fetchPayment: async (paymentId) => apiPayment(paymentId),
    fetchOrder: async () => apiOrder(),
    now: () => new Date("2026-12-02T00:02:00.000Z"),
    ...overrides,
  });
}

describe("Razorpay payment webhook", () => {
  it("verifies the raw-body HMAC and recovers a captured payment", async () => {
    const store = prepareStore();
    const handler = createHandler(store);
    const response = await handler(signedRequest(webhookEvent("payment.captured")));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ received: true, paymentStatus: "PAID" });
    const saved = JSON.parse(store.values.get(`registration:${registrationId}`)?.data ?? "{}");
    expect(saved).toMatchObject({
      paymentStatus: "PAID",
      razorpayPaymentId: "pay_webinar",
      paymentVerifiedAt: "2026-12-02T00:02:00.000Z",
    });
  });

  it("is idempotent when Razorpay retries a captured event", async () => {
    const store = prepareStore();
    const handler = createHandler(store);
    const event = webhookEvent("payment.captured");
    expect((await handler(signedRequest(event))).status).toBe(200);
    const replay = await handler(signedRequest(event));
    expect(replay.status).toBe(200);
    expect(await replay.json()).toMatchObject({ paymentStatus: "PAID" });
  });

  it("records provider-confirmed failures and later accepts a captured retry", async () => {
    const store = prepareStore();
    let orderLookups = 0;
    const handler = createHandler(store, {
      fetchPayment: async (paymentId) => paymentId === "pay_failed"
        ? apiPayment(paymentId, "failed")
        : apiPayment(paymentId, "captured"),
      fetchOrder: async () => apiOrder(orderLookups++ === 0 ? "attempted" : "paid"),
    });

    const failed = await handler(signedRequest(webhookEvent("payment.failed", "pay_failed")));
    expect(failed.status).toBe(200);
    expect(await failed.json()).toMatchObject({ paymentStatus: "FAILED" });

    const captured = await handler(signedRequest(webhookEvent("payment.captured", "pay_retry")));
    expect(captured.status).toBe(200);
    expect(await captured.json()).toMatchObject({ paymentStatus: "PAID" });
    const saved = JSON.parse(store.values.get(`registration:${registrationId}`)?.data ?? "{}");
    expect(saved).toMatchObject({ paymentStatus: "PAID", razorpayPaymentId: "pay_retry" });
  });

  it("ignores a delayed failure event for an order superseded by a retry", async () => {
    const store = prepareStore();
    const current = JSON.parse(store.values.get(`registration:${registrationId}`)?.data ?? "{}");
    current.razorpayOrderId = "order_current";
    store.values.set(`registration:${registrationId}`, {
      data: JSON.stringify(current),
      etag: "current-order-etag",
    });
    const response = await createHandler(store, {
      fetchPayment: async () => apiPayment("pay_old", "failed"),
      fetchOrder: async () => apiOrder("attempted"),
    })(signedRequest(webhookEvent("payment.failed", "pay_old")));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ received: true, ignored: true });
    const saved = JSON.parse(store.values.get(`registration:${registrationId}`)?.data ?? "{}");
    expect(saved).toMatchObject({
      paymentStatus: "PENDING",
      razorpayOrderId: "order_current",
    });
  });

  it("rejects an invalid signature before querying Razorpay or changing Blobs", async () => {
    const store = prepareStore();
    const fetchPayment = vi.fn(async () => apiPayment());
    const response = await createHandler(store, { fetchPayment })(
      signedRequest(webhookEvent("payment.captured"), "different-secret"),
    );
    expect(response.status).toBe(401);
    expect(fetchPayment).not.toHaveBeenCalled();
    expect(JSON.parse(store.values.get(`registration:${registrationId}`)?.data ?? "{}").paymentStatus)
      .toBe("PENDING");
  });

  it("rejects amount mismatches without updating the registration", async () => {
    const store = prepareStore();
    const response = await createHandler(store, {
      fetchPayment: async () => ({ ...apiPayment(), amount: 1 }),
    })(signedRequest(webhookEvent("payment.captured")));
    expect(response.status).toBe(400);
    expect(JSON.parse(store.values.get(`registration:${registrationId}`)?.data ?? "{}").paymentStatus)
      .toBe("PENDING");
  });

  it("recovers a missing webinar order index from verified Razorpay order notes", async () => {
    const store = prepareStore();
    store.values.delete(orderIndexKey(orderId));
    const fetchPayment = vi.fn(async () => apiPayment());
    const response = await createHandler(store, { fetchPayment })(
      signedRequest(webhookEvent("payment.captured")),
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ paymentStatus: "PAID" });
    expect(fetchPayment).toHaveBeenCalledOnce();
    expect(store.values.has(orderIndexKey(orderId))).toBe(true);
  });

  it("acknowledges unindexed non-webinar payments without retrying", async () => {
    const store = new MemoryStore();
    const fetchPayment = vi.fn(async () => apiPayment());
    const response = await createHandler(store, {
      fetchPayment,
      fetchOrder: async () => ({
        ...apiOrder(),
        notes: { course_id: "python-programming" },
      }),
    })(signedRequest(webhookEvent("payment.captured")));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ received: true, ignored: true });
    expect(fetchPayment).not.toHaveBeenCalled();
  });

  it("keeps the event retryable when the order lookup is unavailable", async () => {
    const store = prepareStore();
    store.values.delete(orderIndexKey(orderId));
    const fetchOrder = vi.fn(async () => {
      throw new Error("RAZORPAY_LOOKUP_TEMPORARY_FAILURE");
    });
    const response = await createHandler(store, { fetchOrder })(
      signedRequest(webhookEvent("payment.captured")),
    );
    expect(response.status).toBe(503);
    expect(fetchOrder).toHaveBeenCalledOnce();
  });

  it("acknowledges unrelated signed Razorpay events without mutating state", async () => {
    const store = prepareStore();
    const fetchPayment = vi.fn(async () => apiPayment());
    const response = await createHandler(store, { fetchPayment })(
      signedRequest(webhookEvent("order.paid")),
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ received: true, ignored: true });
    expect(fetchPayment).not.toHaveBeenCalled();
  });
});
