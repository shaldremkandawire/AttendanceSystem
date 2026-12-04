'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { describeError, isUnauthenticatedError } from '@/lib/api/errors'

export function Recovery({ error, retry, title }: { error?: unknown; retry: () => void; title?: string }) {
  const copy = describeError(error)
  return <section className="notice recovery" role="alert">
    <Image src="/nthawi.svg" alt="Nthawi" width={32} height={32} />
    <h2>{title ?? copy.title}</h2>
    <p>{copy.description}</p>
    <div className="row">
      {isUnauthenticatedError(error)
        ? <Link className="btn primary" href="/sign-in">Sign in again</Link>
        : <button className="btn primary" onClick={retry}>Try again</button>}
      <button className="btn outline" onClick={() => {
        if (document.referrer && new URL(document.referrer).origin === location.origin && history.length > 1) history.back()
        else location.replace('/')
      }}>Go back</button>
      <Link className="text-link" href="/">Return home</Link>
    </div>
  </section>
}

export function Loading({ message = 'Loading your dashboard…' }: { message?: string }) {
  const [elapsed, setElapsed] = useState(0)
  useEffect(() => {
    const timers = [350, 5000, 30000].map(ms => setTimeout(() => setElapsed(ms), ms))
    return () => timers.forEach(clearTimeout)
  }, [])
  if (elapsed === 30000) return <Recovery title="This page is taking too long to load" retry={() => location.reload()} />
  return elapsed > 0 ? <div className="brand-loading" role="status">
    <span className="loading-mark"><Image src="/nthawi.svg" width={28} height={28} alt="" /></span>
    {elapsed >= 5000 ? 'This is taking longer than expected…' : message}
  </div> : null
}
