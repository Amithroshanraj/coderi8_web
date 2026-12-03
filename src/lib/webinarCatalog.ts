export const webinars = [
  { id: "WEB005", name: "Skillverse" },
] as const;

export type WebinarId = (typeof webinars)[number]["id"];

export const degreeOptions = [
  "B.E.",
  "B.Tech",
  "B.Sc.",
  "BCA",
  "B.Com",
  "BBA",
  "M.E.",
  "M.Tech",
  "M.Sc.",
  "MCA",
  "Other",
] as const;

export const academicYearOptions = [
  "1st Year",
  "2nd Year",
  "3rd Year",
  "4th Year",
  "PG",
  "Other",
] as const;

export type RegistrationValues = {
  fullName: string;
  email: string;
  mobile: string;
  collegeName: string;
  department: string;
  degree: string;
  academicYear: string;
  webinarId: string;
  consent: boolean;
  idempotencyKey: string;
};

export type NormalizedRegistration = Omit<
  RegistrationValues,
  "webinarId" | "degree" | "academicYear"
> & {
  webinarId: WebinarId;
  degree: (typeof degreeOptions)[number];
  academicYear: (typeof academicYearOptions)[number];
};

export type RegistrationValidation =
  | { valid: true; value: NormalizedRegistration }
  | { valid: false; errors: Record<string, string> };

const trim = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const normalize = (value: unknown) =>
  trim(value).replace(/\s+/g, " ");

export function validateRegistration(input: unknown): RegistrationValidation {
  const data = typeof input === "object" && input !== null
    ? (input as Record<string, unknown>)
    : {};
  const errors: Record<string, string> = {};

  const fullName = normalize(data.fullName);
  const email = trim(data.email).toLowerCase();
  const mobile = trim(data.mobile).replace(/[\s().-]/g, "");
  const collegeName = normalize(data.collegeName);
  const department = normalize(data.department);
  const degree = degreeOptions.find((option) => option === trim(data.degree));
  const academicYear = academicYearOptions.find((option) => option === trim(data.academicYear));
  const webinarId = trim(data.webinarId);
  const selectedWebinar = webinars.find((webinar) => webinar.id === webinarId);
  const idempotencyKey = trim(data.idempotencyKey);
  const consent = data.consent === true;

  if (fullName.length < 2 || fullName.length > 100 || fullName.startsWith("=")) {
    errors.fullName = "Enter your full name (2–100 characters).";
  }
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = "Enter a valid email address.";
  }
  if (!/^[6-9]\d{9}$/.test(mobile)) {
    errors.mobile = "Enter a valid 10-digit Indian mobile number.";
  }
  if (collegeName.length < 2 || collegeName.length > 200 || collegeName.startsWith("=")) {
    errors.collegeName = "Enter your college or university name (2–200 characters).";
  }
  if (department.length < 2 || department.length > 100 || department.startsWith("=")) {
    errors.department = "Enter your department (2–100 characters).";
  }
  if (!degree) errors.degree = "Choose your degree.";
  if (!academicYear) errors.academicYear = "Choose your current academic year.";
  if (!selectedWebinar) errors.webinarId = "Choose one of the listed webinars.";
  if (!consent) errors.consent = "Consent is required to register.";
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
      .test(idempotencyKey)
  ) {
    errors.idempotencyKey = "Refresh the page and try again.";
  }

  if (Object.keys(errors).length > 0 || !degree || !academicYear || !selectedWebinar) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    value: {
      fullName,
      email,
      mobile,
      collegeName,
      department,
      degree,
      academicYear,
      webinarId: selectedWebinar.id,
      consent,
      idempotencyKey,
    },
  };
}
