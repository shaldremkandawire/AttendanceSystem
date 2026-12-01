# Nthawi Frontend Integration Progress (Phases 22.1–22.10)

**Frontend branch:** `integration/api-v1` (`C:\Users\LusperNando\Desktop\nthawi`)  
**Target backend contract:** Nthawi Backend `v0.1.0` (`docs/contracts/v1/source-release.txt`, commit `08f511f241fc210397912ac2c42440a6daf`)  
**Authoritative spec:** `docs/contracts/v1/openapi.v1.json`, `docs/contracts/v1/api-contract.md`, `docs/contracts/v1/api-types.ts`, `docs/contracts/v1/frontend-integration.md`

## Phase Completion Summary

| Phase | Scope | Status | Primary Implementation Files |
|---|---|---|---|
| **22.1** | Typed HTTP client, Error normalisation, Same-origin proxy, Disk/SW/cache safety | Complete | `lib/api/http.ts`, `lib/api/errors.ts`, `lib/api/client.ts`, `app/api/v1/[...path]/route.ts`, `public/sw.js` |
| **22.2** | Auth, email activation, recovery, invitations, HttpOnly session, RBAC | Complete | `lib/api/services/auth.ts`, `lib/api/session.tsx`, `lib/navigation.ts`, `components/account.tsx`, `components/shell.tsx`, `app/workspaces/page.tsx` |
| **22.3** | Organisations, switcher, settings, audit logs, plans, resumable onboarding | Complete | `lib/api/services/organisations.ts`, `components/plans-catalogue.tsx`, `components/workspace-admin.tsx`, `app/page.tsx`, `components/marketing.tsx` |
| **22.4** | Employees, invitations, activation links, workplaces, credentials, schedules | Complete | `lib/api/services/workforce.ts`, `lib/api/ephemeral-pins.ts`, `components/workforce.tsx`, `components/workforce-forms.tsx`, `components/workplace-location.tsx` |
| **22.5** | Clocking (QR/PIN), geofence GPS telemetry, receipts, timeout recovery, drafts | Complete | `lib/api/services/attendance.ts`, `lib/api/attendance.ts`, `lib/attendance/drafts.ts`, `components/clock.tsx`, `components/employee.tsx` |
| **22.6** | Employee & manager attendance corrections and review concurrency (`409`) | Complete | `lib/api/services/corrections.ts`, `components/corrections.tsx`, `components/employee.tsx` |
| **22.7** | Dashboard summaries, attendance/punctuality/hours reports, CSV & stored exports | Complete | `lib/api/services/reports.ts`, `components/attendance-data.tsx`, `components/trend.tsx` |
| **22.8** | Notifications inbox, read receipts, subscription limits & manual payments | Complete | `lib/api/services/operations.ts`, `components/workspace-admin.tsx`, `components/shell.tsx` |
| **22.9** | Platform admin directory, manual payment review, health, unsupported desk notice | Complete | `lib/api/services/platform.ts`, `components/platform.tsx`, `lib/api/live.ts` |
| **22.10** | Full-stack verification against Postgres/PostGIS + NestJS + Mailpit + Proxy | Complete | `tests/api-client.spec.ts`, `tests/workflows.spec.ts`, `tests/contract-v1-ui.spec.ts`, `tests/live-fullstack.spec.ts`, `playwright.live.config.ts` |

## Architecture & Security Highlights

1. **Same-Origin Proxy & Cookie Handling (`app/api/v1/[...path]/route.ts`)**
   - Enforces `dynamic = 'force-dynamic'` and Node runtime.
   - Restricts forwarded paths to the Contract v1 allowlist (`ALLOWED_ROUTE_PATTERNS`), rejecting path traversal (`..`, encoded `%2e`, backslashes) and unlisted upstream routes (e.g. `/api/v1/docs`) with JSON error envelopes and `Cache-Control: no-store`.
   - Validates `NTHAWI_API_ORIGIN`, caps request bodies at 64 KB (upstream enforces 32 KB), times out upstream requests at 25 seconds, disables automatic redirects (`redirect: 'manual'`), preserves multiple `Set-Cookie` headers via `getSetCookie()`, and forces `Cache-Control: no-store` / `Pragma: no-cache`.
   - Service worker (`public/sw.js`) explicitly bypasses `/api/v1/` routes so authenticated responses and workplace credentials never enter persistent browser caches.

