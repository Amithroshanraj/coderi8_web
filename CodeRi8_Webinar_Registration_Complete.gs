const REGISTRATIONS_SHEET_NAME = "Registrations";
const REGISTRATION_HEADERS = [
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
const WEBINAR_NAMES = {
  WEB001: "Artificial Intelligence",
  WEB002: "Python Programming",
  WEB003: "Java Programming",
  WEB004: "Web Development",
};
const STUDENT_CATEGORIES = ["School Student", "College Student", "Other"];
const STUDY_YEARS = [
  "1st Standard",
  "2nd Standard",
  "3rd Standard",
  "4th Standard",
  "5th Standard",
  "6th Standard",
  "7th Standard",
  "8th Standard",
  "9th Standard",
  "10th Standard",
  "11th Standard",
  "12th Standard",
  "1st Year",
  "2nd Year",
  "3rd Year",
  "4th Year",
  "5th Year",
  "Postgraduate Year 1",
  "Postgraduate Year 2",
  "Other / Graduated",
];
const MAX_REQUEST_AGE_MS = 5 * 60 * 1000;
const MAX_FUTURE_SKEW_MS = 60 * 1000;

function jsonResponse(body) {
  return ContentService
    .createTextOutput(JSON.stringify(body))
    .setMimeType(ContentService.MimeType.JSON);
}

function failure(code) {
  return jsonResponse({ success: false, error: code });
}

function hasOwn(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

function signedValues(payload) {
  return [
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
}

function bytesToHex(bytes) {
  return bytes.map(function (byte) {
    return ("0" + ((byte + 256) % 256).toString(16)).slice(-2);
  }).join("");
}

function calculateHmac(value, secret) {
  return bytesToHex(
    Utilities.computeHmacSha256Signature(value, secret, Utilities.Charset.UTF_8)
  );
}

function constantTimeEquals(left, right) {
  if (typeof left !== "string" || typeof right !== "string" || left.length !== right.length) {
    return false;
  }
  var difference = 0;
  for (var index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

function isCanonicalIsoTimestamp(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) {
    return false;
  }
  var date = new Date(value);
  return !isNaN(date.getTime()) && date.toISOString() === value;
}

function isValidPayload(payload, hmacSecret, idempotencySecret) {
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
    return false;
  }

  var requiredFields = [
    "requestTimestamp",
    "registrationId",
    "idempotencyKey",
    "registrationDate",
    "fullName",
    "email",
    "mobile",
    "college",
    "collegeSourceId",
    "department",
    "yearOfStudy",
    "webinarId",
    "consent",
    "studentCategory",
    "schoolCollegeName",
    "classDegreeAndYear",
    "selectedWebinar",
    "signature",
  ];
  if (!requiredFields.every(function (field) { return hasOwn(payload, field); })) {
    return false;
  }

  if (
    !isCanonicalIsoTimestamp(payload.requestTimestamp) ||
    !isCanonicalIsoTimestamp(payload.registrationDate) ||
    payload.requestTimestamp !== payload.registrationDate
  ) {
    return false;
  }
  var timestamp = new Date(payload.requestTimestamp).getTime();
  var age = Date.now() - timestamp;
  if (age > MAX_REQUEST_AGE_MS || age < -MAX_FUTURE_SKEW_MS) {
    return false;
  }

  if (
    typeof payload.idempotencyKey !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(payload.idempotencyKey)
  ) {
    return false;
  }

  var expectedRegistrationId = "WR-" + calculateHmac(payload.idempotencyKey, idempotencySecret)
    .slice(0, 24)
    .toUpperCase();
  if (
    typeof payload.registrationId !== "string" ||
    !/^WR-[0-9A-F]{24}$/.test(payload.registrationId) ||
    !constantTimeEquals(payload.registrationId, expectedRegistrationId)
  ) {
    return false;
  }

  if (
    typeof payload.signature !== "string" ||
    !/^[0-9a-f]{64}$/.test(payload.signature) ||
    !constantTimeEquals(payload.signature, calculateHmac(JSON.stringify(signedValues(payload)), hmacSecret))
  ) {
    return false;
  }

  if (
    typeof payload.fullName !== "string" ||
    payload.fullName.length < 2 ||
    payload.fullName.length > 100 ||
    payload.fullName !== payload.fullName.trim().replace(/\s+/g, " ") ||
    payload.fullName.charAt(0) === "="
  ) {
    return false;
  }
  if (
    typeof payload.email !== "string" ||
    payload.email.length > 254 ||
    payload.email !== payload.email.trim().toLowerCase() ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)
  ) {
    return false;
  }
  if (typeof payload.mobile !== "string" || !/^\+?\d{10,15}$/.test(payload.mobile)) {
    return false;
  }
  if (!STUDENT_CATEGORIES.includes(payload.studentCategory)) {
    return false;
  }
  if (
    typeof payload.college !== "string" ||
    payload.college.length < 2 ||
    payload.college.length > 200 ||
    payload.college !== payload.college.trim().replace(/\s+/g, " ") ||
    payload.college.charAt(0) === "=" ||
    payload.schoolCollegeName !== payload.college
  ) {
    return false;
  }
  if (
    payload.collegeSourceId !== null &&
    (typeof payload.collegeSourceId !== "string" ||
      payload.collegeSourceId.length > 100 ||
      payload.collegeSourceId.trim() !== payload.collegeSourceId)
  ) {
    return false;
  }
  if (
    typeof payload.department !== "string" ||
    payload.department.length < 1 ||
    payload.department.length > 100 ||
    payload.department !== payload.department.trim().replace(/\s+/g, " ") ||
    payload.department.charAt(0) === "="
  ) {
    return false;
  }
  if (!STUDY_YEARS.includes(payload.yearOfStudy)) {
    return false;
  }
  if (!Object.prototype.hasOwnProperty.call(WEBINAR_NAMES, payload.webinarId)) {
    return false;
  }
  if (
    payload.consent !== true ||
    payload.classDegreeAndYear !== payload.department + " - " + payload.yearOfStudy ||
    payload.selectedWebinar !== WEBINAR_NAMES[payload.webinarId]
  ) {
    return false;
  }
  return true;
}

function registrationRow(payload) {
  return [
    payload.registrationId,
    payload.registrationDate,
    payload.fullName,
    payload.email,
    payload.mobile,
    payload.studentCategory,
    payload.schoolCollegeName,
    payload.classDegreeAndYear,
    payload.selectedWebinar,
    "Yes",
    "Registered",
  ];
}

function findSavedRegistration(sheet, registrationId) {
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return { row: null, rowNumber: null, duplicate: false };
  var ids = sheet.getRange(2, 1, lastRow - 1, 1).getDisplayValues();
  var savedRow = null;
  var savedRowNumber = null;
  for (var index = 0; index < ids.length; index += 1) {
    if (ids[index][0] === registrationId) {
      if (savedRow) return { row: savedRow, duplicate: true };
      savedRow = sheet.getRange(index + 2, 1, 1, REGISTRATION_HEADERS.length).getDisplayValues()[0];
      savedRowNumber = index + 2;
    }
  }
  return { row: savedRow, rowNumber: savedRowNumber, duplicate: false };
}

function markRegistrationComplete(sheet, rowNumber) {
  var statusCell = sheet.getRange(rowNumber, REGISTRATION_HEADERS.length, 1, 1);
  statusCell.setNumberFormat("@");
  statusCell.setValue("Registered");
  SpreadsheetApp.flush();
  return statusCell.getDisplayValues()[0][0] === "Registered";
}

function doPost(event) {
  var payload;
  try {
    if (!event || !event.postData || typeof event.postData.contents !== "string") {
      return failure("INVALID_REQUEST");
    }
    payload = JSON.parse(event.postData.contents);
  } catch (_error) {
    return failure("INVALID_JSON");
  }

  var properties = PropertiesService.getScriptProperties();
  var hmacSecret = properties.getProperty("WEBINAR_HMAC_SECRET");
  var idempotencySecret = properties.getProperty("WEBINAR_IDEMPOTENCY_SECRET");
  var spreadsheetId = properties.getProperty("WEBINAR_SPREADSHEET_ID");
  if (
    !hmacSecret ||
    hmacSecret.length < 32 ||
    !idempotencySecret ||
    idempotencySecret.length < 32 ||
    hmacSecret === idempotencySecret ||
    !spreadsheetId
  ) {
    return failure("SERVER_CONFIGURATION_ERROR");
  }
  if (!isValidPayload(payload, hmacSecret, idempotencySecret)) {
    return failure("VALIDATION_FAILED");
  }

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    var spreadsheet = SpreadsheetApp.openById(spreadsheetId);
    var sheet = spreadsheet.getSheetByName(REGISTRATIONS_SHEET_NAME);
    if (!sheet) return failure("REGISTRATIONS_SHEET_NOT_FOUND");

    var headers = sheet.getRange(1, 1, 1, REGISTRATION_HEADERS.length).getDisplayValues()[0];
    if (REGISTRATION_HEADERS.some(function (header, index) { return headers[index] !== header; })) {
      return failure("SHEET_HEADERS_MISMATCH");
    }

    var expectedRow = registrationRow(payload);
    var savedRegistration = findSavedRegistration(sheet, payload.registrationId);
    if (savedRegistration.duplicate) return failure("DUPLICATE_REGISTRATION_ID_ROWS");
    if (savedRegistration.row) {
      var matches = expectedRow.slice(0, REGISTRATION_HEADERS.length - 1).every(function (value, index) {
        return String(savedRegistration.row[index]) === String(value);
      });
      if (!matches) return failure("REGISTRATION_ID_CONFLICT");
      if (savedRegistration.row[REGISTRATION_HEADERS.length - 1] === "Registered") {
        return jsonResponse({ success: true, registrationId: payload.registrationId, webinarId: payload.webinarId });
      }
      if (savedRegistration.row[REGISTRATION_HEADERS.length - 1]) {
        return failure("REGISTRATION_ID_CONFLICT");
      }
      if (!markRegistrationComplete(sheet, savedRegistration.rowNumber)) {
        return failure("SPREADSHEET_WRITE_NOT_CONFIRMED");
      }
      return jsonResponse({ success: true, registrationId: payload.registrationId, webinarId: payload.webinarId });
    }

    var nextRow = Math.max(sheet.getLastRow() + 1, 2);
    var range = sheet.getRange(nextRow, 1, 1, REGISTRATION_HEADERS.length - 1);
    range.setNumberFormat("@");
    range.setValues([expectedRow.slice(0, REGISTRATION_HEADERS.length - 1)]);
    SpreadsheetApp.flush();

    var savedRow = sheet.getRange(nextRow, 1, 1, REGISTRATION_HEADERS.length - 1).getDisplayValues()[0];
    if (!expectedRow.slice(0, REGISTRATION_HEADERS.length - 1).every(function (value, index) {
      return String(savedRow[index]) === String(value);
    })) {
      return failure("SPREADSHEET_WRITE_NOT_CONFIRMED");
    }
    if (!markRegistrationComplete(sheet, nextRow)) {
      return failure("SPREADSHEET_WRITE_NOT_CONFIRMED");
    }
    return jsonResponse({ success: true, registrationId: payload.registrationId, webinarId: payload.webinarId });
  } catch (_error) {
    return failure("SPREADSHEET_WRITE_FAILED");
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}

function doGet() {
  return jsonResponse({ service: "CodeRi8 Webinar Registration", status: "ready" });
}
