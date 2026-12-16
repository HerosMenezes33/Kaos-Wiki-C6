/**
 * KAOS-STD-001 — Global Identity, Access & Privacy Standard (v1.0)
 * Camada Centralizada de Persistência Local (Local First · Privacy by Design)
 *
 * Namespaces oficiais obrigatórios:
 * - kaos.preferences.language
 * - kaos.preferences.theme
 * - kaos.progress.recipes
 * - kaos.progress.quests
 * - kaos.tools.preferences
 * - kaos.storage.version
 *
 * Regras invioláveis:
 * - Nenhum token OAuth, refresh token, credencial ou segredo é armazenado aqui.
 * - Nenhuma sincronização automática do progresso local com o servidor.
 * - Tolerante a dados corrompidos ou indisponibilidade de localStorage.
 */

export const KAOS_STORAGE_VERSION = '1.0.0'

export const KAOS_STORAGE_KEYS = {
  version: 'kaos.storage.version',
  language: 'kaos.preferences.language',
  theme: 'kaos.preferences.theme',
  recipes: 'kaos.progress.recipes',
  quests: 'kaos.progress.quests',
  tools: 'kaos.tools.preferences',
} as const

export const LEGACY_STORAGE_KEYS = {
  language: 'kaos-atlas:locale:v1',
  theme: 'kaos-wiki:theme:v1',
  recipes: 'kaos-atlas:collected:v1',
  quests: 'kaos-atlas:quests:v1',
} as const

export interface LocalStorageAuditEntry {
  key: string
  category: 'preference' | 'progress' | 'meta'
  present: boolean
  bytes: number
}

export interface LocalStorageAuditReport {
  available: boolean
  version: string
  entries: LocalStorageAuditEntry[]
  totalBytes: number
  containsSensitiveTokens: boolean
}

const FORBIDDEN_TOKEN_PATTERNS = [/access_token/i, /refresh_token/i, /id_token/i, /client_secret/i, /bearer\s+[a-z0-9._-]+/i]

export function isLocalStorageAvailable(): boolean {
  if (typeof window === 'undefined') return false
  try {
    const probe = '__kaos_std001_probe__'
    window.localStorage.setItem(probe, '1')
    window.localStorage.removeItem(probe)
    return true
  } catch {
    return false
  }
}

export function ensureKaosStorageMigrated(): void {
  if (!isLocalStorageAvailable()) return
  try {
    const curVer = window.localStorage.getItem(KAOS_STORAGE_KEYS.version)
    // Non-destructive one-way mirror from legacy keys into canonical KAOS-STD-001 keys
    const pairs: Array<[string, string]> = [
      [LEGACY_STORAGE_KEYS.language, KAOS_STORAGE_KEYS.language],
      [LEGACY_STORAGE_KEYS.theme, KAOS_STORAGE_KEYS.theme],
      [LEGACY_STORAGE_KEYS.recipes, KAOS_STORAGE_KEYS.recipes],
      [LEGACY_STORAGE_KEYS.quests, KAOS_STORAGE_KEYS.quests],
    ]
    for (const [legacyKey, canonicalKey] of pairs) {
      const hasCanonical = window.localStorage.getItem(canonicalKey) !== null
      const legacyVal = window.localStorage.getItem(legacyKey)
      if (!hasCanonical && legacyVal !== null) {
        window.localStorage.setItem(canonicalKey, legacyVal)
      }
    }
    if (curVer !== KAOS_STORAGE_VERSION) {
      window.localStorage.setItem(KAOS_STORAGE_KEYS.version, KAOS_STORAGE_VERSION)
    }
  } catch {
    // Graceful degradation when quota exceeded or blocked
  }
}

export function readKaosString(canonicalKey: string, legacyKey?: string, fallback = ''): string {
  if (!isLocalStorageAvailable()) return fallback
  ensureKaosStorageMigrated()
  try {
    const val = window.localStorage.getItem(canonicalKey) ?? (legacyKey ? window.localStorage.getItem(legacyKey) : null)
    return val ?? fallback
  } catch {
    return fallback
  }
}

export function writeKaosString(canonicalKey: string, value: string, legacyKey?: string): boolean {
  if (!isLocalStorageAvailable()) return false
  // Security by Design: refuse storing OAuth tokens/secrets in LocalStorage
  if (FORBIDDEN_TOKEN_PATTERNS.some((re) => re.test(value))) {
    return false
  }
  try {
    window.localStorage.setItem(KAOS_STORAGE_KEYS.version, KAOS_STORAGE_VERSION)
    window.localStorage.setItem(canonicalKey, value)
    if (legacyKey) window.localStorage.setItem(legacyKey, value)
    return true
  } catch {
    return false
  }
}

