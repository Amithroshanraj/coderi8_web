import { getStore } from "@netlify/blobs";
import type { Context } from "@netlify/functions";
import Razorpay from "razorpay";
import { createHmac, timingSafeEqual } from "node:crypto";
import {
  ensureIndexEntry,
  getRegistration,
  orderIndexKey,
  registrationKey,
  type RegistrationStore,
  type WebinarRegistrationRecord,
  WEBINAR_AMOUNT_PAISE,
  WEBINAR_CURRENCY,
} from "./_shared/webinarState";
import {
  fetchPaymentAndOrder,
  type RazorpayOrder,
  type RazorpayPayment,
} from "./verify-payment";

export type WebhookDependencies = {
  secret: string | undefined;
  store?: RegistrationStore;
  fetchPayment?: (paymentId: string) => Promise<RazorpayPayment>;
  fetchOrder?: (orderId: string) => Promise<RazorpayOrder>;
  now?: () => Date;
};

const MAX_BODY_BYTES = 64 * 1024;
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

function getSafeErrorDetails(error: unknown) {
  const details: { code: string; statusCode?: number } = { code: "UNEXPECTED_ERROR" };
  if (error instanceof Error && /^[A-Z0-9_]+$/.test(error.message)) {
    details.code = error.message;
  }
  if (isRecord(error)) {
    if (typeof error.code === "string" && /^[A-Z0-9_]+$/.test(error.code)) {
      details.code = error.code;
    }
    if (typeof error.statusCode === "number" && Number.isInteger(error.statusCode)) {
      details.statusCode = error.statusCode;
    }
  }
  return details;
}

function hasValidSignature(body: Uint8Array, signature: string, secret: string) {
  if (!/^[a-f\d]{64}$/i.test(signature)) return false;
  const expected = createHmac("sha256", secret).update(body).digest();
  return timingSafeEqual(expected, Buffer.from(signature, "hex"));
}

function extractPaymentEntity(event: Record<string, unknown>) {
  const payload = event.payload;
  if (!isRecord(payload) || !isRecord(payload.payment) || !isRecord(payload.payment.entity)) {
    return null;
  }
  return payload.payment.entity;
}

function matchesWebinarOrder(
  order: RazorpayOrder,
  registration: WebinarRegistrationRecord,
  orderId: string,
) {
  return order.id === orderId &&
    order.amount === WEBINAR_AMOUNT_PAISE &&
    order.currency === WEBINAR_CURRENCY &&
    order.notes?.purpose === "webinar_registration" &&
    order.notes.registration_id === registration.registrationId &&
    order.notes.webinar_id === registration.webinarId;
}

async function updatePaymentState(
  dependencies: WebhookDependencies,
  registrationId: string,
  orderId: string,
  paymentId: string,
  status: "PAID" | "FAILED",
) {
  const store = dependencies.store;
  if (!store) throw new Error("WEBINAR_STORE_UNAVAILABLE");

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const saved = await getRegistration(store, registrationId);
    if (!saved || !saved.etag) {
      throw new Error("WEBINAR_ORDER_REGISTRATION_MISMATCH");
    }

    const current = saved.record;
    if (status === "FAILED" && current.razorpayOrderId !== orderId) {
      return { state: "ignored" as const };
    }
    if (current.paymentStatus === "PAID") {
      if (current.razorpayPaymentId === paymentId) return { state: "replayed" as const };
      return { state: "conflict" as const };
    }
    if (
      status === "FAILED" &&
      current.paymentStatus === "FAILED" &&
      current.razorpayPaymentId === paymentId
    ) {
      return { state: "replayed" as const };
    }
    if (current.paymentStatus !== "PENDING" && current.paymentStatus !== "FAILED") {
      throw new Error("WEBINAR_PAYMENT_STATE_INVALID");
    }

    const now = (dependencies.now ?? (() => new Date()))().toISOString();
    const updated: WebinarRegistrationRecord = status === "PAID"
      ? {
          ...current,
          paymentStatus: "PAID",
          razorpayOrderId: orderId,
          razorpayPaymentId: paymentId,
          paymentVerifiedAt: now,
          updatedAt: now,
        }
      : {
          ...current,
          paymentStatus: "FAILED",
          razorpayPaymentId: paymentId,
          paymentVerifiedAt: null,
          updatedAt: now,
        };
    const written = await store.set(
      registrationKey(registrationId),
      JSON.stringify(updated),
      { onlyIfMatch: saved.etag },
    );
    if (written.modified) return { state: "updated" as const };
  }
  throw new Error("WEBINAR_PAYMENT_STATE_CONTENTION");
}

