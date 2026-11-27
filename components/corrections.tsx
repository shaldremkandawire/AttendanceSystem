'use client'

import type { CorrectionRequest, Employee } from '@/lib/domain/types'
import { formatDateTime, formatTime } from '@/lib/time'
import { useCorrections, useEmployees, useOrganisation } from '@/lib/api/hooks'
import { Empty, Form, Heading, human, Modal, Panel, Status, Wait, waiting } from './work-ui'
import { useShell } from './shell'

export function CorrectionList({
  requests,
  employees = [],
  timezone,
  review = false,
}: {
  requests: CorrectionRequest[]
  employees?: Employee[]
  timezone: string
  review?: boolean
}) {
  const { slug } = useShell()
  if (!requests.length) return <Empty>No correction requests.</Empty>
  return (
    <div>
      {requests.map((r) => (
        <details className="request" key={r.id}>
          <summary>
            {employees.find((e) => e.id === r.employeeId)?.fullName} · {r.date} · {human(r.type)}{' '}
            <Status value={r.status} />
          </summary>
          <p>{r.reason}</p>
          {r.supportingInfo && <p>{r.supportingInfo}</p>}
          <dl className="facts">
            <dt>Original in / out</dt>
            <dd>
              {formatTime(r.originalCheckInAt, timezone)} /{' '}
              {formatTime(r.originalCheckOutAt, timezone)}
            </dd>
            <dt>Proposed in / out</dt>
            <dd>
              {r.proposedCheckIn || 'Unchanged'} / {r.proposedCheckOut || 'Unchanged'}
            </dd>
          </dl>
          <ol className="history">
            {r.history.map((h, i) => (
              <li key={i}>
                <strong>{human(h.action)}</strong> · {h.actorName} ·{' '}
                {formatDateTime(h.at, timezone)} {h.note && <p>{h.note}</p>}
              </li>
            ))}
          </ol>
          {review && r.status === 'pending' && (
            <Modal label="Review request">
              {(done) => (
                <Form
                  fields={[
                    {
                      name: 'decision',
                      label: 'Decision',
                      options: [
                        ['', 'Choose a decision'],
                        ['approved', 'Approve correction'],
                        ['rejected', 'Reject correction'],
                      ],
                    },
                    { name: 'note', label: 'Review note', type: 'textarea', optional: true },
                  ]}
                  submit={(api, v) =>
                    api.reviewCorrection(slug, r.id, {
                      decision: v.decision as 'approved' | 'rejected',
                      note: v.note,
                    })
                  }
                  done={done}
                  button="Record decision"
                  refresh={['corrections', 'attendance', 'my-corrections', 'my-attendance']}
                />
              )}
            </Modal>
          )}
        </details>
      ))}
    </div>
  )
}
export function Corrections() {
  const { slug } = useShell(),
    q = useCorrections(slug),
    employees = useEmployees(slug),
    org = useOrganisation(slug)
  if (waiting(q, employees, org)) return <Wait queries={[q, employees, org]} />
  return (
    <>
      <Heading
        title="Correction requests"
        note="Compare the original record with the requested times before recording a decision."
      />
      <Panel title="Requests and decisions">
        <CorrectionList
          requests={q.data!}
          employees={employees.data!}
          timezone={org.data!.timezone}
          review
        />
      </Panel>
    </>
  )
}
