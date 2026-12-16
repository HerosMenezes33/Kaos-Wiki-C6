import { KAOS_STORAGE_KEYS, LEGACY_STORAGE_KEYS, readKaosJson, writeKaosJson } from './kaosLocalStorage'

export function loadCollected(): Record<string, boolean> {
  const parsed = readKaosJson<Record<string, unknown>>(KAOS_STORAGE_KEYS.recipes, {}, LEGACY_STORAGE_KEYS.recipes)
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
  return Object.fromEntries(Object.entries(parsed).filter(([key, value]) => key.length <= 100 && typeof value === 'boolean')) as Record<string, boolean>
}

export function saveCollected(value: Record<string, boolean>) {
  writeKaosJson(KAOS_STORAGE_KEYS.recipes, value, LEGACY_STORAGE_KEYS.recipes)
}

export function exportCollected(value: Record<string, boolean>) {
  const blob = new Blob([JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), collected: value }, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `kaos-atlas-checklist-${new Date().toISOString().slice(0, 10)}.json`
  anchor.click()
  URL.revokeObjectURL(url)
}

export async function importCollected(file: File, allowedKeys: Set<string>) {
  const parsed: unknown = JSON.parse(await file.text())
  if (!parsed || typeof parsed !== 'object' || !('version' in parsed) || !('collected' in parsed)) throw new Error('Formato de backup inválido')
  const backup = parsed as { version: unknown; collected: unknown }
  if (backup.version !== 1 || !backup.collected || typeof backup.collected !== 'object' || Array.isArray(backup.collected)) throw new Error('Versão de backup incompatível')
  return Object.fromEntries(Object.entries(backup.collected).filter(([key, value]) => allowedKeys.has(key) && typeof value === 'boolean'))
}
