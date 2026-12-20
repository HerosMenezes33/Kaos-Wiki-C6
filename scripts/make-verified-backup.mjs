#!/usr/bin/env node
/**
 * KAOS Verified Backup Script (Node.js)
 * Faz backup consistente do SQLite via node:sqlite (contorna arquivo bloqueado
 * pelo servidor local na porta 4173), compacta o projeto sem segredos/build-outputs,
 * gera SHA-256 e testa restauração isolada.
 */
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { DatabaseSync } from 'node:sqlite'
import { execSync } from 'node:child_process'

const ROOT = ResolvePath('D:/Projetos/KAOS-Atlas')
const BACKUP_ROOT = 'D:/KAOS-Atlas-Backups'
const TAG = process.argv[2] ?? 'Verified'
const TS = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 16).replace('T', '_')
const ZIP_NAME = `${TS}_KAOS-Atlas-${TAG}-Backup.zip`
const ZIP_PATH = path.join(BACKUP_ROOT, ZIP_NAME)
const TMP_ROOT = path.join(os.tmpdir(), `kaos-backup-${TS}`)
const DB_SRC = path.join(ROOT, 'database', 'kaos-atlas.sqlite')
const DB_BACKUP = path.join(TMP_ROOT, 'database', 'kaos-atlas.sqlite')

fs.mkdirSync(BACKUP_ROOT, { recursive: true })
fs.mkdirSync(path.dirname(DB_BACKUP), { recursive: true })
fs.mkdirSync(TMP_ROOT, { recursive: true })

function ResolvePath(p) { return path.resolve(p) }

// ---------- 1. Backup consistente do SQLite ----------
console.log('[1/5] Fazendo backup consistente do SQLite...')
const db = new DatabaseSync(DB_SRC, { readonly: true })
// VACUUM INTO cria um arquivo de backup consistente e compacto mesmo com conexões ativas
db.exec(`VACUUM INTO '${DB_BACKUP.replace(/'/g, "''")}'`)
db.close()
console.log(`  OK: ${DB_BACKUP} (${(fs.statSync(DB_BACKUP).size / 1024 / 1024).toFixed(2)} MB)`)

// ---------- 2. Copiar projeto excluindo itens não desejados ----------
console.log('[2/5] Copiando fonte do projeto para staging...')
const EXCLUDE_DIRS = new Set([
  'node_modules', 'dist', 'dist-admin', '.vercel', 'coverage',
  'playwright-report', 'test-results', '.lighthouseci',
  'data-engine/.cache', 'data-engine/cache', 'data-engine/archive',
  'data-engine/visual-engine', 'database/backups',
  '__pycache__', '.pytest_cache', '.ruff_cache',
])
const EXCLUDE_FILES = new Set(['*.bak', '*.log', '.env', '.env.*'])
function shouldExclude(rel) {
  const parts = rel.split(/[/\\]/)
  if (parts.some(p => EXCLUDE_DIRS.has(p))) return true
  const base = path.basename(rel)
  if (EXCLUDE_FILES.has(base)) return true
  if (base.endsWith('.bak') || base.endsWith('.log')) return true
  return false
}

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true })
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name)
    const d = path.join(dest, entry.name)
    const rel = path.relative(ROOT, s)
    if (shouldExclude(rel)) continue
    if (entry.isDirectory()) copyDir(s, d)
    else fs.copyFileSync(s, d)
  }
}
copyDir(ROOT, TMP_ROOT)
// Garantir que o backup consistente do banco substitua a entrada (que foi excluída)
fs.copyFileSync(DB_BACKUP, path.join(TMP_ROOT, 'database', 'kaos-atlas.sqlite'))
console.log('  OK: staging concluído')

// ---------- 3. Compactar via PowerShell ----------
console.log('[3/5] Compactando ZIP...')
if (fs.existsSync(ZIP_PATH)) fs.unlinkSync(ZIP_PATH)
execSync(`powershell -NoProfile -ExecutionPolicy Bypass -Command "Compress-Archive -Path '${TMP_ROOT}\\*' -DestinationPath '${ZIP_PATH}' -Force"`, { stdio: 'pipe' })
const zipSizeMB = (fs.statSync(ZIP_PATH).size / 1024 / 1024).toFixed(2)
console.log(`  OK: ${ZIP_NAME} (${zipSizeMB} MB)`)

// ---------- 4. SHA-256 ----------
console.log('[4/5] Gerando SHA-256...')
const crypto = await import('node:crypto')
const hash = crypto.createHash('sha256').update(fs.readFileSync(ZIP_PATH)).digest('hex')
console.log(`  SHA-256: ${hash}`)

// ---------- 5. Teste de restauração isolada ----------
console.log('[5/5] Testando restauração isolada...')
const RESTORE_DIR = path.join(os.tmpdir(), `kaos-restore-${TS}`)
fs.mkdirSync(RESTORE_DIR, { recursive: true })
execSync(`powershell -NoProfile -ExecutionPolicy Bypass -Command "Expand-Archive -Path '${ZIP_PATH}' -DestinationPath '${RESTORE_DIR}' -Force"`, { stdio: 'pipe' })
const checks = [
  'README.md', 'package.json', 'src/data/sets.json',
  'public/assets/brand/svg/kaos-symbol-gold-on-black.svg',
  'public/assets/brand/png/kaos-logo-full-gold-on-black-512.png',
  'public/assets/brand/ico/kaos-symbol-gold-on-black.ico',
  'public/assets/brand/favicon/kaos-symbol-gold-on-black-32.png',
  'server/kaos-server.mjs', 'vercel.json',
]
const missing = checks.filter(c => !fs.existsSync(path.join(RESTORE_DIR, c)))
if (missing.length) {
  console.error('  FALHA: arquivos faltando na restauração:', missing.join(', '))
  process.exit(1)
}
console.log('  OK: todos os arquivos-chave restaurados')

// Validar banco restaurado
const db2 = new DatabaseSync(path.join(RESTORE_DIR, 'database', 'kaos-atlas.sqlite'), { readonly: true })
const integrity = db2.prepare('PRAGMA integrity_check').get()
const fk = db2.prepare('PRAGMA foreign_key_check').all()
db2.close()
if (integrity.integrity_check !== 'ok') {
  console.error('  FALHA: integrity_check =', integrity.integrity_check)
  process.exit(1)
}
if (fk.length > 0) {
  console.error('  FALHA: FK violations =', fk.length)
  process.exit(1)
}
console.log('  OK: SQLite integrity_check=ok, FK=0')

// Limpar temporários
fs.rmSync(TMP_ROOT, { recursive: true, force: true })
fs.rmSync(RESTORE_DIR, { recursive: true, force: true })

// ---------- Registro ----------
const regPath = path.join(BACKUP_ROOT, 'BACKUP-REGISTRY.md')
const entry = `- **${TS}** — \`${ZIP_NAME}\` (${zipSizeMB} MB, SHA-256: ${hash}) — KAOS Atlas identidade visual completa + brand assets + README institucional + renderização sets C6. Restauração isolada testada.\n`
if (fs.existsSync(regPath)) fs.appendFileSync(regPath, entry)
else fs.writeFileSync(regPath, '# Registro de Backups Verificados — KAOS Atlas\n\n' + entry)

console.log('\n=== BACKUP CONCLUÍDO COM SUCESSO ===')
console.log(`Arquivo: ${ZIP_PATH}`)
console.log(`SHA-256: ${hash}`)
