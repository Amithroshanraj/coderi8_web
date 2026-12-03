import { useEffect, useRef, useState, type FormEvent } from "react";
import { CircleCheck, LoaderCircle, Video } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  academicYearOptions,
  degreeOptions,
  validateRegistration,
  webinars,
  type RegistrationValues,
} from "@/lib/webinarCatalog";
import { loadRazorpayScript } from "@/lib/razorpayCheckout";

type FormValues = Omit<RegistrationValues, "idempotencyKey">;
type ApiError = { error?: string; fieldErrors?: Record<string, string>; retryable?: boolean };
type SavedRegistration = {
  registrationId: string;
  accessToken: string;
  form: FormValues;
};

const SESSION_KEY = "coderi8-webinar-registration";
const INITIAL_FORM: FormValues = {
  fullName: "",
  email: "",
  mobile: "",
  collegeName: "",
  department: "",
  degree: "",
  academicYear: "",
  webinarId: webinars[0].id,
  consent: false,
};

function readSavedRegistration(): SavedRegistration | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<SavedRegistration>;
    if (
      typeof value.registrationId !== "string" ||
      typeof value.accessToken !== "string" ||
      !value.form
    ) return null;
    return value as SavedRegistration;
  } catch {
    return null;
  }
}

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? (
    <p id={id} className="mt-1 text-sm text-destructive" role="alert">
      {message}
    </p>
  ) : null;
}

