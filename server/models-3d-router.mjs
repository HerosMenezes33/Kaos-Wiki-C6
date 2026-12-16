import fs from 'node:fs'
import path from 'node:path'

const PRIMARY_MODELS_ROOT = path.resolve(
  process.env.KAOS_MODELS_3D_DIR || 'D:/KAOS-Research/L2Tools-Local/recovered-assets/models/builder/v1',
)
const PILOT_MODELS_ROOT = path.resolve('public', 'assets', '3d-pilot')
const MODELS_V1_ROOT = fs.existsSync(PRIMARY_MODELS_ROOT) ? PRIMARY_MODELS_ROOT : PILOT_MODELS_ROOT

const ALLOWED_RACES = new Set([
  'MFighter',
  'FFighter',
  'MMagic',
  'FMagic',
  'MElf',
  'FElf',
  'MDarkElf',
  'FDarkElf',
  'MOrc',
  'FOrc',
  'MShaman',
  'FShaman',
  'MDwarf',
  'FDwarf',
])

const ASSET_MIMES = {
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.json': 'application/json; charset=utf-8',
}

let weaponsCache = null
const raceCache = new Map()

function loadWeaponsManifest() {
  if (weaponsCache !== null) return weaponsCache
  const fp = path.join(MODELS_V1_ROOT, 'weapons.json')
  if (!fs.existsSync(fp)) {
    weaponsCache = { items: {} }
    return weaponsCache
  }
  try {
    weaponsCache = JSON.parse(fs.readFileSync(fp, 'utf8'))
  } catch {
    weaponsCache = { items: {} }
  }
  return weaponsCache
}

function loadRaceManifest(raceKey) {
  if (!ALLOWED_RACES.has(raceKey)) return null
  if (raceCache.has(raceKey)) return raceCache.get(raceKey)
  const fp = path.join(MODELS_V1_ROOT, raceKey, 'manifest.json')
  if (!fs.existsSync(fp)) return null
  try {
    const parsed = JSON.parse(fs.readFileSync(fp, 'utf8'))
    raceCache.set(raceKey, parsed)
    return parsed
  } catch {
    return null
  }
}

function sendJson(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'public, max-age=300',
  })
  res.end(JSON.stringify(payload))
}

function assetExists(relPath) {
  if (!relPath || typeof relPath !== 'string') return false
  const resolved = path.resolve(MODELS_V1_ROOT, relPath)
  if (!resolved.startsWith(MODELS_V1_ROOT + path.sep)) return false
  return fs.existsSync(resolved) && fs.statSync(resolved).isFile()
}

function normalizeParts(rawParts) {
  if (!Array.isArray(rawParts)) return []
  return rawParts
    .filter((p) => p && typeof p.model === 'string' && assetExists(p.model))
    .map((p) => ({
      model: p.model,
      socket: p.socket || null,
      materials: Array.isArray(p.materials)
        ? p.materials
            .filter((m) => m && typeof m.file === 'string' && assetExists(m.file))
            .map((m) => ({ file: m.file, alpha: m.alpha || 'OPAQUE' }))
        : [],
    }))
}

