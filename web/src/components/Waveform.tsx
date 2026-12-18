import { motion, useReducedMotion } from 'motion/react'
import { cx } from '../lib/utils'
import { fallbackPeaks } from '../lib/audio'

interface WaveformProps {
  peaks: number[]
  progress?: number
  active?: boolean
  seed?: string
  onSeek?: (ratio: number) => void
  className?: string
}

export function Waveform({
  peaks,
  progress = 0,
  active = false,
  seed = 'maya',
  onSeek,
  className,
}: WaveformProps) {
  const reduced = useReducedMotion()
  const bars = peaks.length > 0 ? peaks : fallbackPeaks(seed, 48)

  const seek = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!onSeek) return
    const box = event.currentTarget.getBoundingClientRect()
    if (box.width === 0) return
    onSeek(Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)))
  }

  return (
    <div
      className={cx('flex h-full w-full items-center gap-[3px] min-w-0', onSeek && 'cursor-pointer', className)}
      onClick={seek}
      role="presentation"
    >
      {bars.map((peak, index) => {
        const played = index / bars.length <= progress
        return (
          <motion.span
            key={index}
            className="min-w-[2px] flex-1 rounded-full"
            style={{
              height: `${Math.round(10 + peak * 90)}%`,
              backgroundColor: played ? 'var(--accent)' : 'var(--line)',
            }}
            animate={
              reduced
                ? undefined
                : { scaleY: active ? [0.68, 1, 0.8, 1] : [0.85, 1, 0.85] }
            }
            transition={{
              duration: active ? 0.75 : 2.6,
              repeat: Infinity,
              delay: (index % 9) * 0.08,
              ease: 'easeInOut',
            }}
          />
        )
      })}
    </div>
  )
}
