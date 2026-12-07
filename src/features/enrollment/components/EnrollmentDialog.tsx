import { useEffect, useRef, useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2, ChevronDown, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { enrollmentCourses, enrollmentRules, enrollmentSchema, enrollmentStudyYears } from "@/features/enrollment/schema";

type FormValues = z.input<typeof enrollmentSchema>;
type Enrollment = z.output<typeof enrollmentSchema>;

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

type EnrollmentDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  course?: string;
};

export function EnrollmentDialog({ open, onOpenChange, course }: EnrollmentDialogProps) {
  const [confirmed, setConfirmed] = useState(false);
  const [message, setMessage] = useState("");
  const submitting = useRef(false);
  const website = useRef<HTMLInputElement>(null);
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<FormValues, unknown, Enrollment>({
    resolver: zodResolver(enrollmentSchema),
  });

  // Each time the dialog opens, start clean with the clicked course preselected.
  useEffect(() => {
    if (!open) return;
    setConfirmed(false);
    setMessage("");
    reset({ course: (enrollmentCourses as readonly string[]).includes(course ?? "") ? (course as FormValues["course"]) : undefined });
  }, [open, course, reset]);

  async function submit(details: Enrollment) {
    if (submitting.current) return;
    submitting.current = true;
    setMessage("");
    try {
      const response = await fetch("/api/enrollment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...details, website: website.current?.value ?? "" }),
        signal: AbortSignal.timeout(18000),
      });
      const result = response.headers.get("content-type")?.includes("application/json")
        ? await response.json() : null;
      if (!response.ok || result?.enrolled !== true) {
        setMessage(typeof result?.message === "string" ? result.message : "Enrollment could not be completed. Please try again.");
        return;
      }
      setConfirmed(true);
    } catch {
      setMessage("We couldn’t confirm that your enrollment was saved. Please try again shortly.");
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
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        {confirmed ? (
          <div className="py-4">
            <CheckCircle2 className="mb-4 h-9 w-9 text-primary" aria-hidden="true" />
            <DialogTitle className="font-heading text-2xl font-bold">Enrollment Successful</DialogTitle>
            <DialogDescription className="mt-2">
              Thank you for enrolling. Our team will contact you on WhatsApp shortly.
            </DialogDescription>
            <Button className="mt-6" onClick={() => onOpenChange(false)}>Close</Button>
          </div>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="font-heading text-2xl font-bold">Course Enrollment</DialogTitle>
              <DialogDescription>
                Enroll in Coderi8 online courses. Fill in the details below and our team will contact you via WhatsApp.
              </DialogDescription>
            </DialogHeader>
            <form noValidate onSubmit={handleSubmit(submit)}>
              <div hidden>
                <input ref={website} name="website" tabIndex={-1} autoComplete="off" />
              </div>
              <fieldset disabled={isSubmitting} className="space-y-5">
                <legend className="sr-only">Enrollment details</legend>
                <Field name="fullName" label="Full Name" error={errors.fullName?.message}>
                  <Input {...fieldProps("fullName")} autoComplete="name" required maxLength={120} />
                </Field>
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field name="email" label="Email Address" error={errors.email?.message}>
                    <Input {...fieldProps("email")} type="email" autoComplete="email" required maxLength={254} />
                  </Field>
                  <Field name="phone" label="WhatsApp Mobile Number" error={errors.phone?.message}>
                    <Input {...fieldProps("phone")} type="tel" autoComplete="tel" placeholder="+91" required maxLength={24} />
                  </Field>
                </div>
                <Field name="college" label="College / Institution Name" error={errors.college?.message}>
                  <Input {...fieldProps("college")} required maxLength={200} />
                </Field>
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field name="degree" label="Degree / Course" error={errors.degree?.message}>
                    <Input {...fieldProps("degree")} required maxLength={120} />
                  </Field>
                  <Field name="studyYear" label="Year of Study" error={errors.studyYear?.message}>
                    <div className="relative">
                      <select {...fieldProps("studyYear")} required defaultValue="" className={selectClass}>
                        <option value="" disabled>Select your year of study</option>
                        {enrollmentStudyYears.map((year) => <option key={year}>{year}</option>)}
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-muted-foreground" aria-hidden="true" />
                    </div>
                  </Field>
                </div>
                <Field name="course" label="Course You Want to Enroll In" error={errors.course?.message}>
                  <div className="relative">
                    <select {...fieldProps("course")} required defaultValue="" className={selectClass}>
                      <option value="" disabled>Select a course</option>
                      {enrollmentCourses.map((name) => <option key={name}>{name}</option>)}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  </div>
                </Field>
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold">Rules &amp; Regulations (Coderi8)</h3>
                  <ol className="max-h-44 list-decimal space-y-1.5 overflow-y-auto rounded-md border border-input p-3 pl-7 text-sm text-muted-foreground" tabIndex={0} aria-label="Rules and regulations">
                    {enrollmentRules.map((rule) => <li key={rule}>{rule}</li>)}
                  </ol>
                  <label className="flex items-start gap-2 text-sm">
                    <input type="checkbox" id="acceptedRules" className="mt-1 h-4 w-4 accent-[hsl(var(--primary))]"
                      aria-invalid={Boolean(errors.acceptedRules)} aria-describedby={errors.acceptedRules ? "acceptedRules-error" : undefined}
                      {...register("acceptedRules")} />
                    <span>I have read and agree to all the above rules and regulations of the Coderi8 6 Months Course Program.<span aria-hidden="true" className="ml-1 text-primary">*</span></span>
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
