import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  detectInitialLocale,
  loadTranslationOverrides,
  saveLocalePreference,
  saveTranslationOverrides,
  SUPPORTED_LOCALES,
  translateKey,
  type LocaleCode,
  type TranslationOverrides,
} from './i18n'

interface I18nContextValue {
  locale: LocaleCode
  setLocale: (next: LocaleCode) => void
  t: (key: string) => string
  overrides: TranslationOverrides
  updateOverride: (locale: LocaleCode, key: string, value: string) => void
}

const I18nContext = createContext<I18nContextValue>({
  locale: 'pt-BR',
  setLocale: () => {},
  t: (key) => translateKey('pt-BR', key),
  overrides: {},
  updateOverride: () => {},
})

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<LocaleCode>(detectInitialLocale)
  const [overrides, setOverrides] = useState<TranslationOverrides>(loadTranslationOverrides)

  useEffect(() => {
    const meta = SUPPORTED_LOCALES.find((l) => l.code === locale)
    if (meta && typeof document !== 'undefined') {
      document.documentElement.lang = meta.htmlLang
    }
  }, [locale])

  const setLocale = useCallback((next: LocaleCode) => {
    setLocaleState(next)
    saveLocalePreference(next)
  }, [])

  const updateOverride = useCallback((targetLocale: LocaleCode, key: string, value: string) => {
    setOverrides((prev) => {
      const next: TranslationOverrides = {
        ...prev,
        [targetLocale]: {
          ...(prev[targetLocale] ?? {}),
          [key]: value,
        },
      }
      saveTranslationOverrides(next)
      return next
    })
  }, [])

  const t = useCallback((key: string) => translateKey(locale, key, overrides), [locale, overrides])

  const value = useMemo(
    () => ({ locale, setLocale, t, overrides, updateOverride }),
    [locale, setLocale, t, overrides, updateOverride],
  )

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n() {
  return useContext(I18nContext)
}
