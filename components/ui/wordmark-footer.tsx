import * as React from 'react'
import { PlusIcon } from '@heroicons/react/24/outline'

import { cn } from '@/lib/utils'

const tapTarget =
  'max-md:inline-flex max-md:min-h-11 max-md:items-center pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center'

export type FooterColumn = {
  title: string
  links: { label: string; href: string }[]
}

export interface WordmarkFooterProps extends React.HTMLAttributes<HTMLElement> {
  name: string
  legalName?: string
  year: number
  description?: string
  email?: string | null
  status?: string
  navLabel?: string
  columns: FooterColumn[]
}

export function WordmarkFooter({
  name,
  legalName,
  year,
  description,
  email,
  status,
  navLabel = 'Footer',
  columns,
  className,
  ...props
}: WordmarkFooterProps) {
  return (
    <footer className={cn('market-footer relative overflow-hidden bg-background text-foreground', className)} {...props}>
      <div className="mx-auto grid w-full max-w-[1200px] gap-12 px-6 pt-16 pb-10 max-md:gap-6 max-md:pt-12 max-md:pb-6 md:grid-cols-12 md:px-10">
        <div className="md:col-span-5">
          <span className="block text-[25px] leading-none tracking-[-0.02em]" style={{ fontFamily: 'var(--font-outfit), sans-serif', fontWeight: 600 }}>
            {name}
          </span>
          {description && <p className="mt-4 max-w-[340px] text-[14px] leading-[22px] text-muted-foreground">{description}</p>}
          {status && (
            <p className="mt-6 inline-flex items-center gap-2 text-[13px] text-muted-foreground">
              <span className="size-2 rounded-full bg-emerald-600" aria-hidden="true" />
              {status}
            </p>
          )}
        </div>
        <nav aria-label={navLabel} className="grid grid-cols-2 gap-8 max-md:hidden md:col-span-6 md:col-start-7 lg:grid-cols-3">
          {columns.map((column) => (
            <div key={column.title}>
              <p className="font-mono text-[11px] tracking-[0.14em] text-muted-foreground/80 uppercase">{column.title}</p>
              <ul className="mt-4 grid gap-2.5 pointer-coarse:mt-2 pointer-coarse:gap-0">
                {column.links.map((link) => (
                  <li key={link.label}>
                    <a href={link.href} className={cn('text-[14px] text-muted-foreground transition-colors hover:text-foreground', tapTarget)}>
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <nav aria-label={navLabel} className="-mx-4 grid gap-1 md:hidden">
          {columns.map((column) => (
            <details key={column.title} className="group rounded-2xl open:bg-foreground/[0.03]">
              <summary className="flex h-14 cursor-pointer list-none items-center justify-between px-4 [&::-webkit-details-marker]:hidden">
                <span className="font-mono text-[12px] tracking-[0.14em] text-muted-foreground uppercase">{column.title}</span>
                <PlusIcon className="size-4 text-muted-foreground/80 transition-transform duration-300 group-open:rotate-45 motion-reduce:transition-none" strokeWidth={1.75} aria-hidden="true" />
              </summary>
              <ul className="px-4 pb-3">
                {column.links.map((link) => (
                  <li key={link.label}>
                    <a href={link.href} className="block py-3 text-[15px] text-muted-foreground">
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </details>
          ))}
        </nav>
      </div>
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-2 px-6 pb-6 text-[13px] text-muted-foreground/80 sm:flex-row sm:items-center sm:gap-6 md:px-10">
        <p className="font-mono tabular-nums">© {year} {legalName ?? name}</p>
        {email && (
          <a href={`mailto:${email}`} className={cn('hover:text-foreground', tapTarget)}>
            {email}
          </a>
        )}
      </div>
      <p
        aria-hidden="true"
        className="pointer-events-none -mb-[0.2em] text-center text-[clamp(96px,24vw,360px)] leading-[0.9] tracking-[-0.065em] text-transparent select-none [background-clip:text] [-webkit-background-clip:text] [background-image:linear-gradient(to_bottom,color-mix(in_oklab,var(--color-primary)_32%,transparent),transparent_85%)] max-md:text-[30vw]"
        style={{ fontFamily: 'var(--font-outfit), sans-serif', fontWeight: 700 }}
      >
        {name}
      </p>
    </footer>
  )
}

export default WordmarkFooter
