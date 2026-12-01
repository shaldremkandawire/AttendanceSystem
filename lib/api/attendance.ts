import type { components } from '@/docs/contracts/v1/api-types'

export type AttendanceAttemptReceipt =
  | components['schemas']['AcceptedAttendanceReceiptResponse']
  | components['schemas']['RejectedAttendanceReceiptResponse']

/** A rejected clock attempt is an HTTP success response with a business rejection payload. */
export function isRejectedAttendanceReceipt(
  receipt: AttendanceAttemptReceipt,
): receipt is components['schemas']['RejectedAttendanceReceiptResponse'] {
  return receipt.success === false
}
