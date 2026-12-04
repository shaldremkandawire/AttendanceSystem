import type { DevicePosition, WorkplaceSummary } from '@/lib/domain/types'

const EARTH_RADIUS_METERS = 6_371_008.8
const toRadians = (degrees: number) => (degrees * Math.PI) / 180

interface Coordinates {
  latitude: number
  longitude: number
}

export const WORKPLACE_ACQUISITION_MS = 40_000
export const ATTENDANCE_ACQUISITION_MS = 18_000
// Readings accepted during acquisition must be fresher than the 120s submission ceiling
// so slow mobile processing, review, and network latency still leave margin before expiry.
export const LOCATION_ACQUISITION_MAX_AGE_MS = 30_000
// Keep in sync with the API v1 stale_location validation window.
export const LOCATION_MAX_AGE_AT_SUBMISSION_MS = 120_000
export const LOCATION_MAX_FUTURE_SKEW_MS = 30_000

export function isLocationTimestampWithinAcquisitionWindow(timestamp: number, now = Date.now()) {
  return Number.isFinite(timestamp) &&
    now - timestamp <= LOCATION_ACQUISITION_MAX_AGE_MS &&
    timestamp - now <= LOCATION_MAX_FUTURE_SKEW_MS
}

export function isLocationTimestampWithinBackendWindow(timestamp: number, now = Date.now()) {
  return Number.isFinite(timestamp) &&
    now - timestamp <= LOCATION_MAX_AGE_AT_SUBMISSION_MS &&
    timestamp - now <= LOCATION_MAX_FUTURE_SKEW_MS
}

export function locationQuality(metres: number) {
  if (metres <= 10) return 'Excellent'
  if (metres <= 20) return 'Good'
  if (metres <= 50) return 'Moderate'
  if (metres <= 100) return 'Poor'
  return 'Unacceptable'
}

export type LocationUpdate = {
  best: GeolocationPosition | null
  current: GeolocationPosition | null
  message: string
}

/** A single user-initiated acquisition. Never average positions or rewrite their evidence. */
export function acquirePosition({
  duration, target, signal, onUpdate, needsImprovement,
}: {
  duration: number
  target: number
  signal: AbortSignal
  onUpdate: (update: LocationUpdate) => void
  needsImprovement?: (position: GeolocationPosition) => boolean
}): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!window.isSecureContext) throw new Error('Open Nthawi using HTTPS to enable location.')
    if (!navigator.geolocation) throw new Error('This browser does not support device location.')
    signal.throwIfAborted()
    const started = Date.now()
    let best: GeolocationPosition | null = null
    let current: GeolocationPosition | null = null
    let fluctuating = false
    let closed = false
    let watcher: number | undefined
    function finish(result: GeolocationPosition | Error) {
      if (closed) return
      closed = true
      clearTimeout(timer)
      signal.removeEventListener('abort', abort)
      window.removeEventListener('pagehide', abort)
      if (watcher !== undefined) navigator.geolocation.clearWatch(watcher)
      if (result instanceof Error) reject(result)
      else resolve(result)
    }
    function abort() {
      finish(new DOMException('Location acquisition cancelled.', 'AbortError'))
    }
    function expire() {
      if (fluctuating) finish(new Error('Location estimates kept moving. Stand still in an open area and retry.'))
      else if (best && isLocationTimestampWithinBackendWindow(best.timestamp)) finish(best)
      else finish(new Error('Timed out without a fresh, reliable location. Check location services and retry outdoors.'))
    }
    const timer = setTimeout(expire, duration)
    signal.addEventListener('abort', abort, { once: true })
    window.addEventListener('pagehide', abort, { once: true })
    try {
      watcher = navigator.geolocation.watchPosition((position) => {
        if (closed) return
        const now = Date.now()
        if (now - started >= duration) return expire()
        const { latitude, longitude, accuracy } = position.coords
        if (!isValidLatitude(latitude) || !isValidLongitude(longitude) ||
          !Number.isFinite(accuracy) || accuracy < 0 || accuracy > 10_000 ||
          !isLocationTimestampWithinAcquisitionWindow(position.timestamp, now) ||
          (current && position.timestamp <= current.timestamp)) {
          onUpdate({ current, best, message: 'Waiting for a valid, fresh location reading…' })
          return
        }
        if (best && !isLocationTimestampWithinBackendWindow(best.timestamp, now)) {
          best = null
        }
        // After a jump outside the reported uncertainty circles, require corroboration
        // at the new location. A precise but isolated outlier must not win at timeout.
        fluctuating = !!current &&
          distanceMeters(current.coords, position.coords) > current.coords.accuracy + accuracy
        if (fluctuating || !best || accuracy <= best.coords.accuracy ||
          distanceMeters(best.coords, position.coords) > best.coords.accuracy + accuracy) best = position
        current = position
        onUpdate({ current, best, message: fluctuating
          ? 'Estimates disagree. Keep still while the device checks again…'
          : 'Improving location accuracy…' })
        if (!fluctuating && best.coords.accuracy <= Math.min(20, target) &&
          isLocationTimestampWithinBackendWindow(best.timestamp, now) && !needsImprovement?.(best)) {
          finish(best)
        }
      }, (error) => {
        if (closed) return
        if (error.code === 1) finish(new Error('Location permission is required. Allow location for Nthawi, then retry.'))
        else onUpdate({ best, current, message: 'Waiting for location. Check device location services and move to an open area.' })
      }, { enableHighAccuracy: true, maximumAge: 0, timeout: 30_000 })
      if (closed) navigator.geolocation.clearWatch(watcher)
    } catch (error) {
      finish(error instanceof Error ? error : new Error('Unable to start device location.'))
    }
  })
}

