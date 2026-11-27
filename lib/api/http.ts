import type { WorkSureApi } from './contract'
import { ApiError, type ApiErrorCode } from './errors'

const REQUEST_TIMEOUT_MS = 20_000

const STATUS_CODES: Record<number, ApiErrorCode> = {
  400: 'validation',
  401: 'unauthenticated',
  403: 'forbidden',
  404: 'not_found',
  409: 'conflict',
  422: 'validation',
  429: 'rate_limited',
  501: 'not_available',
}

/**
 * HTTP implementation of the contract. Authentication is a secure, HTTP-only
 * session cookie set by the API, so no token is ever readable by scripts.
 * Error bodies are expected as `{ message?: string, fields?: Record<string,string> }`.
 */
export function createHttpApi(baseUrl: string): WorkSureApi {
  const root = baseUrl.replace(/\/$/, '')

  async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
    let response: Response
    try {
      response = await fetch(`${root}${path}`, {
        method,
        credentials: 'include',
        cache: 'no-store',
        headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      })
    } catch (error) {
      const timedOut = error instanceof DOMException && error.name === 'TimeoutError'
      throw new ApiError(timedOut ? 'timeout' : 'network')
    }

    if (response.status === 204) return undefined as T
    const payload = await response.json().catch(() => null)
    if (!response.ok) {
      throw new ApiError(
        STATUS_CODES[response.status] ?? 'server',
        typeof payload?.message === 'string' ? payload.message : undefined,
        payload?.fields,
      )
    }
    return payload as T
  }

  const get = <T>(path: string) => request<T>('GET', path)
  const post = <T>(path: string, body?: unknown) => request<T>('POST', path, body ?? {})
  const put = <T>(path: string, body: unknown) => request<T>('PUT', path, body)
  const patch = <T>(path: string, body: unknown) => request<T>('PATCH', path, body)
  const remove = <T>(path: string) => request<T>('DELETE', path)

  const org = (slug: string) => `/organisations/${encodeURIComponent(slug)}`
  const range = (query: { from: string; to: string }) => `from=${query.from}&to=${query.to}`

  return {
    getSession: () =>
      get<Awaited<ReturnType<WorkSureApi['getSession']>>>('/session').catch((error) => {
        if (error instanceof ApiError && error.code === 'unauthenticated') return null
        throw error
      }),
    signIn: (input) => post('/session', input),
    signOut: () => remove('/session'),
    registerOrganisation: (input) => post('/registrations', input),
    requestPasswordReset: (input) => post('/password-resets', input),
    resetPassword: (input) => put(`/password-resets/${encodeURIComponent(input.token)}`, input),
    activateAccount: (input) => post('/activations', input),
    getInvitation: (token) => get(`/invitations/${encodeURIComponent(token)}`),
    acceptInvitation: (input) => post(`/invitations/${encodeURIComponent(input.token)}/accept`, input),
    updateProfile: (input) => patch('/me', input),
    listPlans: () => get('/plans'),

    getOrganisation: (slug) => get(org(slug)),
    updateOrganisation: (slug, input) => patch(org(slug), input),
    setOnboardingStep: (slug, step) => patch(`${org(slug)}/onboarding`, { step }),

    listEmployees: (slug) => get(`${org(slug)}/employees`),
    createEmployee: (slug, input) => post(`${org(slug)}/employees`, input),
    updateEmployee: (slug, id, input) => put(`${org(slug)}/employees/${id}`, input),
    setEmployeeActive: (slug, id, active) =>
      patch(`${org(slug)}/employees/${id}/status`, { active }),
    resendInvitation: (slug, id) => post(`${org(slug)}/employees/${id}/invitation`),

    listWorkplaces: (slug) => get(`${org(slug)}/workplaces`),
    createWorkplace: (slug, input) => post(`${org(slug)}/workplaces`, input),
    updateWorkplace: (slug, id, input) => put(`${org(slug)}/workplaces/${id}`, input),
    regenerateWorkplaceCredential: (slug, id, credential) =>
      post(`${org(slug)}/workplaces/${id}/credentials/${credential}`),

    listSchedules: (slug) => get(`${org(slug)}/schedules`),
    createSchedule: (slug, input) => post(`${org(slug)}/schedules`, input),
    updateSchedule: (slug, id, input) => put(`${org(slug)}/schedules/${id}`, input),
    deleteSchedule: (slug, id) => remove(`${org(slug)}/schedules/${id}`),

    listAttendance: (slug, query) => get(`${org(slug)}/attendance?${range(query)}`),
    listAttendanceAttempts: (slug, query) => get(`${org(slug)}/attendance-attempts?${range(query)}`),
    listCorrections: (slug) => get(`${org(slug)}/corrections`),
    reviewCorrection: (slug, id, review) => post(`${org(slug)}/corrections/${id}/review`, review),

    listNotifications: (slug) => get(`${org(slug)}/notifications`),
    markNotificationsRead: (slug, ids) => post(`${org(slug)}/notifications/read`, { ids }),

    getSubscription: (slug) => get(`${org(slug)}/subscription`),
    listPayments: (slug) => get(`${org(slug)}/payments`),
    submitPayment: (slug, input) => post(`${org(slug)}/payments`, input),

    getMyWorkContext: () => get('/me/work'),
    listMyAttendance: (query) => get(`/me/attendance?${range(query)}`),
    submitAttendance: (input) => post('/me/attendance', input),
    listMyCorrections: () => get('/me/corrections'),
    createCorrection: (input) => post('/me/corrections', input),

    listTenants: () => get('/platform/organisations'),
    updateTenant: (id, input) => patch(`/platform/organisations/${id}`, input),
    listAllPayments: () => get('/platform/payments'),
    reviewPayment: (id, decision) => post(`/platform/payments/${id}/review`, { decision }),
    listSupportTickets: () => get('/platform/tickets'),
    updateSupportTicket: (id, status) => patch(`/platform/tickets/${id}`, { status }),
    listSupportAccess: () => get('/platform/support-access'),
    requestSupportAccess: (input) => post('/platform/support-access', input),
    getPlatformHealth: () => get('/platform/health'),
  }
}
