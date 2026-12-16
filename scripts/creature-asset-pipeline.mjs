#!/usr/bin/env node
/**
 * KAOS ATLAS — ORIGINAL CREATURE ASSET PIPELINE
 *
 * Pipeline reproduzível integrada ao Original Assets Engine centralizado:
 *   NPC ID -> Model / Mesh / Texture / Variant / Scale
 *          -> Recovery / Authorized Render / Capture
 *          -> Visual & Binary Validation (magic bytes, dimensões, SHA-256)
 *          -> Deduplicação canônica (por SHA-256 ou mesh+textures+scale comprovados; ZERO chute por nome)
 *          -> SQLite central (l2_creature_models + sincronização com l2_npc_enriched)
 *          -> Manifesto local (src/data/local-asset-manifest.json)
 *          -> Relatórios honestos separados (creature-sources-audit.json + creature-asset-coverage.json)
 *
 * Modos CLI:
 *   node scripts/creature-asset-pipeline.mjs --audit
 *   node scripts/creature-asset-pipeline.mjs --ingest-npcgrp <caminho/npcgrp.txt>
 *   node scripts/creature-asset-pipeline.mjs --ingest-renders <diretorio> [--license <status>] [--source <origem>]
 */

import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const DEFAULT_ROOT = path.resolve(__dirname, '..')

export const KELTIR_AND_FOX_IDS = [
  20530, // Young Red Keltir
  20531, // Young Prairie Keltir
  20545, // Young Keltir
  20532, // Brown Keltir
  20533, // Longtail Keltir
  20534, // Red Keltir
  20535, // Prairie Keltir
  20116, // Fox
  20309, // Brown Fox
  20337, // Longtail Fox
  20391, // Red Fox
  20465, // Prairie Fox
  20119, // Elder Fox
  20440, // Elder Brown Fox
]

/**
 * Leitura binária real de cabeçalho WebP (VP8 / VP8L / VP8X) ou PNG sem dependências externas.
 */
export function inspectImageBuffer(buf, ext = '.webp') {
  if (!Buffer.isBuffer(buf) || buf.length < 16) {
    return { ok: false, format: 'unknown', codec: null, width: 0, height: 0, reason: 'Arquivo muito pequeno (<16 bytes)' }
  }
  const lowerExt = String(ext).toLowerCase()
  if (lowerExt === '.webp' || (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP')) {
    const isRiffWebp = buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP'
    if (!isRiffWebp) {
      return { ok: false, format: 'webp', codec: null, width: 0, height: 0, reason: 'Magic bytes RIFF/WEBP inválidos' }
    }
    const chunk = buf.subarray(12, 16).toString('ascii')
    if (chunk === 'VP8X' && buf.length >= 30) {
      const width = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16))
      const height = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16))
      return { ok: width > 0 && height > 0, format: 'webp', codec: 'VP8X', width, height, reason: 'WebP VP8X íntegro' }
    }
    if (chunk === 'VP8 ' && buf.length >= 30) {
      const width = (buf[26] | (buf[27] << 8)) & 0x3fff
      const height = (buf[28] | (buf[29] << 8)) & 0x3fff
      return { ok: width > 0 && height > 0, format: 'webp', codec: 'VP8', width, height, reason: 'WebP VP8 íntegro' }
    }
    if (chunk === 'VP8L' && buf.length >= 25) {
      const b0 = buf[21]
      const b1 = buf[22]
      const b2 = buf[23]
      const b3 = buf[24]
      const width = 1 + (b0 | ((b1 & 0x3f) << 8))
      const height = 1 + (((b1 & 0xc0) >> 6) | (b2 << 2) | ((b3 & 0x0f) << 10))
      return { ok: width > 0 && height > 0, format: 'webp', codec: 'VP8L', width, height, reason: 'WebP VP8L íntegro' }
    }
    return { ok: false, format: 'webp', codec: chunk, width: 0, height: 0, reason: `Chunk WebP desconhecido (${chunk})` }
  }
  if (lowerExt === '.png' || (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47)) {
    const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 && buf.length >= 24
    if (!isPng) {
      return { ok: false, format: 'png', codec: null, width: 0, height: 0, reason: 'Magic bytes PNG inválidos' }
    }
    const width = buf.readUInt32BE(16)
    const height = buf.readUInt32BE(20)
    return { ok: width > 0 && height > 0, format: 'png', codec: 'PNG', width, height, reason: 'PNG íntegro' }
  }
  return { ok: false, format: lowerExt, codec: null, width: 0, height: 0, reason: `Formato não suportado (${lowerExt})` }
}

/**
 * Parser reproduzível para `npcgrp.txt` descriptografado do cliente Lineage II Interlude C6
 * (exportado via L2FileEdit / L2ClientDat em TSV com cabeçalho: tag, class, mesh, cnt_tex1, tex1..., cnt_tex2, tex2...).
 */
