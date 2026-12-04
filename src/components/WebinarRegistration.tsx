import { useEffect, useRef, useState, type ReactNode } from "react";
import { useForm, type UseFormRegisterReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2, ChevronDown, Loader2, LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { webinar, webinarFee } from "@/webinar/config";
import { loadCheckout, type PaymentProof } from "@/webinar/checkout";
import { goalLimit, graduationYears, registrationSchema, selectionFields } from "@/webinar/registration";

type FormValues = z.input<typeof registrationSchema>;
type Registration = z.output<typeof registrationSchema>;
type ApiResult = { accepting?: boolean; paid?: boolean; pending?: boolean; key?: string; orderId?: string; amount?: number };
type Phase = "idle" | "starting" | "checkout" | "verifying" | "pending" | "paid";

const sessionKey = `coderi8:registration:${webinar.id}`;
const endpoint = "/api/webinar";

async function api(body?: object, signal?: AbortSignal): Promise<ApiResult> {
  const response = await fetch(endpoint, {
    method: body ? "POST" : "GET",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    signal,
  });
  if (!response.headers.get("Content-Type")?.includes("application/json")) {
    throw new Error("Online registration is currently unavailable.");
  }
  const data = await response.json();
  if (!response.ok) throw new Error(data.message ?? "Please try again.");
  return data;
}

function Field({ name, label, error, required = true, children }: {
  name: string; label: string; error?: string; required?: boolean; children: ReactNode;
}) {
  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={name}>{label}{required && <span aria-hidden="true" className="ml-1 text-primary">*</span>}</Label>
      {children}
      {error && <p id={`${name}-error`} className="text-sm text-destructive" role="alert">{error}</p>}
    </div>
  );
}

