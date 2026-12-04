'use client'
import { Recovery } from '@/components/recovery'

export default function PageError({ retry }: { retry: () => void }) {
  return <main className="gate"><Recovery title="This page could not load" retry={retry} /></main>
}
