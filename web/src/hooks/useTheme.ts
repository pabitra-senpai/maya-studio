import { useCallback, useEffect, useState } from 'react'
import { loadSetting, saveSetting } from '../lib/storage'
import type { Theme } from '../lib/types'

function initialTheme(): Theme {
  const stored = loadSetting<Theme | null>('theme', null)
  if (stored === 'dark' || stored === 'light') return stored
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
}

export function useTheme(): { theme: Theme; toggle: () => void } {
  const [theme, setTheme] = useState<Theme>(initialTheme)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    saveSetting('theme', theme)
  }, [theme])

  const toggle = useCallback(() => {
    setTheme((current) => (current === 'dark' ? 'light' : 'dark'))
  }, [])

  return { theme, toggle }
}
