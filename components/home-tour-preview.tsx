'use client'

import Image from 'next/image'
import { useState } from 'react'
import { PlayIcon } from '@heroicons/react/24/solid'
import styles from '@/app/home.module.css'

export function ClockInPreview() {
  const [playing, setPlaying] = useState(false)
  return (
    <figure className={styles.preview}>
      {playing ? (
        <video controls autoPlay playsInline width={1280} height={720}
          aria-label="At the entrance: how clock-in works" poster="/home/clock-in.webp">
          <source src="/home/clock-in.mp4" type="video/mp4" />
          <track kind="captions" src="/home/clock-in.vtt" srcLang="en" label="English" />
          <a href="/home/clock-in.mp4">Download the clock-in guide</a>
        </video>
      ) : (
        <button type="button" onClick={() => setPlaying(true)} aria-label="Play the clock-in guide">
          <Image src="/home/clock-in.webp" width={960} height={540} alt="" />
          <span className={styles.playIcon}><PlayIcon aria-hidden="true" /></span>
        </button>
      )}
      <figcaption>At the entrance <span>Clock-in guide · 15 sec</span></figcaption>
    </figure>
  )
}
