const SPREADSHEET_ID = "1sUJCIltGj4eQIKAV1T3HqQKbp-PFUGyzY1srJV23DOY";
const SHEET_ID = 0;
const TIME_ZONE = "Asia/Kolkata";
const HEADERS = [
  "Submitted at (IST)", "Full Name", "Email ID", "Phone Number",
  "Degree", "Other Degree", "Department", "Other Department",
  "Current Year of Study", "Other Year of Study", "Year of Completion", "Goal",
];
const CHOICES = [
  ["degree", "otherDegree", ["B.E.", "B.Tech.", "B.Sc.", "BCA", "Others"]],
  ["department", "otherDepartment", [
    "Computer Science and Engineering (CSE)", "Information Technology (IT)", "Cyber Security",
    "Artificial Intelligence and Data Science (AI & DS)", "Artificial Intelligence and Machine Learning (AI & ML)",
    "Electronics and Communication Engineering (ECE)", "Electrical and Electronics Engineering (EEE)",
    "Mechanical Engineering (MECH)", "Civil Engineering", "Biomedical Engineering (BME)", "Others",
  ]],
  ["studyYear", "otherStudyYear", ["1st Year", "2nd Year", "3rd Year", "4th Year", "Others"]],
];

function doPost(e) {
  const raw = e?.postData?.contents;
  if (typeof raw !== "string" || raw.length > 8192) return reply_("invalid");

  let request;
  try {
    request = JSON.parse(raw);
  } catch {
    return reply_("invalid");
  }

  const secret = PropertiesService.getScriptProperties().getProperty("GOOGLE_APPS_SCRIPT_SECRET");
  if (!secret || secret.length < 32 || request?.secret !== secret) return reply_("unauthorized");
  const data = request.details;
  if (!validRegistration_(data)) return reply_("invalid");

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return reply_("busy");
  try {
    const sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetById(SHEET_ID);
    if (!sheet) return reply_("sheet_missing");

    const lastRow = sheet.getLastRow();
    const header = sheet.getRange(1, 1, 1, HEADERS.length);
    if (lastRow === 0) {
      header.setValues([HEADERS]);
    } else if (!header.getDisplayValues()[0].every((value, index) => value === HEADERS[index])) {
      return reply_("header_mismatch");
    }

    const email = data.email.trim().toLowerCase();
    if (lastRow > 1 && sheet.getRange(2, 3, lastRow - 1, 1)
      .createTextFinder(email).matchEntireCell(true).matchCase(false).findNext()) {
      return reply_("duplicate");
    }

    const row = [
      Utilities.formatDate(new Date(), TIME_ZONE, "yyyy-MM-dd HH:mm:ss 'IST'"),
      data.fullName, email, data.phone,
      data.degree, data.degree === "Others" ? data.otherDegree : "",
      data.department, data.department === "Others" ? data.otherDepartment : "",
      data.studyYear, data.studyYear === "Others" ? data.otherStudyYear : "",
      data.completionYear, data.goal ?? "",
    ];
    sheet.appendRow(row.map(asText_));
    SpreadsheetApp.flush();
    return reply_("saved");
  } catch {
    console.error("Could not write the webinar registration.");
    return reply_("write_failed");
  } finally {
    lock.releaseLock();
  }
}

function validRegistration_(data) {
  const text = (value, min, max) => typeof value === "string" &&
    value.trim().length >= min && value.trim().length <= max;
  if (!data || typeof data !== "object" || Array.isArray(data) ||
      !text(data.fullName, 2, 120) || !text(data.email, 3, 254) ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim()) ||
      typeof data.phone !== "string" || !/^\+91[6-9]\d{9}$/.test(data.phone) ||
      typeof data.completionYear !== "string" || !/^\d{4}$/.test(data.completionYear) ||
      (data.goal !== undefined && !text(data.goal, 0, 500))) return false;

  const year = Number(Utilities.formatDate(new Date(), TIME_ZONE, "yyyy"));
  const completion = Number(data.completionYear);
  return completion >= year - 2 && completion <= year + 5 &&
    CHOICES.every(([field, other, options]) =>
      options.includes(data[field]) && (data[field] !== "Others" || text(data[other], 1, 120)));
}

function asText_(value) {
  const trimmed = value.trim();
  // The apostrophe preserves literal values, including leading plus signs and formula-like entries.
  return trimmed ? "'" + trimmed : "";
}

function reply_(code) {
  return ContentService.createTextOutput(JSON.stringify({ registered: code === "saved", code }))
    .setMimeType(ContentService.MimeType.JSON);
}
