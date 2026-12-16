import { KAOS_STORAGE_KEYS, LEGACY_STORAGE_KEYS, readKaosJson, writeKaosJson } from './kaosLocalStorage'

export type QuestProgressMap = Record<string, Record<number, boolean>>

export function loadQuestProgress(): QuestProgressMap {
  return readKaosJson<QuestProgressMap>(KAOS_STORAGE_KEYS.quests, {}, LEGACY_STORAGE_KEYS.quests)
}

export function saveQuestProgress(progress: QuestProgressMap) {
  writeKaosJson(KAOS_STORAGE_KEYS.quests, progress, LEGACY_STORAGE_KEYS.quests)
}
