import type { Context } from "@netlify/functions";
import { createHmac, timingSafeEqual } from "node:crypto";

type HandlerDependencies = { secret: string | undefined };

const jsonResponse = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

export function verifyPaymentHandler(dependencies: HandlerDependencies) {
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
      if (new TextEncoder().encode(text).byteLength > 2_048) {
        return jsonResponse(413, { error: "The request is too large." });
      }
      body = JSON.parse(text);
    } catch {
      return jsonResponse(400, { error: "The request data could not be read." });
    }

    if (typeof body !== "object" || body === null) {
      return jsonResponse(400, { error: "Payment details are required." });
    }
    const paymentDetails = body as Record<string, unknown>;
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = paymentDetails;
    if (
      typeof razorpay_order_id !== "string" || !razorpay_order_id ||
      typeof razorpay_payment_id !== "string" || !razorpay_payment_id ||
      typeof razorpay_signature !== "string" || !razorpay_signature
    ) {
      return jsonResponse(400, { error: "Payment details are incomplete." });
    }
    if (
      razorpay_order_id.length > 255 ||
      razorpay_payment_id.length > 255 ||
      !/^[a-f\d]{64}$/i.test(razorpay_signature)
    ) {
      return jsonResponse(400, { error: "Payment details are invalid." });
    }

    const expectedSignature = createHmac("sha256", dependencies.secret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`, "utf8")
      .digest();
    const receivedSignature = Buffer.from(razorpay_signature, "hex");
    if (!timingSafeEqual(expectedSignature, receivedSignature)) {
      return jsonResponse(400, { error: "Payment signature verification failed." });
    }

    return jsonResponse(200, { verified: true });
  };
}

export default (request: Request, _context: Context) =>
  verifyPaymentHandler({ secret: process.env.RAZORPAY_KEY_SECRET })(request);
