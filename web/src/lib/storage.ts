import type { HistoryEntry } from './types'

const PREFIX = 'maya-studio:'
const HISTORY_KEY = `${PREFIX}history:v1`
export const HISTORY_LIMIT = 8

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string): boolean {
  try {
    window.localStorage.setItem(key, value)
    return true
  } catch {
    return false
  }
}

export type SaveResult = 'ok' | 'trimmed' | 'failed'

export function loadHistory(): HistoryEntry[] {
  const raw = read(HISTORY_KEY)
  if (!raw) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((item): item is HistoryEntry =>
        Boolean(item && typeof item.id === 'string' && typeof item.text === 'string'),
      )
      .slice(0, HISTORY_LIMIT)
  } catch {
    return []
  }
}

/** Persist metadata + audio when possible; drop audio if quota is exceeded. */
export function saveHistory(entries: HistoryEntry[]): SaveResult {
  const limited = entries.slice(0, HISTORY_LIMIT)
  if (write(HISTORY_KEY, JSON.stringify(limited))) return 'ok'
  const metadataOnly = limited.map((entry) => ({
    id: entry.id,
    text: entry.text,
    lang: entry.lang,
    voice: entry.voice,
    createdAt: entry.createdAt,
    seconds: entry.seconds,
  }))
  if (write(HISTORY_KEY, JSON.stringify(metadataOnly))) return 'trimmed'
  return 'failed'
}

export function removeSetting(key: string): void {
  try {
    window.localStorage.removeItem(`${PREFIX}${key}`)
  } catch {
    // Storage may be unavailable; nothing to clean up in that case.
  }
}

export function loadSetting<T>(key: string, fallback: T): T {
  const raw = read(`${PREFIX}${key}`)
  if (raw === null) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export function saveSetting<T>(key: string, value: T): boolean {
  return write(`${PREFIX}${key}`, JSON.stringify(value))
}
