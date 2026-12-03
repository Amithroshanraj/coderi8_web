import { describe, expect, it } from "vitest";
import { webinarPaymentFailedHandler } from "../functions/webinar-payment-failed";
import {
  hashAccessToken,
  type RegistrationStore,
  type WebinarRegistrationRecord,
} from "../functions/_shared/webinarState";

const accessToken = "a9be5b11-b51b-4ad3-b38b-13af5a1529ac";
const registrationId = "WR-AAAAAAAAAAAAAAAAAAAAAAAA";
const orderId = "order_webinar";
const paymentId = "pay_webinar";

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
    options: { onlyIfNew?: boolean; onlyIfMatch?: string } = {},
  ) {
    const previous = this.values.get(key);
    if (options.onlyIfNew && previous) return { modified: false };
    if (options.onlyIfMatch && previous?.etag !== options.onlyIfMatch) return { modified: false };
    const etag = `etag-${++this.version}`;
    this.values.set(key, { data: value, etag });
    return { modified: true, etag };
  }
}

function registration(): WebinarRegistrationRecord {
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
    registrationDate: "2026-12-02T00:00:00.000Z",
    razorpayOrderId: orderId,
    razorpayPaymentId: null,
    paymentVerifiedAt: null,
    orderCreationLeaseUntil: 0,
    updatedAt: "2026-12-02T00:00:00.000Z",
  };
}

function request() {
  return new Request("https://coderi8.com/api/webinar-payment-failed", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "https://coderi8.com",
    },
    body: JSON.stringify({
      registrationId,
      accessToken,
      razorpay_order_id: orderId,
      razorpay_payment_id: paymentId,
    }),
  });
}

const failedPayment = {
  id: paymentId,
  order_id: orderId,
  amount: 14900,
  currency: "INR",
  status: "failed",
};
const failedOrder = {
  id: orderId,
  amount: 14900,
  currency: "INR",
  status: "attempted",
  notes: {
    purpose: "webinar_registration",
    registration_id: registrationId,
    webinar_id: "WEB005",
  },
};

describe("webinar payment failure recording", () => {
  it("records FAILED only after Razorpay confirms the failed order", async () => {
    const store = new MemoryStore();
    await store.set(`registration:${registrationId}`, JSON.stringify(registration()), { onlyIfNew: true });
    const handler = webinarPaymentFailedHandler({
      secret: "test-secret",
      store,
      fetchPayment: async () => failedPayment,
      fetchOrder: async () => failedOrder,
      now: () => new Date("2026-12-02T00:02:00.000Z"),
    });

    const response = await handler(request());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ recorded: true, paymentStatus: "FAILED" });
    const stored = JSON.parse((await store.getWithMetadata(`registration:${registrationId}`))?.data ?? "{}");
    expect(stored).toMatchObject({
      paymentStatus: "FAILED",
      razorpayPaymentId: paymentId,
    });

    const replay = await handler(request());
    expect(replay.status).toBe(200);
    expect(await replay.json()).not.toHaveProperty("communityUrl");
  });

  it("does not record a client-reported failure when the provider says otherwise", async () => {
    const store = new MemoryStore();
    await store.set(`registration:${registrationId}`, JSON.stringify(registration()), { onlyIfNew: true });
    const response = await webinarPaymentFailedHandler({
      secret: "test-secret",
      store,
      fetchPayment: async () => ({ ...failedPayment, status: "captured" }),
      fetchOrder: async () => ({ ...failedOrder, status: "paid" }),
    })(request());
    expect(response.status).toBe(400);
    const stored = JSON.parse((await store.getWithMetadata(`registration:${registrationId}`))?.data ?? "{}");
    expect(stored.paymentStatus).toBe("PENDING");
  });
});
