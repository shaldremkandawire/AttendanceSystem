/**
 * Transient in-memory holder for newly issued or rotated workplace PINs.
 * The backend returns the 5-digit PIN only once in create/rotate responses and
 * omits it from subsequent GET reads. Never persist workplace PINs in
 * localStorage, sessionStorage, caches, logs, or analytics.
 */
const issuedPins = new Map<string, { pin: string; updatedAt: string }>()

export function rememberIssuedPin(
  workplaceId: string,
  credentials: { pin?: string; updatedAt: string } | null | undefined,
) {
  if (!credentials?.pin) return
  issuedPins.set(workplaceId, { pin: credentials.pin, updatedAt: credentials.updatedAt })
}

export function getIssuedPin(workplaceId: string, updatedAt?: string): string | undefined {
  const entry = issuedPins.get(workplaceId)
  if (!entry) return undefined
  if (updatedAt && entry.updatedAt !== updatedAt) {
    issuedPins.delete(workplaceId)
    return undefined
  }
  return entry.pin
}

export function clearIssuedPins() {
  issuedPins.clear()
}
