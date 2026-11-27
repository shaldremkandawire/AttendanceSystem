'use client'

import Link from 'next/link'
import { useState } from 'react'
import { MapPin, ScanLine } from 'lucide-react'
import { useMyAttendance, useMyCorrections, useMyWorkContext, useNow } from '@/lib/api/hooks'
import type { CorrectionType } from '@/lib/domain/types'
import { isOvernight, resolveDay } from '@/lib/attendance/logic'
import {
  addDays,
  formatDate,
  formatDuration,
  formatTime,
  localDate,
  WEEK_ORDER,
  WEEKDAY_NAMES,
  weekdayOf,
} from '@/lib/time'
import { Clock, Pending } from './clock'
import { CorrectionList } from './corrections'
import {
  Form,
  Grid,
  Heading,
  human,
  Metrics,
  TaskModal,
  Panel,
  Status,
  Wait,
  waiting,
} from './work-ui'
import { SignOut, useShell } from './shell'
import { Range } from './attendance-data'

export function EmployeeApp({ page }: { page: string }) {
  const { session } = useShell(),
    work = useMyWorkContext(),
    now = useNow(),
    tz = work.data?.organisation.timezone || 'Africa/Blantyre'
  const today = now ? localDate(now, tz) : '',
    yesterday = today ? addDays(today, -1) : ''
  const [selected, setRange] = useState<{ from: string; to: string } | null>(null)
  const range = selected || {
    from: today ? addDays(today, page === 'history' ? -29 : -1) : '',
    to: today,
  }
  const records = useMyAttendance(today ? range : null),
    cor = useMyCorrections()
  if (waiting(work, records, cor) || !now) return <Wait queries={[work, records, cor]} />
  const ctx = work.data!,
    { employee: e, workplace, schedule: s } = ctx
  const prior = records.data!.find(
    (r) =>
      r.date === yesterday &&
      r.checkIn &&
      !r.checkOut &&
      isOvernight(r.scheduledStart, r.scheduledEnd),
  )
  const record = prior || records.data!.find((r) => r.date === today) || null
  const row = resolveDay({
    date: record?.date || today,
    now,
    timezone: tz,
    employee: e,
    schedule: s,
    record,
    workplace: null,
  })
  const complete = Boolean(record?.checkOut),
    action = record?.checkIn ? 'check_out' : 'check_in'
  if (page === 'clock')
    return (
      <Clock work={ctx} complete={complete} action={action} shiftDate={record?.date || today} />
    )
  if (page === 'profile')
    return (
      <>
        <Heading title="My profile" note={`${ctx.organisation.name} · ${e.employeeCode}`} />
        <Panel title={e.fullName}>
          <p>
            {e.position} · {workplace?.name || 'No assigned workplace'}
          </p>
          <p>{e.email}</p>
          <Status value={e.status} />
        </Panel>
        <Panel title="Contact details">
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
            refresh={['session', 'my-work', 'employees']}
            submit={(api, v) => api.updateProfile({ fullName: v.fullName, phone: v.phone })}
            success="Profile updated"
          />
        </Panel>
        <SignOut />
      </>
    )
  if (page === 'schedule')
    return (
      <>
        <Heading
          title="My schedule"
          note={`${workplace?.name || 'No workplace assigned'} · ${tz}`}
        />
        <Panel title={s?.name || 'No schedule assigned'}>
          {s ? (
            <>
              <Grid
                headers={['Day', 'Working hours']}
                rows={WEEK_ORDER.map((d) => [
                  WEEKDAY_NAMES[d],
                  s.days.includes(d)
                    ? `${s.startTime}–${s.endTime}${isOvernight(s.startTime, s.endTime) ? ' (+1 day)' : ''}`
                    : 'Rest day',
                ])}
              />
              <p>
                {s.flexible ? 'Flexible start' : `${s.graceMinutes} min grace period`} ·{' '}
                {s.breakMinutes} min break
              </p>
            </>
          ) : (
            <p>Ask your supervisor for a working schedule.</p>
          )}
        </Panel>
      </>
    )
  if (page === 'history')
    return (
      <>
        <Heading
          title="My attendance"
          note="Recorded times and the decisions behind any changes."
        />
        <Pending work={ctx} />
        <Panel title="Shift history">
          <div className="filters">
            <Range {...range} today={today} setRange={setRange} />
          </div>
          <Grid
            headers={[
              'Date',
              'Check-in',
              'Check-out',
              'Hours',
              'Verification',
              'Original in / out',
            ]}
            rows={[...records.data!]
              .sort((a, b) => b.date.localeCompare(a.date))
              .map((r) => {
                const day = resolveDay({
                  employee: e,
                  schedule: s,
                  record: r,
                  workplace: null,
                  now,
                  timezone: tz,
                  date: r.date,
                })
                return [
                  r.date,
                  formatTime(r.checkIn?.at, tz),
                  formatTime(r.checkOut?.at, tz),
                  formatDuration(day?.workedMinutes),
                  human(day?.verification || 'unconfirmed'),
                  r.original
                    ? `${formatTime(r.original.checkInAt, tz)} / ${formatTime(r.original.checkOutAt, tz)}`
                    : '—',
                ]
              })}
          />
        </Panel>
        <Panel title="My correction requests">
          <TaskModal action="correct-shift" label="Request correction">
            {(done) => (
              <Form
                fields={[
                  {
                    group: 'Shift to correct',
                    name: 'date',
                    label: 'Shift date',
                    type: 'date',
                    max: today,
                    value: today,
                  },
                  {
                    name: 'type',
                    group: 'Shift to correct',
                    label: 'Correction type',
                    options: [
                      'missed_check_in',
                      'missed_check_out',
                      'connection_failed',
                      'location_unverified',
                      'incorrect_record',
                    ].map((v) => [v, human(v)]),
                  },
                  {
                    name: 'proposedCheckIn',
                    group: 'Proposed times',
                    label: 'Proposed check-in',
                    type: 'time',
                    optional: true,
                  },
                  {
                    name: 'proposedCheckOut',
                    group: 'Proposed times',
                    label: 'Proposed check-out',
                    type: 'time',
                    optional: true,
                  },
                  {
                    group: 'Reason and evidence',
                    name: 'reason',
                    label: 'Reason',
                    type: 'textarea',
                  },
                  {
                    name: 'supportingInfo',
                    group: 'Reason and evidence',
                    label: 'Supporting details',
                    type: 'textarea',
                    optional: true,
                  },
                ]}
                validate={(v) =>
                  !v.proposedCheckIn && !v.proposedCheckOut
                    ? 'Enter at least one proposed time.'
                    : undefined
                }
                submit={(api, v) =>
                  api.createCorrection({
                    date: v.date,
                    type: v.type as CorrectionType,
                    reason: v.reason,
                    proposedCheckIn: v.proposedCheckIn || undefined,
                    proposedCheckOut: v.proposedCheckOut || undefined,
                    supportingInfo: v.supportingInfo,
                  })
                }
                done={done}
                refresh={['my-corrections', 'corrections', 'notifications']}
                button="Submit for review"
              />
            )}
          </TaskModal>
          <CorrectionList requests={cor.data!} timezone={tz} />
        </Panel>
      </>
    )
  return (
    <>
      <Heading
        title={`Hello, ${session.user.fullName.split(' ')[0]}`}
        note={formatDate(today, 'long')}
      />
      <Pending work={ctx} />
      <section className="shift-card">
        <p className="eyebrow">Your shift</p>
        <h2>{workplace?.name || 'No assigned workplace'}</h2>
        <p>
          <MapPin size={16} /> {workplace?.address || 'Contact your supervisor for an assignment.'}
        </p>
        <hr />
        <p>
          {prior
            ? 'Overnight shift'
            : s?.days.includes(weekdayOf(today))
              ? 'Scheduled today'
              : 'No scheduled shift today'}
        </p>
        <strong>{row ? `${row.scheduledStart} – ${row.scheduledEnd}` : '—'}</strong>
        <p>
          <Status value={row?.presence === 'none' ? row.status : row?.presence} />
        </p>
        <Link className="btn primary" href={complete ? '/employee/history' : '/employee/clock'}>
          <ScanLine size={18} />
          {complete ? 'View completed shift' : action === 'check_in' ? 'Clock in' : 'Clock out'}
        </Link>
      </section>
      <Metrics
        items={[
          ['Check-in', formatTime(record?.checkIn?.at, tz)],
          ['Recorded hours', formatDuration(row?.workedMinutes)],
        ]}
      />
      <Link className="text-link" href="/employee/history">
        View history or request a correction →
      </Link>
    </>
  )
}
