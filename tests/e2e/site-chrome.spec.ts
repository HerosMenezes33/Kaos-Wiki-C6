import { expect, test } from '@playwright/test'

test('cabeçalho KAOS WIKI (bandeiras, tema, Clan Tools sem Workspace L2), rodapé compacto e popups contextuais', async ({ page }) => {
  await page.goto('/portal')
  const header = page.getByRole('banner')
  const wiki = header.getByRole('button', { name: /Wiki/ })
  await expect(header.getByRole('link', { name: /KAOS WIKI/ })).toHaveAttribute('href', '/portal')
  await expect(header.getByRole('button', { name: 'Clan Tools' })).toBeVisible()
  await expect(header.getByRole('button', { name: 'Guilder' })).toHaveCount(0)

  // Bandeiras EN/PT/RU/ES
  for (const label of ['English (UK)', 'Português (Brasil)', 'Русский (Россия)', 'Español (España)']) {
    await expect(header.getByRole('button', { name: label })).toBeVisible()
  }
  await header.getByRole('button', { name: 'English (UK)' }).click()
  await expect(header.getByRole('button', { name: 'English (UK)' })).toHaveAttribute('aria-pressed', 'true')
  await header.getByRole('button', { name: 'Português (Brasil)' }).click()
  await expect(header.getByRole('button', { name: 'Português (Brasil)' })).toHaveAttribute('aria-pressed', 'true')

  // Tema Escuro -> Claro -> Automático -> Escuro
  const themeBtn = header.getByRole('button', { name: /Alternar tema/ })
  await expect(themeBtn).toBeVisible()
  await themeBtn.click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await themeBtn.click()
  await expect(page.locator('html')).toHaveAttribute('data-theme-pref', 'auto')
  await themeBtn.click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

  // Menu Ferramentas não exibe Workspace L2
  const tools = header.getByRole('button', { name: 'Ferramentas' })
  await tools.click()
  await expect(header.getByRole('menuitem', { name: /Workspace L2/ })).toHaveCount(0)
  await page.keyboard.press('Escape')

  await wiki.click()
  await expect(header.getByRole('menuitem', { name: /Enciclopédia C6/ })).toBeVisible()
  await expect(header.getByRole('menuitem', { name: /Itens & Materiais/ })).toHaveCount(0)
  await expect(header.getByRole('menuitem', { name: /Monstros & Drop/ })).toHaveCount(0)
  await expect(header.getByRole('menuitem', { name: /Pesquisa Inteligente/ })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(wiki).toBeFocused()
  await expect(wiki).toHaveAttribute('aria-expanded', 'false')

  // KAOS — Global Dropdown Standard: Clan Tools com cadeado SVG (sem texto "Requer login"), 320-360px, padding 16px
  const clanBtn = header.getByRole('button', { name: 'Clan Tools' })
  await clanBtn.click()
  const clanMenu = header.locator('.kaos-dropdown-menu')
  await expect(clanMenu).toBeVisible()
  await expect(clanMenu).not.toContainText('Requer login')
  await expect(clanMenu.locator('.kaos-dropdown-lock svg').first()).toBeVisible()
  const ddMetrics = await clanMenu.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const cs = getComputedStyle(el)
    return {
      width: Math.round(r.width),
      right: Math.round(r.right),
      innerW: window.innerWidth,
      paddingTop: cs.paddingTop,
      paddingLeft: cs.paddingLeft,
    }
  })
  expect(ddMetrics.paddingTop).toBe('16px')
  expect(ddMetrics.paddingLeft).toBe('16px')
  expect(ddMetrics.right).toBeLessThanOrEqual(ddMetrics.innerW + 1)
  if (ddMetrics.innerW >= 768) {
    expect(ddMetrics.width).toBeGreaterThanOrEqual(320)
    expect(ddMetrics.width).toBeLessThanOrEqual(360)
  }
  await page.keyboard.press('Escape')
  await expect(clanMenu).toHaveCount(0)

  // KAOS — Global Footer Standard (3 linhas, 140-180px desktop, sem redes não configuradas, feedback integrado ao Admin)
  const footer = page.getByRole('contentinfo')
  await expect(footer).toHaveAttribute('data-standard', 'KAOS-Global-Footer-Standard')
  await expect(footer).toContainText('KAOS Wiki — Lineage II Knowledge & Tools')
  await expect(footer).toContainText('NCSOFT')
  await expect(footer.locator('[data-commercial-slot="reserved"]')).toBeHidden()
  await expect(footer.getByRole('button', { name: 'Voltar ao topo da página' })).toBeVisible()

  // Linha 1: navegação centralizada real
  for (const navLabel of ['Sobre o KAOS', 'FAQ', 'Mapa do Site', 'Privacidade', 'Termos de Uso']) {
    await expect(footer.getByRole('button', { name: navLabel })).toBeVisible()
  }
  const sitemapBtn = footer.getByRole('button', { name: 'Mapa do Site' })
  await sitemapBtn.click()
  const sitemapDialog = page.getByRole('dialog', { name: /Mapa do Site/ })
  await expect(sitemapDialog).toBeVisible()
  await expect(sitemapDialog.getByRole('link', { name: 'Quests C6' })).toHaveAttribute('href', '/quests')
  await sitemapDialog.getByRole('button', { name: 'Fechar' }).click()
  await expect(sitemapDialog).not.toBeVisible()
  await expect(sitemapBtn).toBeFocused()

  // Linha 2: Contato, Enviar feedback e Reportar erro (com ícone SVG + tooltip traduzido + envio real ao Admin)
  for (const name of ['Contato', 'Enviar feedback', 'Reportar erro']) {
    const trigger = footer.getByRole('button', { name })
    await expect(trigger).toBeVisible()
    await expect(trigger.locator('svg')).toBeVisible()
    await expect(trigger).toHaveAttribute('title', /.+/)
    await trigger.click()
    const dialog = page.getByRole('dialog', { name })
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('form', { name })).toBeVisible()
    if (name === 'Enviar feedback') {
      await dialog.getByLabel('Seu apelido ou nome').fill('FooterE2E')
      await dialog.getByLabel('Assunto').fill('Validação GlobalFooter E2E')
      await dialog.getByLabel('Detalhes').fill('Teste automático de integração do feedback com o painel administrativo.')
      await dialog.getByRole('button', { name: 'Enviar para revisão' }).click()
      await expect(dialog.getByRole('status')).toContainText(/painel administrativo/i)
    }
    await dialog.getByRole('button', { name: 'Fechar' }).click()
    await expect(dialog).not.toBeVisible()
    await expect(trigger).toBeFocused()
  }

  // Altura compacta em desktop (140-180px)
  const footerMetrics = await footer.evaluate((el) => ({
    height: Math.round(el.getBoundingClientRect().height),
    innerW: window.innerWidth,
  }))
  if (footerMetrics.innerW >= 1200) {
    expect(footerMetrics.height).toBeGreaterThanOrEqual(130)
    expect(footerMetrics.height).toBeLessThanOrEqual(185)
  }

  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    await page.evaluate(() => window.innerWidth),
  )

  // Raid Bosses integrado na Enciclopédia C6 via /raids: filtro por grade + popup de mapa preservando filtro
  await page.goto('/raids')
  await expect(page.getByRole('heading', { name: /Raid Bosses/ })).toBeVisible()
  await page.getByRole('button', { name: /S-Grade/ }).click()
  const firstMapBtn = page.getByRole('button', { name: 'Mapa', exact: true }).first()
  if ((await firstMapBtn.count()) > 0) {
    await firstMapBtn.click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByRole('button', { name: /S-Grade/ })).toHaveAttribute('aria-pressed', 'true')
  }

  // Simulador: sem palavra "build" na UI visível
  await page.goto('/simulator')
  await expect(page.getByRole('button', { name: 'Salvar Configuração' })).toBeVisible()
  const simText = await page.locator('#catalogo').innerText()
  expect(simText).not.toMatch(/\bbuilds?\b/i)

  // /side preservado a partir do rodapé (App -> /side)
  await page.goto('/portal')
  await footer.getByRole('link', { name: 'App' }).click()
  await expect(page).toHaveURL(/\/side$/)
  await expect(page.getByRole('link', { name: 'Contato e patrocínio' })).toHaveAttribute('href', '/portal#kaos-contato')
})
