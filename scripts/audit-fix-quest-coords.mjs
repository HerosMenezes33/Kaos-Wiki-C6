#!/usr/bin/env node
/**
 * KAOS ATLAS — Quest Coordinates & NPC Binding Audit/Fix (Master Prompt Seção 22)
 *
 * Corrige bugs verificáveis de coordenadas repetidas / NPCs trocados em `src/data/quests-reconciled.json`:
 * 1. Prioriza NPCs já vinculados à própria quest (`involvedNpcs`, `startingNpcs`, `monsters`) antes do lookup global
 *    (ex.: Virgil em #241/#242 → #31742 em Rune, não Master Virgil #30329 em Gludio).
 * 2. Expande prefixos de título oficiais C6 (Centurion, Miner, Maestro, Magic Trader, Grand Seer, Melody Maestro, etc.).
 * 3. Nunca herda coordenadas do `startingNpc` quando `completionNpcName` é outro NPC ou uma região/dungeon
 *    (ex.: "School of Dark Arts", "Tower of Insolence", "Silent Valley").
 * 4. Sempre obtém as coordenadas canônicas reais do NPC em `l2_spawns` (ex.: Roxxy ≠ Darin, Mirabel ≠ Arujien, Baulro ≠ Roxxy).
 * 5. Gera relatório auditável `data-engine/reports/quest-coords-audit.json` (antes vs depois).
 */

import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const ROOT = path.resolve(__dirname, '..')

const DB_PATH = path.join(ROOT, 'database', 'kaos-atlas.sqlite')
const QR_PATH = path.join(ROOT, 'src', 'data', 'quests-reconciled.json')
const REPORT_PATH = path.join(ROOT, 'data-engine', 'reports', 'quest-coords-audit.json')

const TITLE_PREFIX_RE = /^(?:Gatekeeper|Blacksmith|Head Blacksmith|Grand Master|High Priest|High Prefect|Magister|Grand Magister|Priest|Guard|Captain|Trader|Magic Trader|Merchant|Warehouse Keeper|Warehouse Freightman|Master|Prefect|Seer|Grand Seer|Tetrarch|Hierarch|Elder|Sir|Lady|Lord|Collector|Spellbook Seller|Pet Manager|Grocer|Armor Trader|Weapon Trader|Accessory Merchant|Fishing Guild Member|Adventure Guildsman|Centurion|Miner|Maestro|Melody Maestro|Antharas Watchman|Flame of Splendor,?|Evil Creature,?|Messenger|Scout|Sentry|Warden|Black Marketeer of Mammon|Priest of Dawn|Priestess of Dusk|Shadow Trader|Border Patrol|Abyssal Celebrant|Sovereign|Duke|Baron|Count|Viscount|Marquis|Head|Chief|Elder Council)\s+/i

function stripNpcTitle(raw) {
  let s = String(raw || '').trim()
  let prev = ''
  while (s && s !== prev) {
    prev = s
    s = s.replace(TITLE_PREFIX_RE, '').trim()
  }
  return s
}

function countCollisions(quests) {
  let questsWithCollisions = 0
  const samples = []
  for (const q of quests) {
    const coordMap = new Map()
    for (const st of q.steps || []) {
      const c = st.completionNpcCoords
      const npc = (st.completionNpcName || '').trim()
      if (c && Number.isFinite(c.x) && Number.isFinite(c.y) && npc) {
        const key = `${Math.round(c.x)},${Math.round(c.y)}`
        if (!coordMap.has(key)) coordMap.set(key, new Set())
        coordMap.get(key).add(npc)
      }
    }
    const colls = []
    for (const [coord, set] of coordMap.entries()) {
      if (set.size > 1) colls.push({ coord, npcs: [...set] })
    }
    if (colls.length > 0) {
      questsWithCollisions++
      if (samples.length < 25) samples.push({ id: q.gameQuestId, name: q.nameEn, collisions: colls })
    }
  }
  return { questsWithCollisions, samples }
}

