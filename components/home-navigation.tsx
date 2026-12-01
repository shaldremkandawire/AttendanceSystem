'use client'

import Link from 'next/link'
import { useRef, useState } from 'react'
import { Bars3Icon, XMarkIcon } from '@heroicons/react/24/outline'
import { Brand } from './brand'
import styles from '@/app/home.module.css'

export function HomeNavigation() {
  const [open, setOpen] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  return (
    <header className={styles.header} onKeyDown={(event) => {
      if (open && event.key === 'Escape') {
        setOpen(false)
        toggle.current?.focus()
      }
    }}>
      <div className={styles.headerInner}>
        <Brand />
        <button
          className={styles.menuToggle} type="button" ref={toggle}
          aria-label={open ? 'Close navigation' : 'Open navigation'}
          aria-expanded={open} aria-controls="home-navigation" onClick={() => setOpen(!open)}
        >
          {open ? <XMarkIcon /> : <Bars3Icon />}
        </button>
        <nav id="home-navigation" aria-label="Main" data-open={open} onClick={() => setOpen(false)}>
          <div className={styles.menuLinks}>
            <a href="#how">How it works</a>
            <a href="#pricing">Pricing</a>
            <a href="#help">Help</a>
            <Link href="/employee/home">Get the app</Link>
          </div>
          <div className={styles.accountLinks}>
            <Link href="/sign-in">Sign in</Link>
            <Link href="/register">Start trial</Link>
          </div>
        </nav>
      </div>
    </header>
  )
}
