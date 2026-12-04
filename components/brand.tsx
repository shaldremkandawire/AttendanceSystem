import Image from 'next/image'
import Link from 'next/link'
import { SITE } from '@/lib/config/site'

export function Brand({ account = false }: { account?: boolean }) {
  return (
    <Link href="/" className={account ? 'brand brand-auth' : 'brand'}>
      <Image src="/nthawi.svg" alt="" width={32} height={32} />
      <span className="brand-wordmark">{SITE.name}</span>
    </Link>
  )
}
