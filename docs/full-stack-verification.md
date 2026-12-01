# Nthawi Full-Stack Verification Report

**Date:** 2026-12-01  
**Frontend:** `C:\Users\LusperNando\Desktop\nthawi` (branch `integration/api-v1`)  
**Backend:** `C:\Users\LusperNando\Projects\NthawiBackend\backend` (`v0.1.0`, Postgres 16 + PostGIS 3.5 + Mailpit `v1.27.8`)

## 1. Environment Configuration (Names Only)

- Frontend `.env.local` (gitignored):
  - `NEXT_PUBLIC_NTHAWI_DATA_MODE=live`
  - `NEXT_PUBLIC_NTHAWI_API_BASE_URL=/api/v1`
  - `NTHAWI_API_ORIGIN=http://localhost:3001`
- Local backend runtime bindings observed:
  - Backend HTTP port `3001`, PostgreSQL `55432`, Mailpit SMTP `51025` / UI `58025` (bound to `127.0.0.1` in Docker Compose; local Windows `node dist/main.js` requires `127.0.0.1` in `SMTP_URL`/`DATABASE_URL` env bindings to avoid Windows IPv6 `::1` `ECONNREFUSED` on Mailpit SMTP and `2000ms` Happy Eyeballs transaction pool stalls).

## 2. Static, Unit & Demo-Mode Verification

1. **Type generation, TypeScript & ESLint:**
   - Command: `corepack pnpm exec next typegen; corepack pnpm typecheck; corepack pnpm lint`
   - Outcome: **Passed (exit code 0, 0 errors, 0 warnings)**
2. **Production Live-Mode Build:**
   - Command: `corepack pnpm build` (`- Environments: .env.local`, live mode)
   - Outcome: **Passed (exit code 0)**
3. **API Client, Proxy Security & Demo Workflow Playwright Suite:**
   - Command: `corepack pnpm test -- --reporter=list` (`NEXT_PUBLIC_NTHAWI_DATA_MODE=demo`)
   - Outcome: **36 passed / 36 total (2.6m)**
     - `tests/api-client.spec.ts`: **25 passed** (URL building, credentials/`X-Nthawi-Request: 1`, empty `200`/`202`/`204`, CSV blobs, status/envelope mapping `400/401/403/404/409/413/429/500/503`, timeouts, non-idempotent write non-retry, attendance business-rejection `201`, proxy allowlist/traversal/`no-store`/`Set-Cookie` preservation, `safeRedirectTarget`, error classifiers, `ephemeral-pins` memory store).
     - `tests/workflows.spec.ts`: **11 passed** (grace period/overnight/CSV escaping, 360px/1440px responsive entry points, owner workflows & resumable onboarding, tour video playback & captions at 360px, keyboard command shortcuts, invite + export, supervisor scope, employee PIN geofence, offline draft + correction review, platform manual billing review, QR camera decode).

## 3. Contract v1 UI & Live Full-Stack Verification (`test:live`)

- **Command:** `corepack pnpm test:live -- --reporter=list` (`playwright.live.config.ts` running production `next start` at `http://localhost:3000`)
- **Outcome:** **4 passed / 4 total (44.2s)**

### A. Real Live Stack Coverage (`tests/live-fullstack.spec.ts` — passed against Postgres/NestJS/Mailpit)

1. **Public Plans & PWA / Cache Isolation:**
   - Verified `/pricing` displays live backend catalogue (`Micro`, `MK5,000`).
   - Verified `GET /manifest.webmanifest` (`200`, `short_name: "Nthawi"`) and `GET /sw.js` (`200`, excludes `/api/v1/`).
2. **Registration, Mailpit Delivery, Activation & Session Security:**
   - Registered new owner via `/register` (`POST /auth/register` `202`), verified `GET /api/v1/auth/me` remains `401` before activation.
   - Polled live Mailpit (`http://localhost:58025`) for `/activate` link, activated with password verification (`204`), and verified consumed token reuse fails with inline error alert.
   - Signed in (`POST /auth/login` `200`) and verified `ws_session` is invisible to `document.cookie`, `localStorage`, and `sessionStorage`.
   - Verified non-admin user accessing `/platform/organisations` receives access restricted (`403`).
3. **Resumable Onboarding, Workplaces, PIN Policy & Schedules:**
   - Created `Main Gate` workplace, reloaded browser, confirmed server resumed at `Working hours` (`All-week Day Shift`), reloaded again, confirmed server resumed at `Employees` setup, invited `Thandiwe Phiri`, confirmed live PNG QR data URL rendered (`data:image/png`), and completed onboarding (`PATCH /onboarding` -> `done`).
   - Created `Kanengo Annex`, inspected `Main Gate`, confirmed ordinary `GET` hides PIN (`Workplace PIN is hidden after creation`), rotated PIN (`POST .../credentials/pin`), and captured fresh 5-digit PIN from immediate response.
   - Created supervisor `Kondwani Nyirenda` scoped to `Main Gate`.
