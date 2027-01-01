# Business OS

The owner workspace and employee portal share a React frontend, Express API and MongoDB. This is a source release for staging. Read [the audit](AUDIT.md) before using real records.

## Returning to an existing installation

From the repository root use `npm.cmd start` after stopping any earlier development server. The current checkout retains your local configuration. Release archives exclude local settings, credentials and dependencies. For a new extraction install the three lockfiles below and supply your private settings before startup. Use a separate staging database during acceptance testing.

## First run on Windows

Use Node.js 24 with npm (tested with 24.18.0), a running MongoDB instance and a new empty development database. From the extracted project folder run these commands in PowerShell.

```powershell
npm.cmd ci
npm.cmd ci --prefix backend
npm.cmd ci --prefix frontend
```

For a new installation only, the following creates local settings with a random signing key. Existing settings are preserved. Substitute your own development URI if MongoDB runs elsewhere.

```powershell
if (!(Test-Path backend/.env)) {
  $key = node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
  @(
    'MONGO_URI=mongodb://127.0.0.1:27017/business_os_dev'
    "JWT_SECRET=$key"
    'HOST=127.0.0.1'
    'PORT=5000'
    'CLIENT_URL=http://localhost:5173'
    'CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173'
  ) | Set-Content -Encoding ascii backend/.env
}
if (!(Test-Path frontend/.env)) { Copy-Item frontend/.env.example frontend/.env }
npm.cmd start
```

