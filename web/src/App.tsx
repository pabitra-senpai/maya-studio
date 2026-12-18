import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { Brand } from './components/Brand'
import { LangSwitch } from './components/LangSwitch'
import { ThemeSwitch } from './components/ThemeSwitch'
import { Waveform } from './components/Waveform'
import { Toaster } from './components/Toaster'
import { AudioPlayer } from './components/AudioPlayer'
import { ConnectionPanel } from './features/connection/ConnectionPanel'
import { TTSComposer } from './features/tts/TTSComposer'
import { ClonePanel } from './features/clone/ClonePanel'
import { HistoryPanel } from './features/history/HistoryPanel'
import { I18nContext, useT } from './hooks/useI18n'
import { useTheme } from './hooks/useTheme'
import { useToasts } from './hooks/useToasts'
import { ApiClient, normalizeBaseUrl } from './lib/api'
import { blobToDataUrl, computePeaks, dataUrlToBlob } from './lib/audio'
import { BUILT_IN_VOICES, LANGUAGES, type LanguageOption } from './lib/languages'
import { COLAB_URL, KAGGLE_URL, LIVE_URL, MODEL_URL, REPO_URL } from './lib/links'
import { HISTORY_LIMIT, loadHistory, loadSetting, saveHistory, saveSetting } from './lib/storage'
import { uid } from './lib/utils'
import type {
  CloneResponse,
  ConnectionState,
  HealthResponse,
  HistoryEntry,
  PlaybackResult,
  UiLang,
  Voice,
} from './lib/types'

