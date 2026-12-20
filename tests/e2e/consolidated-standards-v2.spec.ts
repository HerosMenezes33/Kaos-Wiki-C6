import { expect, test } from '@playwright/test'

test.describe('KAOS Wiki Consolidated Standards (Sections 02–15 · ADR-028)', () => {
  test('Sections 02, 09, 10, 11, 12, 13, 14: Left Recipes, Readable Classifications, Hero/Interlude/Shadow/Classic Sorting, Recipe Acquisition & Contextual Tools', async ({ page, request }) => {
    // 1. API-level verification of Equipment Classification & Sorting (Sections 10, 11, 12)
    const sArmorsRes = await request.get('/api/v1/interlude/encyclopedia/list?tab=armors&grade=S&limit=50')
    expect(sArmorsRes.ok()).toBe(true)
    const sArmors = await sArmorsRes.json()
    const armorNames: string[] = sArmors.items.map((x: { name: string }) => x.name)
    // Classic S-Grade (Imperial Crusader / Draconic / Major Arcana) MUST appear BEFORE Dragon Scale Mail / The Robe!
    const icIdx = armorNames.findIndex((n) => /Imperial Crusader/i.test(n))
    const dragonIdx = armorNames.findIndex((n) => /Dragon Scale Mail|Dragon Leather Armor|The Robe/i.test(n))
    expect(icIdx).toBeGreaterThanOrEqual(0)
    if (dragonIdx >= 0) {
      expect(icIdx).toBeLessThan(dragonIdx)
    }
    // Sealed & Unsealed grouping: Sealed Imperial Crusader Breastplate (#6674) present, unsealed duplicate (#6373) grouped!
    expect(sArmors.items.some((x: { id: number }) => x.id === 6674)).toBe(true)
    expect(sArmors.items.some((x: { id: number }) => x.id === 6373)).toBe(false)

    // 2. Hero & Interlude OFF by default, ON when requested (Section 10)
    const defaultWeaponsRes = await request.get('/api/v1/interlude/encyclopedia/list?tab=weapons&limit=200')
    const defaultWeapons = await defaultWeaponsRes.json()
    expect(defaultWeapons.items.some((x: { id: number }) => x.id === 6611)).toBe(false) // Infinity Blade hidden
    expect(defaultWeapons.items.some((x: { id: number }) => x.id === 8678)).toBe(false) // Sirra's Blade hidden
    // Shadow weapons strictly at the very end (0 Shadow in first 50 items)
    expect(defaultWeapons.items.slice(0, 50).some((x: { name: string }) => /shadow/i.test(x.name))).toBe(false)

    const heroRes = await request.get('/api/v1/interlude/encyclopedia/list?tab=weapons&hero=1&q=Infinity+Blade')
    const heroJson = await heroRes.json()
    const infBlade = heroJson.items.find((x: { id: number }) => x.id === 6611)
    expect(infBlade).toBeTruthy()
    expect(infBlade.canWorkshop).toBe(false)
    expect(infBlade.canSmartFarm).toBe(false)

    const ilRes = await request.get('/api/v1/interlude/encyclopedia/list?tab=weapons&interlude=1&q=Sirra')
    const ilJson = await ilRes.json()
    expect(ilJson.items.some((x: { id: number }) => x.id === 8678)).toBe(true)

    // 3. Recipe Acquisition Audit (Section 13): Angel Slayer, Arcana Mace, Basalt Battlehammer
    for (const qName of ['Angel Slayer', 'Arcana Mace', 'Basalt Battlehammer']) {
      const recRes = await request.get(`/api/v1/interlude/encyclopedia/list?tab=recipes&q=${encodeURIComponent(qName)}`)
      const recJson = await recRes.json()
      const rec60 = recJson.items.find((r: { successRate: number }) => r.successRate === 60)
      const rec100 = recJson.items.find((r: { successRate: number }) => r.successRate === 100)
      expect(rec60?.quests?.length, `${qName} 60% must have verified Quest acquisition`).toBeGreaterThan(0)
      expect(rec100?.acquisitionStatus, `${qName} 100% must explicitly state retail-unavailable`).toBe('retail-unavailable')
    }

    // 4. UI Encyclopedia checks: Left Recipes, renamed "Obtenção" column, readable subtitles (no raw codes), "Ferramentas" column
    await page.goto('/encyclopedia', { waitUntil: 'networkidle' })
    await expect(page.locator('.kaos-enc-table tbody tr').first()).toBeVisible()
    const headerText = await page.locator('.kaos-enc-table thead').innerText()
    expect(headerText).toMatch(/obtenção/i)
    expect(headerText).not.toMatch(/recipes\s*&\s*obtenção/i)
    expect(headerText).toMatch(/ferramentas/i)

    // Recipes exclusively on LEFT inside .kaos-item-cell, ZERO in right column
    await expect(page.locator('.kaos-item-cell .kaos-item-recipe-icons .kaos-recipe-pct-img').first()).toBeVisible()
    await expect(page.locator('.kaos-enc-obtain-chips .kaos-recipe-pct-img')).toHaveCount(0)

    // No raw technical weapon codes in public table text
    const tableBodyText = await page.locator('.kaos-enc-table tbody').innerText()
    expect(tableBodyText).not.toMatch(/\b(BIGSWORD|BIGBLUNT|DUALFIST|FULLARMOR|RFINGER;LFINGER|REAR;LEAR)\b/)

    // Contextual Tools links visible for craftable/farmable S-Grade weapons
    await expect(page.locator('[data-testid="contextual-tools-cell"] a.kaos-tool-pill').first()).toBeVisible()

    // 5. Special Abilities — Heaven's Divider canonical parity (#6372 with both 100% and 60% recipes on the LEFT)
    await page.goto('/special-abilities', { waitUntil: 'networkidle' })
    const hdRow = page.locator('tr', { hasText: "Heaven's Divider" }).first()
    await expect(hdRow).toBeVisible()
    await expect(hdRow.locator('.kaos-item-cell .kaos-recipe-pct-img')).toHaveCount(2)
    await expect(hdRow).not.toContainText('BIGSWORD')
  })

  test('Sections 03, 04, 05: Luxury Shop — No redundant header, shared Visual Filter Strip & 4-card Crystal Calculator with persistence', async ({ page }) => {
    await page.goto('/luxury', { waitUntil: 'networkidle' })

    // Section 03: Zero redundant secondary banner
    await expect(page.locator('.companion-banner')).toHaveCount(0)

    // Section 05: 4 symmetric horizontal Crystal Calculator cards (B, C, D, MARKET) with 48px icons & 0 invented prices
    const calc = page.getByTestId('luxury-crystal-calculator')
    await expect(calc).toBeVisible()
    await expect(calc.locator('[data-crystal-card="B"]')).toBeVisible()
    await expect(calc.locator('[data-crystal-card="C"]')).toBeVisible()
    await expect(calc.locator('[data-crystal-card="D"]')).toBeVisible()
    await expect(calc.locator('[data-crystal-card="MARKET"]')).toBeVisible()

    // Enter user prices & confirm live Adena calculation + localStorage persistence after reload
    await calc.locator('[data-crystal-card="C"] input').first().fill('3000')
    await calc.locator('[data-crystal-card="D"] input').first().fill('650')
    await page.waitForTimeout(200)
    const tableText = await page.locator('.kaos-item-table tbody').innerText()
    expect(tableText).toMatch(/\d[\d.,]* a/)

    await page.reload({ waitUntil: 'networkidle' })
    await expect(page.getByTestId('luxury-crystal-calculator').locator('[data-crystal-card="C"] input').first()).toHaveValue('3000')

    // Section 04: Shared Visual Category Filter Strip (icons + labels)
    const strip = page.locator('.kaos-luxury-visual-strip')
    await expect(strip).toBeVisible()
    expect(await strip.locator('.kaos-subtype-btn').count()).toBe(8)
    await strip.locator('.kaos-subtype-btn', { hasText: /Heavy Armor/i }).click()
    await page.waitForTimeout(200)
    expect(await page.locator('.kaos-item-table tbody tr').count()).toBeGreaterThan(0)
  })

  test('Sections 06, 07, 08: Armor Sets C6 & Boss Jewelry — Rename, 4th Category Boss Jewelry & Complete Piece Names', async ({ page }) => {
    await page.goto('/sets', { waitUntil: 'networkidle' })

    // Section 08: Official renamed title
    await expect(page.getByRole('heading', { name: /ARMOR SETS C6 & BOSS JEWELRY/i, level: 1 })).toBeVisible()

    // Section 07: 4th category Boss Jewelry with real counter 8
    const bjBtn = page.locator('[data-sets-category="BossJewelry"]')
    await expect(bjBtn).toBeVisible()
    await expect(bjBtn).toContainText('8')
    await bjBtn.click()
    await page.waitForTimeout(200)
    const bjSection = page.getByTestId('boss-jewelry-section')
    await expect(bjSection).toBeVisible()
    expect(await bjSection.locator('.kaos-boss-jewel-card').count()).toBe(8)
    await expect(bjSection).toContainText('Ring of Baium')
    await expect(bjSection).toContainText('Necklace of Valakas')
    await expect(bjSection).toContainText("Frintezza's Necklace")

    // Unselect Boss Jewelry and verify Apella / Dark Crystal / Majestic Heavy Set piece names are 100% visible & non-empty
    await bjBtn.click()
    await page.waitForTimeout(200)
    for (const setName of ['Apella Heavy Set', 'Dark Crystal Heavy Set', 'Majestic Heavy Set']) {
      const card = page.locator('.kaos-setcard', { hasText: setName }).first()
      await expect(card).toBeVisible()
      const pieceNames = await card.locator('.kaos-piece-name').allInnerTexts()
      expect(pieceNames.length, `${setName} must render pieces`).toBeGreaterThanOrEqual(4)
      for (const pn of pieceNames) {
        expect(pn.trim().length, `${setName} piece name must not be empty`).toBeGreaterThan(3)
      }
    }
  })

  test('Section 15: 4-Block Simultaneous Interlude C6 Class Tree (89 classes, 0 horizontal scroll at 1920x1080) & Profession Catalog', async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 })
    await page.goto('/skills?view=tree', { waitUntil: 'networkidle' })

    const tree = page.getByTestId('kaos-class-tree-4blocks')
    await expect(tree).toBeVisible()

    // All 4 race blocks simultaneously present
    await expect(tree.locator('[data-race-block="human"]')).toBeVisible()
    await expect(tree.locator('[data-race-block="elf"]')).toBeVisible()
    await expect(tree.locator('[data-race-block="dark-elf"]')).toBeVisible()
    await expect(tree.locator('[data-race-block="orc-dwarf"]')).toBeVisible()

    // All 89 canonical C6 professions rendered without mandatory expansion
    expect(await tree.locator('.kaos-ct-node').count()).toBe(89)

    // Zero horizontal overflow on 1920x1080
    const overflowX = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(overflowX).toBeLessThanOrEqual(1)

    // Clicking a profession opens the individual Profession Catalog (ClassDetailView)
    await tree.locator('.kaos-ct-node', { hasText: 'Duelist' }).click()
    await expect(page.locator('.kaos-class-page')).toBeVisible()
    await expect(page.locator('.kaos-class-page')).toContainText('Duelist')
  })
})
