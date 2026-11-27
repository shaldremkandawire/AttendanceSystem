'use client'

import Link from 'next/link'
import dynamic from 'next/dynamic'
import { useState } from 'react'
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp'
import { CheckCircle, QrCode } from 'lucide-react'
import { useApiAction } from '@/lib/api/hooks'
import { describeError } from '@/lib/api/errors'
import type {
  AttendanceAction,
  AttendanceFailureCode,
  AttendanceMethod,
  AttendanceResult,
  MyWorkContext,
} from '@/lib/domain/types'
import { formatDuration, formatTime, localTime, minutesBetween } from '@/lib/time'
import { Heading, Panel, Status } from './work-ui'
import { useShell } from './shell'
import { BREAK_APPLIES_AFTER_MINUTES } from '@/lib/attendance/logic'

const Camera = dynamic(() => import('./camera'), { ssr: false })
const messages: Record<AttendanceFailureCode, string> = {
  outside_boundary:
    'Your location is outside the workplace boundary. Move closer or request a correction.',
  low_accuracy: 'The location reading is too imprecise. Try near a window or outdoors.',
  invalid_qr: 'This is not a current workplace QR code. Scan the poster again.',
  invalid_pin: 'That PIN does not match an active workplace. Check the digits and try again.',
  workplace_not_assigned:
    'This is not your assigned workplace. Check your assignment with your supervisor.',
  duplicate_check_in: 'A check-in already exists. Review your history before trying again.',
  already_complete: 'This shift already has a check-out.',
  no_open_check_in: 'No open check-in was found for this shift.',
  rate_limited: 'Too many PIN attempts. Wait before trying again.',
}
type Draft = { at: string; action: AttendanceAction; date: string; time: string }
const draftKey = (work: MyWorkContext, user: string) =>
  `worksure.pending:${work.organisation.id}:${work.employee.id}:${user}`
function readDraft(key: string): Draft | null {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null')
  } catch {
    return null
  }
}
export function Pending({ work }: { work: MyWorkContext }) {
  const { session } = useShell(),
    key = draftKey(work, session.user.id),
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
              api.createCorrection({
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
    [expired, setExpired] = useState(false),
    [result, setResult] = useState<Extract<AttendanceResult, { ok: true }> | null>(null),
    [version, setVersion] = useState(0)
  const { run, pending } = useApiAction(),
    tz = work.organisation.timezone,
    name = action === 'check_in' ? 'Check in' : 'Check out',
    key = draftKey(work, session.user.id)
  async function submit(credential: string) {
    if (phase || pending) return
    setError('')
    setScanning(false)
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
          } satisfies Draft),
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
    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) =>
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 0,
        }),
      )
      setPhase('Submitted · awaiting confirmation…')
      const outcome = await run(
        (api) =>
          api.submitAttendance({
            action,
            method,
            credential,
            position: {
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
              accuracyMeters: pos.coords.accuracy,
            },
            deviceTime: at,
          }),
        {
          invalidate: ['my-attendance', 'attendance', 'attempts'],
          onError: (e) => {
            const detail = describeError(e)
            setExpired(detail.code === 'unauthenticated')
            setError(
              detail.code === 'network' || detail.code === 'timeout'
                ? 'Confirmation did not arrive. Check your history before trying again.'
                : detail.description,
            )
          },
        },
      )
      if (outcome.ok) {
        if (outcome.data.ok) setResult(outcome.data)
        else setError(messages[outcome.data.code])
      }
    } catch (e) {
      setError(
        (e as GeolocationPositionError)?.code === 1
          ? 'Location permission denied. Allow location in browser settings and try again.'
          : 'Could not get a fresh GPS reading. Check location services and try again.',
      )
    } finally {
      setPhase('')
    }
  }
  const record = result?.record,
    gross =
      record?.checkIn && record.checkOut
        ? minutesBetween(record.checkIn.at, record.checkOut.at)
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
          {gross !== null && (
            <p>
              Recorded hours:{' '}
              {formatDuration(
                gross > BREAK_APPLIES_AFTER_MINUTES
                  ? Math.max(0, gross - record.breakMinutes)
                  : gross,
              )}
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
            <p role="alert" className="error">
              {error} {expired && <Link href="/sign-in">Sign in again</Link>}
            </p>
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
