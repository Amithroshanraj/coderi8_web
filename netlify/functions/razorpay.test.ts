import { afterEach, describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";
import { createOrderHandler } from "./create-order";
import { verifyPaymentHandler } from "./verify-payment";

const credentials = {
  RAZORPAY_KEY_ID: "rzp_test_key",
  RAZORPAY_KEY_SECRET: "test-secret",
};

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

describe("Razorpay functions", () => {
  afterEach(() => vi.restoreAllMocks());

  it("creates an order using the server-side monthly course amount", async () => {
    const createOrder = vi.fn(async (options: { amount: number; currency: string }) => ({
      id: "order_test",
      amount: options.amount,
      currency: options.currency,
    }));
    const handler = createOrderHandler({ env: credentials, createOrder });
    const response = await handler(request("/api/create-order", {
      courseId: "python-programming",
      amount: 1,
    }));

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

  it.each(["unknown", "toString"])("rejects unknown course %s and does not request an order", async (courseId) => {
    const createOrder = vi.fn();
    const handler = createOrderHandler({ env: credentials, createOrder });
    const response = await handler(request("/api/create-order", { courseId }));

    expect(response.status).toBe(400);
    expect(createOrder).not.toHaveBeenCalled();
  });

  it("returns 401 for Razorpay authentication failures", async () => {
    const handler = createOrderHandler({
      env: credentials,
      createOrder: async () => {
        throw Object.assign(new Error("unauthorized"), { statusCode: 401 });
      },
    });
    const response = await handler(request("/api/create-order", { courseId: "python-programming" }));
    expect(response.status).toBe(401);
  });

  it("verifies the Razorpay HMAC signature and rejects a mismatch", async () => {
    const orderId = "order_test";
    const paymentId = "pay_test";
    const signature = createHmac("sha256", credentials.RAZORPAY_KEY_SECRET)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");
    const handler = verifyPaymentHandler({ secret: credentials.RAZORPAY_KEY_SECRET });

    const valid = await handler(request("/api/verify-payment", {
      razorpay_order_id: orderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: signature,
    }));
    expect(valid.status).toBe(200);
    expect(await valid.json()).toEqual({ verified: true });

    const invalid = await handler(request("/api/verify-payment", {
      razorpay_order_id: orderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: "0".repeat(64),
    }));
    expect(invalid.status).toBe(400);
    expect(await invalid.json()).not.toHaveProperty("verified");
  });

  it("requires all three payment fields", async () => {
    const handler = verifyPaymentHandler({ secret: credentials.RAZORPAY_KEY_SECRET });
    const response = await handler(request("/api/verify-payment", {
      razorpay_order_id: "order_test",
      razorpay_payment_id: "pay_test",
    }));
    expect(response.status).toBe(400);
  });
});
