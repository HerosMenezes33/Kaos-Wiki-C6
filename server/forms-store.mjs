import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Client, neon } from '@neondatabase/serverless'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const MIGRATIONS_DIR = path.resolve(__dirname, '..', 'database', 'migrations')

const TABLES = Object.freeze({
  contact: 'contact_messages',
  feedback: 'feedback_submissions',
  bug_report: 'bug_reports',
  content_correction: 'content_corrections',
  partnership: 'partnership_requests',
  community: 'community_submissions',
})

const PRIVATE_FIELDS = new Set(['email_ciphertext', 'email_hash', 'request_ip_hash', 'user_agent', 'response_body'])

function secretBuffer(name, minBytes = 32) {
  const raw = String(process.env[name] || '')
  if (!raw) return null
  let value
  try {
    value = Buffer.from(raw, 'base64url')
  } catch {
    value = Buffer.from(raw, 'utf8')
  }
  if (value.length < minBytes) throw new Error(`${name} precisa ter no mínimo ${minBytes} bytes.`)
  return value.subarray(0, minBytes)
}

function encryptPii(value, key) {
  if (!value) return null
  if (!key) throw new Error('KAOS_FORMS_PII_KEY não configurada.')
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return Buffer.concat([iv, tag, encrypted]).toString('base64url')
}

function decryptPii(value, key) {
  if (!value || !key) return null
  const packed = Buffer.from(value, 'base64url')
  const iv = packed.subarray(0, 12)
  const tag = packed.subarray(12, 28)
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv)
  decipher.setAuthTag(tag)
  return Buffer.concat([decipher.update(packed.subarray(28)), decipher.final()]).toString('utf8')
}

function keyedHash(value, key) {
  if (!value || !key) return null
  return crypto.createHmac('sha256', key).update(value).digest('hex')
}

function maskEmail(value) {
  if (!value) return null
  const [local, domain] = value.split('@')
  return `${local.slice(0, 1)}***@${domain}`
}

function cleanAdminRow(row, piiKey, includePii) {
  const output = { ...row }
  if (includePii && output.email_ciphertext) output.email = decryptPii(output.email_ciphertext, piiKey)
  for (const key of PRIVATE_FIELDS) delete output[key]
  return output
}

