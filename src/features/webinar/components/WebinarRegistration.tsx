import { useEffect, useRef, useState, type ReactNode } from "react";
import { useForm, type UseFormRegisterReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2, ChevronDown, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { webinar } from "@/features/webinar/config";
import { goalLimit, graduationYears, registrationSchema, selectionFields } from "@/features/webinar/registration";

type FormValues = z.input<typeof registrationSchema>;
type Registration = z.output<typeof registrationSchema>;
function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
    </svg>
  );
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
  const [confirmed, setConfirmed] = useState(false);
  const [message, setMessage] = useState("");
  const submitting = useRef(false);
  const website = useRef<HTMLInputElement>(null);
  const confirmation = useRef<HTMLHeadingElement>(null);
  const { register, watch, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<FormValues, unknown, Registration>({
    resolver: zodResolver(registrationSchema),
    shouldUnregister: true,
  });

  useEffect(() => {
    if (confirmed) confirmation.current?.focus();
  }, [confirmed]);

  async function submit(details: Registration) {
    if (submitting.current) return;
    submitting.current = true;
    setMessage("");
    try {
      const response = await fetch("/api/webinar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...details, website: website.current?.value ?? "" }),
        signal: AbortSignal.timeout(18000),
      });
      const result = response.headers.get("content-type")?.includes("application/json")
        ? await response.json() : null;
      if (!response.ok || result?.registered !== true) {
        setMessage(typeof result?.message === "string" ? result.message : "Registration could not be completed. Please try again.");
        return;
      }
      reset();
      setConfirmed(true);
    } catch {
      setMessage("We couldn’t confirm that your registration was saved. Please try again shortly.");
    } finally {
      submitting.current = false;
    }
  }

  function fieldProps(name: keyof FormValues) {
    return {
      id: name, "aria-invalid": Boolean(errors[name]),
      "aria-describedby": errors[name] ? `${name}-error` : undefined,
      ...register(name),
    };
  }

  if (confirmed) {
    return (
      <section className="rounded-3xl border border-primary/30 bg-card p-6 shadow-sm sm:p-8">
        <CheckCircle2 className="mb-4 h-9 w-9 text-primary" aria-hidden="true" />
        <h2 ref={confirmation} tabIndex={-1} className="font-heading text-2xl font-bold">Registration Successful</h2>
        <p className="mt-2 text-muted-foreground">Your place at {webinar.title} is confirmed.</p>
        <Button asChild className="mt-5">
          <a href="https://chat.whatsapp.com/J5WQMd7EfkzLs8b9J4QDRE?mode=gi_t" target="_blank" rel="noopener noreferrer">
            <WhatsAppIcon className="mr-2 h-5 w-5" />
            Join our community
          </a>
        </Button>
      </section>
    );
  }

  return (
    <section aria-labelledby="registration-heading" className="rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-8">
      <h2 id="registration-heading" className="font-heading text-2xl font-bold">Webinar registration</h2>
      <p className="mb-6 mt-2 text-muted-foreground">Fill in your details to register for the free webinar.</p>
      <form noValidate onSubmit={handleSubmit(submit)}>
        <div hidden>
          <input ref={website} name="website" tabIndex={-1} autoComplete="off" />
        </div>
        <fieldset disabled={isSubmitting || webinar.registrationStatus === "closed"} className="space-y-5">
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
        <div className="mt-7 space-y-3">
          {webinar.registrationStatus === "closed" && <p role="status">Registration is closed.</p>}
          {message && <p role="alert" className="text-sm text-destructive">{message}</p>}
          <Button type="submit" size="lg" disabled={isSubmitting || webinar.registrationStatus === "closed"} className="w-full rounded-xl">
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />}
            {isSubmitting ? "Submitting…" : "Submit"}
          </Button>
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
