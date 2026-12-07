import { onRequest } from "./webinar";
import { onRequest as onContact } from "./contact";
import { onRequest as onEnrollment } from "./enrollment";
import { onRequest as onInternship } from "./internship";
import type { Env } from "./env";

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === "/api/webinar") return onRequest({ request, env });
    if (pathname === "/api/enrollment") return onEnrollment({ request, env });
    if (pathname === "/api/internship") return onInternship({ request, env });
    if (pathname === "/api/contact") return onContact({ request, env });
    return env.ASSETS.fetch(request);
  },
};
