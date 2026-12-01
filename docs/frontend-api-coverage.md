# Nthawi Frontend API Coverage (Contract v1)

This matrix maps all 68 REST endpoints declared in `docs/contracts/v1/api-contract.md` and `docs/contracts/v1/openapi.v1.json` (prefix `/api/v1`) to the frontend service layer (`lib/api/services/*`), UI modules, and proxy allowlist (`app/api/v1/[...path]/route.ts`).

## 1. Health & Authentication (13 endpoints)

| Method | Path | Service / Adapter Method | UI / Runtime Consumer |
|---|---|---|---|
| `GET` | `/health/live` | Proxy allowlist | Liveness check via `/api/v1/health/live` |
| `GET` | `/health/ready` | Proxy allowlist | Readiness probe (`200` / `503`) |
| `POST` | `/auth/register` | `authService.register` | `Account` (`app/[account]/page.tsx`, `/register`) |
| `POST` | `/auth/login` | `authService.signIn` | `Account` (`/sign-in`, supports 6-digit TOTP `otp`) |
| `GET` | `/auth/me` | `authService.getSession` | `SessionProvider` (`lib/api/session.tsx`), `Shell` |
| `PATCH` | `/auth/me` | `authService.updateProfile` | `AccountSecurityPanel` (`Settings` & `/employee/profile`) |
| `POST` | `/auth/logout` | `authService.signOut` | `SignOut`, `Shell` account menu |
| `POST` | `/auth/deactivate` | `authService.deactivateAccount` | `AccountSecurityPanel` deactivation modal |
| `POST` | `/auth/forgot-password` | `authService.forgotPassword` | `Account` (`/forgot-password`) |
| `POST` | `/auth/reset-password` | `authService.resetPassword` | `Account` (`/reset-password`) |
| `POST` | `/auth/verify-email` | `authService.verifyEmail` | `Account` (`/activate`) |
| `POST` | `/auth/invitation` | `authService.previewInvitation` | `Account` (`/invitation`) |
| `POST` | `/auth/accept-invitation` | `authService.acceptInvitation` | `Account` (`/invitation`) |

## 2. Organisations, Setup & Plans (8 endpoints)

| Method | Path | Service / Adapter Method | UI / Runtime Consumer |
|---|---|---|---|
| `GET` | `/organisations` | `organisationsService.listOrganisations` | `WorkspacesPage` (`/workspaces`), org switcher |
| `POST` | `/organisations` | `organisationsService.createOrganisation` | `WorkspacesPage` (`/workspaces`) |
| `GET` | `/organisations/{org}` | `organisationsService.getOrganisation` | `Shell`, `SettingsView`, `Onboarding` |
| `PATCH` | `/organisations/{org}` | `organisationsService.updateOrganisation` | `SettingsView`, `Onboarding` Step 1 details |
| `GET` | `/organisations/{org}/onboarding` | `organisationsService.getOnboarding` | `Onboarding` (`/workspace/{slug}/onboarding`) |
| `PATCH` | `/organisations/{org}/onboarding` | `organisationsService.setOnboardingStep` | `Onboarding` step progression & completion |
| `GET` | `/organisations/{org}/audit-logs` | `organisationsService.listAuditLogs` | `SettingsView` owner audit log panel (max 100) |
| `GET` | `/plans` | `organisationsService.listPlans` | Landing `/`, `/pricing` (`LiveComparingPlans`), `SubscriptionView` |

## 3. Workplaces, Employees & Schedules (16 endpoints)

