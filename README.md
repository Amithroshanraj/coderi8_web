# CodeRi8 Project

## How can I edit this code?

There are several ways of editing your application.

**Use your preferred IDE**

If you want to work locally using your own IDE, you can clone this repo and push changes.

The only requirement is having Node.js & npm installed - [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)

Follow these steps:

```sh
# Step 1: Clone the repository using the project's Git URL.
git clone <YOUR_GIT_URL>

# Step 2: Navigate to the project directory.
cd <YOUR_PROJECT_NAME>

# Step 3: Install the necessary dependencies.
npm i

# Step 4: Start the development server with auto-reloading and an instant preview.
npm run dev
```

**Edit a file directly in GitHub**

- Navigate to the desired file(s).
- Click the "Edit" button (pencil icon) at the top right of the file view.
- Make your changes and commit the changes.

**Use GitHub Codespaces**

- Navigate to the main page of your repository.
- Click on the "Code" button (green button) near the top right.
- Select the "Codespaces" tab.
- Click on "New codespace" to launch a new Codespace environment.
- Edit files directly within the Codespace and commit and push your changes once you're done.

## What technologies are used for this project?

This project is built with:

- Vite
- TypeScript
- React
- shadcn-ui
- Tailwind CSS

## How can I deploy this project?

This project can be deployed to various platforms including Vercel, Netlify, or Cloudflare Pages.

## Webinar registration setup

The common registration page is `/webinar-registration`; the permanent public URL `/register` redirects there. Its form calls a same-origin Netlify Function, which validates the request and forwards it server-to-server to the deployed Google Apps Script web app. The function follows Google's redirects and only reports success after Apps Script returns JSON confirming the exact registration ID and webinar ID. Netlify Blobs provides per-IP rate limiting and retry/idempotency state. A static Vite host alone cannot run this function; production hosting must support the Netlify Functions and Blobs APIs.

## Razorpay checkout

Course cards offer a monthly Razorpay checkout. The browser sends the course ID (not a price) to `/api/create-order`; the Netlify Function selects the monthly amount from its server-side catalog and creates the Razorpay order. The checkout callback is verified at `/api/verify-payment` using the server-side key secret. A valid signature confirms the callback only; this project does not persist payment state or enrollments.

For local development, set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` for Netlify Functions and `VITE_RAZORPAY_KEY_ID` for the public checkout key in `.env`. The Vite-prefixed value is public; never prefix the key secret with `VITE_`. In production, add these environment variables in Netlify's site configuration. Run `npx netlify-cli dev` so the Vite site and serverless functions are served together. Razorpay test credentials and test payment methods can be used to exercise the checkout.

### Local development

1. Copy `.env.example` to `.env` and set the server-side secrets described below. Never commit `.env`; only `.env.example` belongs in Git.
2. Run `npm ci`.
3. Run `npx netlify-cli dev` and open the local URL printed by Netlify (usually `http://localhost:8888`). This serves the Vite site and its functions together.
4. Run `npm run test`, `npm run lint`, and `npm run build` to validate changes. Automated tests use mocked Apps Script and storage; they do not contact Google.

Do not manually submit test/student data to the production Apps Script deployment; it is connected to the real spreadsheet. Use a separate test deployment and test spreadsheet for end-to-end testing. The four webinar IDs are `WEB001` (Artificial Intelligence), `WEB002` (Python Programming), `WEB003` (Java Programming), and `WEB004` (Web Development).

### Apps Script connection

An earlier read-only GET check of the configured Apps Script URL returned `{"service":"CodeRi8 Webinar Registration","status":"ready"}`. No registration POST was sent to the live deployment, so the live sheet write contract and column headers are not verified.

Configure these server-side values in local `.env` and in Netlify's **Site configuration → Environment variables**, available to Functions:

- `WEBINAR_APPS_SCRIPT_URL`: the deployed URL ending in `/exec`. The current URL is in `.env.example`.
- `WEBINAR_IDEMPOTENCY_SECRET`: a random secret of at least 32 characters; generate one locally with `openssl rand -hex 32`.
- `WEBINAR_APPS_SCRIPT_HMAC_SECRET`: a different random secret of at least 32 characters, also generated locally with `openssl rand -hex 32`. Set this same value as the Apps Script Script Property `WEBINAR_HMAC_SECRET`.

Set the `WEBINAR_IDEMPOTENCY_SECRET` value as the Apps Script Script Property of the same name as well. In Apps Script, open **Project Settings → Script Properties → Add script property**; set `WEBINAR_HMAC_SECRET` to the HMAC secret and `WEBINAR_IDEMPOTENCY_SECRET` to the matching idempotency secret. These secrets must match Netlify exactly. Do not add `VITE_` to any of these names. The website browser calls only `/.netlify/functions/webinar-register`; it does not receive the Apps Script URL or either secret from a frontend variable.

#### Required Apps Script POST/response and sheet contract

The source implementation is [`CodeRi8_Webinar_Registration_Complete.gs`](./CodeRi8_Webinar_Registration_Complete.gs). It is not automatically synchronized with or deployed to the URL in the Netlify environment. Deploy it first as a **separate staging Apps Script project** bound to a separate test spreadsheet; do not point staging Netlify variables or a local `.env` at the production deployment.

For each Apps Script project, set these Script Properties under **Project Settings → Script Properties**:

- `WEBINAR_HMAC_SECRET`: the matching environment's `WEBINAR_APPS_SCRIPT_HMAC_SECRET`.
- `WEBINAR_IDEMPOTENCY_SECRET`: the matching environment's `WEBINAR_IDEMPOTENCY_SECRET`.
- `WEBINAR_SPREADSHEET_ID`: the ID of that environment's spreadsheet.