4. **Employee Mobile Flows (390x844), Camera QR & Geofence PIN Clocking, Offline Draft & Corrections:**
   - Retrieved Mailpit `/invitation` link for employee, accepted invitation, signed in to `/employee/home` with zero horizontal overflow at 390px, and verified `/workspace/{slug}/dashboard` returns restricted access (`403`).
   - Verified out-of-boundary PIN check-in at `(0, 0)` returns HTTP `201` business rejection (`outside the workplace boundary`).
   - Emulated camera stream inside boundary `(-13.98312, 33.77418, accuracy 8)` scanning real `Main Gate` QR PNG poster -> `Check-in recorded`; verified inside-boundary PIN clock-out -> `Check-out recorded` with `Gross elapsed hours:`.
   - Verified offline localStorage draft contains neither PIN nor coordinates.
   - Submitted attendance correction (`incorrect_record`) and confirmed visibility under expanded history request card.
5. **Supervisor Scope & Review:**
   - Accepted Mailpit supervisor invitation, verified `/workspace/{slug}` shows `Supervisor overview`, hides `Kanengo Annex` from workplace filter, blocks `/settings` (`Access is restricted`), and approves employee correction (`Approved`).
6. **Owner Reports, Exports, Audit, Notifications & Payments:**
   - Downloaded live CSV via `Direct CSV download ↓` (`attendance.csv`), triggered `Create stored export` handling `503` cleanly without S3 bucket configured, opened `Notifications` and `Settings` audit log (`workplace.created`), and submitted manual payment reference (`REF-...` -> `Awaiting confirmation`).
7. **Account Recovery, Profile Edit & Deactivation:**
   - Triggered `/forgot-password`, followed Mailpit `/reset-password` link, changed password (`newEmpPassword`), signed in, updated profile phone via `/employee/profile`, completed checkbox + password-confirmed account deactivation (`POST /auth/deactivate`), and confirmed redirect to `/sign-in` + `GET /api/v1/auth/me` returning `401`.

### B. Contract v1 Mocked Verification (`tests/contract-v1-ui.spec.ts` — 3 passed)

- **`session provider distinguishes confirmed 401 from 503 service unavailable`:** Verified `/auth/me` `401` renders unauthenticated `/sign-in` while `503` shows `Service unavailable` without misclassifying as logout.
- **`platform admin TOTP sign-in, payment review, health, and unavailable support desk`:** Because backend platform-admin `otp` accounts are provisioned out-of-band in `ws_admin_directory`, verified 6-digit `otp` login flow, `/platform/dashboard`, `/platform/payments` confirmation, and live-mode unavailable notices for unsupported support tickets/access endpoints against Contract v1 mocked payloads.
- **`attendance receipt recovery after timeout, REVIEW_REQUIRED UI, and stored export flow`:** Simulated ambiguous network abort on `POST /attendance/attempts` recovering the receipt cleanly via single `GET .../by-request/{id}`, `REVIEW_REQUIRED` alert banner without retry duplication, and mocked `POST /exports` -> `GET /exports/{id}` pre-signed URL retrieval.

### C. Direct Live HTTP / CORS Security Checks (`curl.exe` against `http://localhost:3001/api/v1` and `/api/v1` proxy)

- `GET /api/v1/health/ready`: `200 OK {"status":"ok"}`, `Cache-Control: no-store`.
- `GET /api/v1/docs` via Next proxy: `404` JSON error, `Cache-Control: no-store`.
- `GET /api/v1/organisations/%2e%2e/docs` via Next proxy: `404`.
- `POST /api/v1/auth/login` directly to backend without `X-Nthawi-Request: 1` (even with allowed `Origin: http://localhost:3000`): `403 FORBIDDEN`.
- `POST /api/v1/auth/login` with disallowed `Origin: https://evil.example`: `403 FORBIDDEN`.
- `GET /api/v1/plans` with `Origin: http://localhost:3000`: `200 OK`, `Access-Control-Allow-Origin: http://localhost:3000`, `Access-Control-Allow-Credentials: true`, `Cache-Control: no-store`.

## 4. Production & Pilot Readiness Assessment

- **Local Development / Pilot Readiness:** **Ready**, conditional on infrastructure configuration:
  1. Ensure `NTHAWI_API_ORIGIN`, `NEXT_PUBLIC_NTHAWI_DATA_MODE=live`, and `NEXT_PUBLIC_NTHAWI_API_BASE_URL=/api/v1` are configured on Next.js server environments, and backend `APP_ORIGIN` matches the browser HTTPS origin.
  2. Configure S3-compatible object storage (`STORAGE_BUCKET`, `STORAGE_REGION`, etc.) on the backend if owner stored exports (`POST /exports`) are required in pilot; direct streaming CSV (`GET /reports/export`) works without object storage.
  3. On Windows / IPv4-bound local Docker stacks, bind `SMTP_URL` and `DATABASE_URL` hostnames to explicit IPv4 (`127.0.0.1`) rather than `localhost` to prevent `::1` connection failures.
  4. Platform administrators require TOTP provisioning via the backend administrative directory CLI (`provision-admin`); before enabling platform admin UI workflows in production, perform an end-to-end smoke login with a real provisioned TOTP secret.
