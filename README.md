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

## Deployment

The production workflow requires Netlify Functions and Netlify Blobs; a static Vite host alone cannot process registrations or payments.

## Webinar registration and paid enrollment

The public registration page is `/webinar-registration`; `/register` redirects there. Students provide their name, email, 10-digit Indian mobile number, college, department, degree, academic year, and selected webinar. The server validates these values and stores the PENDING registration in the existing `webinar-registration-state` Netlify Blobs store. Per-registration conditional writes prevent duplicate email + webinar registrations; a month-based index supports future authorized exports. The existing Apps Script source and historical spreadsheet are retained unchanged and are not called by the live webinar flow.

The student then pays ₹149 through the existing Razorpay Checkout integration. `/api/create-order` ignores client-supplied prices and creates a 14,900-paise INR order with the registration ID in its server-side notes. The order ID is indexed in Blobs for webhook recovery. `/api/verify-payment` checks the Razorpay signature and fetches both the order and payment from Razorpay; it confirms the order ID, registration notes, amount, INR currency, and captured status before recording PAID in Netlify Blobs.

Razorpay's `/api/razorpay-webhook` endpoint verifies the HMAC signature over the raw request body, fetches the payment and order from Razorpay, checks their amount, currency, registration notes and status, then updates Blobs with compare-and-swap writes. Repeated events are idempotent, and a captured event can recover payment confirmation if the browser verification request fails. If an order index is missing, it recovers webinar registration details from Razorpay's verified order notes; unrelated payment events are acknowledged without retrying.

`/webinar-registration/success` requires the registration's session token and calls `/api/webinar-status` on every visit, including refresh. The status endpoint rechecks the Razorpay order/payment server-side and returns the WhatsApp invite only for a PAID registration. The invitation URL is read server-side from `WHATSAPP_COMMUNITY_URL`, without a Vite client prefix, and is not returned before payment confirmation. Invitation links can still be forwarded, so they are not an access-control mechanism.

Failed payments are recorded only after the backend confirms the failed status with Razorpay. Cancelled or interrupted checkout leaves the registration PENDING and preserves the student's session so payment can be retried without re-entering details. Registration and payment APIs use bounded request sizes, validation, per-IP rate limiting for registration creation, high-entropy access tokens, idempotency locks, and compare-and-swap updates.

There is no in-app admin dashboard or public student-list/CSV endpoint. Registration index keys use the `registration-index:YYYY-MM:` prefix for future authorized export tooling. The historical Google Sheet is not migrated, queried, or modified by this implementation.

## Razorpay and Netlify environment

Configure these values in Netlify's **Site configuration → Environment variables**, with the Function runtime enabled for server-side values:

- `RAZORPAY_KEY_ID`: Razorpay key ID.
- `RAZORPAY_KEY_SECRET`: server-only Razorpay secret. Never use a `VITE_` prefix.
- `RAZORPAY_WEBHOOK_SECRET`: server-only secret configured for the Razorpay webhook endpoint.
- `VITE_RAZORPAY_KEY_ID`: public key ID used by Razorpay Checkout.
- `WHATSAPP_COMMUNITY_URL`: server-only official CodeRi8 invitation URL; the server returns it only after confirming PAID status.
- `WEBINAR_IDEMPOTENCY_SECRET`: random secret of at least 32 characters.

Configure Razorpay webhooks for `payment.captured` and `payment.failed`, pointing to `https://<your-site>/api/razorpay-webhook`. The webhook secret in Razorpay must match `RAZORPAY_WEBHOOK_SECRET` in Netlify. Keep `WEBINAR_IDEMPOTENCY_SECRET` stable; it is also used to derive unique registration keys. Keep the `.env` file private; `.env.example` contains names and non-secret setup placeholders only. `CodeRi8_Webinar_Registration_Complete.gs` remains as an untouched historical archive; no Apps Script or spreadsheet configuration is required for the current runtime.

## Local development and testing

1. Copy `.env.example` to `.env` and set staging-only credentials and secrets.
2. Run `npm ci`.
3. Run `npx netlify-cli dev` and open the local Netlify URL (usually `http://localhost:8888`).
4. Run `npm test`, `npm run lint`, and `npm run build`.
5. Use Razorpay Test Mode and a non-production Netlify site/store for end-to-end testing.

For local testing through a reverse proxy such as a Cloudflare quick tunnel, set `WEB_ALLOWED_ORIGINS` in `.env` to the exact public origin (for example, `https://<current-tunnel>.trycloudflare.com`, without a path). Quick-tunnel hostnames change when recreated, so update the value and restart Netlify Dev. Do not use a wildcard; production deployments can leave this unset when the website and API share an origin.

Automated tests mock Razorpay and Netlify Blobs; they do not contact production services. Before launch, test successful, failed, and cancelled payments; invalid signatures and mismatched amounts; duplicate webhook events; retry after failure; refreshing `/webinar-registration/success`; and opening that route without a paid session. Verify the configured invite is absent from pending/failed responses. This workspace has no Netlify CLI installed, so production environment variables and deployment must be verified in the Netlify dashboard.
