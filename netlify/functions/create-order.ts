import Razorpay from "razorpay";
import type { Context } from "@netlify/functions";
import { randomUUID } from "node:crypto";

const courses = {
  "python-programming": { name: "Python Programming", amount: 99_900 },
  "java-programming": { name: "Java Programming", amount: 149_900 },
  "web-development": { name: "Web Development", amount: 149_900 },
  "full-stack-development": { name: "Full Stack Development", amount: 149_900 },
  "ai-ml": { name: "AI & ML", amount: 149_900 },
  "cyber-security": { name: "Cyber Security", amount: 149_900 },
} as const;

type Order = { id: string; amount: number | string; currency: string };
type HandlerDependencies = {
  env: Record<string, string | undefined>;
  createOrder: (options: {
    amount: number;
    currency: "INR";
    receipt: string;
    notes: { course_id: string; course_name: string };
  }) => Promise<Order>;
};

const jsonResponse = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

export function createOrderHandler(dependencies: HandlerDependencies) {
  return async (request: Request) => {
    if (request.method !== "POST") {
      return jsonResponse(405, { error: "Use POST to create an order." });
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

    if (!dependencies.env.RAZORPAY_KEY_ID || !dependencies.env.RAZORPAY_KEY_SECRET) {
      return jsonResponse(503, { error: "Checkout is temporarily unavailable." });
    }

    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (contentLength > 2_048) return jsonResponse(413, { error: "The request is too large." });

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

    const courseId = typeof body === "object" && body !== null && "courseId" in body
      ? body.courseId
      : undefined;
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
      if (!Number.isSafeInteger(amount) || amount !== course.amount) {
        throw new Error("RAZORPAY_ORDER_AMOUNT_MISMATCH");
      }
      return jsonResponse(200, {
        order_id: order.id,
        amount,
        currency: order.currency,
      });
    } catch (error) {
      const statusCode = typeof error === "object" && error !== null && "statusCode" in error
        ? error.statusCode
        : undefined;
      if (statusCode === 401) {
        return jsonResponse(401, { error: "Razorpay credentials were rejected." });
      }
      console.error("Razorpay order creation failed");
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
  })(request);
};
