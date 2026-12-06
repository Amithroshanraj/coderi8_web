import { webinar } from "../../src/webinar/config";
import { registrationSchema } from "../../src/webinar/registration";

interface Env {
  GOOGLE_APPS_SCRIPT_URL?: string;
  GOOGLE_APPS_SCRIPT_SECRET?: string;
}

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

  const { GOOGLE_APPS_SCRIPT_URL, GOOGLE_APPS_SCRIPT_SECRET } = env;
  if (!GOOGLE_APPS_SCRIPT_URL || !GOOGLE_APPS_SCRIPT_SECRET || GOOGLE_APPS_SCRIPT_SECRET.length < 32 ||
      !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(GOOGLE_APPS_SCRIPT_URL)) {
    return json(503, { message: "Online registration is currently unavailable." });
  }

  try {
    const signal = AbortSignal.timeout(12000);
    let response = await fetch(GOOGLE_APPS_SCRIPT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret: GOOGLE_APPS_SCRIPT_SECRET, details: details.data }),
      redirect: "manual",
      signal,
    });

    // ContentService serves the result at a one-time Google URL. Retrieve it without resending the POST.
    if (response.status === 302 || response.status === 303) {
      const location = new URL(response.headers.get("location") ?? "", GOOGLE_APPS_SCRIPT_URL);
      if (location.origin !== "https://script.googleusercontent.com") {
        throw new Error("Unexpected Apps Script redirect");
      }
      response = await fetch(location, { redirect: "error", signal });
    }

    if (!response.ok || !response.headers.get("content-type")?.includes("application/json")) {
      throw new Error(`Unexpected Apps Script response (${response.status})`);
    }

    const result = await response.json<any>();
    if (result?.registered === true && result.code === "saved") return json(200, { registered: true });
    if (result?.code === "duplicate") {
      return json(409, { message: "This email is already registered for the webinar." });
    }
    if (result?.code === "invalid") {
      return json(422, { message: "Check the required registration fields and try again." });
    }
    throw new Error("Apps Script did not confirm the registration");
  } catch (error) {
    console.error("Webinar registration integration failed.", error instanceof Error ? error.name : "Unknown error");
    return json(503, { message: retryMessage });
  }
};
