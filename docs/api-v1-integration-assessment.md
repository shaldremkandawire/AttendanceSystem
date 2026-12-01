# Phase 22.1 — API integration foundation

## Contract source

The inspected backend release is v0.1.0. The checked-in Contract v1 artifacts describe 68 operations and 63 schemas. `docs/contracts/v1/source-release.txt`, `openapi.v1.json`, `api-types.ts`, `api-contract.md`, `frontend-integration.md`, and `integration-checklist.md` are the integration authority; none were modified.

## Frontend architecture assessment

The app uses the Next.js App Router, React, TypeScript, SWR, and a Playwright workflow suite. The existing `lib/api/contract.ts` and `lib/domain/types.ts` are presentation-facing domain models. `lib/api/hooks.ts` centralizes SWR reads, mutation toasts, and in-memory cache invalidation. `lib/dev-fixtures/adapter.ts` and `seed.ts` provide the role-based preview used by the existing UI tests.

Before this phase, `lib/api/http.ts` mapped the UI model to paths such as `/session`, `/me/work`, `/me/attendance`, `/platform/tickets`, and `/platform/support-access`. Those paths and several request/response shapes do not exist in Contract v1. The old HTTP error parser also read a `fields` map, while v1 returns `{ success: false, error: { code, message }, message }` with no field map. That route adapter has been replaced by a generic transport. The UI-facing domain interface remains for the demo and staged module work.

Live mode now defaults to the typed Contract v1 client and never changes to fixtures after a request failure. Existing UI screens whose domain adapters have not yet been migrated report that state as unavailable. Fixtures load only when a non-production build explicitly sets `NEXT_PUBLIC_NTHAWI_DATA_MODE=demo`; Playwright sets that mode itself. The existing fixture store and workflow tests remain in place.

## API client and security foundation

`lib/api/http.ts` derives allowed paths, methods, path parameters, query parameters, JSON bodies, and successful response types from the supplied generated `paths` definitions. Call paths are relative to a configurable API base (`/api/v1` by default), so the prefix is added once. It supports same-origin and absolute local development URLs, query encoding, JSON, empty `200`/`202`/`204`, CSV `Blob` responses, caller cancellation, and a 20-second default timeout. Requests use `credentials: 'include'` and `cache: 'no-store'`; writes add `X-Nthawi-Request: 1`. It does not retry requests.

`ApiHttpError` carries the HTTP status and contract error code. It recognizes `400`, `401`, `403`, `404`, `409`, `413`, `429`, `500`, and `503`, validates the nested v1 envelope, and uses a safe status-based message when the envelope is absent. Network, timeout, cancellation, and malformed-success-response failures are distinct from HTTP failures. The existing fixture-only `ApiError.fields` is not read from HTTP responses.

