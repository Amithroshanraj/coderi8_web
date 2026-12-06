import { onRequest } from "./webinar";

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === "/api/webinar") return onRequest({ request, env });
    return env.ASSETS.fetch(request);
  },
};
