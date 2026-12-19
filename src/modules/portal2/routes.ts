import type { EncyclopediaTabId } from '../encyclopedia/encyclopediaTypes'

const tabs: EncyclopediaTabId[] = [
  'weapons', 'armors', 'jewels', 'materials', 'recipes', 'others', 'trades',
  'raid-bosses', 'grand-bosses', 'npcs-service', 'npcs-trade',
]

export const encyclopediaTab = (slug?: string) => tabs.find(id => id === slug) ?? 'weapons'

