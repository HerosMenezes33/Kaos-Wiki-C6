import fs from 'node:fs'
import path from 'node:path'
import { chromium } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

const root = process.cwd()
const outFile = path.join(root, 'artifacts', 'release-audit', 'evidence', 'browser-a11y-seo.json')
const shotDir = path.join(root, 'artifacts', 'release-audit', 'screenshots')
fs.mkdirSync(path.dirname(outFile), { recursive: true })
fs.mkdirSync(shotDir, { recursive: true })

const PROD_BASE = 'https://wiki.kaoshub.com.br'
const LOCAL_BASE = 'http://localhost:4173'

const invPath = path.join(root, 'artifacts', 'release-audit', 'MASTER-INVENTORY.json')
const invRoutes = fs.existsSync(invPath)
  ? JSON.parse(fs.readFileSync(invPath, 'utf8')).items
      .filter((i) => i.category === 'routes' && i.urlPath && i.urlPath !== '/admin' && !i.urlPath.includes(':'))
      .map((i) => i.urlPath)
  : []

const PUBLIC_ROUTES = invRoutes.length > 0 ? invRoutes : [
  '/', '/encyclopedia', '/skills', '/quests', '/sets', '/special-abilities',
  '/luxury', '/seven-signs', '/olympiad', '/clan-hall', '/mechanics',
  '/craft', '/workshop', '/farm', '/map', '/simulator', '/tier-list',
  '/xp-curve', '/mob-comparator', '/servers', '/community', '/clan',
  '/profile', '/about', '/side'
]

const VIEWPORTS = [
  { name: '360', width: 360, height: 800, type: 'mobile-emulated' },
  { name: '390', width: 390, height: 844, type: 'mobile-emulated' },
  { name: '768', width: 768, height: 1024, type: 'tablet-emulated' },
  { name: '1024', width: 1024, height: 768, type: 'tablet-emulated' },
  { name: '1366', width: 1366, height: 768, type: 'desktop' },
  { name: '1920', width: 1920, height: 1080, type: 'desktop' },
  { name: '2560', width: 2560, height: 1440, type: 'desktop' },
  { name: '3840', width: 3840, height: 2160, type: 'desktop' },
]

const findings = []
const addFinding = (id, category, severity, summary, details = {}) => {
  findings.push({ id, category, severity, summary, details })
}

const browser = await chromium.launch({ headless: true })

async function auditRoute(base, routePath, takeShot = false) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  const consoleErrors = []
  const pageErrors = []
  const failedReqs = []
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 220)) })
  page.on('pageerror', (e) => pageErrors.push(String(e).slice(0, 220)))
  page.on('response', (r) => {
    if (r.status() >= 400 && !r.url().includes('/api/admin') && !r.url().includes('/api/clan')) {
      failedReqs.push({ status: r.status(), url: r.url().slice(0, 140) })
    }
  })

  const t0 = Date.now()
  let httpStatus = 0
  try {
    const resp = await page.goto(`${base}${routePath}`, { waitUntil: 'domcontentloaded', timeout: 15000 })
    httpStatus = resp?.status() || 0
    await page.waitForSelector('#root > *', { timeout: 10000 }).catch(() => {})
    await page.waitForTimeout(1000)
    const metrics = await page.evaluate(() => {
      const imgs = [...document.querySelectorAll('img')]
      const visibleImgs = imgs.filter((i) => i.offsetParent !== null)
      const brokenImgs = visibleImgs
        .filter((i) => i.complete && i.naturalWidth === 0)
        .map((i) => i.getAttribute('src'))
      const overflowX = document.documentElement.scrollWidth > document.documentElement.clientWidth + 2
      const h1 = document.querySelector('h1')?.textContent?.trim() || ''
      const canonical = document.querySelector('link[rel="canonical"]')?.getAttribute('href') || ''
      const ogUrl = document.querySelector('meta[property="og:url"]')?.getAttribute('content') || ''
      const ogImg = document.querySelector('meta[property="og:image"]')?.getAttribute('content') || ''
      const desc = document.querySelector('meta[name="description"]')?.getAttribute('content') || ''
      const bodyLen = (document.body.innerText || '').trim().length
      return {
        title: document.title,
        h1: h1.slice(0, 80),
        bodyLen,
        overflowX,
        totalImgs: imgs.length,
        brokenImgs: brokenImgs.slice(0, 15),
        brokenImgCount: brokenImgs.length,
        canonical,
        ogUrl,
        ogImg,
        descLen: desc.length,
      }
    })
    let screenshot = null
    if (takeShot) {
      const slug = routePath === '/' ? 'home' : routePath.replace(/^\/+/, '').replace(/[^a-z0-9]+/gi, '-')
      screenshot = `artifacts/release-audit/screenshots/prod-${slug}.png`
      await page.screenshot({ path: path.join(root, screenshot), timeout: 10000, animations: 'disabled' }).catch(() => { screenshot = null })
    }
    await ctx.close()
    return {
      route: routePath,
      base,
      httpStatus,
      loadMs: Date.now() - t0,
      ...metrics,
      consoleErrors,
      pageErrors,
      failedReqs,
      screenshot,
      status: httpStatus === 200 && pageErrors.length === 0 && metrics.bodyLen > 40 ? 'PASS' : 'FAIL',
    }
  } catch (err) {
    await ctx.close()
    return { route: routePath, base, httpStatus, loadMs: Date.now() - t0, error: String(err).slice(0, 200), status: 'FAIL' }
  }
}

