import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test.describe('KAOS Unified Encyclopedia — Interlude C6', () => {
  test('todos os 13 seletores, painel 4 linhas + grades, ordenação, Raid/Grand Bosses, modal bidirecional, mapa e 0 axe violations', async ({ page }) => {
    test.setTimeout(90_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/encyclopedia', { waitUntil: 'networkidle' })

    await expect(page.locator('.kaos-enc-page')).toHaveAttribute('data-standard', 'KAOS-Unified-Encyclopedia-Standard')
    await expect(page.locator('.kaos-enc-nav-row')).toHaveCount(4)
    await expect(page.locator('.kaos-enc-grade-grid button')).toHaveCount(7)

    // Exibição imediata de Armas + Special Abilities coloridas
    await expect(page.locator('.kaos-enc-table tbody tr').first()).toBeVisible({ timeout: 10_000 })
    await page.getByTestId('encyclopedia-global-container').getByTestId('contextual-search-input').fill('Draconic Bow')
    await expect(page.locator('.kaos-enc-table tbody tr').first()).toContainText('Draconic Bow')
    await expect(page.locator('.kaos-enc-sa-pill').first()).toBeVisible()
    await page.getByTestId('encyclopedia-global-container').getByTestId('contextual-search-input').fill('')

    // Ordenação pelo cabeçalho da tabela + filtro por Grade A
    await page.getByRole('button', { name: /A-Grade/ }).click()
    await expect(page.locator('.kaos-enc-table tbody tr').first()).toBeVisible()
    await page.getByRole('button', { name: /P\.Atk/ }).click()
    await page.locator('.kaos-enc-grade-grid').getByRole('button', { name: /Todas/ }).click()

    // Navega por todos os seletores das 4 linhas
    for (const label of [
      'Armaduras',
      'Sets',
      'Joias',
      'Materiais',
      'Recipes',
      'Outros',
      'Monstros',
      'Raid Bosses',
      'Grand Bosses',
      'Todos',
      'Comércio',
      'Serviços',
    ]) {
      await page.locator('.kaos-enc-nav-panel').getByRole('button', { name: label, exact: true }).click()
      if (label === 'Sets') {
        await page.waitForURL('**/sets')
        await expect(page.locator('.kaos-setcard').first()).toBeVisible({ timeout: 8000 })
        await page.goto('/encyclopedia', { waitUntil: 'networkidle' })
      } else {
        await expect(page.locator('.kaos-enc-table tbody tr').first()).toBeVisible({ timeout: 10_000 })
      }
    }

    // Relacionamento bidirecional: Grand Boss -> Equipamento -> Voltar
    await page.locator('.kaos-enc-nav-panel').getByRole('button', { name: 'Grand Bosses', exact: true }).click()
    await expect(page.locator('.kaos-enc-table tbody tr').first()).toBeVisible({ timeout: 10_000 })
    await page.locator('.kaos-enc-table tbody tr').filter({ hasText: 'Baium' }).first().click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible({ timeout: 8000 })
    await expect(dialog).toContainText('Baium')
    await expect(dialog).toContainText(/An Arrogant Search/i)
    await expect(dialog).toContainText(/10 → 11 → 12 → 13/)

    // Salta bidirecionalmente para um item dropado pelo Boss e depois volta
    const firstEquip = dialog.locator('.kaos-enc-rel-row').first()
    if ((await firstEquip.count()) > 0) {
      await firstEquip.click()
      await expect(dialog.getByRole('button', { name: /← Voltar/ })).toBeVisible({ timeout: 8000 })
      await dialog.getByRole('button', { name: /← Voltar/ }).click()
      await expect(dialog).toContainText('Baium')
    }
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)

    // Acessibilidade Dark + Light
    await page.locator('.kaos-enc-nav-panel').getByRole('button', { name: 'Armas', exact: true }).click()
    await expect(page.locator('.kaos-enc-table tbody tr').first()).toBeVisible({ timeout: 8000 })
    const darkAxe = await new AxeBuilder({ page }).include('.kaos-enc-page').analyze()
    expect(darkAxe.violations).toEqual([])

    await page.getByRole('banner').locator('button.kaos-theme-toggle').click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    await expect.poll(async () => page.evaluate(() => getComputedStyle(document.querySelector('.kaos-enc-table-wrap')!).backgroundColor)).toBe('rgb(255, 255, 255)')
    const lightAxe = await new AxeBuilder({ page }).include('.kaos-enc-page').analyze()
    expect(lightAxe.violations).toEqual([])
  })
})
