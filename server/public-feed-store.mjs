import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Client, neon } from '@neondatabase/serverless'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const MIGRATIONS_DIR = path.resolve(__dirname, '..', 'database', 'migrations')
const ALLOWED_KINDS = new Set(['news', 'patch-note', 'update', 'guide'])
const ALLOWED_STATUS = new Set(['draft', 'published', 'archived'])

export function sanitizeCoverImage(raw) {
  const value = String(raw || '').trim().slice(0, 400)
  return /^(\/assets\/|\/api\/v1\/public\/media\/)/i.test(value) ? value : ''
}

export function createPublicFeedStore(connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL) {
  if (!connectionString) return null
  const sql = neon(connectionString)
  let schemaCheckedPromise = null

  async function ensureSchemaOnce() {
    if (!schemaCheckedPromise) {
      schemaCheckedPromise = (async () => {
        const reg = await sql.query("SELECT to_regclass('public.cms_posts') AS tbl")
        if (reg[0]?.tbl) return
        const migFile = '005_public_feed_cms.sql'
        const migSql = fs.readFileSync(path.join(MIGRATIONS_DIR, migFile), 'utf8')
        const checksum = crypto.createHash('sha256').update(migSql).digest('hex')
        const client = new Client({ connectionString, connectionTimeoutMillis: 10000 })
        await client.connect()
        try {
          await client.query('BEGIN')
          try {
            await client.query("SELECT pg_advisory_xact_lock(hashtext('kaos-atlas-public-feed-migrations'))")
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

  async function listPublished({ kind = '', limit = 50 } = {}) {
    await ensureSchemaOnce()
    const cleanKind = String(kind || '').trim()
    const safeLimit = Number.isFinite(Number(limit)) ? Math.min(50, Math.max(1, Math.floor(Number(limit)))) : 50
    const rows = cleanKind && ALLOWED_KINDS.has(cleanKind)
      ? await sql.query(
          `SELECT id, slug, kind, title, summary, body, cover_image, published_at, updated_at
           FROM cms_posts
           WHERE status = 'published' AND COALESCE(is_test, false) = false AND kind = $1
           ORDER BY COALESCE(published_at, updated_at) DESC
           LIMIT $2`,
          [cleanKind, safeLimit],
        )
      : await sql.query(
          `SELECT id, slug, kind, title, summary, body, cover_image, published_at, updated_at
           FROM cms_posts
           WHERE status = 'published' AND COALESCE(is_test, false) = false
           ORDER BY COALESCE(published_at, updated_at) DESC
           LIMIT $1`,
          [safeLimit],
        )
    return rows.map((row) => ({
      id: Number(row.id),
      slug: String(row.slug),
      kind: String(row.kind),
      title: String(row.title),
      summary: String(row.summary || ''),
      body: String(row.body || ''),
      cover_image: sanitizeCoverImage(row.cover_image),
      published_at: row.published_at ? new Date(row.published_at).toISOString() : null,
      updated_at: row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString(),
    }))
  }

  async function upsertFromAdmin(post) {
    await ensureSchemaOnce()
    const slug = String(post?.slug || '').trim().slice(0, 200)
    if (!slug) return null
    const kind = ALLOWED_KINDS.has(post.kind) ? post.kind : 'news'
    const status = ALLOWED_STATUS.has(post.status) ? post.status : 'draft'
    const title = String(post.title || '').trim().slice(0, 160)
    if (!title) return null
    const summary = String(post.summary || '').trim().slice(0, 400)
    const body = String(post.body || '').trim().slice(0, 20000)
    const coverImage = sanitizeCoverImage(post.cover_image ?? post.coverImage)
    const isTest = Boolean(post.is_test)
    const authorId = post.author_id != null ? String(post.author_id) : null
    const publishedAt = post.published_at || (status === 'published' ? new Date().toISOString() : null)
    const rows = await sql.query(
      `INSERT INTO cms_posts (slug, kind, title, summary, body, cover_image, status, is_test, author_id, published_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, now())
       ON CONFLICT (slug) DO UPDATE SET
         kind = EXCLUDED.kind,
         title = EXCLUDED.title,
         summary = EXCLUDED.summary,
         body = EXCLUDED.body,
         cover_image = EXCLUDED.cover_image,
         status = EXCLUDED.status,
         is_test = EXCLUDED.is_test,
         published_at = CASE WHEN EXCLUDED.status = 'published' THEN COALESCE(cms_posts.published_at, EXCLUDED.published_at, now()) ELSE cms_posts.published_at END,
         updated_at = now()
       RETURNING id, slug, status`,
      [slug, kind, title, summary, body, coverImage, status, isTest, authorId, publishedAt],
    )
    return rows[0] || null
  }

  async function updateStatusBySlug(slug, status, publishedAt = null) {
    await ensureSchemaOnce()
    if (!slug || !ALLOWED_STATUS.has(status)) return null
    const rows = await sql.query(
      `UPDATE cms_posts
       SET status = $2,
           published_at = CASE WHEN $2 = 'published' THEN COALESCE(published_at, $3, now()) ELSE published_at END,
           updated_at = now()
       WHERE slug = $1
       RETURNING id, slug, status`,
      [String(slug), status, publishedAt],
    )
    return rows[0] || null
  }

  async function deleteBySlug(slug) {
    await ensureSchemaOnce()
    if (!slug) return false
    await sql.query('DELETE FROM cms_posts WHERE slug = $1', [String(slug)])
    return true
  }

  return { ensureSchemaOnce, listPublished, upsertFromAdmin, updateStatusBySlug, deleteBySlug }
}
