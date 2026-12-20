import { expect, test } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

const EVIDENCE_DIR = process.env.KAOS_VISUAL_EVIDENCE_DIR
  ? path.resolve(process.env.KAOS_VISUAL_EVIDENCE_DIR)
  : path.resolve('test-results', 'visual-identity')

const ROUTES = [
  { path: '/', slug: 'portal-v2', hero: '[data-testid="portal2-scenic-hero"]' },
  { path: '/skills', slug: 'skills', hero: '[data-testid="skills-scenic-hero"]' },
  { path: '/quests', slug: 'quests', hero: '[data-testid="quests-scenic-hero"]' },
  { path: '/sets', slug: 'armor-sets', hero: '[data-testid="sets-scenic-hero"]' },
  { path: '/special-abilities', slug: 'special-abilities', hero: '[data-testid="wsa-scenic-hero"]' },
  { path: '/luxury', slug: 'luxury-shop', hero: '[data-testid="luxury-scenic-hero"]' },
  { path: '/encyclopedia', slug: 'encyclopedia', hero: '[data-testid="encyclopedia-scenic-hero"]' },
]

test.describe('KAOS Wiki visual identity V1.2', () => {
  test.beforeAll(() => fs.mkdirSync(EVIDENCE_DIR, { recursive: true }))

  for (const route of ROUTES) {
    test(`${route.slug}: banner real e responsividade`, async ({ page }) => {
      test.setTimeout(45_000)
      await page.setViewportSize({ width: 1920, height: 1080 })
      await page.goto(route.path, { waitUntil: 'domcontentloaded' })
      const hero = page.locator(route.hero).first()
      await expect(hero, `${route.path}: hero real visível`).toBeVisible()

      const audit = await hero.evaluate(async (element) => {
        const target = element.querySelector<HTMLElement>('.kaos-scenic-hero-bg') ?? (element as HTMLElement)
        const bg = getComputedStyle(target).backgroundImage
        const match = bg.match(/url\(["']?(.*?)["']?\)/)
        const source = match?.[1] ?? ''
        let loaded = false
        if (source) {
          loaded = await new Promise<boolean>((resolve) => {
            const image = new Image()
            image.onload = () => resolve(image.naturalWidth > 0 && image.naturalHeight > 0)
            image.onerror = () => resolve(false)
            image.src = source
          })
        }
        const rect = element.getBoundingClientRect()
        return {
          source,
          loaded,
          width: rect.width,
          height: rect.height,
          overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        }
      })

      expect(audit.source, `${route.path}: banner deve ser uma imagem real`).toContain('/assets/hero-banners/')
      expect(audit.loaded, `${route.path}: banner carregado e nítido`).toBe(true)
      expect(audit.width, `${route.path}: banner com largura utilizável`).toBeGreaterThan(900)
      expect(audit.height, `${route.path}: banner com altura utilizável`).toBeGreaterThan(160)
      expect(audit.overflow, `${route.path}: sem overflow horizontal`).toBe(false)

      await page.screenshot({ path: path.join(EVIDENCE_DIR, `${route.slug}-1920x1080.png`), fullPage: false })
      await page.setViewportSize({ width: 390, height: 844 })
      await expect(page.getByTestId('kaos-lang-trigger')).toBeVisible()
      await expect(page.locator('.kaos-theme-toggle')).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
      await page.screenshot({ path: path.join(EVIDENCE_DIR, `${route.slug}-390x844.png`), fullPage: false })
    })
  }

  test('favicon oficial está publicado e cache-busted', async ({ page, request }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    const iconHref = await page.locator('link[rel="icon"][sizes="32x32"]').getAttribute('href')
    expect(iconHref).toContain('/assets/brand/kaos-wiki/favicons/favicon-32x32.png?v=kaosii2')
    const favicon = await request.get(iconHref!)
    expect(favicon.ok()).toBe(true)
    expect(favicon.headers()['content-type']).toContain('image/png')
  })
})
