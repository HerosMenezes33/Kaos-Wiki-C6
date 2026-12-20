import crypto from 'node:crypto'
import { Readable } from 'node:stream'
import { get, put } from '@vercel/blob'

const SIGNATURES = [
  { mime: 'image/png', ext: 'png', test: (b) => b.length >= 8 && b.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])) },
  { mime: 'image/jpeg', ext: 'jpg', test: (b) => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: 'image/webp', ext: 'webp', test: (b) => b.length >= 12 && b.subarray(0, 4).toString('ascii') === 'RIFF' && b.subarray(8, 12).toString('ascii') === 'WEBP' },
  { mime: 'video/mp4', ext: 'mp4', test: (b) => b.length >= 12 && b.subarray(4, 8).toString('ascii') === 'ftyp' },
  { mime: 'video/webm', ext: 'webm', test: (b) => b.length >= 4 && b.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])) },
]

export async function persistCommunityMedia(input) {
  if (!input.legacyMediaBase64) return null
  if (!process.env.BLOB_READ_WRITE_TOKEN) throw new Error('Armazenamento de objetos não configurado.')
  const raw = input.legacyMediaBase64.replace(/^data:[^;]+;base64,/u, '')
  const buffer = Buffer.from(raw, 'base64')
  if (!buffer.length) throw new Error('Arquivo vazio.')
  if (buffer.length > 8 * 1024 * 1024) throw new Error('Arquivo excede 8 MB.')
  const signature = SIGNATURES.find((candidate) => candidate.test(buffer))
  if (!signature) throw new Error('Formato de mídia não permitido.')
  if (input.legacyMediaMime && input.legacyMediaMime !== signature.mime && !(input.legacyMediaMime === 'image/jpg' && signature.mime === 'image/jpeg')) {
    throw new Error('Assinatura da mídia diverge do tipo declarado.')
  }
  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex')
  const key = `community/${sha256.slice(0, 2)}/${sha256}.${signature.ext}`
  const blob = await put(key, buffer, { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: signature.mime })
  return { url: null, key: blob.pathname, mime: signature.mime, size: buffer.length, sha256 }
}

export async function streamPrivateMedia(storageKey, mime, res) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return false
  const result = await get(storageKey, { access: 'private', useCache: false })
  if (!result) return false
  const headers = {
    'Content-Type': mime || result.blob.contentType || 'application/octet-stream',
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
    'Content-Disposition': 'inline',
  }
  if (result.blob.size) headers['Content-Length'] = String(result.blob.size)
  res.writeHead(200, headers)
  Readable.fromWeb(result.stream).pipe(res)
  return true
}
