import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import { getAssetCoverageReport } from './assetEngine'
// @ts-expect-error ESM script exported helpers tested directly
import { inspectImageBuffer, parseInterludeNpcGrpTsv, runCreatureAssetPipeline } from '../../scripts/creature-asset-pipeline.mjs'

// Minimal valid 1x1 PNG binary (67 bytes) for isolated pipeline ingestion testing
const VALID_1X1_PNG = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex',
)

describe('KAOS Original Creature Asset Pipeline — Integridade, Modelos C6 e Honestidade de Métricas', () => {
  it('valida magic bytes e dimensões reais de WebP/PNG e rejeita arquivos corrompidos', () => {
    const sampleWebp = fs.readFileSync(path.resolve('public/assets/monsters/20035.webp'))
    const webpInfo = inspectImageBuffer(sampleWebp, '.webp')
    expect(webpInfo.ok).toBe(true)
    expect(webpInfo.format).toBe('webp')
    expect(webpInfo.width).toBe(600)
    expect(webpInfo.height).toBe(750)

    const pngInfo = inspectImageBuffer(VALID_1X1_PNG, '.png')
    expect(pngInfo.ok).toBe(true)
    expect(pngInfo.width).toBe(1)
    expect(pngInfo.height).toBe(1)

    const bad = inspectImageBuffer(Buffer.from('not-an-image-file-at-all'), '.webp')
    expect(bad.ok).toBe(false)
  })

  it('separa corretamente Keltirs/Foxes por mesh+textures+scale no parser de npcgrp.txt sem agrupar por nome', () => {
    const sampleTsv = [
      'tag\tclass\tmesh\ttex1\ttex2\tscale',
      '20530\tLineageMonster.young_red_keltir\tLineageMonsters.keltir_m00\tLineageMonstersTex.keltir_red_t00\t0\t0.85',
      '20531\tLineageMonster.young_prairie_keltir\tLineageMonsters.keltir_m00\tLineageMonstersTex.keltir_prairie_t00\t0\t0.85',
      '20534\tLineageMonster.red_keltir\tLineageMonsters.keltir_m00\tLineageMonstersTex.keltir_red_t00\t0\t1.0',
      '20599\tLineageMonster.red_keltir_clone\tLineageMonsters.keltir_m00\tLineageMonstersTex.keltir_red_t00\t0\t1.0',
    ].join('\n')

    const map = parseInterludeNpcGrpTsv(sampleTsv)
    expect(map.size).toBe(4)

    const youngRed = map.get(20530)!
    const youngPrairie = map.get(20531)!
    const adultRed = map.get(20534)!
    const adultRedClone = map.get(20599)!

    // Texturas diferentes -> modelId diferente
    expect(youngRed.modelId).not.toBe(youngPrairie.modelId)
    // Escala diferente (Young vs Adult) -> modelId diferente
    expect(youngRed.modelId).not.toBe(adultRed.modelId)
    // Mesh + textura + escala idênticos -> mesmo modelId comprovado!
    expect(adultRed.modelId).toBe(adultRedClone.modelId)
  })

  it('executa ingestão reproduzível (--ingest-npcgrp + --ingest-renders) isolada sem chutes por nome', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kaos-creature-pipe-'))
    try {
      const dbPath = path.join(tmpDir, 'test.sqlite')
      const monstersDir = path.join(tmpDir, 'monsters')
      const rendersDir = path.join(tmpDir, 'renders')
      const reportsDir = path.join(tmpDir, 'reports')
      const npcgrpPath = path.join(tmpDir, 'npcgrp.txt')
      const npcsCachePath = path.join(tmpDir, 'npcs.json')
      fs.mkdirSync(rendersDir, { recursive: true })

      const db = new DatabaseSync(dbPath)
      db.exec(`
        CREATE TABLE l2_npcs (id INTEGER PRIMARY KEY, name TEXT, level INTEGER, npc_type TEXT, is_monster INTEGER, is_raid_boss INTEGER);
        CREATE TABLE l2_npc_enriched (npc_id INTEGER PRIMARY KEY, portrait_file TEXT, portrait_shared_from INTEGER);
        INSERT INTO l2_npcs VALUES (20530, 'Young Red Keltir', 1, 'Monster', 1, 0);
        INSERT INTO l2_npcs VALUES (20531, 'Young Prairie Keltir', 1, 'Monster', 1, 0);
        INSERT INTO l2_npcs VALUES (20534, 'Red Keltir', 2, 'Monster', 1, 0);
        INSERT INTO l2_npcs VALUES (20599, 'Red Keltir', 2, 'Monster', 1, 0);
        INSERT INTO l2_npcs VALUES (20600, 'Red Keltir', 5, 'Monster', 1, 0);
        INSERT INTO l2_npc_enriched VALUES (20530, NULL, NULL), (20531, NULL, NULL), (20534, NULL, NULL), (20599, NULL, NULL), (20600, NULL, NULL);
      `)
      db.close()

      fs.writeFileSync(
        npcsCachePath,
        JSON.stringify([
          { id: 20530, radius: 9.5, height: 10, rHand: 0, lHand: 0 },
          { id: 20531, radius: 9.5, height: 10, rHand: 0, lHand: 0 },
          { id: 20534, radius: 9.5, height: 10, rHand: 0, lHand: 0 },
          { id: 20599, radius: 9.5, height: 10, rHand: 0, lHand: 0 },
          { id: 20600, radius: 9.5, height: 10, rHand: 0, lHand: 0 },
        ]),
      )

      // 20534 e 20599 têm mesh+tex+scale idênticos; 20600 tem MESMO NOME mas NÃO está no npcgrp -> NÃO pode receber retrato por chute de nome!
      fs.writeFileSync(
        npcgrpPath,
        [
          'tag\tclass\tmesh\ttex1\tscale',
          '20530\tKeltir\tLineageMonsters.keltir_m00\tLineageMonstersTex.keltir_red_t00\t0.85',
          '20531\tKeltir\tLineageMonsters.keltir_m00\tLineageMonstersTex.keltir_prairie_t00\t0.85',
          '20534\tKeltir\tLineageMonsters.keltir_m00\tLineageMonstersTex.keltir_red_t00\t1.0',
          '20599\tKeltir\tLineageMonsters.keltir_m00\tLineageMonstersTex.keltir_red_t00\t1.0',
        ].join('\n'),
      )

      // Fornece render comercialmente aprovado apenas para 20534 + arquivo corrompido para 20531 (deve ser rejeitado)
      fs.writeFileSync(path.join(rendersDir, '20534.png'), VALID_1X1_PNG)
      fs.writeFileSync(path.join(rendersDir, '20531.webp'), Buffer.from('corrupted-bytes-xxxx'))

      const { coverageReport } = runCreatureAssetPipeline({
        rootDir: tmpDir,
        dbPath,
        npcsCachePath,
        monstersAssetDir: monstersDir,
        manifestPath: path.join(tmpDir, 'no-manifest.json'),
        reportsDir,
        ingestNpcgrp: npcgrpPath,
        ingestRenders: rendersDir,
        license: 'commercially_approved',
        source: 'test-c6-client',
      })

      expect(coverageReport.entities.total).toBe(5)
      expect(coverageReport.models.modelsIdentifiedFromClientNpcgrp).toBe(4)
      expect(coverageReport.models.uniqueModelsIdentifiedFromClientNpcgrp).toBe(3)
      expect(coverageReport.pipelineStages.physicalFilesRecoveredOnDisk).toBe(1)
      expect(coverageReport.pipelineStages.entitiesMappedByExactFile).toBe(1)
      expect(coverageReport.pipelineStages.entitiesMappedByProvenModelShare).toBe(1) // 20599 comprovado por mesh+tex+scale!
      expect(coverageReport.pipelineStages.entitiesMappedToPhysicalPortrait).toBe(2)
      expect(coverageReport.pipelineStages.commerciallyApprovedLicensed).toBe(2)
      expect(coverageReport.pipelineStages.entitiesStillWithoutImages).toBe(3) // 20530, 20531 e 20600 (sem chute por nome!)
      expect(coverageReport.rejectedIngestFiles.length).toBe(1)

      const verifyDb = new DatabaseSync(dbPath, { readOnly: true })
      const row20599 = verifyDb.prepare('SELECT portrait_file, sharing_proof FROM l2_creature_models WHERE npc_id = 20599').get() as { portrait_file: string; sharing_proof: string }
      const row20600 = verifyDb.prepare('SELECT portrait_file, sharing_proof FROM l2_creature_models WHERE npc_id = 20600').get() as { portrait_file: string | null; sharing_proof: string }
      expect(row20599.portrait_file).toBe('/assets/monsters/20534.png')
      expect(row20599.sharing_proof).toBe('identical_mesh_texture_scale')
      expect(row20600.portrait_file).toBeNull()
      expect(row20600.sharing_proof).toBe('none')
      verifyDb.close()
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true })
    }
  })

  it('expõe o universo real de 6.472 criaturas no relatório de cobertura do Asset Engine sem inflar', () => {
    const report = getAssetCoverageReport()
    const mobCat = report.categories.find((c) => c.entityKind === 'monster')
    expect(mobCat).toBeDefined()
    expect(mobCat!.universeAudited).toBe(6472)
    expect(mobCat!.authorizedLocal).toBe(38)
    expect(mobCat!.commercialReviewPending).toBe(6434)
  })
})
