import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { Icon } from '../../components/Icons'
import { SampleChips } from '../../components/SampleChips'
import { Select } from '../../components/Select'
import {
  coverageNote,
  languageName,
  VOICE_LANGS,
  type LanguageOption,
} from '../../lib/languages'
import { cx } from '../../lib/utils'
import type { TTSRequest, Voice } from '../../lib/types'

interface Props {
  languages: LanguageOption[]
  voices: Voice[]
  busy: boolean
  onGenerate: (request: TTSRequest, stream: boolean) => void
  onTextChange: (text: string) => void
  onPreview: (text: string, lang: string) => Promise<string>
}

const MAX_CHARS = 4000

function Toggle({ label, hint, checked, onChange }: {
  label: string
  hint: string
  checked: boolean
  onChange: (value: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border border-line bg-surface-2 px-3 py-2 text-left"
    >
      <span className="min-w-0">
        <span className="block text-sm font-semibold">{label}</span>
        <span className="block text-xs text-muted">{hint}</span>
      </span>
      <span
        className={cx('relative h-6 w-11 shrink-0 rounded-full transition-colors', checked ? 'bg-accent' : '')}
        style={checked ? undefined : { backgroundColor: 'var(--line)' }}
      >
        <motion.span
          className="absolute top-1 h-4 w-4 rounded-full bg-white shadow"
          animate={{ left: checked ? 24 : 4 }}
          transition={{ type: 'spring', stiffness: 500, damping: 32 }}
        />
      </span>
    </button>
  )
}

export function TTSComposer({ languages, voices, busy, onGenerate, onTextChange, onPreview }: Props) {
  const [text, setText] = useState('')
  const [lang, setLang] = useState('bn')
  const [voice, setVoice] = useState('Ahana')
  const [normalize, setNormalize] = useState(true)
  const [stream, setStream] = useState(false)
  const [controls, setControls] = useState(false)
  const [seed, setSeed] = useState('')
  const [temperature, setTemperature] = useState(0.7)
  const [topK, setTopK] = useState('64')
  const [repetition, setRepetition] = useState(0.8)
  const [preview, setPreview] = useState('')
  const [previewing, setPreviewing] = useState(false)

  useEffect(() => {
    if (voices.length > 0 && !voices.some((item) => item.name === voice)) setVoice(voices[0].name)
  }, [voices, voice])

  const setTextValue = (value: string) => {
    const next = value.slice(0, MAX_CHARS)
    setText(next)
    onTextChange(next)
  }

  const appendTag = (tag: string) => setTextValue(`${text}${text ? ' ' : ''}${tag}`)

  const covered = (VOICE_LANGS[voice] ?? []).includes(lang)
  const voiceOption = voices.find((item) => item.name === voice)

  const showPreview = async () => {
    if (!text.trim()) return
    setPreviewing(true)
    try {
      setPreview(await onPreview(text, lang))
    } catch {
      setPreview(text)
    } finally {
      setPreviewing(false)
    }
  }

  return (
    <form
      className="panel flex h-full flex-col p-5 sm:p-6"
      onSubmit={(event) => {
        event.preventDefault()
        if (!text.trim()) return
        const parsedSeed = Number.parseInt(seed, 10)
        const parsedTopK = Number.parseInt(topK, 10)
        onGenerate({
          text, lang, voice, normalize,
          ...(Number.isFinite(parsedSeed) ? { seed: parsedSeed } : {}),
          ...(Number.isFinite(parsedTopK) ? { top_k: parsedTopK } : {}),
          temperature, repetition_penalty: repetition,
        }, stream)
      }}
    >
      <label htmlFor="tts-text" className="label">Say something</label>
      <textarea
        id="tts-text"
        className="control min-h-[150px] flex-1 py-3 text-base leading-relaxed sm:min-h-[190px]"
        placeholder="Type a sentence in the language you picked…"
        value={text}
        onChange={(event) => setTextValue(event.target.value)}
        maxLength={MAX_CHARS}
      />
      <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span>{text.length} / {MAX_CHARS} characters</span>
        <button type="button" className="font-semibold text-accent hover:underline" onClick={() => void showPreview()} disabled={previewing || !text.trim()}>
          {previewing ? 'Previewing…' : 'Preview normalization'}
        </button>
      </div>
      {preview && (
        <p className="mt-2 rounded-xl border border-line bg-surface-2 px-3 py-2 text-xs leading-snug text-muted">
          <span className="font-semibold text-ink">Spoken as: </span>{preview}
        </p>
      )}

      <SampleChips lang={lang} onPick={setTextValue} onTag={appendTag} />

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="min-w-0">
          <span className="label">Language</span>
          <Select
            label="Speech language"
            value={lang}
            onChange={setLang}
            options={languages.map((item) => ({ value: item.code, label: item.name, hint: item.code.toUpperCase() }))}
          />
        </div>
        <div className="min-w-0">
          <span className="label">Voice</span>
          <Select
            label="Voice"
            value={voice}
            onChange={setVoice}
            searchable
            options={voices.map((item) => ({
              value: item.name,
              label: item.name,
              hint: item.profile,
              note: coverageNote(item.name, item.langs),
            }))}
          />
        </div>
      </div>
      {!covered && (
        <p className="mt-2 text-xs" style={{ color: 'var(--warn)' }}>
          Cross-lingual: {voice} was trained mainly for{' '}
          {(voiceOption?.langs ?? VOICE_LANGS[voice] ?? []).map(languageName).join(', ') || 'other languages'}.
          Pronunciation may sound less native.
        </p>
      )}

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <Toggle label="Normalize text" hint="Speak numbers, dates and currency naturally." checked={normalize} onChange={setNormalize} />
        <Toggle label="Streamed generation" hint="Play audio as it is produced (low latency)." checked={stream} onChange={setStream} />
      </div>

      <button
        type="button"
        className="mt-3 flex min-h-11 items-center justify-between gap-2 rounded-xl px-1 text-xs font-semibold uppercase tracking-widest text-muted hover:text-ink"
        onClick={() => setControls((value) => !value)}
        aria-expanded={controls}
      >
        <span>Sampling controls</span>
        <motion.span animate={{ rotate: controls ? 180 : 0 }}><Icon name="chevron" size={16} /></motion.span>
      </button>
      {controls && (
        <div className="mt-2 grid gap-3 rounded-xl border border-line bg-surface-2 p-3 sm:grid-cols-2">
          <label className="min-w-0">
            <span className="label">Seed (reproducible)</span>
            <input className="control" inputMode="numeric" placeholder="e.g. 7" value={seed} onChange={(event) => setSeed(event.target.value)} />
          </label>
          <label className="min-w-0">
            <span className="label">Top-k · {topK}</span>
            <input className="control" inputMode="numeric" value={topK} onChange={(event) => setTopK(event.target.value)} />
          </label>
          <label className="min-w-0">
            <span className="label">Temperature · {temperature.toFixed(1)}</span>
            <input className="w-full accent-[var(--accent)]" type="range" min={0.1} max={1.5} step={0.1} value={temperature} onChange={(event) => setTemperature(Number(event.target.value))} />
          </label>
          <label className="min-w-0">
            <span className="label">Repetition penalty · {repetition.toFixed(1)}</span>
            <input className="w-full accent-[var(--accent)]" type="range" min={0} max={5} step={0.1} value={repetition} onChange={(event) => setRepetition(Number(event.target.value))} />
          </label>
        </div>
      )}

      <motion.button
        type="submit"
        disabled={busy || !text.trim()}
        className="btn btn-primary mt-5 w-full text-base"
        whileTap={{ scale: 0.985 }}
      >
        <Icon name={busy ? 'spark' : 'wave'} size={19} className={busy ? 'animate-pulse' : ''} />
        {busy ? 'Generating…' : 'Generate speech'}
      </motion.button>
      <p className="mt-3 text-center text-xs text-muted">{languageName(lang)} · 24 kHz · WAV</p>
    </form>
  )
}
