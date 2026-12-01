import type { components } from '@/docs/contracts/v1/api-types'

/** Local fixture/form errors. Field messages are only produced by the demo adapter. */
export type ApiErrorCode =
  | 'not_configured'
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
    /** Only populated by development fixture validation; Contract v1 has no field map. */
    public readonly fields?: Record<string, string>,
  ) {
    super(message ?? code)
    this.name = 'ApiError'
  }
}

export type ContractApiErrorCode = components['schemas']['ApiErrorDetailResponse']['code']
export type ApiHttpErrorCode =
  | ContractApiErrorCode
  | 'NETWORK_ERROR'
  | 'TIMEOUT'
  | 'ABORTED'
  | 'INVALID_RESPONSE'

export class ApiHttpError extends Error {
  constructor(
    public readonly code: ApiHttpErrorCode,
    public readonly status: number | null,
    message: string,
    public readonly requestId?: string,
  ) {
    super(message)
    this.name = 'ApiHttpError'
  }
}

const contractCodes = [
  'INVALID_INPUT',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'NOT_FOUND',
  'CONFLICT',
  'TOO_LARGE',
  'RATE_LIMITED',
  'UNAVAILABLE',
  'SERVER_ERROR',
] as const satisfies readonly ContractApiErrorCode[]

const contractCodeSet = new Set<string>(contractCodes)

type ErrorCopy = { code: ApiHttpErrorCode; title: string; description: string }

export const httpErrorCopy: Record<ApiHttpErrorCode, ErrorCopy> & {
  forStatus: (status: number) => ErrorCopy
} = Object.assign(
  {
    INVALID_INPUT: {
      code: 'INVALID_INPUT',
      title: 'Some details need attention',
      description: 'Check the supplied information and try again.',
    },
    UNAUTHENTICATED: {
      code: 'UNAUTHENTICATED',
      title: 'Please sign in again',
      description: 'Your session has ended. Sign in to continue.',
    },
    FORBIDDEN: {
      code: 'FORBIDDEN',
      title: 'You do not have access to this',
      description: 'Ask your organisation owner if you think you should be able to see this.',
    },
    NOT_FOUND: {
      code: 'NOT_FOUND',
      title: 'We could not find that',
      description: 'It may have been removed, or the link may be incorrect.',
    },
    CONFLICT: {
      code: 'CONFLICT',
      title: 'That has already been done',
      description: 'Refresh the page to see the latest information.',
    },
    TOO_LARGE: {
      code: 'TOO_LARGE',
      title: 'This request is too large',
      description: 'Reduce the amount of information and try again.',
    },
    RATE_LIMITED: {
      code: 'RATE_LIMITED',
      title: 'Too many attempts',
      description: 'Please wait a few minutes before trying again.',
    },
    UNAVAILABLE: {
      code: 'UNAVAILABLE',
      title: 'The service is temporarily unavailable',
      description: 'Please try again in a moment.',
    },
    SERVER_ERROR: {
      code: 'SERVER_ERROR',
      title: 'Something went wrong on our side',
      description: 'Please try again in a moment.',
    },
    NETWORK_ERROR: {
      code: 'NETWORK_ERROR',
      title: 'No internet connection',
      description: 'Check your connection and try again.',
    },
    TIMEOUT: {
      code: 'TIMEOUT',
      title: 'This is taking longer than expected',
      description: 'Your connection may be slow. Please try again.',
    },
    ABORTED: {
      code: 'ABORTED',
      title: 'Request cancelled',
      description: 'The request was cancelled before it finished.',
    },
    INVALID_RESPONSE: {
      code: 'INVALID_RESPONSE',
      title: 'The service returned an unexpected response',
      description: 'Please try again in a moment.',
    },
  } satisfies Record<ApiHttpErrorCode, ErrorCopy>,
  {
    forStatus(status: number): ErrorCopy {
      const statusCode: Partial<Record<number, ContractApiErrorCode>> = {
        400: 'INVALID_INPUT',
        401: 'UNAUTHENTICATED',
        403: 'FORBIDDEN',
        404: 'NOT_FOUND',
        409: 'CONFLICT',
        413: 'TOO_LARGE',
        429: 'RATE_LIMITED',
        500: 'SERVER_ERROR',
        503: 'UNAVAILABLE',
      }
      return httpErrorCopy[statusCode[status] ?? 'SERVER_ERROR']
    },
  },
)

export async function readApiError(response: Response): Promise<ContractApiErrorEnvelope | null> {
  try {
    const value: unknown = await response.clone().json()
    if (!value || typeof value !== 'object') return null
    const envelope = value as Partial<ContractApiErrorEnvelope>
    const detail = envelope.error
    if (
      envelope.success !== false ||
      !detail ||
      typeof detail !== 'object' ||
      !contractCodeSet.has(detail.code) ||
      typeof detail.message !== 'string'
    ) return null
    return envelope as ContractApiErrorEnvelope
  } catch {
    return null
  }
}

type ContractApiErrorEnvelope = components['schemas']['ApiErrorResponse']

const COPY: Record<ApiErrorCode, { title: string; description: string }> = {
  not_configured: {
    title: 'Nthawi is not connected yet',
    description: 'This site has not been connected to the Nthawi service. Please try again later or contact support.',
  },
  not_available: {
    title: 'This is not available yet',
    description: 'This part of Nthawi has not been switched on yet.',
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

export function describeError(error: unknown): {
  code: ApiErrorCode | ApiHttpErrorCode
  title: string
  description: string
} {
  if (error instanceof ApiHttpError) {
    const copy = httpErrorCopy[error.code]
    return {
      code: error.code,
      title: copy.title,
      description: error.message || copy.description,
    }
  }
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

export function isUnauthenticatedError(error: unknown): boolean {
  if (error instanceof ApiHttpError) return error.status === 401 || error.code === 'UNAUTHENTICATED'
  if (error instanceof ApiError) return error.code === 'unauthenticated'
  return false
}

export function isTransientNetworkError(error: unknown): boolean {
  if (error instanceof ApiHttpError) return error.code === 'NETWORK_ERROR' || error.code === 'TIMEOUT'
  if (error instanceof ApiError) return error.code === 'network' || error.code === 'timeout'
  return false
}

export function isConflictError(error: unknown): boolean {
  if (error instanceof ApiHttpError) return error.status === 409 || error.code === 'CONFLICT'
  if (error instanceof ApiError) return error.code === 'conflict'
  return false
}

export function isForbiddenError(error: unknown): boolean {
  if (error instanceof ApiHttpError) return error.status === 403 || error.code === 'FORBIDDEN'
  if (error instanceof ApiError) return error.code === 'forbidden'
  return false
}

export function isNotFoundError(error: unknown): boolean {
  if (error instanceof ApiHttpError) return error.status === 404 || error.code === 'NOT_FOUND'
  if (error instanceof ApiError) return error.code === 'not_found'
  return false
}
