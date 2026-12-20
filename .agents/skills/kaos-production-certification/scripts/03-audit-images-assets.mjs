import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const outFile = path.join(root, 'artifacts', 'release-audit', 'evidence', 'images-assets.json')
fs.mkdirSync(path.dirname(outFile), { recursive: true })

const assetsRoot = path.join(root, 'public', 'assets')
const imgExts = new Set(['.png', '.webp', '.jpg', '.jpeg', '.gif', '.ico', '.svg'])

function walk(dir) {
  const out = []
  if (!fs.existsSync(dir)) return out
  const stack = [dir]
  while (stack.length > 0) {
    const cur = stack.pop()
    for (const e of fs.readdirSync(cur, { withFileTypes: true })) {
      const full = path.join(cur, e.name)
      if (e.isDirectory()) stack.push(full)
      else if (imgExts.has(path.extname(e.name).toLowerCase())) out.push(full)
    }
  }
  return out
}

function checkMagicBytes(ext, buf) {
  if (buf.length === 0) return { valid: false, reason: '0-byte file' }
  if (ext === '.png') {
    return buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47
      ? { valid: true }
      : { valid: false, reason: `Invalid PNG header (${buf.subarray(0, 4).toString('hex')})` }
  }
  if (ext === '.jpg' || ext === '.jpeg') {
    return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff
      ? { valid: true }
      : { valid: false, reason: `Invalid JPEG header (${buf.subarray(0, 4).toString('hex')})` }
  }
  if (ext === '.webp') {
    const riff = buf.subarray(0, 4).toString('ascii') === 'RIFF'
    const webp = buf.subarray(8, 12).toString('ascii') === 'WEBP'
    return riff && webp ? { valid: true } : { valid: false, reason: 'Invalid WebP RIFF/WEBP header' }
  }
  if (ext === '.gif') {
    const sig = buf.subarray(0, 6).toString('ascii')
    return sig === 'GIF87a' || sig === 'GIF89a' ? { valid: true } : { valid: false, reason: 'Invalid GIF header' }
  }
  if (ext === '.ico') {
    return buf.length >= 4 && ((buf[0] === 0 && buf[1] === 0 && buf[2] === 1 && buf[3] === 0) || (buf[0] === 0x89 && buf[1] === 0x50))
      ? { valid: true }
      : { valid: false, reason: 'Invalid ICO header' }
  }
  if (ext === '.svg') {
    const head = buf.subarray(0, 512).toString('utf8')
    return /<svg[\s>]/i.test(head) ? { valid: true } : { valid: false, reason: 'Missing <svg> tag' }
  }
  return { valid: true }
}

const files = walk(assetsRoot)
const shaMap = new Map()
const corrupted = []
const oversized = []
const byExt = {}
let totalBytes = 0

for (const f of files) {
  const ext = path.extname(f).toLowerCase()
  byExt[ext] = (byExt[ext] || 0) + 1
  const buf = fs.readFileSync(f)
  totalBytes += buf.length
  const rel = path.relative(root, f).replace(/\\/g, '/')
  const chk = checkMagicBytes(ext, buf)
  if (!chk.valid) {
    corrupted.push({ file: rel, reason: chk.reason, size: buf.length })
  }
  if (buf.length > 2 * 1024 * 1024) {
    oversized.push({ file: rel, sizeKB: Math.round(buf.length / 1024) })
  }
  const hash = crypto.createHash('sha256').update(buf).digest('hex')
  const arr = shaMap.get(hash) || []
  arr.push(rel)
  shaMap.set(hash, arr)
}

const duplicateGroups = []
let duplicateExtraFiles = 0
for (const [hash, list] of shaMap.entries()) {
  if (list.length > 1) {
    duplicateExtraFiles += list.length - 1
    duplicateGroups.push({ sha256: hash.slice(0, 12), count: list.length, files: list.slice(0, 5) })
  }
}

// Check favicon & institutional OG presence
const requiredAssets = [
  'public/assets/brand/kaos-wiki/favicons/favicon.ico',
  'public/assets/brand/kaos-wiki/favicons/favicon-16x16.png',
  'public/assets/brand/kaos-wiki/favicons/favicon-32x32.png',
  'public/assets/brand/kaos-wiki/favicons/apple-touch-icon.png',
  'public/assets/brand/kaos-wiki/institutional/kaos-wiki-share-og-1200x630.png',
  'public/assets/l2-icons/skill4717.png',
]
const missingRequired = requiredAssets.filter((r) => !fs.existsSync(path.join(root, r)))

const findings = []
if (corrupted.length > 0) {
  findings.push({ id: 'IMG-CORRUPTED', category: 'images', severity: 'HIGH', summary: `${corrupted.length} image files failed binary magic-byte validation`, details: corrupted.slice(0, 20) })
}
if (missingRequired.length > 0) {
  findings.push({ id: 'IMG-MISSING-REQUIRED', category: 'images', severity: 'HIGH', summary: `${missingRequired.length} required brand/favicon assets missing`, details: missingRequired })
}
if (oversized.length > 0) {
  findings.push({ id: 'IMG-OVERSIZED', category: 'images', severity: 'LOW', summary: `${oversized.length} image files exceed 2 MB`, details: oversized.slice(0, 15) })
}

const report = {
  generatedAt: new Date().toISOString(),
  totalFilesScanned: files.length,
  totalSizeMB: Number((totalBytes / (1024 * 1024)).toFixed(2)),
  byExtension: byExt,
  corruptedCount: corrupted.length,
  corrupted: corrupted.slice(0, 30),
  oversizedCount: oversized.length,
  oversized: oversized.slice(0, 20),
  duplicateGroupCount: duplicateGroups.length,
  duplicateExtraFiles,
  duplicateSample: duplicateGroups.slice(0, 15),
  missingRequired,
  findings,
}

fs.writeFileSync(outFile, JSON.stringify(report, null, 2), 'utf8')
console.log(JSON.stringify({
  ok: true,
  output: path.relative(root, outFile),
  totalFilesScanned: files.length,
  totalSizeMB: report.totalSizeMB,
  corruptedCount: corrupted.length,
  duplicateGroupCount: duplicateGroups.length,
  missingRequired: missingRequired.length,
}))
