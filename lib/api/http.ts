import type { components, paths } from '@/docs/contracts/v1/api-types'

import { ApiHttpError, type ApiHttpErrorCode, httpErrorCopy, readApiError } from './errors'
import { CLIENT_REVISION } from './revision'

type ApiPrefix = '/api/v1'
const DEFAULT_TIMEOUT_MS = 20_000
const WRITE_METHODS = new Set(['post', 'put', 'patch', 'delete'])

type ContractPath = Extract<keyof paths, string>
type StripApiPrefix<Path extends string> = Path extends `${ApiPrefix}${infer Rest}` ? Rest : never

/** A route path relative to the configured `/api/v1` base URL. */
export type ApiPath = StripApiPrefix<ContractPath>
export type ApiMethod = 'get' | 'post' | 'put' | 'patch' | 'delete'
type ContractPathFor<Path extends ApiPath> = Extract<ContractPath, `${ApiPrefix}${Path}`>
type MethodFor<Path extends ApiPath> = Extract<keyof paths[ContractPathFor<Path>], ApiMethod>
type OperationFor<Path extends ApiPath, Method extends MethodFor<Path>> = NonNullable<
  paths[ContractPathFor<Path>][Method]
>

type ParameterGroup<Operation, Group extends 'path' | 'query'> = Operation extends {
  parameters?: infer Parameters
}
  ? Group extends keyof NonNullable<Parameters>
    ? NonNullable<Parameters>[Group]
    : never
  : never

type RequestBody<Operation> = Operation extends { requestBody: { content: infer Content } }
  ? 'application/json' extends keyof Content
    ? Content['application/json']
    : never
  : never

type PathOptions<Operation> = [ParameterGroup<Operation, 'path'>] extends [never]
  ? { pathParams?: never }
  : { pathParams: ParameterGroup<Operation, 'path'> }

type QueryOptions<Operation> = [ParameterGroup<Operation, 'query'>] extends [never]
  ? { query?: never }
  : { query: ParameterGroup<Operation, 'query'> }

type BodyOptions<Operation> = [RequestBody<Operation>] extends [never]
  ? { body?: never }
  : { body: RequestBody<Operation> }

export type ApiRequestOptions<Operation> = PathOptions<Operation> &
  QueryOptions<Operation> &
  BodyOptions<Operation> & {
    headers?: HeadersInit
    signal?: AbortSignal
    /** Per-request override; defaults to 20 seconds. */
    timeoutMs?: number
  }

type ContentResult<Content> = keyof Content extends never
  ? undefined
  : {
      [MediaType in keyof Content]: MediaType extends 'text/csv'
        ? Blob
        : Content[MediaType]
    }[keyof Content]
type ResponseResult<Response> = Response extends { content?: infer Content }
  ? [NonNullable<Content>] extends [never]
    ? undefined
    : ContentResult<NonNullable<Content>>
  : undefined
type SuccessfulResponse<Operation> = Operation extends { responses: infer Responses }
  ? {
      [Status in keyof Responses]: Status extends `2${string}`
        ? ResponseResult<Responses[Status]>
        : never
    }[keyof Responses]
  : never

export interface ApiClientOptions {
  /** Defaults to the same-origin `/api/v1` proxy. May be an absolute local API URL in development. */
  baseUrl?: string
  timeoutMs?: number
  fetcher?: typeof fetch
}

function normalizeBaseUrl(baseUrl: string) {
  const normalized = baseUrl.trim().replace(/\/+$/, '')
  if (!normalized || normalized.includes('?') || normalized.includes('#')) {
    throw new TypeError('The API base URL must be a path or an absolute URL without query or fragment.')
  }
  if (normalized.startsWith('/')) return normalized

  const url = new URL(normalized)
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
    throw new TypeError('The API base URL must use HTTP or HTTPS and must not contain credentials.')
  }
  return url.toString().replace(/\/$/, '')
}

function fillPath(path: string, pathParams?: Record<string, unknown>) {
  return path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key]
    if (value === undefined || value === null) throw new TypeError(`Missing path parameter: ${key}`)
    return encodeURIComponent(String(value))
  })
}

function appendQuery(url: URL, query?: Record<string, unknown>) {
  if (!query) return
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue
    const values = Array.isArray(value) ? value : [value]
    for (const item of values) {
      if (item !== undefined && item !== null) url.searchParams.append(key, String(item))
    }
  }
}

