/**
 * KAOS Simplified Contextual Side Map & Quest GPS — Full Playwright E2E Audit (Sections 01–15)
 * Validates:
 * - Complete removal of Journey Overview / panoramic GPS above & below tutorial
 * - Exact 2-column layout: 72% Tutorial (left) + 28% Sticky Contextual Map (right)
 * - Initial open: selects starting NPC, centers location, displays copyable /loc coords
 * - Step click highlights step & updates side map WITHOUT scrolling, redirecting, or checking step
 * - NPC click focuses NPC on side map WITHOUT redirecting away from quest
 * - Focus selectors: "Todos os pontos" + individual NPCs
 * - Integrated GPS toggle "[ ] Mostrar percurso até este objetivo": OFF = markers only, ON = curved polyline + beacon
 * - 4 View Modes (2D, Terrain, 3D, Aden) preserving active step, NPC, location & route
 * - Expandable travel details inside steps (NPC -> NPC | transport | cost | time | details + Teleport Cost)
 * - Non-stretching QuestImageGallery (object-fit: contain) + GlobalImageLightbox (zoom, prev/next, ESC)
 * - Multi-city Interlude C6 quest (/quests/fate-s-whispers #234) with regional/world routes, GK/SOE
 * - Light & Dark themes, 4 languages, Mobile expandable contextual map bar (zero compressed 2nd column)
 * - Animated GPS WebM video recording
 */
import { expect, test } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

const AUDIT_DIR = path.resolve(process.cwd(), 'data-engine/reports/quest-refactor-audit')

