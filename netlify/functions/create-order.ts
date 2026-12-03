import { getStore } from "@netlify/blobs";
import type { Context } from "@netlify/functions";
import Razorpay from "razorpay";
import { randomUUID } from "node:crypto";
import {
  ensureIndexEntry,
  getRegistration,
  matchesAccessToken,
  orderIndexKey,
  registrationKey,
  type RegistrationStore,
  type WebinarRegistrationRecord,
  WEBINAR_AMOUNT_PAISE,
  WEBINAR_CURRENCY,
} from "./_shared/webinarState";
import { isAllowedRequestOrigin } from "./_shared/requestOrigin";

const courses = {
  "python-programming": { name: "Python Programming", amount: 99_900 },
  "java-programming": { name: "Java Programming", amount: 149_900 },
  "web-development": { name: "Web Development", amount: 149_900 },
  "full-stack-development": { name: "Full Stack Development", amount: 149_900 },
  "ai-ml": { name: "AI & ML", amount: 149_900 },
  "cyber-security": { name: "Cyber Security", amount: 149_900 },
} as const;

type Order = {
  id: string;
  amount: number | string;
  currency: string;
};
type HandlerDependencies = {
  env: Record<string, string | undefined>;
  createOrder: (options: {
    amount: number;
    currency: "INR";
    receipt: string;
    notes: Record<string, string>;
  }) => Promise<Order>;
  store?: RegistrationStore;
  now?: () => Date;
};

const ORDER_CREATION_LEASE_MS = 60 * 1000;

const jsonResponse = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });

async function readJson(request: Request) {
  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > 2_048) {
    throw new Error("REQUEST_TOO_LARGE");
  }
  return JSON.parse(text) as unknown;
}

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

async function ensureOrderIndex(
  store: RegistrationStore,
  registrationId: string,
  orderId: string,
) {
  await ensureIndexEntry(
    store,
    orderIndexKey(orderId),
    JSON.stringify({ registrationId, orderId }),
  );
}

async function startWebinarOrder(
  dependencies: HandlerDependencies,
  body: Record<string, unknown>,
) {
  const registrationId = body.registrationId;
  const accessToken = body.accessToken;
  if (typeof registrationId !== "string" || typeof accessToken !== "string") {
    return jsonResponse(400, { error: "Registration details are required." });
  }
  if (!dependencies.store) {
    return jsonResponse(503, { error: "Webinar checkout is temporarily unavailable." });
  }

  let saved: Awaited<ReturnType<typeof getRegistration>>;
  try {
    saved = await getRegistration(dependencies.store, registrationId);
  } catch {
    console.error("Webinar registration state could not be read");
    return jsonResponse(503, { error: "We could not load your registration. Please retry." });
  }
  if (!saved || !matchesAccessToken(saved.record, accessToken)) {
    return jsonResponse(404, { error: "This registration could not be found." });
  }

  const registration = saved.record;
  const etag = saved.etag;
  if (registration.paymentStatus === "PAID") {
    return jsonResponse(409, { error: "This webinar registration is already paid." });
  }
  if (registration.razorpayOrderId && registration.paymentStatus === "PENDING") {
    try {
      await ensureOrderIndex(dependencies.store, registrationId, registration.razorpayOrderId);
    } catch {
      console.error("Webinar Razorpay order index could not be saved");
      return jsonResponse(503, {
        error: "Your payment order is being prepared. Please retry in a few seconds.",
      });
    }
    return jsonResponse(200, {
      order_id: registration.razorpayOrderId,
      amount: registration.amount,
      currency: registration.currency,
    });
  }
  if (!etag) return jsonResponse(503, { error: "Your registration could not be updated safely." });

  const currentTime = (dependencies.now ?? (() => new Date()))();
  if (registration.orderCreationLeaseUntil > currentTime.getTime()) {
    return jsonResponse(409, { error: "Your payment order is already being prepared. Please retry shortly." });
  }
  const lease = {
    ...registration,
    orderCreationLeaseUntil: currentTime.getTime() + ORDER_CREATION_LEASE_MS,
    updatedAt: currentTime.toISOString(),
  };
  const leaseResult = await dependencies.store.set(
    registrationKey(registrationId),
    JSON.stringify(lease),
    { onlyIfMatch: etag },
  );
  if (!leaseResult.modified || !leaseResult.etag) {
    return jsonResponse(409, { error: "Your payment order is already being prepared. Please retry shortly." });
  }

  try {
    const order = await dependencies.createOrder({
      amount: WEBINAR_AMOUNT_PAISE,
      currency: WEBINAR_CURRENCY,
      receipt: `wr_${registrationId.slice(3).toLowerCase()}`,
      notes: {
        purpose: "webinar_registration",
        registration_id: registrationId,
        webinar_id: registration.webinarId,
      },
    });
    if (
      !order.id ||
      Number(order.amount) !== WEBINAR_AMOUNT_PAISE ||
      order.currency !== WEBINAR_CURRENCY
    ) {
      throw new Error("RAZORPAY_WEBINAR_ORDER_MISMATCH");
    }

    const updated: WebinarRegistrationRecord = {
      ...registration,
      paymentStatus: "PENDING",
      razorpayOrderId: order.id,
      razorpayPaymentId: null,
      paymentVerifiedAt: null,
      orderCreationLeaseUntil: 0,
      updatedAt: currentTime.toISOString(),
    };
    const savedOrder = await dependencies.store.set(
      registrationKey(registrationId),
      JSON.stringify(updated),
      { onlyIfMatch: leaseResult.etag },
    );
    if (!savedOrder.modified) throw new Error("REGISTRATION_ORDER_SAVE_CONFLICT");

    await ensureOrderIndex(dependencies.store, registrationId, order.id);
    return jsonResponse(200, {
      order_id: updated.razorpayOrderId,
      amount: updated.amount,
      currency: updated.currency,
    });
  } catch (error) {
    const errorDetails = getSafeErrorDetails(error);
    console.error("Razorpay webinar order creation failed", errorDetails);
    if (errorDetails.statusCode === 401) {
      return jsonResponse(401, { error: "Razorpay credentials were rejected." });
    }
    try {
      const current = await getRegistration(dependencies.store, registrationId);
      if (current?.record.orderCreationLeaseUntil) {
        await dependencies.store.set(
          registrationKey(registrationId),
          JSON.stringify({
            ...current.record,
            orderCreationLeaseUntil: 0,
            updatedAt: current.record.updatedAt,
          }),
          { onlyIfMatch: current.etag ?? "" },
        );
      }
    } catch (cleanupError) {
      console.error(
        "Webinar order-creation lease cleanup failed",
        getSafeErrorDetails(cleanupError),
      );
    }
    return jsonResponse(500, { error: "We could not create your webinar payment. Please retry." });
  }
}