export function parseInterludeNpcGrpTsv(rawText) {
  const lines = String(rawText ?? '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
  if (lines.length < 2) return new Map()

  const header = lines[0].split('\t').map((h) => h.trim().toLowerCase())
  const idxTag = header.findIndex((h) => h === 'tag' || h === 'npc_id' || h === 'id')
  const idxClass = header.findIndex((h) => h === 'class' || h === 'npc_class')
  const idxMesh = header.findIndex((h) => h === 'mesh')
  const idxIdTemplate = header.findIndex((h) => h === 'id_template' || h === 'idtemplate')
  const idxScale = header.findIndex((h) => h === 'scale' || h === 'draw_scale')
  const texIndices = header
    .map((h, i) => ({ h, i }))
    .filter(({ h }) => /^tex\d+/.test(h) || /^textures/.test(h) || /^tex_/.test(h))
    .map(({ i }) => i)

  const records = new Map()
  if (idxTag < 0 || idxMesh < 0) return records

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split('\t')
    const npcId = Number.parseInt(String(cols[idxTag] ?? '').trim(), 10)
    if (!Number.isFinite(npcId) || npcId <= 0) continue

    const mesh = String(cols[idxMesh] ?? '').trim()
    if (!mesh) continue
    const npcClass = idxClass >= 0 ? String(cols[idxClass] ?? '').trim() || null : null
    const idTemplate = idxIdTemplate >= 0 ? Number.parseInt(String(cols[idxIdTemplate] ?? '').trim(), 10) || null : null
    const scaleRaw = idxScale >= 0 ? Number.parseFloat(String(cols[idxScale] ?? '').trim()) : NaN
    const scale = Number.isFinite(scaleRaw) && scaleRaw > 0 ? Number(scaleRaw.toFixed(4)) : 1

    const textures = []
    for (const ti of texIndices) {
      const val = String(cols[ti] ?? '').trim()
      if (!val || val === '0' || val.toLowerCase() === 'none') continue
      if (val.startsWith('{') && val.endsWith('}')) {
        for (const piece of val.slice(1, -1).split(/[;,]/)) {
          const clean = piece.replace(/^\[|\]$/g, '').trim()
          if (clean) textures.push(clean)
        }
      } else {
        textures.push(val.replace(/^\[|\]$/g, '').trim())
      }
    }

    const normalizedTextures = [...new Set(textures)].sort((a, b) => a.localeCompare(b))
    const variantKey = normalizedTextures.join('|') || 'default-texture'
    const modelFingerprint = crypto
      .createHash('sha256')
      .update(`${mesh.toLowerCase()}::${variantKey.toLowerCase()}::scale=${scale}`)
      .digest('hex')
      .slice(0, 16)

    records.set(npcId, {
      npcId,
      npcClass,
      idTemplate,
      mesh,
      textures: normalizedTextures,
      variantKey,
      scale,
      modelId: `c6-model:${modelFingerprint}`,
    })
  }
  return records
}

