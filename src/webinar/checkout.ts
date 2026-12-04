export type PaymentProof = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

export type CheckoutOptions = {
  key: string;
  order_id: string;
  amount: number;
  currency: "INR";
  name: string;
  description: string;
  prefill: { name: string; email: string; contact: string };
  handler: (proof: PaymentProof) => void;
  modal: { ondismiss: () => void };
};

type RazorpayConstructor = new (options: CheckoutOptions) => { open(): void };

let loading: Promise<RazorpayConstructor> | undefined;

export function loadCheckout() {
  const checkoutWindow = window as Window & { Razorpay?: RazorpayConstructor };
  if (checkoutWindow.Razorpay) return Promise.resolve(checkoutWindow.Razorpay);
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    const fail = () => {
      window.clearTimeout(timer);
      script.remove();
      loading = undefined;
      reject(new Error("Secure checkout could not load. Please try again."));
    };
    const timer = window.setTimeout(fail, 12000);
    script.onload = () => {
      if (!checkoutWindow.Razorpay) return fail();
      window.clearTimeout(timer);
      resolve(checkoutWindow.Razorpay);
    };
    script.onerror = fail;
    document.head.appendChild(script);
  });
  return loading;
}
