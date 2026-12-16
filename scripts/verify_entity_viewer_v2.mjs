import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'

const BASE_URL = 'http://127.0.0.1:4173'
const OUT_DIR = 'D:/KAOS-Research/L2Tools-Engineering/screenshots/entity-viewer-v2'
fs.mkdirSync(OUT_DIR, { recursive: true })

const report = {
  timestamp: new Date().toISOString(),
  baseUrl: BASE_URL,
  consoleErrors: [],
  pageErrors: [],
  failedRequests: [],
  checks: {},
  archetypes: [],
}

async function run() {
  const browser = await chromium.launch({
    headless: true,
    args: [
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--no-sandbox',
    ],
  })

  try {
    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } })
    const page = await context.newPage()
    const cdp = await context.newCDPSession(page)
    const snap = async (filename, clip) => {
      console.log('SNAP ->', filename)
      const params = { format: 'png' }
      if (clip) params.clip = { ...clip, scale: 1 }
      const { data } = await cdp.send('Page.captureScreenshot', params)
      fs.writeFileSync(path.join(OUT_DIR, filename), Buffer.from(data, 'base64'))
    }

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text()
        if (!text.includes('404') || !text.includes('9999999')) {
          report.consoleErrors.push(text)
        }
      }
    })
    page.on('pageerror', (err) => report.pageErrors.push(String(err)))
    page.on('response', (res) => {
      if (res.status() >= 400 && !res.url().includes('9999999')) {
        report.failedRequests.push({ status: res.status(), url: res.url() })
      }
    })

    // =========================================================================
    // 1. FIX C: Header Language Single-Flag Dropdown
    // =========================================================================
    await page.goto(`${BASE_URL}/encyclopedia`, { waitUntil: 'networkidle' })
    await page.waitForTimeout(800)

    const langTrigger = page.locator('[data-testid="kaos-lang-trigger"]')
    await langTrigger.waitFor({ state: 'visible', timeout: 10000 })
    const flatFlagButtonsBefore = await page.locator('.kaos-flag-btn').count()
    await langTrigger.click()
    await page.waitForTimeout(300)
    const langMenu = page.locator('[data-testid="kaos-lang-menu"]')
    const langMenuVisible = await langMenu.isVisible()
    const langOptionsCount = await page.locator('.kaos-flag-option').count()
    await snap('after-fix-lang-dropdown-1920.png', { x: 1200, y: 0, width: 720, height: 320 })
    await page.locator('[data-lang-option="pt-BR"]').click()
    await page.waitForTimeout(250)

    report.checks.fixC_languageDropdown = {
      ok: flatFlagButtonsBefore === 0 && langMenuVisible && langOptionsCount === 4,
      flatFlagButtonsBefore,
      langMenuVisible,
      langOptionsCount,
    }

    // =========================================================================
    // 2. PILOT: Draconic Bow (#7575) inside Encyclopedia Popup (EV-01..EV-80)
    // =========================================================================
    await page.goto(`${BASE_URL}/encyclopedia?q=Draconic%20Bow`, { waitUntil: 'networkidle' })
    await page.waitForTimeout(900)

    await page.evaluate(() => window.scrollTo(0, 220))
    await page.waitForTimeout(200)
    const parentScrollBefore = await page.evaluate(() => window.scrollY)

    const draconicRow = page.locator('tbody tr', { hasText: 'Draconic Bow' }).first()
    await draconicRow.waitFor({ state: 'visible', timeout: 10000 })
    await draconicRow.click()

    const modal = page.locator('[data-testid="kaos-entity-viewer-v2"]')
    await modal.waitFor({ state: 'visible', timeout: 15000 })

    // Wait for 3D viewer to finish loading
    await page.waitForFunction(() => {
      const stage = document.querySelector('[data-testid="kaos-3d-viewer"]')
      return stage && (stage.getAttribute('data-3d-status') === 'ready' || stage.getAttribute('data-3d-status') === 'error')
    }, { timeout: 25000 })
    await page.waitForTimeout(1400)

    const pilot3dStatus = await page.locator('[data-testid="kaos-3d-viewer"]').getAttribute('data-3d-status')
    const hasCanvas = (await page.locator('[data-testid="kaos-3d-viewer"] canvas').count()) > 0
    const modalBox = await modal.boundingBox()
    const translatedSlotText = await page.locator('.kaos-ev2-tech-grid').first().innerText().catch(() => '')

    await snap('after-draconic-bow-1920.png')

    // Tab: Special Abilities
    const saTab = page.locator('[data-testid="ev2-tab-sa"]')
    const saTabVisible = await saTab.isVisible().catch(() => false)
    if (saTabVisible) {
      await saTab.click()
      await page.waitForTimeout(450)
      await snap('after-draconic-bow-sa-1920.png')
    }

    // Tab: Enchant Simulator (+0 -> +10 live delta)
    const enchantTab = page.locator('[data-testid="ev2-tab-enchant"]')
    let enchantOk = false
    let patk0 = ''
    let patk10 = ''
    if (await enchantTab.isVisible().catch(() => false)) {
      await enchantTab.click()
      await page.waitForTimeout(400)
      patk0 = await page.locator('.kaos-ev2-stat-hero.is-patk').first().innerText().catch(() => '')
      const plus10Btn = page.locator('[data-testid="ev2-panel-enchant"] button', { hasText: '+10' }).first()
      if (await plus10Btn.count()) {
        await plus10Btn.click()
        await page.waitForTimeout(350)
      }
      patk10 = await page.locator('.kaos-ev2-stat-hero.is-patk').first().innerText().catch(() => '')
      enchantOk = Boolean(patk0 && patk10 && patk0 !== patk10)
      await snap('after-draconic-bow-enchant-1920.png')
    }

    // Tab: Craft & Recipes + Entity Navigation Stack push & breadcrumb jump-back
    const craftTab = page.locator('[data-testid="ev2-tab-craft"]')
    let stackPushOk = false
    let stackJumpBackOk = false
    if (await craftTab.isVisible().catch(() => false)) {
      await craftTab.click()
      await page.waitForTimeout(450)
      await snap('after-draconic-bow-craft-1920.png')
      const firstCraftLink = page.locator('[data-testid="ev2-panel-craft"] button', { hasText: 'Mithril Alloy' }).first()
      if (await firstCraftLink.count()) {
        await firstCraftLink.click()
        await page.waitForTimeout(1000)
        const crumbs = await page.locator('.kaos-ev2-breadcrumbs button').count()
        stackPushOk = crumbs >= 2
        if (crumbs >= 2) {
          await page.locator('.kaos-ev2-breadcrumbs button').first().click()
          await page.waitForTimeout(1000)
          const titleAfterBack = await page.locator('.kaos-ev2-title').innerText().catch(() => '')
          stackJumpBackOk = titleAfterBack.includes('Draconic Bow')
        }
      }
    }

    // Test Fullscreen Expand & Restore
    const expandBtn = page.locator('[data-testid="ev2-expand-btn"]')
    let expandOk = false
    if (await expandBtn.count()) {
      await expandBtn.click()
      await page.waitForTimeout(250)
      const isExpanded = await modal.evaluate((el) => el.classList.contains('is-expanded'))
      await expandBtn.click()
      await page.waitForTimeout(250)
      const isRestored = await modal.evaluate((el) => !el.classList.contains('is-expanded'))
      expandOk = isExpanded && isRestored
    }

    // Close popup and verify Encyclopedia filter & scroll preserved
    await page.locator('[data-testid="ev2-close-btn"]').click()
    await page.waitForTimeout(350)
    const modalClosed = (await modal.count()) === 0
    const parentScrollAfter = await page.evaluate(() => window.scrollY)
    const searchValAfter = await page.locator('input[type="search"], .kaos-ctx-search-input').first().inputValue().catch(() => '')

    // Test EN-US + Light Mode inside Entity Viewer V2
    await langTrigger.click()
    await page.locator('[data-lang-option="en-US"]').click()
    await page.waitForTimeout(300)
    await page.locator('.kaos-theme-toggle').click()
    await page.waitForTimeout(350)
    await draconicRow.click()
    await modal.waitFor({ state: 'visible', timeout: 10000 })
    await page.waitForTimeout(1000)
    await snap('after-draconic-bow-en-light-1920.png')
    await page.locator('[data-testid="ev2-close-btn"]').click()
    await page.waitForTimeout(250)

    // Restore Dark Mode + PT-BR
    await page.locator('.kaos-theme-toggle').click()
    await langTrigger.click()
    await page.locator('[data-lang-option="pt-BR"]').click()
    await page.waitForTimeout(300)

    report.checks.pilot_draconicBow = {
      ok: pilot3dStatus === 'ready' && hasCanvas && enchantOk && stackPushOk && stackJumpBackOk && expandOk && modalClosed,
      pilot3dStatus,
      hasCanvas,
      modalWidth: modalBox?.width ?? 0,
      modalHeight: modalBox?.height ?? 0,
      translatedSlotHasNoRawLrhand: !translatedSlotText.includes('lrhand'),
      saTabVisible,
      enchantOk,
      patk0: patk0.replace(/\s+/g, ' '),
      patk10: patk10.replace(/\s+/g, ' '),
      stackPushOk,
      stackJumpBackOk,
      expandOk,
      modalClosed,
      parentStatePreserved: searchValAfter.includes('Draconic Bow') && Math.abs(parentScrollAfter - parentScrollBefore) < 40,
    }

    // =========================================================================
    // 3. REPRESENTATIVE ARCHETYPES via Encyclopedia click-through
    // =========================================================================
    const archetypeTests = [
      { label: 'Imperial Crusader Breastplate (Armor 3D)', url: `${BASE_URL}/encyclopedia?tab=armors&q=Imperial%20Crusader%20Breastplate`, match: 'Imperial Crusader Breastplate', shot: 'after-armor-3d-1920.png', expect3d: true },
      { label: 'Valakas (Grand Boss)', url: `${BASE_URL}/encyclopedia?tab=grand-bosses&q=Valakas`, match: 'Valakas', shot: 'after-grandboss-valakas-1920.png', expect3d: false },
      { label: 'Necklace of Valakas (Boss Jewelry)', url: `${BASE_URL}/encyclopedia?tab=jewels&q=Necklace%20of%20Valakas`, match: 'Necklace of Valakas', expect3d: false },
      { label: 'Mithril Alloy (Material)', url: `${BASE_URL}/encyclopedia?tab=materials&q=Mithril%20Alloy`, match: 'Mithril Alloy', expect3d: false },
      { label: 'Recipe: Draconic Bow 60%', url: `${BASE_URL}/encyclopedia?tab=materials&q=Recipe%3A%20Draconic%20Bow`, match: 'Draconic Bow', expect3d: false },
      { label: 'Soulshot: S-Grade (Consumable)', url: `${BASE_URL}/encyclopedia?tab=others&q=Soulshot%3A%20S-Grade`, match: 'Soulshot', expect3d: false },
      { label: 'Short Sword (Weapon No-SA)', url: `${BASE_URL}/encyclopedia?tab=weapons&q=Short%20Sword`, match: 'Short Sword', expect3d: true },
      { label: 'Taurin (NPC)', url: `${BASE_URL}/encyclopedia?tab=npcs&q=Taurin`, match: 'Taurin', expect3d: false },
      { label: 'Gremlin (Monster)', url: `${BASE_URL}/encyclopedia?tab=monsters&q=Gremlin`, match: 'Gremlin', expect3d: false },
    ]

    for (const t of archetypeTests) {
      await page.goto(t.url, { waitUntil: 'networkidle' })
      await page.waitForTimeout(700)
      const row = page.locator('tbody tr', { hasText: t.match }).first()
      let visible = false
      let status3d = 'none'
      let title = ''
      let tabCount = 0
      if (await row.count()) {
        await row.click()
        await modal.waitFor({ state: 'visible', timeout: 10000 }).catch(() => {})
        visible = await modal.isVisible().catch(() => false)
        if (t.expect3d && visible) {
          await page.waitForFunction(() => {
            const s = document.querySelector('[data-testid="kaos-3d-viewer"]')
            return s && s.getAttribute('data-3d-status') !== 'loading'
          }, { timeout: 20000 }).catch(() => {})
          await page.waitForTimeout(900)
          status3d = (await page.locator('[data-testid="kaos-3d-viewer"]').getAttribute('data-3d-status').catch(() => 'none')) || 'none'
        } else if (visible) {
          await page.waitForTimeout(500)
        }
        title = await page.locator('.kaos-ev2-title').innerText().catch(() => '')
        tabCount = await page.locator('.kaos-ev2-tabs button').count()
        if (t.shot && visible) {
          await snap(t.shot)
        }
      }
      report.archetypes.push({ label: t.label, visible, title, tabCount, status3d })
    }

    // Standalone 3D embed check (/embed/model/7575)
    await page.goto(`${BASE_URL}/embed/model/7575`, { waitUntil: 'networkidle' })
    await page.waitForTimeout(2000)
    const embedCanvas = (await page.locator('canvas').count()) > 0
    report.checks.embedModel7575 = { ok: embedCanvas }

    // =========================================================================
    // 4. FIX A + FIX B + FIX D: ClassDetailView (Gladiator #2) + Common Craft Icons + KAOS Blue Comments & Smart Scroll
    // =========================================================================
    await page.setViewportSize({ width: 1920, height: 1080 })
    await page.goto(`${BASE_URL}/skills?classId=2`, { waitUntil: 'networkidle' })
    await page.waitForTimeout(1000)

    const shellExists = (await page.locator('.kaos-class-hero-shell').count()) === 1
    const topbarInsideShell = await page.evaluate(() => {
      const shell = document.querySelector('.kaos-class-hero-shell')
      const topbar = document.querySelector('.kaos-class-topbar')
      return Boolean(shell && topbar && shell.contains(topbar))
    })
    await snap('after-fix-class-topbar-1920.png')

    // Check ALL skill icons on Gladiator (including Common Craft & Create Common Item)
    await page.locator('[data-testid="class-tab-all-skills"]').click()
    await page.waitForTimeout(700)
    const skillIconAudit = await page.evaluate(() => {
      const imgs = Array.from(document.querySelectorAll('.kaos-class-page img'))
      const broken = imgs.filter((img) => !img.complete || img.naturalWidth === 0).map((img) => img.src)
      const dashedPlaceholders = document.querySelectorAll('.kaos-class-page .item-icon-fallback, .kaos-class-page .icon-missing, .kaos-class-page .kaos-icon-placeholder').length
      const text = document.body.innerText
      return {
        totalImgs: imgs.length,
        broken,
        dashedPlaceholders,
        hasCommonCraft: text.includes('Common Craft'),
        hasCreateCommon: text.includes('Create Common Item'),
      }
    })

    const commonCraftEl = page.locator('text=Common Craft').first()
    if (await commonCraftEl.count()) {
      await commonCraftEl.scrollIntoViewIfNeeded()
      await page.waitForTimeout(400)
    }
    await snap('after-fix-common-craft-icons-1920.png')

    // Scroll to bottom to verify KAOS Blue Comments + KAOS Blue Smart Scroll Top button
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    await page.waitForTimeout(650)
    const bluePaletteAudit = await page.evaluate(() => {
      const scrollBtn = document.querySelector('.kaos-smart-scroll-top')
      const scrollStyle = scrollBtn ? getComputedStyle(scrollBtn) : null
      const commentHeading = document.querySelector('.kaos-gf-comments-title, .kaos-gf-heading')
      const commentHeadingStyle = commentHeading ? getComputedStyle(commentHeading) : null
      const commentBtn = document.querySelector('.kaos-gf-btn-primary')
      const commentBtnStyle = commentBtn ? getComputedStyle(commentBtn) : null
      return {
        scrollVisible: scrollBtn?.classList.contains('is-visible') ?? false,
        scrollBorderColor: scrollStyle?.borderColor ?? null,
        commentHeadingColor: commentHeadingStyle?.color ?? null,
        commentBtnBg: commentBtnStyle?.backgroundImage || commentBtnStyle?.backgroundColor || null,
      }
    })
    await snap('after-fix-kaos-blue-comments-scroll-1920.png')

    report.checks.fixA_classTopbarDocked = { ok: shellExists && topbarInsideShell, shellExists, topbarInsideShell }
    report.checks.fixB_skillIconsLoaded = {
      ok: skillIconAudit.broken.length === 0 && skillIconAudit.dashedPlaceholders === 0,
      ...skillIconAudit,
    }
    report.checks.fixD_kaosBlueCommentsAndScroll = {
      ok: bluePaletteAudit.scrollVisible,
      ...bluePaletteAudit,
    }

    // =========================================================================
    // 5. RESPONSIVE CHECK (1366 / 768 / 390) on Draconic Bow Popup
    // =========================================================================
    const responsiveResults = []
    for (const vp of [
      { width: 1366, height: 768 },
      { width: 768, height: 1024 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(vp)
      await page.goto(`${BASE_URL}/encyclopedia?q=Draconic%20Bow`, { waitUntil: 'networkidle' })
      await page.waitForTimeout(700)
      const rRow = page.locator('tbody tr', { hasText: 'Draconic Bow' }).first()
      let modalVis = false
      if (await rRow.count()) {
        await rRow.click()
        await modal.waitFor({ state: 'visible', timeout: 10000 }).catch(() => {})
        await page.waitForTimeout(1000)
        modalVis = await modal.isVisible().catch(() => false)
      }
      const overflowX = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      if (vp.width === 390 && modalVis) {
        await snap('after-draconic-bow-390.png')
      }
      responsiveResults.push({ ...vp, modalVis, overflowX })
    }
    report.checks.responsiveViewports = {
      ok: responsiveResults.every((r) => r.modalVis && r.overflowX <= 4),
      viewports: responsiveResults,
    }

    fs.writeFileSync(path.join(OUT_DIR, 'verification-report.json'), JSON.stringify(report, null, 2))
    console.log(JSON.stringify(report, null, 2))
  } finally {
    await browser.close()
  }
}

run().catch((err) => {
  console.error(err)
  process.exit(1)
})
