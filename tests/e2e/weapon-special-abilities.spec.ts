import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test.describe('KAOS — Weapon Special Abilities C6 & Item Relationship Engine', () => {
  test('catálogo de 161 armas e 460 SAs C6, busca Acumen, filtros combinados, pop-up SA + Item Relationship Engine e Dual Swords +4 (0 axe)', async ({
    page,
  }) => {
    test.setTimeout(60_000)
    const consoleErrors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text())
    })

    await page.goto('/portal')
    // P0.02: Weapon Special Abilities deve estar no menu Wiki e NÃO duplicado em Conhecimento
    await page.getByRole('banner').getByRole('button', { name: 'Conhecimento' }).click()
    await expect(page.getByRole('menuitem', { name: /Weapon Special Abilities/ })).toHaveCount(0)
    await page.getByRole('banner').getByRole('button', { name: /Wiki/ }).click()
    await page.getByRole('menuitem', { name: /Weapon Special Abilities/ }).click()
    await expect(page).toHaveURL(/\/special-abilities$/)
    await expect(page.getByRole('heading', { name: 'WEAPON SPECIAL ABILITIES' })).toBeVisible()
    await expect(page.getByText('161/161 armas')).toBeVisible()
    // P0.08/P0.09: Painel de Grades usa GradeBadge compartilhado (S/A/B/C), sem usar cristais de crafting como Grade
    await expect(page.locator('.kaos-sets-grades-panel .kaos-grade-badge')).toHaveCount(4)

    // Busca por "Acumen"
    await page.locator('#kaos-wsa-hero-search').fill('Acumen')
    await expect(page.locator('table.kaos-wsa-table tbody tr').first()).toBeVisible()
    await expect(page.locator('table.kaos-wsa-table')).toContainText('Arcana Mace')

    // Abre pop-up interativo SA + Item Relationship Engine (Recipe -> Craft -> Arma Base -> Ramificações SA)
    await page
      .locator('table.kaos-wsa-table tr', { hasText: 'Arcana Mace' })
      .getByRole('button', { name: /Acumen/ })
      .click()
    const wsaDialog = page.locator('dialog.kaos-wsa-dialog[open]')
    await expect(wsaDialog).toBeVisible()
    await expect(wsaDialog.locator('[data-standard="KAOS-Item-Relationship-Standard"]')).toBeVisible()
    await expect(wsaDialog).toContainText('Planejamento Integrado')
    await expect(wsaDialog.getByRole('button', { name: 'Quest #350 Enhance Your Weapon' })).toBeVisible()
    await wsaDialog.getByRole('button', { name: 'Fechar' }).click()
    await expect(wsaDialog).toHaveCount(0)

    // Limpa busca e testa categoria Dual Swords (+4)
    await page.getByRole('button', { name: 'Limpar filtros' }).click()
    await expect(page.getByText('161/161 armas')).toBeVisible()
    await page.locator('.kaos-sets-cat-panel').getByRole('button', { name: /Dual/ }).first().click()
    await expect(page.locator('table.kaos-wsa-table')).toContainText('+4 Dual')

    // Zero overflow horizontal, zero console errors, zero axe violations
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      await page.evaluate(() => window.innerWidth),
    )
    expect(consoleErrors).toEqual([])
    const a11y = await new AxeBuilder({ page }).analyze()
    expect(a11y.violations).toEqual([])
  })
})
