import { expect, test } from '@playwright/test'

test.describe('KAOS P0/P1 Visual & Navigation Standards (Interlude C6)', () => {
  test('Portal: 12 capas L2Servera (.webp + aden-interlude.jpg) carregadas e menu Wiki com Weapon SA + Itens & Monstros — Enciclopédia C6 sem duplicação', async ({
    page,
  }) => {
    test.setTimeout(60_000)
    const consoleErrors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text())
    })

    await page.goto('/portal', { waitUntil: 'networkidle' })

    // P0.01: 12 capas do Portal carregadas (11 .webp do L2Servera + 1 aden-interlude.jpg)
    const coverLocators = page.locator('.portal-cards-grid .portal-card-media img')
    const coverCount = await coverLocators.count()
    expect(coverCount).toBe(12)
    const covers: Array<{ src: string; complete: boolean; naturalWidth: number; naturalHeight: number }> = []
    for (let i = 0; i < coverCount; i++) {
      const imgLoc = coverLocators.nth(i)
      await imgLoc.scrollIntoViewIfNeeded()
      await expect
        .poll(() => imgLoc.evaluate((el) => (el as HTMLImageElement).complete && (el as HTMLImageElement).naturalWidth > 0), {
          timeout: 8000,
        })
        .toBe(true)
      covers.push(
        await imgLoc.evaluate((el) => {
          const img = el as HTMLImageElement
          return {
            src: img.getAttribute('src') ?? '',
            complete: img.complete,
            naturalWidth: img.naturalWidth,
            naturalHeight: img.naturalHeight,
          }
        }),
      )
    }
    for (const c of covers) {
      expect(c.complete, `Imagem não concluiu carregamento: ${c.src}`).toBe(true)
      expect(c.naturalWidth, `Imagem quebrada no Portal: ${c.src}`).toBeGreaterThan(0)
    }
    const webpCount = covers.filter((c) => c.src.includes('/assets/portal-covers/') && c.src.endsWith('.webp')).length
    const mapCount = covers.filter((c) => c.src.includes('/assets/maps/aden-interlude.jpg')).length
    expect(webpCount).toBe(11)
    expect(mapCount).toBe(1)

    // P0.02 + P0.03: Menu Wiki com Weapon Special Abilities e Itens & Monstros — Enciclopédia C6; zero duplicação em Conhecimento
    const header = page.getByRole('banner')
    await header.getByRole('button', { name: 'Conhecimento' }).click()
    await expect(header.getByRole('menuitem', { name: /Weapon Special Abilities/ })).toHaveCount(0)
    await page.keyboard.press('Escape')

    const wikiBtn = header.getByRole('button', { name: /Wiki/ })
    await wikiBtn.click()
    await expect(header.getByRole('menuitem', { name: /Itens & Monstros — Enciclopédia C6/ })).toBeVisible()
    await expect(header.getByRole('menuitem', { name: /Weapon Special Abilities/ })).toBeVisible()
    await page.keyboard.press('Escape')

    // Verifica nomenclatura da Enciclopédia nos 4 idiomas no menu Wiki
    const langCases: Array<{ btn: string; expected: RegExp }> = [
      { btn: 'English (UK)', expected: /Items & Monsters — Encyclopedia C6/ },
      { btn: 'Русский (Россия)', expected: /Предметы и Монстры — Энциклопедия C6/ },
      { btn: 'Español (España)', expected: /Objetos y Monstruos — Enciclopedia C6/ },
      { btn: 'Português (Brasil)', expected: /Itens & Monstros — Enciclopédia C6/ },
    ]
    for (const lc of langCases) {
      await header.getByRole('button', { name: lc.btn }).click()
      await wikiBtn.click()
      await expect(header.getByRole('menuitem', { name: lc.expected })).toBeVisible()
      await page.keyboard.press('Escape')
    }

    expect(consoleErrors).toEqual([])
  })

  test('Enciclopédia C6: 4 ícones semânticos de categoria, 6 ícones de Grade sem letra externa redundante, 4 idiomas e temas Dark/Light', async ({
    page,
  }) => {
    test.setTimeout(60_000)
    const consoleErrors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text())
    })

    await page.goto('/encyclopedia', { waitUntil: 'networkidle' })
    await expect(page.getByRole('heading', { name: /Itens & Monstros — Enciclopédia C6/ })).toBeVisible()

    // P0.04: 4 ícones semânticos de categoria carregados (sem cristal de crafting nem Adena)
    const catIcons = await page.locator('.kaos-enc-nav-row .kaos-sets-cat-icon img').evaluateAll((imgs) =>
      imgs.map((el) => {
        const img = el as HTMLImageElement
        return {
          src: img.getAttribute('src') ?? '',
          complete: img.complete,
          naturalWidth: img.naturalWidth,
        }
      }),
    )
    expect(catIcons.length).toBe(4)
    for (const ic of catIcons) {
      expect(ic.complete && ic.naturalWidth > 0, `Ícone de categoria quebrado: ${ic.src}`).toBe(true)
      expect(ic.src).not.toMatch(/etc_crystal_|adena/i)
    }

    // P0.05/P0.06/P0.07: 6 ícones de Grade carregados sem letra visível redundante fora do ícone (.kaos-grade-badge-text ausente)
    const gradeBadges = page.locator('.kaos-enc-grade-grid .kaos-grade-badge')
    await expect(gradeBadges).toHaveCount(6)
    await expect(page.locator('.kaos-enc-grade-grid .kaos-grade-badge .kaos-grade-badge-text')).toHaveCount(0)

    const gradeImgs = await page.locator('.kaos-enc-grade-grid .kaos-grade-badge img.kaos-grade-icon-img').evaluateAll((imgs) =>
      imgs.map((el) => {
        const img = el as HTMLImageElement
        return {
          src: img.getAttribute('src') ?? '',
          complete: img.complete,
          naturalWidth: img.naturalWidth,
        }
      }),
    )
    expect(gradeImgs.length).toBe(6)
    const expectedGrades = new Set(['grade-s.png', 'grade-a.png', 'grade-b.png', 'grade-c.png', 'grade-d.png', 'grade-ng.png'])
    for (const g of gradeImgs) {
      expect(g.complete && g.naturalWidth > 0, `Ícone de Grade quebrado: ${g.src}`).toBe(true)
      expect(g.src).toMatch(/^\/assets\/grades\/grade-(ng|d|c|b|a|s)\.png$/)
      expectedGrades.delete(g.src.split('/').pop() ?? '')
    }
    expect(expectedGrades.size).toBe(0)

    // Troca entre PT / EN / RU / ES e Dark / Light sem erros
    const header = page.getByRole('banner')
    for (const langBtn of ['English (UK)', 'Русский (Россия)', 'Español (España)', 'Português (Brasil)']) {
      await header.getByRole('button', { name: langBtn }).click()
      await expect(page.locator('.kaos-enc-nav-row')).toHaveCount(4)
    }

    await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'))
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'))
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

    expect(consoleErrors).toEqual([])
  })

  test('Armor Sets e Weapon SA: painéis de Grade com GradeBadge (sem cristais 1458-1462) e Soul Crystals íntegros sem 4662', async ({
    page,
  }) => {
    test.setTimeout(60_000)
    const consoleErrors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text())
    })

    // P0.08: Armor Sets Grade panel usa GradeBadge (sem cristais de crafting)
    await page.goto('/sets', { waitUntil: 'networkidle' })
    const setsGradeImgs = await page.locator('.kaos-sets-grades-panel .kaos-grade-badge img.kaos-grade-icon-img').evaluateAll((imgs) =>
      imgs.map((el) => {
        const img = el as HTMLImageElement
        return { src: img.getAttribute('src') ?? '', complete: img.complete, naturalWidth: img.naturalWidth }
      }),
    )
    expect(setsGradeImgs.length).toBeGreaterThanOrEqual(5)
    for (const img of setsGradeImgs) {
      expect(img.complete && img.naturalWidth > 0, `GradeBadge quebrado em /sets: ${img.src}`).toBe(true)
      expect(img.src).toMatch(/^\/assets\/grades\/grade-(ng|d|c|b|a|s)\.png$/)
    }
    const setsCrystalInGradePanel = await page.locator('.kaos-sets-grades-panel img[src*="etc_crystal_"]').count()
    expect(setsCrystalInGradePanel).toBe(0)

    // P0.08 + P0.09: Weapon Special Abilities Grade panel usa GradeBadge + colunas Soul Crystal sem 4662 nem cristais de crafting
    await page.goto('/special-abilities', { waitUntil: 'networkidle' })
    const wsaGradeImgs = await page.locator('.kaos-sets-grades-panel .kaos-grade-badge img.kaos-grade-icon-img').evaluateAll((imgs) =>
      imgs.map((el) => {
        const img = el as HTMLImageElement
        return { src: img.getAttribute('src') ?? '', complete: img.complete, naturalWidth: img.naturalWidth }
      }),
    )
    expect(wsaGradeImgs.length).toBe(4)
    for (const img of wsaGradeImgs) {
      expect(img.complete && img.naturalWidth > 0, `GradeBadge quebrado em /special-abilities: ${img.src}`).toBe(true)
      expect(img.src).toMatch(/^\/assets\/grades\/grade-(s|a|b|c)\.png$/)
    }
    expect(await page.locator('.kaos-sets-grades-panel img[src*="etc_crystal_"]').count()).toBe(0)

    // Colunas Red/Green/Blue Soul Crystal presentes e com ícones carregados
    await expect(page.locator('table.kaos-wsa-table thead')).toContainText('Red Soul Crystal')
    await expect(page.locator('table.kaos-wsa-table thead')).toContainText('Green Soul Crystal')
    await expect(page.locator('table.kaos-wsa-table thead')).toContainText('Blue Soul Crystal')

    // Abre Arcana Mace -> Acumen e valida link canônico de Red Soul Crystal Stage 13 (#5908), jamais #4662 ou #1458-#1462
    await page.locator('#kaos-wsa-hero-search').fill('Arcana Mace')
    await page.locator('table.kaos-wsa-table tr', { hasText: 'Arcana Mace' }).getByRole('button', { name: /Acumen/ }).click()
    const wsaDialog = page.locator('dialog.kaos-wsa-dialog[open]')
    await expect(wsaDialog).toBeVisible()
    const soulCrystalLink = wsaDialog.locator('a', { hasText: /Red Soul Crystal — Stage 13/ })
    await expect(soulCrystalLink).toHaveAttribute('href', /\/items\/5908$/)
    await expect(wsaDialog.locator('a[href*="/items/4662"]')).toHaveCount(0)
    await expect(wsaDialog.locator('a[href*="/items/1460"]')).toHaveCount(0)

    expect(consoleErrors).toEqual([])
  })
})
