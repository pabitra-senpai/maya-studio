import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { Brand } from './components/Brand'
import { ThemeSwitch } from './components/ThemeSwitch'
import { Waveform } from './components/Waveform'
import { Toaster } from './components/Toaster'
import { AudioPlayer } from './components/AudioPlayer'
import { ConnectionPanel } from './features/connection/ConnectionPanel'
import { TTSComposer } from './features/tts/TTSComposer'
import { ClonePanel } from './features/clone/ClonePanel'
import { HistoryPanel } from './features/history/HistoryPanel'
import { useTheme } from './hooks/useTheme'
import { useToasts } from './hooks/useToasts'
import { ApiClient, normalizeBaseUrl } from './lib/api'
import { blobToDataUrl, computePeaks, dataUrlToBlob } from './lib/audio'
import { StreamPlayer } from './lib/streamPlayer'
import { BUILT_IN_VOICES, LANGUAGES } from './lib/languages'
import { COLAB_URL, KAGGLE_URL, LIVE_URL, MODEL_URL, REPO_URL } from './lib/links'
import {
  HISTORY_LIMIT,
  loadHistory,
  loadSetting,
  removeSetting,
  saveHistory,
  saveSetting,
} from './lib/storage'
import { uid } from './lib/utils'
import type {
  CloneResponse,
  ConnectionState,
  HealthResponse,
  HistoryEntry,
  PlaybackResult,
  TTSRequest,
  Voice,
} from './lib/types'

const ERR_CONNECT = 'Could not reach that URL. Check the notebook is still running and the link is current.'
const ERR_GENERATE = 'Speech generation failed.'
const CONNECT_FIRST = 'Connect your engine first — see the setup card above.'
const MOCK_BANNER = 'MOCK MODE — this is a synthetic tone, not real speech. Set MOCK=0 for the model.'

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

