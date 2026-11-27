'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import {
  useAttendance,
  useAttendanceAttempts,
  useCorrections,
  useEmployees,
  useNow,
  useOrganisation,
  useSchedules,
  useWorkplaces,
} from '@/lib/api/hooks'
import {
  buildRows,
  groupBy,
  periodKey,
  summarise,
  type DayRow,
  type Granularity,
} from '@/lib/attendance/logic'
import { DEFAULT_TIMEZONE } from '@/lib/config/site'
import { addDays, formatDate, formatDuration, formatTime, localDate, startOfWeek } from '@/lib/time'
import { useShell } from './shell'
import {
  badge,
  Empty,
  Filter,
  Grid,
  Heading,
  human,
  Metrics,
  Panel,
  Wait,
  waiting,
  type Cell,
} from './work-ui'

const Trend = dynamic(() => import('./trend'), { ssr: false })
const options = (items: string[]): [string, string][] => items.map((v) => [v, human(v)])
export function useRoster() {
  const { slug } = useShell()
  const org = useOrganisation(slug),
    employees = useEmployees(slug),
    schedules = useSchedules(slug),
    workplaces = useWorkplaces(slug)
  return { org, employees, schedules, workplaces, queries: [org, employees, schedules, workplaces] }
}
export function useDayBook(days: number, live = false) {
  const roster = useRoster(),
    { slug } = useShell(),
    now = useNow()
  const tz = roster.org.data?.timezone || DEFAULT_TIMEZONE
  const today = now ? localDate(now, tz) : ''
  const [selected, setRange] = useState<{ from: string; to: string } | null>(null)
  const from = selected?.from || (today ? addDays(today, 1 - days) : ''),
    to = selected?.to || today
  const attendance = useAttendance(slug, today ? { from, to } : null, live)
  const { employees, schedules, workplaces } = roster
  const rows = useMemo(
    () =>
      now && employees.data && schedules.data && workplaces.data && attendance.data
        ? buildRows(
            {
              employees: employees.data,
              schedules: schedules.data,
              workplaces: workplaces.data,
              records: attendance.data,
            },
            { from, to },
            now,
            tz,
          )
        : [],
    [now, employees.data, schedules.data, workplaces.data, attendance.data, from, to, tz],
  )
  return {
    ...roster,
    queries: [...roster.queries, attendance],
    rows,
    now,
    tz,
    today,
    from,
    to,
    setRange,
  }
}
export function Range({
  from,
  to,
  today,
  setRange,
}: {
  from: string
  to: string
  today: string
  setRange: (r: { from: string; to: string }) => void
}) {
  return (
    <>
      <label className="field">
        From
        <input
          type="date"
          value={from}
          min={addDays(to, -365)}
          max={to}
          onChange={(e) => {
            if (e.target.value && e.target.validity.valid) setRange({ from: e.target.value, to })
          }}
        />
      </label>
      <label className="field">
        Through
        <input
          type="date"
          value={to}
          max={today < addDays(from, 365) ? today : addDays(from, 365)}
          min={from}
          onChange={(e) => {
            if (e.target.value && e.target.validity.valid) setRange({ from, to: e.target.value })
          }}
        />
      </label>
    </>
  )
}
export function DayTable({
  rows,
  tz,
  base,
  exportName,
}: {
  rows: DayRow[]
  tz: string
  base: string
  exportName?: string
}) {
  return (
    <Grid
      exportName={exportName}
      headers={[
        'Employee',
        'Date',
        'Workplace',
        'Expected',
        'Check-in',
        'Check-out',
        'Arrival',
        'Presence',
        'Verification',
        'Hours',
        'Original in / out',
      ]}
      rows={rows.map((r) => [
        {
          text: r.employee.fullName,
          view: (
            <Link className="text-link" href={`${base}/employees/${r.employee.id}`}>
              {r.employee.fullName}
            </Link>
          ),
        },
        r.date,
        r.workplace?.name || 'Unassigned',
        r.scheduledStart,
        formatTime(r.record?.checkIn?.at, tz),
        formatTime(r.record?.checkOut?.at, tz),
        badge(r.status),
        badge(r.presence === 'none' ? null : r.presence),
        badge(r.verification),
        formatDuration(r.workedMinutes),
        r.record?.original
          ? `${formatTime(r.record.original.checkInAt, tz)} / ${formatTime(r.record.original.checkOutAt, tz)}`
          : '—',
      ])}
    />
  )
}
const reportOptions = [
  'daily',
  'weekly',
  'monthly',
  'employee_punctuality',
  'absence_records',
  'working_hours',
  'workplace_comparison',
]
function SummaryTable({ rows, mode }: { rows: DayRow[]; mode: string }) {
  const group = (r: DayRow) =>
    mode === 'workplace_comparison'
      ? r.workplace?.name || 'Unassigned'
      : mode === 'employee_punctuality' || mode === 'working_hours'
        ? r.employee.fullName
        : periodKey(r.date, mode as Granularity)
  const data: Cell[][] = Array.from(groupBy(rows, group), ([key, group]) => {
    const s = summarise(group)
    return [
      key,
      s.expected,
      s.checkedIn,
      s.onTime,
      s.late,
      s.absent,
      s.pendingReview,
      formatDuration(s.workedMinutes),
    ]
  })
  return (
    <Grid
      headers={[
        human(mode),
        'Employee-days',
        'Checked in',
        'On time',
        'Late',
        'Absent',
        'Pending review',
        'Completed hours',
      ]}
      rows={data}
      exportName={`${mode}.csv`}
    />
  )
}
export function AttendanceView({ page }: { page: string }) {
  const { slug, base, session, owner, search } = useShell()
  const dashboard = page === 'dashboard',
    live = page === 'attendance/live',
    timesheets = page === 'attendance/timesheets',
    report = page === 'reports'
  const book = useDayBook(dashboard ? 7 : live ? 1 : 30, dashboard || live)
  const todayRecords = useAttendance(
    dashboard ? slug : null,
    book.today ? { from: book.today, to: book.today } : null,
    true,
  )
  const [wp, setWp] = useState(''),
    [status, setStatus] = useState(''),
    [verify, setVerify] = useState(''),
    [emp, setEmp] = useState(''),
    [mode, setMode] = useState('daily')
  const queries = dashboard ? [...book.queries, todayRecords] : book.queries
  if (waiting(...queries)) return <Wait queries={queries} />
  const { rows, today, tz, org } = book
  const scoped = rows.filter((r) => !wp || r.workplace?.id === wp)
  const day = dashboard
    ? buildRows(
        {
          employees: book.employees.data!,
          schedules: book.schedules.data!,
          workplaces: book.workplaces.data!,
          records: todayRecords.data!,
        },
        { from: today, to: today },
        book.now!,
        tz,
      ).filter((r) => !wp || r.workplace?.id === wp)
    : scoped.filter((r) => r.date === today)
  const filtered = (dashboard ? day : scoped).filter(
    (r) =>
      (!emp || emp === r.employee.id) &&
      (!status || status === r.status) &&
      (!verify || verify === r.verification) &&
      `${r.employee.fullName} ${r.employee.employeeCode}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  )
  const s = summarise(day)
  const title = dashboard
    ? owner
      ? `Hello, ${session.user.fullName.split(' ')[0]}`
      : 'Supervisor overview'
    : live
      ? 'Live attendance'
      : report
        ? 'Reports'
        : timesheets
          ? 'Timesheets'
          : 'Attendance records'
  return (
    <>
      <Heading
        title={title}
        note={
          dashboard || live
            ? `${formatDate(today, 'long')} · ${tz}`
            : report
              ? 'Compare scheduled days, punctuality and completed hours.'
              : 'Review shift history in the organisation’s local time.'
        }
      >
        {dashboard && (
          <Link className="btn primary" href={`${base}/attendance/corrections`}>
            Review corrections →
          </Link>
        )}
      </Heading>
      {owner && org.data?.onboardingStep !== 'done' && (
        <p className="notice">
          Finish setting up your organisation.{' '}
          <Link className="text-link" href={`${base}/onboarding`}>
            Resume setup →
          </Link>
        </p>
      )}
      <div className="filters">
        <Filter
          label="Workplace"
          value={wp}
          set={setWp}
          all="All workplaces"
          options={book.workplaces.data!.map((w) => [w.id, w.name])}
        />
        {!live && !dashboard && <Range {...book} />}
      </div>
      {(dashboard || live) && (
        <>
          <Metrics
            items={[
              ['Expected today', s.expected],
              ['Checked in', s.checkedIn],
              ['On time', s.onTime],
              ['Late arrivals', s.late],
              ['Not checked in', s.expected - s.checkedIn],
              ['Checked out', s.checkedOut],
            ]}
          />
          <p className="caption">
            Checked in includes on-time and late arrivals. Not checked in includes shifts still to
            start.
          </p>
        </>
      )}
      <Panel
        title={
          dashboard
            ? 'Live attendance'
            : report
              ? 'Report builder'
              : timesheets
                ? 'Employee timesheets'
                : 'Shift register'
        }
      >
        <div className="filters">
          {!dashboard && (
            <Filter
              label="Employee"
              all="All employees"
              options={book.employees.data!.map((e) => [e.id, e.fullName])}
              value={emp}
              set={setEmp}
            />
          )}
          <Filter
            label="Arrival"
            all="All statuses"
            value={status}
            set={setStatus}
            options={options(['on_time', 'late', 'not_due', 'not_checked_in', 'absent'])}
          />
          {!dashboard && (
            <Filter
              label="Verification"
              all="All states"
              value={verify}
              set={setVerify}
              options={options(['verified', 'corrected', 'pending_review'])}
            />
          )}
          {(report || timesheets) && (
            <Filter
              label="View"
              value={mode}
              set={setMode}
              options={options(report ? reportOptions : ['daily', 'weekly'])}
            />
          )}
        </div>
        {report && mode !== 'absence_records' ? (
          <SummaryTable rows={filtered} mode={mode} />
        ) : timesheets && mode === 'weekly' ? (
          <Grid
            headers={['Employee', 'Week starting', 'Completed hours', 'Missing check-outs']}
            rows={Array.from(
              groupBy(filtered, (r) => `${r.employee.id}:${startOfWeek(r.date)}`),
              ([, group]) => [
                group[0].employee.fullName,
                startOfWeek(group[0].date),
                formatDuration(summarise(group).workedMinutes),
                summarise(group).missingCheckout,
              ],
            )}
            exportName="weekly-timesheets.csv"
          />
        ) : (
          <DayTable
            rows={report ? filtered.filter((r) => r.status === 'absent') : filtered}
            tz={tz}
            base={base}
            exportName={dashboard ? undefined : 'attendance.csv'}
          />
        )}
      </Panel>
      {dashboard && <FollowUp rows={day} wp={wp} from={today} tz={tz} />}
      {(dashboard || report) && (
        <Panel title="Attendance over the selected period">
          {dashboard && (
            <div className="filters" role="group" aria-label="Analysis period">
              <Range {...book} />
            </div>
          )}
          {!scoped.length ? (
            <Empty>No attendance data for this period.</Empty>
          ) : (
            <>
              <Trend rows={scoped} compact={book.employees.data!.length <= 3} />
              <SummaryTable mode="daily" rows={scoped} />
            </>
          )}
        </Panel>
      )}
    </>
  )
}
function FollowUp({
  rows,
  wp,
  from,
  tz,
}: {
  rows: DayRow[]
  wp: string
  from: string
  tz: string
}) {
  const { slug, base } = useShell(),
    attempts = useAttendanceAttempts(slug, { from, to: from }),
    cor = useCorrections(slug),
    employees = useEmployees(slug)
  if (waiting(attempts, cor, employees)) return <Wait queries={[attempts, cor, employees]} />
  const items = rows.filter(
    (r) =>
      r.status === 'absent' || r.status === 'not_checked_in' || r.presence === 'missing_checkout',
  )
  const requests = cor.data!.filter(
    (c) =>
      c.status === 'pending' &&
      (!wp || employees.data!.find((e) => e.id === c.employeeId)?.workplaceId === wp),
  )
  return (
    <Panel title="Needs attention">
      <p>
        <Link className="text-link" href={`${base}/attendance/corrections`}>
          {requests.length} correction requests awaiting review →
        </Link>
      </p>
      <Grid
        headers={['Employee', 'Follow-up', 'Time']}
        rows={[
          ...items.map((r) => [
            r.employee.fullName,
            human(r.presence === 'missing_checkout' ? r.presence : r.status),
            r.scheduledStart,
          ]),
          ...attempts
            .data!.filter((a) => !wp || a.workplaceId === wp)
            .map((a) => [
              employees.data!.find((e) => e.id === a.employeeId)?.fullName || 'Employee',
              human(a.reason),
              formatTime(a.at, tz),
            ]),
        ]}
        empty="No missed shifts or rejected attempts to follow up today."
      />
    </Panel>
  )
}
