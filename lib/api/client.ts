import type { NthawiApi } from './contract'
import { ApiError } from './errors'
import { createApiClient } from './http'
import { createLiveApi } from './live'

const DATA_MODE = process.env.NEXT_PUBLIC_NTHAWI_DATA_MODE ?? 'live'
const DEMO_ENABLED = process.env.NODE_ENV !== 'production' && DATA_MODE === 'demo'
const API_BASE_URL = process.env.NODE_ENV === 'production' ? '/api/v1' : process.env.NEXT_PUBLIC_NTHAWI_API_BASE_URL?.trim() || '/api/v1'

export type DataSource = 'api' | 'sample' | 'none'

/** Live is the default. The demo adapter only loads when a development build opts into it. */
export const DATA_SOURCE: DataSource = DEMO_ENABLED
  ? 'sample'
  : DATA_MODE === 'disabled'
    ? 'none'
    : 'api'

const disabledApi = new Proxy({} as NthawiApi, {
  get: (_target, key) =>
    key === 'then'
      ? undefined
      : async () => {
          throw new ApiError('not_configured')
        },
})

let domainApi: Promise<NthawiApi> | undefined
let httpClient: ReturnType<typeof createApiClient> | undefined

/** Shared domain API boundary. Never falls back to fixtures in live mode. */
export function getApi(): Promise<NthawiApi> {
  if (!domainApi) {
    domainApi = DEMO_ENABLED
      ? import('@/lib/dev-fixtures/adapter').then((module) => module.createSampleApi())
      : DATA_SOURCE === 'none'
        ? Promise.resolve(disabledApi)
        : Promise.resolve(createLiveApi())
  }
  return domainApi
}

/** Contract-typed HTTP transport for Contract v1 API services. */
export function getApiClient() {
  if (!httpClient) httpClient = createApiClient({ baseUrl: API_BASE_URL })
  return httpClient
}
