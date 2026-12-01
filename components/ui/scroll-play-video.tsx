'use client'

import { useEffect, useRef } from 'react'

type ScrollPlayVideoProps = {
  poster: string
  src: string
  captions: string
  accessibleLabel: string
  downloadLabel: string
  width: number
  height: number
}

export function ScrollPlayVideo({
  poster,
  src,
  captions,
  accessibleLabel,
  downloadLabel,
  width,
  height,
}: ScrollPlayVideoProps) {
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const video = videoRef.current
    if (!video || !('IntersectionObserver' in window)) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    let autoPlaying = false
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry) return

      if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
        if (video.paused) {
          autoPlaying = true
          void video.play().catch(() => {
            autoPlaying = false
          })
        }
      } else if (autoPlaying && (!entry.isIntersecting || entry.intersectionRatio < 0.3)) {
        autoPlaying = false
        video.pause()
      }
    }, { threshold: [0, 0.3, 0.6] })

    observer.observe(video)
    return () => {
      observer.disconnect()
      queueMicrotask(() => {
        if (!video.isConnected) video.pause()
      })
    }
  }, [])

  return (
    <video
      ref={videoRef}
      controls
      muted
      playsInline
      preload="none"
      poster={poster}
      aria-label={accessibleLabel}
      width={width}
      height={height}
    >
      <source src={src} type="video/mp4" />
      <track kind="captions" src={captions} srcLang="en" label="English" />
      <a href={src}>{downloadLabel}</a>
    </video>
  )
}
