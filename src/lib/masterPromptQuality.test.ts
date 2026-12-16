import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
// @ts-expect-error ESM script without .d.ts
import { KELTIR_AND_FOX_IDS } from '../../scripts/creature-asset-pipeline.mjs'

const ROOT = path.resolve(__dirname, '../..')

describe('Master Prompt Quality Recovery — SSOT & Integrity', () => {
  it('mantém 14 entidades Keltir e Fox auditadas explicitamente (incluindo Longtail, Prairie e Elder Brown Fox)', () => {
    expect(KELTIR_AND_FOX_IDS).toHaveLength(14)
    expect(KELTIR_AND_FOX_IDS).toContain(20337) // Longtail Fox
    expect(KELTIR_AND_FOX_IDS).toContain(20465) // Prairie Fox
    expect(KELTIR_AND_FOX_IDS).toContain(20440) // Elder Brown Fox
    expect(KELTIR_AND_FOX_IDS).toContain(20530) // Young Red Keltir
    expect(KELTIR_AND_FOX_IDS).toContain(20116) // Fox
  })

  it('separa estritamente Editorial Cover Assets (12 capas do Portal) dos Original Entity Assets', () => {
    const manifestPath = path.join(ROOT, 'src/data/editorial-covers-manifest.json')
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    expect(manifest.separatedFromOriginalEntityAssets).toBe(true)
    expect(manifest.covers).toHaveLength(12)
    for (const cover of manifest.covers) {
      expect(cover.isInGameScreenshot).toBe(false)
      expect(cover.validated).toBe(true)
      const abs = path.join(ROOT, 'public', String(cover.path).replace(/^\/+/, ''))
      expect(fs.existsSync(abs), `Capa ausente em disco: ${cover.path}`).toBe(true)
      expect(fs.statSync(abs).size).toBeGreaterThan(4096)
    }
  })

  it('corrige coordenadas repetidas de NPCs distintos nas quests de referência (Letters of Love, What Women Want, Step into the Future, Will the Seal be Broken)', () => {
    const qr = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/quests-reconciled.json'), 'utf8'))
    const byId = new Map<number, (typeof qr.quests)[number]>(qr.quests.map((q: { gameQuestId: number }) => [q.gameQuestId, q]))

    // Quest #1 Letters of Love: Roxxy != Darin
    const q1 = byId.get(1)!
    expect(q1.steps[0].completionNpcId).toBe(30006)
    expect(q1.steps[0].completionNpcCoords.x).toBe(-84108)
    expect(q1.steps[1].completionNpcId).toBe(30048)
    expect(q1.steps[1].completionNpcCoords.x).toBe(-84436)
    expect(q1.steps[0].completionNpcCoords.x).not.toBe(q1.steps[1].completionNpcCoords.x)

    // Quest #2 What Women Want: Mirabel != Arujien
    const q2 = byId.get(2)!
    expect(q2.steps[0].completionNpcId).toBe(30146)
    expect(q2.steps[0].completionNpcCoords.x).toBe(46926)
    expect(q2.steps[2].completionNpcId).toBe(30223)
    expect(q2.steps[2].completionNpcCoords.x).toBe(42978)

    // Quest #3 Will the Seal be Broken?: School of Dark Arts is a location, NOT Talloth's NPC ID
    const q3 = byId.get(3)!
    expect(q3.steps[0].completionNpcId).toBeNull()
    expect(q3.steps[0].completionNpcCoords).toBeNull()
    expect(q3.steps[1].completionNpcId).toBe(30141)

    // Quest #6 Step into the Future: Baulro != Roxxy
    const q6 = byId.get(6)!
    expect(q6.steps[0].completionNpcId).toBe(30033)
    expect(q6.steps[0].completionNpcCoords.x).toBe(-84729)
    expect(q6.steps[2].completionNpcId).toBe(30006)
    expect(q6.steps[2].completionNpcCoords.x).toBe(-84108)

    // Quest #241 Possessor of a Precious Soul - 1: Virgil resolves to Rune's #31742, NOT Gludio #30329
    const q241 = byId.get(241)!
    const virgilStep = q241.steps.find((s: { completionNpcName?: string }) => s.completionNpcName === 'Virgil')
    expect(virgilStep).toBeTruthy()
    expect(virgilStep.completionNpcId).toBe(31742)
  })
})
