import { KAOS_STORAGE_KEYS, LEGACY_STORAGE_KEYS, readKaosString, writeKaosString } from './kaosLocalStorage'

export type ThemePreference = 'dark' | 'light' | 'auto'
export type ResolvedTheme = 'dark' | 'light'

export function loadThemePreference(): ThemePreference {
  const raw = readKaosString(KAOS_STORAGE_KEYS.theme, LEGACY_STORAGE_KEYS.theme, 'dark')
  if (raw === 'dark' || raw === 'light' || raw === 'auto') return raw
  return 'dark'
}

export function saveThemePreference(pref: ThemePreference): void {
  writeKaosString(KAOS_STORAGE_KEYS.theme, pref, LEGACY_STORAGE_KEYS.theme)
}

export function resolveTheme(pref: ThemePreference): ResolvedTheme {
  if (pref === 'dark' || pref === 'light') return pref
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
  }
  return 'dark'
}

export function applyThemeToDocument(pref: ThemePreference): ResolvedTheme {
  const resolved = resolveTheme(pref)
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', resolved)
    document.documentElement.setAttribute('data-theme-pref', pref)
  }
  return resolved
}
