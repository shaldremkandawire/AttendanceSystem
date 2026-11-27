import Link from 'next/link'

export function Mark() {
  return (
    <svg width="32" height="32" viewBox="0 0 40 40" aria-hidden="true">
      <rect width="40" height="40" rx="9" fill="#0f6b47" />
      <path
        d="m7 14 6 14 6-14m-1 7 3 7 11-18"
        stroke="#fff"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  )
}

export function Brand() {
  return (
    <Link href="/" className="brand">
      <Mark />
      WorkSure
    </Link>
  )
}
