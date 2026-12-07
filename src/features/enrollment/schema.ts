import { z } from "zod";

// Imported by both the site and the Worker: keep it free of `@/` imports.

export const enrollmentCourses = [
  "Python Programming",
  "Java Programming",
  "Cyber Security",
  "Data Science",
  "Full Stack Development",
  "SQL Database",
  "Data Structure & Algorithms",
] as const;

export const enrollmentStudyYears = ["1st Year", "2nd Year", "3rd Year", "Final Year", "Passed Out"] as const;

export const enrollmentRules = [
  "This 6-month course is designed for in-depth learning and career-focused skill development.",
  "Course fee is non-refundable once paid, under any circumstances.",
  "Students must attend all scheduled classes, workshops, and mentoring sessions.",
  "Regular assignments, tasks, and projects must be completed within the given deadlines.",
  "Continuous absence or lack of participation may lead to removal from the course.",
  "Any form of malpractice, misbehavior, or misuse of course content will result in immediate termination.",
  "Certificates will be issued only after successful completion of the full course, projects, and evaluations.",
  "Students must maintain professionalism, discipline, and respectful behavior throughout the program.",
  "Coderi8 reserves the right to modify the course structure, syllabus, schedule, or rules if required.",
  "Course fees may vary based on the selected domain, tools used, and level of training. The final fee will be confirmed by the Coderi8 team at the time of enrollment.",
  "All students must pay their monthly course fee on or before the 3rd of every month. Any delay may result in temporary suspension of classes or access until the fee is cleared.",
  "Students must actively respond to the tutor and participate in all sessions. Regular interaction is mandatory and an important part of the course.",
  "If a student is absent, they must inform the tutor at least 2 days in advance. If a class is missed without prior intimation, the session will not be repeated or retaught.",
] as const;

export const enrollmentSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name.").max(120),
  email: z.string().trim().max(254).email("Enter a valid email address.").toLowerCase(),
  phone: z.string().max(24).transform((phone) => phone.replace(/[\s-]/g, ""))
    .pipe(z.string().regex(/^(?:\+91)?[6-9]\d{9}$/, "Enter a valid Indian WhatsApp number, with or without +91."))
    .transform((phone) => phone.startsWith("+91") ? phone : `+91${phone}`),
  college: z.string().trim().min(2, "Enter your college or institution name.").max(200),
  degree: z.string().trim().min(2, "Enter your degree or course.").max(120),
  studyYear: z.enum(enrollmentStudyYears, { errorMap: () => ({ message: "Select your year of study." }) }),
  course: z.enum(enrollmentCourses, { errorMap: () => ({ message: "Select a course." }) }),
  acceptedRules: z.literal(true, { errorMap: () => ({ message: "Please accept the rules and regulations to continue." }) }),
});
