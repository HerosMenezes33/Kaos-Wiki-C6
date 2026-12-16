import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import { formatTargetPt } from './kaosApiClient'
// @ts-expect-error ESM script exported helpers tested directly
import { buildStructuredSkillSummaryPt, inspectPngBuffer, parseInterludeSkillGrpTsv, runSkillAssetPipeline } from '../../scripts/skill-asset-pipeline.mjs'

const VALID_1X1_PNG = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex',
)

describe('KAOS Skill Asset & Data Quality Pipeline — 7 Universos, skillgrp, Zero "none" e Zero Leaks', () => {
  it('valida PNG real (magic bytes + dimensões) e traduz todos os alvos TARGET_* para português limpo', () => {
    expect(inspectPngBuffer(VALID_1X1_PNG).ok).toBe(true)
    expect(inspectPngBuffer(Buffer.from('broken-png-header-data-0000')).ok).toBe(false)

    for (const raw of ['TARGET_ONE', 'TARGET_SELF', 'TARGET_PARTY', 'TARGET_AURA', 'TARGET_CORPSE_MOB', 'TARGET_UNDEAD']) {
      const pt = formatTargetPt(raw)
      expect(pt).not.toContain('TARGET_')
      expect(pt.length).toBeGreaterThan(3)
    }
  })

  it('interpreta skillgrp.txt diferenciando ícone direto de ícone legitimamente compartilhado', () => {
    const tsv = [
      'skill_id\tskill_level\ticon_name',
      '172\t1\ticon.skill0172',
      '1320\t1\ticon.skill0172',
      '2001\t1\ticon.etc_lesser_potion_red_i00',
      '9999\t1\tnone',
    ].join('\n')
    const parsed = parseInterludeSkillGrpTsv(tsv)
    expect(parsed.size).toBe(3)
    expect(parsed.get(172)).toEqual({ skillId: 172, iconFile: 'skill0172.png', sharedProof: 'exact_skill_id' })
    expect(parsed.get(1320)).toEqual({ skillId: 1320, iconFile: 'skill0172.png', sharedProof: 'canonical_skillgrp_shared' })
    expect(parsed.get(2001)).toEqual({ skillId: 2001, iconFile: 'etc_lesser_potion_red_i00.png', sharedProof: 'canonical_skillgrp_shared' })
  })

  it('reverte ícones sem skillgrp, limpa "none" literal, classifica Raid/Augment e ingere skillgrp + PNGs isoladamente', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kaos-skill-pipe-'))
    try {
      const dbPath = path.join(tmpDir, 'test.sqlite')
      const skillsCachePath = path.join(tmpDir, 'skills.json')
      const npcsCachePath = path.join(tmpDir, 'npcs.json')
      const localIconsDir = path.join(tmpDir, 'local-icons')
      const cacheIconsDir = path.join(tmpDir, 'cache-icons')
      const ingestIconsDir = path.join(tmpDir, 'ingest-icons')
      const reportsDir = path.join(tmpDir, 'reports')
      const skillgrpPath = path.join(tmpDir, 'skillgrp.txt')
      fs.mkdirSync(localIconsDir, { recursive: true })
      fs.mkdirSync(cacheIconsDir, { recursive: true })
      fs.mkdirSync(ingestIconsDir, { recursive: true })

      const db = new DatabaseSync(dbPath)
      db.exec(`
        CREATE TABLE l2_skills (
          skill_id INTEGER, level INTEGER, name TEXT, operate_type TEXT, skill_type TEXT,
          magic_level INTEGER, mp_consume INTEGER, cast_range INTEGER, hit_time INTEGER,
          reuse_delay INTEGER, power REAL, is_magic INTEGER, target TEXT, icon_file TEXT, description TEXT
        );
        CREATE TABLE l2_skill_metadata (
          skill_id INTEGER PRIMARY KEY, name TEXT, category TEXT, sub_category TEXT, is_playable INTEGER,
          max_level INTEGER, min_player_level INTEGER, operate_type TEXT, skill_type TEXT,
          icon_file TEXT, classes_json TEXT, chronicle TEXT
        );
        INSERT INTO l2_skills VALUES (1320, 1, 'Create Common Item', 'OP_PASSIVE', 'COREDONE', 1, 0, -1, 0, 0, NULL, 0, 'TARGET_SELF', 'skill0172.png', 'Allows crafting common items.');
        INSERT INTO l2_skills VALUES (3081, 1, 'Item Skill: Charm', 'OP_PASSIVE', 'BUFF', 46, 0, -1, 0, 0, NULL, 0, 'TARGET_SELF', NULL, 'none');
        INSERT INTO l2_skills VALUES (4100, 1, 'Raid Boss Strike', 'OP_ACTIVE', 'PDAM', 70, 50, 40, 1500, 6000, 900, 0, 'TARGET_ONE', NULL, 'none');
        INSERT INTO l2_skills VALUES (2099, 1, 'Mystery Item', 'OP_ACTIVE', 'DUMMY', 1, 0, -1, 0, 0, NULL, 0, 'TARGET_NONE', NULL, 'none');

        INSERT INTO l2_skill_metadata VALUES (1320, 'Create Common Item', 'player', 'passive', 1, 1, 5, 'OP_PASSIVE', 'COREDONE', 'skill0172.png', '[{"classId":0}]', 'interlude-c6');
        INSERT INTO l2_skill_metadata VALUES (3081, 'Item Skill: Charm', 'equipment', 'set-or-sa', 0, 1, NULL, 'OP_PASSIVE', 'BUFF', NULL, '[]', 'interlude-c6');
        INSERT INTO l2_skill_metadata VALUES (4100, 'Raid Boss Strike', 'monster', 'monster-active', 0, 1, NULL, 'OP_ACTIVE', 'PDAM', NULL, '[]', 'interlude-c6');
        INSERT INTO l2_skill_metadata VALUES (2099, 'Mystery Item', 'item', 'consumable-item', 0, 1, NULL, 'OP_ACTIVE', 'DUMMY', NULL, '[]', 'interlude-c6');
      `)
      db.close()

      fs.writeFileSync(skillsCachePath, JSON.stringify([{ id: 1320, iconFile: null }]))
      fs.writeFileSync(npcsCachePath, JSON.stringify([{ id: 29022, npcType: 'RaidBoss', skills: [{ id: 4100, level: 1 }] }]))

      // Rodada 1 (--audit sem skillgrp): deve reverter o ícone hardcoded sem prova em #1320, limpar 'none' e classificar Raid Boss & Augment!
      const audit1 = runSkillAssetPipeline({
        rootDir: tmpDir,
        dbPath,
        skillsCachePath,
        npcsCachePath,
        localIconsDir,
        cacheIconsDir,
        reportsDir,
      }).report

      expect(audit1.classificationAudit.unprovenSharedIconsReverted).toBe(1)
      expect(audit1.classificationAudit.literalNoneDescriptionRowsCleaned).toBe(3)
      expect(audit1.universes.player.iconRefIdentified).toBe(0)
      expect(audit1.universes.raid_boss.skillIdIdentified).toBe(1)
      expect(audit1.universes.catalog_all.descriptions.officialVerified).toBe(1)
      expect(audit1.universes.catalog_all.descriptions.structuredDerived).toBe(2) // 3081 (target self) + 4100 (mp/power/range)
      expect(audit1.universes.catalog_all.descriptions.missing).toBe(1) // 2099 (TARGET_NONE sem atributos)

      // Rodada 2 (--ingest-skillgrp + --ingest-icons com 1 PNG válido e 1 corrompido)
      fs.writeFileSync(skillgrpPath, 'skill_id\tskill_level\ticon_name\n1320\t1\ticon.skill0172\n')
      fs.writeFileSync(path.join(ingestIconsDir, 'skill0172.png'), VALID_1X1_PNG)
      fs.writeFileSync(path.join(ingestIconsDir, 'broken.png'), Buffer.from('corrupted-not-a-png-file'))

      const audit2 = runSkillAssetPipeline({
        rootDir: tmpDir,
        dbPath,
        skillsCachePath,
        npcsCachePath,
        localIconsDir,
        cacheIconsDir,
        reportsDir,
        ingestSkillgrp: skillgrpPath,
        ingestIcons: ingestIconsDir,
        license: 'commercially_approved',
      }).report

      expect(audit2.universes.player.iconRefIdentified).toBe(1)
      expect(audit2.universes.player.iconSharedFromSkillgrp).toBe(1)
      expect(audit2.universes.player.canonicalCorrespondenceVerified).toBe(1)
      expect(audit2.universes.player.commerciallyApprovedLicensed).toBe(1)
      expect(audit2.physicalIntegrity.rejectedIngestIcons.length).toBe(1)

      const verifyDb = new DatabaseSync(dbPath, { readOnly: true })
      const eqRow = verifyDb.prepare('SELECT sub_category FROM l2_skill_metadata WHERE skill_id = 3081').get() as { sub_category: string }
      expect(eqRow.sub_category).toBe('augment')
      verifyDb.close()
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true })
    }
  })

  it('gera resumo estruturado estritamente factual e retorna null quando não há atributos', () => {
    const derived = buildStructuredSkillSummaryPt({
      operate_type: 'OP_ACTIVE',
      target: 'TARGET_ONE',
      mp_consume: 15,
      power: 45,
      cast_range: 600,
    })
    expect(derived).toContain('Habilidade ativa')
    expect(derived).toContain('alvo único')
    expect(derived).toContain('15 MP')
    expect(buildStructuredSkillSummaryPt({ operate_type: 'OP_ACTIVE', target: 'TARGET_NONE' })).toBeNull()
  })
})
