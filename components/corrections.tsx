'use client'

import type { CorrectionRequest, Employee } from '@/lib/domain/types'
import { formatDate, formatDateTime, formatTime } from '@/lib/time'
import { invalidate, useCorrections, useEmployees, useOrganisation } from '@/lib/api/hooks'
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
  const { slug, session } = useShell()
  if (!requests.length) return <Empty>No correction requests.</Empty>
  return (
    <div>
      {requests.map((r) => {
        const isSelf = Boolean(r.requestedBy && r.requestedBy === session.user.id)
        const requesterName = employees.find((e) => e.id === r.employeeId)?.fullName
        return (
          <details className="request" key={r.id}>
            <summary>
              {requesterName && `${requesterName} · `}<time dateTime={r.date}>{formatDate(r.date, 'numeric')}</time> · {human(r.type)} <Status value={r.status} />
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
                  <strong>{human(h.action)}</strong> ·{' '}
                  {h.actorName === session.user.id ? session.user.fullName : h.actorName} ·{' '}
                  {formatDateTime(h.at, timezone)} {h.note && <p>{h.note}</p>}
                </li>
              ))}
            </ol>
            {review && r.status === 'pending' && (
              isSelf ? (
                <p className="caption">You cannot review your own correction request.</p>
              ) : (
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
                        {
                          name: 'note',
                          label: 'Review note',
                          type: 'textarea',
                          optional: r.type !== 'credential_exception',
                          maxLength: 2000,
                        },
                      ]}
                      validate={(v) => {
                        if (v.decision !== 'approved' && v.decision !== 'rejected') {
                          return 'Choose approve or reject.'
                        }
                        if (v.note && v.note.length > 2000) {
                          return 'Review note must be 2000 characters or fewer.'
                        }
                        if (r.type === 'credential_exception' && v.note.trim().length < 5) {
                          return 'Add a review note of at least five characters for this attendance exception.'
                        }
                      }}
                      submit={async (api, v) => {
                        try {
                          return await api.reviewCorrection(slug, r.id, {
                            decision: v.decision as 'approved' | 'rejected',
                            note: v.note || undefined,
                          })
                        } catch (error) {
                          await invalidate('corrections')
                          throw error
                        }
                      }}
                      done={done}
                      button="Record decision"
                      refresh={[
                        'corrections',
                        'attendance',
                        'attendance-live',
                        'attendance-records',
                        'timesheets',
                        'my-corrections',
                        'my-attendance',
                        'dashboard-summary',
                        'reports',
                      ]}
                    />
                  )}
                </Modal>
              )
            )}
          </details>
        )
      })}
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
