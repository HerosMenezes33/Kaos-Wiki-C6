import fs from 'node:fs'
import path from 'node:path'
import { chromium } from '@playwright/test'

const BASE_PUBLIC = 'http://127.0.0.1:4173'
const BASE_ADMIN = 'http://127.0.0.1:4174'
const OUT_DIR = path.resolve('D:\\Projetos\\KAOS-Atlas\\test-results\\full-audit-evidence')
fs.mkdirSync(OUT_DIR, { recursive: true })

async function main() {
  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } })
  const page = await context.newPage()
  const consoleErrors = []
  const pageErrors = []
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()) })
  page.on('pageerror', (e) => pageErrors.push(String(e)))

  // 1. Encyclopedia Weapons (Dark) — Recipe % PNGs exclusively in Recipes & Obtenção + Shot Icons
  await page.goto(`${BASE_PUBLIC}/encyclopedia`, { waitUntil: 'networkidle' })
  await page.waitForSelector('.kaos-enc-table tbody tr')
  await page.screenshot({ path: path.join(OUT_DIR, '01-encyclopedia-weapons-dark-1920.png') })

  // 2. Encyclopedia Armors (Sealed priority + Unseal AA)
  await page.locator('.kaos-enc-sel-btn', { hasText: /Armaduras/i }).first().click()
  await page.waitForTimeout(400)
  await page.screenshot({ path: path.join(OUT_DIR, '02-encyclopedia-armors-sealed-1920.png') })

  // 3. Armor Sets (/sets) — Bonuses below pieces + embedded Recipe % PNGs
  await page.goto(`${BASE_PUBLIC}/sets`, { waitUntil: 'networkidle' })
  await page.waitForSelector('.kaos-setcard')
  await page.locator('.kaos-setcard').first().scrollIntoViewIfNeeded()
  await page.screenshot({ path: path.join(OUT_DIR, '03-armor-sets-bonuses-below-1920.png') })

  // 4. Mechanics Article (PT-BR 0 Cyrillic + Contextual Icons)
  await page.goto(`${BASE_PUBLIC}/mechanics/accuracy-evasion-lineage-2`, { waitUntil: 'networkidle' })
  await page.waitForSelector('.kaos-ed-main')
  await page.screenshot({ path: path.join(OUT_DIR, '04-mechanics-pt-clean-1920.png') })

  // 5. Mechanics Article switched to EN-US
  await page.locator('.kaos-flag-switcher button').nth(0).click()
  await page.waitForTimeout(400)
  await page.screenshot({ path: path.join(OUT_DIR, '05-mechanics-en-1920.png') })

  // 6. Mechanics Article switched to RU-RU
  await page.locator('.kaos-flag-switcher button').nth(2).click()
  await page.waitForTimeout(450)
  await page.screenshot({ path: path.join(OUT_DIR, '06-mechanics-ru-1920.png') })

  // Restore PT-BR
  await page.locator('.kaos-flag-switcher button').nth(1).click()
  await page.waitForTimeout(250)

  // 7. Auth Modal (Discord player + Google authorized leader — Dark + Light)
  await page.goto(`${BASE_PUBLIC}/profile`, { waitUntil: 'networkidle' })
  await page.locator('button.detail-action').first().click()
  await page.waitForSelector('[data-standard="KAOS-Authentication-Standard"]')
  await page.screenshot({ path: path.join(OUT_DIR, '07-auth-modal-dark-1920.png') })

  // Switch theme to Light and capture Auth Modal + Encyclopedia Light
  await page.locator('.kaos-auth-close').click()
  await page.locator('.kaos-theme-toggle').click()
  await page.waitForTimeout(250)
  await page.locator('button.detail-action').first().click()
  await page.waitForSelector('[data-standard="KAOS-Authentication-Standard"]')
  await page.screenshot({ path: path.join(OUT_DIR, '08-auth-modal-light-1920.png') })
  await page.locator('.kaos-auth-close').click()

  // Restore Dark theme (click twice: light -> auto -> dark)
  await page.locator('.kaos-theme-toggle').click()
  await page.locator('.kaos-theme-toggle').click()
  await page.waitForTimeout(200)

  // 8. Tablet (768x1024) & Mobile (390x844)
  await page.setViewportSize({ width: 768, height: 1024 })
  await page.goto(`${BASE_PUBLIC}/encyclopedia`, { waitUntil: 'networkidle' })
  await page.waitForSelector('.kaos-enc-table tbody tr')
  await page.screenshot({ path: path.join(OUT_DIR, '09-encyclopedia-tablet-768.png') })

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${BASE_PUBLIC}/portal`, { waitUntil: 'networkidle' })
  await page.screenshot({ path: path.join(OUT_DIR, '10-portal-mobile-390.png') })

  // 9. Isolated Admin Console (:4174) with 4-language switcher
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(`${BASE_ADMIN}/`, { waitUntil: 'networkidle' })
  await page.screenshot({ path: path.join(OUT_DIR, '11-admin-console-4langs.png') })

  await browser.close()
  console.log('CAPTURED 11 VISUAL EVIDENCE SCREENSHOTS IN:', OUT_DIR)
  console.log('CONSOLE_ERRORS:', consoleErrors.length, 'PAGE_ERRORS:', pageErrors.length)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