Use independently generated secrets for staging and production, and synchronize each pair only within its matching environment. Never put secret values in this source file, browser variables, or committed configuration. Create a `Registrations` sheet in the test spreadsheet with the exact 11 headers below before deploying. The script rejects a missing sheet or mismatched headers; it does not create, clear, or repair a sheet.

The function sends a JSON POST with server-generated `requestTimestamp`, `registrationId`, and `registrationDate`; an idempotency key; normalized student details; and a lowercase-hex HMAC-SHA256 `signature`. The payload has both the existing integration fields (`college`, `department`, `yearOfStudy`, and `webinarId`) and explicit sheet fields (`studentCategory`, `schoolCollegeName`, `classDegreeAndYear`, and `selectedWebinar`). The sheet fields are derived on the server, not accepted as independent user input. `registrationDate` is the server timestamp in ISO-8601 UTC.

The `Registrations` sheet must use these columns, in this exact order:

1. Registration ID
2. Registration Date and Time
3. Student Name
4. Email
5. Phone Number
6. Student Category
7. School/College Name
8. Class/Degree and Year
9. Selected Webinar
10. Consent
11. Registration Status

Apps Script must append a new row without clearing or overwriting existing rows. Map `consent` to `"Yes"` only after validating it, and write `"Registered"` for the status only after the row is saved. Keep the existing `webinarId` in the response for confirmation and group selection. Do not enable live submissions until the sheet headers, append behavior, validation, and retry behavior are verified using a separate test deployment and spreadsheet.

The signed value is `JSON.stringify()` of this array, in exactly this order: request timestamp, registration ID, idempotency key, registration date, full name, normalized email, mobile, college, college source ID (empty string when absent), department, year of study, webinar ID, consent, student category, school/college name, class/degree and year, selected webinar name. The Apps Script source calculates the same signature using `WEBINAR_HMAC_SECRET`, validates that the registration ID is derived from the signed idempotency key and `WEBINAR_IDEMPOTENCY_SECRET`, and rejects invalid or stale timestamps before writing. Its `doPost(e)` parses the JSON in `e.postData.contents` and returns JSON like:

```json
{
  "success": true,
  "registrationId": "WR-...",
  "webinarId": "WEB001"
}
```

The success response must only be returned after the row is saved or the same `registrationId` is confirmed as already saved. The Netlify Function follows the Apps Script ContentService redirect server-side, then checks HTTP success, JSON shape, registration ID, and webinar ID. HTML errors, redirects that do not resolve to JSON, and incomplete or mismatched confirmations are failures; the page will not reveal a WhatsApp link. The checked-in source is not deployed automatically, and its contract with the configured deployment has not been verified.

### Safe staging verification

1. Create a new test spreadsheet and Apps Script project/deployment, configure the properties above with **staging-only** secrets, and copy/deploy the checked-in `.gs` source.
2. Point only a staging Netlify site (or local Netlify environment) at the staging `/exec` URL and staging secret values. Never use the production spreadsheet/deployment for test submissions.
3. Submit test entries for `WEB001` through `WEB004`; inspect that each exact timestamp and all 11 fields are correct. Also test invalid signature/webinar, missing fields, repeat submission, a timeout after write, and a deliberate sheet write failure; verify no retry creates a second row.
4. Check `/register` resolves to `/webinar-registration` and the configured permanent redirect is a `301`. Confirm no invitation URL is returned for any failed/unconfirmed registration.
5. Run `npm test`, `npm run lint`, `npx tsc --noEmit -p tsconfig.app.json`, and `npm run build`.

The Apps Script contract tests execute the source against mocked Apps Script spreadsheet/lock services; they do not create a real sheet row or verify a deployed script. No staging spreadsheet or staging Apps Script deployment is configured in this checkout, so the tests here are not a substitute for manual staging checks. Do not enable public registrations until the actual staging rows and redirect behavior have been verified.

### College directory

The selector is ready to search verified entries from `src/lib/webinarCatalog.ts`, and the manual-entry option supports school or college names. As checked on 2026-10-13, the Tamil Nadu Directorate of Collegiate Education college page, AISHE portal, and UGC website did not provide a machine-readable college dataset with verifiable identifiers that could be responsibly loaded here. No college names are fabricated or presented as an official complete list. Add records only after confirming their source and permitted reuse; each record needs an official ID and exact name. Coverage will remain limited until such data is available.

### Storage and retries

Registration IDs are generated server-side. The handler validates and normalizes every submitted field, validates webinar IDs against the fixed catalog, rate-limits requests by a hashed client IP, and uses persistent idempotency state for retries. For safe recovery after a timed-out Apps Script response, `doPost` uses a script lock and checks the sheet for the same `registrationId` before appending. Exactly-once storage is not promised. A registration is never shown as successful unless Apps Script confirms the saved ID and webinar. The Apps Script currently does not enforce a separate duplicate policy for normalized email + webinar ID.

Only the WhatsApp group URL selected by the validated webinar ID is returned after a confirmed save. Group invitation URLs can be forwarded and should not be treated as an access-control mechanism.

### Public endpoint abuse risks — review before launch

The Apps Script web app is publicly reachable. Its URL is not a password; callers without the shared HMAC secret are rejected, but a fake browser form submission routed through Netlify does not prove a real student's identity.

Review these remaining abuse controls:

1. Decide and enforce a duplicate policy, such as one registration per normalized email address and webinar, if desired.
2. Consider server-verified CAPTCHA/Turnstile or equivalent, plus per-email throttling. Keep verification secrets out of the browser.
3. Monitor Apps Script/Sheets quotas and abuse patterns, and provide a way to revoke/rotate the deployment or shared secret.

The Netlify proxy rate-limits requests routed through the website, and Apps Script verifies the signed server-to-server payload and its freshness. Neither mechanism blocks all spam routed through the website.
