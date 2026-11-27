'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { Workplace, WorkplaceInput } from '@/lib/domain/types'
import { MAP_STYLE_URL } from '@/lib/config/map'
import { circlePolygon } from '@/lib/geo'
import { Action, Panel } from './work-ui'
import { useShell } from './shell'

export function Boundary({
  point,
}: {
  point: Pick<WorkplaceInput, 'latitude' | 'longitude' | 'radiusMeters'>
}) {
  const ref = useRef<HTMLDivElement>(null),
    [show, setShow] = useState(false),
    [failed, setFailed] = useState(false)
  const { latitude, longitude, radiusMeters } = point
  useEffect(() => {
    if (!show || !ref.current || !MAP_STYLE_URL) return
    let disposed = false,
      map: import('maplibre-gl').Map | undefined
    const container = ref.current
    import('maplibre-gl')
      .then(({ Map, NavigationControl }) => {
        if (disposed) return
        map = new Map({ container, style: MAP_STYLE_URL!, center: [longitude, latitude], zoom: 16 })
        map.addControl(new NavigationControl())
        map.on('error', () => {
          if (!disposed) setFailed(true)
        })
        map.on('load', () => {
          if (!map || disposed) return
          map.addSource('boundary', {
            type: 'geojson',
            data: circlePolygon({ latitude, longitude }, radiusMeters),
          })
          map.addLayer({
            id: 'boundary',
            type: 'fill',
            source: 'boundary',
            paint: {
              'fill-color': '#0f6b47',
              'fill-opacity': 0.23,
              'fill-outline-color': '#0a5238',
            },
          })
        })
      })
      .catch(() => {
        if (!disposed) setFailed(true)
      })
    return () => {
      disposed = true
      map?.remove()
    }
  }, [latitude, longitude, radiusMeters, show])
  return (
    <div className="boundary">
      <p>
        <strong>{radiusMeters} m boundary</strong> around {latitude.toFixed(5)},{' '}
        {longitude.toFixed(5)}
      </p>
      {MAP_STYLE_URL && (
        <button className="text-link" onClick={() => setShow(!show)}>
          {show ? 'Hide map' : 'View map'}
        </button>
      )}
      {show && <div ref={ref} className="map" aria-label="Workplace geofence map" />}
      {failed && <small>Map tiles are unavailable. Use the coordinates above.</small>}
    </div>
  )
}
export function Poster({ workplace: w }: { workplace: Workplace }) {
  const { slug } = useShell(),
    [image, setImage] = useState(''),
    [failed, setFailed] = useState(false)
  const token = w.credentials?.qrToken
  useEffect(() => {
    let active = true
    if (token)
      import('qrcode')
        .then((qr) => qr.toDataURL(token, { width: 480, margin: 4 }))
        .then((uri) => {
          if (active) setImage(uri)
        })
        .catch(() => {
          if (active) setFailed(true)
        })
    return () => {
      active = false
    }
  }, [token])
  if (!w.credentials) return null
  return (
    <Panel title="Workplace credentials">
      <div className="poster" data-poster>
        <b>WorkSure / Time clock</b>
        <h2>{w.name}</h2>
        {image ? (
          <Image
            unoptimized
            src={image}
            alt={`Workplace QR code for ${w.name}`}
            width={240}
            height={240}
          />
        ) : (
          <p>{failed ? 'Cannot generate this code.' : 'Preparing code…'}</p>
        )}
        <p>
          Open WorkSure, choose your attendance action and scan this code. Allow location access to
          confirm your workplace.
        </p>
      </div>
      <div className="row">
        {image && (
          <>
            <a href={image} download={`${w.id}-workplace.png`} className="btn outline">
              Download QR
            </a>
            <button className="btn outline" onClick={() => window.print()}>
              Print poster
            </button>
          </>
        )}
        <Action
          label="Regenerate QR"
          confirm="The printed code will stop working. Replace all workplace posters after continuing."
          submit={(api) => api.regenerateWorkplaceCredential(slug, w.id, 'qr')}
          refresh={['workplaces']}
        />
      </div>
      <details>
        <summary>Manage workplace PIN</summary>
        <p>
          Current PIN: <strong>{w.credentials.pin}</strong>
        </p>
        <Action
          label="Regenerate PIN"
          confirm="Replace the existing PIN? Employees will need the new one."
          refresh={['workplaces']}
          submit={(api) => api.regenerateWorkplaceCredential(slug, w.id, 'pin')}
        />
      </details>
    </Panel>
  )
}
