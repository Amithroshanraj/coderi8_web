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

## Webinar registration

Update the event in `src/webinar/config.ts`. Use a new event ID for each event and set `registrationStatus` to `closed` when registration ends. The brochure verifies December 19 and ₹149. Confirm the year, time, duration and online meeting platform with the organizer before launch.

1. Create a Supabase project and apply `netlify/webinar.sql` in its SQL editor. Use the service-role key only in the function environment. Limit access to the registration table, which contains student information.
2. Set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET` in Netlify’s Functions environment. Start with Razorpay test credentials. See `.env.example` for the complete list.
3. Enable automatic payment capture in Razorpay and subscribe the matching test or live webhook to `payment.captured` at `https://<your-site>/api/webinar/webhook`. Use the same webhook secret in Netlify and Razorpay.
4. Set `WEBINAR_PAYMENTS_ENABLED=true`, deploy to Netlify, and test checkout, cancellation, captured payments, duplicate attempts and a reload after payment in Razorpay Test Mode. Switch to live credentials and the matching webhook only after those checks pass.
5. For local end-to-end testing, run this project through Netlify Dev with test variables. The regular Vite server serves the website with registration unavailable unless an API is supplied.

An interrupted order-creation request is held for reconciliation. Look up its Razorpay order by receipt (the first 40 characters of `token_hash`) and attach the verified order ID to the pending row if it exists. Only clear an orphaned unpaid row after confirming that no order exists and that the creation request has finished. Returning visitors can check for a captured payment in the original browser. The current flow displays confirmation on the website.
