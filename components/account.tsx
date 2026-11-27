'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import useSWR from 'swr'
import { ArrowRight } from 'lucide-react'
import { Brand } from './brand'
import { Form, Wait, type FieldSpec } from './work-ui'
import { DATA_SOURCE, getApi } from '@/lib/api/client'
import { clearCache } from '@/lib/api/hooks'
import { home } from '@/lib/navigation'

const titles: Record<string, string> = {
  'sign-in': 'Welcome back',
  register: 'Create your organisation',
  'forgot-password': 'Recover your account',
  'reset-password': 'Set a new password',
  activate: 'Activate your account',
  invitation: 'Accept your invitation',
  preview: 'Choose a preview role',
}
export function Account({ mode, token }: { mode: string; token: string }) {
  const router = useRouter(),
    [message, setMessage] = useState('')
  const invite = useSWR(
    mode === 'invitation' && token ? ['invite', token] : null,
    async () => (await getApi()).getInvitation(token),
    { shouldRetryOnError: false },
  )
  const fields: FieldSpec[] = []
  if (mode === 'register')
    fields.push(
      { name: 'organisationName', label: 'Organisation name' },
      { name: 'fullName', label: 'Your full name' },
    )
  if (['sign-in', 'register', 'forgot-password'].includes(mode))
    fields.push({ name: 'email', label: 'Email address', type: 'email' })
  if (mode !== 'forgot-password')
    fields.push({
      name: 'password',
      label: mode === 'sign-in' ? 'Password' : 'New password',
      type: 'password',
      min: mode === 'sign-in' ? 1 : 8,
    })
  const needsToken = ['activate', 'invitation', 'reset-password'].includes(mode)
  return (
    <div className="account-page">
      <Brand />
      <main id="content" className="account-card">
        <p className="eyebrow">WorkSure / {mode === 'preview' ? 'Development' : 'Accounts'}</p>
        <h1>{titles[mode]}</h1>
        {mode === 'preview' ? (
          <>
            <p>
              Fictional records for exploring each role. Changes last for this tab’s preview
              session.
            </p>
            {['owner', 'supervisor', 'employee', 'platform'].map((id, i) => (
              <button
                className="role-choice"
                key={id}
                onClick={async () => {
                  if (process.env.NEXT_PUBLIC_WORKSURE_DEMO !== 'true') return
                  const { PERSONAS, setPersona } = await import('@/lib/dev-fixtures/persona')
                  const p = PERSONAS.find((p) => p.id === id)!
                  await clearCache()
                  setPersona(p.id)
                  router.push(p.home)
                }}
              >
                <span>
                  <strong>
                    {['Organisation owner', 'Supervisor', 'Employee', 'Platform administrator'][i]}
                  </strong>
                  <small>
                    {
                      [
                        'Manage the team and switch organisations',
                        'Monitor the assigned warehouse',
                        'Clock shifts from a phone',
                        'Review subscriptions and support',
                      ][i]
                    }
                  </small>
                </span>
                <ArrowRight size={18} />
              </button>
            ))}
          </>
        ) : message ? (
          <div role="status">
            <p>{message}</p>
            <Link className="text-link" href="/sign-in">
              Go to sign in →
            </Link>
          </div>
        ) : needsToken && !token ? (
          <p role="alert">Open the complete link from your email to continue.</p>
        ) : mode === 'invitation' && !invite.data ? (
          <Wait queries={[invite]} />
        ) : (
          <>
            {invite.data && (
              <p>
                {invite.data.fullName}, join {invite.data.organisationName} as {invite.data.role}.
              </p>
            )}
            {mode === 'register' && (
              <p>Start your 30-day trial, then set up your first workplace.</p>
            )}
            {DATA_SOURCE !== 'api' && (
              <p className="notice">
                {DATA_SOURCE === 'sample'
                  ? 'Account services are not connected in the preview.'
                  : 'Account services are not connected yet.'}{' '}
                {DATA_SOURCE === 'sample' && (
                  <Link className="text-link" href="/preview">
                    Choose a preview role →
                  </Link>
                )}
              </p>
            )}
            <Form
              fields={fields}
              button={
                mode === 'sign-in'
                  ? 'Sign in'
                  : mode === 'register'
                    ? 'Create organisation'
                    : mode === 'forgot-password'
                      ? 'Send recovery link'
                      : 'Continue'
              }
              submit={async (api, v) => {
                if (mode === 'sign-in') {
                  const s = await api.signIn({ email: v.email, password: v.password })
                  await clearCache()
                  router.replace(home(s))
                } else if (mode === 'register') {
                  const r = await api.registerOrganisation({
                    fullName: v.fullName,
                    organisationName: v.organisationName,
                    email: v.email,
                    password: v.password,
                  })
                  await clearCache()
                  router.replace(`/workspace/${encodeURIComponent(r.organisationSlug)}/onboarding`)
                } else if (mode === 'forgot-password') {
                  await api.requestPasswordReset({ email: v.email })
                  setMessage(
                    'If that email matches an account, check your inbox for recovery instructions.',
                  )
                } else {
                  const input = { token, password: v.password }
                  if (mode === 'activate') await api.activateAccount(input)
                  else if (mode === 'invitation') await api.acceptInvitation(input)
                  else await api.resetPassword(input)
                  setMessage('Your account is ready. Sign in with your password.')
                }
              }}
            />
          </>
        )}
        <div className="account-links">
          {mode === 'sign-in' ? (
            <>
              <Link href="/forgot-password">Forgot password?</Link>
              <Link href="/register">Register an organisation</Link>
            </>
          ) : (
            <Link href="/sign-in">Back to sign in</Link>
          )}
        </div>
      </main>
    </div>
  )
}