function jsonBody(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

const WebinarRegistration = () => {
  const navigate = useNavigate();
  const initialSaved = useRef(readSavedRegistration());
  const [form, setForm] = useState<FormValues>(initialSaved.current?.form ?? INITIAL_FORM);
  const [saved, setSaved] = useState<SavedRegistration | null>(initialSaved.current);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [registrationMessage, setRegistrationMessage] = useState("");
  const idempotencyKey = useRef<string | null>(null);
  const savedRegistrationIsLegacy = Boolean(
    saved && !webinars.some((webinar) => webinar.id === saved.form.webinarId),
  );

  useEffect(() => {
    if (!saved) return;
    let active = true;
    fetch("/api/webinar-status", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        registrationId: saved.registrationId,
        accessToken: saved.accessToken,
      }),
    })
      .then(async (response) => response.json() as Promise<Record<string, unknown>>)
      .then((result) => {
        if (active && result.paymentStatus === "PAID") {
          navigate("/webinar-registration/success", { replace: true });
        }
      })
      .catch(() => {
        if (active) {
          setRegistrationMessage("We couldn’t check payment status just now. Your saved registration is still available for retry.");
        }
      });
    return () => {
      active = false;
    };
  }, [navigate, saved]);

  const updateField = <K extends keyof FormValues>(field: K, value: FormValues[K]) => {
    setForm((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => {
      const next = { ...previous };
      delete next[field];
      return next;
    });
    setSubmitError("");
  };

  const startPayment = async (registration: SavedRegistration) => {
    if (!webinars.some((webinar) => webinar.id === registration.form.webinarId)) {
      throw new Error(`This saved registration is for a previous webinar. Start a new ${webinars[0].name} registration.`);
    }
    const key = import.meta.env.VITE_RAZORPAY_KEY_ID;
    if (!key) throw new Error("Online payment is not configured. Please contact CodeRi8.");

    const orderResponse = await fetch("/api/create-order", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        productType: "webinar",
        registrationId: registration.registrationId,
        accessToken: registration.accessToken,
      }),
    });
    const orderResult: unknown = await orderResponse.json();
    if (!orderResponse.ok || !jsonBody(orderResult)) {
      const failure = orderResult as ApiError;
      throw new Error(failure.error ?? "We could not prepare your payment. Please retry.");
    }
    if (
      typeof orderResult.order_id !== "string" ||
      orderResult.amount !== 14_900 ||
      orderResult.currency !== "INR"
    ) {
      throw new Error("The payment order response was invalid.");
    }

    await loadRazorpayScript();
    if (!window.Razorpay) throw new Error("Razorpay Checkout did not initialize.");

    const checkout = new window.Razorpay({
      key,
      amount: orderResult.amount,
      currency: orderResult.currency,
      name: "CodeRi8",
      description: `${webinars.find((item) => item.id === registration.form.webinarId)?.name ?? "Webinar"} Registration`,
      order_id: orderResult.order_id,
      prefill: {
        name: registration.form.fullName,
        email: registration.form.email,
        contact: registration.form.mobile,
      },
      notes: { registration_id: registration.registrationId },
      handler: async (payment) => {
        try {
          const response = await fetch("/api/verify-payment", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              ...payment,
              productType: "webinar",
              registrationId: registration.registrationId,
              accessToken: registration.accessToken,
            }),
          });
          const result: unknown = await response.json();
          if (
            !response.ok ||
            !jsonBody(result) ||
            result.verified !== true ||
            result.paymentStatus !== "PAID"
          ) {
            const failure = result as ApiError;
            throw new Error(failure.error ?? "We could not verify your payment. Please retry.");
          }
          sessionStorage.setItem(SESSION_KEY, JSON.stringify({
            registrationId: registration.registrationId,
            accessToken: registration.accessToken,
            form: registration.form,
          }));
          navigate("/webinar-registration/success");
        } catch (error) {
          setSubmitError(error instanceof Error
            ? error.message
            : "We could not verify your payment. Please retry.");
          setIsSubmitting(false);
        }
      },
      modal: {
        ondismiss: () => {
          setSubmitError("Checkout was cancelled. Your registration is saved; retry payment when you’re ready.");
          setIsSubmitting(false);
        },
      },
      theme: { color: "#6d28d9" },
    });
    checkout.on("payment.failed", (failure) => {
      const metadata = failure.error?.metadata;
      const failureMessage = failure.error?.description ||
        "Payment failed. Your registration details are saved; retry payment when ready.";
      setSubmitError(failureMessage);
      if (metadata?.order_id && metadata.payment_id) {
        void fetch("/api/webinar-payment-failed", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            registrationId: registration.registrationId,
            accessToken: registration.accessToken,
            razorpay_order_id: metadata.order_id,
            razorpay_payment_id: metadata.payment_id,
          }),
        })
          .then((response) => {
            if (!response.ok) {
              setSubmitError(`${failureMessage} The failed payment status could not be recorded; retry payment or contact CodeRi8 support.`);
            }
          })
          .catch(() => {
            setSubmitError(`${failureMessage} The failed payment status could not be recorded; retry payment or contact CodeRi8 support.`);
          });
      }
      setIsSubmitting(false);
    });
    checkout.open();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrors({});
    setSubmitError("");

    let registration = saved;
    if (!registration) {
      const key = idempotencyKey.current ?? crypto.randomUUID();
      idempotencyKey.current = key;
      const validation = validateRegistration({ ...form, idempotencyKey: key });
      if (validation.valid === false) {
        setErrors(validation.errors);
        idempotencyKey.current = null;
        return;
      }

      setIsSubmitting(true);
      try {
        const response = await fetch("/api/webinar-register", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ...form, idempotencyKey: key }),
        });
        const result: unknown = await response.json();
        if (!response.ok || !jsonBody(result)) {
          const failure = result as ApiError;
          setErrors(failure.fieldErrors ?? {});
          throw new Error(failure.error ?? "We could not save your registration.");
        }
        if (
          typeof result.registrationId !== "string" ||
          result.paymentStatus !== "PENDING"
        ) {
          throw new Error("The registration response was invalid.");
        }
        registration = {
          registrationId: result.registrationId,
          accessToken: key,
          form: { ...form },
        };
        try {
          sessionStorage.setItem(SESSION_KEY, JSON.stringify(registration));
        } catch {
          throw new Error("Your registration is saved, but this browser could not preserve the payment session. Enable session storage and retry.");
        }
        setSaved(registration);
        setRegistrationMessage("Your details are saved. Complete payment to confirm your seat.");
      } catch (error) {
        setSubmitError(error instanceof Error ? error.message : "We could not save your registration.");
        setIsSubmitting(false);
        return;
      }
    }

    if (!registration) {
      setIsSubmitting(false);
      return;
    }
    setIsSubmitting(true);
    try {
      await startPayment(registration);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "Checkout could not be started.");
      setIsSubmitting(false);
    }
  };

  const disabled = isSubmitting || Boolean(saved);

  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="relative isolate overflow-hidden px-4 pb-16 pt-32 sm:px-6 lg:px-8">
        <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[32rem] bg-gradient-to-b from-primary/10 via-accent/5 to-transparent" />
        <div className="pointer-events-none absolute -left-32 top-24 -z-10 h-72 w-72 rounded-full bg-primary/10 blur-3xl" />
        <div className="pointer-events-none absolute -right-32 top-52 -z-10 h-72 w-72 rounded-full bg-accent/10 blur-3xl" />

        <section className="mx-auto max-w-3xl">
          <div className="mb-8 text-center">
            <span className="section-badge">
              <Video className="h-4 w-4" />
              CodeRi8 live learning
            </span>
            <h1 className="mt-5 text-3xl font-bold sm:text-4xl lg:text-5xl">
              Save your seat for a <span className="gradient-text">webinar</span>
            </h1>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-muted-foreground sm:text-base">
              Complete your student details, then securely pay ₹149 to confirm your registration.
              The WhatsApp community invitation is available only after payment verification.
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="glass-card p-5 sm:p-8">
            <div className="mb-7 flex items-start gap-3 rounded-lg border border-primary/15 bg-primary/5 p-4">
              <Video className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <div>
                <p className="font-medium">Webinar registration · ₹149</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Fields marked <span className="text-destructive">*</span> are required.
                </p>
              </div>
            </div>

            {saved && (
              <div className={`mb-6 flex items-start gap-3 rounded-lg border p-4 text-sm ${
                savedRegistrationIsLegacy
                  ? "border-amber-500/25 bg-amber-500/5"
                  : "border-emerald-500/25 bg-emerald-500/5"
              }`}>
                {savedRegistrationIsLegacy ? (
                  <Video className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                ) : (
                  <CircleCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                )}
                <p>
                  {savedRegistrationIsLegacy
                    ? `This saved registration is for a previous webinar and can’t be paid here. Open a new tab to register for ${webinars[0].name}; the existing record has not been deleted.`
                    : "Your registration is saved. Complete payment to confirm your webinar seat. Your details are preserved if checkout is cancelled."}
                </p>
              </div>
            )}

            <div className="grid gap-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label htmlFor="fullName">Student Full Name <span className="text-destructive">*</span></Label>
                <Input
                  id="fullName"
                  autoComplete="name"
                  className="mt-2"
                  disabled={disabled}
                  value={form.fullName}
                  onChange={(event) => updateField("fullName", event.target.value)}
                  aria-invalid={Boolean(errors.fullName)}
                  aria-describedby={errors.fullName ? "fullName-error" : undefined}
                />
                <FieldError id="fullName-error" message={errors.fullName} />
              </div>

              <div>
                <Label htmlFor="email">Email Address <span className="text-destructive">*</span></Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  className="mt-2"
                  disabled={disabled}
                  value={form.email}
                  onChange={(event) => updateField("email", event.target.value)}
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? "email-error" : undefined}
                />
                <FieldError id="email-error" message={errors.email} />
              </div>

              <div>
                <Label htmlFor="mobile">Mobile Number <span className="text-destructive">*</span></Label>
                <Input
                  id="mobile"
                  type="tel"
                  autoComplete="tel-national"
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="9876543210"
                  className="mt-2"
                  disabled={disabled}
                  value={form.mobile}
                  onChange={(event) => updateField("mobile", event.target.value)}
                  aria-invalid={Boolean(errors.mobile)}
                  aria-describedby={errors.mobile ? "mobile-error" : undefined}
                />
                <FieldError id="mobile-error" message={errors.mobile} />
              </div>

              <div className="sm:col-span-2">
                <Label htmlFor="collegeName">College / University Name <span className="text-destructive">*</span></Label>
                <Input
                  id="collegeName"
                  autoComplete="organization"
                  className="mt-2"
                  disabled={disabled}
                  value={form.collegeName}
                  onChange={(event) => updateField("collegeName", event.target.value)}
                  aria-invalid={Boolean(errors.collegeName)}
                  aria-describedby={errors.collegeName ? "collegeName-error" : undefined}
                />
                <FieldError id="collegeName-error" message={errors.collegeName} />
              </div>

              <div>
                <Label htmlFor="department">Department <span className="text-destructive">*</span></Label>
                <Input
                  id="department"
                  autoComplete="organization-title"
                  className="mt-2"
                  disabled={disabled}
                  value={form.department}
                  onChange={(event) => updateField("department", event.target.value)}
                  aria-invalid={Boolean(errors.department)}
                  aria-describedby={errors.department ? "department-error" : undefined}
                />
                <FieldError id="department-error" message={errors.department} />
              </div>

              <div>
                <Label htmlFor="degree">Degree <span className="text-destructive">*</span></Label>
                <select
                  id="degree"
                  value={form.degree}
                  disabled={disabled}
                  onChange={(event) => updateField("degree", event.target.value)}
                  aria-invalid={Boolean(errors.degree)}
                  aria-describedby={errors.degree ? "degree-error" : undefined}
                  className="mt-2 flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="">Choose your degree</option>
                  {degreeOptions.map((degree) => <option key={degree} value={degree}>{degree}</option>)}
                </select>
                <FieldError id="degree-error" message={errors.degree} />
              </div>

              <div>
                <Label htmlFor="academicYear">Current Academic Year <span className="text-destructive">*</span></Label>
                <select
                  id="academicYear"
                  value={form.academicYear}
                  disabled={disabled}
                  onChange={(event) => updateField("academicYear", event.target.value)}
                  aria-invalid={Boolean(errors.academicYear)}
                  aria-describedby={errors.academicYear ? "academicYear-error" : undefined}
                  className="mt-2 flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="">Choose your academic year</option>
                  {academicYearOptions.map((year) => <option key={year} value={year}>{year}</option>)}
                </select>
                <FieldError id="academicYear-error" message={errors.academicYear} />
              </div>

              <div className="sm:col-span-2">
                <Label htmlFor="webinarName">Webinar</Label>
                <Input
                  id="webinarName"
                  value={savedRegistrationIsLegacy ? "Previous webinar registration" : webinars[0].name}
                  readOnly
                  disabled={disabled}
                  className="mt-2"
                />
              </div>
            </div>

            <div className="mt-6">
              <div className="flex items-start gap-3">
                <Checkbox
                  id="consent"
                  checked={form.consent}
                  disabled={disabled}
                  onCheckedChange={(checked) => updateField("consent", checked === true)}
                  aria-invalid={Boolean(errors.consent)}
                  aria-describedby={errors.consent ? "consent-error" : undefined}
                  className="mt-0.5"
                />
                <Label htmlFor="consent" className="cursor-pointer text-sm font-normal leading-6 text-muted-foreground">
                  I agree to receive communications about this webinar and related updates.
                  <span className="ml-1 text-destructive">*</span>
                </Label>
              </div>
              <FieldError id="consent-error" message={errors.consent} />
            </div>

            {registrationMessage && !submitError && (
              <p className="mt-5 text-sm text-emerald-600" role="status">{registrationMessage}</p>
            )}
            {submitError && (
              <p className="mt-5 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive" role="alert">
                {submitError}
              </p>
            )}

            <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
              <Link to="/" className="text-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
                Back to CodeRi8
              </Link>
              <Button
                type="submit"
                variant="glow"
                size="lg"
                disabled={isSubmitting || savedRegistrationIsLegacy}
                className="w-full sm:w-auto"
              >
                {isSubmitting ? (
                  <><LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> Preparing checkout…</>
                ) : saved ? (
                  "Retry Payment – ₹149"
                ) : (
                  "Proceed to Payment – ₹149"
                )}
              </Button>
            </div>
            <p className="mt-4 text-center text-xs leading-5 text-muted-foreground">
              Your details are used to manage this webinar registration and related communications.
            </p>
          </form>
        </section>
      </main>
      <Footer />
    </div>
  );
};

export default WebinarRegistration;
