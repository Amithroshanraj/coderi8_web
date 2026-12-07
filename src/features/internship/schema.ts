import { z } from "zod";

// Imported by both the site and the Worker: keep it free of `@/` imports.

export const internshipDomainOptions = [
  "Python Development",
  "Web Development",
  "AI & Machine Learning",
  "Data Science",
  "Cyber Security",
  "Graphic Designing",
  "App Development",
  "UI & UX Design",
] as const;

export const internshipDurationOptions = ["1 Week – ₹1000", "15 Days – ₹2000", "1 Month – ₹3000"] as const;

export const internshipRules = [
  "This internship is for learning and skill development purposes.",
  "Internship fee is non-refundable once paid.",
  "Interns must attend all assigned sessions, tasks, and meetings.",
  "Projects and tasks must be submitted within the given deadline.",
  "Any form of malpractice, misbehavior, or misuse of content will lead to immediate removal.",
  "Certificate will be provided only after successful completion of the internship and tasks.",
  "Interns must maintain professionalism and discipline throughout the program.",
  "Coderi8 reserves the right to modify the internship structure, schedule, or rules if required.",
  "Internship fees may vary based on the selected domain, tools used, and level of training. The final fee will be confirmed by the Coderi8 team after registration.",
] as const;

export const internshipSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name.").max(120),
  email: z.string().trim().max(254).email("Enter a valid email address.").toLowerCase(),
  phone: z.string().max(24).transform((phone) => phone.replace(/[\s-]/g, ""))
    .pipe(z.string().regex(/^(?:\+91)?[6-9]\d{9}$/, "Enter a valid Indian mobile number, with or without +91."))
    .transform((phone) => phone.startsWith("+91") ? phone : `+91${phone}`),
  college: z.string().trim().min(2, "Enter your college or institution name.").max(200),
  degreeDepartment: z.string().trim().min(2, "Enter your degree and department.").max(160),
  domain: z.enum(internshipDomainOptions, { errorMap: () => ({ message: "Select an internship domain." }) }),
  duration: z.enum(internshipDurationOptions, { errorMap: () => ({ message: "Select an internship duration." }) }),
  acceptedRules: z.literal(true, { errorMap: () => ({ message: "Please accept the rules and regulations to continue." }) }),
});