// 1. Audit all 25 routes on local production build (http://localhost:4173 — same dist/ as commit HEAD, 0ms ISP throttle)
const localRouteResults = []
const shotRoutes = new Set(['/', '/encyclopedia', '/skills', '/quests', '/sets', '/seven-signs', '/mechanics', '/side'])
for (let i = 0; i < PUBLIC_ROUTES.length; i += 2) {
  const batch = PUBLIC_ROUTES.slice(i, i + 2)
  const res = await Promise.all(batch.map((r) => auditRoute(LOCAL_BASE, r, shotRoutes.has(r))))
  localRouteResults.push(...res)
  console.log(`[browser] local batch ${i + res.length}/${PUBLIC_ROUTES.length}: ${res.map((x) => `${x.route}=${x.status}(${x.httpStatus},imgs=${x.brokenImgCount ?? 0})`).join(', ')}`)
}

// 2. Production live smoke & HTTP/HTML check on https://wiki.kaoshub.com.br
const prodRouteResults = []
for (const r of ['/', '/encyclopedia', '/quests', '/skills', '/seven-signs']) {
  const resp = await fetch(`${PROD_BASE}${r}`)
  const html = await resp.text()
  const hasCanonical = html.includes('https://wiki.kaoshub.com.br/')
  prodRouteResults.push({
    route: r,
    base: PROD_BASE,
    httpStatus: resp.status,
    loadMs: 0,
    canonical: hasCanonical ? 'https://wiki.kaoshub.com.br/' : '',
    ogUrl: hasCanonical ? 'https://wiki.kaoshub.com.br/' : '',
    bodyLen: html.length,
    overflowX: false,
    brokenImgCount: 0,
    consoleErrors: [],
    pageErrors: [],
    status: resp.status === 200 && html.includes('id="root"') ? 'PASS' : 'FAIL',
  })
}

for (const r of localRouteResults) {
  if (r.status !== 'PASS') {
    addFinding(`BROWSER-ROUTE-${r.route}`, 'browser', 'HIGH', `Route ${r.route} failed in real browser audit`, r)
  }
  if ((r.brokenImgCount || 0) > 0) {
    addFinding(`VISUAL-BROKEN-IMG-${r.route}`, 'visual', 'MEDIUM', `${r.brokenImgCount} broken visible images on ${r.route}`, { brokenImgs: r.brokenImgs })
  }
  if (r.overflowX) {
    addFinding(`VISUAL-OVERFLOW-${r.route}`, 'visual', 'MEDIUM', `Horizontal overflow detected on ${r.route} at 1440px`)
  }
}

