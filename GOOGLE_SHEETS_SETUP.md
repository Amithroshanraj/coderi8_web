# Webinar registration with Google Sheets

The React form at `/webinar` uses React Hook Form and Zod. It posts to the same-origin Netlify function at `/api/webinar`, which validates the input again and calls Apps Script server to server. Netlify retrieves the JSON from Google’s Content Service redirect. Only an explicit save confirmation triggers “Registration Successful” and clears the form. [Google Content Service redirects](https://developers.google.com/apps-script/guides/content#redirects)

## Prepare the sheet

Open the [target tab](https://docs.google.com/spreadsheets/d/1sUJCIltGj4eQIKAV1T3HqQKbp-PFUGyzY1srJV23DOY/edit?gid=0#gid=0) using a Google account with Editor access. The script uses tab ID `0`, so renaming the tab is fine. On an empty tab, the script creates the headers during the first valid submission. If the tab already has data, back it up and align columns A–L and row 1 with this order before enabling registration. The script rejects incompatible headers to protect existing data.

```text
Submitted at (IST)	Full Name	Email ID	Phone Number	Degree	Other Degree	Department	Other Department	Current Year of Study	Other Year of Study	Year of Completion	Goal
```

The timestamp is generated in `Asia/Kolkata`. The three “Other” columns are filled only when the corresponding choice is **Others**. Goal is optional. Each email can register once on this tab, regardless of case. Concurrent calls check for duplicates under a script lock. User-entered cell values are written as literal text.

## Deploy Apps Script

1. In the spreadsheet, open **Extensions → Apps Script**. Replace the default code in `Code.gs` with the contents of [google-apps-script.gs](google-apps-script.gs) and save.
2. Generate a secret with `openssl rand -hex 32`. In the Apps Script editor, open **Project Settings → Script properties** and add a property named `GOOGLE_APPS_SCRIPT_SECRET` with that value.
3. Select **Deploy → New deployment → Web app**. Set **Execute as** to **Me** and **Who has access** to **Anyone** so Netlify can call the deployment without a Google login. The script checks the shared secret before touching the sheet. Authorize spreadsheet access when prompted. If your Workspace administrator disables public Web Apps, the deployment needs an account or policy that permits them. [Google Web App deployment instructions](https://developers.google.com/apps-script/guides/web#deploy_a_script_as_a_web_app)
4. Copy the deployed `https://script.google.com/macros/s/…/exec` URL.

## Configure Netlify

In your existing site’s environment variables, set these values for the Functions runtime and the deploy context you plan to test.

| Variable | Value |
| --- | --- |
| `GOOGLE_APPS_SCRIPT_URL` | The Web App URL ending in `/exec` |
| `GOOGLE_APPS_SCRIPT_SECRET` | The same secret stored in Apps Script |

Keep both out of client-side code. Redeploy the existing site. When updating the Apps Script later, open **Deploy → Manage deployments**, edit the existing deployment and choose a new version to keep the same URL.

## Run locally and verify

Use Node 20 or later. Run `npm ci` if dependencies are missing. Copy [.env.example](.env.example) to `.env`, fill in the two values, then run `npx netlify-cli dev`. Open `/webinar` on the local URL Netlify prints. Plain `npm run dev` serves the frontend. Netlify Dev also serves the registration API.

1. Leave required fields empty, enter an invalid email or phone number, or select **Others** without supplying details. The form should show validation errors.
2. Submit a test registration with a unique email. Confirm the button is disabled while saving, then check that **Registration Successful** appears and the row is present in tab `gid=0` with an IST timestamp.
3. Submit the same email again. The form should report the duplicate and the sheet should still contain one row for that email.
4. To check the error state locally, temporarily set the wrong secret in the local environment and restart Netlify Dev. Submit a new test email. The form should show an error and keep the entered values. Restore the correct secret afterwards.

If valid submissions fail, check that the deployed URL ends with `/exec`, the secrets match, the deployment runs as an editor of the spreadsheet, and row 1 matches the required headers. Check **Executions** in Apps Script and the Netlify Function logs for deployment or permission errors.
