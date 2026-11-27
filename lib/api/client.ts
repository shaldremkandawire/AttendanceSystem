import type { WorkSureApi } from './contract'
import { ApiError } from './errors'

const API_URL = process.env.NEXT_PUBLIC_WORKSURE_API_URL || null

/**
 * Sample data is a development aid. It is on while developing, and off in
 * production builds unless NEXT_PUBLIC_WORKSURE_DEMO is explicitly "true".
 * The comparison is written inline so production bundles drop the fixtures.
 */
const DEMO_ENABLED = process.env.NEXT_PUBLIC_WORKSURE_DEMO === 'true'

export type DataSource = 'api' | 'sample' | 'none'

export const DATA_SOURCE: DataSource = API_URL ? 'api' : DEMO_ENABLED ? 'sample' : 'none'

/** Every call fails with `not_configured`, so screens show an honest error state. */
const unavailable = new Proxy({} as WorkSureApi, {
  get: (_target, key) => key === 'then' ? undefined : async () => {
    throw new ApiError('not_configured')
  },
})

let instance: Promise<WorkSureApi> | undefined

export function getApi(): Promise<WorkSureApi> {
  if (!instance) {
    if (API_URL) {
      instance = import('./http').then((module) => module.createHttpApi(API_URL))
    } else if (process.env.NEXT_PUBLIC_WORKSURE_DEMO === 'true') {
      instance = import('@/lib/dev-fixtures/adapter').then((module) => module.createSampleApi())
    } else {
      instance = Promise.resolve(unavailable)
    }
  }
  return instance
}
