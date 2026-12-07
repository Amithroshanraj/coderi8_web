import type { Env } from "./env";
import { enrollmentSchema } from "../src/features/enrollment/schema";

const schema =
  "CREATE TABLE IF NOT EXISTS course_enrollments (" +
  "id INTEGER PRIMARY KEY AUTOINCREMENT, full_name TEXT NOT NULL, email TEXT NOT NULL, " +
  "whatsapp TEXT NOT NULL, college TEXT NOT NULL, degree TEXT NOT NULL, study_year TEXT NOT NULL, " +
  "course TEXT NOT NULL, accepted_rules INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')), " +
  "UNIQUE (email, course))";

const retryMessage = "We couldn’t confirm that your enrollment was saved. Please try again shortly.";

function json(status: number, data: object, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...extra },
  });
}

export const onRequest = async ({ request, env }: { request: Request; env: Env }) => {
  if (request.method !== "POST") return json(405, { message: "Method unavailable." }, { Allow: "POST" });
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
  if (body?.website !== "") return json(422, { message: "Invalid enrollment request." });
  const details = enrollmentSchema.safeParse(body);
  if (!details.success) return json(422, { message: "Check the required enrollment fields and try again." });

  const d = details.data;
  try {
    await env.DB.exec(schema);
    await env.DB.prepare(
      "INSERT INTO course_enrollments (full_name, email, whatsapp, college, degree, study_year, course, accepted_rules) " +
      "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    ).bind(d.fullName, d.email, d.phone, d.college, d.degree, d.studyYear, d.course, 1).run();
    return json(200, { enrolled: true });
  } catch (error) {
    if (error instanceof Error && /UNIQUE/i.test(error.message)) {
      return json(409, { message: "This email has already enrolled in this course." });
    }
    console.error("Course enrollment failed.", error instanceof Error ? error.message : "Unknown error");
    return json(503, { message: retryMessage });
  }
};
