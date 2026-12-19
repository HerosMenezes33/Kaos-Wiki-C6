#!/usr/bin/env node
/**
 * KAOS 3D Engine — Batch Renderer de Peças dos Armor Sets C6
 * Renderiza os modelos 3D C6 (GLB+WebP locais) de todas as peças únicas dos
 * 51 Armor Sets Interlude C6 em public/assets/renders-3d/showcase/
 * Reutiliza a mesma pipeline do piloto (kaos-3d-batch-renderer.mjs):
 * acessa /embed/model/:id no servidor local (:4173), aguarda o canvas WebGL
 * ficar pronto e captura o PNG via toDataURL / CDP.
 * Checkpoints persistentes: pula itens já renderizados (--force para sobrescrever).
 */
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'

const ROOT = path.resolve(import.meta.dirname, '..')
const SETS_JSON_PATH = path.join(ROOT, 'src', 'data', 'sets.json')
const OUT_ROOT = path.join(ROOT, 'public', 'assets', 'renders-3d')
const SHOWCASE_DIR = path.join(OUT_ROOT, 'showcase')
const THUMB_DIR = path.join(OUT_ROOT, 'thumb')
const MANIFEST_PATH = path.join(OUT_ROOT, 'manifest.json')

const BASE_URL = process.env.KAOS_LOCAL_URL || 'http://127.0.0.1:4173'
const FORCE = process.argv.includes('--force')
const VIEWPORT = { width: 720, height: 540 }

fs.mkdirSync(SHOWCASE_DIR, { recursive: true })
fs.mkdirSync(THUMB_DIR, { recursive: true })

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex')
}

function extractUniqueSetPieces(bundle) {
  const sets = bundle.sets || []
  const byId = new Map()
  for (const s of sets) {
    for (const p of s.pieces || []) {
      if (!p.itemId) continue
      if (!byId.has(p.itemId)) {
        byId.set(p.itemId, {
          itemId: p.itemId,
          name: p.name,
          kind: 'armor',
          grade: s.grade,
          setSlug: s.slug,
          setName: s.nameEn,
          slot: p.slot,
          iconFile: p.iconFile,
          isOptional: !!p.isOptional,
        })
      }
    }
  }
  return [...byId.values()].sort((a, b) => a.itemId - b.itemId)
}

