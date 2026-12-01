'use client'

import Link from 'next/link'
import dynamic from 'next/dynamic'
import { useState } from 'react'
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp'
import { CheckCircle, QrCode } from 'lucide-react'
import { DATA_SOURCE, getApi } from '@/lib/api/client'
import { useApiAction, invalidate } from '@/lib/api/hooks'
import {
  describeError,
  isNotFoundError,
  isTransientNetworkError,
  isUnauthenticatedError,
} from '@/lib/api/errors'
import type {
  AttendanceAction,
  AttendanceFailureCode,
  AttendanceMethod,
  AttendanceResult,
  MyWorkContext,
} from '@/lib/domain/types'
import { formatDistance, formatDuration, formatTime, localTime, minutesBetween } from '@/lib/time'
import { Heading, Panel, Status } from './work-ui'
import { useShell } from './shell'
import { BREAK_APPLIES_AFTER_MINUTES } from '@/lib/attendance/logic'
import { pendingDraftKey, readDraft, type AttendanceDraft } from '@/lib/attendance/drafts'

const Camera = dynamic(() => import('./camera'), { ssr: false })
const QR_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/

const messages: Record<AttendanceFailureCode, string> = {
  outside_boundary:
    'Your location is outside the workplace boundary. Move closer or request a correction.',
  low_accuracy: 'The location reading is too imprecise. Try near a window or outdoors.',
  invalid_qr: 'This is not a current workplace QR code. Scan the poster again.',
  invalid_pin: 'That PIN does not match an active workplace. Check the digits and try again.',
  workplace_not_assigned:
    'This is not your assigned workplace. Check your assignment with your supervisor.',
  employment_inactive: 'Your employee record is not active for this work date.',
  no_eligible_shift: 'No eligible scheduled shift was found for this clock-in time.',
  stale_location:
    'The location reading expired before confirmation. Capture a fresh location or request a correction.',
  duplicate_check_in: 'A check-in already exists. Review your history before trying again.',
  already_complete: 'This shift already has a check-out.',
  no_open_check_in: 'No open check-in was found for this shift.',
  rate_limited: 'Too many PIN attempts. Wait before trying again.',
}

export function Pending({ work }: { work: MyWorkContext }) {
  const { session } = useShell(),
    key = pendingDraftKey(work.organisation.id, work.employee.id, session.user.id),
    [draft, setDraft] = useState(() => readDraft(key)),
    { run, pending } = useApiAction()
  if (!draft) return null
  return (
    <div className="notice">
      <strong>Attendance pending review submission</strong>
      <p>
        {draft.date} · {draft.time} (device time). No verified attendance was recorded.
      </p>
      <button
        className="btn outline"
        disabled={pending}
        onClick={async () => {
          const result = await run(
            (api) =>
              api.createCorrection(work.organisation.slug, {
                date: draft.date,
                type: 'connection_failed',
                reason: `Offline ${draft.action === 'check_in' ? 'check-in' : 'check-out'} captured at ${draft.at} (device time). Please review.`,
                ...(draft.action === 'check_in'
                  ? { proposedCheckIn: draft.time }
                  : { proposedCheckOut: draft.time }),
              }),
            { invalidate: ['my-corrections', 'corrections'], success: 'Sent for review' },
          )
          if (result.ok) {
            localStorage.removeItem(key)
            setDraft(null)
          }
        }}
      >
        Send for review
      </button>{' '}
      <Link className="text-link" href="/employee/history">
        View requests
      </Link>
    </div>
  )
}

