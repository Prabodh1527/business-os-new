# Business OS release audit

## Final review · 2 January 2027

**Staging candidate. Public deployment is blocked by failed email authentication and outstanding environment checks.** This review continues release/business-os-audit from 2bcb6db. The release includes source, lockfiles, setup instructions and tests. See [file inventory](RELEASE-FILES.md) for the complete change list. Earlier rounds below are historical.

### Email diagnosis

A non-sending verification reached Gmail with the existing backend configuration. Authentication failed (AUTH). No message was sent, no recipient was used and no credentials were changed. The response does not identify whether the cause is the account, app password or provider policy. Resolve this using README and rerun `npm.cmd run check:smtp --prefix backend`. Inbox receipt, spam filtering and attachment delivery remain unverified.

All SMTP calls share one transport. The service validates host, port, TLS mode, sender and recipient, checks acceptance for the intended address, and suppresses raw provider errors. Settings reports authentication separately from configuration. Account recovery removes unconfirmed codes, invitations retain the private owner fallback, and payroll reports skipped and rejected records. Mail is optional for saving payments and operational updates. Bulk payroll is limited to approved or paid statements and checks the current workspace employee address. Only approved staging recipients should be used for any future live test.

### Evidence by area

Browser checks used Chrome and a local production preview with external requests blocked. API checks used separate synthetic workspaces and a temporary MongoDB. The table separates exercised actions from navigation. It does not certify every button, browser or error state.

| Area | Evidence and limits |
| --- | --- |
| Signup and onboarding | Tablet registration, custom industry, company details, defaults, empty CRM and dashboard. Owner login and staff login were separate. |
| Dashboard, reporting and AI | API revenue before and after payment, report agreement, operating loss and health score. Desktop navigation through reports and AI pages. External model responses untested. |
| CRM, appointments and billing | Created customer, searched by phone, assigned staff, tested conflicts, completion, linked invoice and payment. Verified history, duplicate rejection, stock rollback and receipt totals. Simulated invoice rejection and PDF acceptance. |
| Inventory, procurement and expenses | Custom category and unit, stock adjustment, supplier and order creation, repeated receipt, quantity and loss checks. Product form supplier and tax suggestions, filter reset. |
| Employees, tasks, attendance and leave | Created employee, private credential fallback, correct assignment, clock in/out, leave approval, attendance reflection, owner task completion and staff task creation, completion and deletion. Tested deactivation and restored access. |
| Payroll | Approval required before emailing. Payment, recalculation, own PDF access, draft denial, simulated bulk failure and success with PDF. No bank transfer tested. |
| Masters | Browser add, search, deactivate, restore and rename. Customer segment reuse. API defaults, inactive choices, appointment status and preserved product snapshot after rename/deactivation. All possible dependencies were not individually exercised. |
| Files and notifications | Owner upload, filter, download, delete and isolation. Employee blocked from owner files. Notification screens and employee read-all API. No external notification delivery. |
| Employee dashboard, settings and navigation | Staff profile update and protected fields, schedule search, leave selection, owner URL redirect, active task permission removal and restoration, profile menu and logout. API checks included foreign tenant and owner-only operations. |
| Settings, integrations, subscription and public booking | Screen loads, settings navigation and selected booking API checks. Payment provider, plan changes, messaging webhooks and hosted callbacks remain unverified. |
| Authentication and recovery | Invalid sessions, password rotation, no SMTP, failed-code removal, single-use reset and old-session rejection. Synthetic transports and an in-memory MIME message. Owner signup has no verification-email step. |

### Final results and operating limits

