/**
 * Map tiles are a licensed third-party service. Production must set
 * NEXT_PUBLIC_MAP_STYLE_URL to a MapLibre style from a provider whose terms
 * cover commercial use. Without it the app falls back to a coordinate-based
 * boundary preview and never requests tiles.
 *
 * In development only, OpenFreeMap is used so the map can be exercised.
 */
const DEVELOPMENT_STYLE = 'https://tiles.openfreemap.org/styles/positron'

export const MAP_STYLE_URL: string | null =
  process.env.NEXT_PUBLIC_MAP_STYLE_URL?.trim() ||
  (process.env.NODE_ENV === 'development' ? DEVELOPMENT_STYLE : null)

// Optional licensed imagery; no satellite requests until selected.
export const SATELLITE_STYLE_URL = process.env.NEXT_PUBLIC_SATELLITE_STYLE_URL?.trim() || null

export const GEOFENCE = {
  minRadius: 30,
  maxRadius: 500,
  defaultRadius: 100,
  step: 10,
} as const
