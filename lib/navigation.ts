import type { Session } from '@/lib/domain/types'

export const workspaceNav = [
  ['Overview', 'dashboard', 'Dashboard'],
  ['Workforce', 'employees', 'Employees'],
  ['Workforce', 'workplaces', 'Workplaces'],
  ['Workforce', 'schedules', 'Work schedules'],
  ['Time & attendance', 'attendance/live', 'Live attendance'],
  ['Time & attendance', 'attendance/records', 'Attendance records'],
  ['Time & attendance', 'attendance/timesheets', 'Timesheets'],
  ['Time & attendance', 'attendance/corrections', 'Correction requests'],
  ['Time & attendance', 'reports', 'Reports'],
  ['Administration', 'notifications', 'Notifications'],
  ['Administration', 'settings', 'Settings'],
  ['Administration', 'subscription', 'Subscription'],
  ['Administration', 'help', 'Help and support'],
] as const
export const ownerOnly = new Set([
  'workplaces',
  'schedules',
  'settings',
  'subscription',
  'onboarding',
])
export const platformNav = [
  ['Overview', 'dashboard', 'Dashboard'],
  ['Accounts', 'organisations', 'Organisations'],
  ['Accounts', 'subscriptions', 'Subscriptions'],
  ['Operations', 'support', 'Support desk'],
  ['Operations', 'settings', 'Platform settings'],
] as const
export const employeeNav = [
  ['', 'home', 'Home'],
  ['', 'history', 'History'],
  ['', 'schedule', 'Schedule'],
  ['', 'profile', 'Profile'],
] as const

export type NavEntry = (typeof workspaceNav | typeof platformNav | typeof employeeNav)[number]
export type AppArea = 'workspace' | 'employee' | 'platform'

export function searchDestination(area: AppArea, section: string) {
  if (area === 'platform') {
    return { path: section === 'dashboard' ? 'dashboard' : 'organisations', label: 'organisations' }
  }
  if (area === 'workspace') {
    const register = [
      'dashboard',
      'reports',
      'attendance/live',
      'attendance/records',
      'attendance/timesheets',
    ]
    if (register.includes(section)) return { path: section, label: 'attendance' }
    return { path: 'employees', label: 'employees' }
  }
  return null
}
export function home(session: Session) {
  if (session.platformAdmin) return '/platform/dashboard'
  const member = session.memberships[0]
  if (!member) return '/sign-in'
  return member.role === 'employee'
    ? '/employee/home'
    : `/workspace/${encodeURIComponent(member.organisationSlug)}/dashboard`
}
