#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'

const BASE_URL = 'https://kaos-wiki-c6.vercel.app'
const OUT_DIR = 'D:/KAOS-Research/L2Tools-Engineering/screenshots/online-vercel'
fs.mkdirSync(OUT_DIR, { recursive: true })

const ROUTES = [
  '/',
  '/encyclopedia',
  '/sets',
  '/luxury',
  '/special-abilities',
  '/skills',
  '/skills?classId=2',
  '/quests',
  '/mechanics',
  '/map',
  '/workshop',
  '/side',
  '/farm',
  '/simulator',
  '/servers',
  '/about',
  '/embed/model/7575',
]

async function run() {
  const browser = await chromium.launch({
    headless: true,
    args: ['--enable-webgl', '--ignore-gpu-blocklist', '--no-sandbox'],
  })

  const report = {
    certifiedAt: new Date().toISOString(),
    publicUrl: BASE_URL,
    routes: [],
    draconicBow3dOnline: {},
    valakasOnline: {},
    shareAndOg: {},
    i18nAndTheme: {},
    mobile390: {},
    security: {},
    consoleErrors: [],
    pageErrors: [],
    failedRequests: [],
  }

  try {
    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } })
    const page = await context.newPage()
    const cdp = await context.newCDPSession(page)
    const snap = async (fn) => {
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' })
      fs.writeFileSync(path.join(OUT_DIR, fn), Buffer.from(data, 'base64'))
    }

    page.on('console', (m) => { if (m.type() === 'error') report.consoleErrors.push(m.text()) })
    page.on('pageerror', (e) => report.pageErrors.push(String(e)))
    page.on('response', (r) => {
      const u = r.url()
      if (r.status() >= 400 && !u.includes('/api/admin') && !u.includes('/api/clan') && !u.includes('/api/v1/public/comments')) {
        report.failedRequests.push({ status: r.status(), url: u })
      }
    })

    // 1. All public routes
    for (const route of ROUTES) {
      const t0 = Date.now()
      const resp = await page.goto(`${BASE_URL}${route}`, { waitUntil: 'domcontentloaded', timeout: 30000 })
      await page.waitForTimeout(900)
      const m = await page.evaluate(() => {
        const imgs = Array.from(document.querySelectorAll('img')).filter((i) => i.loading !== 'lazy' || i.getBoundingClientRect().top < window.innerHeight)
        const broken = imgs.filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.src)
        return {
          title: document.title,
          textLen: document.body.innerText.trim().length,
          overflowX: document.documentElement.scrollWidth - window.innerWidth,
          brokenImgs: broken,
          hasCanvas: document.querySelectorAll('canvas').length > 0,
        }
      })
      const ok = (resp?.status() ?? 0) === 200 && m.textLen > 20 && m.overflowX <= 4 && m.brokenImgs.length === 0
      report.routes.push({ route, status: resp?.status() ?? 0, loadMs: Date.now() - t0, ok, ...m })
      console.log(`${ok ? 'OK' : 'WARN'} | ${route.padEnd(20)} | ${Date.now() - t0}ms | overflowX=${m.overflowX} | brokenImgs=${m.brokenImgs.length}`)
      if (route === '/') await snap('online-home-1920.png')
    }

    // 2. Draconic Bow #7575 popup + 3D WebGL online + Share modal (HTTPS public link check!)
    await page.goto(`${BASE_URL}/encyclopedia?q=Draconic%20Bow`, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(1200)
    const row = page.locator('tbody tr', { hasText: 'Draconic Bow' }).first()
    await row.waitFor({ state: 'visible', timeout: 15000 })
    await row.click()
    const modal = page.locator('[data-testid="kaos-entity-viewer-v2"]')
    await modal.waitFor({ state: 'visible', timeout: 15000 })
    await page.waitForFunction(() => {
      const s = document.querySelector('[data-testid="kaos-3d-viewer"]')
      return s && (s.getAttribute('data-3d-status') === 'ready' || s.getAttribute('data-3d-status') === 'error')
    }, { timeout: 25000 }).catch(() => {})
    await page.waitForTimeout(1200)
    const status3d = await page.locator('[data-testid="kaos-3d-viewer"]').getAttribute('data-3d-status').catch(() => 'none')
    const has3dCanvas = (await page.locator('[data-testid="kaos-3d-viewer"] canvas').count()) > 0
    await snap('online-draconic-bow-3d-1920.png')

    // Open Share modal from Entity Viewer V2 and check public HTTPS link + Discord/WhatsApp/Telegram
    const shareBtn = modal.locator('button:has-text("Compartilhar")').first()
    let shareHasPublicHttps = false
    let shareHasChannels = false
    if (await shareBtn.count()) {
      await shareBtn.click()
      await page.waitForTimeout(500)
      const shareText = await page.locator('.kaos-share-modal, [role="dialog"]').last().innerText().catch(() => '')
      shareHasPublicHttps = shareText.includes('https://kaos-wiki-c6.vercel.app')
      shareHasChannels = shareText.includes('Discord') && shareText.includes('WhatsApp') && shareText.includes('Telegram')
    }
    report.draconicBow3dOnline = { ok: status3d === 'ready' && has3dCanvas, status3d, has3dCanvas }

    // Open Graph meta check on home
    await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' })
    const ogTags = await page.evaluate(() =>
      Array.from(document.querySelectorAll('meta[property^="og:"], meta[name="description"]')).map((m) => ({
        key: m.getAttribute('property') || m.getAttribute('name'),
        content: m.getAttribute('content'),
      }))
    )
    report.shareAndOg = { shareHasPublicHttps, shareHasChannels, ogTagsCount: ogTags.length, ogTags }

    // 3. Valakas Grand Boss online portrait check
    await page.goto(`${BASE_URL}/monsters/29028`, { waitUntil: 'domcontentloaded' })
    await page.locator('.kaos-ev2-title').waitFor({ state: 'visible', timeout: 15000 }).catch(() => {})
    await page.waitForTimeout(1000)
    const valakasTitle = await page.locator('.kaos-ev2-title').innerText().catch(() => '')
    const valakasImgOk = await page.evaluate(() => {
      const img = document.querySelector('.kaos-ev2-portrait-img, img[src*="29028"]')
      return Boolean(img && img.complete && img.naturalWidth > 0)
    })
    report.valakasOnline = { ok: valakasTitle.includes('Valakas') && valakasImgOk, valakasTitle, valakasImgOk }

    // 4. Languages + Light/Dark theme switch online
    await page.goto(`${BASE_URL}/encyclopedia`, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(700)
    const langOk = {}
    for (const code of ['en-US', 'ru-RU', 'es-ES', 'pt-BR']) {
      await page.locator('[data-testid="kaos-lang-trigger"]').click()
      await page.locator(`[data-lang-option="${code}"]`).click()
      await page.waitForTimeout(250)
      langOk[code] = await page.locator('[data-testid="kaos-lang-trigger"]').innerText()
    }
    await page.locator('.kaos-theme-toggle').click()
    await page.waitForTimeout(250)
    const themeSwitched = await page.evaluate(() => document.documentElement.getAttribute('data-theme'))
    await page.locator('.kaos-theme-toggle').click()
    report.i18nAndTheme = { ok: Object.keys(langOk).length === 4 && themeSwitched === 'light', langOk, themeSwitched }

    // 5. Security check on private APIs directly against live Vercel domain
    const sec = await page.evaluate(async () => {
      const rAdmin = await fetch('/api/admin/dashboard')
      const rClan = await fetch('/api/clan/members')
      const rCommentPost = await fetch('/api/v1/public/comments', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
      return { adminStatus: rAdmin.status, clanStatus: rClan.status, commentPostStatus: rCommentPost.status }
    })
    report.security = { ok: sec.adminStatus === 403 && sec.clanStatus === 401 && sec.commentPostStatus === 503, ...sec }

    // 6. Mobile 390x844 check
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(800)
    const mobOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    await snap('online-home-390.png')
    report.mobile390 = { ok: mobOverflow <= 4, overflowX: mobOverflow }

    const outPath = 'D:/Projetos/KAOS-Atlas/data-engine/reports/online-vercel-certification.json'
    fs.writeFileSync(outPath, JSON.stringify(report, null, 2))
    console.log(JSON.stringify(report, null, 2))
  } finally {
    await browser.close()
  }
}

run().catch((err) => {
  console.error(err)
  process.exit(1)
})
