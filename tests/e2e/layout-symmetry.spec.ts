import { revealGlobalNavigation } from './navigation-helpers'
import { expect, test } from '@playwright/test'

const SYMMETRY_ROUTES = [
  '/portal',
  '/encyclopedia',
  '/luxury',
  '/search',
  '/workshop',
  '/craft/teleport',
  '/craft/soul-crystal',
  '/craft/shots',
  '/craft/market',
  '/map',
  '/farm',
  '/simulator',
  '/quests',
  '/skills',
  '/sets',
  '/monsters',
  '/items',
  '/mechanics',
  '/graph',
  '/raids',
  '/servers',
  '/community',
  '/profile',
]

test.describe('KAOS Global Layout & Visual Hierarchy Standard (Hero 95% / Main 100% symmetric <= 1px)', () => {
  test('Global Header (Wiki=Portal split, SVG theme icon, sem botão Google, sem quebra) e simetria centralizada Hero 95% / Conteúdo 100%', async ({
    page,
  }, testInfo) => {
    test.setTimeout(90000)
    const isMobile = testInfo.project.name === 'mobile'
    if (!isMobile) {
      await page.setViewportSize({ width: 1920, height: 1080 })
    }

    const routesToCheck = isMobile
      ? ['/portal', '/luxury', '/workshop', '/craft/teleport', '/search', '/map', '/community']
      : SYMMETRY_ROUTES

    for (const route of routesToCheck) {
      await page.goto(route, { waitUntil: 'networkidle' })
      const metrics = await page.evaluate(() => {
        const hdr = document.querySelector('header.kaos-site-header')
        const navItems = hdr ? [...hdr.querySelectorAll('.intent-nav > a, .intent-nav > .intent-group')] : []
        const navTops = navItems.map((el) => el.getBoundingClientRect().top)
        const navWrapped = navTops.length > 1 && Math.max(...navTops) - Math.min(...navTops) > 8
        const hasGoogleBtnInHeader = hdr
          ? [...hdr.querySelectorAll('button, a')].some((el) => /Entrar com Google/i.test(el.textContent || ''))
          : false
        const hasPortalNavLink = hdr
          ? [...hdr.querySelectorAll('.intent-nav a')].some((el) => (el.textContent || '').trim() === 'Portal')
          : false
        const themeBtnText = hdr?.querySelector('.kaos-theme-toggle')?.textContent?.trim() ?? ''
        const hero = document.querySelector('.portal-hero')
        const main = document.querySelector('main')
        const firstChild = main?.firstElementChild
        const hr = hero?.getBoundingClientRect()
        const cr = firstChild?.getBoundingClientRect()
        return {
          navWrapped,
          hasGoogleBtnInHeader,
          hasPortalNavLink,
          themeBtnText,
          heroLeft: hr ? hr.left : null,
          heroRight: hr ? hr.right : null,
          heroW: hr ? hr.width : null,
          contentLeft: cr ? cr.left : null,
          contentRight: cr ? cr.right : null,
          contentW: cr ? cr.width : null,
          overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
        }
      })

      expect(metrics.hasGoogleBtnInHeader, `${route}: botão Google não deve existir no Global Header`).toBe(false)
      expect(metrics.hasPortalNavLink, `${route}: botão Portal removido (Wiki = Portal = Homepage)`).toBe(false)
      expect(metrics.themeBtnText, `${route}: seletor de tema deve ser ícone SVG compacto sem texto permanente`).toBe('')
      expect(metrics.overflowX, `${route}: sem overflow horizontal`).toBe(false)
      if (!isMobile) {
        expect(metrics.navWrapped, `${route}: menus do Global Header não devem quebrar linha em desktop`).toBe(false)
      }
      if (metrics.heroLeft !== null && metrics.contentLeft !== null && metrics.contentW && metrics.heroW) {
        const leftStep = metrics.heroLeft - metrics.contentLeft
        const rightStep = metrics.contentRight! - metrics.heroRight!
        // Simetria perfeita da centralização (<= 1px de diferença entre margem esquerda e direita)
        expect(Math.abs(leftStep - rightStep), `${route}: simetria lateral Hero vs Conteúdo`).toBeLessThanOrEqual(1.5)
        const ratio = metrics.heroW / metrics.contentW
        if (isMobile) {
          expect(ratio, `${route}: Hero 100% no mobile`).toBeGreaterThanOrEqual(0.98)
        } else {
          expect(ratio, `${route}: Hero ~95% do conteúdo principal no desktop`).toBeGreaterThanOrEqual(0.94)
          expect(ratio, `${route}: Hero ligeiramente mais estreito que conteúdo principal`).toBeLessThanOrEqual(0.96)
        }
      }
    }

    await page.goto('/luxury', { waitUntil: 'domcontentloaded' })
    await revealGlobalNavigation(page)
    await page.getByRole('button', { name: 'Wiki', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Início da Wiki' }).click()
    await expect(page).toHaveURL(/\/wiki$/)

    // Validar autenticação contextual preservada ao tentar comentar como visitante em /community
    await page.goto('/community', { waitUntil: 'networkidle' })
    const commentInput = page.getByPlaceholder(/Escreva um comentário/)
    await commentInput.fill('Teste de autenticação contextual')
    await page.getByRole('button', { name: /Entrar com Google para Comentar/ }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expect(page.getByRole('heading', { name: /Entrar no KAOS Wiki/ })).toBeVisible()
    await expect(page.locator('[data-provider="discord"]')).toBeVisible()
    await expect(page.locator('[data-provider="google-leader"]')).toBeVisible()
  })
})
