'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useNotifications, usePayments, usePlans, useSubscription } from '@/lib/api/hooks'
import { formatMoney, formatPlanPrice, formatPlanRange } from '@/lib/config/plans'
import type { Organisation, Payment, PaymentMethod, PlanId } from '@/lib/domain/types'
import { useShell } from './shell'
import { useRoster } from './attendance-data'
import {
  Action,
  badge,
  Empty,
  Filter,
  Form,
  Grid,
  Heading,
  human,
  Metrics,
  Modal,
  Panel,
  Wait,
  waiting,
} from './work-ui'
import { EmployeeForm, ScheduleForm, WorkplaceForm } from './workforce-forms'
import { Poster } from './workplace-location'
import { Contact } from './marketing'

export function Payments({
  payments,
  platform = false,
}: {
  payments: Payment[]
  platform?: boolean
}) {
  return (
    <Grid
      headers={[
        'Organisation',
        'Submitted',
        'Plan',
        'Amount',
        'Method',
        'Reference',
        'Status',
        ...(platform ? ['Review'] : []),
      ]}
      rows={payments.map((p) => [
        p.organisationName,
        p.submittedAt.slice(0, 10),
        human(p.planId),
        formatMoney(p.amount),
        human(p.method),
        p.reference,
        badge(p.status),
        ...(platform
          ? [
              {
                text: p.status,
                view:
                  p.status === 'awaiting_confirmation' ? (
                    <div className="row">
                      {(['confirmed', 'rejected'] as const).map((decision) => (
                        <Action
                          key={decision}
                          label={decision === 'confirmed' ? 'Confirm payment' : 'Reject'}
                          confirm={`Record payment as ${decision}? Check the reference against the actual transaction first.`}
                          refresh={['all-payments', 'payments', 'tenants', 'subscription']}
                          submit={(api) => api.reviewPayment(p.id, decision)}
                        />
                      ))}
                    </div>
                  ) : (
                    'Reviewed'
                  ),
              },
            ]
          : []),
      ])}
      empty="No payments submitted."
    />
  )
}
export function SubscriptionView() {
  const { slug } = useShell(),
    sub = useSubscription(slug),
    plans = usePlans(),
    payments = usePayments(slug)
  if (waiting(sub, plans, payments)) return <Wait queries={[sub, plans, payments]} />
  const s = sub.data!,
    current = plans.data!.find((p) => p.id === s.planId)
  return (
    <>
      <Heading
        title="Subscription"
        note="Review your allowance, renewal and manual payment references."
      />
      <Metrics
        items={[
          ['Current plan', current?.name || s.planId],
          ['Employees', `${s.activeEmployees} / ${current?.maxEmployees ?? 'Unlimited'}`],
          ['Status', human(s.status)],
        ]}
      />
      <Panel title="Billing dates">
        <p>
          Trial ends: {s.trialEndsAt?.slice(0, 10) || '—'} · Renewal:{' '}
          {s.currentPeriodEnd?.slice(0, 10) || '—'}
        </p>
      </Panel>
      <Panel title="Available plans">
        <Grid
          headers={['Plan', 'Allowance', 'Monthly price']}
          rows={plans.data!.map((p) => [p.name, formatPlanRange(p), formatPlanPrice(p)])}
        />
      </Panel>
      <Panel title="Manual payment">
        <p>
          After paying by bank transfer or mobile money, submit the transaction reference. Your plan
          changes only after confirmation.
        </p>
        <Modal label="Submit payment reference">
          {(done) => (
            <Form
              fields={[
                {
                  name: 'planId',
                  label: 'Plan',
                  value: s.planId,
                  options: plans
                    .data!.filter(
                      (p) =>
                        p.monthlyPrice !== null &&
                        (p.maxEmployees === null || p.maxEmployees >= s.activeEmployees),
                    )
                    .map((p) => [p.id, `${p.name} · ${formatPlanPrice(p)}`]),
                },
                {
                  name: 'method',
                  label: 'Paid using',
                  options: [
                    ['bank_transfer', 'Bank transfer'],
                    ['mobile_money_manual', 'Mobile money'],
                  ],
                },
                { name: 'reference', label: 'Transaction reference' },
              ]}
              submit={(api, v) =>
                api.submitPayment(slug, {
                  planId: v.planId as PlanId,
                  method: v.method as PaymentMethod,
                  reference: v.reference,
                })
              }
              refresh={['payments', 'all-payments']}
              done={done}
              button="Submit for confirmation"
            />
          )}
        </Modal>
      </Panel>
      <Panel title="Payment history">
        <Payments payments={payments.data!} />
      </Panel>
    </>
  )
}
export function Notifications() {
  const { slug, base } = useShell(),
    q = useNotifications(slug),
    [filter, setFilter] = useState('')
  if (waiting(q)) return <Wait queries={[q]} />
  const items = q.data!.filter((n) => !filter || !n.readAt)
  return (
    <>
      <Heading title="Notifications" note="Recent attendance and account updates.">
        <Action
          label="Mark all read"
          refresh={['notifications']}
          submit={(api) => api.markNotificationsRead(slug, 'all')}
        />
      </Heading>
      <Panel title="Inbox">
        <Filter
          label="Show"
          value={filter}
          set={setFilter}
          all="All notifications"
          options={[['unread', 'Unread only']]}
        />
        {!items.length && <Empty>No notifications to show.</Empty>}
        {items.map((n) => (
          <article className="list-item" key={n.id}>
            <h3>{n.title}</h3>
            <small>
              {n.createdAt.slice(0, 10)} · {n.readAt ? 'Read' : 'Unread'}
            </small>
            <p>{n.body}</p>
            <div className="row">
              {n.target && (
                <Link className="text-link" href={`${base}/${n.target}`}>
                  View details →
                </Link>
              )}
              {!n.readAt && (
                <Action
                  label="Mark read"
                  submit={(api) => api.markNotificationsRead(slug, [n.id])}
                  refresh={['notifications']}
                />
              )}
            </div>
          </article>
        ))}
      </Panel>
    </>
  )
}
function OrgForm({ org, done }: { org: Organisation; done?: () => void }) {
  const { slug } = useShell()
  return (
    <Form
      fields={[
        { name: 'name', label: 'Organisation name', value: org.name },
        { name: 'industry', label: 'Industry', value: org.industry, optional: true },
        { name: 'contactEmail', type: 'email', label: 'Contact email', value: org.contactEmail },
        {
          name: 'contactPhone',
          type: 'tel',
          label: 'Contact phone',
          value: org.contactPhone,
          optional: true,
        },
        {
          name: 'timezone',
          label: 'Timezone',
          value: org.timezone,
          hint: 'Use a named timezone, for example Africa/Blantyre.',
        },
      ]}
      validate={(v) => {
        try {
          new Intl.DateTimeFormat('en', { timeZone: v.timezone })
        } catch {
          return 'Enter a valid timezone.'
        }
      }}
      submit={(api, v) => api.updateOrganisation(slug, v)}
      refresh={['organisation', 'session']}
      done={done}
      success="Organisation saved"
    />
  )
}
export function SettingsView() {
  const { slug, session, base } = useShell(),
    r = useRoster()
  if (waiting(...r.queries)) return <Wait queries={r.queries} />
  const org = r.org.data!,
    settings = org.settings,
    keys = [
      'allowPinEntry',
      'notifyLateArrivals',
      'notifyMissedCheckouts',
      'notifyCorrectionRequests',
      'dailySummaryEmail',
    ] as const
  const labels = [
    'Allow workplace PIN entry',
    'Notify on late arrivals',
    'Notify on missed check-outs',
    'Notify on correction requests',
    'Send a daily summary',
  ]
  return (
    <>
      <Heading
        title="Settings"
        note="Organisation details, attendance rules and account preferences."
      />
      <Panel title="Organisation profile">
        <OrgForm org={org} />
      </Panel>
      <Panel title="Workspace preferences">
        <Form
          fields={[
            {
              group: 'Attendance verification',
              name: 'minGpsAccuracyMeters',
              type: 'number',
              label: 'Maximum GPS uncertainty (metres)',
              min: 1,
              max: 500,
              value: settings.minGpsAccuracyMeters,
            },
            ...keys.map((k, i) => ({
              group: k === 'allowPinEntry' ? 'Attendance verification' : 'Notification delivery',
              name: k,
              label: labels[i],
              type: 'checkbox',
              value: settings[k] ? 'on' : '',
            })),
          ]}
          submit={(api, v) =>
            api.updateOrganisation(slug, {
              settings: {
                minGpsAccuracyMeters: Number(v.minGpsAccuracyMeters),
                ...Object.fromEntries(keys.map((k) => [k, v[k] === 'on'])),
              },
            })
          }
          refresh={['organisation', 'my-work']}
          success="Preferences saved"
        />
      </Panel>
      <Panel title="Team roles">
        <Link className="text-link" href={`${base}/employees`}>
          Manage employee and supervisor roles →
        </Link>
      </Panel>
      <Panel title="Your account">
        <Form
          fields={[
            { name: 'fullName', label: 'Full name', value: session.user.fullName },
            {
              name: 'phone',
              label: 'Phone',
              type: 'tel',
              optional: true,
              value: session.user.phone,
            },
          ]}
          submit={(api, v) => api.updateProfile({ fullName: v.fullName, phone: v.phone })}
          refresh={['session']}
          success="Profile updated"
        />
      </Panel>
    </>
  )
}
export function Help() {
  return (
    <>
      <Heading title="Help and support" />
      <Panel title="Checking in">
        <p>
          Scan the workplace poster or use its PIN. Both need a fresh location reading. Allow
          location access in your browser and try again near the workplace entrance.
        </p>
      </Panel>
      <Panel title="A shift is missing">
        <p>
          Open History in the employee app and request a correction. The reviewer can compare your
          proposed times with the original record.
        </p>
      </Panel>
      <Panel title="Contact">
        <Contact />
      </Panel>
    </>
  )
}
export function Onboarding() {
  const { slug, base } = useShell(),
    r = useRoster(),
    router = useRouter()
  if (waiting(...r.queries)) return <Wait queries={r.queries} />
  const org = r.org.data!,
    step = org.onboardingStep,
    workplaces = r.workplaces.data!,
    schedules = r.schedules.data!,
    employees = r.employees.data!
  const steps = ['organisation', 'workplace', 'hours', 'employees', 'qr', 'done'] as const
  const labels = [
    'Organisation profile',
    'First workplace',
    'Working hours',
    'Invite employees',
    'Workplace poster',
    'Setup complete',
  ]
  const index = steps.indexOf(step),
    next = steps[index + 1]
  const ready =
    step === 'workplace'
      ? workplaces.length > 0
      : step === 'hours'
        ? schedules.length > 0
        : step === 'employees'
          ? employees.length > 0
          : true
  return (
    <>
      <Heading title="Workspace setup" note={`Step ${index + 1} of 6 · ${org.name}`} />
      <ol className="steps">
        {labels.map((l, i) => (
          <li aria-current={i === index ? 'step' : undefined} key={l}>
            {i + 1}. {l}
          </li>
        ))}
      </ol>
      <Panel title={labels[index]}>
        {step === 'organisation' && <OrgForm org={org} />}
        {step === 'workplace' &&
          (workplaces.length ? (
            <p>{workplaces[0].name} is ready.</p>
          ) : (
            <WorkplaceForm done={() => {}} />
          ))}
        {step === 'hours' &&
          (schedules.length ? (
            <p>
              {schedules[0].name}: {schedules[0].startTime}–{schedules[0].endTime}
            </p>
          ) : (
            <ScheduleForm done={() => {}} />
          ))}
        {step === 'employees' &&
          (employees.length ? (
            <p>{employees.length} employee invitation(s) created.</p>
          ) : (
            <EmployeeForm workplaces={workplaces} schedules={schedules} done={() => {}} />
          ))}
        {step === 'qr' && workplaces[0] && <Poster workplace={workplaces[0]} />}
        {step === 'done' && <p>Your workforce workspace is ready.</p>}
        <div className="row">
          {next && ready && (
            <Action
              label={step === 'qr' ? 'Complete setup' : 'Continue setup'}
              refresh={['organisation']}
              submit={(api) => api.setOnboardingStep(slug, next)}
            />
          )}
          <button className="btn outline" onClick={() => router.push(`${base}/dashboard`)}>
            {step === 'done' ? 'Open dashboard' : 'Save and leave'}
          </button>
        </div>
      </Panel>
    </>
  )
}
