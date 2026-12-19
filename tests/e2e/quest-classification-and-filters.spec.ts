import { expect, test } from '@playwright/test'

test.describe('KAOS Quest System — Race-Specific Filters, Varnish Material Icon & Clean Header', () => {
  test('validates 341 Interlude C6 quests, removed classification bar, Varnish material icon, race-specific filters and preserved LocationBackdrop', async ({ page }) => {
    await page.goto('/quests', { waitUntil: 'networkidle' })
    await expect(page.getByTestId('quests-unified-table')).toBeVisible()

    // 1. Classification filter bar must be completely removed (icons remain visual identifiers beside quest names)
    await expect(page.getByTestId('quests-classification-legend')).toHaveCount(0)
    await expect(page.locator('[data-quest-type-filter]')).toHaveCount(0)
    await expect(page.getByTestId('quests-clear-type-btn')).toHaveCount(0)

    // 2. Race filter strip shows exact dynamic counts: Todas=341, individual races=race-specific ONLY (zero universal quests)
    const expectedRaceCounts: Record<string, string> = {
      all: '341',
      human: '40',
      elf: '39',
      'dark-elf': '38',
      orc: '26',
      dwarf: '18',
    }
    for (const [raceKey, expectedCount] of Object.entries(expectedRaceCounts)) {
      await expect(page.locator(`[data-race-filter="${raceKey}"] .kaos-qe-filter-count`)).toHaveText(expectedCount)
    }

    // 3. Preserved panoramic LocationBackdrops on listing rows
    const backdropCount = await page.locator('tr.kaos-qe-row.has-loc-backdrop .kaos-loc-backdrop').count()
    expect(backdropCount).toBeGreaterThan(15)

    // 4. Validate every individual race filter shows ONLY race-specific quests and excludes universal quests (#1, #234)
    const tableSearch = page.locator('[data-testid="quests-unified-table-panel"] input[type="search"]')
    const raceProbes: Array<{ race: string; expectedQuestId: string; excludedQuestId: string }> = [
      { race: 'human', expectedQuestId: '401', excludedQuestId: '234' },
      { race: 'elf', expectedQuestId: '260', excludedQuestId: '234' },
      { race: 'dark-elf', expectedQuestId: '168', excludedQuestId: '234' },
      { race: 'orc', expectedQuestId: '271', excludedQuestId: '234' },
      { race: 'dwarf', expectedQuestId: '292', excludedQuestId: '234' },
    ]
    for (const probe of raceProbes) {
      await page.locator(`[data-race-filter="${probe.race}"]`).click()
      await tableSearch.fill(probe.expectedQuestId)
      await expect(page.locator(`tr.kaos-qe-row[data-quest-id="${probe.expectedQuestId}"]`)).toBeVisible()

      // Universal quest #234 Fate's Whispers must NOT appear inside any individual race filter
      await tableSearch.fill(probe.excludedQuestId)
      await expect(page.getByTestId('quests-empty-state')).toBeVisible()
      await tableSearch.fill('')
    }

    // Verify clean empty state (dwarf filter is still active from the loop above) has ZERO horizontal overflow and Clear Filters restores all 341 quests
    await tableSearch.fill('168')
    await expect(page.getByTestId('quests-empty-state')).toBeVisible()
    const emptyOverflow = await page.evaluate(() => {
      const wrap = document.querySelector('.kaos-qe-table-wrap')
      return wrap ? wrap.scrollWidth > wrap.clientWidth : false
    })
    expect(emptyOverflow).toBe(false)
    await page.getByTestId('quests-empty-clear-btn').click()
    await expect(page.getByTestId('quests-unified-table')).toBeVisible()

    // 5. Verify all 4 classification icons directly next to quest names (including Varnish pouch for Material quests)
    const iconProbes = [
      { query: '401', id: '401', expectedSrc: '/assets/quests/quest-scroll.png?v=ref3' },
      { query: '168', id: '168', expectedSrc: '/assets/quests/contract-scroll.png?v=ref3' },
      { query: '234', id: '234', expectedSrc: '/assets/l2-icons/etc_royal_membership_i00.png' },
      { query: '617', id: '617', expectedSrc: '/assets/items/etc_pouch_yellow_i00.png' },
    ]
    for (const probe of iconProbes) {
      await tableSearch.fill(probe.query)
      const rowIcon = page.locator(`tr.kaos-qe-row[data-quest-id="${probe.id}"] .kaos-qe-quest-icon img`).first()
      await expect(rowIcon).toHaveAttribute('src', probe.expectedSrc)
    }
    await tableSearch.fill('')
  })

  test('verifies individual pages, Varnish icon, checklist persistence, #127 404, 4 languages (PT/EN/RU/ES) and offline fallback', async ({ page, context }) => {
    // Class Transfer (#401), Special (#234), Material (#617 — Varnish pouch), Normal (#168)
    const samples = [
      { route: '/quests/401', type: 'class_transfer', src: '/assets/quests/quest-scroll.png?v=ref3' },
      { route: '/quests/234', type: 'special', src: '/assets/l2-icons/etc_royal_membership_i00.png' },
      { route: '/quests/617', type: 'material', src: '/assets/items/etc_pouch_yellow_i00.png' },
      { route: '/quests/168', type: 'normal', src: '/assets/quests/contract-scroll.png?v=ref3' },
    ]
    for (const s of samples) {
      await page.goto(s.route, { waitUntil: 'networkidle' })
      await expect(page.getByTestId('quest-detail-page')).toHaveAttribute('data-quest-type', s.type)
      await expect(page.locator('.kaos-qe-detail-icon-box img').first()).toHaveAttribute('src', s.src)
    }

    // Checklist persistence on #168
    const step1 = page.getByTestId('quest-step-check-1')
    await step1.check()
    await expect(page.getByTestId('quest-detail-progress')).toContainText('25% (1/4)')
    await page.reload({ waitUntil: 'networkidle' })
    await expect(page.getByTestId('quest-detail-progress')).toContainText('25% (1/4)')
    await page.getByRole('button', { name: 'Reiniciar progresso' }).click()
    await page.getByRole('button', { name: 'Confirmar' }).click()
    await expect(page.getByTestId('quest-detail-progress')).toContainText('0% (0/4)')

    // #127 Kamael excluded from Interlude C6 (404)
    const resp127 = await page.request.get('/api/v1/interlude/quests/127')
    expect(resp127.status()).toBe(404)

    // API race filter also returns race-specific quests only
    const apiDwarf = await (await page.request.get('/api/v1/interlude/quests?race=dwarf&limit=400')).json()
    expect(apiDwarf.total).toBe(18)

    // Validate all 4 languages (PT, EN, RU, ES) on /quests without classification bar
    const langExpectations: Array<{ code: string; raceLabel: string; allLabel: string }> = [
      { code: 'pt-BR', raceLabel: 'Raça', allLabel: 'Todas' },
      { code: 'en-US', raceLabel: 'Race', allLabel: 'All' },
      { code: 'ru-RU', raceLabel: 'Раса', allLabel: 'Все' },
      { code: 'es-ES', raceLabel: 'Raza', allLabel: 'Todas' },
    ]
    await page.goto('/quests', { waitUntil: 'networkidle' })
    for (const l of langExpectations) {
      await page.evaluate((loc) => {
        window.localStorage.setItem('kaos.preferences.language', loc)
        window.localStorage.setItem('kaos-atlas:locale:v1', loc)
      }, l.code)
      await page.reload({ waitUntil: 'networkidle' })
      await expect(page.getByTestId('quests-classification-legend')).toHaveCount(0)
      await expect(page.locator('.kaos-qe-race-filter-label')).toHaveText(l.raceLabel)
      await expect(page.locator('[data-race-filter="all"]')).toContainText(l.allLabel)
      await expect(page.locator('[data-race-filter="all"] .kaos-qe-filter-count')).toHaveText('341')
    }

    // Reset locale to pt-BR
    await page.evaluate(() => {
      window.localStorage.setItem('kaos.preferences.language', 'pt-BR')
      window.localStorage.setItem('kaos-atlas:locale:v1', 'pt-BR')
    })

    // Offline fallback still serves all 341 quests with race-specific counts (Dwarf=18)
    await context.route('**/api/v1/interlude/quests**', (route) => route.abort())
    await page.goto('/quests', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('quests-unified-table')).toBeVisible({ timeout: 10000 })
    await expect(page.locator('[data-race-filter="all"] .kaos-qe-filter-count')).toHaveText('341')
    await expect(page.locator('[data-race-filter="dwarf"] .kaos-qe-filter-count')).toHaveText('18')
    await context.unroute('**/api/v1/interlude/quests**')

    // Mobile viewport (390x844) without horizontal page overflow
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/quests', { waitUntil: 'networkidle' })
    await expect(page.getByTestId('quests-race-filter-strip')).toBeVisible()
    await expect(page.getByTestId('quests-classification-legend')).toHaveCount(0)
    const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2)
    expect(mobileOverflow).toBe(false)
  })
})
