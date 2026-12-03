import { describe, expect, it } from "vitest";
import {
  academicYearOptions,
  degreeOptions,
  validateRegistration,
  webinars,
} from "./webinarCatalog";

const validInput = {
  fullName: "  Test   Student ",
  email: " STUDENT@example.com ",
  mobile: "98765 43210",
  collegeName: "  Example   College ",
  department: " Computer Science ",
  degree: "B.Tech",
  academicYear: "2nd Year",
  webinarId: "WEB005",
  consent: true,
  idempotencyKey: "a9be5b11-b51b-4ad3-b38b-13af5a1529ac",
};

describe("webinar registration validation", () => {
  it("offers and accepts only the Skillverse webinar", () => {
    expect(webinars).toEqual([{ id: "WEB005", name: "Skillverse" }]);
    expect(validateRegistration({ ...validInput, webinarId: "WEB005" }).valid).toBe(true);
    expect(validateRegistration({ ...validInput, webinarId: "WEB001" }).valid).toBe(false);
  });

  it("normalizes all mandatory student details", () => {
    const result = validateRegistration(validInput);
    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.value.fullName).toBe("Test Student");
      expect(result.value.email).toBe("student@example.com");
      expect(result.value.mobile).toBe("9876543210");
      expect(result.value.collegeName).toBe("Example College");
      expect(result.value.department).toBe("Computer Science");
      expect(result.value.degree).toBe("B.Tech");
      expect(result.value.academicYear).toBe("2nd Year");
    }
  });

  it("requires a 10-digit Indian mobile number", () => {
    for (const mobile of ["98765 43210", "9876543210"]) {
      expect(validateRegistration({ ...validInput, mobile }).valid).toBe(true);
    }
    for (const mobile of ["+919876543210", "5876543210", "987654321", "98765432101"]) {
      expect(validateRegistration({ ...validInput, mobile }).valid).toBe(false);
    }
  });

  it("accepts only listed degrees and academic years", () => {
    expect(degreeOptions).toContain("B.E.");
    expect(degreeOptions).toContain("MCA");
    expect(academicYearOptions).toEqual(["1st Year", "2nd Year", "3rd Year", "4th Year", "PG", "Other"]);
    expect(validateRegistration({ ...validInput, degree: "Invented Degree" }).valid).toBe(false);
    expect(validateRegistration({ ...validInput, academicYear: "5th Year" }).valid).toBe(false);
  });

  it("rejects missing and malformed required fields", () => {
    const result = validateRegistration({
      ...validInput,
      fullName: " ",
      email: "invalid",
      mobile: "123",
      collegeName: "",
      department: "",
      degree: "",
      academicYear: "Year 99",
      webinarId: "WEB999",
      consent: false,
    });
    expect(result.valid).toBe(false);
    if (result.valid === false) {
      expect(Object.keys(result.errors)).toEqual(expect.arrayContaining([
        "fullName",
        "email",
        "mobile",
        "collegeName",
        "department",
        "degree",
        "academicYear",
        "webinarId",
        "consent",
      ]));
    }
  });
});
