# Integration contract

> **Historical UI model, superseded for backend integration.** The authoritative wire contract is [Contract v1](contracts/v1/api-contract.md). This file describes the pre-v1 UI domain model and fixture behavior; `lib/api/http.ts` is now a generic typed transport, not the old route-by-route adapter described below.

This document is retained as a reference for the pre-v1 UI model and mock adapter only. The live HTTP transport is defined by `docs/contracts/v1/openapi.v1.json` and `docs/contracts/v1/api-types.ts`; configure it using the variables in `.env.example`. The `lib/api/contract.ts` domain interface remains for the current UI fixtures until each module is migrated.

| Resource under base URL | Reads and writes |
|---|---|
| `/session`, `/registrations`, `/activations`, `/password-resets`, `/invitations/:token`, `/me` | Read session, sign in/out, register, activate, reset, accept invitation, update own profile. Invalid session returns 401. Registration returns `{organisationSlug}`; establish an owner session before onboarding. |
| `/plans` | Authoritative plan catalogue, including allowance and MK monthly amount. Public published defaults are centralised in `lib/config/plans.ts`. |
| `/organisations/:slug`, `…/onboarding` | Read organisation, patch settings/details and persist setup step. Resume from server state. |
| `…/employees`, `…/workplaces`, `…/schedules` | List/create/update; employee access and invitations, credential rotation and schedule deletion have explicit operations. Preserve old attendance. Redact credentials except for owners. |
| `…/attendance`, `…/attendance-attempts`, `…/corrections` | Inclusive `from`/`to` local dates; review pending corrections with a decision and optional note. Return history and original-value snapshots. |
| `…/notifications`, `…/subscription`, `…/payments` | Role-scoped notifications/read state, subscription and manual payment references. Submission means **awaiting confirmation**. |
| `/me/work`, `/me/attendance`, `/me/corrections` | Derive employee and organisation from session. Attendance submission includes action, method, credential, device reading and device time. Return `AttendanceResult`; a rejected attempt is not a successful clock event. |
| `/platform/organisations`, `/platform/payments`, `/platform/tickets`, `/platform/support-access`, `/platform/health` | Platform-only register and actions, manual settlement, support review and expiry-bound grants, actual service health. |

**Responses:** JSON for reads/returned entities, 204 for no-content writes. Expected error shape: `{message?: string, fields?: Record<string,string>}` with a meaningful HTTP status. `message` and field messages must be safe end-user copy. No stack traces, database errors, or authentication secrets. The client maps network/timeout errors to plain language. Do not silently fall back to samples.

## Attendance and audit assumptions

- Store UTC instants; a shift belongs to its start date in the organisation’s IANA timezone. An overnight end is on the next day. A late arrival is after start plus grace. Without a check-in a person is overdue during the shift, absent only after it ends.
- Record-based history uses snapshotted shift times. Expected days with no record use the currently assigned schedule. A production service needs effective-dated roster history for historical absences following reassignments.
- Completed hours deduct the scheduled unpaid break only when gross duration exceeds five hours. Running shifts show elapsed time, missing check-outs have no completed duration. An open shift becomes a missing check-out 90 minutes after scheduled end. Summary totals count completed hours only.
- Validate active membership, assigned workplace, credential, GPS accuracy, boundary and action ordering on the server. Use server time for confirmed events. Browser geolocation is evidence, not proof against spoofing. Apply per-identity PIN limits and enforce organisation/employee/shift uniqueness transactionally.
- A disconnected, already-open clock can save a review draft containing only action and device time under the signed-in employee/organisation. No QR, PIN or coordinates are stored. Reconnect and choose **Send for review**; this creates a correction, never a verified event. On an ambiguous online timeout, inspect history before retrying. Reloading offline shows a generic fallback, not confidential cached shifts.
- Successful review must atomically preserve the original, append the reviewer/time/note and update the record. Reject repeated decisions. Servers should deduplicate retried writes (attendance, corrections, payments, invitations) and enforce assignment, plan allowance, date validity and cross-tenant constraints on every operation.

## Unconnected services and operating limits

This repository contains **interfaces, adapters and a development preview**, not a deployable workforce database. Real authentication/expiry, invitation delivery, password reset, durable setup, rate limiting, credential storage, verification, subscription renewals, access audits and notification delivery require an external implementation of the contract. Manual payment confirmation does not initiate a transfer. There is no PayChangu integration. A platform access request requires the service’s independent authorisation policy; the UI does not implement impersonation.

The preview uses fictional records in one tab, a sample role selector and simulated service responses. Its “verified” results demonstrate the UI and are not real server attestations. Sample records reset with a new tab/day. Live attendance refreshes roughly every minute while visible; no push transport is assumed. The SW caches only public fallback assets. Deploy service-worker updates and maps over HTTPS; map attribution and commercial usage are the operator’s responsibility.
