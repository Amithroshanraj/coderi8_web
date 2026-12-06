import { webinar } from "../src/webinar/config";
import { registrationSchema } from "../src/webinar/registration";

interface Env {
  DB: {
    prepare(query: string): { bind(...values: unknown[]): { run(): Promise<unknown> } };
    exec(query: string): Promise<unknown>;
  };
}

const schema =
  "CREATE TABLE IF NOT EXISTS webinar_registrations (" +
  "id INTEGER PRIMARY KEY AUTOINCREMENT, event_id TEXT NOT NULL, full_name TEXT NOT NULL, " +
  "email TEXT NOT NULL, phone TEXT NOT NULL, degree TEXT NOT NULL, other_degree TEXT, " +
  "department TEXT NOT NULL, other_department TEXT, study_year TEXT NOT NULL, other_study_year TEXT, " +
  "completion_year TEXT NOT NULL, goal TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')), " +
  "UNIQUE (event_id, email))";

const retryMessage = "We couldn’t confirm that your registration was saved. Please try again shortly.";

function json(status: number, data: object, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...extra },
  });
}

export const onRequest = async ({ request, env }: { request: Request; env: Env }) => {
  if (request.method !== "POST") return json(405, { message: "Method unavailable." }, { Allow: "POST" });
  if (webinar.registrationStatus !== "open") return json(403, { message: "Registration is closed." });
  if (request.headers.get("sec-fetch-site") === "cross-site") return json(403, { message: "Invalid request." });
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return json(415, { message: "Expected a JSON request." });
  }

  const raw = await request.text();
  if (new TextEncoder().encode(raw).length > 4096) return json(413, { message: "Request is too large." });

  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return json(400, { message: "Invalid request." });
  }
  if (body?.website !== "") return json(422, { message: "Invalid registration request." });
  const details = registrationSchema.safeParse(body);
  if (!details.success) return json(422, { message: "Check the required registration fields and try again." });

  const d = details.data;
  try {
    await env.DB.exec(schema);
    await env.DB.prepare(
      "INSERT INTO webinar_registrations (event_id, full_name, email, phone, degree, other_degree, department, " +
      "other_department, study_year, other_study_year, completion_year, goal) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ).bind(
      webinar.id, d.fullName, d.email, d.phone, d.degree, d.otherDegree ?? null, d.department,
      d.otherDepartment ?? null, d.studyYear, d.otherStudyYear ?? null, d.completionYear, d.goal ?? null,
    ).run();
    return json(200, { registered: true });
  } catch (error) {
    if (error instanceof Error && /UNIQUE/i.test(error.message)) {
      return json(409, { message: "This email is already registered for the webinar." });
    }
    console.error("Webinar registration failed.", error instanceof Error ? error.message : "Unknown error");
    return json(503, { message: retryMessage });
  }
};