export function createFormsStore(connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL) {
  if (!connectionString) return null
  const sql = neon(connectionString)
  const piiKey = secretBuffer('KAOS_FORMS_PII_KEY')
  const hashKey = secretBuffer('KAOS_FORMS_HASH_KEY') || piiKey
  if (!piiKey || !hashKey) throw new Error('Chaves KAOS_FORMS_PII_KEY e KAOS_FORMS_HASH_KEY são obrigatórias com Neon.')

  let schemaCheckedPromise = null

  async function ensureFormsSchemaOnce() {
    if (!schemaCheckedPromise) {
      schemaCheckedPromise = (async () => {
        const reg = await sql.query("SELECT to_regclass('public.community_submissions') AS tbl")
        if (reg[0]?.tbl) return
        const migFile = '001_operational_forms.sql'
        const migSql = fs.readFileSync(path.join(MIGRATIONS_DIR, migFile), 'utf8')
        const checksum = crypto.createHash('sha256').update(migSql).digest('hex')
        const client = new Client({ connectionString, connectionTimeoutMillis: 10000 })
        await client.connect()
        try {
          await client.query('BEGIN')
          try {
            await client.query("SELECT pg_advisory_xact_lock(hashtext('kaos-atlas-forms-migrations'))")
            await client.query(migSql)
            await client.query(
              'INSERT INTO kaos_schema_migrations(version, checksum_sha256) VALUES ($1, $2) ON CONFLICT (version) DO NOTHING',
              [migFile, checksum],
            )
            await client.query('COMMIT')
          } catch (err) {
            await client.query('ROLLBACK').catch(() => {})
            throw err
          }
        } finally {
          await client.end().catch(() => {})
        }
      })().catch((err) => {
        schemaCheckedPromise = null
        throw err
      })
    }
    return schemaCheckedPromise
  }

  async function rateLimit(subject, formType, limit = 6, windowSeconds = 600) {
    await ensureFormsSchemaOnce()
    const subjectHash = keyedHash(subject, hashKey)
    const windowMs = windowSeconds * 1000
    const windowStart = new Date(Math.floor(Date.now() / windowMs) * windowMs).toISOString()
    const rows = await sql.query(
      `INSERT INTO form_rate_limits (subject_hash, form_type, window_started_at, request_count)
       VALUES ($1, $2, $3, 1)
       ON CONFLICT (subject_hash, form_type, window_started_at)
       DO UPDATE SET request_count = form_rate_limits.request_count + 1
       RETURNING request_count`,
      [subjectHash, formType, windowStart],
    )
    return { allowed: Number(rows[0].request_count) <= limit, retryAfter: windowSeconds }
  }

  async function getIdempotent(key) {
    if (!key) return null
    await ensureFormsSchemaOnce()
    const rows = await sql.query(
      'SELECT response_json FROM form_idempotency_keys WHERE idempotency_key = $1 AND expires_at > now()',
      [key],
    )
    return rows[0]?.response_json || null
  }

  async function saveIdempotent(key, type, id, response) {
    if (!key) return
    await sql.query(
      `INSERT INTO form_idempotency_keys (idempotency_key, form_type, submission_id, response_json, expires_at)
       VALUES ($1, $2, $3, $4::jsonb, now() + interval '24 hours') ON CONFLICT (idempotency_key) DO NOTHING`,
      [key, type, String(id), JSON.stringify(response)],
    )
  }

  async function create(input, context) {
    await ensureFormsSchemaOnce()
    const table = TABLES[input.type]
    if (!table) throw new Error('Tipo de formulário sem tabela.')
    const emailCiphertext = encryptPii(input.email, piiKey)
    const emailHash = keyedHash(input.email, hashKey)
    const emailMasked = maskEmail(input.email)
    const base = [
      input.subject,
      input.message,
      input.name,
      emailCiphertext,
      emailHash,
      emailMasked,
      input.locale,
      input.sourceUrl,
      keyedHash(context.ip, hashKey),
      String(context.userAgent || '').slice(0, 500),
    ]
    let query
    let params
    if (input.type === 'feedback') {
      query = `INSERT INTO ${table} (subject,message,name,email_ciphertext,email_hash,email_masked,locale,source_url,request_ip_hash,user_agent,category) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id,status,created_at`
      params = [...base, input.category]
    } else if (input.type === 'bug_report') {
      query = `INSERT INTO ${table} (subject,message,name,email_ciphertext,email_hash,email_masked,locale,source_url,request_ip_hash,user_agent,severity,reproduction_steps,expected_behavior,actual_behavior) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING id,status,created_at`
      params = [...base, input.severity, input.reproductionSteps, input.expectedBehavior, input.actualBehavior]
    } else if (input.type === 'content_correction') {
      query = `INSERT INTO ${table} (subject,message,name,email_ciphertext,email_hash,email_masked,locale,source_url,request_ip_hash,user_agent,entity_ref,proposed_value,evidence_url) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id,status,created_at`
      params = [...base, input.entityRef, input.proposedValue, input.evidenceUrl]
    } else if (input.type === 'partnership') {
      query = `INSERT INTO ${table} (subject,message,name,email_ciphertext,email_hash,email_masked,locale,source_url,request_ip_hash,user_agent,organization,website_url) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id,status,created_at`
      params = [...base, input.organization, input.websiteUrl]
    } else if (input.type === 'community') {
      query = `INSERT INTO ${table} (kind,title,description,entity_ref,author_name,media_url,media_storage_key,media_mime,media_size_bytes,media_sha256,status,locale,source_url,request_ip_hash,user_agent) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'pending',$11,$12,$13,$14) RETURNING id,status,created_at`
      params = [input.kind, input.subject, input.message, input.entityRef, input.name || 'Jogador C6', input.media?.url || null, input.media?.key || null, input.media?.mime || null, input.media?.size || 0, input.media?.sha256 || null, input.locale, input.sourceUrl, keyedHash(context.ip, hashKey), String(context.userAgent || '').slice(0, 500)]
    } else {
      query = `INSERT INTO ${table} (subject,message,name,email_ciphertext,email_hash,email_masked,locale,source_url,request_ip_hash,user_agent) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id,status,created_at`
      params = base
    }
    const rows = await sql.query(query, params)
    const row = rows[0]
    await audit(null, 'anonymous', 'form.created', input.type, row.id, {}, context.ip)
    return row
  }

  async function audit(actorId, actorRole, action, type, id, changes, ip) {
    await sql.query(
      `INSERT INTO form_audit_log (actor_id,actor_role,action,form_type,submission_id,changes_json,request_ip_hash)
       VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7)`,
      [actorId, actorRole || 'anonymous', action, type, id ? String(id) : null, JSON.stringify(changes || {}), keyedHash(ip, hashKey)],
    )
  }

  async function list(type, { status = '', limit = 50, offset = 0, includePii = false } = {}) {
    await ensureFormsSchemaOnce()
    const table = TABLES[type]
    if (!table) throw new Error('Tipo inválido.')
    const rows = status
      ? await sql.query(`SELECT * FROM ${table} WHERE status = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3`, [status, limit, offset])
      : await sql.query(`SELECT * FROM ${table} ORDER BY created_at DESC LIMIT $1 OFFSET $2`, [limit, offset])
    return rows.map((row) => cleanAdminRow(row, piiKey, includePii))
  }

  async function update(type, id, changes, actor, context) {
    await ensureFormsSchemaOnce()
    const table = TABLES[type]
    if (!table) throw new Error('Tipo inválido.')
    const currentRows = await sql.query(`SELECT id,status,assignee_id FROM ${table} WHERE id::text = $1`, [String(id)])
    if (!currentRows[0]) return null
    const status = changes.status ?? currentRows[0].status
    const assignee = changes.assigneeId === undefined ? currentRows[0].assignee_id : changes.assigneeId
    const archivedAt = status === 'archived' ? new Date().toISOString() : null
    const rows = await sql.query(
      `UPDATE ${table} SET status=$2,assignee_id=$3,archived_at=$4,updated_at=now() WHERE id::text=$1 RETURNING id,status,assignee_id,updated_at,archived_at`,
      [String(id), status, assignee || null, archivedAt],
    )
    await audit(actor.id, actor.role, 'form.updated', type, id, { status, assigneeId: assignee }, context.ip)
    return rows[0]
  }

  async function metrics() {
    await ensureFormsSchemaOnce()
    const result = {}
    for (const [type, table] of Object.entries(TABLES)) {
      const rows = await sql.query(`SELECT status, COUNT(*)::int AS count FROM ${table} GROUP BY status`)
      result[type] = Object.fromEntries(rows.map((r) => [r.status, Number(r.count)]))
    }
    return result
  }

  async function publicApproved(limit = 60) {
    await ensureFormsSchemaOnce()
    const rows = await sql.query(
      `SELECT id,kind,title,description,entity_ref,author_name,media_storage_key,media_mime,media_size_bytes,moderated_at,created_at
       FROM community_submissions WHERE status='approved' AND archived_at IS NULL
       ORDER BY COALESCE(moderated_at,created_at) DESC LIMIT $1`,
      [limit],
    )
    return rows.map(({ media_storage_key: storageKey, ...row }) => ({
      ...row,
      media_path: storageKey ? `/api/v1/public/forms/media/${row.id}` : null,
    }))
  }

  async function getCommunityMedia(id, approvedOnly = true) {
    await ensureFormsSchemaOnce()
    const rows = await sql.query(
      `SELECT media_storage_key,media_mime,status FROM community_submissions
       WHERE id::text=$1 ${approvedOnly ? "AND status='approved' AND archived_at IS NULL" : ''}`,
      [String(id)],
    )
    return rows[0] || null
  }

  async function queueResponse(type, id, response, actor, context) {
    await ensureFormsSchemaOnce()
    const table = TABLES[type]
    if (!table || type === 'community') throw new Error('Este tipo não possui canal de resposta privado.')
    const rows = await sql.query(`SELECT id,email_ciphertext FROM ${table} WHERE id::text=$1`, [String(id)])
    const current = rows[0]
    if (!current) return null
    if (!current.email_ciphertext) throw Object.assign(new Error('Solicitação sem e-mail de resposta.'), { status: 409 })
    const provider = String(process.env.KAOS_FORMS_RESPONSE_PROVIDER || '').trim()
    if (!provider) throw Object.assign(new Error('Canal de resposta não configurado.'), { status: 409 })
    const result = await sql.transaction((tx) => [
      tx.query(
        `INSERT INTO form_response_outbox (form_type,submission_id,recipient_ciphertext,subject,body,provider)
         VALUES ($1,$2,$3,$4,$5,$6) RETURNING id,status,created_at`,
        [type, String(id), current.email_ciphertext, response.subject, response.body, provider],
      ),
      tx.query(
        `UPDATE ${table} SET response_channel=$2,response_body=$3,status='waiting_user',updated_at=now() WHERE id::text=$1
         RETURNING id,status,updated_at`,
        [String(id), provider, response.body],
      ),
    ])
    await audit(actor.id, actor.role, 'form.response_queued', type, id, { provider }, context.ip)
    return { outbox: result[0][0], item: result[1][0] }
  }

  return { ensureFormsSchemaOnce, rateLimit, getIdempotent, saveIdempotent, create, list, update, metrics, publicApproved, getCommunityMedia, queueResponse, audit, tables: TABLES }
}

export const FORM_TABLES = TABLES