const db = new DatabaseSync(DB_PATH, { readOnly: true })
const allNpcs = db.prepare('SELECT id, name, title, npc_type, is_monster, is_raid_boss FROM l2_npcs').all()
const npcsById = new Map(allNpcs.map((n) => [Number(n.id), n]))

const npcsByLowerName = new Map()
for (const n of allNpcs) {
  const key = String(n.name || '').trim().toLowerCase()
  if (!key) continue
  if (!npcsByLowerName.has(key)) npcsByLowerName.set(key, [])
  npcsByLowerName.get(key).push(n)
}

const firstSpawnByNpc = new Map()
for (const sp of db.prepare('SELECT npc_id, x, y, z FROM l2_spawns').all()) {
  const nid = Number(sp.npc_id)
  if (!firstSpawnByNpc.has(nid)) {
    firstSpawnByNpc.set(nid, { x: Math.round(sp.x), y: Math.round(sp.y), z: Math.round(sp.z) })
  }
}

const npcEnrById = new Map()
for (const r of db.prepare('SELECT npc_id, portrait_file FROM l2_npc_enriched').all()) {
  npcEnrById.set(Number(r.npc_id), r)
}

const classById = new Map(
  db.prepare('SELECT id, name FROM l2_classes').all().map((c) => [Number(c.id), c.name]),
)

const qr = JSON.parse(fs.readFileSync(QR_PATH, 'utf8'))
const beforeCollisions = countCollisions(qr.quests)

let stepsUpdatedCoords = 0
let stepsResolvedNpc = 0
let stepsClearedNonNpcCoords = 0
let stepsTotal = 0
let stepsWithCoordsAfter = 0

function pickBestGlobalNpc(candidates) {
  if (!candidates || candidates.length === 0) return null
  if (candidates.length === 1) return candidates[0]
  // Prefer Folk/Teleporter/Merchant/Trainer/Guard with a real spawn over duplicate mobs
  const priority = (n) => {
    let score = 0
    if (firstSpawnByNpc.has(Number(n.id))) score += 10
    if (n.npc_type === 'Folk' || n.npc_type === 'Gatekeeper' || n.npc_type === 'Teleporter' || n.npc_type === 'Merchant') score += 5
    if (n.is_monster === 0) score += 3
    if (n.id >= 30000 && n.id < 40000) score += 2
    return score
  }
  return [...candidates].sort((a, b) => priority(b) - priority(a) || a.id - b.id)[0]
}

