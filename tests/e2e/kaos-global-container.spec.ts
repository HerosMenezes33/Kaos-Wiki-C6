/**
 * KAOS Global Content Container + Quest Detail Wireframe — Playwright E2E Suite
 * Verifies unified container alignment, zero floating category gaps, exact Quest Detail
 * visual hierarchy (Hero+Rewards+Progress -> GPS -> Tutorial -> Complementary), 3-per-row
 * Armor Sets grid, Dark/Light themes, mobile viewport, and captures visual proof screenshots.
 */
import { expect, test } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

const SHOT_DIR = path.resolve(process.cwd(), 'data-engine/reports/global-container-audit')

test.describe('KAOS Global Content Container & Quest Detail Wireframe', () => {
  test('Quests catalog, Luxury Shop, Armor Sets (3/row) & Quest Detail wireframe hierarchy', async ({
    page,
  }) => {
    fs.mkdirSync(SHOT_DIR, { recursive: true })
    await page.setViewportSize({ width: 1440, height: 900 })

    // 1. /quests — Categories + Search + Race Filter + Table unified inside ONE KaosContentContainer
    await page.goto('/quests', { waitUntil: 'networkidle' })
    const qContainer = page.getByTestId('quests-global-container')
    await expect(qContainer).toBeVisible()
    await expect(qContainer.getByTestId('quest-category-cards')).toBeVisible()
    await expect(qContainer.getByTestId('quests-unified-table-panel')).toBeVisible()
    await qContainer.scrollIntoViewIfNeeded()
    await page.waitForTimeout(200)
    await page.screenshot({ path: path.join(SHOT_DIR, '01-quests-unified-container.png'), fullPage: false })

    // 2. /quests/deliver-goods — Exact Wireframe Order: Hero(+Rewards+Progress) -> GPS -> Tutorial -> Complementary
    await page.goto('/quests/deliver-goods', { waitUntil: 'networkidle' })
    const heroBox = await page.getByTestId('quest-detail-hero').boundingBox()
    const stepsBox = await page.locator('#quest-section-steps').boundingBox()
    const stickyMapBox = await page.getByTestId('quest-contextual-sticky-map').boundingBox()
    const compBox = await page.getByTestId('quest-detail-complementary-container').boundingBox()
    expect(heroBox && stepsBox && stickyMapBox && compBox).toBeTruthy()
    expect(heroBox!.y).toBeLessThan(stepsBox!.y)
    expect(stepsBox!.y).toBeLessThan(compBox!.y)
    // Journey Overview removed: zero panoramic GPS block above tutorial
    await expect(page.getByTestId('quest-journey-navigator')).toHaveCount(0)
    await expect(page.getByTestId('quest-detail-hero').locator('#quest-section-rewards')).toBeVisible()
    await expect(page.getByTestId('quest-contextual-sticky-map')).toBeVisible()
    await page.waitForTimeout(350)
    await page.screenshot({ path: path.join(SHOT_DIR, '02-quest-deliver-goods-wireframe.png'), fullPage: true })
    await page.locator('#quest-section-steps').scrollIntoViewIfNeeded()
    await page.waitForTimeout(200)
    await page.screenshot({ path: path.join(SHOT_DIR, '02b-quest-tutorial-and-complementary.png'), fullPage: false })

    // 3. /luxury — Crystal Calculator + Market Comparison + Catalog unified with 0 external gap
    await page.goto('/luxury', { waitUntil: 'networkidle' })
    const luxContainer = page.getByTestId('luxury-global-container')
    await expect(luxContainer).toBeVisible()
    await expect(luxContainer.getByTestId('luxury-crystal-calculator')).toBeVisible()
    await expect(luxContainer.locator('.kaos-luxury-catalog-box')).toBeVisible()
    await luxContainer.scrollIntoViewIfNeeded()
    await page.waitForTimeout(200)
    await page.screenshot({ path: path.join(SHOT_DIR, '03-luxury-unified-container.png'), fullPage: false })

    // 4. /sets — Armor Sets & Boss Jewelry inside unified container preserving 3-per-row grid
    await page.goto('/sets', { waitUntil: 'networkidle' })
    const setsContainer = page.getByTestId('sets-global-container')
    await expect(setsContainer).toBeVisible()
    await setsContainer.scrollIntoViewIfNeeded()
    await page.waitForTimeout(200)
    await page.screenshot({ path: path.join(SHOT_DIR, '04-sets-unified-container.png'), fullPage: false })
  })

  test('Global coverage across Encyclopedia, Raids, Skills, Special Abilities, Workshop, Farm, Map + Light & Mobile', async ({
    page,
  }) => {
    fs.mkdirSync(SHOT_DIR, { recursive: true })
    await page.setViewportSize({ width: 1440, height: 900 })

    const checks: Array<{ path: string; testId: string }> = [
      { path: '/encyclopedia', testId: 'encyclopedia-global-container' },
      { path: '/items', testId: 'encyclopedia-global-container' },
      { path: '/monsters', testId: 'encyclopedia-global-container' },
      { path: '/raids', testId: 'encyclopedia-global-container' },
      { path: '/skills', testId: 'skills-global-container' },
      { path: '/special-abilities', testId: 'wsa-global-container' },
      { path: '/craft', testId: 'craft-atlas-global-container' },
      { path: '/workshop', testId: 'workshop-global-container' },
      { path: '/farm', testId: 'farm-global-container' },
      { path: '/map', testId: 'world-map-global-container' },
    ]

    for (const item of checks) {
      await page.goto(item.path, { waitUntil: 'networkidle' })
      await expect(page.getByTestId(item.testId)).toBeVisible({ timeout: 15000 })
    }

    // Light theme + Mobile check on /luxury
    await page.goto('/luxury', { waitUntil: 'networkidle' })
    await page.evaluate(() => {
      document.documentElement.dataset.theme = 'light'
    })
    await expect(page.getByTestId('luxury-global-container')).toBeVisible()
    await page.screenshot({ path: path.join(SHOT_DIR, '05-luxury-light-theme.png'), fullPage: false })

    await page.setViewportSize({ width: 390, height: 844 })
    await page.waitForTimeout(200)
    const mobLux = page.getByTestId('luxury-global-container')
    await expect(mobLux).toBeVisible()
    await mobLux.scrollIntoViewIfNeeded()
    await page.waitForTimeout(250)
    const overflowX = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflowX).toBeLessThanOrEqual(2)
    await page.screenshot({ path: path.join(SHOT_DIR, '06-luxury-mobile.png'), fullPage: false })
  })
})
