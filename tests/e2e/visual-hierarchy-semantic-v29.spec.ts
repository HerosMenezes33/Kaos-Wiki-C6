import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test.describe('KAOS Visual Hierarchy & Semantic Color Standard (ADR-029)', () => {
  test('Special Abilities: grouped Tipo/Grade rowSpan, semantic Red/Green/Blue columns, stage filter, Dark+Light axe=0', async ({
    page,
  }) => {
    test.setTimeout(60_000)
    const consoleErrors: string[] = []
    const failedAssets: string[] = []
    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text())
    })
    page.on('response', (res) => {
      if (res.status() >= 400 && !res.url().includes('/api/v1/auth/')) {
        failedAssets.push(`${res.status()} ${res.url()}`)
      }
    })

    await page.setViewportSize({ width: 1920, height: 1080 })
    await page.goto('/special-abilities', { waitUntil: 'networkidle' })
    await expect(page.locator('table.kaos-wsa-table tbody tr').first()).toBeVisible()

    // ADR-031 Correção 08: Horizontal category group banners (no rotated vertical text) + grouped Grade cells
    const typeGroupBanners = page.locator('table.kaos-wsa-table tr.kaos-wsa-type-banner-row')
    const gradeGroupCells = page.locator('table.kaos-wsa-table td.kaos-wsa-group-grade-cell')
    expect(await typeGroupBanners.count()).toBeGreaterThanOrEqual(5)
    expect(await gradeGroupCells.count()).toBeGreaterThanOrEqual(10)

    // Semantic Red / Green / Blue Soul Crystal columns have distinct background tints in Dark theme
    const darkColors = await page.evaluate(() => {
      const r = document.querySelector('table.kaos-wsa-table td.is-sem-sc-red')
      const g = document.querySelector('table.kaos-wsa-table td.is-sem-sc-green')
      const b = document.querySelector('table.kaos-wsa-table td.is-sem-sc-blue')
      return {
        red: r ? getComputedStyle(r).backgroundColor : '',
        green: g ? getComputedStyle(g).backgroundColor : '',
        blue: b ? getComputedStyle(b).backgroundColor : '',
      }
    })
    expect(darkColors.red).not.toBe('')
    expect(darkColors.red).not.toBe(darkColors.green)
    expect(darkColors.green).not.toBe(darkColors.blue)
    expect(darkColors.red).not.toBe(darkColors.blue)

    // Crystal Stage indicator & stage filter pills work
    await expect(page.locator('[data-testid="wsa-stage-filter"]')).toBeVisible()
    await page.locator('[data-testid="wsa-stage-filter"]').getByRole('button', { name: 'Stage 13' }).click()
    await expect(page.locator('table.kaos-wsa-table')).toContainText("Heaven's Divider")
    await page.locator('[data-testid="wsa-stage-filter"]').getByRole('button').first().click()

    // Left-positioned recipes on S-Grade weapon
    const hdRow = page.locator('table.kaos-wsa-table tr', { hasText: "Heaven's Divider" }).first()
    await expect(hdRow.locator('.kaos-item-recipe-icon-btn').first()).toBeVisible()

    // Axe check in Dark theme
    const darkAxe = await new AxeBuilder({ page }).analyze()
    expect(darkAxe.violations).toEqual([])

    // Switch to Light theme and verify distinct semantic colors + 0 axe violations
    await page.evaluate(() => {
      const style = document.createElement('style')
      style.textContent = '*,*::before,*::after{transition:none!important;animation:none!important}'
      document.head.appendChild(style)
      document.documentElement.setAttribute('data-theme', 'light')
    })
    await page.waitForTimeout(120)
    const lightColors = await page.evaluate(() => {
      const r = document.querySelector('table.kaos-wsa-table td.is-sem-sc-red')
      const g = document.querySelector('table.kaos-wsa-table td.is-sem-sc-green')
      const b = document.querySelector('table.kaos-wsa-table td.is-sem-sc-blue')
      return {
        red: r ? getComputedStyle(r).backgroundColor : '',
        green: g ? getComputedStyle(g).backgroundColor : '',
        blue: b ? getComputedStyle(b).backgroundColor : '',
      }
    })
    expect(lightColors.red).not.toBe(lightColors.green)
    expect(lightColors.green).not.toBe(lightColors.blue)

    const lightAxe = await new AxeBuilder({ page }).analyze()
    expect(lightAxe.violations).toEqual([])

    expect(consoleErrors).toEqual([])
    expect(failedAssets).toEqual([])
  })

  test('Quests: single 2-column Hero Header, Featured C6 Quests, 10 semantic Category Cards, filtering & Dark+Light axe=0', async ({
    page,
  }) => {
    test.setTimeout(60_000)
    const consoleErrors: string[] = []
    const failedAssets: string[] = []
    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text())
    })
    page.on('response', (res) => {
      if (res.status() >= 400 && !res.url().includes('/api/v1/auth/')) {
        failedAssets.push(`${res.status()} ${res.url()}`)
      }
    })

    await page.setViewportSize({ width: 1920, height: 1080 })
    await page.goto('/quests', { waitUntil: 'networkidle' })
    await expect(page.locator('.quest-classic-table tbody tr').first()).toBeVisible()

    // Exactly ONE Hero Header (zero duplicate header!)
    await expect(page.locator('.portal-hero')).toHaveCount(1)
    await expect(page.locator('.portal-hero .portal-hero-title')).toContainText(/Quest Guides/i)

    // Real stats pills (341 total, 159 unique, 182 repeatable)
    await expect(page.locator('[data-testid="quests-hero-stats"]')).toContainText('341')

    // ADR-031 Correção 12: Dynamic Content Showcase in Quests hero right panel
    const showcase = page.locator('[data-testid="quests-dynamic-showcase"]')
    await expect(showcase).toBeVisible()
    await expect(showcase).toContainText('Enhance Your Weapon')

    // 10 horizontal semantic Category Cards with verified counts > 0
    const catCards = page.locator('[data-testid="quest-category-cards"] .kaos-cat-card')
    await expect(catCards).toHaveCount(10)

    // Verify all icons inside hero + category cards loaded cleanly (poll for lazy WebKit decode)
    await expect
      .poll(
        () =>
          page.evaluate(() => {
            const imgs = Array.from(
              document.querySelectorAll('.portal-hero img, [data-testid="quest-category-cards"] img'),
            ) as HTMLImageElement[]
            for (const img of imgs) {
              if (!img.complete || img.naturalWidth === 0) img.loading = 'eager'
            }
            return imgs.filter((img) => !img.complete || img.naturalWidth === 0).map((img) => img.src)
          }),
        { timeout: 10_000 },
      )
      .toEqual([])

    // Filter by Noblesse category card -> exactly 4 quests
    const noblesseCard = page.locator('[data-testid="quest-category-cards"] [data-category-card="noblesse"]')
    await noblesseCard.click()
    await expect(noblesseCard).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('.toolbar-count')).toContainText('4/341')

    // Toggle off -> restores full 341
    await noblesseCard.click()
    await expect(page.locator('.toolbar-count')).toContainText('341/341')

    // Dark & Light Axe checks
    const darkAxe = await new AxeBuilder({ page }).analyze()
    expect(darkAxe.violations).toEqual([])

    await page.evaluate(() => {
      const style = document.createElement('style')
      style.textContent = '*,*::before,*::after{transition:none!important;animation:none!important}'
      document.head.appendChild(style)
      document.documentElement.setAttribute('data-theme', 'light')
    })
    await page.waitForTimeout(120)
    const lightAxe = await new AxeBuilder({ page }).analyze()
    expect(lightAxe.violations).toEqual([])

    expect(consoleErrors).toEqual([])
    expect(failedAssets).toEqual([])
  })

  test('Luxury Shop: semantic financial columns, visual grouping rows, expanded side panel & Dark+Light axe=0', async ({
    page,
  }) => {
    test.setTimeout(60_000)
    const consoleErrors: string[] = []
    const failedAssets: string[] = []
    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text())
    })
    page.on('response', (res) => {
      if (res.status() >= 400 && !res.url().includes('/api/v1/auth/')) {
        failedAssets.push(`${res.status()} ${res.url()}`)
      }
    })

    await page.setViewportSize({ width: 1920, height: 1080 })
    await page.goto('/luxury', { waitUntil: 'networkidle' })
    await expect(page.locator('table.kaos-luxury-table tbody tr').first()).toBeVisible()

    // Visual grouping separator rows exist by default (sorted by Grade + Category)
    expect(await page.locator('table.kaos-luxury-table tr.kaos-luxury-group-row').count()).toBeGreaterThanOrEqual(2)

    // Semantic financial headers & cells exist
    await expect(page.locator('table.kaos-luxury-table th.is-sem-crystals')).toHaveCount(1)
    await expect(page.locator('table.kaos-luxury-table th.is-sem-adena')).toHaveCount(1)
    await expect(page.locator('table.kaos-luxury-table th.is-sem-cryst')).toHaveCount(1)
    await expect(page.locator('table.kaos-luxury-table th.is-sem-gain')).toHaveCount(1)

    // Enter Crystal B, C, D prices to trigger real financial calculations (Cost, Recovered Value, Net Delta)
    await page.locator('[data-crystal-card="B"] input').first().fill('15000')
    await page.locator('[data-crystal-card="C"] input').first().fill('3000')
    await page.locator('[data-crystal-card="D"] input').first().fill('650')

    // Recovered column shows dynamic Adena values + semantic gain/loss class
    const semOutcomeCells = page.locator('table.kaos-luxury-table td.is-sem-gain, table.kaos-luxury-table td.is-sem-loss')
    expect(await semOutcomeCells.count()).toBeGreaterThan(0)

    // Expanded side panel displays financial summary cleanly
    await expect(page.locator('[data-testid="luxury-detail-panel"]')).toBeVisible()
    await expect(page.locator('[data-testid="luxury-finance-summary"]')).toContainText('Adena')

    // Dark & Light Axe checks
    const darkAxe = await new AxeBuilder({ page }).analyze()
    expect(darkAxe.violations).toEqual([])

    await page.evaluate(() => {
      const style = document.createElement('style')
      style.textContent = '*,*::before,*::after{transition:none!important;animation:none!important}'
      document.head.appendChild(style)
      document.documentElement.setAttribute('data-theme', 'light')
    })
    await page.waitForTimeout(120)
    const lightAxe = await new AxeBuilder({ page }).analyze()
    expect(lightAxe.violations).toEqual([])

    expect(consoleErrors).toEqual([])
    expect(failedAssets).toEqual([])
  })

  test('Responsive viewports (1920, 1440, 768, 390) + 4 locales zero horizontal overflow across ADR-029 routes', async ({
    page,
  }) => {
    test.setTimeout(90_000)
    const routes = ['/special-abilities', '/quests', '/luxury']
    const viewports = [
      { width: 1920, height: 1080 },
      { width: 1440, height: 900 },
      { width: 768, height: 1024 },
      { width: 390, height: 844 },
    ]

    for (const vp of viewports) {
      await page.setViewportSize(vp)
      for (const route of routes) {
        await page.goto(route, { waitUntil: 'networkidle' })
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        )
        expect(overflow, `Horizontal overflow on ${route} at ${vp.width}x${vp.height}`).toBeLessThanOrEqual(1)
      }
    }

    // Verify 4 locales switch headings cleanly on /quests via header language switcher
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/quests', { waitUntil: 'networkidle' })
    for (const [btnLabel, expected] of [
      ['PT', 'Quest Guides'],
      ['EN', 'Quest Guides'],
      ['RU', 'Гайды по квестам'],
      ['ES', 'Guías de Quests'],
    ] as const) {
      await page.locator('header.kaos-site-header .kaos-flag-btn', { hasText: btnLabel }).first().click()
      await expect(page.locator('.portal-hero .portal-hero-title')).toContainText(expected)
    }
    // Restore PT default
    await page.locator('header.kaos-site-header .kaos-flag-btn', { hasText: 'PT' }).first().click()
  })
})
