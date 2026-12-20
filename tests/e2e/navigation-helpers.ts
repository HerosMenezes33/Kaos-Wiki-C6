import { expect, type Page } from '@playwright/test'

const localeByLabel: Readonly<Record<string, string>> = {
  'English (UK)': 'en-US',
  'Português (Brasil)': 'pt-BR',
  'Русский (Россия)': 'ru-RU',
  'Español (España)': 'es-ES',
  EN: 'en-US',
  PT: 'pt-BR',
  RU: 'ru-RU',
  ES: 'es-ES',
}

export async function selectLocale(page: Page, label: string) {
  const locale = localeByLabel[label] ?? label
  const trigger = page.getByTestId('kaos-lang-trigger')
  if (await trigger.getAttribute('aria-expanded') !== 'true') {
    await trigger.click()
  }
  await page.getByRole('listbox').locator(`[data-lang-option="${locale}"]`).click()
  await expect(page.locator('html')).toHaveAttribute('lang', locale)
}

export async function revealGlobalNavigation(page: Page) {
  const toggle = page.locator('.kaos-mobile-nav-toggle')
  if (await toggle.isVisible() && await toggle.getAttribute('aria-expanded') !== 'true') {
    await toggle.click()
  }
}