Open [Business OS](http://localhost:5173) and check [API health](http://127.0.0.1:5000/api/health). Keep ports 5000 and 5173 free. If your machine resolves localhost only to IPv6, set `VITE_API_URL=http://127.0.0.1:5000` in frontend/.env and restart. Use Ctrl+C to stop both servers.

1. Register an owner, complete workspace setup and check the business details in Settings.
2. In Settings ? Masters, add services with prices and durations, categories, payment methods, tax rates, roles and leave types. Reopen dependent forms after changes.
3. Add staff from Employees and review access by job title in Settings. If email is unavailable, share the temporary password shown to the owner through a private channel. Staff use Employee Login and should change the password.
4. Add a product and a customer. Use a linked product on an invoice for automatic stock changes. Log payments individually to record the method and date. Use a linked line on a purchase order and mark it Received to replenish stock.
5. Review the public booking link before sharing it. The page shows company contact details, active specialist names and configured services.

## Everyday workflows

- Select a customer in Customers and choose Book appointment, or search by phone, name or email on the booking form. Pick an active employee, service and time. After completion, choose Create invoice on the appointment. Review the amount and applicable tax before saving. Use Log Payment for each instalment. Open Activity on the customer profile to revisit the latest 20 linked records of each kind.
- For replenishment create a supplier, add a product, then choose the registered supplier and linked product on the purchase order. Mark it Received when stock arrives. Removing a received order reverses the linked quantities if available.
- The employee portal supports approved modules only. Job-title access is in Settings → Roles. Use All in My Schedule to find assignments outside the next seven days. Task priorities come from Masters.
- The navigation group headings expand and collapse. Preferences are stored locally for that login. Use Tab to reach fields and arrow keys and Enter to select an existing customer. Escape closes suggestions.
- Reports use collected receipts, paid expenses and paid payroll. Do not also enter salary disbursements as operating expenses. The score on the dashboard and in AI Analyst uses the same rule-based calculation.

## Configuration

Keep credentials in backend/.env locally or in your host's private environment. Only the public API origin belongs in `frontend/.env` as `VITE_API_URL`. A trailing /api is accepted. Rebuild after changing the frontend environment.

| Setting | Purpose |
| --- | --- |
| MONGO_URI, JWT_SECRET | Dedicated database URI and a stable random signing key for each environment. Changing the key ends existing sessions. |
| MONGO_DNS_SERVERS | Optional comma-separated DNS resolver IPs for mongodb+srv connections. Leave unset for system DNS. For the confirmed Windows SRV issue use 8.8.8.8,1.1.1.1 if permitted by your network. Applies to the Node process resolver. Restart after editing. |
| HOST, PORT | Listener interface and port. Set HOST to 0.0.0.0 when required by a container platform. |
| CLIENT_URL, CORS_ORIGINS | Frontend origin for links and comma-separated allowed browser origins without trailing slashes. |
| SMTP settings | See Email setup and recovery below. |
| GEMINI_API_KEY or GOOGLE_API_KEY, OLLAMA_URL | Optional AI services. Configure the selected provider in Settings. Only authorize a trusted Ollama endpoint. |
| TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET | Optional bot and webhook verification. Configure a dedicated workspace bot and a matching secret header for incoming webhooks. |
| WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_ACCESS_TOKEN, WHATSAPP_APP_SECRET | Optional WhatsApp credentials and webhook signature verification. Use the workspace webhook URL and verification token displayed in Settings. |

Do not share global provider credentials across unrelated businesses. Leave optional settings empty until the corresponding service has been provisioned. Subscription checkout and calendar synchronization require further development.

## Email setup and recovery

Keep these values only on the backend. Set them in backend/.env locally or in server secrets on the host. Restart after changes. A ZIP extraction needs its own settings.

| Variable | Setting |
| --- | --- |
| SMTP_USER | Required login. For Gmail use the complete address of the sending account. |
| SMTP_PASS | Required SMTP password. For Gmail use an active App Password for the same account with two-step verification enabled. Gmail grouping spaces are removed. Other providers retain spaces. |
| SMTP_FROM | Optional single approved sender address. Defaults to SMTP_USER. Required if the login is not an email address. |
| SMTP_HOST | Provider hostname. Defaults to smtp.gmail.com. |
| SMTP_PORT | Defaults to 465. Use 587 for STARTTLS. |
| SMTP_SECURE | Optional. Set true for TLS on 465 or false for mandatory STARTTLS on 587. Inferred from the port if omitted. |
| SMTP_SERVICE | Optional legacy Nodemailer provider preset when SMTP_HOST is absent. Explicit host takes precedence. |
| CLIENT_URL | Browser origin for employee login links, without a trailing slash. Set this to the deployed HTTPS site in production. |

From the repository root, run `npm.cmd run check:smtp --prefix backend` to test configuration, TLS and authentication without sending a message or opening a database connection. For an authentication failure, check the account and App Password, confirm the provider permits SMTP, then repeat the check. Never share the password or paste it into a frontend setting. Restart the backend with `npm.cmd run dev --prefix backend` for backend-only development, or restart both services with `npm.cmd start`. Check Settings → Integrations for the last server authentication result.

Owner signup uses direct registration. There is no verification email step. Reset codes expire in ten minutes and can be used once. An unconfirmed send invalidates that request. For employee invitations, an owner can share the one-time display of the temporary password through a secure channel when delivery is unavailable. If acceptance is uncertain, avoid resending sensitive information and have the employee rotate the password promptly. Payment, appointment, leave and task updates persist independently of email. Background messages have no persistent retry queue. Check the provider before retrying after a timeout. Bulk payroll includes previously emailed approved and paid records. Server acceptance never guarantees inbox delivery.

## Verification

Run from the project root. The tests create disposable databases. The first run can require downloading the MongoDB binary. Production startup tests run on an ephemeral loopback port. The browser run needs installed Chrome and port 5173 free. Stop local development first.

```powershell
npm.cmd run lint --prefix frontend
npm.cmd run build --prefix frontend
npm.cmd test --prefix backend
node backend/test/startup.mjs
npm.cmd install --prefix .audit-tools --no-audit --no-fund playwright@1.66.1
$env:BROWSER_TESTS='1'
try { node backend/test/workflows.test.js } finally { Remove-Item Env:BROWSER_TESTS }
```

To run the tablet registration flow in place of the main browser walkthrough, set both `BROWSER_TESTS` and `CHECK_SIGNUP` to `1` for a separate run of `node backend/test/workflows.test.js`. Clear both variables afterwards.

The backend suite uses synthetic mail transports and constructs MIME in memory. Only the separate check:smtp command contacts the configured mail provider. Production startup verifies SMTP automatically.

## Deploy to staging

1. Provision a separate MongoDB database with backups and a restricted application user. Test restore on a copy. Review legacy employee links, stock and payment totals before importing older data.
2. Configure backend secrets on the host, set NODE_ENV to production and use the HTTPS web origin for CLIENT_URL and CORS_ORIGINS. Set PORT to the host port. From the repository root run `npm ci --prefix backend --omit=dev` then `npm start --prefix backend`. Put TLS termination in front of Express and check GET /api/health. Start with one API instance because bot scheduling and login throttles are process-local.
3. On the build host set VITE_API_URL to the HTTPS API origin. Run `npm ci --include=dev`, `npm ci --prefix frontend --include=dev` and `npm run build --prefix frontend`. Serve frontend/dist over HTTPS. Rewrite unknown frontend routes to index.html for direct links. Keep API requests on the API host.
4. Check logins, owner and employee access, bookings, stock, reports and email using staging-only records and provider test accounts. Verify webhook signatures and tenant routing before enabling inbound events. Monitor logs and database backups.
5. Keep the last tested frontend and API artifacts together for rollback. Reconcile changed records before any database restore. Complete the release gates in AUDIT.md before public rollout.