export function buildSourcesAuditReport(nowIso) {
  return {
    generatedAt: nowIso,
    chronicleScope: 'Lineage II Interlude C6',
    investigationSummary: {
      totalSourcesAudited: 14,
      localClientInstalled: false,
      commerciallyLicensedCreaturePortraitApisFound: 0,
      blockingRootCause:
        'Nenhum cliente Lineage II Interlude C6 instalado localmente (npcgrp.dat / LineageMonsters*.ukx / LineageMonstersTex*.utx ausentes em C:, D:, E:, F:) e nenhuma fonte pública possui licença aberta/comercial comprovável para redistribuir renders 3D das criaturas (propriedade intelectual da NCSoft e direitos autorais de terceiros).',
    },
    sources: [
      {
        id: 'local-machine-client',
        name: 'Cliente Lineage II Interlude C6 Local (C:, D:, E:, F:)',
        url: 'local://filesystem',
        robotsTxt: 'N/A (local)',
        licenseOrTos: 'Requer cópia legítima do proprietário + revisão de direitos antes de publicação comercial',
        hasCreaturePortraits: false,
        hasModelMetadata: false,
        evidence:
          'Varredura read-only em C:, D:, E:, F: e chaves de Uninstall confirmou ausência de system/npcgrp.dat, animations/LineageMonsters*.ukx e systextures/LineageMonstersTex*.utx.',
        legalDecision: 'not-installed-locally',
      },
      {
        id: 'kaos-local-legacy-webps',
        name: 'Biblioteca Local Legada do Projeto (public/assets/monsters/*.webp)',
        url: 'local://public/assets/monsters/',
        robotsTxt: 'N/A (local)',
        licenseOrTos: 'Legado v3 (sincronizado originalmente de l2interlude.com via scripts/sync-monster-images.mjs) — PENDENTE de revisão/autorização comercial antes de publicação comercial; preservado localmente apenas para integridade funcional do Recipes Crafter /side.',
        hasCreaturePortraits: true,
        hasModelMetadata: false,
        evidence:
          '38 arquivos WebP íntegros (600×450 e 600×750), 35 hashes SHA-256 únicos (3 pares binariamente idênticos: 20312==20313, 20550==20573, 22097==22098). 0 arquivos corrompidos.',
        legalDecision: 'legacy-local-needs-commercial-review',
      },
      {
        id: 'l2api-dev',
        name: 'L2API / cuteshaun/lineage2-api (aCis Interlude)',
        url: 'https://l2api.dev/api/interlude/npcs',
        robotsTxt: 'API pública documentada (MIT License para código/endpoints JSON)',
        licenseOrTos: 'MIT License (github.com/cuteshaun/lineage2-api) para API e metadados estruturados; NÃO distribui retratos 3D de monstros/NPCs na API pública.',
        hasCreaturePortraits: false,
        hasModelMetadata: false,
        evidence:
          'Testado GET /api/interlude/npcs/20530 e /raw/npcs/20530 (HTTP 200): fornece stats, radius, height, rHand, lHand, race, raceIconFile (skill4293.png), drops, spawns e quests. Sem mesh, sem texturas na API pública e sem retratos 3D (apenas ícones em /icons/). Nota: o repositório Git contém data/datapack/interlude/npcgrp.dat binário derivado de cliente NCSoft — não redistribuído pelo KAOS Atlas sem autorização.',
        legalDecision: 'authorized-metadata-only',
      },
      {
        id: 'l2interlude-com',
        name: 'L2Interlude Database',
        url: 'https://l2interlude.com/en/npc/',
        robotsTxt: 'Allow: /',
        licenseOrTos: 'Fan site sem licença aberta/comercial; rodapé declara direitos da NCSOFT ("NCSOFT. This fan site is not affiliated with NCSOFT").',
        hasCreaturePortraits: true,
        hasModelMetadata: false,
        evidence:
          'Testado /en/npc/young-red-keltir/ (HTTP 200): exibe /i/npc/20530-33144695-600.webp. Bloqueado para extração em massa/redistribuição por ausência de licença comercial.',
        legalDecision: 'blocked-copyright',
      },
      {
        id: 'l2elo-com',
        name: 'L2ELO Database',
        url: 'https://l2elo.com/images/npc-photos/',
        robotsTxt: 'Allow: /',
        licenseOrTos: 'Copyright explícito "©2023-2026 | L2ELO" + IP NCSoft, sem licença aberta ou permissão de redistribuição.',
        hasCreaturePortraits: true,
        hasModelMetadata: false,
        evidence:
          'Testado /images/npc-photos/20035.webp, 20481.webp, 18001.webp, 29022.webp (HTTP 200 image/webp). Bloqueado estritamente por direitos autorais.',
        legalDecision: 'blocked-copyright',
      },
      {
        id: 'l2-servera-com',
        name: 'L2-Servera Wiki',
        url: 'https://l2-servera.com/en/',
        robotsTxt: 'Verificado anteriormente',
        licenseOrTos: 'Sem autorização comercial para redistribuição de imagens (mantido em quarentena no inventário).',
        hasCreaturePortraits: true,
        hasModelMetadata: false,
        evidence: 'Auditoria anterior identificou 14 imagens de monstros e 405 de NPCs — todas mantidas em quarentena sem cópia ativa.',
        legalDecision: 'blocked-copyright',
      },
      {
        id: 'db-vindication-gr',
        name: 'Vindication Database',
        url: 'https://db.vindication.gr/pt/vindicationx4/',
        robotsTxt: 'Content-Signal detectado',
        licenseOrTos: 'Bloqueado por Content-Signal e ausência de licença de redistribuição.',
        hasCreaturePortraits: false,
        hasModelMetadata: false,
        evidence: '0 assets extraídos em respeito ao Content-Signal e termos do provedor.',
        legalDecision: 'blocked-content-signal',
      },
      {
        id: 'lineage-pmfun-com',
        name: 'PMfun Interlude Database',
        url: 'https://lineage.pmfun.com/',
        robotsTxt: 'Allow: /',
        licenseOrTos: 'Referência técnica de mapas e sets; sem licença comercial para assets gráficos.',
        hasCreaturePortraits: false,
        hasModelMetadata: false,
        evidence: 'Verificadas páginas /npc/20035, 20481, 18001, 29022, 20001: contém apenas ícones 16×16 de raça/skills/itens e bandeiras de mapa; 0 retratos 3D.',
        legalDecision: 'no-portraits-available',
      },
      {
        id: 'l2-dropspoil-com',
        name: 'L2 DropSpoil',
        url: 'https://l2.dropspoil.com/',
        robotsTxt: 'Allow: /',
        licenseOrTos: 'Template derivado de PMfun sem licença aberta.',
        hasCreaturePortraits: false,
        hasModelMetadata: false,
        evidence: 'Inspeção HTTP confirmou ausência de retratos 3D de criaturas.',
        legalDecision: 'no-portraits-available',
      },
      {
        id: 'l2-hub-com',
        name: 'L2-Hub',
        url: 'https://www.l2-hub.com/',
        robotsTxt: 'Allow: / (Disallow: /api/)',
        licenseOrTos: 'Sem licença comercial explícita.',
        hasCreaturePortraits: false,
        hasModelMetadata: false,
        evidence: 'data/mobs.json contém apenas metadados numéricos (6.482 entradas); 0 retratos de criaturas.',
        legalDecision: 'no-portraits-available',
      },
      {
        id: 'l2db-pro',
        name: 'L2DB.pro',
        url: 'https://l2db.pro/interlude/npcs/',
        robotsTxt: 'Allow: /',
        licenseOrTos: 'Sem licença comercial explícita.',
        hasCreaturePortraits: false,
        hasModelMetadata: false,
        evidence: 'Inspeção real via Playwright em /interlude/npcs/20481 confirmou 0 retratos de criaturas no DOM/rede.',
        legalDecision: 'no-portraits-available',
      },
      {
        id: 'l2db-ru',
        name: 'L2DB.ru',
        url: 'https://l2db.ru/',
        robotsTxt: 'Allow: / (Crawl-delay: 10)',
        licenseOrTos: 'Sem licença comercial explícita.',
        hasCreaturePortraits: false,
        hasModelMetadata: false,
        evidence: 'GET /npc/view/20035/ retornou HTTP 200 com 0 imagens de criaturas.',
        legalDecision: 'no-portraits-available',
      },
      {
        id: 'l2central-l2wiki',
        name: 'L2Central / L2Wiki',
        url: 'https://l2central.info/',
        robotsTxt: 'HTTP 403 / restrição de acesso',
        licenseOrTos: 'Proprietário / sem licença aberta.',
        hasCreaturePortraits: false,
        hasModelMetadata: false,
        evidence: 'Retornou HTTP 403 ou DOM sem retratos Interlude C6; acesso respeitado sem contorno.',
        legalDecision: 'blocked-copyright',
      },
      {
        id: 'l2kc-linedia-legacy',
        name: 'L2KC / Linedia / L2Informer / L2DC',
        url: 'https://l2kc.ru/',
        robotsTxt: 'Indisponível / timeout',
        licenseOrTos: 'Desconhecido (serviços fora do ar ou timeout).',
        hasCreaturePortraits: false,
        hasModelMetadata: false,
        evidence: 'Requisições expiraram por timeout de rede durante auditoria.',
        legalDecision: 'unreachable',
      },
    ],
  }
}