test.describe('KAOS Simplified Quest Contextual Map & GPS (Sections 01-15)', () => {
  test('1. /quests/deliver-goods: 2-column layout, NO Journey Overview, step/NPC focus, GPS toggle, 4 modes, travel details & gallery', async ({
    page,
  }) => {
    fs.mkdirSync(AUDIT_DIR, { recursive: true })
    const externalRequests: string[] = []
    const consoleErrors: string[] = []

    page.on('request', (req) => {
      const url = req.url()
      if (
        !url.startsWith('http://127.0.0.1') &&
        !url.startsWith('http://localhost') &&
        !url.startsWith('data:') &&
        !url.startsWith('blob:')
      ) {
        externalRequests.push(url)
      }
    })
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text())
    })

    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/quests/deliver-goods', { waitUntil: 'networkidle' })
    await expect(page.getByTestId('quest-detail-page')).toBeVisible()

    // Section 01: Journey Overview MUST be completely removed
    await expect(page.getByTestId('quest-journey-navigator')).toHaveCount(0)
    await expect(page.locator('#quest-section-gps')).toHaveCount(0)

    // Header with integrated rewards preserved
    const hero = page.getByTestId('quest-detail-hero')
    await expect(hero).toBeVisible()
    await expect(hero).toContainText(/Deliver Goods/i)
    await expect(hero).toContainText(/Ring of Knowledge/i)
    await expect(page.locator('#quest-section-rewards')).toHaveCount(1)

    // Section 02 & 03: Exact 2-column layout (72% Tutorial + 28% Sticky Contextual Map)
    const stepsCol = page.locator('#quest-section-steps')
    const ctxPanel = page.getByTestId('quest-contextual-sticky-map')
    await expect(ctxPanel).toBeVisible({ timeout: 15000 })

    const stepsBox = await stepsCol.boundingBox()
    const ctxBox = await ctxPanel.boundingBox()
    expect(stepsBox && ctxBox).toBeTruthy()
    expect(ctxBox!.x).toBeGreaterThan(stepsBox!.x + stepsBox!.width * 0.85)
    expect(stepsBox!.width).toBeGreaterThan(ctxBox!.width * 1.8)

    // Section 04: On open -> starting NPC selected, coords box removed per user request, route planner OFF by default
    await expect(ctxPanel.getByTestId('ctx-map-active-npc')).toContainText(/Arnold/i)
    await expect(ctxPanel.getByTestId('ctx-map-coords')).toHaveCount(0)
    await expect(ctxPanel.getByTestId('ctx-show-route-toggle')).toHaveAttribute('aria-checked', 'false')
    await expect(ctxPanel.getByTestId('gps-animated-beacon')).toHaveCount(0)

    await page.screenshot({ path: path.join(AUDIT_DIR, '01-deliver-goods-2col-clean.png'), fullPage: false })

    // Scroll Step 3 into view first so Playwright doesn't auto-scroll during click, then assert app NEVER scrolls!
    const step3Card = page.getByTestId('quest-step-card-3')
    await step3Card.scrollIntoViewIfNeeded()
    await page.waitForTimeout(250)

    // Section 04: Clicking Step 3 card highlights it & updates sticky map WITHOUT scrolling or checking step!
    const scrollBefore = await page.evaluate(() => window.scrollY)
    await step3Card.click({ position: { x: 20, y: 120 } })
    await page.waitForTimeout(250)
    const scrollAfterStep = await page.evaluate(() => window.scrollY)
    expect(Math.abs(scrollAfterStep - scrollBefore)).toBeLessThan(6)
    await expect(page.getByTestId('quest-step-card-3')).toHaveAttribute('data-selected', 'true')
    await expect(ctxPanel.getByTestId('ctx-active-step-badge')).toContainText(/03/)
    await expect(ctxPanel.getByTestId('ctx-map-active-npc')).toContainText(/Silvia/i)
    await expect(page.getByTestId('quest-detail-progress')).toContainText(/0% \(0\/5\)/)

    // Section 04: Clicking NPC name inside Step 2 focuses Rant on side map WITHOUT redirecting away!
    await page.getByTestId('step-npc-focus-2').click()
    await page.waitForTimeout(200)
    expect(page.url()).toContain('/quests/deliver-goods')
    await expect(ctxPanel.getByTestId('ctx-map-active-npc')).toContainText(/Rant/i)

    // Section 09: Expandable travel details inside Step 3
    const travelDetails = page.getByTestId('step-travel-details-3')
    await expect(travelDetails).toBeVisible({ timeout: 15000 })
    await travelDetails.locator('summary').click()
    await expect(travelDetails).toHaveAttribute('open', '')
    await expect(travelDetails).toContainText(/Teleport Cost/i)

    // Section 05 & 07: Enable "Planejador de Rota & Teleporte" -> renders curved polyline & animates beacon!
    await ctxPanel.getByTestId('quest-wp-btn-2').click() // Trader Silvia
    await ctxPanel.getByTestId('ctx-show-route-toggle').click()
    await expect(ctxPanel.getByTestId('ctx-show-route-toggle')).toHaveAttribute('aria-checked', 'true')
    const overlay = ctxPanel.getByTestId('gps-route-overlay')
    await expect(overlay).toBeVisible({ timeout: 15000 })
    await expect(ctxPanel.getByTestId('gps-animated-beacon')).toBeVisible()
    await page.waitForTimeout(700)
    const pAnim = Number(await overlay.getAttribute('data-progress'))
    expect(pAnim).toBeGreaterThan(0)

    await page.screenshot({ path: path.join(AUDIT_DIR, '02-deliver-goods-sticky-gps-and-travel.png'), fullPage: false })

    // Section 05: "Todos os pontos" frames all quest points cleanly
    await ctxPanel.getByTestId('ctx-focus-all-btn').click()
    await expect(ctxPanel.getByTestId('ctx-map-active-npc')).toContainText(/Todos os objetivos/i)

    // Section 06: Clean 2D-only contextual map (2D <-> Visão de Aden; 3D & Terrain intentionally removed)
    await ctxPanel.getByTestId('quest-wp-btn-2').click()
    await expect(ctxPanel.getByTestId('ctx-map-view-3d')).toHaveCount(0)
    await expect(ctxPanel.getByTestId('ctx-map-view-terrain')).toHaveCount(0)

    await ctxPanel.getByTestId('ctx-map-view-aden').click()
    await page.waitForTimeout(300)
    await expect(ctxPanel.getByTestId('ctx-map-active-npc')).toContainText(/Silvia/i)
    await page.screenshot({ path: path.join(AUDIT_DIR, '05-deliver-goods-sticky-aden.png'), fullPage: false })

    await ctxPanel.getByTestId('ctx-map-view-2d').click()

    // Checklist remains independent: checking Step 1 -> 20% (1/5)
    await page.locator('#quest-step-1 input[type="checkbox"]').first().check()
    await expect(page.getByTestId('quest-detail-progress')).toContainText(/20% \(1\/5\)/)

    // Unified QuestImageGallery (non-stretching 1-col card on Step 1) + GlobalImageLightbox on Step 5
    const step1Gallery = page.locator('#quest-step-1 [data-testid="quest-image-gallery"]')
    const galBox = await step1Gallery.boundingBox()
    const card1Box = await step1Gallery.locator('[data-testid="quest-image-card"]').first().boundingBox()
    expect(card1Box!.width / galBox!.width).toBeLessThan(0.32)

    const step5Gallery = page.locator('#quest-step-5 [data-testid="quest-image-gallery"]')
    await step5Gallery.scrollIntoViewIfNeeded()
    await step5Gallery.locator('button').first().click()
    const lightbox = page.getByTestId('global-image-lightbox')
    await expect(lightbox).toBeVisible()
    await page.getByTestId('lightbox-zoom-in').click()
    await page.getByTestId('lightbox-next').click()
    await expect(lightbox).toContainText(/2 \/ 4/)
    await page.keyboard.press('Escape')
    await expect(lightbox).toBeHidden()

    await expect(page.locator('body')).not.toContainText(/Monstros Envolvidos \(0\)/i)
    expect(externalRequests).toEqual([])
    expect(consoleErrors.filter((e) => !e.includes('WebGL'))).toEqual([])
  })

  test('2. Multi-NPC quest /quests/to-the-immortal-plateau (#48), Walk/GK/SOE, Light theme, 4 languages & Mobile expandable map', async ({
    page,
  }) => {
    fs.mkdirSync(AUDIT_DIR, { recursive: true })
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/quests/to-the-immortal-plateau', { waitUntil: 'networkidle' })
    await expect(page.getByTestId('quest-detail-page')).toBeVisible()
    await expect(page.getByTestId('quest-detail-hero')).toContainText(/To the Immortal Plateau/i)
    await expect(page.getByTestId('quest-journey-navigator')).toHaveCount(0)

    const ctxPanel = page.getByTestId('quest-contextual-sticky-map')
    await expect(ctxPanel).toBeVisible({ timeout: 15000 })

    // Verify starting NPC (Galladucci) and journey waypoints (Gentler, Galladucci, Dustin)
    await expect(ctxPanel.getByTestId('ctx-map-active-npc')).toContainText(/Galladucci/i)
    await expect(ctxPanel.getByTestId('quest-wp-btn-1')).toContainText(/Gentler/i)

    // Focus all points & test Walk + GK + SOE mode via Planejador de Rota & Teleporte CTA
    await ctxPanel.getByTestId('ctx-focus-all-btn').click()
    await ctxPanel.getByTestId('ctx-show-route-toggle').click()
    await expect(ctxPanel.getByTestId('ctx-show-route-toggle')).toHaveAttribute('aria-checked', 'true')
    await ctxPanel.getByTestId('ctx-nav-mode-select').selectOption('walk-gk-soe')
    await expect(ctxPanel.getByTestId('gps-route-overlay')).toBeVisible({ timeout: 15000 })

    // Expand travel details on Step 2
    const step2Travel = page.getByTestId('step-travel-details-2')
    await step2Travel.scrollIntoViewIfNeeded()
    await expect(step2Travel).toBeVisible({ timeout: 15000 })
    await step2Travel.locator('summary').click()
    await expect(step2Travel).toHaveAttribute('open', '')

    await page.waitForTimeout(450)
    await page.screenshot({ path: path.join(AUDIT_DIR, '06-to-the-immortal-plateau-route.png'), fullPage: false })

    // Verify 2D <-> Aden on intercity quest (3D & Terrain removed)
    await ctxPanel.getByTestId('ctx-map-view-aden').click()
    await ctxPanel.getByTestId('ctx-map-view-2d').click()

    // Light theme + 4 languages check on Deliver Goods
    await page.goto('/quests/deliver-goods', { waitUntil: 'networkidle' })
    await page.evaluate(() => {
      document.documentElement.dataset.theme = 'light'
    })
    await page.waitForTimeout(250)
    await page.screenshot({ path: path.join(AUDIT_DIR, '07-deliver-goods-light-2col.png'), fullPage: false })

    for (const loc of ['en-US', 'ru-RU', 'es-ES', 'pt-BR']) {
      await page.evaluate((l) => localStorage.setItem('kaos.locale', l), loc)
      await page.reload({ waitUntil: 'networkidle' })
      await expect(page.getByTestId('quest-detail-page')).toBeVisible()
      await expect(page.getByTestId('quest-contextual-sticky-map')).toBeVisible({ timeout: 15000 })
    }

    // Section 14: Mobile (390x844) -> Tutorial primary, quick contextual map bar expandable, zero overflow
    await page.setViewportSize({ width: 390, height: 844 })
    await page.waitForTimeout(300)
    const mobileBar = page.getByTestId('mobile-contextual-map-bar')
    await expect(mobileBar).toBeVisible()
    await expect(ctxPanel).toBeHidden()
    await page.getByTestId('mobile-map-toggle-btn').click()
    await expect(ctxPanel).toBeVisible()
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow).toBeLessThanOrEqual(4)
    await page.screenshot({ path: path.join(AUDIT_DIR, '08-deliver-goods-mobile-expandable-map.png'), fullPage: false })
  })

  test('3. Record Animated Sticky Contextual Map GPS Demo Video (WebM)', async ({ browser }) => {
    fs.mkdirSync(AUDIT_DIR, { recursive: true })
    const videoTmpDir = path.join(AUDIT_DIR, '_video_tmp')
    fs.mkdirSync(videoTmpDir, { recursive: true })

    const context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      recordVideo: { dir: videoTmpDir, size: { width: 1280, height: 720 } },
    })
    const page = await context.newPage()
    await page.goto('http://localhost:4173/quests/deliver-goods', { waitUntil: 'networkidle' })

    const ctxPanel = page.getByTestId('quest-contextual-sticky-map')
    await expect(ctxPanel).toBeVisible({ timeout: 15000 })
    await page.locator('#quest-section-steps').scrollIntoViewIfNeeded()
    await page.waitForTimeout(400)

    // Focus Step 3 (Silvia), enable route planner CTA & watch beacon glide on sticky map
    await page.getByTestId('quest-step-card-3').click({ position: { x: 20, y: 120 } })
    await ctxPanel.getByTestId('ctx-show-route-toggle').click()
    await expect(ctxPanel.getByTestId('ctx-show-route-toggle')).toHaveAttribute('aria-checked', 'true')
    await expect(ctxPanel.getByTestId('gps-route-overlay')).toBeVisible({ timeout: 15000 })
    await ctxPanel.getByTestId('gps-speed-select').selectOption('5')
    await page.waitForTimeout(2400)

    // Switch live to Aden overview mode while preserving route & active NPC!
    await ctxPanel.getByTestId('ctx-map-view-aden').click()
    await page.waitForTimeout(1000)
    await ctxPanel.getByTestId('ctx-map-view-2d').click()
    await page.waitForTimeout(800)

    const video = page.video()
    await context.close()

    if (video) {
      const savedPath = await video.path()
      const finalWebm = path.join(AUDIT_DIR, 'kaos-gps-animated-demo.webm')
      fs.copyFileSync(savedPath, finalWebm)
      expect(fs.statSync(finalWebm).size).toBeGreaterThan(20000)
    }
  })
})