function Reveal({ children, className }: { children: React.ReactNode; className?: string }) {
  const reduced = useReducedMotion()
  return (
    <motion.div
      initial={reduced ? false : { opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

function Studio({ lang, setLang }: { lang: UiLang; setLang: (lang: UiLang) => void }) {
  const t = useT()
  const reduced = useReducedMotion()
  const { theme, toggle: toggleTheme } = useTheme()
  const { toasts, push, dismiss } = useToasts()

  const [baseUrl, setBaseUrl] = useState(() => loadSetting<string>('baseUrl', ''))
  const [apiKey, setApiKey] = useState(() => loadSetting<string>('apiKey', ''))
  const [connection, setConnection] = useState<ConnectionState>('offline')
  const [health, setHealth] = useState<HealthResponse | null>(null)
  const [voices, setVoices] = useState<Voice[]>(BUILT_IN_VOICES)
  const [text, setText] = useState('')
  const [result, setResult] = useState<PlaybackResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [history, setHistory] = useState<HistoryEntry[]>(loadHistory)
  const autoConnected = useRef(false)

  const client = useMemo(
    () => new ApiClient(normalizeBaseUrl(baseUrl), apiKey || undefined),
    [baseUrl, apiKey],
  )

  const connect = useCallback(async () => {
    const normalized = normalizeBaseUrl(baseUrl)
    if (!normalized) {
      setConnection('offline')
      push(t('errConnect'), 'error')
      return
    }
    setConnection('checking')
    const candidate = new ApiClient(normalized, apiKey || undefined)
    try {
      const status = await candidate.health()
      setHealth(status)
      setConnection(status.model_loaded ? 'ready' : 'degraded')
      if (status.mode === 'mock') push(t('mockBanner'), 'info')
      try {
        const roster = await candidate.voices()
        if (roster.voices.length > 0) setVoices(roster.voices)
      } catch {
        // Keep the built-in roster when /voices is unavailable.
      }
      saveSetting('baseUrl', normalized)
      saveSetting('apiKey', apiKey)
      push(t('okConnect'), 'success')
    } catch {
      setConnection('offline')
      setHealth(null)
      push(t('errConnect'), 'error')
    }
  }, [apiKey, baseUrl, push, t])

  useEffect(() => {
    if (autoConnected.current) return
    autoConnected.current = true
    if (baseUrl) void connect()
  }, [baseUrl, connect])

  const generate = async (
    value: string,
    language: string,
    voice: string,
    normalize: boolean,
    stream: boolean,
  ) => {
    if (connection !== 'ready') {
      push(t('connectFirst'), 'error')
      return
    }
    setBusy(true)
    try {
      const request = { text: value, lang: language, voice, normalize }
      const blob = stream
        ? await client.stream(request)
        : await client.synthesize(request)
      const peaks = await computePeaks(blob, 56, value)
      const mock = health?.mode === 'mock'
      setResult({ blob, peaks, mock, lang: language, voice, text: value })
      push(mock ? `${t('okGenerate')} · ${t('mockAudio')}` : t('okGenerate'), mock ? 'info' : 'success')

      const audio = blob.size <= 512 * 1024 ? await blobToDataUrl(blob).catch(() => undefined) : undefined
      const entry: HistoryEntry = {
        id: uid(),
        text: value,
        lang: language,
        voice,
        createdAt: Date.now(),
        audio,
      }
      setHistory((current) => {
        const next = [entry, ...current].slice(0, HISTORY_LIMIT)
        if (saveHistory(next) === 'failed') push(t('historyFail'), 'error')
        return next
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : t('errGenerate')
      push(`${t('errGenerate')} ${message}`.trim(), 'error')
    } finally {
      setBusy(false)
    }
  }

  const replay = async (entry: HistoryEntry) => {
    if (!entry.audio) {
      push(t('noAudio'), 'error')
      return
    }
    const blob = dataUrlToBlob(entry.audio)
    if (!blob) {
      push(t('noAudio'), 'error')
      return
    }
    const peaks = await computePeaks(blob, 56, entry.text)
    setResult({ blob, peaks, mock: false, lang: entry.lang, voice: entry.voice, text: entry.text })
  }

  const removeEntry = (id: string) => {
    setHistory((current) => {
      const next = current.filter((entry) => entry.id !== id)
      saveHistory(next)
      return next
    })
  }

  const clearHistory = () => {
    setHistory([])
    saveHistory([])
  }

  const register = async (form: FormData): Promise<CloneResponse> => {
    if (connection !== 'ready') {
      push(t('connectFirst'), 'error')
      throw new Error(t('connectFirst'))
    }
    return client.clone(form)
  }

  const onRegistered = (voice: Voice) => {
    setVoices((current) => [...current.filter((item) => item.name !== voice.name), voice])
  }

  return (
    <div className="min-h-[100dvh] bg-bg text-ink">
      <a href="#studio" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-accent focus:px-4 focus:py-2 focus:text-accent-ink">
        {t('skip')}
      </a>

      <header className="shell flex flex-wrap items-center justify-between gap-3 py-5">
        <Brand />
        <div className="flex items-center gap-2">
          <LangSwitch value={lang} onChange={setLang} />
          <ThemeSwitch theme={theme} onToggle={toggleTheme} />
        </div>
      </header>

      <main id="studio" className="shell pb-20">
        <motion.section
          initial={reduced ? false : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
          className="py-8 sm:py-14"
        >
          <p className="eyebrow">{t('heroEyebrow')}</p>
          <h1 className="mt-3 font-display text-[clamp(2.8rem,10vw,7rem)] leading-[0.92] tracking-tight">
            {t('heroTitleA')}
            <br />
            <span className="italic text-accent">{t('heroTitleB')}</span>
          </h1>
          <div className="mt-6 grid items-end gap-6 lg:grid-cols-[1fr_minmax(220px,420px)]">
            <p className="max-w-[54ch] text-base leading-relaxed text-muted sm:text-lg">{t('heroSub')}</p>
            <div className="h-24 sm:h-28">
              <Waveform peaks={[]} seed={text || 'maya'} active={busy} />
            </div>
          </div>
        </motion.section>

        <Reveal>
          <ConnectionPanel
            url={baseUrl}
            onUrl={setBaseUrl}
            apiKey={apiKey}
            onApiKey={setApiKey}
            state={connection}
            detail={health?.detail}
            onConnect={() => void connect()}
          />
          {health?.mode === 'mock' && (
            <p className="mt-3 rounded-xl border px-4 py-3 text-sm" style={{ borderColor: 'var(--warn)', color: 'var(--warn)' }}>
              {t('mockBanner')}
            </p>
          )}
        </Reveal>

        <Reveal className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,420px)]">
          <TTSComposer
            languages={LANGUAGES as LanguageOption[]}
            voices={voices}
            busy={busy}
            onGenerate={(value, language, voice, normalize, stream) =>
              void generate(value, language, voice, normalize, stream)
            }
            onTextChange={setText}
          />
          <AudioPlayer result={result} />
        </Reveal>

        <Reveal className="mt-6 grid gap-5 lg:grid-cols-2">
          <ClonePanel
            languages={LANGUAGES}
            onRegister={register}
            onRegistered={onRegistered}
            onNotify={push}
          />
          <HistoryPanel
            entries={history}
            onReplay={(entry) => void replay(entry)}
            onDelete={removeEntry}
            onClear={clearHistory}
          />
        </Reveal>
      </main>

      <footer className="border-t border-line py-8">
        <div className="shell flex flex-wrap items-center justify-between gap-4 text-xs text-muted">
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <a className="hover:text-ink" href={MODEL_URL} target="_blank" rel="noreferrer">{t('footerModel')}</a>
            <a className="hover:text-ink" href={REPO_URL} target="_blank" rel="noreferrer">{t('footerMade')}</a>
            <a className="hover:text-ink" href={LIVE_URL}>Maya Studio</a>
            <a className="hover:text-ink" href={COLAB_URL} target="_blank" rel="noreferrer">Colab</a>
            <a className="hover:text-ink" href={KAGGLE_URL} target="_blank" rel="noreferrer">Kaggle</a>
          </div>
          <span>{t('footerResponsible')}</span>
          <span>{t('footerLicense')}</span>
        </div>
      </footer>

      <Toaster toasts={toasts} onDismiss={dismiss} />
    </div>
  )
}

export default function App() {
  const [lang, setLang] = useState<UiLang>(() => loadSetting<UiLang>('uiLang', 'en'))

  useEffect(() => {
    document.documentElement.lang = lang
    saveSetting('uiLang', lang)
  }, [lang])

  return (
    <I18nContext.Provider value={lang}>
      <Studio lang={lang} setLang={setLang} />
    </I18nContext.Provider>
  )
}