2. **Session Lifecycle & Access Control (`lib/api/session.tsx`, `components/shell.tsx`, `lib/navigation.ts`)**
   - Explicit four-state session machine: `loading`, `authenticated`, `unauthenticated` (confirmed HTTP 401), and `unavailable` (5xx / network error — never treated as logout).
   - No session tokens or passwords stored in `localStorage` or `sessionStorage`. Only non-sensitive per-user `nthawi.selectedOrg:{userId}` preference is persisted and cleared cleanly alongside tenant-scoped SWR cache on org switch (`clearTenantCache()`) or logout (`clearCache()`).
   - Safe internal redirect filtering (`safeRedirectTarget`) rejects open redirects.
   - Route protection prevents protected dashboard, employee, and platform screens from mounting prior to session resolution.

3. **Ephemeral Credential Policy & Idempotency**
   - Ordinary `GET /workplaces` never receives plaintext PINs from the API; newly created or rotated 5-digit PINs are held strictly in memory (`lib/api/ephemeral-pins.ts`), hidden after reload/invalidation, and cleared on sign-out or org switch.
   - Attendance clock attempts reuse a stable per-attempt `clientRequestId` UUID and recover ambiguous timeout outcomes via `GET /organisations/{org}/attendance/attempts/by-request/{id}`. Non-idempotent mutations (`POST` corrections/invitations) never auto-retry.
   - Read-only idempotent `GET` queries in `useApiQuery` (`lib/api/hooks.ts`) perform at most one 350 ms retry strictly for transient `500 SERVER_ERROR` responses while surfacing `4xx`, `503`, and network errors immediately.

## Known Contract v1 & Frontend Limitations

- **Fixed organisation policy in Contract v1:** `PATCH /organisations/{org}` exposes `name`, `industry`, `contactEmail`, `timezone`; org-level `pinLength`, `allowPinEntry`, `minGpsAccuracyMeters`, and notification flags are fixed/read-only in live mode (`SettingsView`), with geofence and accuracy editable per workplace.
- **No `flexible` schedules or break deduction:** Live schedule forms restrict `flexible` to `false`. Backend attendance/report calculations sum `grossDurationSeconds` from completed shifts and do not subtract unpaid break durations.
- **Materialised shifts only:** Backend shift generation covers near-term dates (today +/- 1 day); historical date queries without materialised shifts omit unmaterialised past days.
- **Shared report schema & nullable percentages:** `reports/attendance`, `reports/punctuality`, and `reports/working-hours` return identical `DashboardTrendResponse` fields; `null` attendance/punctuality percentages render as `Unavailable`.
- **Plan/payment currency display:** Contract v1 returns whole MWK amounts (`monthlyPrice`, `amount`) with no currency-code field; UI labels values explicitly as MWK.
- **Stored CSV exports (`503` without object storage):** `POST /organisations/{org}/exports` requires configured S3-compatible `STORAGE_BUCKET`/`STORAGE_REGION` on the backend; otherwise it returns `503 UNAVAILABLE`, which is handled inline alongside direct CSV streaming (`GET /reports/export`).
- **Unsupported legacy platform features:** `supportTickets` and `supportAccess` have no Contract v1 backend endpoints; disabled in live mode via `notYetIntegrated` and surfaced clearly in `components/platform.tsx`.
- **Correction actor display & date checks:** Contract v1 v0.1.0 populates `CorrectionResponse.history[].actorName` with actor UUID (`requestedBy`/`reviewedBy`). Client forms enforce real calendar `YYYY-MM-DD` validation and 5–2000 character bounds.
- **Live platform-admin TOTP verification:** Backend platform-admin MFA accounts are provisioned out-of-band in `ws_admin_directory`; live verification tested non-admin 401/403 denial against Postgres/NestJS, while full `/platform/*` MFA flows ran against Contract v1 mocked API responses in `tests/contract-v1-ui.spec.ts`.
