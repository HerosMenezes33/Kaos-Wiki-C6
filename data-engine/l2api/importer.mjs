import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

export const L2API_CACHE_DIR = path.resolve('data-engine', 'cache', 'l2api', 'interlude')
export const L2API_RAW_BASE = 'https://raw.githubusercontent.com/cuteshaun/lineage2-api/main/data/generated/interlude/'

export const L2API_FILES = [
  'items.json',
  'npcs.json',
  'skills.json',
  'spawns.json',
  'drops.json',
  'classes.json',
  'buylists.json',
  'questname.json',
  'recipes.json',
  'quests.json',
  'hennas.json',
  'multisells.json',
  'huntingzones.json',
  'spellbooks.json',
  'armor-sets.json',
  'regions.json',
]

/**
 * KAOS Data Importer — Importador reproduzível offline-first dos datasets estruturados L2API (MIT / aCis Interlude).
 * Só acessa rede se `--refresh` for passado explicitamente ou se algum arquivo ainda não existir no cache local.
 */
export async function importL2ApiDatasets({ refresh = false } = {}) {
  fs.mkdirSync(L2API_CACHE_DIR, { recursive: true })
  const datasets = {}
  const fileAudit = {}

  for (const filename of L2API_FILES) {
    const localPath = path.join(L2API_CACHE_DIR, filename)
    let fromCache = true

    if (refresh || !fs.existsSync(localPath)) {
      const resp = await fetch(L2API_RAW_BASE + filename, {
        headers: { 'User-Agent': 'KAOS-Atlas-DataEngine/1.0' },
      })
      if (!resp.ok) {
        throw new Error(`Falha ao baixar ${filename}: HTTP ${resp.status}`)
      }
      const buf = Buffer.from(await resp.arrayBuffer())
      fs.writeFileSync(localPath, buf)
      fromCache = false
    }

    const buf = fs.readFileSync(localPath)
    const sha256 = crypto.createHash('sha256').update(buf).digest('hex')
    const parsed = JSON.parse(buf.toString('utf8'))
    datasets[filename.replace('.json', '')] = parsed
    fileAudit[filename] = {
      bytes: buf.length,
      sha256,
      fromCache,
      count: Array.isArray(parsed) ? parsed.length : Object.keys(parsed).length,
    }
  }

  return {
    sourceId: 'l2api-acis-interlude',
    repoUrl: 'https://github.com/cuteshaun/lineage2-api',
    apiDocsUrl: 'https://l2api.dev/docs',
    license: 'MIT (código/esquema comunitário; dados derivados de aCis + .dat Interlude C6; não afiliado à NCSoft)',
    chronicle: 'Interlude C6',
    ptsEquivalenceWarning: 'Base aCis — diferenças específicas de PTS/L2OFF devem ser validadas via cruzamento de fontes.',
    importedAt: new Date().toISOString(),
    fileAudit,
    datasets,
  }
}
