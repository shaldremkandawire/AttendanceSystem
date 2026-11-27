'use client'

import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import useSWR, { mutate, type SWRConfiguration } from 'swr'

import { getApi } from './client'
import type { DateRange, WorkSureApi } from './contract'
import { describeError } from './errors'

type Key = readonly [resource: string, ...scope: unknown[]] | null

function useApiQuery<T>(
  key: Key,
  load: (api: WorkSureApi) => Promise<T>,
  config?: SWRConfiguration<T>,
) {
  return useSWR<T>(key, async () => load(await getApi()), {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
    ...config,
  })
}

/** Refetch every cached query for the named resources. */
export function invalidate(...resources: string[]) {
  return mutate((key) => Array.isArray(key) && resources.includes(key[0]))
}

/** Drop every cached response. Called on sign-out so no tenant data lingers in memory. */
export function clearCache() {
  return mutate(() => true, undefined, { revalidate: false })
}

interface ActionOptions {
  success?: string
  invalidate?: string[]
  /** Handle the failure yourself (e.g. inline form error) instead of a toast. */
  onError?: (error: unknown) => void
}

/** Runs a write through the API with consistent pending, success and failure handling. */
export function useApiAction() {
  const [pending, setPending] = useState(false)

  const run = useCallback(
    async <T>(
      action: (api: WorkSureApi) => Promise<T>,
      options: ActionOptions = {},
    ): Promise<{ ok: true; data: T } | { ok: false }> => {
      setPending(true)
      try {
        const data = await action(await getApi())
        if (options.invalidate?.length) await invalidate(...options.invalidate)
        if (options.success) toast.success(options.success)
        return { ok: true, data }
      } catch (error) {
        if (options.onError) options.onError(error)
        else {
          const { title, description } = describeError(error)
          toast.error(title, { description })
        }
        return { ok: false }
      } finally {
        setPending(false)
      }
    },
    [],
  )

  return { run, pending }
}

/* ── Session ──────────────────────────────────────────────────────────── */

export const useSession = () => useApiQuery(['session'], (api) => api.getSession())
export const usePlans = () => useApiQuery(['plans'], (api) => api.listPlans())

/* ── Organisation workspace ───────────────────────────────────────────── */

const scoped = (resource: string, slug: string | null, ...rest: unknown[]): Key =>
  slug ? [resource, slug, ...rest] : null

export const useOrganisation = (slug: string | null) =>
  useApiQuery(scoped('organisation', slug), (api) => api.getOrganisation(slug!))

export const useEmployees = (slug: string | null) =>
  useApiQuery(scoped('employees', slug), (api) => api.listEmployees(slug!))

export const useWorkplaces = (slug: string | null) =>
  useApiQuery(scoped('workplaces', slug), (api) => api.listWorkplaces(slug!))

export const useSchedules = (slug: string | null) =>
  useApiQuery(scoped('schedules', slug), (api) => api.listSchedules(slug!))

export const useAttendance = (slug: string | null, range: DateRange | null, live = false) =>
  useApiQuery(
    range ? scoped('attendance', slug, range.from, range.to) : null,
    (api) => api.listAttendance(slug!, range!),
    live ? { refreshInterval: 60_000, revalidateOnFocus: true } : undefined,
  )

export const useAttendanceAttempts = (slug: string | null, range: DateRange | null) =>
  useApiQuery(range ? scoped('attempts', slug, range.from, range.to) : null, (api) =>
    api.listAttendanceAttempts(slug!, range!),
  )

export const useCorrections = (slug: string | null) =>
  useApiQuery(scoped('corrections', slug), (api) => api.listCorrections(slug!))

export const useNotifications = (slug: string | null) =>
  useApiQuery(scoped('notifications', slug), (api) => api.listNotifications(slug!))

export const useSubscription = (slug: string | null) =>
  useApiQuery(scoped('subscription', slug), (api) => api.getSubscription(slug!))

export const usePayments = (slug: string | null) =>
  useApiQuery(scoped('payments', slug), (api) => api.listPayments(slug!))

/* ── Employee self-service ────────────────────────────────────────────── */

export const useMyWorkContext = () => useApiQuery(['my-work'], (api) => api.getMyWorkContext())

export const useMyAttendance = (range: DateRange | null) =>
  useApiQuery(range ? ['my-attendance', range.from, range.to] : null, (api) =>
    api.listMyAttendance(range!),
  )

export const useMyCorrections = () =>
  useApiQuery(['my-corrections'], (api) => api.listMyCorrections())

/* ── Platform administration ──────────────────────────────────────────── */

export const useTenants = () => useApiQuery(['tenants'], (api) => api.listTenants())
export const useAllPayments = () => useApiQuery(['all-payments'], (api) => api.listAllPayments())
export const useSupportTickets = () => useApiQuery(['tickets'], (api) => api.listSupportTickets())
export const useSupportAccess = () =>
  useApiQuery(['support-access'], (api) => api.listSupportAccess())
export const usePlatformHealth = () =>
  useApiQuery(['platform-health'], (api) => api.getPlatformHealth())

/* ── Clock ────────────────────────────────────────────────────────────── */

/**
 * The current time, refreshed every minute. `null` until mounted so server
 * and client markup always agree.
 */
export function useNow(intervalMs = 60_000): Date | null {
  const [now, setNow] = useState<Date | null>(null)
  useEffect(() => {
    const initial = window.setTimeout(() => setNow(new Date()), 0)
    const timer = window.setInterval(() => setNow(new Date()), intervalMs)
    return () => { window.clearTimeout(initial); window.clearInterval(timer) }
  }, [intervalMs])
  return now
}