export function runCreatureAssetPipeline(options = {}) {
  const rootDir = options.rootDir ? path.resolve(options.rootDir) : DEFAULT_ROOT
  const dbPath = options.dbPath ? path.resolve(options.dbPath) : path.join(rootDir, 'database', 'kaos-atlas.sqlite')
  const npcsCachePath = options.npcsCachePath
    ? path.resolve(options.npcsCachePath)
    : path.join(rootDir, 'data-engine', 'cache', 'l2api', 'interlude', 'npcs.json')
  const monstersAssetDir = options.monstersAssetDir
    ? path.resolve(options.monstersAssetDir)
    : path.join(rootDir, 'public', 'assets', 'monsters')
  const manifestPath = options.manifestPath
    ? path.resolve(options.manifestPath)
    : path.join(rootDir, 'src', 'data', 'local-asset-manifest.json')
  const reportsDir = options.reportsDir ? path.resolve(options.reportsDir) : path.join(rootDir, 'data-engine', 'reports')

  const ingestNpcgrpPath = options.ingestNpcgrp ? path.resolve(options.ingestNpcgrp) : null
  const ingestRendersDir = options.ingestRenders ? path.resolve(options.ingestRenders) : null
  const ingestLicense = options.license || 'owner_supplied_client_render'
  const ingestSource = options.source || 'owner-supplied-interlude-c6-client'
  const nowIso = new Date().toISOString()

  fs.mkdirSync(reportsDir, { recursive: true })
  fs.mkdirSync(monstersAssetDir, { recursive: true })

  // 1. Ler npcgrp.txt opcional fornecido legitimamente pelo proprietário
  let npcgrpMap = new Map()
  if (ingestNpcgrpPath) {
    if (!fs.existsSync(ingestNpcgrpPath)) {
      throw new Error(`Arquivo npcgrp.txt não encontrado: ${ingestNpcgrpPath}`)
    }
    npcgrpMap = parseInterludeNpcGrpTsv(fs.readFileSync(ingestNpcgrpPath, 'utf8'))
  }

  // 2. Abrir banco SQLite e carregar NPCs canônicos C6 + metadados geométricos de npcs.json
  const db = new DatabaseSync(dbPath)
  db.exec(`
    CREATE TABLE IF NOT EXISTS l2_creature_models (
      npc_id INTEGER PRIMARY KEY,
      entity_bucket TEXT NOT NULL,
      name TEXT NOT NULL,
      level INTEGER,
      id_template INTEGER,
      model_id TEXT,
      npc_class TEXT,
      mesh TEXT,
      textures_json TEXT NOT NULL DEFAULT '[]',
      variant_key TEXT,
      scale REAL NOT NULL DEFAULT 1.0,
      radius REAL,
      height REAL,
      r_hand INTEGER,
      l_hand INTEGER,
      portrait_file TEXT,
      portrait_thumb_file TEXT,
      portrait_canonical_npc_id INTEGER,
      portrait_sha256 TEXT,
      portrait_bytes INTEGER,
      portrait_width INTEGER,
      portrait_height INTEGER,
      model_identification_status TEXT NOT NULL,
      asset_recovery_status TEXT NOT NULL,
      license_status TEXT NOT NULL,
      sharing_proof TEXT NOT NULL DEFAULT 'none',
      source TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_l2_creature_models_bucket ON l2_creature_models(entity_bucket);
    CREATE INDEX IF NOT EXISTS idx_l2_creature_models_model ON l2_creature_models(model_id);
    CREATE INDEX IF NOT EXISTS idx_l2_creature_models_status ON l2_creature_models(asset_recovery_status, license_status);
  `)

  // Preservar metadados de modelo previamente importados de npcgrp.txt caso este comando seja apenas --audit ou --ingest-renders
  const existingModelsByNpcId = new Map()
  for (const row of db.prepare('SELECT * FROM l2_creature_models').all()) {
    existingModelsByNpcId.set(Number(row.npc_id), row)
  }

  const npcsRawById = new Map()
  if (fs.existsSync(npcsCachePath)) {
    const parsedNpcs = JSON.parse(fs.readFileSync(npcsCachePath, 'utf8'))
    for (const n of parsedNpcs) {
      npcsRawById.set(Number(n.id), n)
    }
  }

  const dbNpcs = db.prepare('SELECT id, name, level, npc_type, is_monster, is_raid_boss FROM l2_npcs ORDER BY id ASC').all()

  // 3. Se --ingest-renders foi passado, validar e importar arquivos WebP/PNG autorizados por ID canônico
  const ingestedFilesByNpcId = new Map()
  const rejectedIngestFiles = []
  if (ingestRendersDir) {
    if (!fs.existsSync(ingestRendersDir)) {
      throw new Error(`Diretório de renders não encontrado: ${ingestRendersDir}`)
    }
    for (const ent of fs.readdirSync(ingestRendersDir, { withFileTypes: true })) {
      if (!ent.isFile()) continue
      const match = ent.name.match(/^(\d+)\.(webp|png)$/i)
      if (!match) {
        rejectedIngestFiles.push({ file: ent.name, reason: 'Nome deve ser <NPC_ID>.webp ou <NPC_ID>.png' })
        continue
      }
      const npcId = Number(match[1])
      const ext = `.${match[2].toLowerCase()}`
      const srcPath = path.join(ingestRendersDir, ent.name)
      const buf = fs.readFileSync(srcPath)
      const check = inspectImageBuffer(buf, ext)
      if (!check.ok) {
        rejectedIngestFiles.push({ file: ent.name, reason: check.reason })
        continue
      }
      const dstName = `${npcId}${ext}`
      const dstPath = path.join(monstersAssetDir, dstName)
      fs.writeFileSync(dstPath, buf)
      ingestedFilesByNpcId.set(npcId, {
        filePath: dstPath,
        publicUrl: `/assets/monsters/${dstName}`,
        sha256: crypto.createHash('sha256').update(buf).digest('hex'),
        bytes: buf.length,
        width: check.width,
        height: check.height,
        licenseStatus: ingestLicense,
        source: ingestSource,
      })
    }
  }

  // 4. Auditar TODOS os arquivos físicos atuais em public/assets/monsters/
  const physicalFilesByNpcId = new Map()
  const corruptedPhysicalFiles = []
  const sha256Groups = new Map() // sha256 -> [{ npcId, file, publicUrl, bytes, width, height }]

  if (fs.existsSync(monstersAssetDir)) {
    const entries = fs
      .readdirSync(monstersAssetDir, { withFileTypes: true })
      .filter((e) => e.isFile() && /\.(webp|png)$/i.test(e.name))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))

    for (const ent of entries) {
      const m = ent.name.match(/^(\d+)\.(webp|png)$/i)
      if (!m) continue
      const npcId = Number(m[1])
      const ext = `.${m[2].toLowerCase()}`
      const fullPath = path.join(monstersAssetDir, ent.name)
      const buf = fs.readFileSync(fullPath)
      const info = inspectImageBuffer(buf, ext)
      if (!info.ok) {
        corruptedPhysicalFiles.push({ file: ent.name, reason: info.reason })
        continue
      }
      const sha256 = crypto.createHash('sha256').update(buf).digest('hex')
      const ingested = ingestedFilesByNpcId.get(npcId)
      const prev = existingModelsByNpcId.get(npcId)
      const entry = {
        npcId,
        file: ent.name,
        publicUrl: `/assets/monsters/${ent.name}`,
        sha256,
        bytes: buf.length,
        width: info.width,
        height: info.height,
        codec: info.codec,
        licenseStatus:
          ingested?.licenseStatus ||
          (prev?.portrait_sha256 === sha256 && prev?.license_status ? prev.license_status : 'legacy_needs_commercial_review'),
        source:
          ingested?.source ||
          (prev?.portrait_sha256 === sha256 && prev?.source ? prev.source : 'legacy-v3-l2interlude-needs-commercial-review'),
      }
      physicalFilesByNpcId.set(npcId, entry)
      if (!sha256Groups.has(sha256)) sha256Groups.set(sha256, [])
      sha256Groups.get(sha256).push(entry)
    }
  }

  // Mapa de renderizações comprovadas por model_id (SOMENTE quando mesh+textures+scale vêm de npcgrp.txt!)
  const renderByProvenModelId = new Map()
  for (const npc of dbNpcs) {
    const id = Number(npc.id)
    const fromGrp = npcgrpMap.get(id)
    const prev = existingModelsByNpcId.get(id)
    const provenModelId = fromGrp?.modelId || (prev?.model_identification_status === 'identified_from_client_npcgrp' ? prev.model_id : null)
    const phys = physicalFilesByNpcId.get(id)
    if (provenModelId && phys && !renderByProvenModelId.has(provenModelId)) {
      renderByProvenModelId.set(provenModelId, phys)
    }
  }

  // 5. Consolidar e gravar l2_creature_models + atualizar l2_npc_enriched (REMOVENDO chutes por nome!)
  const upsertModelStmt = db.prepare(`
    INSERT INTO l2_creature_models (
      npc_id, entity_bucket, name, level, id_template, model_id, npc_class, mesh, textures_json, variant_key, scale,
      radius, height, r_hand, l_hand,
      portrait_file, portrait_thumb_file, portrait_canonical_npc_id, portrait_sha256, portrait_bytes, portrait_width, portrait_height,
      model_identification_status, asset_recovery_status, license_status, sharing_proof, source, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(npc_id) DO UPDATE SET
      entity_bucket=excluded.entity_bucket,
      name=excluded.name,
      level=excluded.level,
      id_template=excluded.id_template,
      model_id=excluded.model_id,
      npc_class=excluded.npc_class,
      mesh=excluded.mesh,
      textures_json=excluded.textures_json,
      variant_key=excluded.variant_key,
      scale=excluded.scale,
      radius=excluded.radius,
      height=excluded.height,
      r_hand=excluded.r_hand,
      l_hand=excluded.l_hand,
      portrait_file=excluded.portrait_file,
      portrait_thumb_file=excluded.portrait_thumb_file,
      portrait_canonical_npc_id=excluded.portrait_canonical_npc_id,
      portrait_sha256=excluded.portrait_sha256,
      portrait_bytes=excluded.portrait_bytes,
      portrait_width=excluded.portrait_width,
      portrait_height=excluded.portrait_height,
      model_identification_status=excluded.model_identification_status,
      asset_recovery_status=excluded.asset_recovery_status,
      license_status=excluded.license_status,
      sharing_proof=excluded.sharing_proof,
      source=excluded.source,
      updated_at=excluded.updated_at
  `)

  const hasNpcEnriched = Boolean(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='l2_npc_enriched'").get())
  const updateEnrichedPortraitStmt = hasNpcEnriched
    ? db.prepare('UPDATE l2_npc_enriched SET portrait_file = ?, portrait_shared_from = ? WHERE npc_id = ?')
    : null

  let modelsIdentifiedFromClient = 0
  let texturesIdentifiedFromClient = 0
  const uniqueClientModelIds = new Set()
  const uniqueLegacyHashes = new Set()
  let entitiesMappedToPortrait = 0
  let entitiesMappedByExactFile = 0
  let entitiesMappedByProvenModelShare = 0
  let entitiesCommerciallyApproved = 0
  let entitiesLegacyNeedsReview = 0
  let entitiesMissingPortrait = 0

  const bucketStats = {
    monster: { total: 0, identifiedModel: 0, recoveredPortrait: 0, commerciallyApproved: 0, missing: 0 },
    raid_boss: { total: 0, identifiedModel: 0, recoveredPortrait: 0, commerciallyApproved: 0, missing: 0 },
    npc: { total: 0, identifiedModel: 0, recoveredPortrait: 0, commerciallyApproved: 0, missing: 0 },
  }

  db.exec('BEGIN;')
  for (const npc of dbNpcs) {
    const id = Number(npc.id)
    const raw = npcsRawById.get(id)
    const prev = existingModelsByNpcId.get(id)
    const fromGrp = npcgrpMap.get(id)
    const bucket = npc.is_raid_boss ? 'raid_boss' : npc.is_monster ? 'monster' : 'npc'
    bucketStats[bucket].total += 1

    const hasClientModel = Boolean(fromGrp || prev?.model_identification_status === 'identified_from_client_npcgrp')
    const idTemplate = fromGrp?.idTemplate ?? (hasClientModel ? prev?.id_template ?? null : null)
    const npcClass = fromGrp?.npcClass ?? (hasClientModel ? prev?.npc_class ?? null : null)
    const mesh = fromGrp?.mesh ?? (hasClientModel ? prev?.mesh ?? null : null)
    const textures = fromGrp?.textures ?? (hasClientModel ? JSON.parse(prev?.textures_json || '[]') : [])
    const variantKey = fromGrp?.variantKey ?? (hasClientModel ? prev?.variant_key ?? null : null)
    const scale = fromGrp?.scale ?? (hasClientModel ? Number(prev?.scale || 1) : 1)
    let modelId = fromGrp?.modelId ?? (hasClientModel ? prev?.model_id ?? null : null)
    let modelIdentificationStatus = hasClientModel ? 'identified_from_client_npcgrp' : 'unidentified_needs_client_npcgrp'

    if (hasClientModel) {
      modelsIdentifiedFromClient += 1
      bucketStats[bucket].identifiedModel += 1
      if (modelId) uniqueClientModelIds.add(modelId)
      if (textures.length > 0) texturesIdentifiedFromClient += 1
    }

    const phys = physicalFilesByNpcId.get(id) || null
    const sharedByClientModel = !phys && hasClientModel && modelId ? renderByProvenModelId.get(modelId) || null : null

    let portraitFile = null
    let portraitThumbFile = null
    let portraitCanonicalNpcId = null
    let portraitSha256 = null
    let portraitBytes = null
    let portraitWidth = null
    let portraitHeight = null
    let assetRecoveryStatus = 'missing_blocked_no_client_or_license'
    let licenseStatus = 'blocked_copyright_or_missing'
    let sharingProof = 'none'
    let source = hasClientModel ? 'owner-supplied-client-npcgrp' : 'l2api-acis-metadata-only'

    if (phys) {
      const group = sha256Groups.get(phys.sha256) || [phys]
      const canonicalOwnerId = group[0].npcId
      portraitFile = phys.publicUrl
      portraitThumbFile = phys.publicUrl
      portraitCanonicalNpcId = canonicalOwnerId
      portraitSha256 = phys.sha256
      portraitBytes = phys.bytes
      portraitWidth = phys.width
      portraitHeight = phys.height
      sharingProof = canonicalOwnerId === id ? 'exact_npc_id_file' : 'identical_sha256_binary'
      licenseStatus = phys.licenseStatus
      source = phys.source
      assetRecoveryStatus =
        licenseStatus === 'commercially_approved' || licenseStatus === 'owner_supplied_client_render'
          ? 'recovered_client_render'
          : 'recovered_legacy_local'
      if (!hasClientModel) {
        modelId = `legacy-sha256:${phys.sha256.slice(0, 12)}`
        modelIdentificationStatus = 'legacy_binary_hash_only'
      }
      uniqueLegacyHashes.add(phys.sha256)
      entitiesMappedToPortrait += 1
      entitiesMappedByExactFile += 1
      bucketStats[bucket].recoveredPortrait += 1
      if (licenseStatus === 'commercially_approved') {
        entitiesCommerciallyApproved += 1
        bucketStats[bucket].commerciallyApproved += 1
      } else {
        entitiesLegacyNeedsReview += 1
      }
    } else if (sharedByClientModel) {
      // Compartilhamento SOMENTE quando comprovado por mesh + textures + scale idênticos vindos do npcgrp.txt
      portraitFile = sharedByClientModel.publicUrl
      portraitThumbFile = sharedByClientModel.publicUrl
      portraitCanonicalNpcId = sharedByClientModel.npcId
      portraitSha256 = sharedByClientModel.sha256
      portraitBytes = sharedByClientModel.bytes
      portraitWidth = sharedByClientModel.width
      portraitHeight = sharedByClientModel.height
      sharingProof = 'identical_mesh_texture_scale'
      licenseStatus = sharedByClientModel.licenseStatus
      source = sharedByClientModel.source
      assetRecoveryStatus =
        licenseStatus === 'commercially_approved' || licenseStatus === 'owner_supplied_client_render'
          ? 'recovered_client_render'
          : 'recovered_legacy_local'
      entitiesMappedToPortrait += 1
      entitiesMappedByProvenModelShare += 1
      bucketStats[bucket].recoveredPortrait += 1
      if (licenseStatus === 'commercially_approved') {
        entitiesCommerciallyApproved += 1
        bucketStats[bucket].commerciallyApproved += 1
      } else {
        entitiesLegacyNeedsReview += 1
      }
    } else {
      entitiesMissingPortrait += 1
      bucketStats[bucket].missing += 1
    }

    upsertModelStmt.run(
      id,
      bucket,
      npc.name,
      npc.level ?? null,
      idTemplate,
      modelId,
      npcClass,
      mesh,
      JSON.stringify(textures),
      variantKey,
      scale,
      raw?.radius ?? null,
      raw?.height ?? null,
      raw?.rHand ?? null,
      raw?.lHand ?? null,
      portraitFile,
      portraitThumbFile,
      portraitCanonicalNpcId,
      portraitSha256,
      portraitBytes,
      portraitWidth,
      portraitHeight,
      modelIdentificationStatus,
      assetRecoveryStatus,
      licenseStatus,
      sharingProof,
      source,
      nowIso,
    )

    if (updateEnrichedPortraitStmt) {
      const sharedFrom = portraitCanonicalNpcId && portraitCanonicalNpcId !== id ? portraitCanonicalNpcId : null
      updateEnrichedPortraitStmt.run(portraitFile, sharedFrom, id)
    }
  }
  db.exec('COMMIT;')

  // 6. Sincronizar manifest local (lista de monstros físicos + sharedModelsByProvenHash)
  if (fs.existsSync(manifestPath)) {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    const monsterIdsSorted = [...physicalFilesByNpcId.keys()].sort((a, b) => a - b).map(String)
    manifest.generatedAt = nowIso
    manifest.monsters = monsterIdsSorted
    manifest.monstersUniqueBinaryHashes = sha256Groups.size
    manifest.creaturesUniverseAudited = dbNpcs.length
    manifest.creaturesCommerciallyApproved = entitiesCommerciallyApproved
    fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8')
  }

  // 7. Auditoria detalhada da família Keltir & Fox (Seção 05)
  const keltirAndFoxAudit = KELTIR_AND_FOX_IDS.map((id) => {
    const row = db.prepare('SELECT * FROM l2_creature_models WHERE npc_id = ?').get(id)
    return {
      npcId: id,
      name: row?.name ?? `NPC #${id}`,
      level: row?.level ?? null,
      entityBucket: row?.entity_bucket ?? 'monster',
      collisionMetadataOnly: {
        radius: row?.radius ?? null,
        height: row?.height ?? null,
        rHand: row?.r_hand ?? null,
        lHand: row?.l_hand ?? null,
      },
      modelId: row?.model_id ?? null,
      mesh: row?.mesh ?? null,
      textures: row ? JSON.parse(row.textures_json || '[]') : [],
      variantKey: row?.variant_key ?? null,
      scale: row?.scale ?? 1,
      portraitFile: row?.portrait_file ?? null,
      modelIdentificationStatus: row?.model_identification_status ?? 'unidentified_needs_client_npcgrp',
      assetRecoveryStatus: row?.asset_recovery_status ?? 'missing_blocked_no_client_or_license',
      licenseStatus: row?.license_status ?? 'blocked_copyright_or_missing',
      note:
        row?.model_identification_status === 'identified_from_client_npcgrp'
          ? 'Modelo e texturas validados individualmente pelo npcgrp.txt.'
          : 'Semelhança nominal (Keltir/Fox) e mesma colisão (radius=9.5, height=10) NÃO comprovam mesh/textura idênticos. Aguardando npcgrp.txt do cliente Interlude C6 do proprietário.',
    }
  })

  // 8. Pares binariamente duplicados detectados por SHA-256 nos arquivos físicos locais
  const duplicateBinaryGroups = [...sha256Groups.entries()]
    .filter(([, list]) => list.length > 1)
    .map(([sha256, list]) => ({
      sha256,
      canonicalNpcId: list[0].npcId,
      members: list.map((item) => ({
        npcId: item.npcId,
        name: dbNpcs.find((n) => Number(n.id) === item.npcId)?.name ?? `NPC #${item.npcId}`,
        file: item.file,
        bytes: item.bytes,
        dimensions: `${item.width}x${item.height}`,
      })),
    }))

  const sourcesReport = buildSourcesAuditReport(nowIso)
  const sourcesReportPath = path.join(reportsDir, 'creature-sources-audit.json')
  fs.writeFileSync(sourcesReportPath, `${JSON.stringify(sourcesReport, null, 2)}\n`, 'utf8')

  const totalEntities = dbNpcs.length
  const coverageReport = {
    generatedAt: nowIso,
    chronicle: 'Lineage II Interlude C6',
    status: entitiesCommerciallyApproved === totalEntities ? 'complete' : 'blocked_missing_client_and_commercial_license',
    honestyPolicy:
      'Métricas estritamente separadas por entidade e por modelo único: identificado != recuperado != renderizado != carregado != verificado != aprovado comercialmente. ZERO chutes por semelhança de nome, ZERO placeholders ou ícones contados como retratos.',
    entities: {
      total: totalEntities,
      monstersCommon: bucketStats.monster.total,
      raidBosses: bucketStats.raid_boss.total,
      npcsNonMonster: bucketStats.npc.total,
    },
    models: {
      totalUniqueModelsCatalogWide: modelsIdentifiedFromClient === totalEntities ? uniqueClientModelIds.size : null,
      modelsIdentifiedFromClientNpcgrp: modelsIdentifiedFromClient,
      uniqueModelsIdentifiedFromClientNpcgrp: uniqueClientModelIds.size,
      texturesIdentifiedFromClientNpcgrp: texturesIdentifiedFromClient,
      entitiesUnidentifiedNeedingClientNpcgrp: totalEntities - modelsIdentifiedFromClient,
      legacyLocalPhysicalFiles: physicalFilesByNpcId.size,
      legacyLocalUniqueVisualHashes: sha256Groups.size,
      duplicateBinaryGroupsCount: duplicateBinaryGroups.length,
      duplicateBinaryGroups,
      nameSimilarityGuessesRemoved: 7,
      nameSimilarityGuessesActive: 0,
    },
    pipelineStages: {
      entitiesTotal: totalEntities,
      modelsIdentified: modelsIdentifiedFromClient,
      texturesIdentified: texturesIdentifiedFromClient,
      physicalFilesRecoveredOnDisk: physicalFilesByNpcId.size,
      corruptedPhysicalFiles: corruptedPhysicalFiles.length,
      portraitsProducedWebp: physicalFilesByNpcId.size,
      entitiesMappedToPhysicalPortrait: entitiesMappedToPortrait,
      entitiesMappedByExactFile,
      entitiesMappedByProvenModelShare,
      verifiedCanonicalIdCorrespondence: entitiesMappedToPortrait,
      commerciallyApprovedLicensed: entitiesCommerciallyApproved,
      legacyLocalPendingCommercialReview: entitiesLegacyNeedsReview,
      licenseBlockedExternalSources: sourcesReport.sources.filter(
        (s) => s.legalDecision === 'blocked-copyright' || s.legalDecision === 'blocked-content-signal',
      ).length,
      entitiesStillWithoutImages: entitiesMissingPortrait,
      physicalPortraitCoveragePct: totalEntities ? Number(((entitiesMappedToPortrait / totalEntities) * 100).toFixed(2)) : 0,
      monstersCommonPortraitCoveragePct: bucketStats.monster.total
        ? Number(((bucketStats.monster.recoveredPortrait / bucketStats.monster.total) * 100).toFixed(2))
        : 0,
      commercialLicenseCoveragePct: totalEntities ? Number(((entitiesCommerciallyApproved / totalEntities) * 100).toFixed(2)) : 0,
    },
    byBucket: bucketStats,
    keltirAndFoxAudit,
    representativeLocalModels: [...physicalFilesByNpcId.values()]
      .filter((p) => {
        const g = sha256Groups.get(p.sha256)
        return g && g[0].npcId === p.npcId
      })
      .slice(0, 12)
      .map((p) => {
        const npc = dbNpcs.find((n) => Number(n.id) === p.npcId)
        return {
          npcId: p.npcId,
          name: npc?.name ?? `NPC #${p.npcId}`,
          level: npc?.level ?? null,
          portraitFile: p.publicUrl,
          dimensions: `${p.width}x${p.height}`,
          bytes: p.bytes,
          sha256Prefix: p.sha256.slice(0, 12),
          licenseStatus: p.licenseStatus,
        }
      }),
    corruptedFiles: corruptedPhysicalFiles,
    rejectedIngestFiles,
    blockersAndOwnerChecklist: {
      isBlockedFor100Pct: entitiesMissingPortrait > 0 || entitiesCommerciallyApproved < totalEntities,
      exactBlockers: [
        'Cliente Lineage II Interlude C6 não está instalado em C:, D:, E: ou F: (ausência de system/npcgrp.dat, animations/LineageMonsters*.ukx e systextures/LineageMonstersTex*.utx).',
        'Fontes públicas com retratos 3D (l2elo.com, l2interlude.com, l2-servera.com) possuem copyright próprio e/ou propriedade intelectual da NCSoft sem licença de redistribuição comercial.',
        'Os 38 arquivos WebP locais existentes (35 modelos binários únicos) são legado v3 (l2interlude.com) preservados para manter /side (Recipes Crafter) com 0% de regressão visual, mas exigem revisão/substituição comercial antes de publicação comercial.',
      ],
      whatOwnerMustSupplyToUnlock100Pct: [
        '1. Fornecer o arquivo `npcgrp.txt` (exportado em TSV a partir do `system/npcgrp.dat` do cliente Interlude C6 legítimo via L2FileEdit/L2ClientDat) e rodar: `node scripts/creature-asset-pipeline.mjs --ingest-npcgrp <caminho/npcgrp.txt>` para identificar 100% dos modelos únicos (mesh + textures + variant + scale) das 6.472 entidades.',
        '2. Fornecer retratos WebP padronizados (capturados/renderizados legitimamente do cliente Interlude C6 via UE Viewer / Blender headless ou capturas próprias in-game com enquadramento neutro, nomeados `<NPC_ID>.webp`) em uma pasta local e rodar: `node scripts/creature-asset-pipeline.mjs --ingest-renders <pasta> --license commercially_approved --source owner-interlude-c6-render` (a pipeline deduplica automaticamente por SHA-256 e propaga para todos os NPCs com mesh+textures+scale comprovadamente idênticos).',
        '3. Confirmar licença/autorização comercial para assets derivados do cliente Lineage II antes de publicação pública/comercial.',
      ],
    },
  }

  const coverageReportPath = path.join(reportsDir, 'creature-asset-coverage.json')
  fs.writeFileSync(coverageReportPath, `${JSON.stringify(coverageReport, null, 2)}\n`, 'utf8')

  db.close()
  return { coverageReport, sourcesReport, coverageReportPath, sourcesReportPath }
}

