import { describe, expect, it, vi } from "vitest";
import { webinarStatusHandler } from "../functions/webinar-status";
import {
  hashAccessToken,
  type RegistrationStore,
  type WebinarRegistrationRecord,
} from "../functions/_shared/webinarState";

const accessToken = "a9be5b11-b51b-4ad3-b38b-13af5a1529ac";
const registrationId = "WR-AAAAAAAAAAAAAAAAAAAAAAAA";
const inviteUrl = "https://chat.whatsapp.com/test-invitation";

class MemoryStore implements RegistrationStore {
  values = new Map<string, { data: string; etag: string }>();

  async getWithMetadata(key: string) {
    const value = this.values.get(key);
    return value ? { ...value } : null;
  }

  async set(key: string, value: string) {
    this.values.set(key, { data: value, etag: "etag" });
    return { modified: true, etag: "etag" };
  }
}

function registration(
  paymentStatus: WebinarRegistrationRecord["paymentStatus"] = "PENDING",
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
    paymentStatus,
    registrationDate: "2026-12-02T00:00:00.000Z",
    razorpayOrderId: paymentStatus === "PAID" ? "order_webinar" : null,
    razorpayPaymentId: paymentStatus === "PAID" ? "pay_webinar" : null,
    paymentVerifiedAt: paymentStatus === "PAID" ? "2026-12-02T00:01:00.000Z" : null,
    orderCreationLeaseUntil: 0,
    updatedAt: "2026-12-02T00:01:00.000Z",
  };
}

function request(body: unknown) {
  return new Request("https://coderi8.com/api/webinar-status", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "https://coderi8.com",
    },
    body: JSON.stringify(body),
  });
}

const paidPayment = {
  id: "pay_webinar",
  order_id: "order_webinar",
  amount: 14900,
  currency: "INR",
  status: "captured",
};
const paidOrder = {
  id: "order_webinar",
  amount: 14900,
  currency: "INR",
  status: "paid",
  notes: {
    purpose: "webinar_registration",
    registration_id: registrationId,
    webinar_id: "WEB005",
  },
};

describe("webinar status endpoint", () => {
  it.each(["PENDING", "FAILED"] as const)("does not expose student or WhatsApp data for %s registrations", async (status) => {
    const store = new MemoryStore();
    await store.set(`registration:${registrationId}`, JSON.stringify(registration(status)));
    const response = await webinarStatusHandler({
      secret: "test-secret",
      store,
      env: { WHATSAPP_COMMUNITY_URL: inviteUrl },
    })(request({ registrationId, accessToken }));
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toEqual({ paymentStatus: status });
    expect(body).not.toHaveProperty("communityUrl");
    expect(body).not.toHaveProperty("studentName");
  });

  it("does not reveal a paid registration without its access token", async () => {
    const store = new MemoryStore();
    await store.set(`registration:${registrationId}`, JSON.stringify(registration("PAID")));
    const fetchPayment = vi.fn(async () => paidPayment);
    const fetchOrder = vi.fn(async () => paidOrder);
    const response = await webinarStatusHandler({
      secret: "test-secret",
      store,
      fetchPayment,
      fetchOrder,
      env: { WHATSAPP_COMMUNITY_URL: inviteUrl },
    })(request({ registrationId, accessToken: "wrong" }));
    expect(response.status).toBe(404);
    expect(fetchPayment).not.toHaveBeenCalled();
  });

  it("does not grant access when the success route is opened directly without credentials", async () => {
    const store = new MemoryStore();
    await store.set(`registration:${registrationId}`, JSON.stringify(registration("PENDING")));
    const response = await webinarStatusHandler({
      secret: "test-secret",
      store,
      fetchPayment: async () => paidPayment,
      fetchOrder: async () => paidOrder,
      env: { WHATSAPP_COMMUNITY_URL: inviteUrl },
    })(request({}));
    expect(response.status).toBe(400);
    expect(await response.json()).not.toHaveProperty("communityUrl");
  });

  it("returns payment-confirmed details and the configured invite after provider validation", async () => {
    const store = new MemoryStore();
    await store.set(`registration:${registrationId}`, JSON.stringify(registration("PAID")));
    const handler = webinarStatusHandler({
      secret: "test-secret",
      store,
      fetchPayment: async () => paidPayment,
      fetchOrder: async () => paidOrder,
      env: { WHATSAPP_COMMUNITY_URL: inviteUrl },
    });
    const body = await (await handler(request({ registrationId, accessToken }))).json();
    expect(body).toMatchObject({
      paymentStatus: "PAID",
      studentName: "Test Student",
      email: "student@example.com",
      webinarName: "Skillverse",
      amountPaid: 149,
      paymentId: "pay_webinar",
      registrationStatus: "Confirmed",
      communityUrl: inviteUrl,
    });
    const refreshed = await handler(request({ registrationId, accessToken }));
    expect(refreshed.status).toBe(200);
    expect(await refreshed.json()).toMatchObject({
      paymentStatus: "PAID",
      communityUrl: inviteUrl,
    });
  });

  it("withholds the community invitation when Razorpay status no longer matches", async () => {
    const store = new MemoryStore();
    await store.set(`registration:${registrationId}`, JSON.stringify(registration("PAID")));
    const response = await webinarStatusHandler({
      secret: "test-secret",
      store,
      fetchPayment: async () => ({ ...paidPayment, amount: 1 }),
      fetchOrder: async () => paidOrder,
      env: { WHATSAPP_COMMUNITY_URL: inviteUrl },
    })(request({ registrationId, accessToken }));
    expect(response.status).toBe(503);
    expect(await response.json()).not.toHaveProperty("communityUrl");
  });

  it("rejects untrusted community URL configuration", async () => {
    const store = new MemoryStore();
    await store.set(`registration:${registrationId}`, JSON.stringify(registration("PAID")));
    const response = await webinarStatusHandler({
      secret: "test-secret",
      store,
      fetchPayment: async () => paidPayment,
      fetchOrder: async () => paidOrder,
      env: { WHATSAPP_COMMUNITY_URL: "https://attacker.example/invite" },
    })(request({ registrationId, accessToken }));
    expect(response.status).toBe(200);
    expect(await response.json()).not.toHaveProperty("communityUrl");
  });
});
