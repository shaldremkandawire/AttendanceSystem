'use client'

import Link from 'next/link'
import { useRef, useState } from 'react'
import { Bars3Icon, XMarkIcon } from '@heroicons/react/24/outline'
import { SITE } from '@/lib/config/site'
import { Brand } from './brand'
import styles from '@/app/home.module.css'

export function MarketingNavigation({ pricingPage = false }: { pricingPage?: boolean }) {
  const [open, setOpen] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  const contact = SITE.supportEmail ? `mailto:${SITE.supportEmail}` : SITE.supportPhone ? `tel:${SITE.supportPhone}` : '#help'
  return (
    <header
      className={styles.header}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
      }}
      onKeyDown={(event) => {
        if (open && event.key === 'Escape') {
          setOpen(false)
          toggle.current?.focus()
        }
      }}
    >
      <div className={styles.headerInner}>
        <Brand />
        <button
          className={styles.menuToggle} type="button" ref={toggle}
          aria-label={open ? 'Close navigation' : 'Open navigation'}
          aria-expanded={open} aria-controls="marketing-navigation" onClick={() => setOpen(!open)}
        >
          {open ? <XMarkIcon /> : <Bars3Icon />}
        </button>
        <nav id="marketing-navigation" aria-label="Main" data-open={open} onClick={() => setOpen(false)}>
          <div className={styles.menuLinks}>
            <Link href={pricingPage ? '/#how' : '#how'}>How it works</Link>
            <Link href={pricingPage ? '/pricing' : '#pricing'} aria-current={pricingPage ? 'page' : undefined}>Pricing</Link>
            <Link href={pricingPage ? '/#help' : '#help'}>Help</Link>
            {pricingPage
              ? <a href={contact}>Contact us</a>
              : <Link href="/employee/home">Get the app</Link>}
          </div>
          <div className={styles.accountLinks}>
            <Link href="/sign-in">Sign in</Link>
            {pricingPage
              ? <Link href="/employee/home">Get the app</Link>
              : <Link href="/register">Start trial</Link>}
          </div>
        </nav>
      </div>
    </header>
  )
}
