import { useEffect, useState } from "react";
import { ArrowRight, CircleCheck, LoaderCircle, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";

const SESSION_KEY = "coderi8-webinar-registration";

type StoredRegistration = {
  registrationId?: string;
  accessToken?: string;
};

type ConfirmedRegistration = {
  studentName: string;
  email: string;
  webinarName: string;
  amountPaid: number;
  paymentId: string;
  registrationStatus: string;
  communityUrl?: string;
};

function isCommunityInvite(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" &&
      url.hostname === "chat.whatsapp.com" &&
      !url.username &&
      !url.password &&
      !url.port &&
      /^\/[A-Za-z0-9_-]+\/?$/.test(url.pathname);
  } catch {
    return false;
  }
}

function readSessionRegistration(): StoredRegistration | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? "null") as StoredRegistration | null;
    if (
      !value ||
      typeof value.registrationId !== "string" ||
      typeof value.accessToken !== "string"
    ) return null;
    return value;
  } catch {
    return null;
  }
}

const WebinarSuccess = () => {
  const [registration, setRegistration] = useState<ConfirmedRegistration | null>(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const saved = readSessionRegistration();
    if (!saved) {
      setError("We couldn’t find a payment session for this page. Complete payment from your registration to see confirmation.");
      setIsLoading(false);
      return () => {
        active = false;
      };
    }

    fetch("/api/webinar-status", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(saved),
    })
      .then(async (response) => {
        const result: unknown = await response.json();
        if (!response.ok || typeof result !== "object" || result === null) {
          throw new Error("We couldn’t verify the payment status. Retry in a moment.");
        }
        const status = result as Record<string, unknown>;
        if (status.paymentStatus !== "PAID") {
          throw new Error("Payment isn’t confirmed yet. Your registration details are saved; return to payment to retry.");
        }
        if (
          typeof status.studentName !== "string" ||
          typeof status.email !== "string" ||
          typeof status.webinarName !== "string" ||
          status.amountPaid !== 149 ||
          typeof status.paymentId !== "string" ||
          status.registrationStatus !== "Confirmed"
        ) {
          throw new Error("The confirmed registration details could not be loaded.");
        }
        const confirmed: ConfirmedRegistration = {
          studentName: status.studentName,
          email: status.email,
          webinarName: status.webinarName,
          amountPaid: status.amountPaid,
          paymentId: status.paymentId,
          registrationStatus: "Confirmed",
          ...(isCommunityInvite(status.communityUrl) ? { communityUrl: status.communityUrl } : {}),
        };
        if (active) {
          setRegistration(confirmed);
          sessionStorage.setItem(SESSION_KEY, JSON.stringify({
            registrationId: saved.registrationId,
            accessToken: saved.accessToken,
          }));
        }
      })
      .catch((failure: unknown) => {
        if (active) {
          setError(failure instanceof Error
            ? failure.message
            : "Payment status could not be verified. Please retry.");
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="relative isolate overflow-hidden px-4 pb-16 pt-32 sm:px-6 lg:px-8">
        <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[32rem] bg-gradient-to-b from-emerald-500/10 via-primary/5 to-transparent" />
        <section className="mx-auto max-w-2xl">
          {isLoading ? (
            <div className="glass-card flex min-h-72 flex-col items-center justify-center p-8 text-center">
              <LoaderCircle className="h-8 w-8 animate-spin text-primary" />
              <p className="mt-4 text-muted-foreground">Confirming your payment with CodeRi8…</p>
            </div>
          ) : registration ? (
            <div className="glass-card p-6 sm:p-10">
              <div className="text-center">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600">
                  <CircleCheck className="h-9 w-9" />
                </div>
                <h1 className="mt-5 text-3xl font-bold sm:text-4xl">Payment Successful!</h1>
                <p className="mt-3 text-muted-foreground">
                  Congratulations! Your webinar registration is confirmed.
                </p>
              </div>

              <dl className="mt-8 grid gap-4 rounded-xl border border-border/70 bg-background/50 p-5 sm:grid-cols-2">
                <div>
                  <dt className="text-xs uppercase tracking-wide text-muted-foreground">Student Name</dt>
                  <dd className="mt-1 break-words font-medium">{registration.studentName}</dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-wide text-muted-foreground">Registered Email</dt>
                  <dd className="mt-1 break-words font-medium">{registration.email}</dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-wide text-muted-foreground">Webinar</dt>
                  <dd className="mt-1 font-medium">{registration.webinarName}</dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-wide text-muted-foreground">Amount Paid</dt>
                  <dd className="mt-1 font-medium">₹{registration.amountPaid}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs uppercase tracking-wide text-muted-foreground">Payment ID</dt>
                  <dd className="mt-1 break-all font-mono text-sm">{registration.paymentId}</dd>
                </div>
                <div className="flex items-center gap-2 text-emerald-600 sm:col-span-2">
                  <ShieldCheck className="h-4 w-4" />
                  <dt className="font-medium">Registration Status:</dt>
                  <dd className="font-semibold">{registration.registrationStatus}</dd>
                </div>
              </dl>

              <p className="mt-6 text-center leading-7 text-muted-foreground">
                Thank you for registering with CodeRi8. We are excited to have you join our webinar!
              </p>

              <section className="mt-8 rounded-xl border border-primary/20 bg-primary/5 p-5 text-center sm:p-7">
                <h2 className="text-xl font-semibold">Join Our WhatsApp Community</h2>
                <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-muted-foreground">
                  Your payment is confirmed! Join the official CodeRi8 WhatsApp community to receive webinar announcements, joining links, updates, learning resources and important notifications.
                </p>
                {registration.communityUrl ? (
                  <Button variant="glow" size="lg" className="mt-5 w-full sm:w-auto" asChild>
                    <a href={registration.communityUrl} target="_blank" rel="noopener noreferrer">
                      Join WhatsApp Community
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </a>
                  </Button>
                ) : (
                  <p className="mt-5 text-sm text-muted-foreground" role="status">
                    The community invitation is temporarily unavailable. Please contact CodeRi8 support.
                  </p>
                )}
              </section>
            </div>
          ) : (
            <div className="glass-card p-8 text-center sm:p-10" role="alert">
              <h1 className="text-2xl font-bold">Payment confirmation unavailable</h1>
              <p className="mt-3 text-muted-foreground">{error}</p>
              <Button variant="glow" className="mt-6" asChild>
                <Link to="/webinar-registration">Return to registration</Link>
              </Button>
            </div>
          )}
        </section>
      </main>
      <Footer />
    </div>
  );
};

export default WebinarSuccess;
