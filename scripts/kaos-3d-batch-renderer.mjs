#!/usr/bin/env node
/**
 * KAOS 3D Engine — Batch Offscreen Renderer (WebGL Hardware + Transparent PNG Showcase)
 * Renders verified local C6 GLB+WebP models from /embed/model/:id into public/assets/renders-3d/
 * Supports persistent checkpoints (skips already certified files unless --force is passed).
 */
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'

const BASE_URL = process.env.KAOS_LOCAL_URL || 'http://127.0.0.1:4173'
const OUT_ROOT = 'D:/Projetos/KAOS-Atlas/public/assets/renders-3d'
const SHOWCASE_DIR = path.join(OUT_ROOT, 'showcase')
const MANIFEST_PATH = path.join(OUT_ROOT, 'manifest.json')
fs.mkdirSync(SHOWCASE_DIR, { recursive: true })

const FORCE = process.argv.includes('--force')

const PILOT_BATCH = [
  { id: 7575, name: 'Draconic Bow', kind: 'weapon', grade: 'S' },
  { id: 6367, name: 'Angel Slayer', kind: 'weapon', grade: 'S' },
  { id: 6579, name: 'Arcana Mace', kind: 'weapon', grade: 'S' },
  { id: 6372, name: "Heaven's Divider", kind: 'weapon', grade: 'S' },
  { id: 6594, name: 'Shining Bow', kind: 'weapon', grade: 'S' },
  { id: 81, name: 'Dragon Slayer', kind: 'weapon', grade: 'A' },
  { id: 6373, name: 'Imperial Crusader Breastplate', kind: 'armor', grade: 'S' },
  { id: 6379, name: 'Draconic Leather Armor', kind: 'armor', grade: 'S' },
  { id: 6383, name: 'Major Arcana Robe', kind: 'armor', grade: 'S' },
  { id: 2376, name: 'Avadon Breastplate', kind: 'armor', grade: 'B' },
]

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex')
}

async function run() {
  const existing = fs.existsSync(MANIFEST_PATH)
    ? JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'))
    : { engine: 'KAOS 3D Engine Batch Renderer v1.0', generatedAt: null, renders: {} }

  const browser = await chromium.launch({
    headless: true,
    args: ['--enable-webgl', '--ignore-gpu-blocklist', '--no-sandbox'],
  })

  try {
    const context = await browser.newContext({ viewport: { width: 720, height: 540 } })
    const page = await context.newPage()
    const cdp = await context.newCDPSession(page)

    for (const item of PILOT_BATCH) {
      const outPath = path.join(SHOWCASE_DIR, `${item.id}.png`)
      if (!FORCE && fs.existsSync(outPath) && existing.renders[String(item.id)]?.status === 'rendered') {
        console.log(`SKIP (cached) #${item.id} ${item.name}`)
        continue
      }

      console.log(`RENDERING #${item.id} ${item.name}...`)
      await page.goto(`${BASE_URL}/embed/model/${item.id}`, { waitUntil: 'domcontentloaded' })
      await page.waitForFunction(() => {
        const el = document.querySelector('[data-testid="kaos-3d-viewer"]')
        return el && (el.getAttribute('data-3d-status') === 'ready' || el.getAttribute('data-3d-status') === 'error' || el.getAttribute('data-3d-status') === 'unavailable')
      }, { timeout: 22000 }).catch(() => {})
      await page.waitForTimeout(800)

      const status = await page.locator('[data-testid="kaos-3d-viewer"]').getAttribute('data-3d-status').catch(() => 'error')
      if (status !== 'ready') {
        console.log(`  UNAVAILABLE #${item.id} (status=${status})`)
        existing.renders[String(item.id)] = {
          id: item.id, name: item.name, kind: item.kind, grade: item.grade,
          status: 'unavailable', reason: `3d_status_${status}`, updatedAt: new Date().toISOString(),
        }
        continue
      }

      // Extract crisp WebGL canvas PNG directly via toDataURL if available, or CDP clip of canvas
      const canvasDataUrl = await page.evaluate(() => {
        const c = document.querySelector('[data-testid="kaos-3d-viewer"] canvas')
        if (!c) return null
        try { return c.toDataURL('image/png') } catch { return null }
      })

      let buf = null
      if (canvasDataUrl && canvasDataUrl.startsWith('data:image/png;base64,')) {
        buf = Buffer.from(canvasDataUrl.slice('data:image/png;base64,'.length), 'base64')
      }
      // Fallback to CDP screenshot clipped to canvas bounding box
      if (!buf || buf.length < 3000) {
        const box = await page.locator('[data-testid="kaos-3d-viewer"] canvas').boundingBox()
        const params = { format: 'png' }
        if (box) params.clip = { x: Math.max(0, box.x), y: Math.max(0, box.y), width: box.width, height: box.height, scale: 1 }
        const { data } = await cdp.send('Page.captureScreenshot', params)
        buf = Buffer.from(data, 'base64')
      }

      fs.writeFileSync(outPath, buf)
      existing.renders[String(item.id)] = {
        id: item.id,
        name: item.name,
        kind: item.kind,
        grade: item.grade,
        variant: 'Showcase',
        format: 'png',
        path: `/assets/renders-3d/showcase/${item.id}.png`,
        bytes: buf.length,
        sha256: sha256(buf),
        status: 'rendered',
        provenance: 'L2Tools-Local C6 GLB+WebP rendered via KAOS 3D Engine (Three.js WebGL)',
        updatedAt: new Date().toISOString(),
      }
      console.log(`  OK #${item.id} -> ${buf.length} bytes`)
    }

    existing.generatedAt = new Date().toISOString()
    existing.totalRendered = Object.values(existing.renders).filter((r) => r.status === 'rendered').length
    existing.totalAttempted = Object.keys(existing.renders).length
    fs.writeFileSync(MANIFEST_PATH, JSON.stringify(existing, null, 2))
    console.log(`DONE: ${existing.totalRendered}/${existing.totalAttempted} 3D showcase renders saved -> ${MANIFEST_PATH}`)
  } finally {
    await browser.close()
  }
}

run().catch((err) => {
  console.error(err)
  process.exit(1)
})
