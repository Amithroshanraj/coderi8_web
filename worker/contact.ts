import { z } from "zod";

interface Env {
  DB: {
    prepare(query: string): { bind(...values: unknown[]): { run(): Promise<unknown> } };
    exec(query: string): Promise<unknown>;
  };
}

const schema =
  "CREATE TABLE IF NOT EXISTS contact_messages (" +
  "id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, mobile TEXT NOT NULL, " +
  "email TEXT NOT NULL, message TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')))";

const contactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  mobile: z.string().trim().min(7).max(24),
  email: z.string().trim().max(254).email().toLowerCase(),
  message: z.string().trim().min(1).max(2000),
});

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
  if (new TextEncoder().encode(raw).length > 8192) return json(413, { message: "Request is too large." });

  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return json(400, { message: "Invalid request." });
  }
  if (body?.website !== "") return json(422, { message: "Invalid request." });
  const parsed = contactSchema.safeParse(body);
  if (!parsed.success) return json(422, { message: "Check the form fields and try again." });

  const d = parsed.data;
  try {
    await env.DB.exec(schema);
    await env.DB.prepare("INSERT INTO contact_messages (name, mobile, email, message) VALUES (?, ?, ?, ?)")
      .bind(d.name, d.mobile, d.email, d.message).run();
    return json(200, { saved: true });
  } catch (error) {
    console.error("Contact message save failed.", error instanceof Error ? error.message : "Unknown error");
    return json(503, { message: "Could not save the message." });
  }
};