export function Clock({
  work,
  action,
  complete,
  shiftDate,
}: {
  work: MyWorkContext
  action: AttendanceAction
  complete: boolean
  shiftDate: string
}) {
  const { session } = useShell(),
    [method, setMethod] = useState<AttendanceMethod>('qr'),
    [scanning, setScanning] = useState(false),
    [pin, setPin] = useState(''),
    [phase, setPhase] = useState(''),
    [error, setError] = useState(''),
    [reviewRequired, setReviewRequired] = useState(false),
    [canRequestCorrection, setCanRequestCorrection] = useState(false),
    [expired, setExpired] = useState(false),
    [pendingRequestId, setPendingRequestId] = useState<string | null>(null),
    [result, setResult] = useState<Extract<AttendanceResult, { ok: true }> | null>(null),
    [version, setVersion] = useState(0)
  const { run, pending } = useApiAction(),
    tz = work.organisation.timezone,
    name = action === 'check_in' ? 'Check in' : 'Check out',
    key = pendingDraftKey(work.organisation.id, work.employee.id, session.user.id)

  function applyOutcome(outcome: AttendanceResult) {
    setPendingRequestId(null)
    if (outcome.ok) {
      setReviewRequired(false)
      setCanRequestCorrection(false)
      setError('')
      setResult(outcome)
    } else {
      setReviewRequired(outcome.verificationStatus === 'REVIEW_REQUIRED')
      setCanRequestCorrection(Boolean(outcome.canRequestCorrection))
      const distanceNote =
        outcome.distanceMeters !== undefined && outcome.radiusMeters !== undefined
          ? ` (${formatDistance(outcome.distanceMeters)} away; limit ${outcome.radiusMeters} m)`
          : ''
      setError(`${messages[outcome.code]}${distanceNote}`)
    }
  }

  async function checkReceipt(requestId: string) {
    if (phase || pending) return
    setPhase('Checking attempt status…')
    try {
      const api = await getApi()
      const receipt = await api.getAttendanceReceiptByRequest(work.organisation.slug, requestId)
      await invalidate('my-attendance', 'attendance', 'attempts', 'dashboard-summary')
      applyOutcome(receipt)
    } catch (e) {
      if (isNotFoundError(e)) {
        setPendingRequestId(null)
        setError('The earlier attempt did not reach the server. You can try again now.')
      } else {
        setExpired(isUnauthenticatedError(e))
        setError(describeError(e).description)
      }
    } finally {
      setPhase('')
    }
  }

  async function submit(credential: string) {
    if (phase || pending) return
    setError('')
    setReviewRequired(false)
    setCanRequestCorrection(false)
    setExpired(false)
    setScanning(false)

    if (DATA_SOURCE === 'api' && method === 'qr' && !QR_TOKEN_PATTERN.test(credential.trim())) {
      setError('This is not a valid workplace QR code. Scan the Nthawi poster again.')
      return
    }

    setPhase('Checking your location…')
    const at = new Date().toISOString()
    if (!navigator.onLine) {
      try {
        if (readDraft(key)) {
          setError(
            'An earlier time is already waiting on this device. Reconnect and send it for review before recording another offline time.',
          )
          setPhase('')
          return
        }
        localStorage.setItem(
          key,
          JSON.stringify({
            at,
            date: shiftDate,
            time: localTime(at, tz),
            action,
          } satisfies AttendanceDraft),
        )
        setVersion((v) => v + 1)
        setError(
          'Offline. Your pending time is saved on this device. Reconnect and send it for review.',
        )
      } catch {
        setError(
          'Offline. This device could not save the attempt. Note the time and request a correction when connected.',
        )
      }
      setPhase('')
      return
    }

    if (!('geolocation' in navigator)) {
      setError('Location services are not supported on this browser or device.')
      setPhase('')
      return
    }

    let pos: GeolocationPosition
    try {
      pos = await new Promise<GeolocationPosition>((resolve, reject) =>
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 0,
        }),
      )
    } catch (e) {
      const geoCode = (e as GeolocationPositionError)?.code
      setError(
        geoCode === 1
          ? 'Location permission denied. Allow location in browser settings and try again.'
          : 'Could not get a fresh GPS reading. Check location services and try again.',
      )
      setPhase('')
      return
    }

    const capturedAt = new Date(
      Number.isFinite(pos.timestamp) && pos.timestamp > 0 ? pos.timestamp : Date.now(),
    ).toISOString()
    const clientRequestId = crypto.randomUUID()
    setPhase('Submitted · awaiting confirmation…')

    const outcome = await run(
      (api) =>
        api.submitAttendance(work.organisation.slug, {
          action,
          method,
          credential: credential.trim(),
          clientRequestId,
          workplaceId: work.workplace?.id,
          position: {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            accuracyMeters: pos.coords.accuracy,
          },
          deviceTime: capturedAt,
        }),
      {
        invalidate: ['my-attendance', 'attendance', 'attempts', 'dashboard-summary'],
        onError: () => {},
      },
    )

    if (outcome.ok) {
      applyOutcome(outcome.data)
      setPhase('')
      return
    }

    const err = outcome.error
    if (DATA_SOURCE === 'api' && isTransientNetworkError(err)) {
      setPendingRequestId(clientRequestId)
      try {
        const api = await getApi()
        const reconciled = await api.getAttendanceReceiptByRequest(
          work.organisation.slug,
          clientRequestId,
        )
        await invalidate('my-attendance', 'attendance', 'attempts', 'dashboard-summary')
        applyOutcome(reconciled)
      } catch (reconcileError) {
        if (isNotFoundError(reconcileError)) {
          setPendingRequestId(null)
          setError('The connection dropped before reaching the server. Please try again.')
        } else {
          setError(
            'Confirmation did not arrive yet. Check attempt status or your attendance history before trying again.',
          )
        }
      }
    } else {
      const detail = describeError(err)
      setExpired(isUnauthenticatedError(err))
      setError(
        isTransientNetworkError(err)
          ? 'Confirmation did not arrive. Check your history before trying again.'
          : detail.description,
      )
    }
    setPhase('')
  }

  const record = result?.record
  const durationMinutes =
    DATA_SOURCE === 'api'
      ? record?.grossDurationSeconds !== null && record?.grossDurationSeconds !== undefined
        ? Math.round(record.grossDurationSeconds / 60)
        : null
      : record?.checkIn && record.checkOut
        ? (() => {
            const gross = minutesBetween(record.checkIn.at, record.checkOut.at)
            return gross > BREAK_APPLIES_AFTER_MINUTES
              ? Math.max(0, gross - record.breakMinutes)
              : gross
          })()
        : null

  return (
    <>
      <Heading title="Time clock" note={work.workplace?.name || 'No workplace assigned'} />
      <Pending key={version} work={work} />
      {result && record ? (
        <Panel title={result.action === 'check_in' ? 'Check-in recorded' : 'Check-out recorded'}>
          <CheckCircle size={32} />
          <p>
            {work.employee.fullName} · {result.workplaceName}
          </p>
          <p>
            In {formatTime(record.checkIn?.at, tz)} · Out {formatTime(record.checkOut?.at, tz)}
          </p>
          {result.distanceMetres !== undefined && (
            <p className="caption">Verified {formatDistance(result.distanceMetres)} from site.</p>
          )}
          {durationMinutes !== null && (
            <p>
              {DATA_SOURCE === 'api' ? 'Gross elapsed hours' : 'Recorded hours'}:{' '}
              {formatDuration(durationMinutes)}
            </p>
          )}
          <Status value={result.status} />{' '}
          <Status value={(record.checkOut || record.checkIn)?.verification} />
        </Panel>
      ) : (
        <Panel title={complete ? 'Shift completed' : name}>
          <p>
            {complete
              ? 'Both attendance times are already recorded.'
              : 'Scan your workplace code or use its PIN. Both methods need a fresh location reading.'}
          </p>
          {!complete && work.workplace && work.schedule && (
            <fieldset disabled={!!phase || pending}>
              <div className="row">
                <button
                  className={`btn ${method === 'qr' ? 'primary' : 'outline'}`}
                  onClick={() => {
                    setMethod('qr')
                    setError('')
                  }}
                >
                  Scan QR
                </button>
                {work.organisation.allowPinEntry && (
                  <button
                    className={`btn ${method === 'pin' ? 'primary' : 'outline'}`}
                    onClick={() => {
                      setScanning(false)
                      setMethod('pin')
                      setError('')
                    }}
                  >
                    Enter PIN
                  </button>
                )}
              </div>
              {method === 'qr' ? (
                scanning ? (
                  <Camera onCode={submit} />
                ) : (
                  <button className="camera-start" onClick={() => setScanning(true)}>
                    <QrCode size={40} />
                    Open camera
                  </button>
                )
              ) : (
                <form
                  className="form"
                  onSubmit={(e) => {
                    e.preventDefault()
                    if (pin.length === work.organisation.pinLength) void submit(pin)
                  }}
                >
                  <label htmlFor="pin">Workplace PIN</label>
                  <InputOTP
                    id="pin"
                    autoFocus
                    maxLength={work.organisation.pinLength}
                    value={pin}
                    inputMode="numeric"
                    pattern="[0-9]*"
                    onChange={(v) => setPin(v.replace(/\D/g, ''))}
                  >
                    <InputOTPGroup>
                      {Array.from({ length: work.organisation.pinLength }, (_, i) => (
                        <InputOTPSlot key={i} index={i} />
                      ))}
                    </InputOTPGroup>
                  </InputOTP>
                  <button
                    className="btn primary"
                    disabled={pin.length !== work.organisation.pinLength}
                  >
                    {name} with PIN
                  </button>
                </form>
              )}
            </fieldset>
          )}
          {(!work.workplace || !work.schedule) && (
            <p>Ask your supervisor to assign a workplace and schedule.</p>
          )}
          <p role="status">{phase}</p>
          {error && (
            <div role="alert" className="error">
              {reviewRequired && <strong>Review required: </strong>}
              {error} {expired && <Link href="/sign-in">Sign in again</Link>}
              {pendingRequestId && (
                <div className="row" style={{ marginTop: '0.5rem' }}>
                  <button
                    type="button"
                    className="btn outline"
                    disabled={!!phase || pending}
                    onClick={() => void checkReceipt(pendingRequestId)}
                  >
                    Check attempt status
                  </button>
                </div>
              )}
              {canRequestCorrection && (
                <div style={{ marginTop: '0.5rem' }}>
                  <Link className="text-link" href="/employee/history?action=correct-shift">
                    Request a correction →
                  </Link>
                </div>
              )}
            </div>
          )}
        </Panel>
      )}
      <div className="row">
        <Link className="btn outline" href="/employee/home">
          Back to home
        </Link>
        <Link className="text-link" href="/employee/history">
          History and corrections →
        </Link>
      </div>
    </>
  )
}