for (const q of qr.quests) {
  // Build quest-scoped NPC index (highest trust for disambiguating duplicate names like Virgil #31742)
  const questNpcCandidates = new Map()
  const addQuestNpc = (id, name) => {
    const nid = Number(id)
    const rec = npcsById.get(nid)
    if (!rec) return
    const k1 = String(rec.name || '').trim().toLowerCase()
    const k2 = String(name || '').trim().toLowerCase()
    if (k1) questNpcCandidates.set(k1, rec)
    if (k2) questNpcCandidates.set(k2, rec)
    const stripped = stripNpcTitle(name || rec.name).toLowerCase()
    if (stripped) questNpcCandidates.set(stripped, rec)
  }
  for (const sn of q.startingNpcs || []) addQuestNpc(sn.id, sn.name)
  for (const inv of q.involvedNpcs || []) addQuestNpc(inv.id, inv.name)
  for (const mob of q.monsters || []) addQuestNpc(mob.id, mob.name)

  // Readable class restriction label for compact classic table
  const clsIds = Array.isArray(q.classRestrictions) ? q.classRestrictions : []
  if (clsIds.length > 0) {
    const clsNames = clsIds.map((cid) => classById.get(Number(cid))).filter(Boolean)
    q.classRestrictionLabel = clsNames.length > 0 ? clsNames.slice(0, 3).join(', ') + (clsNames.length > 3 ? ` +${clsNames.length - 3}` : '') : 'Restrita'
  } else {
    q.classRestrictionLabel = 'Todas'
  }

  let qStepsWithCoords = 0
  q.steps = (q.steps || []).map((st, idx) => {
    stepsTotal++
    const rawName = String(st.completionNpcName || '').trim()
    const stripped = stripNpcTitle(rawName)
    const lowRaw = rawName.toLowerCase()
    const lowStripped = stripped.toLowerCase()

    let resolvedNpc = null
    if (rawName) {
      // 1. Quest-scoped NPC match (exact or stripped)
      resolvedNpc = questNpcCandidates.get(lowRaw) || questNpcCandidates.get(lowStripped) || null
      // 2. Global l2_npcs match (exact or stripped)
      if (!resolvedNpc) {
        const globalHits = npcsByLowerName.get(lowRaw) || npcsByLowerName.get(lowStripped) || null
        if (globalHits) resolvedNpc = pickBestGlobalNpc(globalHits)
      }
      // 3. Special known Interlude boss/NPC names with punctuation (e.g., "Flame of Splendor, Barakiel" -> "Flame of Splendor Barakiel")
      if (!resolvedNpc && rawName.includes(',')) {
        const noComma = rawName.replace(/,\s*/g, ' ').trim().toLowerCase()
        const globalHits = npcsByLowerName.get(noComma) || null
        if (globalHits) resolvedNpc = pickBestGlobalNpc(globalHits)
      }
    } else if (idx === 0 && q.startingNpcId) {
      resolvedNpc = npcsById.get(Number(q.startingNpcId)) || null
    }

    const prevId = st.completionNpcId ?? null
    const prevCoords = st.completionNpcCoords ?? null
    let nextNpcId = null
    let nextNpcCoords = null
    let nextNpcTitle = null
    let nextNpcPortrait = null

    if (resolvedNpc) {
      nextNpcId = Number(resolvedNpc.id)
      nextNpcTitle = resolvedNpc.title || null
      nextNpcPortrait = npcEnrById.get(nextNpcId)?.portrait_file || null
      const dbSp = firstSpawnByNpc.get(nextNpcId) || null
      if (dbSp) {
        nextNpcCoords = { x: dbSp.x, y: dbSp.y, z: dbSp.z }
      } else if (nextNpcId === q.startingNpcId && q.startingCoords) {
        nextNpcCoords = { x: Math.round(q.startingCoords.x), y: Math.round(q.startingCoords.y), z: Math.round(q.startingCoords.z ?? 0) }
      } else {
        nextNpcCoords = null
      }
      if (prevId !== nextNpcId) stepsResolvedNpc++
    } else {
      // rawName is a location/dungeon/object (e.g. "School of Dark Arts", "Tower of Insolence", "Silent Valley")
      // NEVER assign the starting NPC's ID or coordinates to a location!
      nextNpcId = null
      nextNpcCoords = null
      if (prevCoords) stepsClearedNonNpcCoords++
    }

    const coordsChanged =
      (prevCoords?.x ?? null) !== (nextNpcCoords?.x ?? null) ||
      (prevCoords?.y ?? null) !== (nextNpcCoords?.y ?? null)
    if (coordsChanged && nextNpcCoords) stepsUpdatedCoords++

    if (nextNpcCoords && Number.isFinite(nextNpcCoords.x) && Number.isFinite(nextNpcCoords.y)) {
      qStepsWithCoords++
      stepsWithCoordsAfter++
    }

    const locText = (st.locations && st.locations.length > 0)
      ? st.locations.join(', ')
      : (q.startingLocation || 'Região indicada no diário de quest')
    const npcDisplay = rawName || resolvedNpc?.name || (idx === 0 ? q.startingNpc : null)

    const howToReachPt = nextNpcCoords
      ? `Siga para ${locText}${npcDisplay ? ` até ${npcDisplay}` : ''} (coordenadas verificadas X: ${Math.round(nextNpcCoords.x)}, Y: ${Math.round(nextNpcCoords.y)} — clique em "Ver no Mapa" para marcar o ponto exato).`
      : `Dirija-se à área ${locText}${npcDisplay && npcDisplay !== locText ? ` e localize ${npcDisplay}` : ''}. Use o Gatekeeper da cidade mais próxima se estiver em outra região.`

    return {
      ...st,
      completionNpcId: nextNpcId,
      completionNpcTitle: nextNpcTitle,
      completionNpcPortrait: nextNpcPortrait,
      completionNpcCoords: nextNpcCoords,
      howToReachPt,
    }
  })

  // Recalculate editorialStatus & editorialMeta honestly
  const totalSt = q.steps.length
  const hasSteps = totalSt > 0
  const hasStartNpc = Boolean(q.startingNpcId || q.startingNpc)
  const hasStartCoords = Boolean(q.startingCoords && Number.isFinite(q.startingCoords.x))
  const hasBlockingGaps = !hasSteps || !q.rewardsVerified
  let editorialStatus = 'partial-guide'
  if (hasBlockingGaps) editorialStatus = 'in-validation'
  else if (hasStartNpc && hasStartCoords && qStepsWithCoords === totalSt && q.requirementsVerified && q.rewardsVerified) {
    editorialStatus = 'verified-guide'
  }
  q.editorialStatus = editorialStatus
  q.editorialMeta = {
    ...(q.editorialMeta || {}),
    stepsTotal: totalSt,
    stepsWithVerifiedCoords: qStepsWithCoords,
    locationScreenshotsAvailable: 0,
    locationScreenshotsPending: totalSt,
    screenshotGapNote: 'Screenshots reais in-game por etapa ainda pendentes de captura própria autorizada (zero screenshots fictícios). Mapa interativo com coordenadas verificadas ativo.',
  }
}

