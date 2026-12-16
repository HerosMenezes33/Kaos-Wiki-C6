#!/usr/bin/env node
/**
 * KAOS Visual Renaissance × Entity Viewer V2 — Global Routes, A11y (axe-core), Perf & i18n Audit
 */
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'
import AxeBuilder from '@axe-core/playwright'

const BASE_URL = 'http://127.0.0.1:4173'
const OUT_JSON = 'D:/Projetos/KAOS-Atlas/data-engine/reports/visual-renaissance-global-audit.json'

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
  '/craft',
  '/side',
  '/farm',
  '/simulator',
  '/community',
  '/servers',
  '/about',
  '/clan',
  '/embed/model/7575',
]

const AXE_ROUTES = ['/', '/encyclopedia', '/items/7575', '/skills?classId=2', '/sets']

async function run() {
  const browser = await chromium.launch({
    headless: true,
    args: ['--enable-webgl', '--ignore-gpu-blocklist', '--no-sandbox'],
  })

  const report = {
    auditedAt: new Date().toISOString(),
    baseUrl: BASE_URL,
    routes: [],
    accessibility: [],
    i18nCheck: {},
    keyboardAndFocus: {},
    consoleErrors: [],
    pageErrors: [],
    failedHttp: [],
  }

  try {
    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } })
    const page = await context.newPage()

    page.on('console', (m) => { if (m.type() === 'error') report.consoleErrors.push(m.text()) })
    page.on('pageerror', (e) => report.pageErrors.push(String(e)))
    page.on('response', (r) => { if (r.status() >= 400) report.failedHttp.push({ status: r.status(), url: r.url() }) })

    // 1. Audit all 18 routes
    for (const route of ROUTES) {
      const t0 = Date.now()
      const resp = await page.goto(`${BASE_URL}${route}`, { waitUntil: 'domcontentloaded', timeout: 25000 })
      await page.waitForTimeout(700)
      const loadMs = Date.now() - t0
      const metrics = await page.evaluate(() => {
        const imgs = Array.from(document.querySelectorAll('img')).filter((img) => img.loading !== 'lazy' || img.getBoundingClientRect().top < window.innerHeight)
        const brokenVisibleImgs = imgs.filter((img) => img.complete && img.naturalWidth === 0).map((img) => img.src)
        return {
          title: document.title,
          textLen: document.body.innerText.trim().length,
          overflowX: document.documentElement.scrollWidth - window.innerWidth,
          visibleImgsCount: imgs.length,
          brokenVisibleImgs,
          hasHeader: Boolean(document.querySelector('header.kaos-site-header')),
          hasFooter: Boolean(document.querySelector('footer.kaos-site-footer')),
          domNodes: document.querySelectorAll('*').length,
        }
      })
      const ok = (resp?.status() ?? 0) === 200 && metrics.textLen > 20 && metrics.overflowX <= 4 && metrics.brokenVisibleImgs.length === 0
      report.routes.push({ route, status: resp?.status() ?? 0, loadMs, ok, ...metrics })
      console.log(`${ok ? 'OK' : 'WARN'} | ${route.padEnd(20)} | ${loadMs}ms | overflowX=${metrics.overflowX} | brokenImgs=${metrics.brokenVisibleImgs.length} | nodes=${metrics.domNodes}`)
    }

    // 2. Axe-core Accessibility Audit on 5 representative pages
    for (const route of AXE_ROUTES) {
      await page.goto(`${BASE_URL}${route}`, { waitUntil: 'domcontentloaded', timeout: 25000 })
      await page.waitForTimeout(900)
      const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
      const critical = axe.violations.filter((v) => v.impact === 'critical')
      const serious = axe.violations.filter((v) => v.impact === 'serious')
      report.accessibility.push({
        route,
        passes: axe.passes.length,
        violationsTotal: axe.violations.length,
        criticalCount: critical.length,
        seriousCount: serious.length,
        criticalIds: critical.map((v) => v.id),
        seriousIds: serious.map((v) => v.id),
      })
      console.log(`AXE | ${route.padEnd(20)} | passes=${axe.passes.length} | critical=${critical.length} | serious=${serious.length}`)
    }

    // 3. 4-Language live switch check via single-flag dropdown
    await page.goto(`${BASE_URL}/encyclopedia`, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(600)
    for (const code of ['pt-BR', 'en-US', 'ru-RU', 'es-ES']) {
      await page.locator('[data-testid="kaos-lang-trigger"]').click()
      await page.locator(`[data-lang-option="${code}"]`).click()
      await page.waitForTimeout(300)
      const h1 = await page.locator('h1').first().innerText().catch(() => '')
      report.i18nCheck[code] = { h1, ok: h1.length > 3 }
    }
    // Restore pt-BR
    await page.locator('[data-testid="kaos-lang-trigger"]').click()
    await page.locator('[data-lang-option="pt-BR"]').click()

    // 4. Keyboard Escape check on Entity Viewer V2 popup
    await page.goto(`${BASE_URL}/encyclopedia?q=Draconic%20Bow`, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(900)
    const row = page.locator('tbody tr', { hasText: 'Draconic Bow' }).first()
    let escClosed = false
    if (await row.count()) {
      await row.click()
      await page.locator('[data-testid="kaos-entity-viewer-v2"]').waitFor({ state: 'visible', timeout: 10000 })
      await page.keyboard.press('Escape')
      await page.waitForTimeout(350)
      escClosed = (await page.locator('[data-testid="kaos-entity-viewer-v2"]').count()) === 0
    }
    report.keyboardAndFocus = { escapeClosesEntityViewer: escClosed }

    fs.writeFileSync(OUT_JSON, JSON.stringify(report, null, 2))
    console.log('SAVED ->', OUT_JSON)
  } finally {
    await browser.close()
  }
}

run().catch((err) => {
  console.error(err)
  process.exit(1)
})