export function readKaosJson<T>(canonicalKey: string, fallback: T, legacyKey?: string): T {
  const raw = readKaosString(canonicalKey, legacyKey, '')
  if (!raw) return fallback
  try {
    const parsed = JSON.parse(raw)
    return parsed !== null && typeof parsed === 'object' ? (parsed as T) : fallback
  } catch {
    // Corrupt JSON recovered cleanly to fallback
    return fallback
  }
}

export function writeKaosJson(canonicalKey: string, data: unknown, legacyKey?: string): boolean {
  try {
    const serialized = JSON.stringify(data)
    return writeKaosString(canonicalKey, serialized, legacyKey)
  } catch {
    return false
  }
}

export function inspectKaosLocalStorage(): LocalStorageAuditReport {
  if (!isLocalStorageAvailable()) {
    return { available: false, version: KAOS_STORAGE_VERSION, entries: [], totalBytes: 0, containsSensitiveTokens: false }
  }
  ensureKaosStorageMigrated()
  const specs: Array<{ key: string; category: LocalStorageAuditEntry['category'] }> = [
    { key: KAOS_STORAGE_KEYS.version, category: 'meta' },
    { key: KAOS_STORAGE_KEYS.language, category: 'preference' },
    { key: KAOS_STORAGE_KEYS.theme, category: 'preference' },
    { key: KAOS_STORAGE_KEYS.recipes, category: 'progress' },
    { key: KAOS_STORAGE_KEYS.quests, category: 'progress' },
    { key: KAOS_STORAGE_KEYS.tools, category: 'preference' },
  ]
  let totalBytes = 0
  let containsSensitiveTokens = false
  const entries: LocalStorageAuditEntry[] = specs.map((s) => {
    const val = window.localStorage.getItem(s.key)
    const bytes = val ? new Blob([val]).size : 0
    totalBytes += bytes
    if (val && FORBIDDEN_TOKEN_PATTERNS.some((re) => re.test(val))) {
      containsSensitiveTokens = true
    }
    return { key: s.key, category: s.category, present: val !== null, bytes }
  })

  // Also scan all keys in localStorage for forbidden OAuth tokens (KA-20)
  for (let i = 0; i < window.localStorage.length; i++) {
    const k = window.localStorage.key(i)
    if (!k) continue
    const v = window.localStorage.getItem(k) || ''
    if (/oauth|access_token|refresh_token|id_token/i.test(k) || FORBIDDEN_TOKEN_PATTERNS.some((re) => re.test(v))) {
      containsSensitiveTokens = true
    }
  }

  return {
    available: true,
    version: window.localStorage.getItem(KAOS_STORAGE_KEYS.version) ?? KAOS_STORAGE_VERSION,
    entries,
    totalBytes,
    containsSensitiveTokens,
  }
}

export function exportKaosLocalDataSnapshot(): string {
  ensureKaosStorageMigrated()
  const snapshot = {
    standard: 'KAOS-STD-001',
    version: KAOS_STORAGE_VERSION,
    exportedAtIso: new Date().toISOString(),
    scope: 'browser-local-only',
    preferences: {
      language: readKaosString(KAOS_STORAGE_KEYS.language, LEGACY_STORAGE_KEYS.language, 'pt-BR'),
      theme: readKaosString(KAOS_STORAGE_KEYS.theme, LEGACY_STORAGE_KEYS.theme, 'dark'),
      tools: readKaosJson<Record<string, unknown>>(KAOS_STORAGE_KEYS.tools, {}),
    },
    progress: {
      recipes: readKaosJson<Record<string, unknown>>(KAOS_STORAGE_KEYS.recipes, {}, LEGACY_STORAGE_KEYS.recipes),
      quests: readKaosJson<Record<string, unknown>>(KAOS_STORAGE_KEYS.quests, {}, LEGACY_STORAGE_KEYS.quests),
    },
  }
  return JSON.stringify(snapshot, null, 2)
}

export function resetKaosLocalPreferences(): void {
  if (!isLocalStorageAvailable()) return
  try {
    for (const k of [
      KAOS_STORAGE_KEYS.language,
      LEGACY_STORAGE_KEYS.language,
      KAOS_STORAGE_KEYS.theme,
      LEGACY_STORAGE_KEYS.theme,
      KAOS_STORAGE_KEYS.tools,
    ]) {
      window.localStorage.removeItem(k)
    }
  } catch {
    // ignore
  }
}

export function clearKaosLocalProgress(confirmed: boolean): boolean {
  if (!confirmed || !isLocalStorageAvailable()) return false
  try {
    for (const k of [
      KAOS_STORAGE_KEYS.recipes,
      LEGACY_STORAGE_KEYS.recipes,
      KAOS_STORAGE_KEYS.quests,
      LEGACY_STORAGE_KEYS.quests,
    ]) {
      window.localStorage.removeItem(k)
    }
    return true
  } catch {
    return false
  }
}
