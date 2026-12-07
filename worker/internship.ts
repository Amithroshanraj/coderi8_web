import type { Env } from "./env";
import { internshipSchema } from "../src/features/internship/schema";

const schema =
  "CREATE TABLE IF NOT EXISTS internship_applications (" +
  "id INTEGER PRIMARY KEY AUTOINCREMENT, full_name TEXT NOT NULL, email TEXT NOT NULL, " +
  "phone TEXT NOT NULL, college TEXT NOT NULL, degree_department TEXT NOT NULL, domain TEXT NOT NULL, " +
  "duration TEXT NOT NULL, accepted_rules INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')), " +
  "UNIQUE (email, domain))";

const retryMessage = "We couldn’t confirm that your application was saved. Please try again shortly.";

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
  if (body?.website !== "") return json(422, { message: "Invalid application request." });
  const details = internshipSchema.safeParse(body);
  if (!details.success) return json(422, { message: "Check the required application fields and try again." });

  const d = details.data;
  try {
    await env.DB.exec(schema);
    await env.DB.prepare(
      "INSERT INTO internship_applications (full_name, email, phone, college, degree_department, domain, duration, accepted_rules) " +
      "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    ).bind(d.fullName, d.email, d.phone, d.college, d.degreeDepartment, d.domain, d.duration, 1).run();
    return json(200, { applied: true });
  } catch (error) {
    if (error instanceof Error && /UNIQUE/i.test(error.message)) {
      return json(409, { message: "This email has already applied for this internship domain." });
    }
    console.error("Internship application failed.", error instanceof Error ? error.message : "Unknown error");
    return json(503, { message: retryMessage });
  }
};
