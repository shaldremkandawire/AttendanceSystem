export const SITE = {
  name: 'WorkSure',
  tagline: 'Workforce accountability, simplified.',
  description:
    'WorkSure helps businesses verify employee attendance, monitor punctuality and maintain reliable workforce records without expensive attendance hardware.',
  /** Published contact channels. Left empty until the operator configures them. */
  supportEmail: process.env.NEXT_PUBLIC_SUPPORT_EMAIL || null,
  supportPhone: process.env.NEXT_PUBLIC_SUPPORT_PHONE || null,
} as const

export const DEFAULT_TIMEZONE = 'Africa/Blantyre'
export const DEFAULT_COUNTRY = 'Malawi'
