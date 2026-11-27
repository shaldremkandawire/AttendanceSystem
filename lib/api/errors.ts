export type ApiErrorCode =
  /** No backend is configured for this deployment. */
  | 'not_configured'
  /** The feature exists in the interface but the service behind it is not connected yet. */
  | 'not_available'
  | 'unauthenticated'
  | 'forbidden'
  | 'not_found'
  | 'validation'
  | 'conflict'
  | 'rate_limited'
  | 'network'
  | 'timeout'
  | 'server'

export class ApiError extends Error {
  constructor(
    public readonly code: ApiErrorCode,
    message?: string,
    public readonly fields?: Record<string, string>,
  ) {
    super(message ?? code)
    this.name = 'ApiError'
  }
}

const COPY: Record<ApiErrorCode, { title: string; description: string }> = {
  not_configured: {
    title: 'WorkSure is not connected yet',
    description:
      'This site has not been connected to the WorkSure service. Please try again later or contact support.',
  },
  not_available: {
    title: 'This is not available yet',
    description: 'This part of WorkSure has not been switched on yet.',
  },
  unauthenticated: {
    title: 'Please sign in again',
    description: 'Your session has ended. Sign in to continue.',
  },
  forbidden: {
    title: 'You do not have access to this',
    description: 'Ask your organisation owner if you think you should be able to see this.',
  },
  not_found: {
    title: 'We could not find that',
    description: 'It may have been removed, or the link may be incorrect.',
  },
  validation: {
    title: 'Some details need attention',
    description: 'Check the highlighted fields and try again.',
  },
  conflict: {
    title: 'That has already been done',
    description: 'Refresh the page to see the latest information.',
  },
  rate_limited: {
    title: 'Too many attempts',
    description: 'Please wait a few minutes before trying again.',
  },
  network: {
    title: 'No internet connection',
    description: 'Check your connection and try again.',
  },
  timeout: {
    title: 'This is taking longer than expected',
    description: 'Your connection may be slow. Please try again.',
  },
  server: {
    title: 'Something went wrong on our side',
    description: 'Please try again in a moment.',
  },
}

/** Plain-language copy for any thrown value. Raw technical messages never reach the screen. */
export function describeError(error: unknown): { code: ApiErrorCode; title: string; description: string } {
  if (error instanceof ApiError) {
    const copy = COPY[error.code]
    const custom = error.message !== error.code ? error.message : undefined
    return { code: error.code, title: copy.title, description: custom ?? copy.description }
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { code: 'network', ...COPY.network }
  }
  return { code: 'server', ...COPY.server }
}