export default function App() {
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
  const [livePlayer, setLivePlayer] = useState<StreamPlayer | null>(null)
  const [livePlaying, setLivePlaying] = useState(false)
  const [liveBusy, setLiveBusy] = useState(false)
  const [busy, setBusy] = useState(false)
  const [history, setHistory] = useState<HistoryEntry[]>(loadHistory)
  const autoConnected = useRef(false)
  const abortRef = useRef<AbortController | null>(null)

  const client = useMemo(
    () => new ApiClient(normalizeBaseUrl(baseUrl), apiKey || undefined),
    [baseUrl, apiKey],
  )

  // The old UI-language setting is no longer used; clear it from browsers that had it.
  useEffect(() => removeSetting('uiLang'), [])

  const connect = useCallback(async () => {
    const normalized = normalizeBaseUrl(baseUrl)
    if (!normalized) {
      setConnection('offline')
      push(ERR_CONNECT, 'error')
      return
    }
    setConnection('checking')
    const candidate = new ApiClient(normalized, apiKey || undefined)
    try {
      const status = await candidate.health()
      setHealth(status)
      setConnection(status.model_loaded ? 'ready' : 'degraded')
      if (status.mode === 'mock') push(MOCK_BANNER, 'info')
      try {
        const roster = await candidate.voices()
        if (roster.voices.length > 0) setVoices(roster.voices)
      } catch {
        // Keep the built-in roster when /voices is unavailable.
      }
      saveSetting('baseUrl', normalized)
      saveSetting('apiKey', apiKey)
      push('Engine connected.', 'success')
    } catch {
      setConnection('offline')
      setHealth(null)
      push(ERR_CONNECT, 'error')
    }
  }, [apiKey, baseUrl, push])

  useEffect(() => {
    if (autoConnected.current) return
    autoConnected.current = true
    if (baseUrl) void connect()
  }, [baseUrl, connect])

  const stopLive = () => {
    abortRef.current?.abort()
    abortRef.current = null
    livePlayer?.stop()
    setLivePlayer(null)
    setLivePlaying(false)
    setLiveBusy(false)
  }

  const generate = async (request: TTSRequest, stream: boolean) => {
    if (connection !== 'ready') {
      push(CONNECT_FIRST, 'error')
      return
    }
    stopLive()
    setResult(null)
    setBusy(true)
    let player: StreamPlayer | null = null
    try {
      if (stream) {
        player = new StreamPlayer()
        player.onState = setLivePlaying
        setLivePlayer(player)
        setLiveBusy(true)
        abortRef.current = new AbortController()
      }
      const blob = stream
        ? await client.stream(request, (chunk) => player?.pushChunk(chunk), abortRef.current?.signal)
        : await client.synthesize(request)
      abortRef.current = null
      const peaks = await computePeaks(blob, 56, request.text)
      const mock = health?.mode === 'mock'
      setResult({ blob, peaks, mock, lang: request.lang, voice: request.voice, text: request.text })
      setLiveBusy(false)
      push(mock ? 'Your speech is ready. · Mock audio' : 'Your speech is ready.', mock ? 'info' : 'success')

      const audio = blob.size <= 512 * 1024 ? await blobToDataUrl(blob).catch(() => undefined) : undefined
      const entry: HistoryEntry = {
        id: uid(), text: request.text, lang: request.lang, voice: request.voice,
        createdAt: Date.now(), audio,
      }
      setHistory((current) => {
        const next = [entry, ...current].slice(0, HISTORY_LIMIT)
        if (saveHistory(next) === 'failed') push('Browser storage is full; this take was not saved.', 'error')
        return next
      })
    } catch (error) {
      player?.stop()
      setLivePlayer(null)
      setLivePlaying(false)
      setLiveBusy(false)
      if (error instanceof Error && error.name === 'AbortError') {
        push('Generation cancelled.', 'info')
      } else {
        const message = error instanceof Error ? error.message : ERR_GENERATE
        push(`${ERR_GENERATE} ${message}`.trim(), 'error')
      }
    } finally {
      setBusy(false)
    }
  }

  const previewNormalization = async (text: string, lang: string) => {
    const response = await client.normalize(text, lang)
    return response.normalized
  }

  const replay = async (entry: HistoryEntry) => {
    stopLive()
    setResult(null)
    if (!entry.audio) {
      push('metadata only', 'error')
      return
    }
    const blob = dataUrlToBlob(entry.audio)
    if (!blob) {
      push('metadata only', 'error')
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

  const importHistory = (entries: HistoryEntry[]) => {
    setHistory((current) => {
      const next = [...entries, ...current].slice(0, HISTORY_LIMIT)
      saveHistory(next)
      return next
    })
  }

  const register = async (form: FormData): Promise<CloneResponse> => {
    if (connection !== 'ready') {
      push(CONNECT_FIRST, 'error')
      throw new Error(CONNECT_FIRST)
    }
    return client.clone(form)
  }

  const onRegistered = (voice: Voice) => {
    setVoices((current) => [...current.filter((item) => item.name !== voice.name), voice])
  }

  return (
    <div className="min-h-[100dvh] bg-bg text-ink">
      <a
        href="#studio"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-accent focus:px-4 focus:py-2 focus:text-accent-ink"
      >
        Skip to studio
      </a>

      <header className="shell flex flex-wrap items-center justify-between gap-3 py-5">
        <Brand />
        <div className="flex items-center gap-2">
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
          <p className="eyebrow">Maya 2 Native · open weights</p>
          <h1 className="mt-3 font-display text-[clamp(2.8rem,10vw,7rem)] leading-[0.92] tracking-tight">
            Make words
            <br />
            <span className="italic text-accent">sound alive.</span>
          </h1>
          <div className="mt-6 grid items-end gap-6 lg:grid-cols-[1fr_minmax(220px,420px)]">
            <p className="max-w-[54ch] text-base leading-relaxed text-muted sm:text-lg">
              Type in any of 12 languages. Choose a voice. Listen to your words breathe — powered by
              Maya Research’s open model, running on a free GPU you control.
            </p>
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
            <p
              className="mt-3 rounded-xl border px-4 py-3 text-sm"
              style={{ borderColor: 'var(--warn)', color: 'var(--warn)' }}
            >
              {MOCK_BANNER}
            </p>
          )}
        </Reveal>

        <Reveal className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,420px)]">
          <TTSComposer
            languages={LANGUAGES}
            voices={voices}
            busy={busy}
            onGenerate={(request, stream) => void generate(request, stream)}
            onTextChange={setText}
            onPreview={previewNormalization}
          />
          <AudioPlayer
            result={result}
            livePlayer={livePlayer}
            livePlaying={livePlaying}
            liveBusy={liveBusy}
            onCancelLive={stopLive}
          />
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
            onImport={importHistory}
          />
        </Reveal>
      </main>

      <footer className="border-t border-line py-8">
        <div className="shell flex flex-wrap items-center justify-between gap-4 text-xs text-muted">
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <a className="hover:text-ink" href={MODEL_URL} target="_blank" rel="noreferrer">
              Model by Maya Research · Apache-2.0
            </a>
            <a className="hover:text-ink" href={REPO_URL} target="_blank" rel="noreferrer">
              An independent, free, open-source project.
            </a>
            <a className="hover:text-ink" href={LIVE_URL}>
              Maya Studio
            </a>
            <a className="hover:text-ink" href={COLAB_URL} target="_blank" rel="noreferrer">
              Colab
            </a>
            <a className="hover:text-ink" href={KAGGLE_URL} target="_blank" rel="noreferrer">
              Kaggle
            </a>
          </div>
          <span>Clone only voices you own or have permission to use.</span>
          <span>Site code MIT · not affiliated with Maya Research</span>
        </div>
      </footer>

      <Toaster toasts={toasts} onDismiss={dismiss} />
    </div>
  )
}
