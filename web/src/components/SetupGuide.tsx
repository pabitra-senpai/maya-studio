import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Icon } from './Icons'
import { COLAB_URL, KAGGLE_URL } from '../lib/links'
import { cx } from '../lib/utils'

const STEPS = [
  'Open the Colab or Kaggle notebook and run all cells with a T4 GPU.',
  'Copy the HTTPS URL printed in the tunnel cell.',
  'Paste it here and press Connect. A new run means a new URL.',
]

export function SetupGuide() {
  const [open, setOpen] = useState(false)

  return (
    <div className="mt-4">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl px-1 text-sm font-semibold text-muted hover:text-ink"
      >
        <span>How to set up (3 steps)</span>
        <motion.span animate={{ rotate: open ? 180 : 0 }}>
          <Icon name="chevron" size={18} />
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <ol className="space-y-3 pt-2 text-sm text-muted">
              {STEPS.map((step, index) => (
                <li key={step} className="flex gap-3">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent-soft text-xs font-bold text-accent">
                    {index + 1}
                  </span>
                  <span className="leading-snug">{step}</span>
                </li>
              ))}
            </ol>
            <div className="mt-4 flex flex-wrap gap-2">
              <a className={cx('btn', 'min-h-11')} href={COLAB_URL} target="_blank" rel="noreferrer">
                <Icon name="spark" size={17} /> Open in Colab
              </a>
              <a className={cx('btn', 'min-h-11')} href={KAGGLE_URL} target="_blank" rel="noreferrer">
                <Icon name="globe" size={17} /> Open in Kaggle
              </a>
            </div>
            <p className="mt-3 text-xs text-muted">
              The URL changes every run — keep the notebook tab open.
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