export function handleModels3dRequest(req, res, urlObj) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return false
  const pathname = urlObj.pathname

  if (pathname === '/api/3d-manifest/summary') {
    const available = fs.existsSync(MODELS_V1_ROOT)
    const weapons = loadWeaponsManifest()
    return (
      sendJson(res, 200, {
        ok: true,
        available,
        weaponsCount: Object.keys(weapons.items || {}).length,
        racesCount: ALLOWED_RACES.size,
        races: Array.from(ALLOWED_RACES),
      }),
      true
    )
  }

  const itemMatch = pathname.match(/^\/api\/3d-manifest\/item\/(\d+)$/)
  if (itemMatch) {
    const itemId = itemMatch[1]
    const weapons = loadWeaponsManifest()
    const wEntry = weapons.items?.[itemId]
    if (wEntry) {
      const parts = normalizeParts(wEntry.parts || [])
      if (parts.length > 0) {
        return (
          sendJson(res, 200, {
            ok: true,
            found: true,
            kind: 'weapon',
            itemId: Number(itemId),
            handness: wEntry.handness ?? null,
            parts,
          }),
          true
        )
      }
    }
    const racePref = urlObj.searchParams.get('race') || 'MFighter'
    const raceMan = loadRaceManifest(ALLOWED_RACES.has(racePref) ? racePref : 'MFighter')
    const aEntry = raceMan?.items?.[itemId]
    if (Array.isArray(aEntry)) {
      const parts = normalizeParts(aEntry)
      if (parts.length > 0) {
        return (
          sendJson(res, 200, {
            ok: true,
            found: true,
            kind: 'armor',
            race: ALLOWED_RACES.has(racePref) ? racePref : 'MFighter',
            itemId: Number(itemId),
            parts,
          }),
          true
        )
      }
    }
    return sendJson(res, 200, { ok: true, found: false, itemId: Number(itemId), parts: [] }), true
  }

  const raceMatch = pathname.match(/^\/api\/3d-manifest\/race\/([A-Za-z0-9_-]+)$/)
  if (raceMatch) {
    const raceKey = raceMatch[1]
    if (!ALLOWED_RACES.has(raceKey)) {
      return sendJson(res, 404, { ok: false, error: 'Race rig não reconhecido.' }), true
    }
    const man = loadRaceManifest(raceKey)
    if (!man) {
      return sendJson(res, 404, { ok: false, error: 'Manifesto 3D não encontrado localmente.' }), true
    }
    const defaultsFlat = []
    if (man.defaults && typeof man.defaults === 'object') {
      for (const slotVal of Object.values(man.defaults)) {
        if (Array.isArray(slotVal)) defaultsFlat.push(...slotVal)
        else if (slotVal && typeof slotVal === 'object') defaultsFlat.push(slotVal)
      }
    }
    const armorIds = (urlObj.searchParams.get('armorIds') || '')
      .split(',')
      .map((s) => s.trim())
      .filter((s) => /^\d+$/.test(s))
    const equippedArmorParts = []
    for (const id of armorIds) {
      if (Array.isArray(man.items?.[id])) {
        equippedArmorParts.push(...normalizeParts(man.items[id]))
      }
    }
    const weaponId = urlObj.searchParams.get('weaponId') || ''
    let weaponParts = []
    if (/^\d+$/.test(weaponId)) {
      const wEntry = loadWeaponsManifest().items?.[weaponId]
      if (wEntry?.parts) weaponParts = normalizeParts(wEntry.parts)
    }

    return (
      sendJson(res, 200, {
        ok: true,
        raceKey,
        rig: typeof man.rig === 'string' && assetExists(man.rig) ? man.rig : null,
        face: normalizeParts(man.face || []),
        defaults: normalizeParts(defaultsFlat),
        equippedArmor: equippedArmorParts,
        equippedWeapon: weaponParts,
        clips: Array.isArray(man.clips) ? man.clips : [],
        itemsCount: Object.keys(man.items || {}).length,
      }),
      true
    )
  }

  if (pathname.startsWith('/api/3d-assets/')) {
    let relPath
    try {
      relPath = decodeURIComponent(pathname.slice('/api/3d-assets/'.length))
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Caminho inválido.' }), true
    }
    if (!relPath || relPath.includes('..') || relPath.includes('\\')) {
      return sendJson(res, 403, { ok: false, error: 'Acesso bloqueado.' }), true
    }
    const resolved = path.resolve(MODELS_V1_ROOT, relPath)
    if (!resolved.startsWith(MODELS_V1_ROOT + path.sep)) {
      return sendJson(res, 403, { ok: false, error: 'Path traversal bloqueado.' }), true
    }
    const ext = path.extname(resolved).toLowerCase()
    const mime = ASSET_MIMES[ext]
    if (!mime) {
      return sendJson(res, 403, { ok: false, error: 'Extensão não permitida para asset 3D.' }), true
    }
    if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
      return sendJson(res, 404, { ok: false, error: 'Asset 3D não encontrado.' }), true
    }
    const buf = fs.readFileSync(resolved)
    res.writeHead(200, {
      'Content-Type': mime,
      'Content-Length': String(buf.length),
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    })
    if (req.method === 'HEAD') res.end()
    else res.end(buf)
    return true
  }

  return false
}