| Method | Path | Service / Adapter Method | UI / Runtime Consumer |
|---|---|---|---|
| `GET` | `/organisations/{org}/workplaces` | `workforceService.listWorkplaces` | `WorkplacesList`, `WorkplaceDetail`, `EmployeesList`, `Onboarding` |
| `POST` | `/organisations/{org}/workplaces` | `workforceService.createWorkplace` | `WorkplaceForm`, `Onboarding` |
| `GET` | `/organisations/{org}/workplaces/{id}` | `workforceService.getWorkplace` (plus list fallback in hooks) | Available on `NthawiApi.getWorkplace` |
| `PUT` | `/organisations/{org}/workplaces/{id}` | `workforceService.updateWorkplace` | `WorkplaceDetail` edit modal |
| `POST` | `/organisations/{org}/workplaces/{id}/credentials/{kind}` | `workforceService.regenerateWorkplaceCredential` | `Poster` QR/PIN/both rotation |
| `GET` | `/organisations/{org}/employees` | `workforceService.listEmployees` | `EmployeesList`, `EmployeeDetail`, `LiveAttendanceView`, `Onboarding` |
| `POST` | `/organisations/{org}/employees` | `workforceService.createEmployee` | `EmployeeForm`, `Onboarding` |
| `GET` | `/organisations/{org}/employees/{id}` | `workforceService.getEmployee` | Available on `NthawiApi.getEmployee` |
| `PUT` | `/organisations/{org}/employees/{id}` | `workforceService.updateEmployee` | `EmployeeDetail` edit modal |
| `PATCH` | `/organisations/{org}/employees/{id}/status` | `workforceService.setEmployeeActive` | `EmployeeDetail` deactivate / reactivate |
| `POST` | `/organisations/{org}/employees/{id}/invitation` | `workforceService.resendInvitation` | `EmployeeDetail` confirmable invite resend |
| `POST` | `/organisations/{org}/employees/{id}/activation-link` | `workforceService.createEmployeeActivationLink` | `EmployeeDetail` `ShareActivationLink` (48h link) |
| `GET` | `/organisations/{org}/schedules` | `workforceService.listSchedules` | `SchedulesList`, `EmployeeForm`, `Onboarding` |
| `POST` | `/organisations/{org}/schedules` | `workforceService.createSchedule` | `ScheduleForm`, `Onboarding` |
| `PUT` | `/organisations/{org}/schedules/{id}` | `workforceService.updateSchedule` | `SchedulesList` edit modal |
| `DELETE` | `/organisations/{org}/schedules/{id}` | `workforceService.deleteSchedule` | `SchedulesList` archive action (`200` empty, `409` on assigned schedule) |

## 4. Attendance, Attempts & Corrections (14 endpoints)

| Method | Path | Service / Adapter Method | UI / Runtime Consumer |
|---|---|---|---|
| `POST` | `/organisations/{org}/attendance/attempts` | `attendanceService.submitAttendance` | `Clock` (`/employee/clock`, QR scan & 5-digit PIN) |
| `GET` | `/organisations/{org}/attendance/attempts/by-request/{id}` | `attendanceService.getAttendanceReceiptByRequest` | `Clock` ambiguous-timeout receipt recovery |
| `GET` | `/organisations/{org}/attendance/attempts/{id}` | Proxy allowlist | Server allowlisted direct attempt lookup |
| `GET` | `/organisations/{org}/attendance/me/today` | `attendanceService.getMyWorkContext` | `EmployeeHome`, `Clock`, `History`, `Profile`, `Schedule` |
| `GET` | `/organisations/{org}/attendance/me/history` | `attendanceService.listMyAttendance` | `EmployeeHome`, `History` (`/employee/history`) |
| `GET` | `/organisations/{org}/attendance` | `attendanceService.listAttendance` | `NthawiApi.listAttendance` |
| `GET` | `/organisations/{org}/attendance/live` | `attendanceService.listLiveAttendance` | `LiveAttendanceView` (`dashboard`, `attendance/live`) |
| `GET` | `/organisations/{org}/attendance/records` | `attendanceService.listAttendanceRecords` | `LiveAttendanceView` (`attendance/records`) |
| `GET` | `/organisations/{org}/timesheets` | `attendanceService.listTimesheets` | `LiveAttendanceView` (`attendance/timesheets`) |
| `GET` | `/organisations/{org}/attendance-attempts` | `attendanceService.listAttendanceAttempts` | `FollowUp`, `LiveAttendanceView` rejected/review attempts |
| `GET` | `/organisations/{org}/corrections` | `correctionsService.listCorrections` | `Corrections` (`/workspace/{slug}/attendance/corrections`) |
| `GET` | `/organisations/{org}/corrections/me` | `correctionsService.listMyCorrections` | `History` (`/employee/history`) |
| `POST` | `/organisations/{org}/corrections` | `correctionsService.createCorrection` | `History` request correction modal |
| `POST` | `/organisations/{org}/corrections/{id}/review` | `correctionsService.reviewCorrection` | `Corrections` approve/reject modal (blocks self-review; handles `409`) |