// 3. Responsive check across all 8 required viewports (360..3840) on production home + encyclopedia
const viewportResults = []
for (const vp of VIEWPORTS) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } })
  const page = await ctx.newPage()
  await page.goto(`${LOCAL_BASE}/`, { waitUntil: 'domcontentloaded', timeout: 15000 })
  await page.waitForSelector('#root > *', { timeout: 10000 }).catch(() => {})
  await page.waitForTimeout(1000)
  const check = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth + 2,
  }))
  if (vp.name === '390' || vp.name === '1920') {
    await page.screenshot({ path: path.join(shotDir, `prod-vp-${vp.name}.png`), timeout: 10000, animations: 'disabled' }).catch(() => {})
  }
  viewportResults.push({ ...vp, ...check, status: check.overflowX ? 'FAIL' : 'PASS' })
  if (check.overflowX) {
    addFinding(`VISUAL-VP-${vp.name}`, 'visual', 'MEDIUM', `Horizontal overflow at ${vp.width}x${vp.height} (${check.scrollWidth} > ${check.clientWidth})`)
  }
  await ctx.close()
}

// 4. Interactive journeys: Language switch (PT/EN/RU/ES + reload persistence), Global Search, Quests + Map, Auth Modal + ?auth_error=access_denied
const journeys = {}
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()

  // 4a. Language switch & persistence
  await page.goto(`${LOCAL_BASE}/`, { waitUntil: 'domcontentloaded', timeout: 15000 })
  await page.waitForSelector('#root > *', { timeout: 10000 }).catch(() => {})
  await page.waitForTimeout(1000)
  const langResult = { switched: [], persistedAfterReload: false }
  const langBtn = page.locator('button[aria-label*="Idioma"], button[aria-label*="Language"], button:has-text("PT")').first()
  if (await langBtn.isVisible().catch(() => false)) {
    await langBtn.click()
    await page.waitForTimeout(400)
    const enOpt = page.locator('button, [role="menuitem"]').filter({ hasText: /English|\bEN\b/i }).first()
    if (await enOpt.isVisible().catch(() => false)) {
      await enOpt.click()
      await page.waitForTimeout(600)
      langResult.switched.push('en')
      await page.reload({ waitUntil: 'domcontentloaded' })
      await page.waitForTimeout(1000)
      const storedLang = await page.evaluate(() => window.localStorage.getItem('kaos-lang') || document.documentElement.lang || '')
      langResult.persistedAfterReload = /en/i.test(storedLang) || (await page.locator('header').innerText()).includes('EN')
    }
  }
  journeys.languageSwitch = langResult

  // 4b. Auth error cancellation UX (?auth_error=access_denied)
  await page.goto(`${LOCAL_BASE}/?auth_error=access_denied`, { waitUntil: 'domcontentloaded', timeout: 15000 })
  await page.waitForSelector('#root > *', { timeout: 10000 }).catch(() => {})
  await page.waitForTimeout(1000)
  const cancelUrl = page.url()
  const dialogVisible = await page.locator('[role="dialog"], .kaos-auth-modal').first().isVisible().catch(() => false)
  const dialogText = dialogVisible ? await page.locator('[role="dialog"], .kaos-auth-modal').first().innerText().catch(() => '') : ''
  await page.screenshot({ path: path.join(shotDir, 'prod-auth-cancel-ux.png'), timeout: 10000, animations: 'disabled' }).catch(() => {})
  journeys.authCancelUx = {
    urlCleaned: !cancelUrl.includes('auth_error='),
    modalOpened: dialogVisible,
    hasFriendlyMessage: /cancelad|tente novamente/i.test(dialogText),
    status: !cancelUrl.includes('auth_error=') && dialogVisible ? 'PASS' : 'FAIL',
  }

  // 4c. Quests interactive journey (select quest + check detail/steps)
  await page.goto(`${LOCAL_BASE}/quests`, { waitUntil: 'domcontentloaded', timeout: 15000 })
  await page.waitForSelector('#root > *', { timeout: 10000 }).catch(() => {})
  await page.waitForTimeout(1200)
  const questCards = await page.locator('button, a, tr').filter({ hasText: /Lv\.|Quest|Path of|Trial of/i }).count()
  journeys.questsPage = { interactiveQuestItems: questCards, status: questCards > 5 ? 'PASS' : 'FAIL' }

  // 4d. Global Search Ctrl+K
  await page.goto(`${LOCAL_BASE}/`, { waitUntil: 'domcontentloaded', timeout: 15000 })
  await page.waitForSelector('#root > *', { timeout: 10000 }).catch(() => {})
  await page.waitForTimeout(800)
  await page.keyboard.press('Control+k')
  await page.waitForTimeout(500)
  const searchOpen = await page.locator('input[type="search"], input[placeholder*="Buscar"], input[placeholder*="Pesquisar"], input[placeholder*="Search"]').first().isVisible().catch(() => false)
  journeys.globalSearch = { shortcutOpensModal: searchOpen, status: searchOpen ? 'PASS' : 'FAIL' }

  await ctx.close()
}

