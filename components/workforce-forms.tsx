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
import { DATA_SOURCE } from '@/lib/api/client'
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
  const emailLocked = Boolean(e?.membershipId)
  return (
    <Form
      done={done}
      refresh={['employees', 'subscription', 'tenants', 'organisation', 'onboarding']}
      button={e ? 'Save employee' : 'Create invitation'}
      fields={[
        {
          group: 'Identity and contact',
          name: 'fullName',
          label: 'Full name',
          value: e?.fullName,
          maxLength: 120,
        },
        {
          group: 'Identity and contact',
          name: 'employeeCode',
          label: 'Employee ID',
          value: e?.employeeCode,
          maxLength: 50,
        },
        {
          group: 'Identity and contact',
          name: 'email',
          label: 'Email address',
          type: 'email',
          value: e?.email,
          maxLength: 254,
          readOnly: emailLocked,
          hint: emailLocked
            ? 'Email cannot be changed once the employee has accepted their invitation.'
            : undefined,
        },
        {
          group: 'Identity and contact',
          name: 'phone',
          label: 'Phone',
          type: 'tel',
          optional: true,
          value: e?.phone,
          maxLength: 40,
        },
        {
          group: 'Assignment and access',
          name: 'position',
          label: 'Position',
          value: e?.position,
          maxLength: 100,
        },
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
      validate={(v) => {
        if (v.fullName.length < 2 || v.fullName.length > 120) {
          return 'Full name must be between 2 and 120 characters.'
        }
        if (v.employeeCode.length < 1 || v.employeeCode.length > 50) {
          return 'Employee ID must be between 1 and 50 characters.'
        }
        if (v.position.length < 1 || v.position.length > 100) {
          return 'Position must be between 1 and 100 characters.'
        }
        if (v.phone && v.phone.length > 40) {
          return 'Phone number must be 40 characters or fewer.'
        }
      }}
      submit={(api, v) => {
        const input: EmployeeInput = {
          fullName: v.fullName,
          email: v.email,
          employeeCode: v.employeeCode,
          phone: v.phone || undefined,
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
          radius = data.get('radiusMeters'),
          accuracy = data.get('maxAccuracyMetres')
        if (lat && lng && radius && Math.abs(Number(lat)) <= 90 && Math.abs(Number(lng)) <= 180)
          setPoint({
            name: '',
            address: '',
            latitude: Number(lat),
            longitude: Number(lng),
            radiusMeters: Number(radius),
            maxAccuracyMetres: accuracy ? Number(accuracy) : undefined,
            geofenceEnabled: true,
          })
      }}
    >
      <Form
        done={done}
        refresh={['workplaces', 'my-work', 'organisation', 'onboarding']}
        button={w ? 'Save workplace' : 'Create workplace and codes'}
        fields={[
          {
            group: 'Workplace details',
            name: 'name',
            label: 'Workplace name',
            value: w?.name,
            maxLength: 120,
          },
          {
            group: 'Workplace details',
            name: 'address',
            label: 'Street address',
            value: w?.address,
            maxLength: 300,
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
            min: 1,
            max: 1000,
            value: w?.radiusMeters || GEOFENCE.defaultRadius,
          },
          {
            group: 'Attendance boundary',
            name: 'maxAccuracyMetres',
            label: 'Maximum GPS uncertainty (metres)',
            type: 'number',
            optional: true,
            min: 1,
            max: 500,
            value: w?.maxAccuracyMetres ?? 50,
          },
        ]}
        validate={(v) => {
          const lat = Number(v.latitude)
          const lng = Number(v.longitude)
          const radius = Number(v.radiusMeters)
          if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
            return 'Latitude must be between -90 and 90.'
          }
          if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
            return 'Longitude must be between -180 and 180.'
          }
          if (!Number.isInteger(radius) || radius < 1 || radius > 1000) {
            return 'Allowed radius must be a whole number from 1 to 1000 metres.'
          }
          if (v.maxAccuracyMetres) {
            const acc = Number(v.maxAccuracyMetres)
            if (!Number.isInteger(acc) || acc < 1 || acc > 500) {
              return 'Maximum GPS uncertainty must be a whole number from 1 to 500 metres.'
            }
          }
        }}
        submit={(api, v) => {
          const input: WorkplaceInput = {
            name: v.name,
            address: v.address,
            latitude: Number(v.latitude),
            longitude: Number(v.longitude),
            radiusMeters: Number(v.radiusMeters),
            ...(v.maxAccuracyMetres ? { maxAccuracyMetres: Number(v.maxAccuracyMetres) } : {}),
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
    { name: 'name', label: 'Schedule name', value: s?.name, maxLength: 120 },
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
    ...(DATA_SOURCE === 'sample'
      ? [
          {
            group: 'Time rules',
            name: 'flexible',
            label: 'Flexible start — record presence without judging lateness',
            type: 'checkbox',
            value: s?.flexible ? 'on' : '',
          } satisfies FieldSpec,
        ]
      : []),
  ]
  return (
    <Form
      fields={fields}
      done={done}
      refresh={['schedules', 'my-work', 'organisation', 'onboarding']}
      validate={(v) =>
        !WEEK_ORDER.some((d) => v[`day${d}`])
          ? 'Choose at least one working day.'
          : !Number.isInteger(Number(v.graceMinutes)) ||
              Number(v.graceMinutes) < 0 ||
              Number(v.graceMinutes) > 240
            ? 'Grace period must be between 0 and 240 minutes.'
            : !Number.isInteger(Number(v.breakMinutes)) ||
                Number(v.breakMinutes) < 0 ||
                Number(v.breakMinutes) > 240
              ? 'Break duration must be between 0 and 240 minutes.'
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
          flexible: DATA_SOURCE === 'sample' ? v.flexible === 'on' : false,
        }
        return s ? api.updateSchedule(slug, s.id, input) : api.createSchedule(slug, input)
      }}
    />
  )
}
