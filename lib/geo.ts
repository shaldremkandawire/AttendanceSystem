import type { DevicePosition, WorkplaceSummary } from '@/lib/domain/types'

const EARTH_RADIUS_METERS = 6_371_008.8
const toRadians = (degrees: number) => (degrees * Math.PI) / 180

interface Coordinates {
  latitude: number
  longitude: number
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
  const latRadius = radiusMeters / 111_320
  const lngRadius = radiusMeters / (111_320 * Math.cos(toRadians(center.latitude)))
  for (let index = 0; index <= points; index += 1) {
    const angle = (index / points) * 2 * Math.PI
    ring.push([
      center.longitude + lngRadius * Math.cos(angle),
      center.latitude + latRadius * Math.sin(angle),
    ])
  }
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
