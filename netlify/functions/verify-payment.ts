import { getStore } from "@netlify/blobs";
import type { Context } from "@netlify/functions";
import Razorpay from "razorpay";
import { createHmac, timingSafeEqual } from "node:crypto";
import {
  getRegistration,
  matchesAccessToken,
  registrationKey,
  type RegistrationStore,
  type WebinarRegistrationRecord,
  WEBINAR_AMOUNT_PAISE,
  WEBINAR_CURRENCY,
} from "./_shared/webinarState";

export type RazorpayPayment = {
  id: string;
  order_id: string;
  amount: number;
  currency: string;
  status: string;
};
export type RazorpayOrder = {
  id: string;
  amount: number;
  currency: string;
  status: string;
  notes?: Record<string, string>;
};
export type VerificationDependencies = {
  secret: string | undefined;
  fetchPayment?: (paymentId: string) => Promise<RazorpayPayment>;
  fetchOrder?: (orderId: string) => Promise<RazorpayOrder>;
  store?: RegistrationStore;
  env?: Record<string, string | undefined>;
  now?: () => Date;
};

const MAX_BODY_BYTES = 2_048;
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

function verifySignature(
  secret: string,
  orderId: string,
  paymentId: string,
  signature: string,
) {
  const expected = createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`, "utf8")
    .digest();
  const received = Buffer.from(signature, "hex");
  return timingSafeEqual(expected, received);
}

async function fetchAndValidatePayment(
  dependencies: VerificationDependencies,
  orderId: string,
  paymentId: string,
  expectedAmount?: number,
  expectedCurrency?: string,
) {
  const { payment, order } = await fetchPaymentAndOrder(dependencies, orderId, paymentId);
  if (
    payment.id !== paymentId ||
    payment.order_id !== orderId ||
    payment.amount !== order.amount ||
    payment.currency !== order.currency ||
    payment.status !== "captured" ||
    order.id !== orderId ||
    !Number.isSafeInteger(order.amount) ||
    expectedAmount !== undefined && order.amount !== expectedAmount ||
    expectedCurrency !== undefined && order.currency !== expectedCurrency ||
    order.status !== "paid"
  ) {
    throw new Error("RAZORPAY_PAYMENT_MISMATCH");
  }
  return { payment, order };
}

export async function fetchPaymentAndOrder(
  dependencies: VerificationDependencies,
  orderId: string,
  paymentId: string,
) {
  if (!dependencies.fetchPayment || !dependencies.fetchOrder) {
    throw new Error("RAZORPAY_LOOKUP_UNAVAILABLE");
  }
  const [payment, order] = await Promise.all([
    dependencies.fetchPayment(paymentId),
    dependencies.fetchOrder(orderId),
  ]);
  return { payment, order };
}

function successfulWebinarResponse(registration: WebinarRegistrationRecord) {
  return {
    verified: true,
    registrationId: registration.registrationId,
    paymentStatus: "PAID",
    paymentId: registration.razorpayPaymentId,
  };
}

export function verifyPaymentHandler(dependencies: VerificationDependencies) {
  return async (request: Request) => {
    if (request.method !== "POST") {
      return jsonResponse(405, { error: "Use POST to verify a payment." });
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
    if (!dependencies.secret) {
      return jsonResponse(503, { error: "Payment verification is temporarily unavailable." });
    }

    let body: unknown;
    try {
      const text = await request.text();
      if (new TextEncoder().encode(text).byteLength > MAX_BODY_BYTES) {
        return jsonResponse(413, { error: "The request is too large." });
      }
      body = JSON.parse(text);
    } catch {
      return jsonResponse(400, { error: "The request data could not be read." });
    }
    if (!isRecord(body)) return jsonResponse(400, { error: "Payment details are required." });
    const orderId = body.razorpay_order_id;
    const paymentId = body.razorpay_payment_id;
    const signature = body.razorpay_signature;
    if (
      typeof orderId !== "string" || !orderId ||
      typeof paymentId !== "string" || !paymentId ||
      typeof signature !== "string" || !signature
    ) {
      return jsonResponse(400, { error: "Payment details are incomplete." });
    }
    if (
      orderId.length > 255 ||
      paymentId.length > 255 ||
      !/^[a-f\d]{64}$/i.test(signature)
    ) {
      return jsonResponse(400, { error: "Payment details are invalid." });
    }
    if (!verifySignature(dependencies.secret, orderId, paymentId, signature)) {
      return jsonResponse(400, { error: "Payment signature verification failed." });
    }

    const isWebinar = body.productType === "webinar";
    if (!isWebinar) {
      try {
        await fetchAndValidatePayment(
          dependencies,
          orderId,
          paymentId,
        );
        return jsonResponse(200, { verified: true });
      } catch (error) {
        if (error instanceof Error && error.message === "RAZORPAY_LOOKUP_UNAVAILABLE") {
          return jsonResponse(503, { error: "Payment status could not be confirmed right now." });
        }
        console.error("Razorpay course payment lookup failed");
        return jsonResponse(400, { error: "The payment could not be confirmed." });
      }
    }

    const registrationId = body.registrationId;
    const accessToken = body.accessToken;
    if (
      typeof registrationId !== "string" ||
      typeof accessToken !== "string" ||
      !dependencies.store
    ) {
      return jsonResponse(400, { error: "Webinar registration details are incomplete." });
    }
    let saved: Awaited<ReturnType<typeof getRegistration>>;
    try {
      saved = await getRegistration(dependencies.store, registrationId);
    } catch {
      console.error("Webinar payment registration state could not be read");
      return jsonResponse(503, { error: "Your registration could not be verified right now." });
    }
    if (!saved || !matchesAccessToken(saved.record, accessToken)) {
      return jsonResponse(404, { error: "This registration could not be found." });
    }
    const registration = saved.record;
    if (registration.razorpayOrderId !== orderId) {
      return jsonResponse(400, { error: "This payment does not match your registration order." });
    }

    try {
      const { order } = await fetchAndValidatePayment(
        dependencies,
        orderId,
        paymentId,
        WEBINAR_AMOUNT_PAISE,
        WEBINAR_CURRENCY,
      );
      const notes = order.notes;
      if (
        !notes ||
        notes.purpose !== "webinar_registration" ||
        notes.registration_id !== registrationId ||
        notes.webinar_id !== registration.webinarId
      ) {
        return jsonResponse(400, { error: "This payment order does not match your webinar registration." });
      }
    } catch (error) {
      if (error instanceof Error && error.message === "RAZORPAY_LOOKUP_UNAVAILABLE") {
        return jsonResponse(503, { error: "Payment status could not be confirmed right now." });
      }
      console.error("Razorpay webinar payment lookup failed");
      return jsonResponse(400, { error: "The payment could not be confirmed." });
    }

    if (registration.paymentStatus === "PAID") {
      if (registration.razorpayPaymentId === paymentId) {
        return jsonResponse(200, successfulWebinarResponse(registration));
      }
      return jsonResponse(409, { error: "This registration already has a confirmed payment." });
    }
    if (registration.paymentStatus !== "PENDING" && registration.paymentStatus !== "FAILED") {
      return jsonResponse(409, { error: "This registration is not ready for payment verification." });
    }
    if (!saved.etag) {
      return jsonResponse(503, { error: "Payment confirmation could not be saved. Please retry." });
    }

    const now = (dependencies.now ?? (() => new Date()))().toISOString();
    const updated: WebinarRegistrationRecord = {
      ...registration,
      paymentStatus: "PAID",
      razorpayPaymentId: paymentId,
      paymentVerifiedAt: now,
      updatedAt: now,
    };
    let written: Awaited<ReturnType<RegistrationStore["set"]>>;
    try {
      written = await dependencies.store.set(
        registrationKey(registrationId),
        JSON.stringify(updated),
        { onlyIfMatch: saved.etag },
      );
    } catch {
      console.error("Verified webinar payment could not be saved to Netlify Blobs");
      return jsonResponse(503, {
        error: "Payment was received, but confirmation is still being recorded. Retry verification shortly.",
      });
    }
    if (written.modified) return jsonResponse(200, successfulWebinarResponse(updated));

    const current = await getRegistration(dependencies.store, registrationId).catch(() => null);
    if (
      current?.record.paymentStatus === "PAID" &&
      current.record.razorpayPaymentId === paymentId
    ) {
      return jsonResponse(200, successfulWebinarResponse(current.record));
    }
    return jsonResponse(409, { error: "A different payment has already been processed for this registration." });
  };
}

export default async (request: Request, _context: Context) => {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret || !process.env.RAZORPAY_KEY_ID) {
    return jsonResponse(503, { error: "Payment verification is temporarily unavailable." });
  }
  const razorpay = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: secret,
  });
  return verifyPaymentHandler({
    secret,
    fetchPayment: (paymentId) => razorpay.payments.fetch(paymentId) as Promise<RazorpayPayment>,
    fetchOrder: (orderId) => razorpay.orders.fetch(orderId) as Promise<RazorpayOrder>,
    store: getStore("webinar-registration-state", { consistency: "strong" }) as RegistrationStore,
    env: process.env,
  })(request);
};