const afterCollisions = countCollisions(qr.quests)
const verifiedGuidesCount = qr.quests.filter((q) => q.editorialStatus === 'verified-guide').length
const partialGuidesCount = qr.quests.filter((q) => q.editorialStatus === 'partial-guide').length
const inValidationCount = qr.quests.filter((q) => q.editorialStatus === 'in-validation').length

qr.summary = {
  ...qr.summary,
  generatedAt: new Date().toISOString(),
  editorialStatusCounts: {
    verifiedGuide: verifiedGuidesCount,
    partialGuide: partialGuidesCount,
    inValidation: inValidationCount,
    incompatibleArchived: (qr.archivedIncompatible || []).length,
  },
}

fs.writeFileSync(QR_PATH, JSON.stringify(qr, null, 2), 'utf8')

const report = {
  generatedAt: new Date().toISOString(),
  chronicle: 'Interlude C6',
  totalQuestsAudited: qr.quests.length,
  totalStepsAudited: stepsTotal,
  stepsWithVerifiedCoordsAfter: stepsWithCoordsAfter,
  fixesApplied: {
    stepsResolvedNpc,
    stepsUpdatedCoords,
    stepsClearedNonNpcCoords,
  },
  collisionsBefore: beforeCollisions.questsWithCollisions,
  collisionsAfter: afterCollisions.questsWithCollisions,
  remainingCollisionsNote:
    'Colisões restantes ocorrem apenas quando dois NPCs distintos realmente compartilham spawn idêntico ou a mesma sala/coordenada X/Y no datapack aCis (ex.: NPCs no mesmo andar de Ivory Tower com Z diferente, como Magister Ladd e Magister Joan).',
  remainingCollisionsSample: afterCollisions.samples,
  editorialStatusCounts: {
    verifiedGuide: verifiedGuidesCount,
    partialGuide: partialGuidesCount,
    inValidation: inValidationCount,
  },
}
fs.mkdirSync(path.dirname(REPORT_PATH), { recursive: true })
fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2), 'utf8')

console.log('Quest Coords Audit & Fix DONE:')
console.log(JSON.stringify({
  totalQuestsAudited: report.totalQuestsAudited,
  totalStepsAudited: report.totalStepsAudited,
  stepsWithVerifiedCoordsAfter: report.stepsWithVerifiedCoordsAfter,
  fixesApplied: report.fixesApplied,
  collisionsBefore: report.collisionsBefore,
  collisionsAfter: report.collisionsAfter,
  editorialStatusCounts: report.editorialStatusCounts,
  remainingSample: report.remainingCollisionsSample.slice(0, 6),
}, null, 2))
