import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { neon } from '@neondatabase/serverless'

const root = path.resolve(import.meta.dirname, '..')
const dbPath = process.env.KAOS_DB_PATH ? path.resolve(process.env.KAOS_DB_PATH) : path.join(root, 'database', 'kaos-atlas.sqlite')
const execute = process.argv.includes('--execute')
const backupArg = process.argv.find((arg) => arg.startsWith('--backup-dir='))
const db = new DatabaseSync(dbPath)
const integrity = db.prepare('PRAGMA integrity_check').get().integrity_check
if (integrity !== 'ok') throw new Error(`SQLite inválido: ${integrity}`)
const rows = db.prepare('SELECT * FROM community_submissions ORDER BY id').all()
const summary = rows.reduce((acc, row) => {
  const key = `${row.kind}:${row.status}`
  acc[key] = (acc[key] || 0) + 1
  return acc
}, {})
console.log(JSON.stringify({ mode: execute ? 'execute' : 'dry-run', dbPath, integrity, total: rows.length, summary }, null, 2))

if (!execute) {
  db.close()
  process.exit(0)
}
if (process.env.KAOS_ALLOW_REAL_DATA_MIGRATION !== 'true') throw new Error('KAOS_ALLOW_REAL_DATA_MIGRATION=true é obrigatório.')
if (!backupArg) throw new Error('Informe --backup-dir=<diretório seguro>.')
const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL
if (!connectionString) throw new Error('DATABASE_URL ou POSTGRES_URL não configurada.')

const backupDir = path.resolve(backupArg.slice('--backup-dir='.length))
fs.mkdirSync(backupDir, { recursive: true })
db.exec('PRAGMA wal_checkpoint(FULL)')
const stamp = new Date().toISOString().replace(/[:.]/gu, '-')
const backupPath = path.join(backupDir, `kaos-atlas-before-neon-${stamp}.sqlite`)
fs.copyFileSync(dbPath, backupPath, fs.constants.COPYFILE_EXCL)
const backupDb = new DatabaseSync(backupPath, { readOnly: true })
const backupIntegrity = backupDb.prepare('PRAGMA integrity_check').get().integrity_check
const backupCount = backupDb.prepare('SELECT COUNT(*) AS count FROM community_submissions').get().count
backupDb.close()
if (backupIntegrity !== 'ok' || Number(backupCount) !== rows.length) throw new Error('Backup SQLite falhou na validação.')

const sql = neon(connectionString)
let migrated = 0
for (const row of rows) {
  if (['feedback', 'suggestion'].includes(row.kind)) {
    await sql.query(
      `INSERT INTO feedback_submissions (subject,message,name,status,created_at,updated_at,legacy_source,legacy_id)
       VALUES ($1,$2,$3,$4,$5,$5,'sqlite-community_submissions',$6)
       ON CONFLICT (legacy_source,legacy_id) DO NOTHING`,
      [row.title, row.description || '', row.author_name || '', row.status === 'approved' ? 'resolved' : 'new', row.created_at, row.id],
    )
  } else {
    await sql.query(
      `INSERT INTO community_submissions (kind,title,description,entity_ref,author_name,media_url,media_mime,media_size_bytes,media_sha256,status,moderation_note,moderated_by,moderated_at,created_at,updated_at,legacy_source,legacy_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$14,'sqlite-community_submissions',$15)
       ON CONFLICT (legacy_source,legacy_id) DO NOTHING`,
      [row.kind, row.title, row.description || '', row.entity_ref || '', row.author_name || 'Jogador C6', row.media_path || null, row.media_mime || null, row.media_size_bytes || 0, row.media_sha256 || null, row.status, row.moderation_note || '', row.moderated_by ? String(row.moderated_by) : null, row.moderated_at || null, row.created_at, row.id],
    )
  }
  migrated += 1
}
db.close()
console.log(JSON.stringify({ ok: true, migrated, backupPath, backupIntegrity, backupCount }, null, 2))
