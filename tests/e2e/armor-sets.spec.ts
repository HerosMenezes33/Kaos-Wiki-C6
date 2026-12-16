import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test.describe('KAOS Atlas — Armor Sets C6 (UI/UX, Integridade de Dados & Integração)', () => {
  test('catálogo completo de 51 sets, Hero contextual (Heavy/Light/Robe), GlobalFilterButton, integridade C6, 6 abas, Craft Planner e Comparador sob demanda (0 axe)', async ({
    page,
  }) => {
    test.setTimeout(60_000)
    const consoleErrors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text())
    })

    await page.goto('/sets')
    await expect(page.getByRole('heading', { name: 'ARMOR SETS C6' })).toBeVisible()
    await expect(page.getByText('51/51 sets')).toBeVisible()

    // Painel Armor Sets (65%) + Painel Armor Grades (35%, 2x3, mesma altura) no Hero Header
    const catPanel = page.locator('.kaos-sets-cat-panel')
    const gradesPanel = page.locator('.kaos-sets-grades-panel')
    await expect(catPanel).toBeVisible()
    await expect(gradesPanel).toBeVisible()

    // Combinação Heavy + S-Grade sincronizada com catálogo e contadores dinâmicos
    await catPanel.getByRole('button', { name: /Heavy Armor Sets/ }).click()
    await expect(page.getByText('16/51 sets')).toBeVisible()
    await gradesPanel.getByRole('button', { name: /S-Grade/ }).click()
    await expect(page.getByText('1/51 sets')).toBeVisible()
    await expect(page.locator('article.kaos-setcard', { hasText: 'Imperial Crusader Heavy Armor Set' })).toBeVisible()
    await page.getByRole('button', { name: 'Limpar filtros' }).click()
    await expect(page.getByText('51/51 sets')).toBeVisible()

    // Robe Armor Sets -> Karmian Set sem número solto "366"
    await catPanel.getByRole('button', { name: /Robe Armor Sets/ }).click()
    await expect(page.getByText('17/51 sets')).toBeVisible()
    const karmianCard = page.locator('article.kaos-setcard', { hasText: 'Karmian Set' })
    await expect(karmianCard).toBeVisible()
    await expect(karmianCard.locator('.kaos-bonus-line.is-primary .kaos-bonus-values')).not.toHaveText(/^\s*366\s*$/)

    // Limpar filtros + testar filtro C-Grade no painel Armor Grades + Chain Mail Set corrigido
    await page.getByRole('button', { name: 'Limpar filtros' }).click()
    await expect(page.getByText('51/51 sets')).toBeVisible()
    await gradesPanel.getByRole('button', { name: /C-Grade/ }).click()
    const chainCard = page.locator('article.kaos-setcard', { hasText: 'Chain Mail Set' })
    await expect(chainCard).toBeVisible()
    await expect(chainCard).toContainText('Chain Hood')
    await expect(chainCard).toContainText('Cabeça')
    await expect(chainCard).toContainText('242')

    // Filtros complementares expansíveis
    await page.getByRole('button', { name: 'Filtros complementares' }).click()
    await expect(page.getByRole('button', { name: /Fabricáveis/ })).toBeVisible()
    await page.getByRole('button', { name: 'Limpar filtros' }).click()

    // Ampliar imagem representativa do conjunto em pop-up (KAOS Image Quality Standard)
    const icCard = page.locator('article.kaos-setcard', { hasText: 'Imperial Crusader Heavy Armor Set' })
    await icCard.locator('.kaos-setcard-cover').click()
    const zoomDialog = page.locator('dialog.kaos-zoom-dialog[open]')
    await expect(zoomDialog).toBeVisible()
    await expect(zoomDialog).toContainText('Imperial Crusader Heavy Armor Set')
    await zoomDialog.getByRole('button', { name: 'Fechar' }).click()
    await expect(zoomDialog).toHaveCount(0)

    // Abrir pop-up interativo da receita individual pelo ícone de receita na linha do equipamento
    const firstRecipeBtn = icCard.locator('.kaos-piece-recipe-btn').first()
    await expect(firstRecipeBtn).toBeVisible()
    await firstRecipeBtn.click()
    const recipeDialog = page.locator('dialog.kaos-recipe-dialog[open]')
    await expect(recipeDialog).toBeVisible()
    await expect(recipeDialog.getByText(/Materiais necessários/)).toBeVisible()
    await expect(recipeDialog.getByRole('button', { name: 'Abrir no Recipes Crafter' })).toBeVisible()
    await expect(recipeDialog.getByRole('button', { name: 'Drop/Spoil no Smart Farm' })).toBeVisible()
    await recipeDialog.getByRole('button', { name: 'Fechar' }).click()
    await expect(recipeDialog).toHaveCount(0)

    // Abrir detalhes de Imperial Crusader (página individual + 6 abas)
    await icCard.getByRole('button', { name: 'Ver detalhes' }).click()
    await expect(page).toHaveURL(/\/sets\/imperial-crusader-heavy-armor-set$/)
    await expect(page.getByRole('heading', { name: 'Imperial Crusader Heavy Armor Set' })).toBeVisible()
    await expect(page.getByText('Detalhes Técnicos & Proveniência (IDs oficiais C6)')).toBeVisible()

    // Aba Equipamentos (slots + persistência)
    await page.getByRole('tab', { name: 'Equipamentos' }).click()
    await expect(page.locator('.kaos-equip-slot').first()).toBeVisible()

    // Aba Recipes & Craft (Planejar Craft do Set)
    await page.getByRole('tab', { name: 'Recipes & Craft' }).click()
    await expect(page.getByRole('heading', { name: 'Planejar Craft do Set' })).toBeVisible()
    await expect(page.getByText(/Materiais Consolidados/)).toBeVisible()

    // Aba Enchant
    await page.getByRole('tab', { name: 'Enchant' }).click()
    await expect(page.getByText(/P\.Def Base \(peças obrigatórias\)/)).toBeVisible()

    // Aba Comparador (sob demanda)
    await page.getByRole('tab', { name: 'Comparador' }).click()
    await expect(page.getByRole('heading', { name: 'Comparador de Conjuntos' })).toBeVisible()

    // Aba Farm & Obtenção + Mapa em pop-up
    await page.getByRole('tab', { name: 'Farm & Obtenção' }).click()
    await expect(page.getByRole('heading', { name: /Monstros de Drop & Spoil/ })).toBeVisible()
    await page.getByRole('button', { name: 'Mapa em pop-up' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.keyboard.press('Escape')

    // 4 idiomas (EN -> PT) e Tema Claro -> Escuro
    await page.getByRole('banner').getByRole('button', { name: 'English (UK)' }).click()
    await expect(page.getByRole('tab', { name: 'Overview' })).toBeVisible()
    await page.getByRole('banner').getByRole('button', { name: 'Português (Brasil)' }).click()

    const themeBtn = page.getByRole('banner').getByRole('button', { name: /Alternar tema/ })
    await themeBtn.click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    await themeBtn.click()
    await themeBtn.click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await page.waitForTimeout(220)

    // Zero overflow horizontal, zero console errors, zero axe violations
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      await page.evaluate(() => window.innerWidth),
    )
    expect(consoleErrors).toEqual([])
    const a11y = await new AxeBuilder({ page }).analyze()
    expect(a11y.violations).toEqual([])
  })
})