export function createOrderHandler(dependencies: HandlerDependencies) {
  return async (request: Request) => {
    if (request.method !== "POST") {
      return jsonResponse(405, { error: "Use POST to create an order." });
    }
    if (!isAllowedRequestOrigin(request)) {
      return jsonResponse(403, { error: "Payment requests must come from this website." });
    }
    if (!dependencies.env.RAZORPAY_KEY_ID || !dependencies.env.RAZORPAY_KEY_SECRET) {
      return jsonResponse(503, { error: "Checkout is temporarily unavailable." });
    }

    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (contentLength > 2_048) return jsonResponse(413, { error: "The request is too large." });
    let body: unknown;
    try {
      body = await readJson(request);
    } catch (error) {
      return jsonResponse(error instanceof Error && error.message === "REQUEST_TOO_LARGE" ? 413 : 400, {
        error: error instanceof Error && error.message === "REQUEST_TOO_LARGE"
          ? "The request is too large."
          : "The request data could not be read.",
      });
    }
    if (!isRecord(body)) return jsonResponse(400, { error: "Order details are required." });

    if (body.productType === "webinar") {
      return startWebinarOrder(dependencies, body);
    }

    const courseId = body.courseId;
    if (
      typeof courseId !== "string" ||
      !Object.prototype.hasOwnProperty.call(courses, courseId)
    ) {
      return jsonResponse(400, { error: "Choose a valid course." });
    }
    const course = courses[courseId as keyof typeof courses];
    if (course.amount < 100) {
      return jsonResponse(400, { error: "The order amount must be at least ₹1." });
    }
    try {
      const order = await dependencies.createOrder({
        amount: course.amount,
        currency: "INR",
        receipt: `cr8_${randomUUID().replace(/-/g, "").slice(0, 24)}`,
        notes: { course_id: courseId, course_name: course.name },
      });
      const amount = Number(order.amount);
      if (
        typeof order.id !== "string" ||
        !order.id ||
        !Number.isSafeInteger(amount) ||
        amount < 100 ||
        amount !== course.amount ||
        order.currency !== "INR"
      ) {
        throw new Error("RAZORPAY_ORDER_RESPONSE_MISMATCH");
      }
      return jsonResponse(200, {
        order_id: order.id,
        amount,
        currency: order.currency,
      });
    } catch (error) {
      const errorDetails = getSafeErrorDetails(error);
      console.error("Razorpay order creation failed", errorDetails);
      if (errorDetails.statusCode === 401) {
        return jsonResponse(401, { error: "Razorpay credentials were rejected." });
      }
      return jsonResponse(500, { error: "We could not create your payment order. Please try again." });
    }
  };
}

export default async (request: Request, _context: Context) => {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    return jsonResponse(503, { error: "Checkout is temporarily unavailable." });
  }
  const razorpay = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });
  return createOrderHandler({
    env: process.env,
    createOrder: (options) => razorpay.orders.create(options),
    store: getStore("webinar-registration-state", { consistency: "strong" }) as RegistrationStore,
  })(request);
};
