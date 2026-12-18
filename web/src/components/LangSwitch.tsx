import { useT } from '../hooks/useI18n'
import { cx } from '../lib/utils'
import type { UiLang } from '../lib/types'

export function LangSwitch({ value, onChange }: { value: UiLang; onChange: (lang: UiLang) => void }) {
  const t = useT()
  return (
    <div
      className="flex h-11 shrink-0 items-center gap-1 rounded-full border border-line bg-surface-2 p-1"
      role="group"
      aria-label={t('language')}
    >
      {(['en', 'bn'] as const).map((lang) => (
        <button
          key={lang}
          type="button"
          onClick={() => onChange(lang)}
          aria-pressed={value === lang}
          className={cx(
            'h-9 min-w-[44px] rounded-full px-3 text-sm font-semibold transition-colors',
            value === lang ? 'bg-accent text-accent-ink' : 'text-muted hover:text-ink',
          )}
        >
          {lang === 'en' ? 'EN' : 'বাং'}
        </button>
      ))}
    </div>
  )
}