- Backend suite passed 18/18 including the parent test, 14 workflow subtests and three offline mail tests. Production startup on loopback returned a healthy response. The diagnostic correctly failed with missing settings.
- Main Chrome run passed 15/15 including the reused HTTP suite and browser assertions inside the parent. Checked 45 desktop owner/public paths, ten employee route requests including an owner redirect, and ten mobile owner pages at 390 × 844 with zero measured horizontal overflow on those ten. Separate tablet registration passed at 768 × 1024 earlier in this review. Counts overlap. Browser automation tracked page exceptions and failed local HTTP responses. Exhaustive console warning review, other browsers, physical devices and screen readers remain unverified.
- Frontend lint and production build passed. The main bundle was approximately 380 kB (121 kB gzip), with a separate chart chunk of 338 kB (99 kB gzip). No sustained load or memory soak test was performed. Bulk pay statements now use one workspace employee lookup for the batch. Employee permission refresh runs on focus and every 30 seconds while visible, with immediate API enforcement.
- Removed 75 empty files, 66 unreferenced source files including a duplicate CRM client, two lint artifacts and their export rules. Removed six frontend dependencies and three redundant root dependencies. Kept configured styling helpers, migrations, local settings and useful tests. Checked package trees, frontend lockfile dry run and local PDF/QR resolution.
- Before public rollout verify mail authentication, provider delivery with separate authorization, environment-specific integrations, HTTPS routing, backups and restore, existing data reconciliation, monitoring, realistic load and any required billing or subscription processing. Verify actual plan enforcement and external payments separately. No live tenant data was changed or used in the workflow tests.

---

## Product quality update · January 2027

**Staging candidate.** This pass continues release/business-os-audit after 5d1ea5d. It preserves local DNS settings and earlier fixes. All testing in this pass used temporary MongoDB instances with generated credentials, synthetic records and disabled email and messaging. The release archive contains the source and reproducible tests. It excludes credentials, node_modules, test artifacts and generated builds.

### Findings and implemented changes

| Problem | Change |
| --- | --- |
| New workspaces had no saved options. Active-only retrieval made deactivated options disappear. The cards left empty space and omitted service fees and tax rates. | Registration provisions neutral workspace defaults. Owners can add missing defaults, list inactive values, restore, search, filter and page through choices. Service category, fee, duration and tax information is shown with links to dependent screens. Defaults never create business transactions. |
| Several forms expected manual re-entry or suggested industry-specific data. | CRM and invoicing have a keyboard-operated customer picker. The profile starts bookings and invoices and shows recent linked activity. Shared address fields support autofill and suggestions from workspace addresses. Duplicate phone and email checks run on create and edit. Inventory forms suggest suppliers, tax and units. New products default to zero tax. |
| Appointment scheduling and payment tracking were disconnected. | Shared validation checks dates, times, overlapping staff assignments and approved leave. Completed unpaid appointments can create a prefilled invoice. A tenant-scoped partial unique index restricts each source appointment to one invoice. Billing status is read from the linked invoice. Historical snapshots are retained. |
| Tasks relied on names, and employee-facing options differed from owner configuration. | New task assignments store the employee ID and resolve active roster records. Staff can request active task priorities only with task access. Legacy assignments retain compatibility logic. Staff can search personal tasks and schedules, see all dates and confirm withdrawal or deletion. |
| Status displays, navigation, feedback and recovery routes were inconsistent. | Replaced the inactive reset form with the existing recovery flow. Registration explains staff access and onboarding asks for the industry once. Sidebar groups persist per browser login. Users shows roster status. Added notification and file filtering, pagination, shared dismissible notices, focus outlines, small-screen table scrolling and reduced motion. |
| Financial summaries had competing health formulas. Monthly analysis used invoice dates and payroll drafts could affect profit. | The dashboard and analyst share the health calculation. Receipt dates drive monthly revenue. Reports and analyst subtract paid operating expenses and paid payroll. Expense forms support pending and scheduled items. Salary expenses must not also be entered manually. |
| DNS resolution under Windows could fail before Atlas connected. | The earlier configurable MONGO_DNS_SERVERS fix is included. The application does not alter the URI. See README for private setup. |

### Browser and API evidence

