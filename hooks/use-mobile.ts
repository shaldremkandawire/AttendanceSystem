import * as React from "react"

const MOBILE_BREAKPOINT = 768

const query = () => window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`)
function subscribe(listener: () => void) {
  const media = query()
  media.addEventListener("change", listener)
  return () => media.removeEventListener("change", listener)
}
export function useIsMobile() {
  return React.useSyncExternalStore(subscribe, () => query().matches, () => false)
}
