import { useT } from '../hooks/useI18n'
import { LANGUAGES } from '../lib/languages'

interface Props {
  lang: string
  onPick: (text: string) => void
}

export function SampleChips({ lang, onPick }: Props) {
  const t = useT()
  const language = LANGUAGES.find((item) => item.code === lang)
  if (!language) return null

  return (
    <div className="mt-4">
      <span className="label">{t('samples')}</span>
      <div className="flex flex-wrap gap-2">
        {language.samples.map((sample) => (
          <button
            key={sample}
            type="button"
            onClick={() => onPick(sample)}
            className="min-h-11 rounded-full border border-line bg-surface-2 px-3 py-1.5 text-left text-xs leading-snug text-muted transition-colors hover:border-accent hover:text-ink"
          >
            {sample}
          </button>
        ))}
      </div>
    </div>
  )
}
