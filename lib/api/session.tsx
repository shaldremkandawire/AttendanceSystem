'use client'

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { mutate } from 'swr'

import { isUnauthenticatedError } from '@/lib/api/errors'
import { clearCache, clearTenantCache, useSession } from '@/lib/api/hooks'
import type { Session } from '@/lib/domain/types'

export type SessionStatus = 'loading' | 'authenticated' | 'unauthenticated' | 'unavailable'

interface SessionContextValue {
  status: SessionStatus
  session: Session | null
  error: unknown
  selectedOrgSlug: string | null
  refresh: () => Promise<Session | null | undefined>
  setAuthenticated: (session: Session) => Promise<void>
  clearAuthenticated: () => Promise<void>
  selectOrganisation: (slug: string | null) => Promise<void>
}

const SessionContext = createContext<SessionContextValue | null>(null)

function preferenceKey(userId: string) {
  return `nthawi.selectedOrg:${userId}`
}

function readOrgPreference(userId: string): string | null {
  try {
    return localStorage.getItem(preferenceKey(userId))
  } catch {
    return null
  }
}

function writeOrgPreference(userId: string, slug: string | null) {
  try {
    if (slug) localStorage.setItem(preferenceKey(userId), slug)
    else localStorage.removeItem(preferenceKey(userId))
  } catch {
    /* Storage may be unavailable; in-memory state still works. */
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const query = useSession()
  const [orgChoice, setOrgChoice] = useState<{ userId: string; slug: string | null } | null>(null)

  let status: SessionStatus
  if (query.error) {
    status = isUnauthenticatedError(query.error) ? 'unauthenticated' : 'unavailable'
  } else if (query.data === undefined) {
    status = 'loading'
  } else if (query.data === null) {
    status = 'unauthenticated'
  } else {
    status = 'authenticated'
  }

  const session = status === 'authenticated' ? query.data! : null

  const selectedOrgSlug = useMemo(() => {
    if (!session) return null
    const chosen = orgChoice?.userId === session.user.id ? orgChoice.slug : null
    const candidate = chosen ?? readOrgPreference(session.user.id)
    if (candidate && session.memberships.some((m) => m.organisationSlug === candidate)) {
      return candidate
    }
    return session.memberships[0]?.organisationSlug ?? null
  }, [session, orgChoice])

  const setAuthenticated = useCallback(async (nextSession: Session) => {
    await clearCache()
    await mutate(['session'], nextSession, { revalidate: false })
  }, [])

  const clearAuthenticated = useCallback(async () => {
    setOrgChoice(null)
    await clearCache()
    await mutate(['session'], null, { revalidate: false })
  }, [])

  const selectOrganisation = useCallback(
    async (slug: string | null) => {
      if (session) {
        writeOrgPreference(session.user.id, slug)
        setOrgChoice({ userId: session.user.id, slug })
      }
      await clearTenantCache()
    },
    [session],
  )

  const value = useMemo<SessionContextValue>(
    () => ({
      status,
      session,
      error: query.error,
      selectedOrgSlug,
      refresh: query.mutate,
      setAuthenticated,
      clearAuthenticated,
      selectOrganisation,
    }),
    [
      status,
      session,
      query.error,
      query.mutate,
      selectedOrgSlug,
      setAuthenticated,
      clearAuthenticated,
      selectOrganisation,
    ],
  )

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useAuthSession() {
  const context = useContext(SessionContext)
  if (!context) throw new Error('useAuthSession must be used inside SessionProvider')
  return context
}
