import { expect, test } from '@playwright/test'

test.describe('KAOS Full Audit & Permanent Standards (Sections 02, 03, 04, 05, 09)', () => {
  test('Section 02: 4-language immediate switch, persistence after reload, and 0 Cyrillic bleed in PT/EN/ES Mechanics', async ({ page }) => {
    await page.goto('/mechanics/accuracy-evasion-lineage-2', { waitUntil: 'networkidle' })
    await expect(page.locator('.kaos-ed-main')).toBeVisible()

    const cyrRe = /[\u0400-\u04FF]/

    // Default PT-BR must have 0 Cyrillic in article body
    const ptText = await page.locator('.kaos-ed-main').innerText()
    expect(cyrRe.test(ptText)).toBe(false)

    // Switch to EN-US via header flag button (order in HeaderFlags: EN=0, PT=1, RU=2, ES=3)
    const enBtn = page.locator('.kaos-flag-switcher button').nth(0)
    await enBtn.click()
    await page.waitForTimeout(350)
    await expect(page.locator('html')).toHaveAttribute('lang', 'en-US')
    const enText = await page.locator('.kaos-ed-main').innerText()
    expect(cyrRe.test(enText)).toBe(false)

    await page.reload({ waitUntil: 'networkidle' })
    await expect(page.locator('html')).toHaveAttribute('lang', 'en-US')

    // Switch to RU-RU and confirm authentic Russian content loads
    const ruBtn = page.locator('.kaos-flag-switcher button').nth(2)
    await ruBtn.click()
    await page.waitForTimeout(450)
    await expect(page.locator('html')).toHaveAttribute('lang', 'ru-RU')
    const ruText = await page.locator('.kaos-ed-main').innerText()
    expect(cyrRe.test(ruText)).toBe(true)

    // Switch to ES-ES and confirm 0 Cyrillic bleed
    const esBtn = page.locator('.kaos-flag-switcher button').nth(3)
    await esBtn.click()
    await page.waitForTimeout(450)
    await expect(page.locator('html')).toHaveAttribute('lang', 'es-ES')
    const esText = await page.locator('.kaos-ed-main').innerText()
    expect(cyrRe.test(esText)).toBe(false)

    // Restore PT-BR cleanly
    await page.locator('.kaos-flag-switcher button').nth(1).click()
    await page.waitForTimeout(250)
    await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR')
  })

  test('Section 03: KAOS Authentication Standard — Discord (players) + Google (authorized leaders), zero manual signup', async ({ page, request }) => {
    const statusResp = await request.get('/api/auth/providers/status')
    expect(statusResp.ok()).toBe(true)
    const statusJson = await statusResp.json()
    expect(statusJson.manualSignupAllowed).toBe(false)
    expect(statusJson.google.autoGrantsLeader).toBe(false)
    expect(statusJson.discord.roleScope).toBe('player')
    expect(statusJson.hierarchy).toEqual(['Clan Leader', 'CP Leader', 'Membros'])

    await page.goto('/profile', { waitUntil: 'networkidle' })
    const openAuthBtn = page.locator('button.detail-action').first()
    await expect(openAuthBtn).toBeVisible()
    await openAuthBtn.click()

    const dialog = page.locator('[data-standard="KAOS-Authentication-Standard"]')
    await expect(dialog).toBeVisible()
    await expect(dialog.locator('[data-provider="discord"]')).toBeVisible()
    await expect(dialog.locator('[data-provider="google-leader"]')).toBeVisible()
    // Zero manual registration / password fields in public auth modal
    await expect(dialog.locator('input[type="password"]')).toHaveCount(0)
    await expect(dialog.locator('input[type="email"]')).toHaveCount(0)
    await dialog.locator('.kaos-auth-close').click()
    await expect(dialog).toHaveCount(0)
  })

  test('Section 04 & Section 09: Search reset on category change, all 9 weapon filters, Recipes exclusively in column, Shots icons, Sealed priority & /sets single impl', async ({ page }) => {
    await page.goto('/encyclopedia', { waitUntil: 'networkidle' })
    await expect(page.locator('.kaos-enc-table tbody tr').first()).toBeVisible()

    // Verify Consolidated Section 02 & 09: Weapons table has Shot icons, embedded Recipe % PNGs EXCLUSIVELY on the LEFT inside .kaos-item-cell (0 in .kaos-enc-obtain-chips!)
    await expect(page.locator('.kaos-shot-cell img').first()).toBeVisible()
    await expect(page.locator('.kaos-item-cell .kaos-item-recipe-icons .kaos-recipe-pct-img').first()).toBeVisible()
    await expect(page.locator('.kaos-enc-obtain-chips .kaos-recipe-pct-img')).toHaveCount(0)
    // Verify Hero & Interlude are OFF by default (Infinity Blade hidden until Hero toggled ON)
    const initialBodyText = await page.locator('.kaos-enc-table tbody').innerText()
    expect(initialBodyText).not.toContain('Infinity Blade')
    await page.getByTestId('filter-special-hero').click()
    await page.waitForTimeout(300)
    const withHeroText = await page.locator('.kaos-enc-table tbody').innerText()
    expect(withHeroText).toContain('Infinity')
    await page.getByTestId('filter-special-hero').click()
    await page.waitForTimeout(250)

    // Search "Draconic Bow" then switch to Armors -> search MUST clear and Armors MUST load Sealed items
    const searchInput = page.locator('#kaos-enc-hero-search')
    await searchInput.fill('Draconic Bow')
    await page.waitForTimeout(350)
    await expect(page.locator('.kaos-enc-table tbody tr').first()).toContainText('Draconic Bow')

    const armorsBtn = page.locator('.kaos-enc-sel-btn', { hasText: /Armaduras|Armors/i }).first()
    await armorsBtn.click()
    await page.waitForTimeout(350)
    await expect(searchInput).toHaveValue('')
    await expect(page.locator('.kaos-enc-table tbody tr').first()).toBeVisible()
    // Section 09: Sealed armor prioritized at top + Ancient Adena unseal cost visible
    const firstArmorText = await page.locator('.kaos-enc-table tbody tr').first().innerText()
    expect(firstArmorText).toMatch(/Sealed/i)
    await expect(page.locator('.kaos-unseal-cost').first()).toBeVisible()

    // Switch back to Weapons and test ALL 9 weapon filters + Todas
    await page.locator('.kaos-enc-sel-btn', { hasText: /Armas|Weapons/i }).first().click()
    await page.waitForTimeout(300)

    const weaponFilterLabels = ['Sword', '2H Sword', 'Dagger', 'Bow', 'Blunt', 'Staff', 'Polearm', 'Dual', 'Fist']
    for (const label of weaponFilterLabels) {
      const btn = page.locator('.kaos-subtype-btn', { hasText: new RegExp(`^${label}$`) }).first()
      await expect(btn).toBeVisible()
      await btn.click()
      await page.waitForTimeout(250)
      const count = await page.locator('.kaos-enc-table tbody tr').count()
      expect(count, `Weapon filter "${label}" must return rows`).toBeGreaterThan(0)
    }

    // Click "Todas" to restore full weapons catalog
    await page.locator('.kaos-subtype-btn').first().click()
    await page.waitForTimeout(250)
    expect(await page.locator('.kaos-enc-table tbody tr').count()).toBeGreaterThan(10)

    // Clicking "Sets" navigates directly to /sets (single authoritative Armor Sets & Boss Jewelry implementation)
    await page.locator('.kaos-enc-sel-btn', { hasText: /^Sets$/i }).first().click()
    await page.waitForURL('**/sets')
    const firstCard = page.locator('.kaos-setcard:not(.kaos-boss-jewel-card)').first()
    await expect(firstCard).toBeVisible()
    const piecesBox = await firstCard.locator('.kaos-setcard-pieces').boundingBox()
    const bonusesBox = await firstCard.locator('.kaos-setcard-bonuses[data-position="below-pieces"]').boundingBox()
    expect(piecesBox && bonusesBox && bonusesBox.y >= piecesBox.y + piecesBox.height - 2).toBe(true)
  })

  test('Section 05: Distinct contextual C6 icons per Mechanics article (zero generic topic repetition)', async ({ page }) => {
    await page.goto('/mechanics/enchant', { waitUntil: 'networkidle' })
    const enchantIcons = await page.locator('[data-article-icons="enchant"] img').evaluateAll((imgs) =>
      imgs.map((img) => (img as HTMLImageElement).getAttribute('src') || ''),
    )
    expect(enchantIcons.length).toBeGreaterThanOrEqual(2)

    await page.goto('/mechanics/epic-jewerly', { waitUntil: 'networkidle' })
    const epicIcons = await page.locator('[data-article-icons="epic-jewerly"] img').evaluateAll((imgs) =>
      imgs.map((img) => (img as HTMLImageElement).getAttribute('src') || ''),
    )
    expect(epicIcons.length).toBeGreaterThanOrEqual(2)
    expect(enchantIcons.join('|')).not.toBe(epicIcons.join('|'))
  })
})
