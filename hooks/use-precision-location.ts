'use client'

import { useEffect, useRef, useState } from 'react'
import { acquirePosition, type LocationUpdate } from '@/lib/geo'

export function usePrecisionLocation() {
  const controller = useRef<AbortController | null>(null)
  const [progress, setProgress] = useState<LocationUpdate | null>(null)
  useEffect(() => () => {
    controller.current?.abort()
    controller.current = null
  }, [])

  async function capture(options: Pick<Parameters<typeof acquirePosition>[0], 'duration' | 'target' | 'needsImprovement'>) {
    controller.current?.abort()
    const session = new AbortController()
    controller.current = session
    setProgress({ message: 'Acquiring your location…', best: null, current: null })
    try {
      const result = await acquirePosition({ ...options, signal: session.signal, onUpdate: setProgress })
      session.signal.throwIfAborted()
      return result
    } finally {
      if (controller.current === session) {
        controller.current = null
        setProgress(null)
      }
    }
  }
  return { capture, progress, cancel: () => controller.current?.abort() }
}
