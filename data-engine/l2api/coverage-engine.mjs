/**
 * KAOS Data Coverage Engine — Compara cobertura antes vs depois da integração L2API
 * e confronta números divulgados pela fonte com números reais verificados nos arquivos importados.
 */

export function buildCoverageReport(norm, validation, conflictsReport, assetReport) {
  const dropCount = norm.dropsFlat.filter((d) => d.kind === 'Drop').length
  const spoilCount = norm.dropsFlat.filter((d) => d.kind === 'Spoil').length
  const armorSetsWithPDef = norm.armorSets.filter((s) => typeof s.totalArmorPDef === 'number' && s.totalArmorPDef > 0).length

  return {
    generatedAt: new Date().toISOString(),
    chronicle: 'Interlude C6',
    source: 'cuteshaun/lineage2-api (aCis + .dat Interlude)',
    note: 'Os números divulgados pela L2API não representam limite máximo nem prova automática de equivalência 100% PTS.',
    advertisedVsVerified: {
      items: { advertised: 9206, verifiedImported: norm.items.length, delta: norm.items.length - 9206 },
      npcs: { advertised: 6472, verifiedImported: norm.npcs.length, delta: norm.npcs.length - 6472 },
      monsters: { advertised: 3150, verifiedImported: norm.monsters.length, delta: norm.monsters.length - 3150 },
      dropsAndSpoils: {
        advertised: 40878,
        verifiedImported: norm.dropsFlat.length,
        dropsOnly: dropCount,
        spoilsOnly: spoilCount,
        spawnsVerifiedImported: norm.spawns.length,
        auditFinding:
          'Divergência documental detectada: 40.878 corresponde exatamente aos registros de spawns (spawns.json); os registros reais de Drop+Spoil somam 29.531 (24.918 drops + 4.613 spoils em 2.376 tabelas).',
      },
      quests: { advertised: 329, verifiedImported: norm.quests.length, delta: norm.quests.length - 329 },
      classes: { advertised: 89, verifiedImported: norm.classes.length, delta: norm.classes.length - 89 },
      armorSets: { advertised: 51, verifiedImported: norm.armorSets.length, withNumericPDef: armorSetsWithPDef, delta: norm.armorSets.length - 51 },
      hennas: { advertised: 180, verifiedImported: norm.hennas.length, delta: norm.hennas.length - 180 },
      locations: { advertised: 209, verifiedImported: norm.locations.length, delta: norm.locations.length - 209 },
      regions: { advertised: 19, verifiedImported: norm.regions.length, delta: norm.regions.length - 19 },
    },
    extraDatasetsImported: {
      skillsLevelRows: norm.skillLevels.length,
      uniqueSkills: norm.uniqueSkills.length,
      recipes: norm.recipes.length,
      raidBosses: norm.raidBosses.length,
      buylists: norm.buylists.length,
      multisells: norm.multisells.length,
      spellbooks: norm.spellbooks.length,
    },
    beforeVsAfter: {
      items: { before: 1259, after: norm.items.length },
      npcs: { before: 476, after: norm.npcs.length },
      monsters: { before: 38, after: norm.monsters.length },
      dropSpoilEntries: { before: 643, after: norm.dropsFlat.length },
      spawnPoints: { before: 38, after: norm.spawns.length },
      quests: { before: 265, after: norm.quests.length },
      skillsUnique: { before: 621, after: norm.uniqueSkills.length },
      recipes: { before: 43, after: norm.recipes.length },
      armorSets: { before: 46, after: norm.armorSets.length },
      armorSetsNumericPDef: { before: 4, after: armorSetsWithPDef },
      hennas: { before: 0, after: norm.hennas.length },
      locationsWithXYZ: { before: 0, after: norm.locations.length },
      regions: { before: 0, after: norm.regions.length },
    },
    validationOk: validation.ok,
    conflictsLogged: conflictsReport.summary.totalConflictsLogged,
    assetStats: assetReport.stats,
  }
}
