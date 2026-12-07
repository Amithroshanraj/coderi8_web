# Deployment

The site runs on Cloudflare as a Worker with static assets.

- **Branch that goes live:** `cloudflare`. Every push builds and deploys automatically.
- **Build command:** `npm run build` (output in `dist/`), deploy command `npx wrangler deploy`.
- **Config:** `wrangler.toml` (assets, the `DB` D1 binding, `keep_vars`). Security headers are in `public/_headers`.
- **Domain:** `coderi8.com` and `www.coderi8.com` are custom domains on the Worker. DNS is on Cloudflare; the domain is registered at Hostinger.

## API (Worker code in `worker/`)

| Route | File | What it does |
|---|---|---|
| `POST /api/webinar` | `worker/webinar.ts` | Validates and saves a webinar registration to D1 (`webinar_registrations`). Duplicate emails return 409. |
| `POST /api/contact` | `worker/contact.ts` | Saves a contact message to D1 (`contact_messages`). The browser also sends an EmailJS email. |

Tables are created automatically on first use. View or export rows in the Cloudflare dashboard:
Storage & databases, D1, `coderi8-registrations`, Explore Data.

## Project structure

```
src/
  main.tsx, App.tsx          app entry and routes
  pages/                     one file per route
  components/
    layout/                  Navbar, Footer, loading screen
    home/                    homepage sections
    courses/                 course cards
    ui/                      shared UI primitives (shadcn)
  features/webinar/          webinar config, metadata, form schema, and its components
  hooks/, lib/               shared hooks and helpers
  assets/                    images, grouped by use (brand, team, tutors, projects, webinar)
worker/                      Cloudflare Worker: API routes (/api/webinar, /api/contact)
public/                      static files copied as-is (_headers, robots.txt, sitemap.xml)
docs/                        guides (this file, SEO guide)
```

`src/features/webinar/{config,metadata,registration}.ts` are also imported by `vite.config.ts` and the Worker,
so keep them free of `@/` imports (use relative paths).

## Local development

```sh
npm install
npm run dev        # site only, http://localhost:8080
npm run cf:dev     # build, then run the site and API with a local D1 database
```

## Notes

- No secrets are needed. Do not commit `.env` or `.dev.vars` (both are git-ignored).
- The contact page uses EmailJS from the browser. `https://api.emailjs.com` must stay in the CSP `connect-src` in `public/_headers`.
- Back up the D1 data now and then (export from Explore Data), especially before events.
