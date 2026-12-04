'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'

export default function GlobalError({ retry }: { retry: () => void }) {
  const [online, setOnline] = useState(true)
  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    update()
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '1rem', background: '#f5f3ed', color: '#20211f', font: '1rem/1.5 system-ui' }}>
        <main style={{ width: 'min(100%, 34rem)', padding: '2rem', border: '1px solid #d7d8d1', borderRadius: '1rem', background: '#fff' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '.65rem', fontWeight: 700 }}>
            <Image src="/nthawi.svg" width={32} height={32} alt="" unoptimized /> Nthawi
          </div>
          <h1>{online ? 'This page could not load' : 'You’re offline'}</h1>
          <p>{online
            ? 'The application encountered an unexpected problem. No attendance has been confirmed on this page.'
            : 'Reconnect to load your information. No attendance has been confirmed on this page.'}</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '.65rem' }}>
            <button type="button" onClick={retry}>Try again</button>
            <button type="button" onClick={() => {
              if (document.referrer && new URL(document.referrer).origin === location.origin && history.length > 1) history.back()
              else location.replace('/')
            }}>Go back</button>
            <button type="button" onClick={() => location.replace('/')}>Return home</button>
          </div>
        </main>
      </body>
    </html>
  )
}
