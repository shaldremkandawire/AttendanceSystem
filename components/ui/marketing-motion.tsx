'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion, type HTMLMotionProps } from 'framer-motion'

const phrases = ['not', 'away', 'off', 'off the clock']

export function AnimatedHeroWord() {
  const [phraseIndex, setPhraseIndex] = useState(0)
  const prefersReducedMotion = useReducedMotion()

  useEffect(() => {
    if (prefersReducedMotion) return

    const interval = window.setInterval(() => {
      setPhraseIndex((index) => (index + 1) % phrases.length)
    }, 2600)

    return () => window.clearInterval(interval)
  }, [prefersReducedMotion])

  const phrase = prefersReducedMotion ? phrases[0] : phrases[phraseIndex]

  return (
    <span className="animated-hero-word">
      <span className="sr-only">Even when you are {phrase}.</span>
      <span aria-hidden="true">Even when you are</span>
      <br aria-hidden="true" />
      <span className="animated-hero-word-window" aria-hidden="true">
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={phrase}
            className="animated-hero-word-item"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 22, filter: 'blur(5px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: -18, filter: 'blur(5px)' }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          >
            {phrase}.
          </motion.span>
        </AnimatePresence>
      </span>
    </span>
  )
}

export function MotionSection({ children, ...props }: HTMLMotionProps<'section'>) {
  const prefersReducedMotion = useReducedMotion()

  return (
    <motion.section
      {...props}
      initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.16 }}
      transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.section>
  )
}

export function MarketingPageMotion({ children }: { children: ReactNode }) {
  const prefersReducedMotion = useReducedMotion()

  return (
    <motion.div
      className="marketing-page"
      initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: 'easeOut' }}
    >
      {children}
    </motion.div>
  )
}
