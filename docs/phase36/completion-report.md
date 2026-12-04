# Phase 36 — frontend refinement completion report

Date: 2026-12-04. Scope: frontend, PWA, proxy and contract synchronisation only. No DNS, deployment, push, merge or tag operations were performed.

## Root causes

1. **Date wrapping and inconsistent timezones.** Tables rendered raw ISO strings without `white-space: nowrap`; several views used `slice(0, 10)` or `toLocaleString()` in the browser's timezone instead of the organisation timezone. Timestamps and date-only values were not distinguished.
2. **Stale employee PWA data.** SWR keys were scoped by organisation slug rather than authenticated user/employee, focus and reconnect revalidation were disabled, and account switches did not always clear tenant caches, organisation preferences or offline drafts. The UI also fell back to a development timezone before the organisation query loaded.
3. **`Unavailable 0h 00m`.** Report metrics called `formatDuration(0)` even when no completed checkout existed, and null rates were rendered as the word `Unavailable`.
4. **Fabricated/default operational values.** Fallback employee names, default timezone and placeholder labels could appear before or instead of authoritative responses. The demo adapter was correctly production-gated, but the boundary between loading, empty, zero and unavailable states was not consistently represented.
5. **Employee Profile carried extra dashboards.** The tab rendered the full account security panel and the shell exposed manager/organisation links in the employee top bar. Offline sign-out could imply server-side revocation.
6. **Admin MFA leaked into ordinary sign-in.** The ordinary account form rendered a platform-admin authenticator field. There was no separate audience, cookie or route boundary in the frontend.
7. **Weak previous-page navigation.** Public account pages had no consistent Back to home control; onboarding had no previous-step action.
8. **No WebAuthn attendance UI.** The backend added an employer-approved personal credential policy, separate admin auth and challenge-bound attendance assertions, but the frontend still used only QR/PIN plus GPS.
9. **Generic error handling.** Raw backend messages could reach the UI; network failures were always called "offline"; there were no branded recovery pages, deadlines or contextual loading copy.
10. **Cache/version skew risk.** The service worker used a v4 public cache and had no protection against refreshing while an attendance receipt was unresolved. The checked-in API contract described 68 operations while the backend source produced 79.

## Implemented improvements

- Dates render inside `<time dateTime>` elements with non-breaking spaces, nowrap styling and horizontal table scrolling; all formatting uses `lib/time.ts` and the organisation timezone. Date-only and timestamp values are kept distinct.
- PWA queries are scoped by authenticated user (`QueryIdentity`), refresh on focus and reconnect, invalidate after sign-in/check-in/check-out/correction, and clear on logout or account change. No production fixture fallback remains.
- Reports show a dash for unavailable rates and omit gross-hours metrics until at least one completed checkout exists; genuine zero-minute checkouts still render `0h 00m`.
- Empty, loading, unavailable, network-failure and authentication-failure states are explicit. No fabricated employees, statistics, notifications or profile values are shown.
- Employee Profile contains only Sign out; manager/admin links and the account security panel were removed from that tab. Offline sign-out sets a local-only flag and states that server revocation is unconfirmed.
- Ordinary sign-in has no authenticator field. A separate `NTHAWI_APP_AREA=admin` process serves `/admin/sign-in`, mandatory TOTP, `/platform/auth/*`, isolated session restoration and secure sign-out. Ordinary and admin proxy paths are mutually restricted and admin origin is validated by the backend contract.
- Back to home appears on public account pages; sign-in/recovery links use a back arrow; onboarding has previous/next step controls with a safe internal fallback.
- Native WebAuthn registration and per-attempt assertion are wired to the backend credential endpoints, with pending/approved/revoked/replacement states, unsupported-device recovery, employer policy/review/fraud indicators and truthful "cannot prove physical identity" copy. Existing QR, PIN, GPS, receipt recovery and offline correction drafts remain intact. Verification happens before GPS acquisition so evidence does not expire during the authenticator prompt.
- Branded `Loading` (logo with subtle spinner, 5s contextual copy, 30s deadline, reduced motion) and `Recovery` components cover startup, navigation, data loads, verification, network failures and global/page errors. Background refresh failures show a lightweight toast instead of replacing the page.
- Service worker cache advanced to `nthawi-public-v5`, still caches only public assets, bypasses all API responses, blocks refresh while a receipt is unresolved, and the offline page now offers Try again, Go back and status-aware messaging. A client revision header rejects incompatible writes after a stale deployment.
- Contract artifacts were regenerated from the backend source and checked with SHA-256; all new request/response types come from the generated `api-types.ts`.

## Files changed