The production-preview Chrome run passed **13/13** Node-reported tests, including the parent and 12 workflow subtests. The browser assertions are inside the parent. There were 45 desktop owner/public paths and 10 mobile employee requests including the owner-access redirect. Ten additional owner pages were measured at 390 × 844. Body and main-container overflow were zero on those ten checks. Desktop Masters and the mobile dashboard were inspected visually.

- Chrome created, searched, deactivated, restored and renamed a customer segment. The renamed option appeared in CRM. Verified configured prices and duration, date and customer filters, pagination, payment methods, inventory reset, supplier and tax suggestions, upload, search and file deletion.
- On a phone viewport, Chrome created a customer with an address, found them by phone, booked a configured service, assigned an employee, created a linked invoice from the completed appointment, recorded payment and opened a linked invoice from profile activity.
- Employee Chrome checks included login, navigation and Escape, leave selection, schedule search, creation, completion and deletion of a personal task and redirection from Masters.
- API checks include tenant and role restrictions, token revocation, attendance and leave, duplicate data, custom statuses, overlapping slots, linked billing and receipt amounts, stock rollback, purchase receipt reversal, CRUD on customer, supplier, inventory and expense records, personal PDF response, offboarding, restoration, dashboard health and report agreement.
- The original staging gates below still apply. The browser walkthrough predates the simplified signup screen and the employee export declaration reorder. Those changes have separate verification notes below.

### Final verification

- After the signup changes, a separate 768 × 1024 tablet run registered a new owner, completed a custom industry and address, reached Dashboard and verified stored setup, defaults and empty CRM. That test process also passed all 13 reported checks. The two runs reuse tests and their counts should not be added.
- React lint initially flagged employee list memoization after the export was switched to the filtered list. Moving the declaration before its consumer resolved the error. Final frontend lint exited successfully and the production build passed. The main JavaScript bundle measured 378.88 kB, 120.30 kB gzip. Export content was not independently inspected.
- The production server entry connected to an empty temporary database on loopback and returned a healthy response. The missing SMTP warning was expected. No Atlas workspace, live provider integration, hosted deployment or customer record was used in this pass.
- Earlier sections retained below are chronological records. The current test results and limitations above take precedence.

### Upgrade and scope limits

The new optional links are customerId on appointments and invoices, sourceAppointment on invoices, and assignedEmployeeId on tasks. Existing addresses remain compatible. Defaults apply to new registrations. Existing owners can opt in from Masters. No production backfill was performed. The activity tab shows the latest 20 records per linked type. Unlinked historical transactions are not matched by name. Duplicate contact checks are application-level and can reject shared family contact details. Same-name appointment assignees require disambiguation. The schedule check uses whole approved leave dates and does not lock simultaneous requests. Public time slots remain fixed.

Route visits cover navigation, loading, browser errors and width checks. They do not establish complete coverage of every button, field combination, theme or browser. CSV and print fidelity, full accessibility review, service-provider delivery, refund processing, subscription checkout, calendar sync, data erasure and realistic load testing remain pending. The main datasets are still paginated in memory. Verify data retention and the migration of older staff assignments on a restored copy before public use.


## Initial assessment

React and Vite serve separate owner and employee routes. Express mounts inline handlers alongside controllers. Mongoose uses shared collections with tenant keys despite legacy per-database names and duplicate models. Baseline Vite build succeeded with a large bundle warning. There was no automated test script.

## Findings and implementation order

1. Authentication and tenancy first. A fallback signing key, synthetic user on lookup failure, separate token checks, OTP disclosure and a public mail diagnostic need removal. Several owner modules only require login.
2. HR and employee portal. Identity resolution includes display name, which can match colleagues. Verify self-service boundaries for attendance, profile, leave, tasks, notifications, appointments and payroll.
3. Configuration. Masters has active-only reads and restoration but bulk clear hard deletes. Check service sources for public and internal bookings, categories, roles, taxes, payments and leave choices.
4. CRM, inventory, suppliers, orders, billing and expenses. Check tenant scope, search, record validation, payments, stock changes and summaries.
5. Dashboard, reports, AI, settings and integrations. Check data sources, route access and empty states. Keep external delivery disabled during tests.
6. UI, build and documentation. Reproduce lint issues, check browser navigation, and document deployment and outstanding risks.

