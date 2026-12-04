'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { Check, Info, ShieldOff, X } from 'lucide-react'
import { personalSecurity, registerCredential, supportsVerification, type SecurityPolicy } from '@/lib/attendance/security'
import { DATA_SOURCE } from '@/lib/api/client'
import { ApiError, isConflictError } from '@/lib/api/errors'
import { useApiAction, useApiQuery, useEmployees } from '@/lib/api/hooks'
import { formatDateTime } from '@/lib/time'
import { Action, Empty, Form, Grid, human, Modal, Panel, Status, Wait, waiting } from './work-ui'
import { useShell } from './shell'
import type { components } from '@/docs/contracts/v1/api-types'

const policies: Record<SecurityPolicy, string> = {
  optional: 'Optional', required: 'Approved credential required', required_non_backup: 'Approved non-backup credential required',
}
export const exceptionUrl = '/employee/history?action=credential-exception'

function classification(key: { backupEligible: boolean; backedUp: boolean }) {
  if (!key.backupEligible) return 'Non-backup credential'
  return key.backedUp ? 'Backup eligible · backed up' : 'Backup eligible'
}

export function useEmployeeCredentials(slug: string, enabled: boolean) {
  return useApiQuery(enabled ? ['my-credentials', slug] : null, () => personalSecurity.mine(slug), {
    refreshInterval: (rows) => rows?.some(row => row.status === 'pending') ? 15000 : 0,
  })
}

export function EmployeeSecurity({ policy, timezone, keys }: {
  policy?: SecurityPolicy
  timezone: string
  keys: ReturnType<typeof useEmployeeCredentials>
}) {
  const { slug } = useShell()
  const { pending, run } = useApiAction()
  const active = useRef<AbortController | null>(null)
  useEffect(() => () => active.current?.abort(), [])
  const credentials = keys.data ?? []
  const approved = credentials.some((key) => key.status === 'approved')
  const pendingApproval = credentials.some((key) => key.status === 'pending')
  const register = async () => {
    if (active.current || pendingApproval) return
    const controller = new AbortController()
    active.current = controller
    try {
      await run(() => registerCredential(slug, controller.signal), {
        success: 'Registration sent for employer approval', invalidate: ['my-credentials'],
      })
    } finally {
      active.current = null
    }
  }
  const registerButton = <button type="button" className="btn outline" disabled={pending}
    aria-busy={pending} onClick={register}>
    {pending ? 'Verifying with your device…' : credentials.length ? 'Register replacement credential' : 'Register attendance credential'}
  </button>
  return <section id="attendance-registration" className="panel">
    <h2>Attendance credential</h2>
    <p>{policy ? policies[policy] : 'Policy unavailable'}. {policy === 'optional' ? 'Registration is optional for this workplace.' : 'Secured attendance requires an approved credential and verification for each clock action.'}</p>
    {waiting(keys) ? <Wait queries={[keys]} inline /> : <>
      {!credentials.length ? (
        <>
          <h3>Register your attendance device</h3>
          <p>
            Register the device you intend to use for attendance with your employer. Your employer
            confirms your identity in person and approves the registration.
          </p>
          <ol className="registration-steps">
            <li>Have your employer verify your identity in person.</li>
            <li>Follow the browser prompt to use your screen lock or security key.</li>
            <li>Wait for employer approval before using this credential for attendance.</li>
          </ol>
        </>
      ) : pendingApproval ? (
        <p role="status">Registration awaiting employer approval. This status refreshes automatically.</p>
      ) : approved ? (
        <p role="status">Your account has an approved attendance credential. Use the authenticator you registered to record attendance.</p>
      ) : (
        <p>Your previous credential is no longer active. Contact your employer to verify your identity and register a replacement.</p>
      )}
      {credentials.map((key) => <p key={key.id} className="caption">
        <Status value={key.status} /> Registered <time dateTime={key.createdAt}>{formatDateTime(key.createdAt, timezone)}</time> · {classification(key)}
      </p>)}
      {supportsVerification() ? (
        !pendingApproval && (approved ? <details>
          <summary>Lost or replaced your phone?</summary>
          <p>On your new device, register a replacement with your employer. Approving it revokes the previous credential.</p>
          {registerButton}
        </details> : registerButton)
      ) : (
        <p>This browser cannot use WebAuthn. Use a supported device or request an exception.</p>
      )}
      {pendingApproval && <button className="btn outline" disabled={keys.isValidating} onClick={() => void keys.mutate()}>Check approval status</button>}
      <p><Link className="text-link" href={exceptionUrl}>Request an attendance exception →</Link></p>
    </>}
  </section>
}

