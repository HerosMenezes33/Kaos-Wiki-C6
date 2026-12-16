import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test.describe('KAOS Editorial Catalog Standard — /mechanics (129 artigos)', () => {
  test('desktop 1920x1080: 3 cards/linha, proporção 16:9 fiel ao L2Servera, capas individuais e 0 axe violations', async ({ page }) => {
    test.setTimeout(60_000)
    await page.setViewportSize({ width: 1920, height: 1080 })
    await page.goto('/mechanics', { waitUntil: 'networkidle' })

    await expect(page.getByRole('heading', { name: 'Mecânicas do Jogo' })).toBeVisible()

    // Valida layout 3 colunas + proporções fiéis ao L2Servera (336x368 / 16:9)
    const metrics = await page.evaluate(() => {
      const grid = document.querySelector('.kaos-ed-grid')
      const cards = [...document.querySelectorAll('.kaos-ed-card')]
      const first = cards[0]
      const media = first?.querySelector('.kaos-ed-card-media')
      const mr = media?.getBoundingClientRect()
      const cr = first?.getBoundingClientRect()
      const cols = grid ? getComputedStyle(grid).gridTemplateColumns.trim().split(/\s+/).length : 0
      return {
        cardCount: cards.length,
        cols,
        cardW: cr ? Math.round(cr.width) : 0,
        cardH: cr ? Math.round(cr.height) : 0,
        mediaAspect: mr ? +(mr.width / Math.max(1, mr.height)).toFixed(2) : 0,
        overflowX: document.documentElement.scrollWidth > window.innerWidth,
        srcs: cards.map((c) => c.querySelector('.kaos-ed-card-media img')?.getAttribute('src') || ''),
        footTexts: cards.map((c) => c.querySelector('.kaos-ed-card-foot')?.textContent || ''),
      }
    })

    expect(metrics.cardCount).toBe(12)
    expect(metrics.cols).toBe(3)
    expect(metrics.cardW).toBeGreaterThanOrEqual(320)
    expect(metrics.cardW).toBeLessThanOrEqual(360)
    expect(metrics.mediaAspect).toBeGreaterThanOrEqual(1.72)
    expect(metrics.mediaAspect).toBeLessThanOrEqual(1.84)
    expect(metrics.overflowX).toBe(false)

    // Zero capas genéricas repetidas do Portal e zero métricas de extração no rodapé
    for (const src of metrics.srcs) {
      expect(src).toContain('/assets/mechanics-covers/')
      expect(src).not.toContain('/assets/portal-covers/')
    }
    for (const ft of metrics.footTexts) {
      expect(ft).not.toMatch(/seç\.|tab\.|fórm\./)
    }

    // Imagens da página 1 carregam sem erro
    const imgsOk = await page.evaluate(async () => {
      const imgs = [...document.querySelectorAll('.kaos-ed-card-media img')] as HTMLImageElement[]
      for (const img of imgs) {
        img.scrollIntoView({ block: 'center' })
        if (!img.complete) {
          await new Promise((res) => { img.onload = res; img.onerror = res; setTimeout(res, 3000) })
        }
      }
      return imgs.every((i) => i.complete && i.naturalWidth > 0 && i.naturalHeight > 0)
    })
    expect(imgsOk).toBe(true)

    // Abre um artigo individual e confirma capa individual + navegação de volta
    await page.locator('.kaos-ed-card-btn').first().click()
    await expect(page.locator('.kaos-ed-article-hero')).toBeVisible()
    const heroSrc = await page.locator('.kaos-ed-article-cover').getAttribute('src')
    expect(heroSrc).toContain('/assets/mechanics-covers/')
    await page.getByRole('button', { name: /Voltar ao Catálogo de Mecânicas/i }).click()
    await expect(page.locator('.kaos-ed-grid')).toBeVisible()

    // Acessibilidade axe-core (Dark + Light)
    const darkAxe = await new AxeBuilder({ page }).include('.kaos-ed-catalog-layout').analyze()
    expect(darkAxe.violations).toEqual([])

    await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'))
    await expect.poll(async () => page.evaluate(() => ({
      bg: getComputedStyle(document.querySelector('.kaos-ed-card')!).backgroundColor,
      topicColor: getComputedStyle(document.querySelector('.kaos-ed-topic-btn:not(.is-active)')!).color,
      pagerBtnBg: getComputedStyle(document.querySelector('.kaos-ed-section-head .pager button:not(:disabled)')!).backgroundColor,
      bottomPillColor: getComputedStyle(document.querySelector('.kaos-ed-bottom-pager .pill:not(:disabled)')!).color,
    }))).toEqual({
      bg: 'rgb(255, 255, 255)',
      topicColor: 'rgb(70, 93, 120)',
      pagerBtnBg: 'rgb(255, 255, 255)',
      bottomPillColor: 'rgb(16, 32, 51)',
    })
    const lightAxe = await new AxeBuilder({ page }).include('.kaos-ed-catalog-layout').analyze()
    expect(lightAxe.violations).toEqual([])
  })
})
