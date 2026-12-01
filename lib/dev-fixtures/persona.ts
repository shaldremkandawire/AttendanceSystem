/**
 * Development only. Stands in for authentication while no sign-in service is
 * connected: the chosen sample role is kept in a session cookie and read by
 * the sample data adapter. The application loads this module only when the
 * development data mode is explicitly set to `demo`.
 */
export type PersonaId = 'owner' | 'supervisor' | 'employee' | 'platform'

export const PERSONAS: { id: PersonaId; role: string; name: string; description: string; home: string }[] = [
  {
    id: 'owner',
    role: 'Organisation owner',
    name: 'Linda Chirwa',
    description: 'Full workspace for two organisations, one of them newly registered.',
    home: '/workspace/chitsime-hardware/dashboard',
  },
  {
    id: 'supervisor',
    role: 'Supervisor',
    name: 'Kondwani Nyirenda',
    description: 'Restricted to the Kanengo Warehouse team.',
    home: '/workspace/chitsime-hardware/dashboard',
  },
  {
    id: 'employee',
    role: 'Employee',
    name: 'Thandiwe Phiri',
    description: 'Mobile attendance app.',
    home: '/employee/home',
  },
  {
    id: 'platform',
    role: 'Platform administrator',
    name: 'Nthawi Operations',
    description: 'Tenant, subscription and support administration.',
    home: '/platform/dashboard',
  },
]

const COOKIE = 'nthawi_sample_persona'

export function getPersona(): PersonaId | null {
  if (typeof document === 'undefined') return null
  const match = document.cookie.match(new RegExp(`(?:^|; )${COOKIE}=([^;]+)`))
  const value = match?.[1]
  return PERSONAS.some((persona) => persona.id === value) ? (value as PersonaId) : null
}

export function setPersona(persona: PersonaId | null) {
  document.cookie = persona
    ? `${COOKIE}=${persona}; path=/; SameSite=Lax`
    : `${COOKIE}=; path=/; max-age=0; SameSite=Lax`
}
