'use client'

import Link from 'next/link'
import { useEffect, useRef } from 'react'
import { personalSecurity, registerCredential, supportsVerification, type SecurityPolicy } from '@/lib/attendance/security'
import { DATA_SOURCE } from '@/lib/api/client'
import { useApiAction, useApiQuery, useEmployees } from '@/lib/api/hooks'
import { formatDateTime } from '@/lib/time'
import { Action, Empty, Form, Grid, human, Panel, Status, Wait, waiting } from './work-ui'
import { useShell } from './shell'

const policies: Record<SecurityPolicy, string> = {
  optional: 'Optional', required: 'Approved credential required', required_non_backup: 'Approved non-backup credential required',
}
export const exceptionUrl = '/employee/history?action=credential-exception'

export function EmployeeSecurity({ policy }: { policy?: SecurityPolicy }) {
  const { slug } = useShell()
  const keys = useApiQuery(DATA_SOURCE === 'api' ? ['my-credentials', slug] : null, () => personalSecurity.mine(slug))
  const { pending, run } = useApiAction()
  const active = useRef<AbortController | null>(null)
  useEffect(() => () => active.current?.abort(), [])
  return <Panel title="Attendance credential">
    <p>{policy ? policies[policy] : 'Policy unavailable'}. Your device verifies a registered credential. This cannot establish who is physically holding it.</p>
    {waiting(keys) ? <Wait queries={[keys]} inline /> : <>
      {keys.data!.length ? keys.data!.map(key => <p key={key.id}><Status value={key.status} /> {key.status === 'pending' && 'Awaiting employer approval.'}</p>) : <p>No attendance credential registered.</p>}
      {supportsVerification() ? <button className="btn outline" disabled={pending} onClick={() => {
        active.current = new AbortController()
        void run(() => registerCredential(slug, active.current!.signal), {
          success: 'Credential registered for employer approval', invalidate: ['my-credentials'],
        })
      }}>{pending ? 'Verifying with your device…' : keys.data!.length ? 'Register replacement credential' : 'Register attendance credential'}</button> :
        <p>This browser cannot use WebAuthn. Use a supported device or request an exception.</p>}
    </>}
    <p><Link className="text-link" href={exceptionUrl}>Request an attendance exception →</Link></p>
  </Panel>
}

export function EmployerSecurity({ policy, timezone }: { policy?: SecurityPolicy; timezone: string }) {
  const { slug, member } = useShell()
  const keys = useApiQuery(DATA_SOURCE === 'api' ? ['credential-directory', slug] : null, () => personalSecurity.directory(slug))
  const indicators = useApiQuery(DATA_SOURCE === 'api' ? ['security-indicators', slug] : null, () => personalSecurity.indicators(slug))
  const employees = useEmployees(slug)
  const queries = [keys, indicators, employees]
  const employeeName = (id: string) => employees.data?.find(employee => employee.id === id)?.fullName ?? id
  return <Panel title="Attendance security">
    {policy && <Form key={policy} fields={[{
      name: 'policy', label: 'Personal verification policy', value: policy, options: Object.entries(policies),
    }]} button="Save attendance policy" submit={(_, values) => personalSecurity.policy(slug, values.policy as SecurityPolicy)}
      refresh={['organisation', 'my-work', 'audit-logs']} />}
    <p>Confirm the employee’s identity independently before approving a credential. Approving a replacement revokes their previous credential.</p>
    {waiting(...queries) ? <Wait queries={queries} inline /> : <>
      <Grid headers={['Employee', 'Registered', 'Backup eligible', 'Status', 'Review']} rows={keys.data!.map(key => [
        employeeName(key.employeeId), formatDateTime(key.createdAt, timezone), key.backupEligible ? 'Yes' : 'No',
        human(key.status), { text: key.status, view: key.employeeId === member?.employeeId ? 'Independent review required' : <div className="row">
          {(key.status === 'pending' ? ['approve', 'reject'] as const : key.status === 'approved' ? ['revoke'] as const : []).map(decision =>
            <Action key={decision} label={human(decision)} confirm={`${human(decision)} this credential for ${employeeName(key.employeeId)}?`}
              submit={() => personalSecurity.review(slug, key.id, decision)} refresh={['credential-directory', 'my-credentials', 'audit-logs', 'security-indicators']} />)}
        </div> },
      ])} empty="No attendance credentials to review." />
      <h3>Review indicators · past seven days</h3>
      {indicators.data!.length ? <><p>These signals warrant review; they do not prove misconduct.</p>
        <Grid headers={['Employee', 'Indicator', 'Count']} rows={indicators.data!.map(row => [employeeName(row.employeeId), human(row.indicator), row.count])} /></> : <Empty>No indicators reported.</Empty>}
    </>}
    <Link className="text-link" href={`/workspace/${encodeURIComponent(slug)}/attendance/corrections`}>Review attendance exceptions →</Link>
  </Panel>
}