## Verification strategy

Use disposable MongoDB, synthetic accounts in two businesses and a fresh signing key. Exercise the real HTTP server without loading local credentials. Check owner and employee workflows separately. Run frontend lint, production build and browser checks. Record gaps explicitly. Never test against the configured business database.

## Previous release assessment

**Recommended for isolated staging and user acceptance testing. Public rollout remains pending.** Work continued on release/business-os-audit from baseline 5532f28. The changes preserve the existing product, client routes and MongoDB collections. No live migration, deployment, provider delivery or production data cleanup was performed. See [README.md](README.md) for reproducible setup, test commands, provider configuration, deployment and rollback.

### Implemented changes and verification

| Area | Findings and changes | Evidence and limits |
| --- | --- | --- |
| Authentication | Removed signing fallback and synthetic login, recheck current account and tenant, reject expired or revoked tokens, hash one-time recovery codes, throttle requests and remove mail diagnostic. | Tested owner registration and login, employee registration denial with existing address, invalid token, password change, session revocation and unavailable SMTP. Live code delivery remains unverified. |
| Access | Enforce server-side employee routes and disabled modules. Resolve active staff records from the signed-in workspace. Ignore caller-supplied tenant identifiers and reject operator keys. | Tested two workspaces, private record reads, staff denials, immediate role changes, archive, restore and stale sessions. Coverage is representative. |
| Staff | Connect clocking, leave approval, tasks and schedules. Preserve history during offboarding. Require payroll approval before payment. | HTTP tests cover attendance, assignment, approved leave, payroll calculation, approval, payment and personal PDF response. Payroll email and uncommon policy combinations remain unverified. |
| Masters | Active tenant entries, duplicate checks, restoration and bulk deactivation. Booking services now carry real prices and durations. | Tested service create, rename, deactivate, restore, public and staff reads, custom status validation and leave selection. Reopen forms to refresh choices. |
| CRM and booking | Public booking uses active business data and validates price, date, allowed slot, staff and overlaps. Replaced sample details with persisted records. | Tested customer create, update and isolation, booking price and duration, duplicate and invalid slots, employee schedule, status, search and detail navigation. |
| Billing | Invoice edits reconcile linked inventory. Cancellation releases stock. Partial payments preserve method, date and amount. Quick status changes cannot wipe recorded payments. | Verified rollback on invalid product, cancel/reopen, edit, overpayment rejection, split payments, balance, stock return on delete, reported revenue and payment filtering. |
| Inventory and spending | Linked purchase receipts change stock. Fixed threshold handling, inventory filters, expense choices and filtered exports. | Tested supplier, order and repeated receipt, expense creation, negative profit and inventory reset. Manual CSV review remains pending. |
| Reporting | Corrected revenue and expense calculations, year selection and weekly attendance truncation. New receipts contribute on payment dates. | Compared dashboard, report totals and daily sales against synthetic records. Full historical and timezone reconciliation remains pending. |
| Files | Workspace-scoped document upload, list, download and removal, with a 5 MB limit. | Verified exact bytes, denied access by another tenant and employee, and deletion. Malware scanning and storage quotas are pending. |
| AI and integrations | Employee responses use personal records and permissions. Restricted provider endpoints, added webhook verification, hid sensitive values, unified SMTP and restored TLS certificate validation. Removed misleading payment and connection success states. | Verified route rendering and selected access restrictions. No external AI, email, Telegram or WhatsApp messages were sent. |
| Usability | Repaired navigation and mobile overflow, route splitting, empty states, date and status filters, 20-row pagination across 16 tables, API URL normalization and missing imports. | Browser checks cover representative interactions and path loading. They do not validate every control or device. |