export function WebinarRegistration() {
  const [accepting, setAccepting] = useState<boolean>();
  const [phase, setPhase] = useState<Phase>("idle");
  const [message, setMessage] = useState("");
  const [canCheck, setCanCheck] = useState(false);
  const token = useRef<string>();
  const locked = useRef(false);
  const confirmation = useRef<HTMLHeadingElement>(null);
  const active = useRef(true);
  const { register, watch, handleSubmit, formState: { errors } } = useForm<FormValues, unknown, Registration>({
    resolver: zodResolver(registrationSchema),
    shouldUnregister: true,
  });

  useEffect(() => {
    active.current = true;
    const controller = new AbortController();
    try {
      token.current = localStorage.getItem(sessionKey) ?? undefined;
    } catch {
      // Checkout can still be completed in the current page.
    }
    setCanCheck(Boolean(token.current));
    api(undefined, controller.signal)
      .then((result) => setAccepting(Boolean(result.accepting)))
      .catch(() => { if (!controller.signal.aborted) setAccepting(false); });
    if (token.current) {
      locked.current = true;
      setPhase("verifying");
      api({ action: "status", token: token.current }, controller.signal)
        .then((result) => {
          if (!controller.signal.aborted) setPhase(result.paid ? "paid" : result.pending ? "pending" : "idle");
        })
        .catch(() => { if (!controller.signal.aborted) setPhase("idle"); })
        .finally(() => { if (!controller.signal.aborted) locked.current = false; });
    }
    return () => { active.current = false; controller.abort(); };
  }, []);

  useEffect(() => {
    if (phase === "paid") confirmation.current?.focus();
  }, [phase]);

  const busy = phase === "starting" || phase === "checkout" || phase === "verifying";

  async function checkPayment(proof?: PaymentProof) {
    if ((!proof && locked.current) || !token.current) return;
    locked.current = true;
    setPhase("verifying");
    setMessage("");
    try {
      const result = await api({ action: proof ? "verify" : "status", token: token.current, proof });
      if (!active.current) return;
      setPhase(result.paid ? "paid" : result.pending || proof ? "pending" : "idle");
      if (!result.paid) setMessage(result.pending || proof
        ? "Your payment is awaiting confirmation. Check the status again shortly."
        : "There’s no captured payment for this registration yet.");
    } catch (error) {
      if (!active.current) return;
      setPhase("pending");
      setMessage(error.message);
    } finally {
      locked.current = false;
    }
  }

  async function start(details: Registration) {
    if (!accepting || locked.current) return;
    locked.current = true;
    setPhase("starting");
    setMessage("");
    try {
      token.current ??= crypto.randomUUID();
      try { localStorage.setItem(sessionKey, token.current); } catch { /* Keep the token in memory. */ }
      setCanCheck(true);
      const result = await api({ action: "start", token: token.current, details });
      if (!active.current) return;
      if (result.paid || result.pending) {
        setPhase(result.paid ? "paid" : "pending");
        locked.current = false;
        return;
      }
      if (!result.key || !result.orderId || !result.amount) throw new Error("The payment order could not be loaded.");
      const Razorpay = await loadCheckout();
      if (!active.current) return;
      let verifying = false;
      const checkout = new Razorpay({
        key: result.key,
        order_id: result.orderId,
        amount: result.amount,
        currency: "INR",
        name: "CodeRi8",
        description: webinar.title,
        prefill: { name: details.fullName, email: details.email, contact: details.phone },
        handler: (proof) => {
          verifying = true;
          if (active.current) void checkPayment(proof);
        },
        modal: { ondismiss: () => {
          if (verifying || !active.current) return;
          locked.current = false;
          setPhase("idle");
          setMessage("Checkout closed. You can check your payment status or reopen checkout.");
        } },
      });
      setPhase("checkout");
      checkout.open();
    } catch (error) {
      locked.current = false;
      if (!active.current) return;
      setPhase("idle");
      setMessage(error.message);
    }
  }

  function fieldProps(name: keyof FormValues) {
    return {
      id: name, "aria-invalid": Boolean(errors[name]),
      "aria-describedby": errors[name] ? `${name}-error` : undefined,
      ...register(name),
    };
  }

  if (phase === "paid") {
    return (
      <section className="rounded-3xl border border-primary/30 bg-card p-6 shadow-sm sm:p-8">
        <CheckCircle2 className="mb-4 h-9 w-9 text-primary" aria-hidden="true" />
        <h2 ref={confirmation} tabIndex={-1} className="font-heading text-2xl font-bold">Registration confirmed</h2>
        <p className="mt-2 text-muted-foreground">Your payment has been verified and your place at {webinar.title} is confirmed.</p>
      </section>
    );
  }

  return (
    <section aria-labelledby="registration-heading" className="rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-8">
      <h2 id="registration-heading" className="font-heading text-2xl font-bold">Webinar registration</h2>
      <p className="mb-6 mt-2 text-muted-foreground">Enter your details, then continue to secure checkout.</p>
      <form noValidate onSubmit={handleSubmit(start)}>
        <fieldset disabled={busy} className="space-y-5">
          <legend className="sr-only">Attendee details</legend>
          <Field name="fullName" label="Full Name" error={errors.fullName?.message}>
            <Input {...fieldProps("fullName")} autoComplete="name" required maxLength={120} />
          </Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field name="email" label="Email ID" error={errors.email?.message}>
              <Input {...fieldProps("email")} type="email" autoComplete="email" required maxLength={254} />
            </Field>
            <Field name="phone" label="Phone Number" error={errors.phone?.message}>
              <Input {...fieldProps("phone")} type="tel" autoComplete="tel" placeholder="+91" required maxLength={24} />
            </Field>
          </div>
          {selectionFields.map((field) => (
            <div key={field.name} className="space-y-4">
              <Field name={field.name} label={field.label} error={errors[field.name]?.message}>
                <RegistrationSelect props={fieldProps(field.name)} options={field.options} prompt={`Select your ${field.label.toLowerCase()}`} />
              </Field>
              {watch(field.name) === "Others" && (
                <Field name={field.other} label={field.otherLabel} error={errors[field.other]?.message}>
                  <Input {...fieldProps(field.other)} required maxLength={120} />
                </Field>
              )}
            </div>
          ))}
          <Field name="completionYear" label="Year of Completion" error={errors.completionYear?.message}>
            <RegistrationSelect props={fieldProps("completionYear")} options={graduationYears()} prompt="Select your completion year" />
          </Field>
          <Field name="goal" label="Describe Your Goal" required={false} error={errors.goal?.message}>
            <Textarea {...fieldProps("goal")} aria-describedby={errors.goal ? "goal-error goal-limit" : "goal-limit"} maxLength={goalLimit} rows={4}
              placeholder="Tell us about your career goals and what you expect to learn from this webinar." />
            <p id="goal-limit" className="text-sm text-muted-foreground">Optional · Up to {goalLimit} characters</p>
          </Field>
        </fieldset>
        <div className="mt-7 space-y-4 rounded-2xl border border-border bg-muted/30 p-4 sm:p-5">
          <h3 className="font-heading text-xl font-semibold">Payment summary</h3>
          <dl className="space-y-3">
            <div className="flex justify-between gap-2 text-muted-foreground"><dt>Webinar registration fee</dt><dd>{webinarFee}</dd></div>
            <div className="flex justify-between gap-2 border-t border-border pt-3 font-semibold"><dt>Total payable</dt><dd>{webinarFee}</dd></div>
          </dl>
          <p className="flex items-center gap-2 text-sm font-medium"><LockKeyhole className="h-4 w-4 text-primary" aria-hidden="true" /> Secure payment via Razorpay</p>
          <p role="status" className="text-sm text-muted-foreground">
            Payment status · {phase === "pending" ? "Awaiting verification" : phase === "verifying" ? "Checking payment" :
              phase === "checkout" ? "Checkout open" : phase === "starting" ? "Preparing checkout" :
              accepting === undefined ? "Checking availability" : accepting ? "Awaiting payment" : "Registration currently unavailable"}
          </p>
          {message && <p role="alert" className="text-sm text-foreground">{message}</p>}
          <Button type="submit" size="lg" disabled={!accepting || busy || phase === "pending"} className="w-full rounded-xl">
            {busy && <Loader2 className="mr-2 h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />}
            {phase === "starting" ? "Preparing checkout…" : phase === "verifying" ? "Verifying payment…" : "Register Now"}
          </Button>
          {canCheck && !busy && (
            <Button type="button" variant="outline" onClick={() => void checkPayment()} className="w-full rounded-xl">Check payment status</Button>
          )}
        </div>
      </form>
    </section>
  );
}

function RegistrationSelect({ props, options, prompt }: {
  props: UseFormRegisterReturn & { id: string; "aria-invalid": boolean; "aria-describedby"?: string };
  options: readonly string[];
  prompt: string;
}) {
  return (
    <div className="relative">
      <select
        {...props}
        required
        defaultValue=""
        className="h-10 w-full appearance-none truncate rounded-md border border-input bg-background px-3 pr-9 text-base ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50 md:text-sm"
      >
        <option value="" disabled>{prompt}</option>
        {options.map((option) => <option key={option}>{option}</option>)}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-muted-foreground" aria-hidden="true" />
    </div>
  );
}
