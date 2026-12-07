import { useEffect, useRef, useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2, ChevronDown, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  internshipDomainOptions, internshipDurationOptions, internshipRules, internshipSchema,
} from "@/features/internship/schema";

type FormValues = z.input<typeof internshipSchema>;
type Application = z.output<typeof internshipSchema>;

const selectClass =
  "h-10 w-full appearance-none truncate rounded-md border border-input bg-background px-3 pr-9 text-base ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50 md:text-sm";

function Field({ name, label, error, children }: { name: string; label: string; error?: string; children: ReactNode }) {
  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={name}>{label}<span aria-hidden="true" className="ml-1 text-primary">*</span></Label>
      {children}
      {error && <p id={`${name}-error`} className="text-sm text-destructive" role="alert">{error}</p>}
    </div>
  );
}

/** The cards offer 15 / 30 days; the application form lists the priced options. */
export function durationOption(cardDuration: string): FormValues["duration"] | undefined {
  if (cardDuration === "15 Days") return "15 Days – ₹2000";
  if (cardDuration === "30 Days") return "1 Month – ₹3000";
  return undefined;
}

type InternshipApplicationDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  domain?: string;
  duration?: string;
};

export function InternshipApplicationDialog({ open, onOpenChange, title, domain, duration }: InternshipApplicationDialogProps) {
  const [confirmed, setConfirmed] = useState(false);
  const [message, setMessage] = useState("");
  const submitting = useRef(false);
  const website = useRef<HTMLInputElement>(null);
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<FormValues, unknown, Application>({
    resolver: zodResolver(internshipSchema),
  });

  // Each time the dialog opens, start clean with the chosen domain and duration preselected.
  useEffect(() => {
    if (!open) return;
    setConfirmed(false);
    setMessage("");
    reset({
      domain: (internshipDomainOptions as readonly string[]).includes(domain ?? "") ? (domain as FormValues["domain"]) : undefined,
      duration: durationOption(duration ?? ""),
    });
  }, [open, domain, duration, reset]);

  async function submit(details: Application) {
    if (submitting.current) return;
    submitting.current = true;
    setMessage("");
    try {
      const response = await fetch("/api/internship", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...details, website: website.current?.value ?? "" }),
        signal: AbortSignal.timeout(18000),
      });
      const result = response.headers.get("content-type")?.includes("application/json")
        ? await response.json() : null;
      if (!response.ok || result?.applied !== true) {
        setMessage(typeof result?.message === "string" ? result.message : "Application could not be completed. Please try again.");
        return;
      }
      setConfirmed(true);
    } catch {
      setMessage("We couldn’t confirm that your application was saved. Please try again shortly.");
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-2xl border-primary/25">
        {confirmed ? (
          <div className="py-4">
            <CheckCircle2 className="mb-4 h-9 w-9 text-primary" aria-hidden="true" />
            <DialogTitle className="font-heading text-2xl font-bold">Application Submitted</DialogTitle>
            <DialogDescription className="mt-2">
              Thank you for applying. Our team will contact you soon.
            </DialogDescription>
            <Button className="mt-6" onClick={() => onOpenChange(false)}>Close</Button>
          </div>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="font-heading text-2xl font-bold">
                {title ? `Apply for ${title}` : "Internship Application"}
              </DialogTitle>
              <DialogDescription>
                Register here to join the Coderi8 Internship Program. Fill all details correctly. Our team will contact you soon.
              </DialogDescription>
            </DialogHeader>
            <form noValidate onSubmit={handleSubmit(submit)}>
              <div hidden>
                <input ref={website} name="website" tabIndex={-1} autoComplete="off" />
              </div>
              <fieldset disabled={isSubmitting} className="space-y-5">
                <legend className="sr-only">Application details</legend>
                <Field name="fullName" label="Full Name" error={errors.fullName?.message}>
                  <Input {...fieldProps("fullName")} autoComplete="name" required maxLength={120} />
                </Field>
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field name="email" label="Email ID" error={errors.email?.message}>
                    <Input {...fieldProps("email")} type="email" autoComplete="email" required maxLength={254} />
                  </Field>
                  <Field name="phone" label="Mobile Number" error={errors.phone?.message}>
                    <Input {...fieldProps("phone")} type="tel" autoComplete="tel" placeholder="+91" required maxLength={24} />
                  </Field>
                </div>
                <Field name="college" label="College / Institution Name" error={errors.college?.message}>
                  <Input {...fieldProps("college")} required maxLength={200} />
                </Field>
                <Field name="degreeDepartment" label="Degree & Department" error={errors.degreeDepartment?.message}>
                  <Input {...fieldProps("degreeDepartment")} required maxLength={160} />
                </Field>
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field name="domain" label="Select Internship Domain" error={errors.domain?.message}>
                    <div className="relative">
                      <select {...fieldProps("domain")} required defaultValue="" className={selectClass}>
                        <option value="" disabled>Select a domain</option>
                        {internshipDomainOptions.map((option) => <option key={option}>{option}</option>)}
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-muted-foreground" aria-hidden="true" />
                    </div>
                  </Field>
                  <Field name="duration" label="Internship Duration & Fee" error={errors.duration?.message}>
                    <div className="relative">
                      <select {...fieldProps("duration")} required defaultValue="" className={selectClass}>
                        <option value="" disabled>Select a duration</option>
                        {internshipDurationOptions.map((option) => <option key={option}>{option}</option>)}
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-muted-foreground" aria-hidden="true" />
                    </div>
                  </Field>
                </div>
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold">Rules &amp; Regulations</h3>
                  <ol className="max-h-44 list-decimal space-y-1.5 overflow-y-auto rounded-md border border-input p-3 pl-7 text-sm text-muted-foreground" tabIndex={0} aria-label="Rules and regulations">
                    {internshipRules.map((rule) => <li key={rule}>{rule}</li>)}
                  </ol>
                  <label className="flex items-start gap-2 text-sm">
                    <input type="checkbox" id="acceptedRules" className="mt-1 h-4 w-4 accent-[hsl(var(--primary))]"
                      aria-invalid={Boolean(errors.acceptedRules)} aria-describedby={errors.acceptedRules ? "acceptedRules-error" : undefined}
                      {...register("acceptedRules")} />
                    <span>I have read and agree to all the above rules and regulations of the Coderi8 Internship Program.<span aria-hidden="true" className="ml-1 text-primary">*</span></span>
                  </label>
                  {errors.acceptedRules && <p id="acceptedRules-error" className="text-sm text-destructive" role="alert">{errors.acceptedRules.message}</p>}
                </div>
              </fieldset>
              <div className="mt-6 space-y-3">
                {message && <p role="alert" className="text-sm text-destructive">{message}</p>}
                <Button type="submit" size="lg" disabled={isSubmitting} className="w-full rounded-xl">
                  {isSubmitting && <Loader2 className="mr-2 h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />}
                  {isSubmitting ? "Submitting…" : "Submit"}
                </Button>
              </div>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
