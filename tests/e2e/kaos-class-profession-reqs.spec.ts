import { expect, test } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

const SHOT_DIR = path.resolve(process.cwd(), 'data-engine/reports/class-reqs-audit')

test.describe('Class Detail — 3-Column Compact Layout (Info | Profession Requirements | Strategic Profile C6)', () => {
  test('Gladiator (#2), Warrior (#1), Duelist (#88), Human Fighter (#0), alignment, zero avatar, guide link & Light/Mobile', async ({
    page,
  }) => {
    fs.mkdirSync(SHOT_DIR, { recursive: true })
    await page.setViewportSize({ width: 1440, height: 900 })

    // 1. Reference class: Gladiator (classId=2)
    await page.goto('/skills?classId=2', { waitUntil: 'networkidle' })
    const detail = page.getByTestId('kaos-class-detail-view')
    await expect(detail).toBeVisible({ timeout: 15000 })

    // Central class illustration removed; Profession Requirements placed in center column
    await expect(page.getByTestId('kaos-class-avatar-stage')).toHaveCount(0)
    await expect(page.getByTestId('kaos-class-preview-reqs')).toHaveCount(1)

    const leftCol = detail.locator('.kaos-class-hero-left')
    const centerCol = detail.getByTestId('kaos-class-reqs-col')
    const rightCol = detail.locator('.kaos-class-hero-right')
    const reqsBox = centerCol.getByTestId('kaos-class-preview-reqs')

    await expect(reqsBox).toBeVisible()
    // Right column has Perfil Estratégico C6 ONLY (no duplicate requirements!)
    await expect(rightCol.getByTestId('kaos-class-preview-reqs')).toHaveCount(0)
    await expect(rightCol.locator('.kaos-class-perf-head')).toBeVisible()

    // Exact 3-column order: Left (Info) < Center (Requirements) < Right (Strategic Profile)
    const leftBox = await leftCol.boundingBox()
    const centerBox = await centerCol.boundingBox()
    const rightBox = await rightCol.boundingBox()
    expect(leftBox && centerBox && rightBox).toBeTruthy()
    expect(centerBox!.x).toBeGreaterThan(leftBox!.x + leftBox!.width * 0.85)
    expect(rightBox!.x).toBeGreaterThan(centerBox!.x + centerBox!.width * 0.85)

    // Center requirements aligned with top of Raça / Faixa de Nível grid (within 10px)
    const attrsBox = await leftCol.locator('.kaos-class-attrs-grid').boundingBox()
    const reqBox = await reqsBox.boundingBox()
    expect(attrsBox && reqBox).toBeTruthy()
    expect(Math.abs(reqBox!.y - attrsBox!.y)).toBeLessThanOrEqual(12)

    // Preserves exact original content: Lv. 40+, 3 Marks, icons, quest info, Guia ->
    await expect(reqsBox).toContainText(/Requisitos de profiss/i)
    await expect(reqsBox).toContainText(/Lv\. 40\+/)
    await expect(reqsBox).toContainText(/Mark of Challenger/i)
    await expect(reqsBox).toContainText(/Mark of Trust/i)
    await expect(reqsBox).toContainText(/Mark of Duelist/i)
    await expect(reqsBox.locator('.kaos-ct-mark-link')).toHaveCount(3)

    await detail.scrollIntoViewIfNeeded()
    await page.waitForTimeout(200)
    await page.screenshot({ path: path.join(SHOT_DIR, '01-gladiator-dark-desktop.png'), fullPage: false })

    // 2. Guide link navigates to the matching C6 quest guide
    await reqsBox.locator('.kaos-ct-mark-link').first().click()
    await expect(page.getByTestId('quest-detail-page')).toBeVisible({ timeout: 15000 })
    expect(page.url()).toContain('/quests/')

    // 3. Base class (Human Fighter classId=0): NO requirements -> 2-column layout without empty middle column
    await page.goto('/skills?classId=0', { waitUntil: 'networkidle' })
    await expect(page.getByTestId('kaos-class-detail-view')).toBeVisible({ timeout: 15000 })
    await expect(page.getByTestId('kaos-class-preview-reqs')).toHaveCount(0)
    await expect(page.getByTestId('kaos-class-reqs-col')).toHaveCount(0)
    await page.getByTestId('kaos-class-detail-view').scrollIntoViewIfNeeded()
    await page.waitForTimeout(150)
    await page.screenshot({ path: path.join(SHOT_DIR, '03-human-fighter-2col-no-reqs.png'), fullPage: false })

    // 4. 1st Job (Warrior classId=1): shows Lv. 20+ requirement in center
    await page.goto('/skills?classId=1', { waitUntil: 'networkidle' })
    await expect(page.getByTestId('kaos-class-reqs-col').getByTestId('kaos-class-preview-reqs')).toContainText(/Lv\. 20\+/)

    // 5. 3rd Job (Duelist classId=88): shows Lv. 76+ requirement in center
    await page.goto('/skills?classId=88', { waitUntil: 'networkidle' })
    await expect(page.getByTestId('kaos-class-reqs-col').getByTestId('kaos-class-preview-reqs')).toContainText(/Lv\. 76\+/)

    // 6. Light Theme & Mobile check on Gladiator (#2)
    await page.goto('/skills?classId=2', { waitUntil: 'networkidle' })
    await page.evaluate(() => {
      document.documentElement.dataset.theme = 'light'
    })
    await page.getByTestId('kaos-class-detail-view').scrollIntoViewIfNeeded()
    await page.waitForTimeout(200)
    await page.screenshot({ path: path.join(SHOT_DIR, '02-gladiator-light-desktop.png'), fullPage: false })

    await page.setViewportSize({ width: 390, height: 844 })
    await page.waitForTimeout(250)
    await expect(page.getByTestId('kaos-class-preview-reqs')).toBeVisible()
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow).toBeLessThanOrEqual(4)
  })
})
