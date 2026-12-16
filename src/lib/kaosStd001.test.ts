import { beforeEach, describe, expect, it } from 'vitest'
import {
  clearKaosLocalProgress,
  ensureKaosStorageMigrated,
  exportKaosLocalDataSnapshot,
  inspectKaosLocalStorage,
  KAOS_STORAGE_KEYS,
  KAOS_STORAGE_VERSION,
  LEGACY_STORAGE_KEYS,
  readKaosJson,
  resetKaosLocalPreferences,
  writeKaosJson,
  writeKaosString,
} from './kaosLocalStorage'

describe('KAOS-STD-001 — Centralized Local Storage & Privacy Controls', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('migrates legacy keys non-destructively into canonical KAOS-STD-001 namespaces', () => {
    window.localStorage.setItem(LEGACY_STORAGE_KEYS.language, 'en-US')
    window.localStorage.setItem(LEGACY_STORAGE_KEYS.theme, 'light')
    window.localStorage.setItem(LEGACY_STORAGE_KEYS.recipes, JSON.stringify({ 'recipe-1': true }))
    window.localStorage.setItem(LEGACY_STORAGE_KEYS.quests, JSON.stringify({ '241': { 1: true } }))

    ensureKaosStorageMigrated()

    expect(window.localStorage.getItem(KAOS_STORAGE_KEYS.version)).toBe(KAOS_STORAGE_VERSION)
    expect(window.localStorage.getItem(KAOS_STORAGE_KEYS.language)).toBe('en-US')
    expect(window.localStorage.getItem(KAOS_STORAGE_KEYS.theme)).toBe('light')
    expect(readKaosJson(KAOS_STORAGE_KEYS.recipes, {})).toEqual({ 'recipe-1': true })
    expect(readKaosJson(KAOS_STORAGE_KEYS.quests, {})).toEqual({ '241': { 1: true } })
  })

  it('recovers cleanly from corrupted JSON without throwing', () => {
    window.localStorage.setItem(KAOS_STORAGE_KEYS.recipes, '{corrupted_json')
    expect(readKaosJson(KAOS_STORAGE_KEYS.recipes, { fallback: true })).toEqual({ fallback: true })
  })

  it('refuses storing OAuth tokens or secrets in LocalStorage (KA-20)', () => {
    expect(writeKaosString(KAOS_STORAGE_KEYS.tools, 'access_token=secret123')).toBe(false)
    expect(writeKaosString(KAOS_STORAGE_KEYS.tools, 'Bearer eyJhbGciOiJSUzI1NiJ9')).toBe(false)
    expect(inspectKaosLocalStorage().containsSensitiveTokens).toBe(false)
  })

  it('exports local backup, resets preferences, and requires explicit confirmation to clear progress', () => {
    writeKaosString(KAOS_STORAGE_KEYS.language, 'ru-RU', LEGACY_STORAGE_KEYS.language)
    writeKaosJson(KAOS_STORAGE_KEYS.recipes, { 'ss-d': true }, LEGACY_STORAGE_KEYS.recipes)

    const snap = JSON.parse(exportKaosLocalDataSnapshot())
    expect(snap.standard).toBe('KAOS-STD-001')
    expect(snap.preferences.language).toBe('ru-RU')
    expect(snap.progress.recipes).toEqual({ 'ss-d': true })

    resetKaosLocalPreferences()
    expect(window.localStorage.getItem(KAOS_STORAGE_KEYS.language)).toBeNull()
    expect(readKaosJson(KAOS_STORAGE_KEYS.recipes, {})).toEqual({ 'ss-d': true })

    // Unconfirmed clear must NOT wipe progress
    expect(clearKaosLocalProgress(false)).toBe(false)
    expect(readKaosJson(KAOS_STORAGE_KEYS.recipes, {})).toEqual({ 'ss-d': true })

    // Confirmed clear wipes progress
    expect(clearKaosLocalProgress(true)).toBe(true)
    expect(readKaosJson(KAOS_STORAGE_KEYS.recipes, {})).toEqual({})
  })
})
