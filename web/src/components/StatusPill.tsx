import { motion } from 'motion/react'
import { useT } from '../hooks/useI18n'
import type { ConnectionState } from '../lib/types'
import type { TranslationKey } from '../lib/i18n'

const colors: Record<ConnectionState, string> = {
  ready: 'var(--good)',
  checking: 'var(--warn)',
  degraded: 'var(--warn)',
  offline: 'var(--bad)',
}

const labels: Record<ConnectionState, TranslationKey> = {
  ready: 'ready',
  checking: 'checking',
  degraded: 'degraded',
  offline: 'offline',
}

export function StatusPill({ state, detail }: { state: ConnectionState; detail?: string }) {
  const t = useT()
  const color = colors[state]
  return (
    <span
      role="status"
      className="inline-flex max-w-full items-center gap-2 rounded-full border border-line bg-surface-2 px-3 py-1.5 text-xs font-semibold"
      title={detail}
    >
      <motion.span
        className="h-2 w-2 shrink-0 rounded-full"
        style={{ backgroundColor: color }}
        animate={state === 'checking' ? { opacity: [1, 0.3, 1] } : { opacity: 1 }}
        transition={{ duration: 1.1, repeat: state === 'checking' ? Infinity : 0 }}
      />
      <span className="truncate" style={{ color }}>
        {t(labels[state])}
      </span>
    </span>
  )
}
