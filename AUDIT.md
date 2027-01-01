# Business OS release audit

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