export function razorpayWebhookHandler(dependencies: WebhookDependencies) {
  return async (request: Request) => {
    if (request.method !== "POST") {
      return jsonResponse(405, { error: "Use POST to send a webhook." });
    }
    if (!dependencies.secret || !dependencies.store) {
      return jsonResponse(503, { error: "Payment webhook is not configured." });
    }

    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (contentLength > MAX_BODY_BYTES) {
      return jsonResponse(413, { error: "The webhook payload is too large." });
    }

    let rawBody: Uint8Array;
    try {
      rawBody = new Uint8Array(await request.arrayBuffer());
    } catch {
      return jsonResponse(400, { error: "The webhook payload could not be read." });
    }
    if (rawBody.byteLength > MAX_BODY_BYTES) {
      return jsonResponse(413, { error: "The webhook payload is too large." });
    }
    const signature = request.headers.get("x-razorpay-signature") ?? "";
    if (!hasValidSignature(rawBody, signature, dependencies.secret)) {
      return jsonResponse(401, { error: "The webhook signature is invalid." });
    }

    let body: unknown;
    try {
      body = JSON.parse(new TextDecoder().decode(rawBody));
    } catch {
      return jsonResponse(400, { error: "The webhook payload is invalid." });
    }
    if (!isRecord(body) || typeof body.event !== "string") {
      return jsonResponse(400, { error: "The webhook event is incomplete." });
    }
    if (body.event !== "payment.captured" && body.event !== "payment.failed") {
      return jsonResponse(200, { received: true, ignored: true });
    }

    const entity = extractPaymentEntity(body);
    const paymentId = entity?.id;
    const orderId = entity?.order_id;
    const eventStatus = body.event === "payment.captured" ? "captured" : "failed";
    if (
      typeof paymentId !== "string" ||
      typeof orderId !== "string" ||
      !paymentId ||
      !orderId ||
      paymentId.length > 255 ||
      orderId.length > 255 ||
      entity?.status !== eventStatus
    ) {
      return jsonResponse(400, { error: "The webinar payment event is incomplete." });
    }

    try {
      const store = dependencies.store;
      const orderIndex = await store.getWithMetadata(orderIndexKey(orderId));
      let registrationId: string;
      let recoveredOrder: RazorpayOrder | undefined;
      if (orderIndex) {
        const indexed = JSON.parse(orderIndex.data) as { registrationId?: unknown; orderId?: unknown };
        if (
          indexed.orderId !== orderId ||
          typeof indexed.registrationId !== "string" ||
          !/^WR-[0-9A-F]{24}$/.test(indexed.registrationId)
        ) {
          throw new Error("WEBINAR_ORDER_INDEX_INVALID");
        }
        registrationId = indexed.registrationId;
      } else {
        if (!dependencies.fetchOrder) throw new Error("RAZORPAY_LOOKUP_UNAVAILABLE");
        recoveredOrder = await dependencies.fetchOrder(orderId);
        if (recoveredOrder.id !== orderId) {
          return jsonResponse(400, { error: "The webinar payment event could not be verified." });
        }
        if (recoveredOrder.notes?.purpose !== "webinar_registration") {
          return jsonResponse(200, { received: true, ignored: true });
        }
        const notedRegistrationId = recoveredOrder.notes.registration_id;
        if (
          typeof notedRegistrationId !== "string" ||
          !/^WR-[0-9A-F]{24}$/.test(notedRegistrationId)
        ) {
          return jsonResponse(400, { error: "The webinar payment event could not be verified." });
        }
        registrationId = notedRegistrationId;
      }

      const saved = await getRegistration(store, registrationId);
      if (!saved) {
        console.error("Razorpay webhook registration is unavailable for its order");
        return jsonResponse(503, { error: "The payment registration is not available yet." });
      }
      if (recoveredOrder) {
        if (!matchesWebinarOrder(recoveredOrder, saved.record, orderId)) {
          return jsonResponse(400, { error: "The webinar payment event could not be verified." });
        }
        await ensureIndexEntry(
          store,
          orderIndexKey(orderId),
          JSON.stringify({ registrationId, orderId }),
        );
      }

      let payment: RazorpayPayment;
      let order: RazorpayOrder;
      if (recoveredOrder) {
        if (!dependencies.fetchPayment) throw new Error("RAZORPAY_LOOKUP_UNAVAILABLE");
        payment = await dependencies.fetchPayment(paymentId);
        order = recoveredOrder;
      } else {
        ({ payment, order } = await fetchPaymentAndOrder(dependencies, orderId, paymentId));
      }
      if (
        payment.id !== paymentId ||
        payment.order_id !== orderId ||
        payment.status !== eventStatus ||
        payment.amount !== WEBINAR_AMOUNT_PAISE ||
        payment.currency !== WEBINAR_CURRENCY ||
        entity.amount !== payment.amount ||
        entity.currency !== payment.currency ||
        !matchesWebinarOrder(order, saved.record, orderId) ||
        body.event === "payment.captured" && order.status !== "paid" ||
        body.event === "payment.failed" && order.status === "paid"
      ) {
        return jsonResponse(400, { error: "The webinar payment event could not be verified." });
      }

      const result = await updatePaymentState(
        dependencies,
        registrationId,
        orderId,
        paymentId,
        body.event === "payment.captured" ? "PAID" : "FAILED",
      );
      if (result.state === "conflict") {
        console.error("Razorpay webhook found a second payment for a paid webinar registration");
        return jsonResponse(200, { received: true, conflict: true });
      }
      if (result.state === "ignored") {
        return jsonResponse(200, { received: true, ignored: true });
      }
      return jsonResponse(200, {
        received: true,
        paymentStatus: body.event === "payment.captured" ? "PAID" : "FAILED",
      });
    } catch (error) {
      console.error(
        "Razorpay webinar webhook could not update registration state",
        getSafeErrorDetails(error),
      );
      return jsonResponse(503, { error: "Webhook processing is temporarily unavailable." });
    }
  };
}

export default async (request: Request, _context: Context) => {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  const missingConfiguration = [
    !keyId && "RAZORPAY_KEY_ID",
    !keySecret && "RAZORPAY_KEY_SECRET",
    !webhookSecret && "RAZORPAY_WEBHOOK_SECRET",
  ].filter((name): name is string => Boolean(name));
  if (missingConfiguration.length > 0) {
    console.error("Razorpay webhook configuration is missing", missingConfiguration);
    return jsonResponse(503, { error: "Payment webhook is not configured." });
  }
  const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
  return razorpayWebhookHandler({
    secret: webhookSecret,
    fetchPayment: (paymentId) => razorpay.payments.fetch(paymentId) as Promise<RazorpayPayment>,
    fetchOrder: (orderId) => razorpay.orders.fetch(orderId) as Promise<RazorpayOrder>,
    store: getStore("webinar-registration-state", { consistency: "strong" }) as RegistrationStore,
  })(request);
};
