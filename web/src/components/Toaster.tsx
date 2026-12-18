import { AnimatePresence, motion } from 'motion/react'
import { Icon } from './Icons'
import { useT } from '../hooks/useI18n'
import type { Toast } from '../hooks/useToasts'

const tone: Record<Toast['kind'], string> = {
  success: 'var(--good)',
  error: 'var(--bad)',
  info: 'var(--accent)',
}

export function Toaster({ toasts, onDismiss }: { toasts: Toast[]; onDismiss: (id: string) => void }) {
  const t = useT()
  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex flex-col items-center gap-2 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
      aria-live="polite"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            role={toast.kind === 'error' ? 'alert' : 'status'}
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            className="panel pointer-events-auto flex w-full max-w-md items-start gap-3 px-4 py-3 text-sm"
          >
            <span className="mt-0.5 shrink-0" style={{ color: tone[toast.kind] }}>
              <Icon name={toast.kind === 'success' ? 'check' : 'alert'} size={18} />
            </span>
            <p className="min-w-0 flex-1 leading-snug">{toast.message}</p>
            <button
              type="button"
              className="shrink-0 text-muted hover:text-ink"
              onClick={() => onDismiss(toast.id)}
              aria-label={t('close')}
            >
              <Icon name="close" size={16} />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
