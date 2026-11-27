import type {
  AppNotification,
  AttendanceAttempt,
  AttendanceRecord,
  AttendanceResult,
  AttendanceSubmission,
  CorrectionInput,
  CorrectionRequest,
  Employee,
  EmployeeInput,
  ID,
  ISODate,
  ISODateTime,
  Invitation,
  MyWorkContext,
  OnboardingStep,
  Organisation,
  OrganisationPatch,
  Payment,
  PaymentMethod,
  Plan,
  PlanId,
  PlatformHealth,
  RegistrationInput,
  Schedule,
  ScheduleInput,
  Session,
  Subscription,
  SupportAccessGrant,
  SupportTicket,
  Tenant,
  TenantStatus,
  TicketStatus,
  User,
  Workplace,
  WorkplaceInput,
} from '@/lib/domain/types'

export interface DateRange {
  from: ISODate
  to: ISODate
}

/**
 * The complete backend surface the interface depends on. Every screen reads
 * and writes through this contract, so swapping the data source never touches
 * presentation code. See `docs/api-contract.md` for the HTTP mapping.
 *
 * Tenant isolation and role checks are the server's responsibility; the
 * interface only hides what a role cannot use.
 */
export interface WorkSureApi {
  /* Session and account */
  getSession(): Promise<Session | null>
  signIn(input: { email: string; password: string }): Promise<Session>
  signOut(): Promise<void>
  registerOrganisation(input: RegistrationInput): Promise<{ organisationSlug: string }>
  requestPasswordReset(input: { email: string }): Promise<void>
  resetPassword(input: { token: string; password: string }): Promise<void>
  activateAccount(input: { token: string; password: string }): Promise<void>
  getInvitation(token: string): Promise<Invitation>
  acceptInvitation(input: { token: string; password: string }): Promise<void>
  updateProfile(input: { fullName: string; phone?: string }): Promise<User>
  listPlans(): Promise<Plan[]>

  /* Organisation workspace (owner and supervisor) */
  getOrganisation(slug: string): Promise<Organisation>
  updateOrganisation(slug: string, patch: OrganisationPatch): Promise<Organisation>
  setOnboardingStep(slug: string, step: OnboardingStep): Promise<Organisation>

  listEmployees(slug: string): Promise<Employee[]>
  createEmployee(slug: string, input: EmployeeInput): Promise<Employee>
  updateEmployee(slug: string, id: ID, input: EmployeeInput): Promise<Employee>
  setEmployeeActive(slug: string, id: ID, active: boolean): Promise<Employee>
  resendInvitation(slug: string, id: ID): Promise<void>

  listWorkplaces(slug: string): Promise<Workplace[]>
  createWorkplace(slug: string, input: WorkplaceInput): Promise<Workplace>
  updateWorkplace(slug: string, id: ID, input: WorkplaceInput): Promise<Workplace>
  regenerateWorkplaceCredential(slug: string, id: ID, credential: 'qr' | 'pin'): Promise<Workplace>

  listSchedules(slug: string): Promise<Schedule[]>
  createSchedule(slug: string, input: ScheduleInput): Promise<Schedule>
  updateSchedule(slug: string, id: ID, input: ScheduleInput): Promise<Schedule>
  deleteSchedule(slug: string, id: ID): Promise<void>

  listAttendance(slug: string, range: DateRange): Promise<AttendanceRecord[]>
  listAttendanceAttempts(slug: string, range: DateRange): Promise<AttendanceAttempt[]>
  listCorrections(slug: string): Promise<CorrectionRequest[]>
  reviewCorrection(
    slug: string,
    id: ID,
    review: { decision: 'approved' | 'rejected'; note?: string },
  ): Promise<CorrectionRequest>

  listNotifications(slug: string): Promise<AppNotification[]>
  markNotificationsRead(slug: string, ids: ID[] | 'all'): Promise<void>

  getSubscription(slug: string): Promise<Subscription>
  listPayments(slug: string): Promise<Payment[]>
  submitPayment(
    slug: string,
    input: { planId: PlanId; method: PaymentMethod; reference: string },
  ): Promise<Payment>

  /* Employee self-service */
  getMyWorkContext(): Promise<MyWorkContext>
  listMyAttendance(range: DateRange): Promise<AttendanceRecord[]>
  submitAttendance(input: AttendanceSubmission): Promise<AttendanceResult>
  listMyCorrections(): Promise<CorrectionRequest[]>
  createCorrection(input: CorrectionInput): Promise<CorrectionRequest>

  /* Platform administration */
  listTenants(): Promise<Tenant[]>
  updateTenant(
    id: ID,
    patch: { status?: TenantStatus; planId?: PlanId; trialEndsAt?: ISODateTime },
  ): Promise<Tenant>
  listAllPayments(): Promise<Payment[]>
  reviewPayment(id: ID, decision: 'confirmed' | 'rejected'): Promise<Payment>
  listSupportTickets(): Promise<SupportTicket[]>
  updateSupportTicket(id: ID, status: TicketStatus): Promise<SupportTicket>
  listSupportAccess(): Promise<SupportAccessGrant[]>
  requestSupportAccess(input: {
    organisationId: ID
    reason: string
    hours: number
  }): Promise<SupportAccessGrant>
  getPlatformHealth(): Promise<PlatformHealth>
}
