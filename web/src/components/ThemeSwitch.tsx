import { motion } from 'motion/react'
import { Icon } from './Icons'
import { useT } from '../hooks/useI18n'
import type { Theme } from '../lib/types'

export function ThemeSwitch({ theme, onToggle }: { theme: Theme; onToggle: () => void }) {
  const t = useT()
  return (
    <motion.button
      type="button"
      className="btn h-11 w-11 shrink-0 rounded-full px-0"
      onClick={onToggle}
      aria-label={t('theme')}
      title={t('theme')}
      whileTap={{ scale: 0.92 }}
    >
      <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={19} />
    </motion.button>
  )
}