- **Application/routes:** `proxy.ts`, `app/[account]/page.tsx`, `app/admin/sign-in/page.tsx`, `app/loading.tsx`, `app/error.tsx`, `app/global-error.tsx`, `app/layout.tsx`, `app/workspaces/page.tsx`, `app/workspace/[slug]/[...section]/page.tsx`.
- **Components:** `components/account.tsx`, `components/attendance-data.tsx`, `components/attendance-security.tsx`, `components/clock.tsx`, `components/connectivity.tsx`, `components/corrections.tsx`, `components/employee.tsx`, `components/platform.tsx`, `components/recovery.tsx`, `components/shell.tsx`, `components/work-ui.tsx`, `components/workforce.tsx`, `components/workforce-forms.tsx`, `components/workplace-location.tsx`, `components/workspace-admin.tsx`.
- **API/security/lib:** `app/api/v1/[...path]/route.ts`, `lib/api/{client,errors,hooks,http,session}.ts(x)`, `lib/api/revision.ts`, `lib/api/services/{attendance,auth,organisations,workforce}.ts`, `lib/attendance/{feedback,security,drafts,logic}.ts`, `lib/domain/types.ts`, `lib/time.ts`, `lib/config/map.ts`, `lib/geo.ts`.
- **PWA/public/styles:** `public/sw.js`, `public/offline.html`, `app/nthawi.css`, `app/manifest.ts`.
- **Contract/docs:** `docs/contracts/v1/{openapi.v1.json,api-types.ts,source-release.txt,api-contract.md,frontend-integration.md}`, `docs/admin-subdomain.md`, `docs/frontend-production.md`, `README.md`, `.env.example`, `Dockerfile`, `.dockerignore`.
- **Tests/config:** `tests/{api-client,contract-v1-ui,live-fullstack,precision-location,workflows,admin-app}.spec.ts`, `playwright.config.ts`, `playwright.live.config.ts`, `playwright.admin.config.ts`, `scripts/start-standalone.mjs`, `package.json`.

## Before-and-after screenshots

| View | Before | After |
|---|---|---|
| Ordinary sign-in | [Before](sign-in-before.png) — platform-admin authenticator field present | [After](sign-in-after.png) — no authenticator field, Back to home present |
| Employee Profile | Not captured before | [After](employee-profile-after.png) — only Sign out |
| Employee history | Not captured before | [After](employee-history-after.png) — dates on one line |
| Super Admin sign-in | Not available before | [After](admin-sign-in-after.png) — mandatory authenticator, dedicated origin |

Screenshots were captured in headless Chromium at 420 px width. They are not physical-device evidence.

## Backend contract compatibility

- Source: backend `feat/backend-reliability` worktree at `38303c5f87ba85959b33f05c7b2585ca04ed70`, regenerated with `pnpm openapi`.
- 79 operations; `contract:check`: **6/6 passed**.
- OpenAPI SHA-256: `780bc712bd38c9f9a75efc480955191cb4d8de5e1cf458d1d50595eff283bdf6`.
- Generated types SHA-256: `6bcb02d7f1906e7fe96a1aeb6f6b75dfd37eb81a50adea20175da7c2841b3059`.
- New endpoints used: `/platform/auth/{login,me,logout}` and `/organisations/{org}/attendance/security/*`. No invented paths or payload fields.
- The live backend image was rebuilt from the current worktree so the newly registered attendance-security controller was present; the earlier image predated that registration and returned 404 for the credential endpoints.

## Actual test results

| Check | Result |
|---|---|
| `npm run lint` | Passed, 0 errors/warnings |
| `npm run typecheck` | Passed |
| `npm test` (Playwright, 64 tests) | **64 passed** |
| `npm run test:admin` | **1 passed** |
| `npx playwright test -c playwright.live.config.ts` | **10 passed, 1 skipped** (obsolete main-origin admin test) |
| Backend `contract:check` | **6 passed** |
| Docker `--platform linux/amd64` build | Passed (`nth36-ui-web-final`) |

The live frontend was built locally with `NEXT_PUBLIC_MAP_STYLE_URL` pointing at OpenFreeMap so the existing map-canvas assertion could run. The committed Dockerfile build has no provider configured and exercises the no-tile fallback.

Live run used an isolated backend database, Mailpit and a separate frontend process with real backend records. One obsolete test remains skipped by design because it describes the removed main-origin platform sign-in.

## PWA and security verification

- Production service worker cache contains only `/offline.html`, `/nthawi.svg` and the two icons; no `/api/v1/` responses are cached.
- Waiting worker offers a manual refresh; unresolved attendance receipts disable refresh.
- Installed PWA and ordinary browser share the same backend session and data source; no production fixture adapter is reachable.
- Session cookies are HttpOnly and absent from local/session storage; admin cookie is scoped to `/api/v1/platform`.
- Ordinary origin rejects `/admin/*` and `/platform/*`; admin origin rejects ordinary routes and untrusted `Origin` headers.
- Attendance credentials are registered through native WebAuthn with user verification; no fingerprint uploads, facial images or custom biometric collection exist.
- Offline drafts contain only date, time and action — no coordinates, PINs, QR tokens or WebAuthn material.

## Limitations and deployment requirements

- No physical Android or iOS device was used. Responsive behaviour was verified in emulated headless Chromium viewports only.
- Production maps require a licensed `NEXT_PUBLIC_MAP_STYLE_URL`; without it the coordinate preview and OpenStreetMap link are used.
- `ADMIN_ORIGIN`, `NTHAWI_APP_AREA` and reverse-proxy routing for `admin.nthawi.tech` must be configured by the infrastructure owner. DNS was not changed.
- Stored CSV exports still require backend object storage; support-desk tickets remain outside Contract v1 and show an explicit unavailable state.
- `required_non_backup` rejects backup-eligible credentials; unsupported devices must use an employer-reviewed attendance exception.
- TOTP enrollment and physical security-key behaviour were verified only through mocked contract tests and the backend contract, not with a physical authenticator or security key.
