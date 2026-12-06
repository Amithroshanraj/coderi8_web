import { onRequest } from "./webinar";

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  GOOGLE_APPS_SCRIPT_URL?: string;
  GOOGLE_APPS_SCRIPT_SECRET?: string;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === "/api/webinar") return onRequest({ request, env });
    return env.ASSETS.fetch(request);
  },
};
