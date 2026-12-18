import { createContext, useContext } from 'react'
import { translate, type TranslationKey } from '../lib/i18n'
import type { UiLang } from '../lib/types'

export const I18nContext = createContext<UiLang>('en')

export function useT(): (key: TranslationKey) => string {
  const lang = useContext(I18nContext)
  return (key: TranslationKey) => translate(lang, key)
}
