import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Icon } from './Icons'
import { useT } from '../hooks/useI18n'
import { COLAB_URL, KAGGLE_URL } from '../lib/links'
import { cx } from '../lib/utils'

export function SetupGuide() {
  const t = useT()
  const [open, setOpen] = useState(false)

  return (
    <div className="mt-4">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl px-1 text-sm font-semibold text-muted hover:text-ink"
      >
        <span>{t('guide')}</span>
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
              {[t('guide1'), t('guide2'), t('guide3')].map((step, index) => (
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
                <Icon name="spark" size={17} /> {t('openColab')}
              </a>
              <a className={cx('btn', 'min-h-11')} href={KAGGLE_URL} target="_blank" rel="noreferrer">
                <Icon name="globe" size={17} /> {t('openKaggle')}
              </a>
            </div>
            <p className="mt-3 text-xs text-muted">{t('copyHint')}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