export function distanceMeters(a: Coordinates, b: Coordinates): number {
  const deltaLat = toRadians(b.latitude - a.latitude)
  const deltaLng = toRadians(b.longitude - a.longitude)
  const h =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(toRadians(a.latitude)) * Math.cos(toRadians(b.latitude)) * Math.sin(deltaLng / 2) ** 2
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(h)))
}

export type ProximityResult =
  | { ok: true; distanceMeters: number }
  | { ok: false; reason: 'low_accuracy' | 'outside_boundary'; distanceMeters: number }

/**
 * The rule the server applies to a location reading. A reading that is too
 * imprecise is rejected before distance is considered, so a vague fix can
 * never pass as presence.
 */
export function checkProximity(
  position: DevicePosition,
  workplace: Pick<WorkplaceSummary, 'latitude' | 'longitude' | 'radiusMeters' | 'geofenceEnabled'>,
  minAccuracyMeters: number,
): ProximityResult {
  const distance = distanceMeters(position, workplace)
  if (!Number.isFinite(position.accuracyMeters) || position.accuracyMeters < 0 || !isValidLatitude(position.latitude) || !isValidLongitude(position.longitude) || position.accuracyMeters > minAccuracyMeters) {
    return { ok: false, reason: 'low_accuracy', distanceMeters: distance }
  }
  if (workplace.geofenceEnabled && distance > workplace.radiusMeters) {
    return { ok: false, reason: 'outside_boundary', distanceMeters: distance }
  }
  return { ok: true, distanceMeters: distance }
}

/** Polygon approximating a circle, for drawing a geofence on a map. */
export function circlePolygon(center: Coordinates, radiusMeters: number, points = 64) {
  const ring: [number, number][] = []
  const lat = toRadians(center.latitude)
  const arc = radiusMeters / EARTH_RADIUS_METERS
  for (let index = 0; index < points; index += 1) {
    const bearing = (index / points) * 2 * Math.PI
    const sinLat = Math.sin(lat) * Math.cos(arc) + Math.cos(lat) * Math.sin(arc) * Math.cos(bearing)
    const destLat = Math.asin(Math.max(-1, Math.min(1, sinLat)))
    const deltaLng = Math.atan2(Math.sin(bearing) * Math.sin(arc) * Math.cos(lat),
      Math.cos(arc) - Math.sin(lat) * Math.sin(destLat))
    ring.push([center.longitude + deltaLng * 180 / Math.PI, destLat * 180 / Math.PI])
  }
  ring.push(ring[0])
  return {
    type: 'Feature' as const,
    properties: {},
    geometry: { type: 'Polygon' as const, coordinates: [ring] },
  }
}

export function isValidLatitude(value: number) {
  return Number.isFinite(value) && value >= -90 && value <= 90
}

export function isValidLongitude(value: number) {
  return Number.isFinite(value) && value >= -180 && value <= 180
}
