import { useState } from 'react'
import { motion } from 'motion/react'
import { Icon } from '../../components/Icons'
import { SetupGuide } from '../../components/SetupGuide'
import { StatusPill } from '../../components/StatusPill'
import type { ConnectionState } from '../../lib/types'

interface Props {
  url: string
  onUrl: (value: string) => void
  apiKey: string
  onApiKey: (value: string) => void
  state: ConnectionState
  detail?: string
  onConnect: () => void
}

export function ConnectionPanel({ url, onUrl, apiKey, onApiKey, state, detail, onConnect }: Props) {
  const [advanced, setAdvanced] = useState(false)

  return (
    <form
      className="panel p-5 sm:p-6"
      onSubmit={(event) => {
        event.preventDefault()
        onConnect()
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Icon name="link" size={17} className="text-accent" />
          <h2 className="font-display text-xl">Connect your engine</h2>
        </div>
        <StatusPill state={state} detail={detail} />
      </div>
      <p className="mt-2 text-sm text-muted">
        Run the free Colab or Kaggle notebook, then paste its public URL below.
      </p>

      <div className="mt-5 flex flex-col gap-2 sm:flex-row">
        <label className="min-w-0 flex-1">
          <span className="sr-only">Backend URL</span>
          <input
            className="control"
            type="url"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            placeholder="https://xxxx.trycloudflare.com"
            value={url}
            onChange={(event) => onUrl(event.target.value)}
          />
        </label>
        <motion.button
          type="submit"
          className="btn btn-primary shrink-0"
          whileTap={{ scale: 0.97 }}
          disabled={state === 'checking'}
        >
          <Icon name="arrow" size={17} />
          {state === 'checking' ? 'Testing…' : 'Connect'}
        </motion.button>
      </div>

      <div className="mt-3 border-t border-line pt-2">
        <button
          type="button"
          className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl text-xs font-semibold uppercase tracking-widest text-muted hover:text-ink"
          onClick={() => setAdvanced((value) => !value)}
          aria-expanded={advanced}
        >
          <span>API key (optional)</span>
          <motion.span animate={{ rotate: advanced ? 180 : 0 }}>
            <Icon name="chevron" size={16} />
          </motion.span>
        </button>
        {advanced && (
          <label className="mt-2 block">
            <span className="label">API key</span>
            <input
              className="control"
              type="password"
              autoComplete="off"
              value={apiKey}
              onChange={(event) => onApiKey(event.target.value)}
            />
            <span className="mt-1 block text-xs text-muted">
              Only if you set API_KEY in the notebook.
            </span>
          </label>
        )}
      </div>

      <SetupGuide />
    </form>
  )
}
