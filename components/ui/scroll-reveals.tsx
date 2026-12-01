'use client'

import { useEffect, useRef, type ReactNode } from 'react'

const revealSelector = [
  '[data-scroll-reveal]',
  'main:not(.account-card) > :not(.workspace-label)',
  'main.account-card',
  'main.gate',
  'footer',
].join(',')

export function ScrollReveals({ children }: { children: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const root = rootRef.current
    if (!root || !('IntersectionObserver' in window)) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    let sequence = 0
    const registered = new Set<HTMLElement>()
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue

        const element = entry.target as HTMLElement
        element.dataset.scrollRevealState = 'visible'
        observer.unobserve(element)
      }
    }, { threshold: 0.12, rootMargin: '0px 0px -7% 0px' })

    function register(element: HTMLElement) {
      if (registered.has(element)) return
      registered.add(element)
      element.classList.add('scroll-reveal-item')
      element.style.setProperty('--scroll-reveal-delay', `${(sequence % 4) * 120}ms`)
      sequence += 1

      if (element.getBoundingClientRect().top < window.innerHeight * 0.92) {
        element.dataset.scrollRevealState = 'visible'
      } else {
        element.dataset.scrollRevealState = 'pending'
        observer.observe(element)
      }
    }

    function registerWithin(node: Node) {
      if (!(node instanceof HTMLElement)) return
      if (node.matches(revealSelector)) register(node)
      node.querySelectorAll<HTMLElement>(revealSelector).forEach(register)
    }

    const mutations = new MutationObserver((records) => {
      for (const record of records) {
        record.addedNodes.forEach(registerWithin)
      }
    })

    mutations.observe(root, { childList: true, subtree: true })
    registerWithin(root)

    return () => {
      mutations.disconnect()
      observer.disconnect()
      for (const element of registered) {
        element.classList.remove('scroll-reveal-item')
        element.style.removeProperty('--scroll-reveal-delay')
        delete element.dataset.scrollRevealState
      }
    }
  }, [])

  return <div ref={rootRef} className="scroll-reveal-root">{children}</div>
}
