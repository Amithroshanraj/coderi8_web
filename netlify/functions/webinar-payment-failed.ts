import { getStore } from "@netlify/blobs";
import type { Context } from "@netlify/functions";
import Razorpay from "razorpay";
import {
  getRegistration,
  matchesAccessToken,
  registrationKey,
  type RegistrationStore,
  WEBINAR_AMOUNT_PAISE,
  WEBINAR_CURRENCY,
} from "./_shared/webinarState";
import {
  fetchPaymentAndOrder,
  type RazorpayOrder,
  type RazorpayPayment,
  type VerificationDependencies,
} from "./verify-payment";

const jsonResponse = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function webinarPaymentFailedHandler(dependencies: VerificationDependencies) {
  return async (request: Request) => {
    if (request.method !== "POST") {
      return jsonResponse(405, { error: "Use POST to record a payment failure." });
    }
    const origin = request.headers.get("origin");
    if (origin) {
      try {
        if (new URL(origin).origin !== new URL(request.url).origin) {
          return jsonResponse(403, { error: "Payment requests must come from this website." });
        }
      } catch {
        return jsonResponse(403, { error: "Payment requests must come from this website." });
      }
    }
    if (!dependencies.secret || !dependencies.store) {
      return jsonResponse(503, { error: "Payment status is temporarily unavailable." });
    }

    let body: unknown;
    try {
      const text = await request.text();
      if (new TextEncoder().encode(text).byteLength > 2_048) {
        return jsonResponse(413, { error: "The request is too large." });
      }
      body = JSON.parse(text);
    } catch {
      return jsonResponse(400, { error: "The request data could not be read." });
    }
    if (!isRecord(body)) return jsonResponse(400, { error: "Payment failure details are required." });
    const { registrationId, accessToken, razorpay_order_id: orderId, razorpay_payment_id: paymentId } = body;
    if (
      typeof registrationId !== "string" ||
      typeof accessToken !== "string" ||
      typeof orderId !== "string" ||
      typeof paymentId !== "string"
    ) {
      return jsonResponse(400, { error: "Payment failure details are incomplete." });
    }

    let saved: Awaited<ReturnType<typeof getRegistration>>;
    try {
      saved = await getRegistration(dependencies.store, registrationId);
    } catch {
      console.error("Webinar failure registration state could not be read");
      return jsonResponse(503, { error: "Your registration could not be verified right now." });
    }
    if (!saved || !matchesAccessToken(saved.record, accessToken)) {
      return jsonResponse(404, { error: "This registration could not be found." });
    }
    const registration = saved.record;
    if (registration.paymentStatus === "PAID") {
      return jsonResponse(409, { error: "This registration already has a confirmed payment." });
    }
    if (registration.razorpayOrderId !== orderId) {
      return jsonResponse(400, { error: "This failure does not match your registration order." });
    }
    if (
      registration.paymentStatus === "FAILED" &&
      registration.razorpayPaymentId === paymentId
    ) {
      return jsonResponse(200, { recorded: true, paymentStatus: "FAILED" });
    }
    if (!saved.etag) return jsonResponse(503, { error: "Payment status could not be recorded." });

    let payment: RazorpayPayment;
    let order: RazorpayOrder;
    try {
      ({ payment, order } = await fetchPaymentAndOrder(dependencies, orderId, paymentId));
    } catch {
      console.error("Razorpay failure status lookup failed");
      return jsonResponse(503, { error: "Payment status could not be confirmed right now." });
    }
    const notes = order.notes;
    if (
      payment.id !== paymentId ||
      payment.order_id !== orderId ||
      payment.status !== "failed" ||
      payment.amount !== WEBINAR_AMOUNT_PAISE ||
      payment.currency !== WEBINAR_CURRENCY ||
      order.id !== orderId ||
      order.amount !== WEBINAR_AMOUNT_PAISE ||
      order.currency !== WEBINAR_CURRENCY ||
      order.status === "paid" ||
      !notes ||
      notes.purpose !== "webinar_registration" ||
      notes.registration_id !== registrationId ||
      notes.webinar_id !== registration.webinarId
    ) {
      return jsonResponse(400, { error: "The payment failure could not be verified." });
    }

    const failedAt = (dependencies.now ?? (() => new Date()))().toISOString();
    const updated = {
      ...registration,
      paymentStatus: "FAILED" as const,
      razorpayPaymentId: paymentId,
      updatedAt: failedAt,
    };
    let stored: Awaited<ReturnType<RegistrationStore["set"]>>;
    try {
      stored = await dependencies.store.set(
        registrationKey(registrationId),
        JSON.stringify(updated),
        { onlyIfMatch: saved.etag },
      );
    } catch {
      console.error("Verified webinar payment failure could not be saved to Netlify Blobs");
      return jsonResponse(503, { error: "Payment status could not be recorded. Please retry." });
    }
    if (stored.modified) {
      return jsonResponse(200, { recorded: true, paymentStatus: "FAILED" });
    }
    const current = await getRegistration(dependencies.store, registrationId).catch(() => null);
    if (
      current?.record.paymentStatus === "FAILED" &&
      current.record.razorpayPaymentId === paymentId
    ) {
      return jsonResponse(200, { recorded: true, paymentStatus: "FAILED" });
    }
    return jsonResponse(409, { error: "A different payment status was already recorded." });
  };
}

export default async (request: Request, _context: Context) => {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  const keyId = process.env.RAZORPAY_KEY_ID;
  if (!secret || !keyId) {
    return jsonResponse(503, { error: "Payment status is temporarily unavailable." });
  }
  const razorpay = new Razorpay({ key_id: keyId, key_secret: secret });
  return webinarPaymentFailedHandler({
    secret,
    env: process.env,
    fetchPayment: (paymentId) => razorpay.payments.fetch(paymentId) as Promise<RazorpayPayment>,
    fetchOrder: (orderId) => razorpay.orders.fetch(orderId) as Promise<RazorpayOrder>,
    store: getStore("webinar-registration-state", { consistency: "strong" }) as RegistrationStore,
  })(request);
};
