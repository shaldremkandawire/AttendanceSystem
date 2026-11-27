'use client'
import { useEffect, useState } from 'react'
export function Connectivity() {
  const [offline, setOffline] = useState(false)
  useEffect(() => {
    const change = () => setOffline(!navigator.onLine)
    change()
    window.addEventListener('online', change)
    window.addEventListener('offline', change)
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production')
      void navigator.serviceWorker.register('/sw.js').catch(() => {})
    return () => {
      window.removeEventListener('online', change)
      window.removeEventListener('offline', change)
    }
  }, [])
  return offline ? (
    <div role="status" className="offline">
      You’re offline. New attendance cannot be verified until you reconnect.
    </div>
  ) : null
}