async function main() {
  const bundle = JSON.parse(fs.readFileSync(SETS_JSON_PATH, 'utf8'))
  const items = extractUniqueSetPieces(bundle)
  console.log(`=== KAOS 3D Sets Batch Renderer ===`)
  console.log(`Sets: ${bundle.sets.length} | Peças únicas com modelo: ${items.length}`)

  const existing = fs.existsSync(MANIFEST_PATH)
    ? JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'))
    : { engine: 'KAOS 3D Engine Sets Batch Renderer v1.0', generatedAt: null, renders: {} }

  const browser = await chromium.launch({
    headless: true,
    args: ['--enable-webgl', '--ignore-gpu-blocklist', '--no-sandbox'],
  })

  let rendered = 0
  let skipped = 0
  let unavailable = 0

  try {
    const context = await browser.newContext({ viewport: VIEWPORT })
    const page = await context.newPage()
    const cdp = await context.newCDPSession(page)

    for (const item of items) {
      const idKey = String(item.itemId)
      const outPath = path.join(SHOWCASE_DIR, `${item.itemId}.png`)
      const thumbPath = path.join(THUMB_DIR, `${item.itemId}.webp`)

      if (!FORCE && fs.existsSync(outPath) && existing.renders[idKey]?.status === 'rendered') {
        console.log(`SKIP (cached) #${item.itemId} ${item.name}`)
        skipped++
        continue
      }

      console.log(`RENDERING #${item.itemId} ${item.name} (${item.setName} · ${item.slot}) ...`)
      try {
        await page.goto(`${BASE_URL}/embed/model/${item.itemId}?theme=dark&lang=pt-BR`, {
          waitUntil: 'domcontentloaded',
          timeout: 45000,
        })
        await page
          .waitForFunction(() => {
            const el = document.querySelector('[data-testid="kaos-3d-viewer"]')
            return el && (el.getAttribute('data-3d-status') === 'ready' || el.getAttribute('data-3d-status') === 'error' || el.getAttribute('data-3d-status') === 'unavailable')
          }, { timeout: 25000 })
          .catch(() => {})
        await page.waitForTimeout(1000)

        const status = await page
          .locator('[data-testid="kaos-3d-viewer"]')
          .getAttribute('data-3d-status')
          .catch(() => 'error')

        if (status !== 'ready') {
          console.log(`  UNAVAILABLE #${item.itemId} (status=${status})`)
          existing.renders[idKey] = {
            id: item.itemId,
            name: item.name,
            kind: item.kind,
            grade: item.grade,
            setSlug: item.setSlug,
            setName: item.setName,
            slot: item.slot,
            variant: 'Showcase',
            format: 'png',
            path: `/assets/renders-3d/showcase/${item.itemId}.png`,
            status: 'unavailable',
            reason: `3d_status_${status}`,
            updatedAt: new Date().toISOString(),
          }
          unavailable++
          continue
        }

        const canvasDataUrl = await page.evaluate(() => {
          const c = document.querySelector('[data-testid="kaos-3d-viewer"] canvas')
          if (!c) return null
          try {
            return c.toDataURL('image/png')
          } catch {
            return null
          }
        })

        let buf = null
        if (canvasDataUrl && canvasDataUrl.startsWith('data:image/png;base64,')) {
          buf = Buffer.from(canvasDataUrl.slice('data:image/png;base64,'.length), 'base64')
        }

        if (!buf || buf.length < 3000) {
          const box = await page.locator('[data-testid="kaos-3d-viewer"] canvas').boundingBox()
          const params = { format: 'png' }
          if (box) params.clip = { x: Math.max(0, box.x), y: Math.max(0, box.y), width: box.width, height: box.height, scale: 1 }
          const { data } = await cdp.send('Page.captureScreenshot', params)
          buf = Buffer.from(data, 'base64')
        }

        if (!buf || buf.length < 3000) {
          console.log(`  EMPTY #${item.itemId}`)
          existing.renders[idKey] = {
            id: item.itemId,
            name: item.name,
            kind: item.kind,
            grade: item.grade,
            setSlug: item.setSlug,
            setName: item.setName,
            slot: item.slot,
            variant: 'Showcase',
            format: 'png',
            path: `/assets/renders-3d/showcase/${item.itemId}.png`,
            status: 'empty',
            reason: 'capture_below_threshold',
            updatedAt: new Date().toISOString(),
          }
          unavailable++
          continue
        }

        fs.writeFileSync(outPath, buf)

        // Thumbnail WebP leve via downscale no canvas (320px) quando possível
        let thumbBuf = null
        try {
          const thumbDataUrl = await page.evaluate((w) => {
            const c = document.querySelector('[data-testid="kaos-3d-viewer"] canvas')
            if (!c) return null
            const oc = document.createElement('canvas')
            const scale = w / c.width
            oc.width = w
            oc.height = c.height * scale
            const ctx = oc.getContext('2d')
            ctx.drawImage(c, 0, 0, oc.width, oc.height)
            return oc.toDataURL('image/webp', 0.85)
          }, 320)
          if (thumbDataUrl && thumbDataUrl.startsWith('data:image/webp;base64,')) {
            thumbBuf = Buffer.from(thumbDataUrl.slice('data:image/webp;base64,'.length), 'base64')
          }
        } catch {
          thumbBuf = null
        }
        if (thumbBuf) fs.writeFileSync(thumbPath, thumbBuf)

        existing.renders[idKey] = {
          id: item.itemId,
          name: item.name,
          kind: item.kind,
          grade: item.grade,
          setSlug: item.setSlug,
          setName: item.setName,
          slot: item.slot,
          iconFile: item.iconFile,
          isOptional: item.isOptional,
          variant: 'Showcase',
          format: 'png',
          path: `/assets/renders-3d/showcase/${item.itemId}.png`,
          thumbPath: thumbBuf ? `/assets/renders-3d/thumb/${item.itemId}.webp` : null,
          bytes: buf.length,
          thumbBytes: thumbBuf ? thumbBuf.length : 0,
          sha256: sha256(buf),
          status: 'rendered',
          provenance: 'L2Tools-Local C6 GLB+WebP rendered via KAOS 3D Engine (Three.js WebGL)',
          updatedAt: new Date().toISOString(),
        }
        rendered++
        console.log(`  OK #${item.itemId} -> ${buf.length} bytes`)
      } catch (err) {
        console.log(`  ERROR #${item.itemId} ${item.name}: ${err.message}`)
        existing.renders[idKey] = {
          id: item.itemId,
          name: item.name,
          kind: item.kind,
          grade: item.grade,
          setSlug: item.setSlug,
          setName: item.setName,
          slot: item.slot,
          variant: 'Showcase',
          format: 'png',
          path: `/assets/renders-3d/showcase/${item.itemId}.png`,
          status: 'error',
          reason: err.message,
          updatedAt: new Date().toISOString(),
        }
        unavailable++
      }
    }

    existing.generatedAt = new Date().toISOString()
    existing.totalRendered = Object.values(existing.renders).filter((r) => r.status === 'rendered').length
    existing.totalUnavailable = Object.values(existing.renders).filter((r) => r.status === 'unavailable' || r.status === 'empty' || r.status === 'error').length
    existing.totalAttempted = Object.keys(existing.renders).length
    existing.setsSource = 'src/data/sets.json (51 sets · 204 peças · Interlude C6)'
    fs.writeFileSync(MANIFEST_PATH, JSON.stringify(existing, null, 2))

    console.log(`\nDONE: ${rendered}/${items.length} renderizados | ${skipped} pulados (cache) | ${unavailable} indisponíveis`)
    console.log(`Manifest: ${MANIFEST_PATH}`)
    process.exit(rendered === 0 && items.length > 0 ? 1 : 0)
  } finally {
    await browser.close()
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
