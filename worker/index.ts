import { onRequest } from "./webinar";
import { onRequest as onContact } from "./contact";

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  DB: any;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === "/api/webinar") return onRequest({ request, env });
    if (pathname === "/api/contact") return onContact({ request, env });
    return env.ASSETS.fetch(request);
  },
};