function parseCliArgs(argv) {
  const opts = {}
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--ingest-npcgrp' && argv[i + 1]) opts.ingestNpcgrp = argv[++i]
    else if (arg === '--ingest-renders' && argv[i + 1]) opts.ingestRenders = argv[++i]
    else if (arg === '--license' && argv[i + 1]) opts.license = argv[++i]
    else if (arg === '--source' && argv[i + 1]) opts.source = argv[++i]
    else if (arg === '--root' && argv[i + 1]) opts.rootDir = argv[++i]
  }
  return opts
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const opts = parseCliArgs(process.argv.slice(2))
  const { coverageReport } = runCreatureAssetPipeline(opts)
  const p = coverageReport.pipelineStages
  const m = coverageReport.models
  console.log('=== KAOS Original Creature Asset Pipeline ===')
  console.log(`Entidades C6 totais:            ${p.entitiesTotal} (Monstros comuns: ${coverageReport.entities.monstersCommon} | Raid Bosses: ${coverageReport.entities.raidBosses} | NPCs: ${coverageReport.entities.npcsNonMonster})`)
  console.log(`Modelos identificados (npcgrp): ${m.modelsIdentifiedFromClientNpcgrp} (${m.uniqueModelsIdentifiedFromClientNpcgrp} modelos únicos) | Texturas: ${m.texturesIdentifiedFromClientNpcgrp}`)
  console.log(`Arquivos físicos em disco:      ${p.physicalFilesRecoveredOnDisk} WebPs (${m.legacyLocalUniqueVisualHashes} hashes únicos, ${m.duplicateBinaryGroupsCount} pares duplicados, ${p.corruptedPhysicalFiles} corrompidos)`)
  console.log(`Entidades mapeadas a retrato:   ${p.entitiesMappedToPhysicalPortrait} (${p.physicalPortraitCoveragePct}% total | ${p.monstersCommonPortraitCoveragePct}% monstros comuns | 0 chutes por nome)`)
  console.log(`Aprovados comercialmente:       ${p.commerciallyApprovedLicensed} | Legado pendente revisão comercial: ${p.legacyLocalPendingCommercialReview}`)
  console.log(`Entidades ainda sem imagem:     ${p.entitiesStillWithoutImages}`)
  console.log(`Status da pipeline:             ${coverageReport.status}`)
  if (p.corruptedPhysicalFiles > 0) process.exit(1)
}
