import { AnimatePresence, motion } from 'motion/react'
import { Icon } from '../../components/Icons'
import { languageNative } from '../../lib/languages'
import type { HistoryEntry } from '../../lib/types'

interface Props {
  entries: HistoryEntry[]
  onReplay: (entry: HistoryEntry) => void
  onDelete: (id: string) => void
  onClear: () => void
  onImport: (entries: HistoryEntry[]) => void
}

export function HistoryPanel({ entries, onReplay, onDelete, onClear, onImport }: Props) {
  const exportHistory = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(entries, null, 2)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'maya-studio-history.json'
    link.click()
    URL.revokeObjectURL(url)
  }

  const importHistory = async (file?: File) => {
    if (!file) return
    try {
      const parsed: unknown = JSON.parse(await file.text())
      if (Array.isArray(parsed)) {
        onImport(parsed.filter((item): item is HistoryEntry =>
          Boolean(item && typeof item.id === 'string' && typeof item.text === 'string')))
      }
    } catch {
      // Ignore malformed files; existing history is untouched.
    }
  }

  return (
    <div className="panel flex h-full flex-col p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="eyebrow">Recent takes</h3>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="min-h-11 text-xs font-semibold text-muted hover:text-accent" onClick={exportHistory}>
            Export
          </button>
          <label className="min-h-11 cursor-pointer text-xs font-semibold text-muted hover:text-accent">
            Import
            <input type="file" accept="application/json" className="sr-only"
              onChange={(event) => void importHistory(event.target.files?.[0])} />
          </label>
          {entries.length > 0 && (
            <button type="button" className="min-h-11 text-xs font-semibold text-muted hover:text-bad" onClick={onClear}>
              Clear all
            </button>
          )}
        </div>
      </div>
      <p className="mt-1 text-sm text-muted">Saved in this browser only.</p>

      {entries.length === 0 ? (
        <div className="flex flex-1 items-center justify-center py-10 text-center text-sm text-muted">
          Nothing here yet. Generate your first take.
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
                  aria-label="Replay"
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
                      {!entry.audio && ' · metadata only'}
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(entry.id)}
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-muted hover:text-bad"
                  aria-label="Delete"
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
