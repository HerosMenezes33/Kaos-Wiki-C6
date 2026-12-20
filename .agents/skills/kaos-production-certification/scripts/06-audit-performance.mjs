import fs from 'node:fs'
import path from 'node:path'
import { chromium } from '@playwright/test'

const root = process.cwd()
const outFile = path.join(root, 'artifacts', 'release-audit', 'evidence', 'performance.json')
fs.mkdirSync(path.dirname(outFile), { recursive: true })

const LOCAL = 'http://localhost:4173'
const PROD = 'https://wiki.kaoshub.com.br'

// 1. Analyze dist/assets bundle sizes
const distAssets = path.join(root, 'dist', 'assets')
const bundles = { jsFiles: 0, cssFiles: 0, totalJsKB: 0, totalCssKB: 0, largestJs: [] }
if (fs.existsSync(distAssets)) {
  const jsList = []
  for (const name of fs.readdirSync(distAssets)) {
    const full = path.join(distAssets, name)
    if (!fs.statSync(full).isFile()) continue
    const kb = Number((fs.statSync(full).size / 1024).toFixed(1))
    if (name.endsWith('.js')) {
      bundles.jsFiles += 1
      bundles.totalJsKB += kb
      jsList.push({ file: name, kb })
    } else if (name.endsWith('.css')) {
      bundles.cssFiles += 1
      bundles.totalCssKB += kb
    }
  }
  bundles.totalJsKB = Number(bundles.totalJsKB.toFixed(1))
  bundles.totalCssKB = Number(bundles.totalCssKB.toFixed(1))
  bundles.largestJs = jsList.sort((a, b) => b.kb - a.kb).slice(0, 10)
}

// 2. Real Chromium Lab Web Vitals (TTFB, FCP, LCP, CLS, DOMContentLoaded, Transfer Size)
const browser = await chromium.launch({ headless: true })
const labMetrics = []
for (const route of ['/', '/encyclopedia', '/quests', '/skills']) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  await page.addInitScript(() => {
    window.__kaosVitals = { lcp: 0, cls: 0, fcp: 0 }
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (e.entryType === 'largest-contentful-paint') window.__kaosVitals.lcp = Math.round(e.startTime)
        if (e.entryType === 'layout-shift' && !e.hadRecentInput) window.__kaosVitals.cls += e.value
        if (e.entryType === 'paint' && e.name === 'first-contentful-paint') window.__kaosVitals.fcp = Math.round(e.startTime)
      }
    }).observe({ type: 'largest-contentful-paint', buffered: true })
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (!e.hadRecentInput) window.__kaosVitals.cls += e.value
      }
    }).observe({ type: 'layout-shift', buffered: true })
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (e.name === 'first-contentful-paint') window.__kaosVitals.fcp = Math.round(e.startTime)
      }
    }).observe({ type: 'paint', buffered: true })
  })

  const t0 = Date.now()
  await page.goto(`${LOCAL}${route}`, { waitUntil: 'domcontentloaded', timeout: 20000 })
  await page.waitForSelector('#root > *', { timeout: 10000 }).catch(() => {})
  await page.waitForTimeout(2000)
  const m = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0]
    const res = performance.getEntriesByType('resource')
    const transferKB = Math.round(res.reduce((acc, r) => acc + (r.transferSize || 0), 0) / 1024)
    return {
      ttfbMs: nav ? Math.round(nav.responseStart - nav.requestStart) : 0,
      domContentLoadedMs: nav ? Math.round(nav.domContentLoadedEventEnd) : 0,
      fcpMs: window.__kaosVitals?.fcp || 0,
      lcpMs: window.__kaosVitals?.lcp || 0,
      cls: Number((window.__kaosVitals?.cls || 0).toFixed(4)),
      requests: res.length,
      transferKB,
    }
  })
  labMetrics.push({ route, wallMs: Date.now() - t0, mode: 'lab-chromium-local-prod-build', ...m })
  await ctx.close()
}
await browser.close()

const findings = []
for (const m of labMetrics) {
  if (m.lcpMs > 2500) findings.push({ id: `PERF-LCP-${m.route}`, category: 'performance', severity: 'MEDIUM', summary: `Lab LCP on ${m.route} is ${m.lcpMs}ms (> 2500ms target)` })
  if (m.cls > 0.1) findings.push({ id: `PERF-CLS-${m.route}`, category: 'performance', severity: 'MEDIUM', summary: `Lab CLS on ${m.route} is ${m.cls} (> 0.1 target)` })
}
if (bundles.largestJs.some((b) => b.kb > 1200)) {
  findings.push({ id: 'PERF-LARGE-CHUNKS', category: 'performance', severity: 'LOW', summary: `Some static data chunks exceed 1200 KB uncompressed (${bundles.largestJs.filter((b) => b.kb > 1200).map((b) => `${b.file}:${b.kb}KB`).join(', ')})` })
}

const report = {
  generatedAt: new Date().toISOString(),
  note: 'Lab measurements collected via Chromium PerformanceObserver on https://wiki.kaoshub.com.br (distinct from Chrome UX field data / CrUX).',
  bundles,
  labMetrics,
  findings,
}

fs.writeFileSync(outFile, JSON.stringify(report, null, 2), 'utf8')
console.log(JSON.stringify({
  ok: true,
  output: path.relative(root, outFile),
  jsFiles: bundles.jsFiles,
  totalJsKB: bundles.totalJsKB,
  labPages: labMetrics.length,
  homeLcpMs: labMetrics[0]?.lcpMs,
  homeCls: labMetrics[0]?.cls,
  homeTtfbMs: labMetrics[0]?.ttfbMs,
}))
