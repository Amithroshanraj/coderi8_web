import { z } from "zod";

export const degrees = ["B.E.", "B.Tech.", "B.Sc.", "BCA", "Others"] as const;
export const departments = [
  "Computer Science and Engineering (CSE)", "Information Technology (IT)", "Cyber Security",
  "Artificial Intelligence and Data Science (AI & DS)", "Artificial Intelligence and Machine Learning (AI & ML)",
  "Electronics and Communication Engineering (ECE)", "Electrical and Electronics Engineering (EEE)",
  "Mechanical Engineering (MECH)", "Civil Engineering", "Biomedical Engineering (BME)", "Others",
] as const;
export const studyYears = ["1st Year", "2nd Year", "3rd Year", "4th Year", "Others"] as const;
export const goalLimit = 500;

export function graduationYears() {
  const year = Number(new Intl.DateTimeFormat("en-IN", {
    year: "numeric", timeZone: "Asia/Kolkata",
  }).format(new Date()));
  return Array.from({ length: 8 }, (_, index) => String(year - 2 + index));
}

export const selectionFields = [
  { name: "degree", label: "Degree", options: degrees, other: "otherDegree", otherLabel: "Enter Your Degree" },
  { name: "department", label: "Department", options: departments, other: "otherDepartment", otherLabel: "Enter Your Department" },
  { name: "studyYear", label: "Current Year of Study", options: studyYears, other: "otherStudyYear", otherLabel: "Specify Your Current Year of Study" },
] as const;

const other = z.string().trim().max(120).optional();

export const registrationSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name.").max(120),
  email: z.string().trim().max(254).email("Enter a valid email address.").toLowerCase(),
  phone: z.string().max(24).transform((phone) => phone.replace(/[\s-]/g, ""))
    .pipe(z.string().regex(/^(?:\+91)?[6-9]\d{9}$/, "Enter a valid Indian mobile number, with or without +91."))
    .transform((phone) => phone.startsWith("+91") ? phone : `+91${phone}`),
  degree: z.enum(degrees, { errorMap: () => ({ message: "Select your degree." }) }),
  department: z.enum(departments, { errorMap: () => ({ message: "Select your department." }) }),
  studyYear: z.enum(studyYears, { errorMap: () => ({ message: "Select your current year of study." }) }),
  otherDegree: other,
  otherDepartment: other,
  otherStudyYear: other,
  completionYear: z.string().refine((value) => graduationYears().includes(value), "Select your year of completion."),
  goal: z.string().trim().max(goalLimit).optional(),
}).superRefine((data, context) => {
  for (const field of selectionFields) {
    if (data[field.name] === "Others" && !data[field.other]) {
      context.addIssue({ code: "custom", path: [field.other], message: field.otherLabel + "." });
    }
  }
}).transform((data): typeof data => ({
  ...data,
  otherDegree: data.degree === "Others" ? data.otherDegree : undefined,
  otherDepartment: data.department === "Others" ? data.otherDepartment : undefined,
  otherStudyYear: data.studyYear === "Others" ? data.otherStudyYear : undefined,
}));
