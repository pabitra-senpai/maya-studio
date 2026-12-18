import { AnimatePresence, motion } from 'motion/react'
import { Icon } from '../../components/Icons'
import { useT } from '../../hooks/useI18n'
import { languageNative } from '../../lib/languages'
import type { HistoryEntry } from '../../lib/types'

interface Props {
  entries: HistoryEntry[]
  onReplay: (entry: HistoryEntry) => void
  onDelete: (id: string) => void
  onClear: () => void
}

export function HistoryPanel({ entries, onReplay, onDelete, onClear }: Props) {
  const t = useT()

  return (
    <div className="panel flex h-full flex-col p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h3 className="eyebrow">{t('history')}</h3>
        {entries.length > 0 && (
          <button type="button" className="min-h-11 text-xs font-semibold text-muted hover:text-bad" onClick={onClear}>
            {t('clearAll')}
          </button>
        )}
      </div>
      <p className="mt-1 text-sm text-muted">{t('historySub')}</p>

      {entries.length === 0 ? (
        <div className="flex flex-1 items-center justify-center py-10 text-center text-sm text-muted">
          {t('historyEmpty')}
        </div>
      ) : (
        <ul className="mt-4 flex-1 space-y-2 overflow-y-auto">
          <AnimatePresence initial={false}>
            {entries.map((entry) => (
              <motion.li
                key={entry.id}
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="flex items-center gap-2 rounded-xl border border-line bg-surface-2 p-2"
              >
                <button
                  type="button"
                  onClick={() => onReplay(entry)}
                  disabled={!entry.audio}
                  className="flex min-w-0 flex-1 items-center gap-3 rounded-lg p-1.5 text-left disabled:opacity-50"
                  aria-label={t('replay')}
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
                    <Icon name="play" size={16} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm">{entry.text}</span>
                    <span className="block truncate text-xs text-muted">
                      {languageNative(entry.lang)} · {entry.voice} ·{' '}
                      {new Date(entry.createdAt).toLocaleString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                      {!entry.audio && ` · ${t('noAudio')}`}
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(entry.id)}
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-muted hover:text-bad"
                  aria-label={t('delete')}
                >
                  <Icon name="trash" size={17} />
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
    </div>
  )
}