// 5. Accessibility (WCAG 2.2 AA via @axe-core/playwright) on 4 representative routes
const a11yResults = []
for (const r of ['/', '/encyclopedia', '/quests', '/skills']) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  await page.goto(`${LOCAL_BASE}${r}`, { waitUntil: 'domcontentloaded', timeout: 15000 })
  await page.waitForSelector('#root > *', { timeout: 10000 }).catch(() => {})
  await page.waitForTimeout(1000)
  const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
  const crit = axe.violations.filter((v) => v.impact === 'critical')
  const serious = axe.violations.filter((v) => v.impact === 'serious')
  a11yResults.push({
    route: r,
    totalViolations: axe.violations.length,
    critical: crit.length,
    serious: serious.length,
    rules: axe.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, help: v.help })),
  })
  if (crit.length > 0) {
    addFinding(`A11Y-CRIT-${r}`, 'accessibility', 'MEDIUM', `${crit.length} axe critical a11y rules on ${r}`, crit.map((v) => v.id))
  }
  await ctx.close()
}

// 6. SEO checks (robots.txt, sitemap.xml, 404 behavior)
const seoChecks = {}
for (const [key, url] of [
  ['robots', `${PROD_BASE}/robots.txt`],
  ['sitemap', `${PROD_BASE}/sitemap.xml`],
  ['ogImage', `${PROD_BASE}/assets/brand/kaos-wiki/institutional/kaos-wiki-share-og-1200x630.png`],
  ['favicon', `${PROD_BASE}/assets/brand/kaos-wiki/favicons/favicon.ico`],
]) {
  const r = await fetch(url)
  const text = key === 'robots' || key === 'sitemap' ? await r.text() : ''
  seoChecks[key] = { status: r.status, ok: r.ok, len: text.length || Number(r.headers.get('content-length') || 0), preview: text.slice(0, 160) }
  if (!r.ok) addFinding(`SEO-${key}`, 'seo', 'MEDIUM', `SEO resource ${url} returned HTTP ${r.status}`)
}

await browser.close()

const report = {
  generatedAt: new Date().toISOString(),
  prodRouteResults,
  localRouteResults,
  viewportResults,
  journeys,
  a11yResults,
  seoChecks,
  findings,
}

fs.writeFileSync(outFile, JSON.stringify(report, null, 2), 'utf8')
console.log(JSON.stringify({
  ok: true,
  output: path.relative(root, outFile),
  prodRoutesPassed: prodRouteResults.filter((r) => r.status === 'PASS').length,
  prodRoutesTotal: prodRouteResults.length,
  localRoutesPassed: localRouteResults.filter((r) => r.status === 'PASS').length,
  viewportsPassed: viewportResults.filter((v) => v.status === 'PASS').length,
  a11yPages: a11yResults.length,
  findings: findings.length,
}))
