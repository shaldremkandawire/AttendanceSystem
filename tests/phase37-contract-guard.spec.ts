import { expect, test } from '@playwright/test'
import { attendanceFailureMessage } from '../lib/attendance/feedback'
import { credentialError } from '../lib/attendance/security'
import contract from '../docs/contracts/v1/openapi.v1.json'

test('only verified attendance-security operations are exposed to the frontend', () => {
  const paths = Object.keys(contract.paths).filter((path) => path.includes('attendance/security'))
  expect(paths).toEqual(expect.arrayContaining([
    '/api/v1/organisations/{org}/attendance/security/policy',
    '/api/v1/organisations/{org}/attendance/security/me',
    '/api/v1/organisations/{org}/attendance/security/credentials',
    '/api/v1/organisations/{org}/attendance/security/registration/options',
    '/api/v1/organisations/{org}/attendance/security/registration',
    '/api/v1/organisations/{org}/attendance/security/credentials/{id}/review',
    '/api/v1/organisations/{org}/attendance/security/assertion/options',
    '/api/v1/organisations/{org}/attendance/security/indicators',
  ]))
  expect(paths.some((path) => /registration\/(code|qr)|replacement/.test(path))).toBe(false)
})

test('credential statuses use the contract union and no approval time is invented', () => {
  const status = (contract.components.schemas['PersonalCredentialStatus'] as {
    properties: { status: { enum: string[] } }
  }).properties.status.enum
  expect(status).toEqual(['pending', 'approved', 'rejected', 'revoked'])
  const credential = contract.components.schemas['PersonalCredentialStatus'] as {
    properties: Record<string, unknown>
  }
  expect(Object.keys(credential.properties)).not.toContain('approvalAt')
  expect(Object.keys(credential.properties)).not.toContain('lastVerifiedAt')
  expect(Object.keys(credential.properties)).not.toContain('deviceId')
})

test('security and attendance errors stay concise and actionable', () => {
  expect(attendanceFailureMessage('credential_pending')).toContain('awaiting employer approval')
  expect(attendanceFailureMessage('credential_revoked')).toContain('authorise a replacement')
  expect(attendanceFailureMessage('attendance_verification_failed')).toContain('could not be verified')
  expect(attendanceFailureMessage('low_accuracy', 'boundary_overlap')).toContain('workplace boundary')
  expect(credentialError('cancelled').message).toBe('Device verification was cancelled. Try again when you are ready.')
  expect(credentialError('unsupported').message).toContain('not supported')
  expect(credentialError().message).toContain('could not be verified')
  expect(credentialError().message).not.toMatch(/InvalidStateError|NotAllowedError|challenge|Assertion/)
})
