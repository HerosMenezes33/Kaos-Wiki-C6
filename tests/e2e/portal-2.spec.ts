import { expect, test } from '@playwright/test'

test.describe('Portal 2 · apresentação experimental', () => {
  test.use({ reducedMotion: 'reduce' })

  test('preserva o portal, abre ferramentas e navega com o teclado', async ({ page }) => {
    await page.goto('/portal')
    await expect(page.locator('.p2')).toHaveCount(0)
    await page.locator('.intent-nav a[href="/portal-2"]').click()
    const portal = page.locator('.p2')
    await expect(portal.locator('.p2-index > section')).toHaveCount(5)
    await portal.getByRole('button', { name: 'Craft Workshop', exact: true }).click()
    await expect(portal.locator('.p2-stage a')).toHaveAttribute('href', '/workshop')
    await portal.locator('.p2-shot').click()
    await expect(portal.getByRole('dialog')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(portal.getByRole('dialog')).toHaveCount(0)
    await portal.locator('.p2-hero input').fill('Arcana Mace')
    await expect(portal.locator('.p2-hits a').first()).toHaveAttribute('href', '/items/6579')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/items\/6579$/)
    await page.goBack()
    await portal.locator('.p2-return').click()
    await expect(page).toHaveURL(/\/portal$/)
  })

  test('atalhos contextuais abrem o mapa e a categoria selecionada', async ({ page }) => {
    await page.goto('/portal-2')
    await page.getByRole('button', { name: 'Cruma Tower' }).click()
    await expect(page.locator('.p2-world img')).toHaveAttribute('src', /cruma-tower\.webp$/)
    await page.locator('.p2-place a').click()
    await expect(page).toHaveURL(/\/map\/cruma-tower$/)
    await expect(page.locator('main')).toContainText('Cruma Tower')
    await page.goBack()
    await page.locator('.p2 a[href="/encyclopedia/armors"]').click()
    await expect(page.locator('.kaos-enc-workspace')).toHaveAttribute('aria-label', /Armaduras|Armors|Броня/)
  })

  test('idiomas, temas e largura móvel sem conexões externas', async ({ page, baseURL }) => {
    const external: string[] = []
    await page.route('**/*', route => {
      const url = new URL(route.request().url())
      if (url.origin === new URL(baseURL!).origin || url.protocol === 'data:') return route.continue()
      external.push(url.hostname)
      return route.abort()
    })
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/portal-2')
    const intro = page.locator('.p2-hero p')
    const phrases = new Set<string>()
    for (const locale of ['pt-BR', 'en-US', 'ru-RU', 'es-ES']) {
      await page.getByTestId('kaos-lang-trigger').click()
      await page.locator('[data-lang-option="' + locale + '"]').click()
      await expect(page.locator('html')).toHaveAttribute('lang', locale)
      phrases.add(await intro.innerText())
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
    }
    expect(phrases.size).toBe(4)
    await page.locator('.kaos-theme-toggle').click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    await page.locator('.p2-news').scrollIntoViewIfNeeded()
    await expect.poll(() => page.locator('.p2-news img').evaluateAll(images =>
      images.every(img => (img as HTMLImageElement).naturalWidth > 0))).toBe(true)
    expect(external).toEqual([])
  })
})

