import { EXPRESSIVE_TAGS, LANGUAGES } from '../lib/languages'

interface Props {
  lang: string
  onPick: (text: string) => void
  onTag?: (tag: string) => void
}

export function SampleChips({ lang, onPick, onTag }: Props) {
  const language = LANGUAGES.find((item) => item.code === lang)
  if (!language) return null

  return (
    <div className="mt-4">
      <span className="label">Try a phrase</span>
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
      {onTag && (
        <div className="mt-3">
          <span className="label">Expressive tags · best effort</span>
          <div className="flex flex-wrap gap-2">
            {EXPRESSIVE_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => onTag(tag)}
                className="min-h-11 rounded-full border border-line px-3 py-1.5 font-mono text-xs text-muted transition-colors hover:border-accent hover:text-accent"
              >
                {tag}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
