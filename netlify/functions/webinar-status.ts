import { getStore } from "@netlify/blobs";
import type { Context } from "@netlify/functions";
import Razorpay from "razorpay";
import {
  getRegistration,
  matchesAccessToken,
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

function configuredCommunityUrl(env: Record<string, string | undefined>) {
  const rawUrl = env.WHATSAPP_COMMUNITY_URL?.trim();
  if (!rawUrl) return null;
  try {
    const url = new URL(rawUrl);
    if (
      url.protocol !== "https:" ||
      url.hostname !== "chat.whatsapp.com" ||
      url.username ||
      url.password ||
      url.port ||
      !/^\/[A-Za-z0-9_-]+\/?$/.test(url.pathname)
    ) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function webinarStatusHandler(dependencies: VerificationDependencies) {
  return async (request: Request) => {
    if (request.method !== "POST") {
      return jsonResponse(405, { error: "Use POST to check registration status." });
    }
    const origin = request.headers.get("origin");
    if (origin) {
      try {
        if (new URL(origin).origin !== new URL(request.url).origin) {
          return jsonResponse(403, { error: "Registration status requests must come from this website." });
        }
      } catch {
        return jsonResponse(403, { error: "Registration status requests must come from this website." });
      }
    }
    if (!dependencies.store) {
      return jsonResponse(503, { error: "Registration status is temporarily unavailable." });
    }

    let body: unknown;
    try {
      const text = await request.text();
      if (new TextEncoder().encode(text).byteLength > 1_024) {
        return jsonResponse(413, { error: "The request is too large." });
      }
      body = JSON.parse(text);
    } catch {
      return jsonResponse(400, { error: "The request data could not be read." });
    }
    if (!isRecord(body)) return jsonResponse(400, { error: "Registration details are required." });
    if (
      typeof body.registrationId !== "string" ||
      typeof body.accessToken !== "string"
    ) {
      return jsonResponse(400, { error: "Registration details are incomplete." });
    }

    let saved: Awaited<ReturnType<typeof getRegistration>>;
    try {
      saved = await getRegistration(dependencies.store, body.registrationId);
    } catch {
      console.error("Webinar status state could not be read");
      return jsonResponse(503, { error: "Registration status could not be loaded." });
    }
    if (!saved || !matchesAccessToken(saved.record, body.accessToken)) {
      return jsonResponse(404, { error: "This registration could not be found." });
    }
    const registration = saved.record;
    if (registration.paymentStatus !== "PAID") {
      return jsonResponse(200, { paymentStatus: registration.paymentStatus });
    }
    if (
      !registration.razorpayOrderId ||
      !registration.razorpayPaymentId ||
      !registration.paymentVerifiedAt
    ) {
      return jsonResponse(503, { error: "Paid registration data is incomplete." });
    }

    let payment: RazorpayPayment;
    let order: RazorpayOrder;
    try {
      ({ payment, order } = await fetchPaymentAndOrder(
        dependencies,
        registration.razorpayOrderId,
        registration.razorpayPaymentId,
      ));
    } catch {
      console.error("Razorpay paid-status lookup failed");
      return jsonResponse(503, { error: "Payment confirmation could not be refreshed right now." });
    }
    const notes = order.notes;
    if (
      payment.id !== registration.razorpayPaymentId ||
      payment.order_id !== registration.razorpayOrderId ||
      payment.status !== "captured" ||
      payment.amount !== WEBINAR_AMOUNT_PAISE ||
      payment.currency !== WEBINAR_CURRENCY ||
      order.id !== registration.razorpayOrderId ||
      order.status !== "paid" ||
      order.amount !== WEBINAR_AMOUNT_PAISE ||
      order.currency !== WEBINAR_CURRENCY ||
      !notes ||
      notes.purpose !== "webinar_registration" ||
      notes.registration_id !== registration.registrationId ||
      notes.webinar_id !== registration.webinarId
    ) {
      return jsonResponse(503, { error: "Payment confirmation could not be validated." });
    }

    const communityUrl = configuredCommunityUrl(dependencies.env ?? {});
    return jsonResponse(200, {
      paymentStatus: "PAID",
      registrationId: registration.registrationId,
      studentName: registration.fullName,
      email: registration.email,
      mobile: registration.mobile,
      collegeName: registration.collegeName,
      department: registration.department,
      degree: registration.degree,
      academicYear: registration.academicYear,
      webinarName: registration.webinarName,
      amountPaid: WEBINAR_AMOUNT_PAISE / 100,
      paymentId: registration.razorpayPaymentId,
      paymentVerifiedAt: registration.paymentVerifiedAt,
      registrationStatus: "Confirmed",
      ...(communityUrl ? { communityUrl } : {}),
    });
  };
}

export default async (request: Request, _context: Context) => {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !secret) {
    return jsonResponse(503, { error: "Payment confirmation is temporarily unavailable." });
  }
  const razorpay = new Razorpay({ key_id: keyId, key_secret: secret });
  return webinarStatusHandler({
    secret,
    env: process.env,
    fetchPayment: (paymentId) => razorpay.payments.fetch(paymentId) as Promise<RazorpayPayment>,
    fetchOrder: (orderId) => razorpay.orders.fetch(orderId) as Promise<RazorpayOrder>,
    store: getStore("webinar-registration-state", { consistency: "strong" }) as RegistrationStore,
  })(request);
};
