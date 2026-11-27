'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useCorrections } from '@/lib/api/hooks'
import { WEEKDAY_LABELS, WEEK_ORDER, formatDuration } from '@/lib/time'
import { summarise } from '@/lib/attendance/logic'
import { useShell } from './shell'
import { DayTable, useDayBook } from './attendance-data'
import {
  Action,
  badge,
  Empty,
  Filter,
  Grid,
  Heading,
  Metrics,
  Modal,
  Panel,
  Status,
  TaskModal,
  Wait,
  waiting,
  type Cell,
} from './work-ui'
import { EmployeeForm, ScheduleForm, WorkplaceForm } from './workforce-forms'
import { Boundary, Poster } from './workplace-location'
import { CorrectionList } from './corrections'

export function Workforce({ page, id }: { page: string; id?: string }) {
  const { base, owner, slug, search } = useShell(),
    book = useDayBook(id ? 30 : 1),
    cor = useCorrections(id && page === 'employees' ? slug : null)
  const [status, setStatus] = useState(''),
    [wp, setWp] = useState(''),
    [role, setRole] = useState('')
  if (waiting(...book.queries) || (id && page === 'employees' && waiting(cor)))
    return <Wait queries={[...book.queries, cor]} />
  const employees = book.employees.data!,
    workplaces = book.workplaces.data!,
    schedules = book.schedules.data!
  const supply = { workplaces, schedules },
    link = (href: string, text: string): Cell => ({
      text,
      view: (
        <Link className="text-link" href={`${base}/${href}`}>
          {text}
        </Link>
      ),
    })
  if (id && page === 'employees') {
    const e = employees.find((e) => e.id === id)
    if (!e) return <Empty>Employee not found in this workspace.</Empty>
    const history = book.rows.filter((r) => r.employee.id === id),
      s = summarise(history)
    return (
      <>
        <Heading title={e.fullName} note={`${e.employeeCode} · ${e.position}`}>
          {owner && (
            <Modal label="Edit employee">
              {(done) => <EmployeeForm employee={e} {...supply} done={done} />}
            </Modal>
          )}
        </Heading>
        <Panel title="Contact and assignment">
          <dl className="facts">
            <dt>Email</dt>
            <dd>{e.email}</dd>
            {e.phone && (
              <>
                <dt>Phone</dt>
                <dd>{e.phone}</dd>
              </>
            )}
            <dt>Workplace</dt>
            <dd>{workplaces.find((w) => w.id === e.workplaceId)?.name || 'Unassigned'}</dd>
            <dt>Schedule</dt>
            <dd>{schedules.find((s) => s.id === e.scheduleId)?.name || 'Unassigned'}</dd>
          </dl>
        </Panel>
        <Panel title="Account access">
          <p>
            {e.role === 'supervisor' ? 'Supervisor' : 'Employee'} · <Status value={e.status} />
          </p>
          {owner && (
            <div className="row">
              <Action
                label={e.status === 'deactivated' ? 'Reactivate' : 'Deactivate'}
                confirm="Change access for this employee? Attendance history will be retained."
                refresh={['employees', 'subscription']}
                submit={(api) => api.setEmployeeActive(slug, id, e.status === 'deactivated')}
              />
              {e.status === 'invited' && (
                <Action
                  label="Renew invitation"
                  refresh={['employees']}
                  submit={(api) => api.resendInvitation(slug, id)}
                />
              )}
            </div>
          )}
        </Panel>
        <Metrics
          items={[
            ['Completed hours · 30 days', formatDuration(s.workedMinutes)],
            ['Late arrivals', s.late],
            ['Missing check-outs', s.missingCheckout],
          ]}
        />
        <Panel title="Attendance history">
          <DayTable rows={history} tz={book.tz} base={base} />
        </Panel>
        <Panel title="Correction history">
          <CorrectionList
            requests={cor.data!.filter((c) => c.employeeId === id)}
            timezone={book.tz}
          />
        </Panel>
      </>
    )
  }
  if (id && page === 'workplaces') {
    const w = workplaces.find((w) => w.id === id)
    if (!w) return <Empty>Workplace not found.</Empty>
    return (
      <>
        <Heading title={w.name} note={w.address}>
          <Modal label="Edit workplace">
            {(done) => <WorkplaceForm workplace={w} done={done} />}
          </Modal>
        </Heading>
        <Panel title="Location and boundary">
          <Boundary point={w} />
        </Panel>
        <Poster key={w.credentials?.qrToken} workplace={w} />
        <Panel title="Assigned employees">
          <Grid
            headers={['Employee', 'Role']}
            rows={employees
              .filter((e) => e.workplaceId === id)
              .map((e) => [link(`employees/${e.id}`, e.fullName), e.position])}
          />
        </Panel>
        <Panel title="Today’s attendance">
          <DayTable
            rows={book.rows.filter((r) => r.workplace?.id === id && r.date === book.today)}
            tz={book.tz}
            base={base}
          />
        </Panel>
      </>
    )
  }
  if (page === 'workplaces')
    return (
      <>
        <Heading
          title="Workplaces"
          note="Manage locations and the codes your team uses to register a shift."
        >
          <Modal label="Add workplace">{(done) => <WorkplaceForm done={done} />}</Modal>
        </Heading>
        <Panel title="Workplace directory">
          <Grid
            headers={['Workplace', 'Address', 'Employees', 'Geofence', 'Status']}
            rows={workplaces.map((w) => [
              link(`workplaces/${w.id}`, w.name),
              w.address,
              employees.filter((e) => e.workplaceId === w.id && e.status !== 'deactivated').length,
              w.geofenceEnabled ? `${w.radiusMeters} m` : 'Disabled',
              badge(w.status),
            ])}
          />
        </Panel>
      </>
    )
  if (page === 'schedules')
    return (
      <>
        <Heading
          title="Work schedules"
          note="Times use the organisation’s timezone. Assign employees from their profiles."
        >
          <Modal label="Add schedule">{(done) => <ScheduleForm done={done} />}</Modal>
        </Heading>
        <Panel title="Weekly schedule">
          <Grid
            headers={[
              'Schedule',
              ...WEEK_ORDER.map((d) => WEEKDAY_LABELS[d]),
              'Grace / break',
              'Employees',
              'Actions',
            ]}
            rows={schedules.map((s) => [
              s.name,
              ...WEEK_ORDER.map((d) => (s.days.includes(d) ? `${s.startTime}–${s.endTime}` : '—')),
              `${s.flexible ? 'Flexible' : s.graceMinutes + ' min'} / ${s.breakMinutes} min`,
              employees.filter((e) => e.scheduleId === s.id).length,
              {
                text: s.name,
                view: (
                  <div className="row">
                    <Modal label="Edit" title={`Edit ${s.name}`}>
                      {(done) => <ScheduleForm done={done} schedule={s} />}
                    </Modal>
                    <Action
                      label="Delete"
                      confirm={`Delete ${s.name}? Assigned schedules must be reassigned first.`}
                      refresh={['schedules']}
                      submit={(api) => api.deleteSchedule(slug, s.id)}
                    />
                  </div>
                ),
              },
            ])}
          />
        </Panel>
      </>
    )
  return (
    <>
      <Heading
        title="Employees"
        note={
          owner
            ? 'Manage invitations, workplace assignments and employee access.'
            : 'Employees assigned to your workplaces.'
        }
      >
        {owner && (
          <TaskModal action="invite" label="Add employee">
            {(done) => <EmployeeForm done={done} {...supply} />}
          </TaskModal>
        )}
      </Heading>
      <Panel title="Employee directory">
        <div className="filters">
          <Filter
            label="Workplace"
            value={wp}
            set={setWp}
            all="All workplaces"
            options={workplaces.map((w) => [w.id, w.name])}
          />
          <Filter
            label="Account status"
            value={status}
            set={setStatus}
            all="All statuses"
            options={[
              ['active', 'Active'],
              ['invited', 'Invited'],
              ['deactivated', 'Deactivated'],
            ]}
          />
          <Filter
            label="Role"
            value={role}
            set={setRole}
            all="All roles"
            options={[
              ['employee', 'Employee'],
              ['supervisor', 'Supervisor'],
            ]}
          />
        </div>
        <Grid
          headers={[
            'Employee',
            'Employee ID',
            'Workplace',
            'Position',
            'Account',
            'Attendance today',
          ]}
          rows={employees
            .filter(
              (e) =>
                (!wp || wp === e.workplaceId) &&
                (!status || status === e.status) &&
                (!role || role === e.role) &&
                `${e.fullName} ${e.employeeCode}`.toLowerCase().includes(search.toLowerCase()),
            )
            .map((e) => [
              link(`employees/${e.id}`, e.fullName),
              e.employeeCode,
              workplaces.find((w) => w.id === e.workplaceId)?.name || 'Unassigned',
              e.position,
              badge(e.status),
              badge(book.rows.find((r) => r.employee.id === e.id)?.status || null),
            ])}
        />
      </Panel>
    </>
  )
}
