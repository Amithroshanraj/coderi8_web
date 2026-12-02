import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { webinars } from "../../src/lib/webinarCatalog";

const hmacSecret = "test-only-apps-script-hmac-secret-32";
const idempotencySecret = "test-only-idempotency-secret-with-32-chars";
const spreadsheetId = "test-spreadsheet";
const timestamp = "2026-10-16T18:00:00.000Z";

const signatureFor = (payload: Record<string, unknown>) => {
  const values = [
    payload.requestTimestamp,
    payload.registrationId,
    payload.idempotencyKey,
    payload.registrationDate,
    payload.fullName,
    payload.email,
    payload.mobile,
    payload.college,
    payload.collegeSourceId == null ? "" : payload.collegeSourceId,
    payload.department,
    payload.yearOfStudy,
    payload.webinarId,
    payload.consent,
    payload.studentCategory,
    payload.schoolCollegeName,
    payload.classDegreeAndYear,
    payload.selectedWebinar,
  ];
  return createHmac("sha256", hmacSecret).update(JSON.stringify(values)).digest("hex");
};

const registrationIdFor = (key: string) =>
  `WR-${createHmac("sha256", idempotencySecret).update(key).digest("hex").slice(0, 24).toUpperCase()}`;

function makePayload(webinarId = "WEB001") {
  const webinar = webinars.find((item) => item.id === webinarId);
  if (!webinar) throw new Error(`Unknown test webinar ${webinarId}`);
  const idempotencyKey = "a9be5b11-b51b-4ad3-b38b-13af5a1529ac";
  const payload: Record<string, unknown> = {
    requestTimestamp: timestamp,
    registrationId: registrationIdFor(idempotencyKey),
    idempotencyKey,
    registrationDate: timestamp,
    fullName: "Test Student",
    email: "student@example.com",
    mobile: "+919876543210",
    college: "Example College",
    collegeSourceId: null,
    department: "Computer Science",
    yearOfStudy: "2nd Year",
    webinarId,
    consent: true,
    studentCategory: "College Student",
    schoolCollegeName: "Example College",
    classDegreeAndYear: "Computer Science - 2nd Year",
    selectedWebinar: webinar.name,
  };
  payload.signature = signatureFor(payload);
  return payload;
}

function createAppsScriptHarness(options: { writeFailure?: "before" | "after" } = {}) {
  const headers = [
    "Registration ID",
    "Registration Date and Time",
    "Student Name",
    "Email",
    "Phone Number",
    "Student Category",
    "School/College Name",
    "Class/Degree and Year",
    "Selected Webinar",
    "Consent",
    "Registration Status",
  ];
  const rows: string[][] = [headers];
  let writeFailure = options.writeFailure;
  let lockHeld = false;
  const sheet = {
    getLastRow: () => rows.length,
    getRange: (row: number, column: number, rowCount: number, columnCount: number) => ({
      getDisplayValues: () => rows.slice(row - 1, row - 1 + rowCount)
        .map((stored) => Array.from(
          { length: columnCount },
          (_, index) => stored[column - 1 + index] ?? "",
        )),
      setNumberFormat: () => undefined,
      setValues: (values: unknown[][]) => {
        if (writeFailure === "before") {
          writeFailure = undefined;
          throw new Error("simulated sheet write failure");
        }
        const stored = rows[row - 1] ?? [];
        values[0].forEach((value, index) => {
          stored[column - 1 + index] = String(value);
        });
        rows[row - 1] = stored;
        if (writeFailure === "after") {
          writeFailure = undefined;
          throw new Error("simulated response loss after write");
        }
      },
      setValue: (value: unknown) => {
        const stored = rows[row - 1] ?? [];
        stored[column - 1] = String(value);
        rows[row - 1] = stored;
      },
    }),
  };
  const context = {
    Date: class extends Date {
      static now() {
        return new Date(timestamp).getTime();
      }
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (key: string) => ({
          WEBINAR_HMAC_SECRET: hmacSecret,
          WEBINAR_IDEMPOTENCY_SECRET: idempotencySecret,
          WEBINAR_SPREADSHEET_ID: spreadsheetId,
        })[key] ?? null,
      }),
    },
    SpreadsheetApp: {
      openById: (id: string) => {
        if (id !== spreadsheetId) throw new Error("unexpected spreadsheet");
        return { getSheetByName: (name: string) => name === "Registrations" ? sheet : null };
      },
      flush: () => undefined,
    },
    LockService: {
      getScriptLock: () => ({
        waitLock: () => {
          if (lockHeld) throw new Error("lock already held");
          lockHeld = true;
        },
        hasLock: () => lockHeld,
        releaseLock: () => {
          lockHeld = false;
        },
      }),
    },
    Utilities: {
      Charset: { UTF_8: "UTF-8" },
      computeHmacSha256Signature: (value: string, secret: string) =>
        Array.from(createHmac("sha256", secret).update(value, "utf8").digest()),
    },
    ContentService: {
      MimeType: { JSON: "application/json" },
      createTextOutput: (content: string) => ({
        getContent: () => content,
        setMimeType: () => ({ getContent: () => content }),
      }),
    },
  };
  const source = readFileSync(new URL("../../CodeRi8_Webinar_Registration_Complete.gs", import.meta.url), "utf8");
  const scriptContext = createContext(context) as typeof context & {
    doPost: (event: unknown) => { getContent: () => string };
  };
  runInContext(source, scriptContext);
  const post = (payload: unknown) => JSON.parse(
    scriptContext.doPost({ postData: { contents: JSON.stringify(payload) } }).getContent(),
  ) as Record<string, unknown>;
  return { post, rows };
}

