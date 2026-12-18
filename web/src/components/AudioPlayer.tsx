import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { Icon } from './Icons'
import { Waveform } from './Waveform'
import { useT } from '../hooks/useI18n'
import { formatTime } from '../lib/utils'
import type { PlaybackResult } from '../lib/types'

const SPEEDS = [1, 1.25, 1.5, 0.75]

export function AudioPlayer({ result }: { result: PlaybackResult | null }) {
  const t = useT()
  const audioRef = useRef<HTMLAudioElement>(null)
  const [url, setUrl] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [speed, setSpeed] = useState(1)

  useEffect(() => {
    setPlaying(false)
    setTime(0)
    setDuration(0)
    if (!result) {
      setUrl(null)
      return
    }
    const objectUrl = URL.createObjectURL(result.blob)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [result])

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = speed
  }, [speed, url])

  const toggle = async () => {
    const audio = audioRef.current
    if (!audio) return
    if (audio.paused) {
      try {
        await audio.play()
      } catch {
        setPlaying(false)
      }
    } else {
      audio.pause()
    }
  }

  const seek = (ratio: number) => {
    const audio = audioRef.current
    if (audio && Number.isFinite(audio.duration)) {
      audio.currentTime = ratio * audio.duration
      setTime(audio.currentTime)
    }
  }

  const cycleSpeed = () => {
    setSpeed((current) => SPEEDS[(SPEEDS.indexOf(current) + 1) % SPEEDS.length])
  }

  return (
    <div className="panel flex h-full min-h-[360px] flex-col p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h3 className="eyebrow">{t('player')}</h3>
        {result?.mock && (
          <span
            className="rounded-full border px-2 py-1 text-[0.65rem] font-semibold"
            style={{ borderColor: 'var(--warn)', color: 'var(--warn)' }}
          >
            {t('mockAudio')}
          </span>
        )}
      </div>

      <div className="my-auto flex min-h-[160px] flex-1 items-center py-6">
        {result ? (
          <Waveform
            peaks={result.peaks}
            progress={duration > 0 ? time / duration : 0}
            active={playing}
            seed={result.text}
            onSeek={seek}
            className="h-36 sm:h-44"
          />
        ) : (
          <div className="flex w-full flex-col items-center justify-center gap-3 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-full bg-accent-soft text-accent">
              <Icon name="wave" size={26} />
            </span>
            <p className="font-display text-xl">{t('playerEmpty')}</p>
            <p className="max-w-[26ch] text-sm text-muted">{t('playerHint')}</p>
          </div>
        )}
      </div>

      <div className="hairline" />

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <motion.button
          type="button"
          onClick={toggle}
          disabled={!result}
          aria-label={playing ? t('pause') : t('play')}
          className="btn btn-primary h-14 w-14 shrink-0 rounded-full p-0"
          whileTap={{ scale: 0.9 }}
        >
          <Icon name={playing ? 'pause' : 'play'} size={22} />
        </motion.button>

        <div className="min-w-0 flex-1 text-sm tabular-nums text-muted">
          <span className="font-semibold text-ink">{formatTime(time)}</span>
          <span className="px-1">/</span>
          <span>{formatTime(duration)}</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.001}
            value={duration > 0 ? Math.min(1, time / duration) : 0}
            onChange={(event) => seek(Number(event.target.value))}
            disabled={!result}
            aria-label={t('seek')}
            className="mt-2 block w-full accent-[var(--accent)] disabled:opacity-40"
          />
        </div>

        <button type="button" className="btn min-h-11 px-3" onClick={cycleSpeed} aria-label={t('speed')}>
          {speed}×
        </button>
        <a
          className="btn min-h-11 px-3"
          href={url ?? undefined}
          download="maya-speech.wav"
          aria-disabled={!url}
          onClick={(event) => {
            if (!url) event.preventDefault()
          }}
        >
          <Icon name="download" size={17} />
          <span className="hidden sm:inline">{t('download')}</span>
        </a>
      </div>

      <audio
        ref={audioRef}
        src={url ?? undefined}
        onLoadedMetadata={(event) => setDuration(event.currentTarget.duration || 0)}
        onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        preload="metadata"
        className="hidden"
      />
    </div>
  )
}
