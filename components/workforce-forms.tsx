'use client'

import { useState } from 'react'
import type {
  Employee,
  EmployeeInput,
  Schedule,
  ScheduleInput,
  Workplace,
  WorkplaceInput,
} from '@/lib/domain/types'
import { WEEKDAY_NAMES, WEEK_ORDER } from '@/lib/time'
import { GEOFENCE } from '@/lib/config/map'
import { Form, type FieldSpec } from './work-ui'
import { useShell } from './shell'
import { Boundary } from './workplace-location'
import { shiftLengthMinutes } from '@/lib/attendance/logic'

export function EmployeeForm({
  employee: e,
  workplaces,
  schedules,
  done,
}: {
  employee?: Employee
  workplaces: Workplace[]
  schedules: Schedule[]
  done: () => void
}) {
  const { slug } = useShell()
  return (
    <Form
      done={done}
      refresh={['employees', 'subscription', 'tenants']}
      button={e ? 'Save employee' : 'Create invitation'}
      fields={[
        { group: 'Identity and contact', name: 'fullName', label: 'Full name', value: e?.fullName },
        {
          group: 'Identity and contact',
          name: 'employeeCode',
          label: 'Employee ID',
          value: e?.employeeCode,
        },
        {
          group: 'Identity and contact',
          name: 'email',
          label: 'Email address',
          type: 'email',
          value: e?.email,
        },
        {
          group: 'Identity and contact',
          name: 'phone',
          label: 'Phone',
          type: 'tel',
          optional: true,
          value: e?.phone,
        },
        { group: 'Assignment and access', name: 'position', label: 'Position', value: e?.position },
        {
          group: 'Assignment and access',
          name: 'workplaceId',
          label: 'Assigned workplace',
          value: e?.workplaceId || '',
          optional: true,
          options: [['', 'Unassigned'], ...workplaces.map((w): [string, string] => [w.id, w.name])],
        },
        {
          group: 'Assignment and access',
          name: 'scheduleId',
          label: 'Working schedule',
          value: e?.scheduleId || '',
          optional: true,
          options: [['', 'Unassigned'], ...schedules.map((s): [string, string] => [s.id, s.name])],
        },
        {
          group: 'Assignment and access',
          name: 'role',
          label: 'Role',
          value: e?.role,
          options: [
            ['employee', 'Employee'],
            ['supervisor', 'Supervisor of assigned workplace'],
          ],
        },
      ]}
      submit={(api, v) => {
        const input: EmployeeInput = {
          fullName: v.fullName,
          email: v.email,
          employeeCode: v.employeeCode,
          phone: v.phone,
          position: v.position,
          workplaceId: v.workplaceId || null,
          scheduleId: v.scheduleId || null,
          role: v.role as EmployeeInput['role'],
        }
        return e ? api.updateEmployee(slug, e.id, input) : api.createEmployee(slug, input)
      }}
    />
  )
}
export function WorkplaceForm({ workplace: w, done }: { workplace?: Workplace; done: () => void }) {
  const { slug } = useShell(),
    [point, setPoint] = useState<WorkplaceInput | null>(w || null)
  return (
    <div
      onChange={(e) => {
        const form = (e.target as HTMLInputElement).form
        if (!form) return
        const data = new FormData(form)
        const lat = data.get('latitude'),
          lng = data.get('longitude'),
          radius = data.get('radiusMeters')
        if (lat && lng && radius && Math.abs(Number(lat)) <= 90 && Math.abs(Number(lng)) <= 180)
          setPoint({
            name: '',
            address: '',
            latitude: Number(lat),
            longitude: Number(lng),
            radiusMeters: Number(radius),
            geofenceEnabled: true,
          })
      }}
    >
      <Form
        done={done}
        refresh={['workplaces', 'my-work']}
        button={w ? 'Save workplace' : 'Create workplace and codes'}
        fields={[
          { group: 'Workplace details', name: 'name', label: 'Workplace name', value: w?.name },
          {
            group: 'Workplace details',
            name: 'address',
            label: 'Street address',
            value: w?.address,
          },
          {
            group: 'Workplace details',
            name: 'status',
            label: 'Workplace status',
            options: [
              ['active', 'Active'],
              ['inactive', 'Inactive'],
            ],
            value: w?.status,
          },
          {
            group: 'Attendance boundary',
            name: 'latitude',
            label: 'Latitude',
            type: 'number',
            min: -90,
            max: 90,
            step: 'any',
            value: w?.latitude,
          },
          {
            group: 'Attendance boundary',
            name: 'longitude',
            label: 'Longitude',
            type: 'number',
            min: -180,
            max: 180,
            step: 'any',
            value: w?.longitude,
          },
          {
            group: 'Attendance boundary',
            name: 'radiusMeters',
            label: 'Allowed radius (metres)',
            type: 'number',
            min: GEOFENCE.minRadius,
            max: GEOFENCE.maxRadius,
            value: w?.radiusMeters || GEOFENCE.defaultRadius,
          },
        ]}
        submit={(api, v) => {
          const input: WorkplaceInput = {
            name: v.name,
            address: v.address,
            latitude: Number(v.latitude),
            longitude: Number(v.longitude),
            radiusMeters: Number(v.radiusMeters),
            geofenceEnabled: true,
            status: v.status as WorkplaceInput['status'],
          }
          return w ? api.updateWorkplace(slug, w.id, input) : api.createWorkplace(slug, input)
        }}
      />
      {point && <Boundary point={point} />}
    </div>
  )
}
export function ScheduleForm({ schedule: s, done }: { schedule?: Schedule; done: () => void }) {
  const { slug } = useShell()
  const fields: FieldSpec[] = [
    { name: 'name', label: 'Schedule name', value: s?.name },
    ...WEEK_ORDER.map((day) => ({
      group: 'Working days',
      name: `day${day}`,
      type: 'checkbox',
      label: WEEKDAY_NAMES[day],
      value: (s ? s.days.includes(day) : day >= 1 && day <= 5) ? 'on' : '',
    })),
    {
      group: 'Shift hours',
      name: 'startTime',
      type: 'time',
      label: 'Start time',
      value: s?.startTime || '08:00',
    },
    {
      group: 'Shift hours',
      name: 'endTime',
      type: 'time',
      label: 'End time',
      value: s?.endTime || '17:00',
      hint: 'An end at or before the start means the next day.',
    },
    {
      group: 'Time rules',
      name: 'graceMinutes',
      type: 'number',
      label: 'Grace period (minutes)',
      min: 0,
      max: 240,
      value: s?.graceMinutes ?? 10,
    },
    {
      group: 'Time rules',
      name: 'breakMinutes',
      type: 'number',
      label: 'Unpaid break (minutes)',
      min: 0,
      max: 240,
      value: s?.breakMinutes ?? 0,
    },
    {
      group: 'Time rules',
      name: 'flexible',
      label: 'Flexible start — record presence without judging lateness',
      type: 'checkbox',
      value: s?.flexible ? 'on' : '',
    },
  ]
  return (
    <Form
      fields={fields}
      done={done}
      refresh={['schedules', 'my-work']}
      validate={(v) =>
        !WEEK_ORDER.some((d) => v[`day${d}`])
          ? 'Choose at least one working day.'
          : Number(v.breakMinutes) >= shiftLengthMinutes(v.startTime, v.endTime)
            ? 'The break must be shorter than the shift.'
            : undefined
      }
      submit={(api, v) => {
        const input: ScheduleInput = {
          name: v.name,
          days: WEEK_ORDER.filter((d) => v[`day${d}`]),
          startTime: v.startTime,
          endTime: v.endTime,
          graceMinutes: Number(v.graceMinutes),
          breakMinutes: Number(v.breakMinutes),
          flexible: v.flexible === 'on',
        }
        return s ? api.updateSchedule(slug, s.id, input) : api.createSchedule(slug, input)
      }}
    />
  )
}