describe("Apps Script registration contract", () => {
  it.each(webinars)("writes the exact 11-column row for %s", (webinar) => {
    const { post, rows } = createAppsScriptHarness();
    const payload = makePayload(webinar.id);
    expect(post(payload)).toEqual({
      success: true,
      registrationId: payload.registrationId,
      webinarId: webinar.id,
    });
    expect(rows).toHaveLength(2);
    expect(rows[1]).toEqual([
      payload.registrationId,
      timestamp,
      "Test Student",
      "student@example.com",
      "+919876543210",
      "College Student",
      "Example College",
      "Computer Science - 2nd Year",
      webinar.name,
      "Yes",
      "Registered",
    ]);
  });

  it("rejects invalid signatures, webinar IDs, and missing required values without writing", () => {
    const invalidSignatureHarness = createAppsScriptHarness();
    const invalidSignature = makePayload();
    invalidSignature.signature = "0".repeat(64);
    expect(invalidSignatureHarness.post(invalidSignature)).toEqual({
      success: false,
      error: "VALIDATION_FAILED",
    });
    expect(invalidSignatureHarness.rows).toHaveLength(1);

    const invalidWebinarHarness = createAppsScriptHarness();
    const invalidWebinar = makePayload();
    invalidWebinar.webinarId = "WEB999";
    invalidWebinar.signature = signatureFor(invalidWebinar);
    expect(invalidWebinarHarness.post(invalidWebinar).success).toBe(false);
    expect(invalidWebinarHarness.rows).toHaveLength(1);

    const missingFieldHarness = createAppsScriptHarness();
    const missingField = makePayload();
    delete missingField.email;
    missingField.signature = signatureFor(missingField);
    expect(missingFieldHarness.post(missingField).success).toBe(false);
    expect(missingFieldHarness.rows).toHaveLength(1);
  });

  it("rejects stale and client-altered registration timestamps", () => {
    const staleHarness = createAppsScriptHarness();
    const stale = makePayload();
    stale.requestTimestamp = "2026-10-16T17:00:00.000Z";
    stale.registrationDate = stale.requestTimestamp;
    stale.signature = signatureFor(stale);
    expect(staleHarness.post(stale).success).toBe(false);
    expect(staleHarness.rows).toHaveLength(1);

    const alteredDateHarness = createAppsScriptHarness();
    const alteredDate = makePayload();
    alteredDate.registrationDate = "2026-10-16T17:59:00.000Z";
    alteredDate.signature = signatureFor(alteredDate);
    expect(alteredDateHarness.post(alteredDate).success).toBe(false);
    expect(alteredDateHarness.rows).toHaveLength(1);
  });

  it("returns the same saved result for duplicate retries without adding a row", () => {
    const { post, rows } = createAppsScriptHarness();
    const payload = makePayload();
    const first = post(payload);
    const retry = post(payload);
    expect(retry).toEqual(first);
    expect(rows).toHaveLength(2);
  });

  it("recovers after an ambiguous sheet write and reports a failed write clearly", () => {
    const afterWrite = createAppsScriptHarness({ writeFailure: "after" });
    const payload = makePayload();
    expect(afterWrite.post(payload)).toEqual({
      success: false,
      error: "SPREADSHEET_WRITE_FAILED",
    });
    expect(afterWrite.post(payload)).toEqual({
      success: true,
      registrationId: payload.registrationId,
      webinarId: payload.webinarId,
    });
    expect(afterWrite.rows).toHaveLength(2);

    const beforeWrite = createAppsScriptHarness({ writeFailure: "before" });
    expect(beforeWrite.post(makePayload())).toEqual({
      success: false,
      error: "SPREADSHEET_WRITE_FAILED",
    });
    expect(beforeWrite.rows).toHaveLength(1);
  });
});