The browser uses a same-origin `/api/v1` base by default. `app/api/v1/[...path]/route.ts` forwards the request cookie and the browser-provided `Origin` unchanged, preserves `Set-Cookie` (including the backend's `/api/v1` scope), and marks responses `no-store`. Configure the server-only `NTHAWI_API_ORIGIN` with an origin only. Direct local development can instead set `NEXT_PUBLIC_NTHAWI_API_BASE_URL=http://localhost:3001/api/v1`; the backend `APP_ORIGIN` must match the frontend origin.

No page-route middleware or SSR flow reads `ws_session`. The cookie is scoped to `/api/v1`, so page requests must not be treated as authenticated just because a browser has an API session. Client-side API requests send it automatically through `credentials: 'include'`. No JWT or browser-readable session token was added.

The service worker only caches its explicit public-asset allowlist and now bypasses `/api/v1` requests. API fetches and proxy responses are no-store. SWR retains query results only in memory and has an existing sign-out cache clear. The preview persona cookie and `sessionStorage` fixture store are used only by demo mode; offline attendance drafts store action/date/time data rather than API responses, coordinates, or credentials. Analytics receives no API payloads.

## Module-by-module integration gaps

| Module | Existing frontend surface | Contract v1 gap and next work |
|---|---|---|
| Authentication and account | `components/account.tsx`, `lib/api/contract.ts` session methods, demo persona switch | The old adapter used `/session`, `/registrations`, `/password-resets`, and `/activations`. V1 uses `/auth/login`, `/auth/me`, `/auth/register`, `/auth/forgot-password`, `/auth/reset-password`, `/auth/verify-email`, `/auth/logout`, and invitation routes. Registration/recovery return empty `202`, and login may require `otp`. Connect this module in Phase 22.2. |
| Organisation selection and setup | Workspace shell, onboarding and organisation domain types | Map to `GET /organisations`, `GET/PATCH /organisations/{org}`, and `GET/PATCH /organisations/{org}/onboarding`. V1 returns `WorkspaceDetailResponse`; current UI `Organisation` also has fixture-specific settings and does not mirror the wire model. |
| Workplaces, employees, schedules | `components/workforce*.tsx`, workspace admin forms and current domain inputs | Use the v1 organisation-scoped routes and generated input/response types. Status updates use the contract DTO, credential rotation has `qr`, `pin`, or `both`, and schedule deletion returns an empty `200`. Workplace credentials are sensitive and only appear in documented owner flows. |
| Attendance and clocking | `components/clock.tsx`, `lib/attendance/*`, employee routes | The old submission has lowercase actions, a flat credential string, `position.accuracyMeters`, `deviceTime`, and `capturedOffline`. V1 requires uppercase actions, a QR/PIN credential union, `location.accuracyMetres` and `capturedAt`, plus `clientRequestId`. V1 `success: false` is a business rejection inside HTTP `201`; it must not be converted into an HTTP error or successful clock event. |
| Corrections and review | `components/corrections.tsx`, correction domain types | Map current correction values and history to the v1 DTOs and `/organisations/{org}/corrections` routes. Correction creation is not idempotent; a timeout must not trigger an automatic replay. |
| Dashboards, attendance lists, reports, exports | `components/attendance-data.tsx`, dashboard and report views | V1 requires inclusive `from`/`to` dates for reports and attendance. Reports currently share daily-summary response shapes; report export is `text/csv`. Older UI expectations for net hours and historical absent rows are not available from this release. |
| Notifications | Workspace notifications and read state | Use `/organisations/{org}/notifications` and `POST /notifications/read`; the read action accepts UUIDs or `"all"` and returns empty `204`. |
| Plans, subscription, payments | Pricing and workspace/platform billing UI | V1 plan and payment responses omit a currency-code field; amounts are whole MWK. Payment submission records a manual reference and remains `awaiting_confirmation`; it is not a payment transfer. Map the current display model before connecting. |
| Platform administration | `components/platform.tsx`, platform routes and support UI | V1 includes organisation, payment, and health operations. The current UI also has support-ticket and support-access concepts for which this contract has no endpoints; leave those unavailable unless a later verified contract adds them. Platform access requires a session created with valid TOTP. |

No application module has been migrated to Contract v1 in this infrastructure phase. `getApiClient()` is the shared typed transport for the staged integrations; `getApi()` remains the demo-facing domain adapter and returns an explicit unavailable error in live mode.

## Environment and files

`.env.example` contains non-secret sample settings. Copy it to `.env.local` for the local preview, or set `NEXT_PUBLIC_NTHAWI_DATA_MODE=live` and configure the proxy/direct local API settings above. `next.config.mjs` allows Playwright to use an isolated output directory; `.gitignore` excludes it. The old `docs/api-contract.md` is marked as a historical UI model so it is not mistaken for the backend contract.

Modified files: `lib/api/http.ts`, `lib/api/errors.ts`, `lib/api/client.ts`, and `lib/api/attendance.ts` implement the transport, errors, source selection, and attendance receipt guard. `app/api/v1/[...path]/route.ts` implements the proxy. `.env.example`, `.gitignore`, `README.md`, `next.config.mjs`, `playwright.config.ts`, and `eslint.config.mjs` cover configuration and tooling. `components/account.tsx`, `lib/dev-fixtures/persona.ts`, and `public/sw.js` keep fixtures isolated and API data out of persistent caches. `components/marketing.tsx` updates the tour video's accessible name without changing its visible presentation. `tests/api-client.spec.ts` adds transport tests. `docs/api-contract.md` and this assessment document clarify the legacy UI model and the v1 integration gaps.

## Validation and outstanding blockers

- `corepack pnpm typecheck` — passed after the final code changes.
- `corepack pnpm lint` — passed with no errors or warnings after ignoring the isolated test build directory.
- `tests/api-client.spec.ts` — 20 passed, covering URL construction, methods/headers, credentials, JSON and empty responses, CSV, all required HTTP error statuses, network/timeouts/cancellation, no write retries, and attendance business rejection discrimination.
- Full Playwright workflow suite — 30 passed, 1 failed on an outdated expected accessible name for the tour video. The video label was corrected without changing visible UI, and the failed workflow passed when rerun by itself. The full suite was not rerun after that correction because the isolated Next test cache exhausted available disk space.
- Production build — not run. The test run left less than 10 MB free on `C:`. A recursive cleanup of the generated `.next-playwright` directory was rejected by command policy, so the build was not attempted and the directory was left untouched.

The typed transport, proxy, environment separation, and tests are ready to start Phase 22.2. The sign-in and account screens still need their Contract v1 adapter and session lifecycle implementation in that phase. The verification blockers are restoring disk space before the production build and a final full Playwright rerun.