function buildUrl(baseUrl: string, path: string, pathParams?: Record<string, unknown>, query?: Record<string, unknown>) {
  const relativeUrl = `${baseUrl}${fillPath(path, pathParams)}`
  const url = new URL(relativeUrl, baseUrl.startsWith('/') ? 'http://nthawi.local' : undefined)
  appendQuery(url, query)
  return baseUrl.startsWith('/') ? `${url.pathname}${url.search}` : url.toString()
}

function isJsonMediaType(mediaType: string) {
  return mediaType === 'application/json' || mediaType.endsWith('+json')
}

async function parseHttpError(response: Response): Promise<ApiHttpError> {
  const payload = await readApiError(response)
  const code: ApiHttpErrorCode = payload?.error.code ?? httpErrorCopy.forStatus(response.status).code
  const message = payload?.error.message ?? httpErrorCopy[code].description
  return new ApiHttpError(code, response.status, message, response.headers.get('x-request-id') ?? undefined)
}

async function parseSuccess(response: Response): Promise<unknown> {
  const buffer = await response.arrayBuffer()
  if (buffer.byteLength === 0) return undefined

  const contentType = response.headers.get('content-type')?.split(';', 1)[0]?.trim().toLowerCase() ?? ''
  if (contentType === 'text/csv') return new Blob([buffer], { type: response.headers.get('content-type') ?? contentType })

  const text = new TextDecoder().decode(buffer)
  if (isJsonMediaType(contentType) || !contentType) {
    try {
      return JSON.parse(text)
    } catch {
      throw new ApiHttpError(
        'INVALID_RESPONSE',
        response.status,
        httpErrorCopy.INVALID_RESPONSE.description,
        response.headers.get('x-request-id') ?? undefined,
      )
    }
  }
  if (contentType.startsWith('text/')) return text
  return new Blob([buffer], { type: response.headers.get('content-type') ?? contentType })
}

export function createApiClient({
  baseUrl = '/api/v1',
  timeoutMs = DEFAULT_TIMEOUT_MS,
  fetcher = globalThis.fetch,
}: ApiClientOptions = {}) {
  const root = normalizeBaseUrl(baseUrl)

  async function request<Path extends ApiPath, Method extends MethodFor<Path>>(
    path: Path,
    method: Method,
    options: ApiRequestOptions<OperationFor<Path, Method>>,
  ): Promise<SuccessfulResponse<OperationFor<Path, Method>>> {
    const url = buildUrl(
      root,
      path,
      options.pathParams as Record<string, unknown> | undefined,
      options.query as Record<string, unknown> | undefined,
    )
    const headers = new Headers(options.headers)
    const body = options.body

    if (body !== undefined && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
    if (WRITE_METHODS.has(method)) {
      headers.set('X-Nthawi-Request', '1')
      headers.set('X-Nthawi-Client', CLIENT_REVISION)
    }

    const controller = new AbortController()
    let timedOut = false
    const callerSignal = options.signal
    const abortFromCaller = () => controller.abort(callerSignal?.reason)
    if (callerSignal?.aborted) abortFromCaller()
    else callerSignal?.addEventListener('abort', abortFromCaller, { once: true })

    const timer = setTimeout(() => {
      timedOut = true
      controller.abort(new DOMException('The API request timed out.', 'TimeoutError'))
    }, Math.max(1, options.timeoutMs ?? timeoutMs))

    try {
      const response = await fetcher(url, {
        method: method.toUpperCase(),
        credentials: 'include',
        cache: 'no-store',
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
      })

      // Error status must win before content type or body format is inspected.
      if (!response.ok) throw await parseHttpError(response)
      return (await parseSuccess(response)) as SuccessfulResponse<OperationFor<Path, Method>>
    } catch (error) {
      if (error instanceof ApiHttpError) throw error
      if (timedOut) {
        throw new ApiHttpError('TIMEOUT', null, httpErrorCopy.TIMEOUT.description)
      }
      if (callerSignal?.aborted) {
        throw new ApiHttpError('ABORTED', null, httpErrorCopy.ABORTED.description)
      }
      throw new ApiHttpError('NETWORK_ERROR', null, httpErrorCopy.NETWORK_ERROR.description)
    } finally {
      clearTimeout(timer)
      callerSignal?.removeEventListener('abort', abortFromCaller)
    }
  }

  return { request }
}

export type ContractErrorEnvelope = components['schemas']['ApiErrorResponse']
