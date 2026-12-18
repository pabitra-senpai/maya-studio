import { Icon } from './Icons'
import { useT } from '../hooks/useI18n'

export function Brand() {
  const t = useT()
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[13px] bg-accent text-accent-ink">
        <Icon name="wave" size={23} />
      </span>
      <div className="min-w-0 leading-none">
        <div className="truncate font-display text-[1.55rem] tracking-tight">
          Maya <span className="text-accent">Studio</span>
        </div>
        <div className="mt-1 truncate text-[0.62rem] font-semibold uppercase tracking-[0.24em] text-muted">
          {t('tagline')}
        </div>
      </div>
    </div>
  )
}