### Master dependencies

| Master | Used by |
| --- | --- |
| Services, Appointment Status | Staff booking, public services, appointment editing and filtering. Built-in lifecycle states remain available. |
| Product Category, Units of Measurement | Inventory and product entry, catalog filtering and editing |
| Supplier Category | Supplier records |
| Customer Segment | Customer entry and CRM filtering |
| Employee Role, Departments | Employee forms and job-title access settings |
| Leave Type, Task Priority | Leave applications and task management |
| Payment Method, Tax | Billing, payment recording and applicable invoice calculations |
| Expense Category, Payment Method | Expense entry and reporting inputs |
| Birthday & Anniversary Wishes | Greeting templates. External delivery pending. |

Changing a category does not rewrite saved historical labels. Some forms retain default choices when no configured options exist. Unlinked manual invoice or procurement lines have no automatic stock effect. Deactivating services keeps older appointments intact.

### Storage and upgrade notes

- New or extended data includes user session versions, tenant staff access, service values, custom statuses, leave and payroll fields, customer segments, inventory units, linked order items, invoice receipts and stock-release state. Workspace files store metadata and binary content in MongoDB.
- Existing paid totals without receipt details display as legacy amounts. Reports use the invoice issue or creation date for those totals. Original payment timestamps cannot be recovered from aggregates.
- No destructive backfill was run. Review records missing employee IDs, duplicate names, old archive snapshots, previously cancelled invoices and unlinked stock lines on a backup copy. Ensure employee logins have matching active roster records. Check database indexes and permissions in staging.

### Executed checks

- Clean npm lockfile installs in disposable directories for root, backend and frontend passed. Node 24.18.0 was used.
- Frontend ESLint passed with zero reported errors or warnings. Vite production build passed. Main JS bundle was 375.86 kB, 118.88 kB compressed. Vite development server returned the page and transformed entry. The separate smoke harness emitted an option deprecation warning.
- Production entry point started on loopback with fresh MongoDB and returned a healthy /api/health response. SMTP was deliberately unavailable.
- Browser checks used a built frontend, real HTTP API and a disposable MongoDB process. Chrome visited 29 desktop paths including public booking and 10 mobile staff requests including an owner-only redirect. The suite checks page errors, HTTP failures, expected paths, body width, configured service autofill, appointment search, date and reset controls, CRM pagination, stock filters, payment methods, mobile menu and leave type.
- Final browser-enabled Node test run passed 11 of 11, comprising ten named workflow tests and their parent, with zero failures, cancellations or skips. Browser assertions run inside the parent. This is a functional regression suite, not a security certification.

### Still pending before public release

1. Validate legacy data on a restored staging copy. The legacy workspace deletion route validates database naming and ownership but separate database removal cannot guarantee erasure of all shared-collection records. Restrict the DELETE /api/auth/account endpoint at the deployment boundary until a complete retention and deletion process has been approved and tested.
2. Stress-test simultaneous payments, stock changes, master duplicates and bookings. Stock compensation spans multiple documents without a database-wide transaction. Concurrent requests can still contend for a slot. Public slots are fixed and business timezone handling needs review.
3. Complete independent authorization and dependency review, credential storage hardening, backup restoration and operational monitoring. Provider credentials stored in workspace configuration need managed encryption. Review legacy name and email assignment fallbacks. In-memory throttling needs a shared store for multiple instances.
4. Verify recovery, email receipts, payslips, greetings, bot linking, webhooks and external AI using approved test accounts. Employee AI supplies record summaries. Subscription checkout, gateway settlement, refunds and calendar synchronization are incomplete.
5. Finish manual acceptance testing of unexercised forms, accessibility, print and export fidelity, mobile owner screens, additional browsers and large datasets. Pagination currently operates on loaded records. Test the hosted configuration before inviting real businesses.
