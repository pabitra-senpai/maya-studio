import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { Icon } from '../../components/Icons'
import { Select } from '../../components/Select'
import { toWav } from '../../lib/audio'
import { cx } from '../../lib/utils'
import type { LanguageOption } from '../../lib/languages'
import type { CloneResponse, Voice } from '../../lib/types'

interface Clip {
  blob: Blob
  duration: number
}

interface Props {
  languages: LanguageOption[]
  onRegister: (form: FormData) => Promise<CloneResponse>
  onRegistered: (voice: Voice) => void
  onNotify: (message: string, kind: 'success' | 'error') => void
}

const CLONE_ERROR = 'Voice registration failed.'

export function ClonePanel({ languages, onRegister, onRegistered, onNotify }: Props) {
  const recorder = useRef<MediaRecorder | null>(null)
  const stream = useRef<MediaStream | null>(null)
  const [clip, setClip] = useState<Clip | null>(null)
  const [recording, setRecording] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [lang, setLang] = useState('bn')
  const [name, setName] = useState('')
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  const canRecord = typeof MediaRecorder !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia)

  useEffect(() => () => stream.current?.getTracks().forEach((track) => track.stop()), [])

  const loadFile = async (file?: File) => {
    if (!file) return
    try {
      setClip(await toWav(file))
    } catch {
      onNotify(CLONE_ERROR, 'error')
    }
  }

  const startRecording = async () => {
    try {
      if (!canRecord) throw new Error('unsupported')
      const media = await navigator.mediaDevices.getUserMedia({ audio: true })
      stream.current = media
      const chunks: Blob[] = []
      const device = new MediaRecorder(media)
      recorder.current = device
      device.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data)
      }
      device.onstop = async () => {
        media.getTracks().forEach((track) => track.stop())
        setRecording(false)
        try {
          setClip(await toWav(new Blob(chunks, { type: device.mimeType || 'audio/webm' })))
        } catch {
          onNotify(CLONE_ERROR, 'error')
        }
      }
      device.start()
      setRecording(true)
    } catch {
      onNotify(CLONE_ERROR, 'error')
    }
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!clip || !name.trim() || !transcript.trim() || !consent) {
      onNotify(CLONE_ERROR, 'error')
      return
    }
    const form = new FormData()
    form.append('audio', clip.blob, 'reference.wav')
    form.append('ref_text', transcript.trim())
    form.append('lang', lang)
    form.append('voice', name.trim())
    form.append('consent', 'true')
    setBusy(true)
    try {
      const result = await onRegister(form)
      onRegistered({ name: result.voice, profile: 'Your voice (this session)' })
      onNotify('Voice registered. Pick it in the voice menu.', 'success')
      setClip(null)
      setTranscript('')
      setName('')
      setConsent(false)
    } catch (error) {
      onNotify(error instanceof Error ? error.message : CLONE_ERROR, 'error')
    } finally {
      setBusy(false)
    }
  }

  const invalidDuration = clip !== null && (clip.duration < 3 || clip.duration > 10)

  return (
    <form className="panel flex h-full flex-col p-5 sm:p-6" onSubmit={submit}>
      <h3 className="eyebrow">Voice cloning</h3>
      <p className="mt-2 text-sm text-muted">
        Register a 3–10 second clip as a voice (with permission).
      </p>

      <div className="mt-5 flex flex-wrap gap-2">
        <label className="btn min-h-11 cursor-pointer">
          <Icon name="upload" size={17} />
          Upload WAV
          <input
            type="file"
            accept="audio/*"
            className="sr-only"
            onChange={(event) => void loadFile(event.target.files?.[0])}
          />
        </label>
        <motion.button
          type="button"
          className={cx('btn min-h-11', recording && 'btn-primary')}
          onClick={() => (recording ? recorder.current?.stop() : void startRecording())}
          disabled={!canRecord && !recording}
          whileTap={{ scale: 0.97 }}
        >
          <Icon name={recording ? 'stop' : 'mic'} size={17} />
          {recording ? 'Stop' : 'Record'}
        </motion.button>
      </div>

      {clip && (
        <motion.p
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className={cx('mt-3 flex items-center gap-2 text-sm', invalidDuration ? 'text-warn' : 'text-good')}
        >
          <Icon name="check" size={16} />
          Clip recorded · {clip.duration.toFixed(1)}s
          {invalidDuration && ' · 3–10s'}
        </motion.p>
      )}

      <label className="mt-5 block">
        <span className="label">Exact transcript</span>
        <input
          className="control"
          value={transcript}
          onChange={(event) => setTranscript(event.target.value)}
          placeholder="Type exactly what the clip says"
        />
      </label>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="min-w-0">
          <span className="label">Language</span>
          <Select
            label="Reference language"
            value={lang}
            onChange={setLang}
            options={languages.map((item) => ({ value: item.code, label: item.name, hint: item.code.toUpperCase() }))}
          />
        </div>
        <label className="min-w-0">
          <span className="label">New voice name</span>
          <input
            className="control"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="my_voice"
            maxLength={32}
          />
        </label>
      </div>

      <label className="mt-4 flex min-h-11 cursor-pointer items-start gap-3 text-sm text-muted">
        <input
          type="checkbox"
          className="mt-1 h-5 w-5 shrink-0 accent-[var(--accent)]"
          checked={consent}
          onChange={(event) => setConsent(event.target.checked)}
        />
        <span>I own this voice or have explicit permission to clone it.</span>
      </label>

      <motion.button
        type="submit"
        className="btn btn-primary mt-5 w-full"
        disabled={busy || !clip}
        whileTap={{ scale: 0.985 }}
      >
        <Icon name="spark" size={17} />
        {busy ? 'Registering…' : 'Register voice'}
      </motion.button>
      <p className="mt-3 text-xs text-muted">
        Use a clean, single-speaker clip. Reference and output languages may differ —
        register once here, then pick the cloned voice and any target language in the console.
      </p>
    </form>
  )
}
