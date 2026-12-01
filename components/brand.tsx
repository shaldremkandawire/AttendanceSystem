import Image from 'next/image'
import Link from 'next/link'
import { SITE } from '@/lib/config/site'

export function Brand() {
  return (
    <Link href="/" className="brand">
      <Image src="/nthawi.svg" alt="" width={32} height={32} />
      {SITE.name}
    </Link>
  )
}
