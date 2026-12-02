import { useState } from "react";
import { CreditCard, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

type RazorpaySuccess = {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
};

type RazorpayFailure = { error?: { description?: string } };
type RazorpayOptions = {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  handler: (response: RazorpaySuccess) => void | Promise<void>;
  modal: { ondismiss: () => void };
  theme: { color: string };
};

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => {
      open: () => void;
      on: (event: "payment.failed", callback: (response: RazorpayFailure) => void) => void;
    };
  }
}

let checkoutScript: Promise<void> | null = null;

function loadRazorpayScript() {
  if (window.Razorpay) return Promise.resolve();
  if (!checkoutScript) {
    checkoutScript = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        checkoutScript = null;
        reject(new Error("Could not load Razorpay Checkout."));
      };
      document.body.appendChild(script);
    });
  }
  return checkoutScript;
}

async function readJson(response: Response) {
  return response.json() as Promise<Record<string, unknown>>;
}

export function CourseCheckoutButton({
  courseId,
  courseName,
}: {
  courseId: string;
  courseName: string;
}) {
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState("");

  const startCheckout = async () => {
    setMessage("");
    const key = import.meta.env.VITE_RAZORPAY_KEY_ID;
    if (!key) {
      setMessage("Checkout is not configured. Please contact us to enroll.");
      return;
    }

    setIsLoading(true);
    try {
      const orderResponse = await fetch("/api/create-order", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ courseId }),
      });
      const order = await readJson(orderResponse);
      if (!orderResponse.ok) {
        throw new Error(typeof order.error === "string" ? order.error : "We could not create your order.");
      }
      if (
        typeof order.order_id !== "string" ||
        typeof order.amount !== "number" ||
        typeof order.currency !== "string"
      ) {
        throw new Error("The payment order response was invalid.");
      }

      await loadRazorpayScript();
      if (!window.Razorpay) throw new Error("Razorpay Checkout did not initialize.");

      const checkout = new window.Razorpay({
        key,
        amount: order.amount,
        currency: order.currency,
        name: "CodeRi8",
        description: `${courseName} monthly fee`,
        order_id: order.order_id,
        handler: async (payment) => {
          try {
            const verificationResponse = await fetch("/api/verify-payment", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify(payment),
            });
            const verification = await readJson(verificationResponse);
            if (!verificationResponse.ok || verification.verified !== true) {
              throw new Error(
                typeof verification.error === "string"
                  ? verification.error
                  : "We could not verify your payment.",
              );
            }
            setMessage("Payment verified successfully.");
          } catch (error) {
            setMessage(error instanceof Error ? error.message : "We could not verify your payment.");
          }
        },
        modal: {
          ondismiss: () => setMessage("Checkout was cancelled. No payment was confirmed."),
        },
        theme: { color: "#6d28d9" },
      });
      checkout.on("payment.failed", (failure) => {
        setMessage(failure.error?.description || "Payment failed. Please try again.");
      });
      checkout.open();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Checkout could not be started.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div>
      <Button
        type="button"
        variant="outline-glow"
        className="w-full"
        onClick={startCheckout}
        disabled={isLoading}
      >
        {isLoading ? <LoaderCircle className="animate-spin" /> : <CreditCard />}
        Pay monthly
      </Button>
      {message && (
        <p
          className="mt-2 text-sm text-muted-foreground"
          role="status"
          aria-live="polite"
        >
          {message}
        </p>
      )}
    </div>
  );
}
