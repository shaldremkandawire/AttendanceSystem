'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AccountSecurityPanel } from '@/components/account'
import { Brand } from '@/components/brand'
import { Empty, Form, Heading, human, Modal, Panel } from '@/components/work-ui'
import { describeError } from '@/lib/api/errors'
import { clearCache, useApiAction } from '@/lib/api/hooks'
import { useAuthSession } from '@/lib/api/session'
import { pendingKeysForSignOut } from '@/lib/attendance/drafts'

export default function WorkspacesPage() {
  const auth = useAuthSession()
  const router = useRouter()
  const { run, pending } = useApiAction()

  if (auth.status === 'loading') {
    return (
      <main className="gate">
        <Brand />
        <div role="status" className="loading">
          Verifying your session…
        </div>
      </main>
    )
  }

  if (auth.status === 'unavailable') {
    const { title, description } = describeError(auth.error)
    return (
      <main className="gate">
        <Brand />
        <h1>{title}</h1>
        <p>{description}</p>
        <button className="btn primary" onClick={() => void auth.refresh()}>
          Try again
        </button>
      </main>
    )
  }

  const session = auth.session
  if (!session) {
    return (
      <main className="gate">
        <Brand />
        <h1>Sign in to continue</h1>
        <Link href="/sign-in" className="btn primary">
          Go to sign in
        </Link>
      </main>
    )
  }

  return (
    <div className="account-page">
      <Brand />
      <main id="content" className="workspace-content" style={{ maxWidth: '46rem', width: '100%' }}>
        <Heading
          title={`Organisations for ${session.user.fullName}`}
          note="Choose a workspace to open or create a new organisation."
        >
          <div className="row">
            <Modal label="Create organisation" title="Create a new organisation">
              {(done) => (
                <Form
                  fields={[{ name: 'name', label: 'Organisation name', maxLength: 120 }]}
                  validate={(v) =>
                    v.name.length < 2 || v.name.length > 120
                      ? 'Organisation name must be between 2 and 120 characters.'
                      : undefined
                  }
                  button="Create organisation"
                  submit={async (api, v) => {
                    const org = await api.createOrganisation(v.name)
                    await auth.refresh()
                    await auth.selectOrganisation(org.slug)
                    done()
                    router.push(`/workspace/${encodeURIComponent(org.slug)}/onboarding`)
                  }}
                />
              )}
            </Modal>
            <button
              className="btn outline"
              disabled={pending}
              onClick={async () => {
                const drafts = pendingKeysForSignOut(session)
                if (
                  drafts.length &&
                  !window.confirm(
                    'There is unsent attendance on this device. Sign out and clear your pending time?',
                  )
                )
                  return
                if ((await run((api) => api.signOut())).ok) {
                  for (const key of drafts) localStorage.removeItem(key)
                  await auth.clearAuthenticated()
                  await clearCache()
                  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
                  window.location.assign('/sign-in')
                }
              }}
            >
              Sign out
            </button>
          </div>
        </Heading>

        <Panel title="Your memberships">
          {!session.memberships.length ? (
            <Empty>
              No organisation membership is active on this account yet. Create an organisation or
              accept an employer invitation link to get started.
            </Empty>
          ) : (
            session.memberships.map((member) => (
              <article className="list-item" key={member.organisationId}>
                <h3>{member.organisationName}</h3>
                <p>
                  Role: {human(member.role)} · Slug: <code>{member.organisationSlug}</code>
                </p>
                <div className="row">
                  {member.role !== 'employee' && (
                    <button
                      className="btn primary"
                      onClick={async () => {
                        await auth.selectOrganisation(member.organisationSlug)
                        router.push(
                          `/workspace/${encodeURIComponent(member.organisationSlug)}/dashboard`,
                        )
                      }}
                    >
                      Open management workspace
                    </button>
                  )}
                  {member.employeeId && (
                    <button
                      className="btn outline"
                      onClick={async () => {
                        await auth.selectOrganisation(member.organisationSlug)
                        router.push('/employee/home')
                      }}
                    >
                      Open employee time clock
                    </button>
                  )}
                </div>
              </article>
            ))
          )}
        </Panel>

        <AccountSecurityPanel />
      </main>
    </div>
  )
}
