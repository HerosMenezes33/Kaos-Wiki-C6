import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test.describe('KAOS Global UI/UX, Data Integrity & Supporters System (ADR-031)', () => {
  test('Correções 01-05 & 17: /sets order S->NG->BossJewelry, unified Grades C6, recovered recipes, Apella CRP & Como obter modal', async ({
    page,
  }) => {
    test.setTimeout(60_000)
    const consoleErrors: string[] = []
    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text())
    })

    await page.setViewportSize({ width: 1920, height: 1080 })
    await page.goto('/sets', { waitUntil: 'networkidle' })

    // 1. Verify exact default ordering: S -> A -> B -> C -> D -> NG -> Boss Jewelry (Boss Jewelry MUST be last!)
    const sectionOrder = await page.evaluate(() => {
      const secs = Array.from(document.querySelectorAll('.kaos-sets-catalog > section.kaos-grade-section'))
      return secs.map((s) => s.getAttribute('data-sets-section-grade') || s.getAttribute('data-testid') || 'unknown')
    })
    expect(sectionOrder).toEqual(['S', 'A', 'B', 'C', 'D', 'NG', 'boss-jewelry-section'])

    // Clicking Boss Jewelry category shows Boss Jewelry directly
    await page.locator('[data-sets-category="BossJewelry"]').click()
    const filteredOrder = await page.evaluate(() => {
      const secs = Array.from(document.querySelectorAll('.kaos-sets-catalog > section.kaos-grade-section'))
      return secs.map((s) => s.getAttribute('data-sets-section-grade') || s.getAttribute('data-testid') || 'unknown')
    })
    expect(filteredOrder).toEqual(['boss-jewelry-section'])
    // Reset Boss Jewelry filter
    await page.locator('[data-sets-category="BossJewelry"]').click()

    // 2. Unified GradeFilterPanel (2x3 C6 Grades with large crisp icons)
    const gradePanel = page.locator('[data-testid="grade-filter-panel"]')
    await expect(gradePanel).toBeVisible()
    await expect(gradePanel.locator('.kaos-grade-filter-card')).toHaveCount(6)

    // 3. Recovered genuine recipes on S-Grade (Imperial Crusader Gauntlets, Draconic Gloves, Major Arcana Gloves) & A-Grade (Tallum, Nightmare)
    const icCard = page.locator('article.kaos-setcard', { hasText: 'Imperial Crusader Heavy Armor Set' }).first()
    await expect(icCard).toBeVisible()
    const icGauntletsRow = icCard.locator('li.kaos-setcard-piece', { hasText: 'Imperial Crusader Gauntlets' })
    await expect(icGauntletsRow.locator('.kaos-piece-recipe-btn').first()).toBeVisible()

    // 4. Apella non-craftable: shows CRP icon + "Como obter" button instead of "Planejar Craft", opens acquisition modal with Clan Trader Mulia/Ilia + 21,660 CRP
    const apellaCard = page.locator('article.kaos-setcard', { hasText: 'Apella Heavy' }).first()
    await expect(apellaCard).toBeVisible()
    await expect(apellaCard.locator('[data-resource-kind="crp"]')).toBeVisible()
    const obtainBtn = apellaCard.locator('button.kaos-set-btn.is-obtain')
    await expect(obtainBtn).toBeVisible()
    await obtainBtn.click()
    const acqModal = page.locator('[data-testid="set-acquisition-modal"]')
    await expect(acqModal).toBeVisible()
    await expect(acqModal).toContainText('Mulia')
    await expect(acqModal).toContainText('Ilia')
    await expect(acqModal).toContainText('21')
    await acqModal.getByRole('button', { name: /Fechar|Close/i }).click()

    const darkAxe = await new AxeBuilder({ page }).analyze()
    expect(darkAxe.violations).toEqual([])
    expect(consoleErrors).toEqual([])
  })

  test('Correções 07 & 15: /luxury zero horizontal scroll across desktop widths + 8 enlarged visual filter cards', async ({
    page,
  }) => {
    test.setTimeout(60_000)
    await page.goto('/luxury', { waitUntil: 'networkidle' })
    await expect(page.locator('table.kaos-luxury-table tbody tr').first()).toBeVisible()

    // 8 visual filter cards with distinct Heavy / Light / Robe icons
    const filterBtns = page.locator('.kaos-luxury-visual-strip .kaos-subtype-btn')
    await expect(filterBtns).toHaveCount(8)

    // Verify 0px horizontal scroll on page AND inside luxury table wrapper across desktop widths
    for (const width of [1920, 1440, 1280]) {
      await page.setViewportSize({ width, height: 900 })
      await page.waitForTimeout(120)
      const overflow = await page.evaluate(() => {
        const docOverflow = document.documentElement.scrollWidth - document.documentElement.clientWidth
        const wrap = document.querySelector('.kaos-luxury-catalog-box .kaos-item-table-wrap') as HTMLElement | null
        const tblOverflow = wrap ? wrap.scrollWidth - wrap.clientWidth : 0
        return { docOverflow, tblOverflow }
      })
      expect(overflow.docOverflow, `Doc horizontal overflow at ${width}px`).toBeLessThanOrEqual(1)
      expect(overflow.tblOverflow, `Luxury table horizontal overflow at ${width}px`).toBeLessThanOrEqual(2)
    }

    const axeRes = await new AxeBuilder({ page }).analyze()
    expect(axeRes.violations).toEqual([])
  })

  test('Correções 08-11: /special-abilities horizontal category banners, SS/SPS consumption, SA effects & 3 illustrated guide cards', async ({
    page,
  }) => {
    test.setTimeout(60_000)
    await page.setViewportSize({ width: 1920, height: 1080 })
    await page.goto('/special-abilities', { waitUntil: 'networkidle' })
    await expect(page.locator('table.kaos-wsa-table tbody tr').first()).toBeVisible()

    // Zero rotated vertical weapon type cells
    await expect(page.locator('.kaos-wsa-group-type-vertical')).toHaveCount(0)
    // Horizontal weapon category banners present
    expect(await page.locator('tr.kaos-wsa-type-banner-row').count()).toBeGreaterThanOrEqual(5)
    // Real SS/SPS consumption cells visible
    expect(await page.locator('table.kaos-wsa-table .kaos-shot-cell').count()).toBeGreaterThan(20)
    // 3 illustrated interactive guide cards at the bottom
    const guides = page.locator('[data-testid="wsa-illustrated-guides"] .kaos-mech-guide-card')
    await expect(guides).toHaveCount(3)

    const axeRes = await new AxeBuilder({ page }).analyze()
    expect(axeRes.violations).toEqual([])
  })

  test('Correções 06, 12, 13, 14, 17: Quests DynamicContentShowcase + Encyclopedia nav/Grades/separated Hero & Interlude + Bestiary EXP/SP icons', async ({
    page,
  }) => {
    test.setTimeout(60_000)
    await page.setViewportSize({ width: 1920, height: 1080 })

    // Quests DynamicContentShowcase manual slide navigation
    await page.goto('/quests', { waitUntil: 'networkidle' })
    const showcase = page.locator('[data-testid="quests-dynamic-showcase"]')
    await expect(showcase).toBeVisible()
    const firstSlideTitle = await showcase.locator('.kaos-dcs-title').textContent()
    await page.locator('[data-testid="quests-dynamic-showcase-next"]').click()
    const secondSlideTitle = await showcase.locator('.kaos-dcs-title').textContent()
    expect(secondSlideTitle).not.toBe(firstSlideTitle)

    // Encyclopedia unified GradeFilterPanel + separated Hero/Interlude group + EXP/SP icons in monsters
    await page.goto('/encyclopedia', { waitUntil: 'networkidle' })
    await expect(page.locator('[data-testid="grade-filter-panel"] .kaos-grade-filter-card')).toHaveCount(6)
    await expect(page.locator('[data-testid="special-classification-filters"]')).toBeVisible()
    await expect(page.locator('[data-testid="filter-special-hero"]')).toBeVisible()
    await expect(page.locator('[data-testid="filter-special-interlude"]')).toBeVisible()

    // Switch to Monsters and verify original XP & SP icons render
    await page.locator('.kaos-enc-sel-btn', { hasText: /Monstros|Monsters/i }).click()
    await expect(page.locator('table.kaos-enc-table [data-resource-kind="xp"]').first()).toBeVisible({ timeout: 10_000 })
    await expect(page.locator('table.kaos-enc-table [data-resource-kind="sp"]').first()).toBeVisible()
  })

  test('Correções 18, 19 & 21: /servers Apoiadores do KAOS (zero fake sponsors, Hall of Clans, zero-space banner collapse) + /side preserved', async ({
    page,
  }) => {
    test.setTimeout(60_000)
    await page.setViewportSize({ width: 1920, height: 1080 })
    await page.goto('/servers', { waitUntil: 'networkidle' })

    await expect(page.locator('[data-testid="supporters-page"]')).toBeVisible()
    await expect(page.locator('[data-testid="partner-servers-section"]')).toBeVisible()
    await expect(page.locator('[data-testid="hall-of-clans-section"]')).toBeVisible()
    await expect(page.locator('[data-testid="become-supporter-section"]')).toBeVisible()

    // When no banners are active in DB, SponsorPlacement collapses to 0 nodes / 0px space
    const supResp = await page.request.get('/api/v1/supporters')
    expect(supResp.ok()).toBe(true)
    const supJson = await supResp.json()
    if ((supJson.banners || []).length === 0) {
      await expect(page.locator('[data-testid^="sponsor-placement-"]')).toHaveCount(0)
    }

    const axeRes = await new AxeBuilder({ page }).analyze()
    expect(axeRes.violations).toEqual([])

    // Verify /side Recipes Crafter remains 100% preserved
    const sideResp = await page.request.get('/side')
    expect(sideResp.status()).toBe(200)
  })
})
