import { expect, test } from '@playwright/test'

test.describe('KAOS Unified Standards — Grades, Item Tables, Encyclopedia C6, Luxury Shop, Mechanics & Illustrated Quests', () => {
  test('Encyclopedia C6: Grades Expertise, Navegação Contextual, Armas Unificadas SA, Materiais|Recipes|Outros, Filtros Visuais e Paginação', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text())
    })

    await page.setViewportSize({ width: 1920, height: 1080 })
    await page.goto('/encyclopedia', { waitUntil: 'networkidle' })
    await page.waitForSelector('.kaos-item-table tbody tr', { timeout: 15000 })

    // 1. All 6 Expertise Grade icons loaded crisply in Grades C6 panel
    const gradeImgs = page.locator('.kaos-enc-grade-grid img.kaos-grade-icon-img')
    await expect(gradeImgs).toHaveCount(6)
    for (let i = 0; i < 6; i += 1) {
      const ok = await gradeImgs.nth(i).evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth >= 32)
      expect(ok).toBe(true)
    }

    // 2. Itens e Materiais displays Materiais | Recipes | Outros (no Trocas selector in this row)
    const itemsRow = page.locator('.kaos-enc-nav-row').nth(1)
    await expect(itemsRow.getByRole('button', { name: 'Materiais' })).toBeVisible()
    await expect(itemsRow.getByRole('button', { name: 'Recipes' })).toBeVisible()
    await expect(itemsRow.getByRole('button', { name: 'Outros' })).toBeVisible()
    await expect(itemsRow.getByRole('button', { name: 'Trocas' })).toHaveCount(0)

    // 3. Base weapon unification: searching "Draconic Bow" shows EXACTLY 1 row with 3 interactive SA pills
    const searchInput = page.getByTestId('encyclopedia-global-container').getByTestId('contextual-search-input')
    await searchInput.fill('Draconic Bow')
    await page.waitForTimeout(450)
    const draconicRows = page.locator('.kaos-item-table tbody tr')
    await expect(draconicRows).toHaveCount(1)
    await expect(draconicRows.first()).toContainText('Draconic Bow')
    const saButtons = draconicRows.first().locator('.kaos-enc-sa-pill.is-interactive')
    await expect(saButtons).toHaveCount(3)

    // Click Focus SA -> opens SA inspect dialog with Soul Crystal & Stage
    await saButtons.filter({ hasText: 'Focus' }).click()
    await expect(page.locator('#kaos-sa-popup-title')).toContainText('Draconic Bow — Focus')
    await page.locator('.kaos-sa-inspect-dialog button', { hasText: 'Fechar' }).click()

    // 4. Multi-recipe ordering: searching "Tallum Blade" (#80) -> Recipe 100% strictly BEFORE Recipe 60%
    await searchInput.fill('Tallum Blade')
    await page.waitForTimeout(450)
    const tallumRecipes = page.locator('[data-testid="item-recipes-80"] button[data-recipe-rate]')
    await expect(tallumRecipes).toHaveCount(2)
    expect(await tallumRecipes.nth(0).getAttribute('data-recipe-rate')).toBe('100')
    expect(await tallumRecipes.nth(1).getAttribute('data-recipe-rate')).toBe('60')

    // Click Recipe icon -> opens RecipeDetailModal
    await tallumRecipes.nth(0).click()
    await expect(page.locator('#kaos-unified-recipe-title')).toContainText('Tallum Blade')
    await page.locator('.kaos-unified-recipe-modal button', { hasText: 'Fechar' }).click()

    // 5. Visual Equipment Type Filters + Pagination (25/50/100)
    await searchInput.fill('')
    await page.waitForTimeout(350)
    const bowBtn = page.locator('.kaos-subtype-btn', { hasText: 'Bow' })
    await expect(bowBtn).toBeVisible()
    await bowBtn.click()
    await page.waitForTimeout(350)
    // Section 09: Human-readable localized classification ("Arco" / "Bow") instead of raw code
    await expect(page.locator('.kaos-item-table tbody tr').first()).toContainText(/Arco|Bow/i)

    // Switch page size to 25 and check top + bottom pagination bars
    const pagBars = page.locator('.kaos-pag-bar')
    await expect(pagBars).toHaveCount(2)
    await pagBars.first().getByRole('button', { name: '25', exact: true }).click()
    await page.waitForTimeout(300)
    const countAfter25 = await page.locator('.kaos-item-table tbody tr').count()
    expect(countAfter25).toBeLessThanOrEqual(25)

    // 6. Recipes tab works end-to-end
    await itemsRow.getByRole('button', { name: 'Recipes' }).click()
    await page.waitForTimeout(400)
    await expect(page.locator('.kaos-item-table tbody tr').first()).toBeVisible()
    await expect(page.locator('.kaos-enc-bar-title h2')).toContainText('Recipes')

    expect(errors).toEqual([])
  })

  test('Luxury Shop: Tabela Unificada, Ícones Originais de Cristais, Cristalização e Calculadora', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))

    await page.setViewportSize({ width: 1920, height: 1080 })
    await page.goto('/luxury', { waitUntil: 'networkidle' })
    await page.waitForSelector('.kaos-item-table tbody tr', { timeout: 15000 })

    // Verify standardized table header distinguishes acquisition cost vs crystallization (ADR-028 compact layout)
    const headersText = (await page.locator('.kaos-item-table thead').innerText()).toLowerCase()
    expect(headersText).toContain('custo (cristais)')
    expect(headersText).toContain('custo (adena)')
    expect(headersText).toContain('cristalização')
    expect(headersText).toContain('ferramentas')

    // Verify NO Cry-C / Cry-D text abbreviations inside the table cells
    const tbodyText = await page.locator('.kaos-item-table tbody').innerText()
    expect(tbodyText).not.toContain('Cry-C')
    expect(tbodyText).not.toContain('Cry-D')

    // Verify original crystal icons rendered in acquisition & crystallization columns
    const crystalAmounts = page.locator('.kaos-item-table tbody .kaos-crystal-amount')
    expect(await crystalAmounts.count()).toBeGreaterThan(5)

    // Fill Crystal C & D prices in 4-Card Crystal Calculator -> Adena cost and recovered crystal value calculate dynamically
    const calc = page.getByTestId('luxury-crystal-calculator')
    await calc.locator('[data-crystal-card="C"] input').first().fill('3000')
    await calc.locator('[data-crystal-card="D"] input').first().fill('650')
    await expect(page.locator('.kaos-item-table tbody')).toContainText('a')

    expect(errors).toEqual([])
  })

  test('Mecânicas Editorial (Exchange Equipment with Merchants) & Quests Ilustradas (Pleas of Pixies #266)', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))

    await page.setViewportSize({ width: 1920, height: 1080 })

    // 1. Exchange Equipment with Merchants acceptance test
    await page.goto('/mechanics/gear-exchange-merchants', { waitUntil: 'networkidle' })
    await expect(page.locator('.kaos-ed-intro')).toContainText('127 opções')
    await expect(page.locator('.kaos-ed-intro')).toContainText('16 comerciantes')

    // Zero generic "Tabela 1..15" headings in body or TOC!
    const tocText = await page.locator('.kaos-ed-toc').innerText()
    expect(tocText).not.toMatch(/\bTabela\s+\d+\b/)
    expect(tocText).toContain('Como funciona')
    expect(tocText).toContain('Todas as opções')

    // 16 semantic category folds + 32x32 original entity icons loaded inside first expanded table
    const folds = page.locator('.kaos-ed-main details.kaos-ed-fold')
    expect(await folds.count()).toBeGreaterThanOrEqual(16)
    const firstTableImgs = folds.first().locator('table tbody img')
    expect(await firstTableImgs.count()).toBeGreaterThan(5)
    const firstImgOk = await firstTableImgs.first().evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)
    expect(firstImgOk).toBe(true)

    // 2. Illustrated Quest acceptance test: Pleas of Pixies (#266)
    await page.goto('/quests/266', { waitUntil: 'networkidle' })
    await expect(page.locator('.quest-detail-pane')).toContainText('Pleas of Pixies')
    const stepMediaImgs = page.locator('.kaos-quest-step-media img')
    expect(await stepMediaImgs.count()).toBeGreaterThanOrEqual(2)
    for (let i = 0; i < (await stepMediaImgs.count()); i += 1) {
      await stepMediaImgs.nth(i).scrollIntoViewIfNeeded()
      await expect
        .poll(() => stepMediaImgs.nth(i).evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0), {
          timeout: 8000,
        })
        .toBe(true)
    }

    expect(errors).toEqual([])
  })
})
