import fs from 'node:fs'
import path from 'node:path'

/**
 * KAOS Asset Resolver — Usa os IDs e referências de ícones da L2API para associar entidades
 * mantendo Vindication como prioridade #1 de pesquisa visual e sem republicar ícones NCSoft
 * sem autorização comercial explícita.
 */

export function buildAssetResolutionReport(norm) {
  const localIconsDir = path.resolve('public', 'assets', 'icons')
  const localMonstersDir = path.resolve('public', 'assets', 'monsters')

  const localIconFiles = new Set(
    fs.existsSync(localIconsDir)
      ? fs.readdirSync(localIconsDir).map((f) => f.replace(/\.[^.]+$/, '').toLowerCase())
      : [],
  )
  const localMonsterIds = new Set(
    fs.existsSync(localMonstersDir)
      ? fs.readdirSync(localMonstersDir).map((f) => Number(f.replace(/\.[^.]+$/, '')))
      : [],
  )

  let itemsWithIconRef = 0
  let itemsMatchedLocalAsset = 0
  let itemsPendingCommercialIcon = 0

  for (const item of norm.items) {
    if (item.iconName || item.iconFile) {
      itemsWithIconRef += 1
      const base = String(item.iconName || item.iconFile).replace(/\.[^.]+$/, '').toLowerCase()
      if (localIconFiles.has(base)) itemsMatchedLocalAsset += 1
      else itemsPendingCommercialIcon += 1
    }
  }

  let skillsWithIconRef = 0
  for (const sk of norm.uniqueSkills) {
    if (sk.iconFile) skillsWithIconRef += 1
  }

  let hennasWithIconRef = 0
  for (const h of norm.hennas) {
    if (h.iconFile || h.iconName) hennasWithIconRef += 1
  }

  let monstersMatchedLocalPortrait = 0
  for (const m of norm.monsters) {
    if (localMonsterIds.has(m.id)) monstersMatchedLocalPortrait += 1
  }

  return {
    generatedAt: new Date().toISOString(),
    priorityResearchSource: 'https://db.vindication.gr/pt/vindicationx4/',
    iconMappingReferenceSource: 'cuteshaun/lineage2-api (iconName / iconFile metadata only — zero NCSoft PNGs republished)',
    commercialRightsPolicy:
      'Ícones originais do cliente Lineage II requerem revisão de direitos comerciais antes de publicação externa; nunca substituídos por ícones genéricos inventados por IA.',
    stats: {
      totalItems: norm.items.length,
      itemsWithIconRef,
      itemsMissingIconRef: norm.items.length - itemsWithIconRef,
      itemsMatchedLocalAsset,
      itemsPendingCommercialIcon,
      totalUniqueSkills: norm.uniqueSkills.length,
      skillsWithIconRef,
      totalHennas: norm.hennas.length,
      hennasWithIconRef,
      totalMonsters: norm.monsters.length,
      monstersMatchedLocalPortrait,
      monstersPendingPortrait: norm.monsters.length - monstersMatchedLocalPortrait,
    },
  }
}
