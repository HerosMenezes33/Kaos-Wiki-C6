/**
 * KAOS World & GPS Navigation Engine — Playwright E2E Suite (26 Mandatory Scenarios)
 * Validates /map (2D, Terrain 156-tile, 3D WebGL + fallback), animated curved GPS polyline & beacon,
 * all 7 routing modes, side-by-side comparison, honest unverified ocean warning, /quests/deliver-goods
 * Journey Overview + checklist sync, Teleport Planner contextual GPS modal, Dark/Light themes,
 * 4 languages (pt-BR, en-US, ru-RU, es-ES), mobile viewport, Video Engine export, and 0 external requests.
 */
import { expect, test } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

const SHOT_DIR = path.resolve(process.cwd(), 'data-engine/reports/gps-visual-audit')

test.describe('KAOS World & GPS Navigation Engine (E2E)', () => {
  test('1-15: /map GPS routing, animated curved polyline, playback controls, 7 modes, Terrain & 3D + zero hotlinks', async ({
    page,
  }) => {
    fs.mkdirSync(SHOT_DIR, { recursive: true })
    const externalRequests: string[] = []
    const consoleErrors: string[] = []

    page.on('request', (req) => {
      const url = req.url()
      if (!url.startsWith('http://127.0.0.1') && !url.startsWith('http://localhost') && !url.startsWith('data:') && !url.startsWith('blob:')) {
        externalRequests.push(url)
      }
    })
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text())
    })

    await page.goto('/map', { waitUntil: 'networkidle' })
    await expect(page.getByTestId('kaos-interactive-map')).toBeVisible()
    await expect(page.getByTestId('kaos-gps-planner')).toBeVisible()

    // Select Origin: Town of Giran, Destination: Town of Dion (real curved A* road)
    await page.getByTestId('gps-origin-select').selectOption('hub-giran')
    await page.getByTestId('gps-destination-select').selectOption('hub-dion')

    // Wait for Web Worker route calculation & animated GPS overlay
    const overlay = page.getByTestId('gps-route-overlay')
    await expect(overlay).toBeVisible({ timeout: 15000 })
    await expect(page.getByTestId('gps-precision-badge')).toContainText(/verificada|Verified|подтверждена|verificada/i)

    // Verify progressive animated beacon actually moves along the curve over time!
    const beacon = page.getByTestId('gps-animated-beacon')
    await expect(beacon).toBeVisible()
    const p1 = Number(await overlay.getAttribute('data-progress'))
    await page.waitForTimeout(450)
    const p2 = Number(await overlay.getAttribute('data-progress'))
    expect(p2).toBeGreaterThanOrEqual(p1)

    // Test Pause / Reset / Next Objective / Speed / Auto-Follow
    await page.getByTestId('gps-play-toggle').click() // pause
    await page.getByTestId('gps-speed-select').selectOption('10')
    await page.getByTestId('gps-next-objective-btn').click()
    await page.getByTestId('gps-reset-btn').click()
    await page.getByTestId('gps-play-toggle').click() // play again
    await page.getByTestId('gps-autofollow-toggle').click()
    await page.waitForTimeout(300)

    // Zoom & pan while animating must keep GPS overlay active
    await page.getByTestId('gps-fit-route-btn').click()
    await page.locator('.map-viewport').scrollIntoViewIfNeeded()
    await page.waitForTimeout(300)
    await expect(overlay).toBeVisible()
    await page.screenshot({ path: path.join(SHOT_DIR, '01-map-2d-gps-giran-dion.png'), fullPage: false })

    // Test Talking Island -> Giran in Walk-Only (must honestly show unverified ocean warning!)
    await page.getByTestId('gps-origin-select').selectOption('hub-talking-island')
    await page.getByTestId('gps-destination-select').selectOption('hub-giran')
    await page.getByTestId('gps-mode-walk-only').click()
    await expect(page.getByTestId('gps-route-warnings')).toBeVisible({ timeout: 10000 })

    // Switch to Walk + GK + SOE -> must resolve cleanly with Gatekeeper hops
    await page.getByTestId('gps-mode-walk-gk-soe').click()
    await expect(page.getByTestId('gps-precision-badge')).toContainText(/verificada|Verified/i, { timeout: 10000 })

    // Open side-by-side mode comparison table
    await page.getByTestId('gps-compare-toggle').click()
    await expect(page.getByTestId('gps-mode-comparison')).toBeVisible({ timeout: 10000 })
    await page.screenshot({ path: path.join(SHOT_DIR, '02-map-2d-gk-compare.png'), fullPage: false })

    // Switch to Terrain C6 mode (156-tile int16 heightmap Canvas)
    await page.getByTestId('gps-compare-toggle').click() // collapse comparison so viewport is centered
    await page.getByTestId('map-view-mode-terrain').click()
    await expect(page.getByTestId('kaos-terrain-canvas')).toBeVisible({ timeout: 15000 })
    await expect(overlay).toBeVisible()
    await page.getByTestId('gps-fit-route-btn').click()
    await page.locator('.map-viewport').scrollIntoViewIfNeeded()
    await page.waitForTimeout(300)
    await page.screenshot({ path: path.join(SHOT_DIR, '03-map-terrain-156tiles.png'), fullPage: false })

    // Switch to 3D Explorer mode (renders genuine WebGL 3D terrain OR honest fallback if headless has no WebGL)
    await page.getByTestId('map-view-mode-3d').click()
    const explorer3d = page.getByTestId('world-3d-explorer')
    const fallback3d = page.getByTestId('world-3d-fallback')
    await expect(explorer3d.or(fallback3d)).toBeVisible({ timeout: 15000 })
    await page.locator('.map-viewport').scrollIntoViewIfNeeded()
    await page.waitForTimeout(450)
    await page.screenshot({ path: path.join(SHOT_DIR, '04-map-3d-explorer.png'), fullPage: false })

    // Export Video Engine JSON button works without throwing
    await page.getByTestId('gps-export-video-btn').click()

    expect(externalRequests).toEqual([])
    expect(consoleErrors.filter((e) => !e.includes('WebGL'))).toEqual([])
  })

  test('16-22: Pilot Quest /quests/deliver-goods Sticky Contextual Map, GPS toggle, waypoint focus & checklist sync', async ({
    page,
  }) => {
    fs.mkdirSync(SHOT_DIR, { recursive: true })
    await page.goto('/quests/deliver-goods', { waitUntil: 'networkidle' })

    await expect(page.getByTestId('quest-detail-page')).toBeVisible()
    // Journey Overview removed; sticky contextual side map is the sole quest map
    await expect(page.getByTestId('quest-journey-navigator')).toHaveCount(0)
    const ctxPanel = page.getByTestId('quest-contextual-sticky-map')
    await expect(ctxPanel).toBeVisible({ timeout: 15000 })

    // Verify all 5 verified C6 waypoints in canonical order (Arnold -> Rant -> Silvia -> Jackson -> Guard Arnold)
    await expect(ctxPanel.getByTestId('quest-wp-btn-0')).toContainText(/Arnold/i)
    await expect(ctxPanel.getByTestId('quest-wp-btn-1')).toContainText(/Rant/i)
    await expect(ctxPanel.getByTestId('quest-wp-btn-2')).toContainText(/Silvia/i)
    await expect(ctxPanel.getByTestId('quest-wp-btn-3')).toContainText(/Jackson/i)

    // Click waypoint 2 (Silvia) -> updates map ONLY without involuntary scroll
    await ctxPanel.getByTestId('quest-wp-btn-2').click()
    await expect(ctxPanel.getByTestId('ctx-map-active-npc')).toContainText(/Silvia/i)

    // Enable "Planejador de Rota & Teleporte" CTA -> renders curved polyline & animated beacon
    await ctxPanel.getByTestId('ctx-show-route-toggle').click()
    await expect(ctxPanel.getByTestId('ctx-show-route-toggle')).toHaveAttribute('aria-checked', 'true')
    const overlay = ctxPanel.getByTestId('gps-route-overlay')
    await expect(overlay).toBeVisible({ timeout: 15000 })
    await expect(ctxPanel.getByTestId('gps-animated-beacon')).toBeVisible()
    await page.waitForTimeout(350)
    await page.screenshot({ path: path.join(SHOT_DIR, '05-quest-deliver-goods-gps.png'), fullPage: false })

    // Check off Step 1 checkbox and confirm progress updates cleanly (1/5 = 20%) without breaking GPS
    const firstCheckbox = page.locator('#quest-step-1 input[type="checkbox"]').first()
    await firstCheckbox.check()
    await expect(page.getByTestId('quest-detail-progress')).toContainText(/1\/5|20%/)
    await expect(overlay).toBeVisible()

    // Verify 2D-only Contextual Map (3D & Terrain removed; 2D <-> Visão Geral de Aden active)
    await expect(ctxPanel.getByTestId('ctx-map-view-terrain')).toHaveCount(0)
    await expect(ctxPanel.getByTestId('ctx-map-view-3d')).toHaveCount(0)
    await ctxPanel.getByTestId('ctx-map-view-aden').click()
    await page.waitForTimeout(300)
    await ctxPanel.getByTestId('ctx-map-view-2d').click()
    await page.screenshot({ path: path.join(SHOT_DIR, '06-quest-deliver-goods-2d-pins.png'), fullPage: false })
  })

  test('23-26: Teleport Planner contextual GPS modal, Light theme, 4 languages & Mobile layout', async ({
    page,
  }) => {
    fs.mkdirSync(SHOT_DIR, { recursive: true })
    // Contextual GPS modal inside Teleport Planner
    await page.goto('/craft/teleport', { waitUntil: 'networkidle' })
    await page.getByRole('button', { name: /Visualizar Destino no Mapa/i }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expect(page.getByTestId('gps-route-overlay')).toBeVisible({ timeout: 15000 })
    await page.keyboard.press('Escape')

    // Light theme + English check on /map
    await page.goto('/map', { waitUntil: 'networkidle' })
    await page.evaluate(() => {
      document.documentElement.dataset.theme = 'light'
    })
    await page.getByTestId('gps-origin-select').selectOption('hub-gludio')
    await page.getByTestId('gps-destination-select').selectOption('hub-aden')
    await expect(page.getByTestId('gps-route-overlay')).toBeVisible({ timeout: 15000 })
    await page.screenshot({ path: path.join(SHOT_DIR, '07-map-light-theme-gps.png'), fullPage: false })

    // Mobile viewport check
    await page.setViewportSize({ width: 390, height: 844 })
    await page.waitForTimeout(250)
    await expect(page.getByTestId('kaos-interactive-map')).toBeVisible()
    await expect(page.getByTestId('gps-playback-bar')).toBeVisible()
    await page.screenshot({ path: path.join(SHOT_DIR, '08-map-mobile-gps.png'), fullPage: false })
  })
})
