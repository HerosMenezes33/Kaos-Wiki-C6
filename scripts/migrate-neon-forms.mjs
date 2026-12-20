import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { neon } from '@neondatabase/serverless'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const migrationsDir = path.join(root, 'database', 'migrations')
const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL
const execute = process.argv.includes('--execute')

if (!connectionString) {
  console.error('DATABASE_URL ou POSTGRES_URL não configurada.')
  process.exit(2)
}
if (!execute) {
  console.error('Modo seguro: use --execute somente em uma branch Neon controlada e após backup.')
  process.exit(2)
}
if (process.env.KAOS_ALLOW_NEON_MIGRATIONS !== 'true') {
  console.error('Defina KAOS_ALLOW_NEON_MIGRATIONS=true para autorizar explicitamente migrations.')
  process.exit(2)
}

const sql = neon(connectionString)
await sql.query(`CREATE TABLE IF NOT EXISTS kaos_schema_migrations (
  version text PRIMARY KEY,
  checksum_sha256 text NOT NULL,
  applied_at timestamptz NOT NULL DEFAULT now()
)`)

const files = fs.readdirSync(migrationsDir).filter((name) => /^\d+.*\.sql$/u.test(name)).sort()
for (const file of files) {
  const raw = fs.readFileSync(path.join(migrationsDir, file), 'utf8')
  const checksum = crypto.createHash('sha256').update(raw).digest('hex')
  const existing = await sql.query('SELECT checksum_sha256 FROM kaos_schema_migrations WHERE version=$1', [file])
  if (existing[0]) {
    if (existing[0].checksum_sha256 !== checksum) throw new Error(`Checksum divergente para migration já aplicada: ${file}`)
    console.log(`skip ${file}`)
    continue
  }
  const statements = raw
    .split(';')
    .map((statement) => statement.trim())
    .filter(Boolean)
  await sql.transaction((tx) => [
    tx.query("SELECT pg_advisory_xact_lock(hashtext('kaos-atlas-forms-migrations'))"),
    ...statements.map((statement) => tx.query(statement)),
    tx.query('INSERT INTO kaos_schema_migrations(version,checksum_sha256) VALUES ($1,$2)', [file, checksum]),
  ])
  console.log(`applied ${file}`)
}

console.log(`Migrations concluídas: ${files.length} arquivo(s).`)