/**
 * Employer registration management. All rows come from the live credential
 * directory and employee list; no device details are fabricated.
 */
export function EmployerSecurity({ policy, timezone }: { policy?: SecurityPolicy; timezone: string }) {
  const { slug, member } = useShell()
  const keys = useApiQuery(DATA_SOURCE === 'api' ? ['credential-directory', slug] : null, () => personalSecurity.directory(slug))
  const indicators = useApiQuery(DATA_SOURCE === 'api' ? ['security-indicators', slug] : null, () => personalSecurity.indicators(slug))
  const employees = useEmployees(slug)
  const [selected, setSelected] = useState('')
  const queries = [keys, indicators, employees]
  const employeeName = (id: string) => employees.data?.find((employee) => employee.id === id)?.fullName ?? id
  const directory = keys.data ?? []
  const allEmployees = employees.data ?? []
  const registeredIds = new Set(directory.map((key) => key.employeeId))
  const visibleDirectory = directory.filter((key) => !selected || key.employeeId === selected)
  const unregistered = allEmployees.filter(
    (employee) => !registeredIds.has(employee.id) && (!selected || employee.id === selected),
  )

  const details = (key: components['schemas']['PersonalCredentialStatus']) => (
    <Modal
      label="View registration details"
      triggerClassName="btn outline icon-action"
      triggerContent={<><span className="action-icon" aria-hidden="true"><Info size={16} /></span><span className="action-label">View registration details</span></>}
      triggerLabel="View registration details"
      triggerTitle="View registration details"
    >
      {() => (
        <>
        <dl className="detail-list">
          <dt>Employee</dt><dd>{employeeName(key.employeeId)}</dd>
          <dt>Status</dt><dd>{human(key.status)}</dd>
          <dt>Registered</dt><dd><time dateTime={key.createdAt}>{formatDateTime(key.createdAt, timezone)}</time></dd>
          <dt>Security classification</dt><dd>{classification(key)}</dd>
        </dl>
        <p className="caption">Approval time and last successful verification are unavailable.
          These details cannot identify a particular phone.</p>
        </>
      )}
    </Modal>
  )

  return <Panel title="Attendance security">
    {policy && <Form key={policy} fields={[{
      name: 'policy', label: 'Personal verification policy', value: policy, options: Object.entries(policies),
    }]} button="Save attendance policy" submit={(_, values) => personalSecurity.policy(slug, values.policy as SecurityPolicy)}
      success="Attendance policy saved" refresh={['organisation', 'my-work', 'audit-logs']} />}
    <p className="caption">
      {policy === 'required'
        ? 'Every attendance attempt must be verified by an approved credential.'
        : policy === 'required_non_backup'
          ? 'Every attempt must use an approved credential that cannot be restored from an authenticator backup.'
          : policy === 'optional' ? 'Credentials are optional for workplace QR and PIN attendance.' : 'Attendance policy unavailable.'}{' '}
      A credential proves that a registered authenticator responded, not who is holding the phone.
      Some passkeys synchronise between devices, so strict single-device verification may not be
      supported on every smartphone. Under the non-backup policy a synced passkey cannot be
      approved. Employees who lose a device register a new credential for you to review.
    </p>
    <h3>Registration management</h3>
    <p>
      Ask the employee to sign in on their own attendance device and start registration there.
      Verify their identity in person, then approve the pending registration below. Approving a
      replacement revokes the previous credential.
    </p>
    {waiting(...queries) ? <Wait queries={queries} inline /> : <>
      <label className="field">
        Employee
        <select value={selected} onChange={(event) => setSelected(event.target.value)}>
          <option value="">All employees</option>
          {allEmployees.map((employee) => (
            <option key={employee.id} value={employee.id}>{employee.fullName}</option>
          ))}
        </select>
      </label>
      <Grid
        className="attendance-table review-table"
        headers={['Employee', 'Status', 'Registered', 'Security', 'Review']}
        rows={[
          ...visibleDirectory.map((key) => [
            employeeName(key.employeeId),
            { text: human(key.status), view: <Status value={key.status} /> },
            { text: key.createdAt, view: <time dateTime={key.createdAt}>{formatDateTime(key.createdAt, timezone)}</time> },
            classification(key),
            {
              text: key.status,
              view: <div key={key.id} className="row review-actions">
                {key.employeeId === member?.employeeId ? (
                  <span className="caption">Independent review required</span>
                ) : (
                  <>
                    {key.status === 'pending' && (
                      <>
                        <Action compact icon={<Check size={16} />} label="Approve registration"
                          success="Registration approved"
                          confirm={`Confirm that you verified ${employeeName(key.employeeId)}'s identity, then approve this registration?`}
                          submit={async () => {
                            try {
                              return await personalSecurity.review(slug, key.id, 'approve')
                            } catch (error) {
                              if (isConflictError(error) && policy === 'required_non_backup' && key.backupEligible) {
                                throw new ApiError('conflict', 'Approval was not recorded. This passkey supports backup; your policy requires a non-backup credential. Refresh the registration before reviewing again.')
                              }
                              throw error
                            }
                          }}
                          refresh={['credential-directory', 'my-credentials', 'audit-logs', 'security-indicators']} />
                        <Action compact icon={<X size={16} />} label="Reject registration"
                          success="Registration rejected"
                          confirm={`Reject this registration for ${employeeName(key.employeeId)}?`}
                          submit={() => personalSecurity.review(slug, key.id, 'reject')}
                          refresh={['credential-directory', 'my-credentials', 'audit-logs', 'security-indicators']} />
                      </>
                    )}
                    {key.status === 'approved' && (
                      <Action compact icon={<ShieldOff size={16} />} label="Revoke credential"
                        success="Credential revoked"
                        confirm={`Revoke the attendance credential for ${employeeName(key.employeeId)}? They will need a replacement.`}
                        submit={() => personalSecurity.review(slug, key.id, 'revoke')}
                        refresh={['credential-directory', 'my-credentials', 'audit-logs', 'security-indicators']} />
                    )}
                  </>
                )}
                {details(key)}
              </div>,
            },
          ]),
          ...unregistered.map((employee) => [
            employee.fullName,
            { text: 'Unregistered', view: <Status value="unregistered" /> },
            '—',
            '—',
            { text: 'unregistered', view: <span className="caption">No registration to review</span> },
          ]),
        ]}
        empty="No employees or attendance registrations to review."
      />
      <h3>Review indicators · past seven days</h3>
      {indicators.data!.length ? <><p>These signals warrant review; they do not prove misconduct.</p>
        <Grid className="attendance-table" headers={['Employee', 'Indicator', 'Count']} rows={indicators.data!.map((row) => [employeeName(row.employeeId), human(row.indicator), row.count])} /></> : <Empty>No indicators reported.</Empty>}
    </>}
    <Link className="text-link" href={`/workspace/${encodeURIComponent(slug)}/attendance/corrections`}>Review attendance exceptions →</Link>
  </Panel>
}
