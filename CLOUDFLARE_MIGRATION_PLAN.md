# Cloudflare Pages migration plan

Goal: host coderi8.com on Cloudflare Pages (free) because Netlify paused production deploys (credit limit).
Branch: `cloudflare`. Nothing here is implemented yet.

## What Netlify does today

| Netlify feature | Where | Cloudflare equivalent |
|---|---|---|
| Build `npm ci && npm run build`, publish `dist` | `netlify.toml` | Pages build settings (same command, output `dist`) |
| Node 20 | `netlify.toml` | env var `NODE_VERSION=20` |
| SPA fallback `/* -> /index.html` | `netlify.toml` | Automatic on Pages when no top-level `404.html`; see Risk 1 |
| `/webinar -> /webinar/index.html` | `netlify.toml` | Pages serves `webinar/index.html` at `/webinar/` natively; add `_redirects` rule |
| `/api/webinar -> /.netlify/functions/webinar` | `netlify.toml` | Pages Function at `functions/api/webinar.ts` (no redirect needed) |
| Security + cache headers | `netlify.toml` and `public/_headers` | `public/_headers` (already supported, same syntax) |
| Function `netlify/functions/webinar.ts` | repo | Rewrite as Pages Function |
| Env vars `GOOGLE_APPS_SCRIPT_URL`, `GOOGLE_APPS_SCRIPT_SECRET` | Netlify UI | Pages project -> Settings -> Variables and Secrets |

Contact form uses EmailJS in the browser (`src/pages/Contact.tsx`). No backend, no change needed.

## Steps

1. **Function port** (`functions/api/webinar.ts`)
   - Export `onRequestPost` (and a handler returning 405 for other methods) using `({ request, env })`.
   - Replace `event.httpMethod`, `event.headers[...]` with `request.method`, `request.headers.get(...)`.
   - Replace `process.env` with `env`.
   - Replace `Buffer.byteLength` / base64 handling with `await request.text()` and `new TextEncoder().encode(raw).length`.
   - Return `new Response(JSON.stringify(...), { status, headers })` instead of `{ statusCode, body }`.
   - Keep all logic: content-type check, 4096 byte limit, honeypot `website`, zod validation, URL regex, 12s timeout, manual redirect handling to `script.googleusercontent.com`, error mapping.
   - Imports of `src/webinar/config` and `src/webinar/registration` work as-is (Pages bundles with esbuild). `zod` already in dependencies.
2. **Redirects file** `public/_redirects`: `/webinar /webinar/index.html 200` and `/* /index.html 200`. Test that `/api/*` is not caught by the catch-all (Functions run first).
3. **Headers**: merge the CSP from `netlify.toml` into `public/_headers`. The live site's CSP already allows Razorpay; the `netlify.toml` one does not. Decide which is intended before copying.
4. **Add `wrangler.toml`** with `name`, `pages_build_output_dir = "dist"`, `compatibility_date`. Add `"wrangler"` as a dev dependency and a `pages:dev` script for local test.
5. **Local test**: `npm run build`, then `npx wrangler pages dev dist`. POST sample JSON to `/api/webinar`; check 405, 415, 422, 503 (no env), and success with real vars in `.dev.vars` (gitignored).
6. **Cloudflare setup**: create Pages project from GitHub repo `Amithroshanraj/coderi8_web`, branch `cloudflare` first (preview URL `*.pages.dev`), add env vars, verify site and registration on the preview URL.
7. **Domain cutover**: see Risk 2. Only after preview is verified.
8. **Cleanup** (optional, after cutover): remove `netlify.toml` and `netlify/` or keep until stable.

## Risks and open questions

1. **`public/404.html` exists.** Pages turns off SPA fallback if a root `404.html` is present, so deep links like `/courses` would 404. Fix: rely on `_redirects` `/* /index.html 200`, or rename/remove `404.html`. Needs a test.
2. **DNS is on Netlify.** Moving the domain means either switching nameservers to Cloudflare or recreating records (including any MX/email records) at the current DNS host. Export existing DNS records first. Do this at a quiet time; it is the only step that can cause downtime.
3. **Secrets exposed.** `.env.example` holds what looks like the real Apps Script URL and secret, and it is committed. Rotate the secret in Apps Script and put real values only in Cloudflare variables.
4. **`netlify/webinar.sql`** is a Supabase-style table with Razorpay fields. Nothing in the code calls it (current flow uses Google Apps Script). Confirm it is unused.
5. **CSP mismatch** between `netlify.toml` (no Razorpay) and the live headers (Razorpay allowed) suggests the live site ran a different config. Check what is actually needed.
6. **Cloudflare free limits**: Pages Functions share the Workers free quota (about 100k requests/day). Plenty for a registration endpoint. Verify current limits on Cloudflare's pricing page.
7. **Unpushed commit** `Stop tracking node_modules` is on `main`. This branch was created from it. Push `main` first or merge order may matter.

## Out of scope

No code is changed yet. Next step is implementing steps 1-5 on this branch.
