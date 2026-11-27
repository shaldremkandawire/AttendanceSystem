'use client'

import { useEffect, useRef, useState } from 'react'
export default function Camera({ onCode }: { onCode: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null),
    track = useRef<MediaStreamTrack | null>(null)
  const [error, setError] = useState(''),
    [torch, setTorch] = useState(false),
    [lit, setLit] = useState(false),
    [attempt, retry] = useState(0)
  const detect = useRef(onCode)
  useEffect(() => {
    detect.current = onCode
  }, [onCode])
  useEffect(() => {
    let stopped = false,
      stream: MediaStream | undefined,
      timer = 0
    const stop = () => {
      stream?.getTracks().forEach((t) => t.stop())
      clearTimeout(timer)
    }
    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 640 } },
          audio: false,
        })
        if (stopped || !video.current) {
          stop()
          return
        }
        const [camera] = stream.getVideoTracks()
        track.current = camera
        setTorch(Boolean((camera.getCapabilities?.() as { torch?: boolean } | undefined)?.torch))
        video.current.srcObject = stream
        await video.current.play()
        const { default: jsQR } = await import('jsqr'),
          canvas = document.createElement('canvas'),
          ctx = canvas.getContext('2d', { willReadFrequently: true })
        if (!ctx) throw new Error()
        const scan = () => {
          if (stopped || !video.current) return
          if (video.current.readyState >= 2) {
            canvas.width = Math.min(640, video.current.videoWidth)
            canvas.height = Math.round(
              (canvas.width * video.current.videoHeight) / video.current.videoWidth,
            )
            ctx.drawImage(video.current, 0, 0, canvas.width, canvas.height)
            const code = jsQR(
              ctx.getImageData(0, 0, canvas.width, canvas.height).data,
              canvas.width,
              canvas.height,
              { inversionAttempts: 'dontInvert' },
            )
            if (code) {
              stop()
              detect.current(code.data)
              return
            }
          }
          timer = window.setTimeout(scan, 180)
        }
        scan()
      } catch {
        stop()
        if (!stopped)
          setError(
            'Camera unavailable. Allow camera access in browser settings or enter the workplace PIN.',
          )
      }
    }
    void start()
    return () => {
      stopped = true
      stop()
      track.current = null
    }
  }, [attempt])
  return (
    <div>
      {error ? (
        <div role="alert">
          <p>{error}</p>
          <button
            className="btn outline"
            onClick={() => {
              setError('')
              retry(attempt + 1)
            }}
          >
            Retry camera
          </button>
        </div>
      ) : (
        <>
          <div className="camera">
            <video ref={video} muted playsInline aria-label="Live QR scanner" />
            <i />
          </div>
          <p>Centre the workplace QR code inside the frame.</p>
          {torch && (
            <button
              className="btn outline"
              onClick={async () => {
                try {
                  await track.current?.applyConstraints({
                    advanced: [{ torch: !lit } as MediaTrackConstraintSet],
                  })
                  setLit(!lit)
                } catch {
                  setTorch(false)
                }
              }}
            >
              {lit ? 'Turn off' : 'Turn on'} flashlight
            </button>
          )}
        </>
      )}
    </div>
  )
}
