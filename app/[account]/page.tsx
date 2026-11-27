import { notFound } from 'next/navigation'
import { Account } from '@/components/account'
import { DATA_SOURCE } from '@/lib/api/client'
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ account: string }>
  searchParams: Promise<{ token?: string }>
}) {
  const { account } = await params
  if (
    ![
      'sign-in',
      'register',
      'forgot-password',
      'reset-password',
      'activate',
      'invitation',
      'preview',
    ].includes(account) ||
    (account === 'preview' && DATA_SOURCE !== 'sample')
  )
    notFound()
  return <Account mode={account} token={(await searchParams).token || ''} />
}
