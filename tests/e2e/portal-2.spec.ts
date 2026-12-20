import { revealGlobalNavigation } from './navigation-helpers'
import { expect, test } from '@playwright/test'

test.describe('Portal oficial e navegação global', () => {
  test.use({ reducedMotion: 'reduce' })

  test('publica o Portal V2 em / e canonicaliza os aliases', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByTestId('portal-v2-root')).toBeVisible()
    await expect(page.locator('[data-global-navigation="v2"]')).toBeVisible()
    await expect(page.locator('.kaos-site-brand')).toHaveAttribute('href', '/')
    await expect(page.locator('.kaos-site-header')).not.toContainText('Clan Tools')

    await page.goto('/portal')
    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByTestId('portal-v2-root')).toBeVisible()
    await page.goto('/portal-2')
    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByTestId('portal-v2-root')).toBeVisible()

    await page.goto('/wiki')
    await expect(page).toHaveURL(/\/wiki$/)
    await expect(page.getByTestId('portal-v2-root')).toHaveCount(0)
    await expect(page.getByTestId('portal-scenic-hero')).toBeVisible()
  })

  test('mantém um único dropdown e fecha por ESC, clique externo e seleção', async ({ page }) => {
    await page.goto('/')
    const header = page.locator('[data-global-navigation="v2"]')
    await expect(header).toBeVisible()
    const mobileToggle = header.locator('.kaos-mobile-nav-toggle')
    const isMobile = await mobileToggle.isVisible()
    await revealGlobalNavigation(page)
    const nav = page.locator('#kaos-global-navigation')
    const wiki = nav.getByRole('button', { name: /Wiki/ })
    const tools = nav.getByRole('button', { name: /Ferramentas/ })

    await wiki.click()
    await expect(page.locator('.kaos-dropdown-menu')).toHaveCount(1)
    await tools.click()
    await expect(page.locator('.kaos-dropdown-menu')).toHaveCount(1)
    await expect(tools).toHaveAttribute('aria-expanded', 'true')
    await page.keyboard.press('Escape')
    await expect(page.locator('.kaos-dropdown-menu')).toHaveCount(0)
    if (!isMobile) await expect(tools).toBeFocused()

    await revealGlobalNavigation(page)
    await wiki.click()
    if (isMobile) await mobileToggle.click()
    else await page.locator('main').click({ position: { x: 10, y: 10 } })
    await expect(page.locator('.kaos-dropdown-menu')).toHaveCount(0)
    await revealGlobalNavigation(page)
    await tools.click()
    await page.getByRole('menuitem', { name: /Recipes Crafter/ }).click()
    await expect(page).toHaveURL(/\/side$/)
  })

  test('abre Login existente e troca para o perfil autenticado com logout', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Login' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expect(page.getByRole('dialog')).toContainText(/Google|Discord/)

    await page.route('**/api/auth/me', route => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        authenticated: true,
        user: {
          id: 'e2e-user', publicNickname: 'Aden Knight', displayName: 'Aden Knight',
          emailPrivate: 'private@example.test', avatarUrl: '', serverName: 'Bartz',
          mainClass: 'Paladin', language: 'pt', notifications: {}, permissions: [],
          createdAt: '2026-12-19T00:00:00.000Z', lastLoginAt: '2026-12-19T00:00:00.000Z',
        },
      }),
    }))
    await page.route('**/api/auth/google/logout', route => route.fulfill({ status: 204, body: '' }))
    await page.reload()

    const profile = page.getByRole('button', { name: 'Menu do perfil' })
    await expect(profile).toBeVisible()
    await profile.click()
    for (const item of ['Meu perfil', 'Meu plano', 'Membros', 'Configurações', 'Sair']) {
      await expect(page.getByRole('menuitem', { name: new RegExp(item) })).toBeVisible()
    }
    await page.getByRole('menuitem', { name: /Sair/ }).click()
    await expect(page.getByRole('button', { name: 'Login' })).toBeVisible()
  })

  test('preserva tema, quatro idiomas e navegação móvel sem overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/')
    await expect(page.getByRole('button', { name: /Abrir navegação/ })).toBeVisible()
    await page.getByRole('button', { name: /Abrir navegação/ }).click()
    await expect(page.locator('#kaos-global-navigation')).toHaveClass(/is-mobile-open/)

    for (const locale of ['pt-BR', 'en-US', 'ru-RU', 'es-ES']) {
      await page.getByTestId('kaos-lang-trigger').click()
      await page.locator(`[data-lang-option="${locale}"]`).click()
      await expect(page.locator('html')).toHaveAttribute('lang', locale)
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    }

    await page.locator('.kaos-theme-toggle').click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    await expect(page.getByRole('button', { name: /Login|Войти/ })).toBeVisible()
  })

  test('não corta o cabeçalho nos viewports oficiais', async ({ page }) => {
    const viewports = [
      { width: 390, height: 844 },
      { width: 768, height: 1024 },
      { width: 1366, height: 768 },
      { width: 1920, height: 1080 },
      { width: 2560, height: 1440 },
      { width: 3840, height: 2160 },
    ]
    for (const viewport of viewports) {
      await page.setViewportSize(viewport)
      await page.goto('/')
      await expect(page.getByTestId('portal-v2-root')).toBeVisible()
      await expect(page.locator('.kaos-site-brand')).toBeVisible()
      await expect(page.locator('.kaos-theme-toggle')).toBeVisible()
      await expect(page.getByRole('button', { name: 'Login' })).toBeVisible()
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width)
    }
  })
})
