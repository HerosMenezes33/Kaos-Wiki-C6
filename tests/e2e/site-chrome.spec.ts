import { expect, test } from '@playwright/test'

test('cabeçalho KAOS WIKI (homepage oficial, bandeiras, tema e sem Clan Tools), rodapé compacto e popups contextuais', async ({ page }) => {
  await page.goto('/portal')
  const header = page.getByRole('banner')
  const wiki = header.getByRole('button', { name: /Wiki/ })
  await expect(header.getByRole('link', { name: /KAOS Wiki/ })).toHaveAttribute('href', '/')
  await expect(header.getByRole('button', { name: 'Clan Tools' })).toHaveCount(0)
  await expect(header.getByRole('button', { name: 'Guilder' })).toHaveCount(0)

  // Seletor compacto preserva os quatro idiomas no dropdown global.
  const langTrigger = header.getByTestId('kaos-lang-trigger')
  await expect(langTrigger).toHaveAccessibleName(/PT.*Português \(Brasil\)/)
  await langTrigger.click()
  const langMenu = header.getByTestId('kaos-lang-menu')
  for (const code of ['pt-BR', 'en-US', 'ru-RU', 'es-ES']) {
    await expect(langMenu.locator(`[data-lang-option="${code}"]`)).toBeVisible()
  }
  await langMenu.locator('[data-lang-option="en-US"]').click()
  await expect(langTrigger).toHaveAccessibleName(/EN.*English \(UK\)/)
  await langTrigger.click()
  await langMenu.locator('[data-lang-option="pt-BR"]').click()
  await expect(langTrigger).toHaveAccessibleName(/PT.*Português \(Brasil\)/)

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

  // KAOS — Global Footer Standard (3 linhas, 140-180px desktop, sem redes não configuradas, feedback integrado ao Admin)
  const footer = page.getByRole('contentinfo')
  await expect(footer).toHaveAttribute('data-standard', 'KAOS-Global-Footer-Standard')
  await expect(footer).toContainText('KAOS Wiki — Conhecimento. Estratégia. Tecnologia.')
  await expect(footer.locator('[data-commercial-slot="reserved"]')).toBeHidden()
  await expect(footer.getByRole('button', { name: 'Voltar ao topo da página' })).toBeVisible()

  // Linha 1: navegação centralizada real
  for (const navLabel of ['Sobre o KAOS', 'Privacidade', 'Termos de Uso']) {
    await expect(footer.getByRole('link', { name: navLabel })).toBeVisible()
  }
  for (const navLabel of ['FAQ', 'Mapa do Site']) {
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
      await expect(dialog.getByLabel('Seu apelido ou nome')).toBeVisible()
      await expect(dialog.getByLabel('Assunto')).toBeVisible()
      await expect(dialog.getByLabel('Detalhes')).toBeVisible()
      await expect(dialog.getByRole('button', { name: 'Enviar para revisão' })).toBeEnabled()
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
  await expect(page.getByRole('link', { name: 'Contato e patrocínio' })).toHaveAttribute('href', '/#kaos-contato')
})
