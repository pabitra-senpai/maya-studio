import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { Icon } from '../../components/Icons'
import { SampleChips } from '../../components/SampleChips'
import { useT } from '../../hooks/useI18n'
import { languageNative, type LanguageOption } from '../../lib/languages'
import { cx } from '../../lib/utils'
import type { Voice } from '../../lib/types'

interface Props {
  languages: LanguageOption[]
  voices: Voice[]
  busy: boolean
  onGenerate: (text: string, lang: string, voice: string, normalize: boolean, stream: boolean) => void
  onTextChange: (text: string) => void
}

const MAX_CHARS = 1000

function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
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
        className={cx(
          'relative h-6 w-11 shrink-0 rounded-full transition-colors',
          checked ? 'bg-accent' : '',
        )}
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

export function TTSComposer({ languages, voices, busy, onGenerate, onTextChange }: Props) {
  const t = useT()
  const [text, setText] = useState('')
  const [lang, setLang] = useState('bn')
  const [voice, setVoice] = useState('Ahana')
  const [normalize, setNormalize] = useState(true)
  const [stream, setStream] = useState(false)

  useEffect(() => {
    if (voices.length > 0 && !voices.some((item) => item.name === voice)) {
      setVoice(voices[0].name)
    }
  }, [voices, voice])

  const setTextValue = (value: string) => {
    setText(value.slice(0, MAX_CHARS))
    onTextChange(value.slice(0, MAX_CHARS))
  }

  return (
    <form
      className="panel flex h-full flex-col p-5 sm:p-6"
      onSubmit={(event) => {
        event.preventDefault()
        if (text.trim()) onGenerate(text, lang, voice, normalize, stream)
      }}
    >
      <label htmlFor="tts-text" className="label">
        {t('textLabel')}
      </label>
      <textarea
        id="tts-text"
        className="control min-h-[150px] flex-1 py-3 text-base leading-relaxed sm:min-h-[190px]"
        placeholder={t('textPlaceholder')}
        value={text}
        onChange={(event) => setTextValue(event.target.value)}
        maxLength={MAX_CHARS}
      />
      <div className="mt-1 text-right text-xs tabular-nums text-muted">
        {text.length} / {MAX_CHARS} {t('chars')}
      </div>

      <SampleChips lang={lang} onPick={setTextValue} />

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="min-w-0">
          <span className="label">{t('langLabel')}</span>
          <select className="control" value={lang} onChange={(event) => setLang(event.target.value)}>
            {languages.map((item) => (
              <option key={item.code} value={item.code}>
                {item.native} · {item.name}
              </option>
            ))}
          </select>
        </label>
        <label className="min-w-0">
          <span className="label">{t('voiceLabel')}</span>
          <select className="control" value={voice} onChange={(event) => setVoice(event.target.value)}>
            {voices.map((item) => (
              <option key={item.name} value={item.name}>
                {item.name} · {item.profile}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <Toggle label={t('normalizeLabel')} hint={t('normalizeHint')} checked={normalize} onChange={setNormalize} />
        <Toggle label={t('streamLabel')} hint={t('streamHint')} checked={stream} onChange={setStream} />
      </div>

      <motion.button
        type="submit"
        disabled={busy || !text.trim()}
        className="btn btn-primary mt-5 w-full text-base"
        whileTap={{ scale: 0.985 }}
      >
        <Icon name={busy ? 'spark' : 'wave'} size={19} className={busy ? 'animate-pulse' : ''} />
        {busy ? t('generating') : t('generate')}
      </motion.button>
      <p className="mt-3 text-center text-xs text-muted">{languageNative(lang)} · 24 kHz · WAV</p>
    </form>
  )
}
