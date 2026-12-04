import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { webinar } from "../../src/webinar/config";
import { registrationSchema } from "../../src/webinar/registration";

type Registration = {
  token_hash: string;
  amount: number;
  email: string;
  order_id: string | null;
  payment_id: string | null;
};

type Payment = {
  id: string;
  order_id: string;
  status: string;
  amount: number;
  currency: string;
  amount_refunded: number;
};

const gatewayId = z.string().regex(/^(?:order|pay)_[A-Za-z0-9]+$/);
const tokenSchema = z.string().uuid();
const verificationSchema = z.object({
  razorpay_order_id: gatewayId,
  razorpay_payment_id: gatewayId,
  razorpay_signature: z.string().regex(/^[a-f0-9]{64}$/),
});

function json(statusCode: number, data: object) {
  return {
    statusCode,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    body: JSON.stringify(data),
  };
}

function signed(message: string, signature: string, secret: string) {
  if (!/^[a-f0-9]{64}$/i.test(signature)) return false;
  const expected = createHmac("sha256", secret).update(message).digest();
  return timingSafeEqual(expected, Buffer.from(signature, "hex"));
}

export async function handler(event: {
  httpMethod: string;
  headers: Record<string, string | undefined>;
  body: string | null;
  isBase64Encoded?: boolean;
  path: string;
}) {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET,
    RAZORPAY_WEBHOOK_SECRET, WEBINAR_PAYMENTS_ENABLED } = process.env;
  const configured = WEBINAR_PAYMENTS_ENABLED === "true" && Boolean(
    SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY && RAZORPAY_KEY_ID && RAZORPAY_KEY_SECRET && RAZORPAY_WEBHOOK_SECRET,
  );
  const accepting = configured && webinar.registrationStatus === "open";
  const webhook = event.path.endsWith("/webhook") || Boolean(event.headers["x-razorpay-signature"]);
  if (event.httpMethod === "GET" && !webhook) return json(200, { accepting });
  if (event.httpMethod !== "POST") return json(405, { message: "Method unavailable." });
  if (!configured) return json(503, { message: "Online registration is currently unavailable." });

  const raw = event.isBase64Encoded ? Buffer.from(event.body ?? "", "base64").toString("utf8") : event.body ?? "";
  if (raw.length > 20_000) return json(413, { message: "Request is too large." });
  if (webhook && !signed(raw, event.headers["x-razorpay-signature"] ?? "", RAZORPAY_WEBHOOK_SECRET!)) {
    return json(401, { message: "Invalid webhook signature." });
  }

  async function request<T>(url: string, headers: Record<string, string>, init?: RequestInit): Promise<T> {
    const response = await fetch(url, {
      ...init,
      headers: { "Content-Type": "application/json", ...headers, ...init?.headers },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error("Upstream request failed");
    return response.json() as Promise<T>;
  }

  function database(query: Record<string, string>, init?: RequestInit) {
    const url = new URL("/rest/v1/webinar_registrations", SUPABASE_URL);
    url.search = new URLSearchParams({ select: "token_hash,amount,email,order_id,payment_id", ...query }).toString();
    return request<Registration[]>(url.href, {
      apikey: SUPABASE_SERVICE_ROLE_KEY!,
      Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      Prefer: "return=representation",
    }, init);
  }

  function razorpay<T>(path: string, init?: RequestInit) {
    const authorization = Buffer.from(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`).toString("base64");
    return request<T>(`https://api.razorpay.com/v1${path}`, { Authorization: `Basic ${authorization}` }, init);
  }

  function isCaptured(registration: Registration, payment: Payment) {
    return payment.order_id === registration.order_id && payment.amount === registration.amount
      && payment.currency === "INR" && payment.status === "captured" && payment.amount_refunded === 0;
  }

  async function confirm(registration: Registration, payment: Payment) {
    const filter = { event_id: `eq.${webinar.id}`, token_hash: `eq.${registration.token_hash}` };
    const [updated] = await database({ ...filter, payment_id: "is.null" }, {
      method: "PATCH", body: JSON.stringify({ payment_id: payment.id, paid_at: new Date().toISOString() }),
    });
    if (updated) return true;
    const [existing] = await database(filter);
    return existing?.payment_id === payment.id;
  }

  let body;
  try {
    body = JSON.parse(raw);
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error();
  } catch {
    return json(400, { message: "Invalid request." });
  }

  try {
    if (webhook) {
      if (body.event !== "payment.captured") return json(200, { received: true });
      const payment = body.payload?.payment?.entity as Payment | undefined;
      if (!payment || !gatewayId.safeParse(payment.order_id).success || !gatewayId.safeParse(payment.id).success) {
        return json(400, { message: "Invalid payment event." });
      }
      const [registration] = await database({ event_id: `eq.${webinar.id}`, order_id: `eq.${payment.order_id}` });
      if (registration && isCaptured(registration, payment) && !await confirm(registration, payment)) {
        return json(409, { message: "Payment requires reconciliation." });
      }
      return json(200, { received: true });
    }

    const token = tokenSchema.safeParse(body.token);
    if (!token.success) return json(400, { message: "Invalid registration session." });
    if (!["start", "verify", "status"].includes(body.action)) return json(400, { message: "Unknown registration action." });

    const tokenHash = createHash("sha256").update(token.data).digest("hex");
    const filter = { event_id: `eq.${webinar.id}`, token_hash: `eq.${tokenHash}` };
    let [registration] = await database(filter);

    if (body.action === "verify") {
      const proof = verificationSchema.safeParse(body.proof);
      if (!registration?.order_id || !proof.success || proof.data.razorpay_order_id !== registration.order_id ||
          !signed(`${registration.order_id}|${proof.data.razorpay_payment_id}`, proof.data.razorpay_signature, RAZORPAY_KEY_SECRET!)) {
        return json(400, { message: "Payment verification could not be completed." });
      }
      const payment = await razorpay<Payment>(`/payments/${proof.data.razorpay_payment_id}`);
      return json(200, { paid: isCaptured(registration, payment) && await confirm(registration, payment) });
    }

    if (registration?.payment_id) return json(200, { paid: true });
    if (registration?.order_id) {
      const payments = await razorpay<{ items: Payment[] }>(`/orders/${registration.order_id}/payments`);
      const captured = payments.items.find((payment) => isCaptured(registration, payment));
      if (captured && await confirm(registration, captured)) return json(200, { paid: true });
      if (payments.items.some((payment) => payment.status === "authorized" || payment.status === "captured")) {
        return json(200, { pending: true });
      }
    }
    if (body.action === "status") return json(200, { paid: false });
    if (!accepting) return json(503, { message: "Online registration is currently unavailable." });

    const details = registrationSchema.safeParse(body.details);
    if (!details.success) return json(422, { message: "Check the required registration fields and try again." });
    if (registration && registration.email !== details.data.email) {
      return json(409, { message: "Use the email address originally entered for this registration, or contact support." });
    }

    if (!registration) {
      const [created] = await database({ on_conflict: "event_id,email" }, {
        method: "POST",
        headers: { Prefer: "resolution=ignore-duplicates,return=representation" },
        body: JSON.stringify({
          event_id: webinar.id, token_hash: tokenHash, email: details.data.email,
          details: details.data, amount: webinar.fee * 100,
        }),
      });
      if (!created) return json(409, { message: "A registration may already exist. Try again in the original browser or contact support." });

      // The insert winner alone may create the order. A failed or uncertain
      // upstream response must be reconciled by receipt before creating another.
      const order = await razorpay<{ id: string }>("/orders", {
        method: "POST",
        body: JSON.stringify({ amount: created.amount, currency: "INR", receipt: tokenHash.slice(0, 40) }),
      });
      if (!gatewayId.safeParse(order.id).success) throw new Error("Invalid order");
      [registration] = await database({ ...filter, order_id: "is.null" }, {
        method: "PATCH", body: JSON.stringify({ order_id: order.id }),
      });
    }

    if (!registration?.order_id) {
      return json(409, { message: "Your payment order is still being prepared. Please retry shortly or contact support if this persists." });
    }
    return json(200, { key: RAZORPAY_KEY_ID, orderId: registration.order_id, amount: registration.amount });
  } catch {
    return json(503, { message: "We couldn’t complete the request right now. Please retry in this browser, or contact support if you’ve already paid." });
  }
}