## 5. Reports, Notifications, Billing & Exports (12 endpoints)

| Method | Path | Service / Adapter Method | UI / Runtime Consumer |
|---|---|---|---|
| `GET` | `/organisations/{org}/dashboard/summary` | `reportsService.getDashboardSummary` | `LiveAttendanceView` (`dashboard`, `attendance/live`, `reports`) |
| `GET` | `/organisations/{org}/reports/attendance` | `reportsService.getReportTrends(..., 'attendance')` | `LiveAttendanceView` & `Trend` chart |
| `GET` | `/organisations/{org}/reports/punctuality` | `reportsService.getReportTrends(..., 'punctuality')` | `LiveAttendanceView` reports tab (`Punctuality`) |
| `GET` | `/organisations/{org}/reports/working-hours` | `reportsService.getReportTrends(..., 'working-hours')` | `LiveAttendanceView` reports tab (`Working hours`) |
| `GET` | `/organisations/{org}/reports/export` | `reportsService.downloadReportCsv` | `LiveAttendanceView` `Direct CSV download ↓` (`text/csv`) |
| `POST` | `/organisations/{org}/exports` | `reportsService.createStoredExport` | `LiveAttendanceView` `Create stored export` (`201` / `503`) |
| `GET` | `/organisations/{org}/exports/{id}` | `reportsService.getStoredExportUrl` | `LiveAttendanceView` `Get 60s download link` |
| `GET` | `/organisations/{org}/subscription` | `operationsService.getSubscription` | `SubscriptionView` (`/workspace/{slug}/subscription`) |
| `GET` | `/organisations/{org}/payments` | `operationsService.listPayments` | `SubscriptionView` payment history |
| `POST` | `/organisations/{org}/payments` | `operationsService.submitPayment` | `SubscriptionView` manual reference submission |
| `GET` | `/organisations/{org}/notifications` | `operationsService.listNotifications` | `Shell` unread badge, `Notifications` panel (max 200) |
| `POST` | `/organisations/{org}/notifications/read` | `operationsService.markNotificationsRead` | `Notifications` mark single / mark all read (`204`) |

## 6. Platform Administration (5 endpoints)

| Method | Path | Service / Adapter Method | UI / Runtime Consumer |
|---|---|---|---|
| `GET` | `/platform/organisations` | `platformService.listTenants` | `Platform` (`/platform/organisations`, `/platform/dashboard`) |
| `PATCH` | `/platform/organisations/{id}` | `platformService.updateTenant` | `Platform` status & plan management |
| `GET` | `/platform/payments` | `platformService.listAllPayments` | `Platform` (`/platform/payments`) |
| `POST` | `/platform/payments/{id}/review` | `platformService.reviewPayment` | `Platform` payment confirm/reject |
| `GET` | `/platform/health` | `platformService.getPlatformHealth` | `Platform` (`/platform/dashboard`) |

## Non-Contract UI Capabilities (Disabled in Live Mode)

- **Support tickets (`listSupportTickets`, `updateSupportTicket`)**: Throws `not_available` via `notYetIntegrated`; disabled in `components/platform.tsx` when `DATA_SOURCE === 'api'` with clear messaging (`Unavailable in Backend v0.1.0`).
- **Support access grants (`listSupportAccess`, `requestSupportAccess`)**: Same treatment in `components/platform.tsx`.
- **Offline clock replay queue**: Client stores minimal reminder metadata only (`nthawi.pending:*`) with no QR tokens, PINs, or GPS coordinates; employee converts missed events into `/corrections` requests upon reconnecting.
