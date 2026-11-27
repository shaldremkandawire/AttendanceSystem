'use client'

import { useShell } from './shell'
import {
  useAllPayments,
  usePlatformHealth,
  usePlans,
  useSupportAccess,
  useSupportTickets,
  useTenants,
} from '@/lib/api/hooks'
import { type PlanId, type TenantStatus, type TicketStatus } from '@/lib/domain/types'
import { Payments } from './workspace-admin'
import { badge, Form, Grid, Heading, human, Metrics, Modal, Panel, Wait, waiting } from './work-ui'

function Health() {
  const q = usePlatformHealth()
  if (waiting(q)) return <Wait queries={[q]} />
  return (
    <Panel title="Platform health">
      <p className="caption">Checked {new Date(q.data!.checkedAt).toLocaleString()}</p>
      <Grid
        headers={['Service', 'State', 'Details']}
        rows={q.data!.services.map((s) => [s.name, badge(s.state), s.note || '—'])}
      />
    </Panel>
  )
}
function Support() {
  const tickets = useSupportTickets(),
    grants = useSupportAccess(),
    tenants = useTenants()
  if (waiting(tickets, grants, tenants)) return <Wait queries={[tickets, grants, tenants]} />
  return (
    <>
      <Panel title="Support tickets">
        <Grid
          headers={['Organisation', 'Requester', 'Subject', 'Details', 'State', 'Action']}
          rows={tickets.data!.map((t) => [
            t.organisationName,
            t.requesterName,
            t.subject,
            t.summary,
            badge(t.status),
            {
              text: 'Update',
              view: (
                <Modal label="Update ticket">
                  {(done) => (
                    <Form
                      fields={[
                        {
                          name: 'status',
                          label: 'Ticket status',
                          value: t.status,
                          options: [
                            ['open', 'Open'],
                            ['in_progress', 'In progress'],
                            ['resolved', 'Resolved'],
                          ],
                        },
                      ]}
                      submit={(api, v) => api.updateSupportTicket(t.id, v.status as TicketStatus)}
                      done={done}
                      refresh={['tickets']}
                    />
                  )}
                </Modal>
              ),
            },
          ])}
        />
      </Panel>
      <Panel title="Support access log">
        <p>
          Exceptional access needs a reason and an expiry. This log does not provide access to
          employee records.
        </p>
        <Modal label="Request time-limited access">
          {(done) => (
            <Form
              fields={[
                {
                  name: 'organisationId',
                  label: 'Organisation',
                  options: tenants.data!.map((t) => [t.id, t.name]),
                },
                { name: 'reason', label: 'Business reason', type: 'textarea' },
                {
                  name: 'hours',
                  label: 'Duration (hours)',
                  type: 'number',
                  min: 1,
                  max: 24,
                  value: 1,
                },
              ]}
              submit={(api, v) =>
                api.requestSupportAccess({
                  organisationId: v.organisationId,
                  reason: v.reason,
                  hours: Number(v.hours),
                })
              }
              done={done}
              refresh={['support-access']}
              button="Request access"
            />
          )}
        </Modal>
        <Grid
          headers={['Organisation', 'Operator', 'Reason', 'Granted (UTC)', 'Expires (UTC)']}
          rows={grants.data!.map((g) => [
            g.organisationName,
            g.grantedTo,
            g.reason,
            g.grantedAt,
            g.expiresAt,
          ])}
        />
      </Panel>
    </>
  )
}
export function Platform({ page }: { page: string }) {
  const tenants = useTenants(),
    plans = usePlans(),
    pay = useAllPayments(),
    tickets = useSupportTickets()
  const { search } = useShell()
  if (page === 'support')
    return (
      <>
        <Heading title="Support desk" />
        <Support />
      </>
    )
  if (page === 'settings')
    return (
      <>
        <Heading
          title="Platform settings"
          note="Service availability and operational access policy."
        />
        <Health />
        <Panel title="Access policy">
          <p>
            Platform operators manage customer accounts and billing. Attendance records remain
            inside each organisation. Support access is time-limited and recorded in the support
            desk.
          </p>
        </Panel>
      </>
    )
  if (waiting(tenants, plans, pay, tickets))
    return <Wait queries={[tenants, plans, pay, tickets]} />
  const all = tenants.data!
  if (page === 'subscriptions')
    return (
      <>
        <Heading
          title="Subscriptions"
          note="Verify external payment references before confirming a subscription."
        />
        <Panel title="Payment queue">
          <Payments platform payments={pay.data!} />
        </Panel>
      </>
    )
  return (
    <>
      <Heading
        title={page === 'dashboard' ? 'Platform overview' : 'Organisations'}
        note="Customer accounts and subscription administration."
      />
      {page === 'dashboard' && (
        <>
          <Metrics
            items={[
              ['Organisations', all.length],
              ['Active', all.filter((t) => t.status === 'active').length],
              ['On trial', all.filter((t) => t.status === 'trial').length],
              ['Open tickets', tickets.data!.filter((t) => t.status !== 'resolved').length],
              [
                'Payments to review',
                pay.data!.filter((p) => p.status === 'awaiting_confirmation').length,
              ],
            ]}
          />
          <Health />
        </>
      )}
      <Panel title="Organisation register">
        <Grid
          headers={[
            'Organisation',
            'Registered',
            'Plan',
            'Employees',
            'Account',
            'Trial expiry',
            'Action',
          ]}
          rows={all
            .filter((t) => t.name.toLowerCase().includes(search.toLowerCase()))
            .map((t) => [
              t.name,
              t.registeredAt.slice(0, 10),
              human(t.planId),
              t.employeeCount,
              badge(t.status),
              t.trialEndsAt?.slice(0, 10) || '—',
              {
                text: 'Manage',
                view: (
                  <Modal label="Manage" title={t.name}>
                    {(done) => (
                      <Form
                        fields={[
                          {
                            name: 'status',
                            label: 'Account status',
                            value: t.status,
                            options: [
                              ['trial', 'Trial'],
                              ['active', 'Active'],
                              ['suspended', 'Suspended'],
                              ['cancelled', 'Cancelled'],
                            ],
                          },
                          {
                            name: 'planId',
                            label: 'Subscription plan',
                            value: t.planId,
                            options: plans.data!.map((p) => [p.id, p.name]),
                          },
                          {
                            name: 'trialEndsAt',
                            label: 'Trial expiry (UTC)',
                            type: 'date',
                            optional: true,
                            value: t.trialEndsAt?.slice(0, 10),
                          },
                        ]}
                        submit={(api, v) =>
                          api.updateTenant(t.id, {
                            status: v.status as TenantStatus,
                            planId: v.planId as PlanId,
                            ...(v.trialEndsAt ? { trialEndsAt: `${v.trialEndsAt}T23:59:59Z` } : {}),
                          })
                        }
                        done={done}
                        refresh={['tenants', 'subscription']}
                      />
                    )}
                  </Modal>
                ),
              },
            ])}
        />
      </Panel>
    </>
  )
}
