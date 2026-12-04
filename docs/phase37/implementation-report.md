# Phase 37 frontend — staging verification

Branch: `release/phase37-frontend`. Base: frontend `v0.2.0-rc.1`, commit `1a51ea3cf325c57a009c2f31a7295dbb33beba64`. Publication target: `v0.2.0-rc.2`. The ordinary frontend and dedicated Super Admin process still use separate routes, session cookies and API audiences.

## Scope and contract

This is the **Phase 36-compatible** scope selected during implementation. CI pins `techpact-team/NthawiBackend` at `506a0677e169c2eb3497de92d9ae28601163d50e` (`v0.2.0-rc.1`). No verified Phase 37 backend ref was available from that repository. The regenerated OpenAPI document and generated TypeScript types matched the frontend snapshot byte for byte; the [source metadata](../contracts/v1/source-release.txt) records both SHA-256 hashes. Backend `contract:check` passed all six checks, covering 79 operations.

**Deferred:** employer-issued registration codes and QR, manual registration-code entry, expiry and reuse handling, cancellation/regeneration, and separate replacement-request/authorisation states. This contract also supplies neither approval date nor last successful verification date. Workplace QR/PIN remains a daily attendance feature, not an enrolment mechanism.

## Staging findings and changes

| Finding | Cause and correction |
|---|---|
| Sign-in and sign-up branding | The account column was centred but its fit-content `Brand` link was left aligned; the eyebrow repeated “Nthawi”. Both pages now centre the same SVG mark and live wordmark as one link, with space before the card and heading. |
| Attendance records | `DayTable` always allocated a column for originals even though the live records endpoint only returns effective events. Names were ordinary wrapping text. The register keeps effective check-in/out, and links to correction history, where original and proposed times are available. Employee history follows the same convention. The full name, date and times stay on one line inside a keyboard-focusable local scroller. |
| Attendance Security Review | Each review operation rendered a full text button in a wrapping row. On phones the row uses labelled 44px icon targets; desktop exposes text and native tooltips. Sensitive actions open confirmation dialogs. Writes have duplicate-click protection and success/error feedback. |
| Mobile headers, controls and preferences | Header actions inherited row wrapping inside a fixed-height bar. Long terms in the settings preference grid imposed intrinsic widths. Header text now yields to navigation controls; page actions stack, filter controls can shrink, and preference labels and values stack on narrow phones. No global clipping rule was introduced. |

## Employer and employee journeys

- **Employer:** Settings → Attendance security joins employee records with the live credential directory, including employees with no registration. Filter by employee, inspect registration date, status and backup classification, then approve, reject or revoke. Approval asks the reviewer to confirm physical identity verification. Self-review is unavailable. The server independently enforces owner permissions and review transitions.
- **Employee:** The time clock reads the organisation policy and the signed-in employee’s registrations. With secure attendance required, clock controls wait for an approved credential. Registration requests WebAuthn creation options and sends the native attestation to the API. Pending status refreshes automatically and on demand. An approved registration is account-level information; it does not identify the phone currently in use.
- **Replacement:** A lost or damaged authenticator can be replaced through a new employee registration, subject to independent approval. Approving it revokes the previously approved credential on the backend. A correction/credential exception remains a separate attendance review; it does not approve a device.
- **Daily use:** Workplace QR or PIN → bounded fresh GPS acquisition → backend challenge bound to action and request ID → native user verification → signed attendance request. The client checks GPS freshness again after the prompt. Only a server receipt displays success. When confirmation is lost, receipt recovery uses the original request ID. Pending receipt controls remain available even when the organisation requires a new registration.
- **Policy:** The owner can choose optional, approved credential required, or approved non-backup credential required. Synced passkeys are not evidence of one physical phone. A strict-policy conflict offers guidance without changing the policy.

## Files

- Branding and layout: `components/{brand,account}.tsx`, `app/nthawi.css`.
- Attendance records, workforce lists, registration, review and clock: `components/{attendance-data,attendance-security,workforce,employee,clock,work-ui}.tsx`.
- WebAuthn and feedback: `lib/attendance/{security,feedback}.ts`, `lib/api/errors.ts`.
- Contract provenance and CI: `docs/contracts/v1/source-release.txt`, `.github/workflows/frontend-container.yml`. `.dockerignore` excludes verification screenshots from the container build context.
- Verification: `playwright{,.live}.config.ts`, `tests/{phase37-ui,phase37-contract,phase37-contract-guard,contract-v1-ui,live-fullstack,admin-app,workflows}.spec.ts`, `tests/release-evidence.ts`.

## Screenshots

Chromium screenshots use disposable test records or preview data. They are not physical-device captures.

| View | Mobile (390px) | Desktop (1440px) |
|---|---|---|
| Sign-in | [Mobile](screenshots/sign-in-390.png) | [Desktop](screenshots/sign-in-1440.png) |
| Sign-up | [Mobile](screenshots/register-390.png) | [Desktop](screenshots/register-1440.png) |
| Attendance Records | [Mobile](screenshots/attendance-records-390.png) | [Desktop](screenshots/attendance-records-1440.png) |
| Employee registration | [Mobile](screenshots/employee-registration-390.png) | [Desktop](screenshots/employee-registration-1440.png) |
| Employer review | [Mobile](screenshots/employer-review-390.png) | [Desktop](screenshots/employer-review-1440.png) |

To reproduce the screenshots, set `NTHAWI_SCREENSHOT_DIR` when running the UI and live suites. The viewport matrix is 320, 360, 390, 414, 768, 1024 and 1440px.

## Local verification

| Check | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck`, `pnpm build` | Passed |
| `pnpm test` | 72 passed |
| `pnpm test:live` | 20 passed, 1 pre-existing skip (obsolete main-origin admin flow) |
| `pnpm test:admin` | 1 passed on the dedicated admin origin |
| Backend `contract:check` | 6 passed; generated schema and type hashes match |

The live suite includes both contract-response UI tests and an end-to-end test against an API image built from the pinned commit, with PostGIS and Mailpit. In the latter, Chromium CTAP2 virtual authenticators registered under the strict policy, obtained employer approval, signed a workplace QR check-in and PIN check-out, and exercised replacement and revocation. Dropping the checkout response after the server committed it recovered the receipt; the database contained exactly one attempt for that request ID. The API refused challenges for pending and revoked credentials.

## Remaining device verification

On staging HTTPS, test both an installed Android PWA and iOS Home Screen app with native platform authenticators. Check screen-lock prompts and cancellation, synced-passkey behaviour under the strict policy, in-person approval, a lost/unavailable authenticator and replacement on a second phone. Exercise camera permissions and workplace poster scanning, fresh GPS near a boundary, and receipt recovery after dropping connectivity during submission. Confirm that the previous credential cannot record either action after replacement. Verify mobile dialogs, focus, touch targets and horizontal table swiping on each device.

The remote publication workflow and physical-device checks are independent of local automated verification. No release tag or deployment is part of this branch.
