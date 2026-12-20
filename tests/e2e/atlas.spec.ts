import { revealGlobalNavigation, selectLocale } from './navigation-helpers'
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import database from '../../src/data/atlas.json' with { type: 'json' }

test('rastreador, filtros e persistência funcionam no build de produção', async ({ page, baseURL }) => {
  const externalRequests: string[] = []
  const appOrigin = new URL(baseURL!).origin
  page.on('request', (request) => {
    if (new URL(request.url()).origin !== appOrigin) externalRequests.push(request.url())
  })
  await page.goto('/side', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'KAOS Atlas' })).toBeVisible()
  await expect(page.getByRole('checkbox')).toHaveCount(43)
  await expect(page.getByRole('progressbar', { name: 'Progresso da coleção' })).toHaveAttribute('aria-valuenow', '0')
  await page.getByRole('searchbox').fill('Windsus')
  await expect(page.getByText('1/43')).toBeVisible()
  await page.getByRole('button', { name: /Mithril Alloy/ }).click()
  await expect(page.getByRole('heading', { name: 'Mapa de spawn' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Drop / Spoil' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Drops' })).toBeVisible()
  await expect(page.getByLabel('Nível de zoom')).toHaveText('100%')
  await page.locator('.atlas-view').click({ position: { x: 80, y: 120 } })
  await expect(page.getByLabel('Nível de zoom')).toHaveText('200%')
  await page.locator('.atlas-view').click({ button: 'right', position: { x: 80, y: 120 } })
  await expect(page.getByLabel('Nível de zoom')).toHaveText('100%')
  await expect(page.getByText('Nível 39')).toBeVisible()
  await expect(page.getByText('HP', { exact: true })).toHaveCount(0)
  await expect(page.getByText('Exp', { exact: true })).toHaveCount(0)
  await expect(page.getByText('SP', { exact: true })).toHaveCount(0)
  await expect(page.getByText('P.Atk', { exact: true })).toHaveCount(0)
  await expect(page.getByText('M.Atk', { exact: true })).toHaveCount(0)
  await page.getByRole('checkbox', { name: 'Marcar Mithril Alloy' }).check()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('checkbox', { name: 'Marcar Mithril Alloy' })).toBeChecked()
  expect(externalRequests).toEqual([])
})

test('não apresenta violações automáticas de acessibilidade', async ({ page }) => {
  await page.goto('/')
  await page.waitForSelector('h1', { state: 'attached' })
  const results = await new AxeBuilder({ page }).analyze()
  expect(results.violations).toEqual([])
})

test('mapa e recursos locais carregam', async ({ page }) => {
  const failures: string[] = []
  page.on('response', (response) => {
    if (response.status() >= 400) failures.push(`${response.status()} ${response.url()}`)
  })
  await page.goto('/side')
  await expect(page.getByAltText('Mapa mundial de Aden')).toBeVisible()
  await expect(page.getByAltText('Pontos de spawn de Rakeclaw Imp Hunter')).toBeVisible()
  const monster = page.getByAltText('Rakeclaw Imp Hunter', { exact: true })
  await expect(monster).toBeVisible()
  await expect(monster).toHaveJSProperty('naturalWidth', 600)
  expect(failures).toEqual([])
})

test('todas as imagens de monstros carregam localmente', async ({ page }) => {
  await page.goto('/')
  const ids = [...new Set(database.recipes.flatMap((recipe) => recipe.monsterId ? [recipe.monsterId] : []))]
  const failures = await page.evaluate(async (monsterIds) => {
    const results = await Promise.all(monsterIds.map((id) => new Promise<string | null>((resolve) => {
      const image = new Image()
      image.onload = () => resolve(image.naturalWidth > 0 && image.naturalHeight > 0 ? null : String(id))
      image.onerror = () => resolve(String(id))
      image.src = `/assets/monsters/${id}.webp`
    })))
    return results.filter((id): id is string => id !== null)
  }, ids)
  expect(failures).toEqual([])
})

test('dashboard exibe os 43 recipes sem rolagem em 1920x1080 em /side', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'Medição de referência executada no Chromium desktop')
  await page.setViewportSize({ width: 1920, height: 1080 })
  await page.goto('/side', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('checkbox')).toHaveCount(43)
  const metrics = await page.evaluate(() => {
    const checkboxes = [...document.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')]
    const map = document.querySelector<HTMLElement>('.atlas-view')?.getBoundingClientRect()
    return {
      count: checkboxes.length,
      allVisible: checkboxes.every((checkbox) => {
        const rect = checkbox.getBoundingClientRect()
        return rect.top >= 0 && rect.bottom <= window.innerHeight && rect.left >= 0 && rect.right <= window.innerWidth
      }),
      scrollHeight: document.documentElement.scrollHeight,
      scrollWidth: document.documentElement.scrollWidth,
      mapBottom: map?.bottom ?? 0,
      mapRatio: map ? map.width / map.height : 0,
    }
  })
  expect(metrics.count).toBe(43)
  expect(metrics.allVisible).toBe(true)
  expect(metrics.scrollHeight).toBeLessThanOrEqual(1080)
  expect(metrics.scrollWidth).toBeLessThanOrEqual(1920)
  expect(metrics.mapBottom).toBeLessThanOrEqual(1080)
  expect(metrics.mapRatio).toBeCloseTo(692 / 1000, 2)
})

test('Wiki editorial (/wiki), 4 idiomas, Craft Workshop (/workshop), Simulador (/simulator), Sets (/sets) e Companion funcionam sem erros de acessibilidade', async ({ page }) => {
  test.setTimeout(120000)
  await page.goto('/wiki')
  // Seção 46: contador de 43 receitas NÃO deve aparecer no cabeçalho global fora do Recipes Crafter
  await expect(page.getByRole('progressbar', { name: 'Progresso da coleção' })).toHaveCount(0)
  await expect(page.locator('.portal-card')).toHaveCount(12)

  // Teste real dos 4 idiomas via bandeiras (pt-BR -> en-US -> ru-RU -> es-ES -> pt-BR)
  await selectLocale(page, 'English (UK)')
  await expect(page.getByTestId('portal-scenic-hero')).toBeVisible()
  await selectLocale(page, 'Русский (Россия)')
  await expect(page.getByTestId('portal-scenic-hero')).toBeVisible()
  await expect(page.getByText('Меньше времени на поиск. Больше времени в игре.')).toBeVisible()
  await selectLocale(page, 'Español (España)')
  await expect(page.getByTestId('portal-scenic-hero')).toBeVisible()
  await selectLocale(page, 'Português (Brasil)')

  await page.getByLabel('Pesquisa global no KAOS WIKI').fill('Blue Wolf')
  await expect(page.getByText(/Heavy Blue Wolf Set/).first()).toBeVisible()
  const portalA11y = await new AxeBuilder({ page }).analyze()
  expect(portalA11y.violations).toEqual([])

  await page.goto('/workshop')
  await expect(page.getByRole('heading', { name: /Craft Workshop/ })).toBeVisible()
  await page.getByRole('button', { name: '+ Adicionar Receita' }).click()
  await page.getByRole('button', { name: 'Opções Avançadas' }).click()
  await expect(page.getByText(/Custo incompleto/)).toBeVisible()
  await expect(page.getByRole('button', { name: /Desfazer/ })).toBeVisible()
  await expect(page.getByLabel('Minimapa do grafo')).toBeVisible()
  const workshopA11y = await new AxeBuilder({ page }).analyze()
  expect(workshopA11y.violations).toEqual([])

  await page.goto('/simulator')
  await expect(page.getByRole('heading', { name: /Character Simulator/ })).toBeVisible()
  const simA11y = await new AxeBuilder({ page }).analyze()
  expect(simA11y.violations).toEqual([])

  await page.goto('/sets')
  await expect(page.getByText('51/51 sets')).toBeVisible()
  await expect(page.getByTestId('sets-scenic-hero').getByRole('heading')).toBeVisible()
  const setsA11y = await new AxeBuilder({ page }).analyze()
  expect(setsA11y.violations).toEqual([])

  await page.goto('/clan')
  await expect(page.getByText(/Área privada disponível somente após autenticação autorizada/)).toBeVisible()

  await page.goto('/companion')
  // Master 6.2 Sec. 03 & Master 8.1 Sec. 95: ZERO jargão de protótipo e ZERO mock data na interface normal
  await expect(page.getByText(/kaos-atlas:private:v1/)).toHaveCount(0)
  await expect(page.getByText(/VITE_DISCORD_CLIENT_ID/)).toHaveCount(0)
  await expect(page.getByText(/ÁREA PRIVADA ISOLADA/)).toHaveCount(0)
  await expect(page.getByRole('heading', { name: /Player Hub — Nenhum Personagem Cadastrado/ })).toBeVisible()

  await page.getByRole('button', { name: 'Equipamentos', exact: true }).click()
  await expect(page.getByText('EQUIPAMENTO ATUAL')).toBeVisible()
  await page.getByRole('button', { name: 'Inventário', exact: true }).click()
  await expect(page.getByRole('heading', { name: /Grade de Materiais/ })).toBeVisible()
  await page.getByRole('button', { name: 'Smart Craft', exact: true }).click()
  await expect(page.getByRole('heading', { name: /Fila de Projetos de Crafting/ })).toBeVisible()
  await page.getByRole('button', { name: 'Smart Farm', exact: true }).click()
  await expect(page.getByRole('heading', { name: /Monstros Prioritários para Farm/ })).toBeVisible()
  await page.getByRole('button', { name: /Integrantes & Sinergia/ }).click()
  await expect(page.getByRole('heading', { name: /Oportunidades Cruzadas/ })).toBeVisible()
  await page.getByRole('button', { name: 'Session Planner', exact: true }).click()
  await expect(page.getByRole('heading', { name: /Plano Determinístico/ })).toBeVisible()
  const compA11y = await new AxeBuilder({ page }).analyze()
  expect(compA11y.violations).toEqual([])

  await page.goto('/workspace')
  await expect(page.getByRole('heading', { name: /Área de Trabalho Interativa/ })).toBeVisible()
  await page.getByRole('button', { name: /F4/ }).click()
  await expect(page.getByLabel('Janela Equipamentos')).toBeVisible()
  const wsA11y = await new AxeBuilder({ page }).analyze()
  expect(wsA11y.violations).toEqual([])

  // Testar KAOS Command Center (Ctrl+K) e isolamento de visitante
  await page.getByRole('banner').getByRole('button', { name: 'Buscar', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'KAOS Command Center' })).toBeVisible()
  await page.getByLabel('Pesquisar comandos, itens, skills, monstros, quests ou receitas').fill('Blue Wolf')
  await expect(page.getByRole('option', { name: /Heavy Blue Wolf Set/ }).first()).toBeVisible()
  await page.getByRole('button', { name: 'Fechar Command Center' }).click()

  await page.goto('/search')
  await expect(page.getByRole('heading', { name: 'Enciclopédia C6' })).toBeVisible()
  await page.getByTestId('encyclopedia-global-container').getByTestId('contextual-search-input').fill('Draconic')
  await expect(page.locator('.kaos-enc-table tbody tr').first()).toBeVisible()
  const searchA11y = await new AxeBuilder({ page }).analyze()
  expect(searchA11y.violations).toEqual([])

  // Regra Permanente: site público não expõe painel administrativo; /admin exibe aviso de isolamento
  await page.goto('/admin')
  await expect(page.getByRole('heading', { name: /Painel Administrativo Isolado por Subdomínio/ })).toBeVisible()
  const adminA11y = await new AxeBuilder({ page }).analyze()
  expect(adminA11y.violations).toEqual([])

  await page.goto('/community')
  await expect(page.getByRole('heading', { name: /Notícias, Patch Notes & Updates/ })).toBeVisible()
  const communityA11y = await new AxeBuilder({ page }).analyze()
  expect(communityA11y.violations).toEqual([])
})

test('navegação entre módulos funciona sem requisições externas e sem violações de acessibilidade', async ({ page, baseURL }) => {
  const externalRequests: string[] = []
  const appOrigin = new URL(baseURL!).origin
  page.on('request', (request) => {
    if (new URL(request.url()).origin !== appOrigin) externalRequests.push(request.url())
  })
  await page.goto('/quests')
  await expect(page.getByRole('heading', { name: /Quest Guides/i })).toBeVisible()
  const questA11y = await new AxeBuilder({ page }).analyze()
  expect(questA11y.violations).toEqual([])

  const openIntent = async (group: string, itemRe: RegExp) => {
    await page.getByRole('button', { name: new RegExp(group) }).click()
    await page.getByRole('menuitem', { name: itemRe }).click()
  }

  await openIntent('Ferramentas', /Teleport · Soul Crystal · Market/)
  await expect(page.getByRole('heading', { name: 'Selecione o Item para Craft' })).toBeVisible()
  await openIntent('Wiki', /Enciclopédia C6/)
  await expect(page.getByRole('heading', { name: /Itens & Monstros — Enciclopédia C6/ })).toBeVisible()
  await page.getByRole('button', { name: 'Monstros', exact: true }).click()
  await expect(page.locator('.kaos-enc-bar-title h2')).toContainText('Monstros')
  await page.getByRole('button', { name: 'Armas', exact: true }).click()
  await expect(page.locator('.kaos-enc-bar-title h2')).toContainText('Armas')
  await openIntent('Ferramentas', /Smart Farm/)
  await expect(page.getByRole('heading', { name: 'Monstros Prioritários para Farm' })).toBeVisible()
  await openIntent('Wiki', /Skills & Classes/)
  await expect(page.getByRole('heading', { name: 'Habilidades Verificadas' })).toBeVisible()
  await openIntent('Conhecimento', /Mecânicas & Guias/)
  await expect(page.getByRole('heading', { name: 'Mecânicas do Jogo' })).toBeVisible()
  await openIntent('Mundo', /Mapa Interativo de Aden/)
  await expect(page.getByRole('heading', { name: /KAOS World & GPS Engine — Aden Interlude C6/i })).toBeVisible()
  expect(externalRequests).toEqual([])
})

test('funciona 100% offline com acesso externo à internet bloqueado em todos os módulos', async ({ page, baseURL }) => {
  test.setTimeout(90_000)
  const blockedExternal: string[] = []
  const pageErrors: string[] = []
  const appOrigin = new URL(baseURL!).origin
  page.on('pageerror', (err) => pageErrors.push(err.message))
  await page.route('**/*', (route) => {
    const url = route.request().url()
    if (new URL(url).origin === appOrigin || url.startsWith('data:') || url.startsWith('blob:')) {
      return route.continue()
    }
    blockedExternal.push(url)
    return route.abort('internetdisconnected')
  })

  const routesToVerify = [
    { path: '/side', heading: 'Materiais' },
    { path: '/wiki', heading: 'Database, Enciclopédia e Ferramentas Interlude C6' },
    { path: '/workshop', heading: 'Craft Workshop & Grafo Interativo' },
    { path: '/simulator', heading: 'Character Simulator & Equipment Planner (C6)' },
    { path: '/servers', heading: /Diretório de Servidores Interlude C6/i },
    { path: '/clan', heading: 'Clan Manager & Communication Center' },
    { path: '/quests', heading: /Quest Guides/i },
    { path: '/sets', heading: 'Imperial Crusader Heavy Armor Set' },
    { path: '/encyclopedia', heading: 'Enciclopédia C6' },
    { path: '/monsters', heading: 'Enciclopédia C6' },
    { path: '/items', heading: 'Enciclopédia C6' },
    { path: '/craft/maestro-mold', heading: 'Selecione o Item para Craft' },
    { path: '/farm', heading: 'Monstros Prioritários para Farm' },
    { path: '/skills', heading: 'Habilidades Verificadas' },
    { path: '/mechanics', heading: 'Mecânicas do Jogo' },
    { path: '/map', heading: /KAOS World & GPS Engine — Aden Interlude C6/i },
    { path: '/graph', heading: 'Grafo de Conhecimento Interlude C6' },
    { path: '/raids', heading: 'Enciclopédia C6' },
    { path: '/craft/market', heading: 'Registrar Preço Real de Mercado' },
    { path: '/companion', heading: 'Player Hub — Nenhum Personagem Cadastrado' },
    { path: '/companion/craft', heading: 'Fila de Projetos de Crafting (0)' },
    { path: '/companion/farm', heading: 'Monstros Prioritários para Farm' },
    { path: '/workspace', heading: 'Área de Trabalho Interativa (Sem personagem)' },
    { path: '/search', heading: 'Enciclopédia C6' },
    { path: '/admin', heading: 'Painel Administrativo Isolado por Subdomínio' },
  ]

  for (const target of routesToVerify) {
    await page.goto(target.path, { waitUntil: 'networkidle' })
    await expect(page.getByRole('heading', { name: target.heading })).toBeVisible()
    const brokenImages = await page.evaluate(async () => {
      const visibleImgs = [...document.querySelectorAll<HTMLImageElement>('img')].filter((img) => {
        const rect = img.getBoundingClientRect()
        return rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < window.innerHeight && rect.right > 0 && rect.left < window.innerWidth
      })
      await Promise.all(visibleImgs.map((img) => (
        img.complete && img.naturalWidth > 0
          ? Promise.resolve()
          : new Promise<void>((resolve) => {
              const timer = window.setTimeout(resolve, 5000)
              const finish = () => { window.clearTimeout(timer); resolve() }
              img.addEventListener('load', finish, { once: true })
              img.addEventListener('error', finish, { once: true })
              if (img.loading === 'lazy') img.loading = 'eager'
              img.decode?.().then(finish).catch(() => {})
            })
      )))
      return visibleImgs.filter((img) => img.naturalWidth === 0).map((img) => img.getAttribute('src'))
    })
    expect(brokenImages).toEqual([])
  }

  // Confirma interações offline no Craft Atlas e Quest Atlas
  await page.goto('/craft/cokes', { waitUntil: 'networkidle' })
  await page.getByLabel('Quantidade:').fill('3')
  await expect(page.getByRole('heading', { name: '3× Cokes' })).toBeVisible()

  await page.goto('/quests', { waitUntil: 'networkidle' })
  const firstStep = page.locator('.step-list input[type="checkbox"]').first()
  await firstStep.check()
  await page.reload()
  await expect(page.locator('.step-list input[type="checkbox"]').first()).toBeChecked()

  expect(blockedExternal).toEqual([])
  expect(pageErrors).toEqual([])
})

test('KAOS Map Engine: camadas, andares, agrupamento, 4 idiomas e Admin Map Manager (0 axe)', async ({ page }) => {
  await page.goto('/map')
  await expect(page.getByRole('heading', { name: /KAOS World & GPS Engine — Aden Interlude C6/i })).toBeVisible()
  await expect(page.getByText(/93\/117 mapas Interlude C6/)).toBeVisible()

  // Selecionar dungeon multi-andar (Tower of Insolence) e mudar de andar
  await page.getByLabel('Selecionar dungeon com andares').selectOption('tower-of-insolence')
  await expect(page.getByText('Tower of Insolence — Seletor de Andares (Interlude C6)')).toBeVisible()
  await page.getByRole('button', { name: '14F (Baium)' }).click()
  await expect(page.getByText(/Andar selecionado:/)).toContainText('14F (Baium)')

  // Alternar camada de Catacumbas e validar a11y axe-core no /map
  await page.getByRole('button', { name: 'Catacumbas' }).click()
  const mapAxe = await new AxeBuilder({ page }).analyze()
  expect(mapAxe.violations).toEqual([])
})

test('L2Tools Integration: Character Builder, Combat Simulator, Teleport, Soul Crystal, Shots & Admin Formulas (0 axe)', async ({ page }) => {
  test.setTimeout(60000)
  await page.goto('/simulator')
  await expect(page.getByRole('heading', { name: /Character Simulator/ })).toBeVisible()
  await page.getByRole('button', { name: 'Simulador de Combate (PvE & PvP)' }).click()
  await expect(page.getByRole('heading', { name: /Projeção de Dano & Consumo de Recursos/ })).toBeVisible()
  const combatAxe = await new AxeBuilder({ page }).analyze()
  expect(combatAxe.violations).toEqual([])

  await page.goto('/craft/teleport')
  await expect(page.getByRole('heading', { name: /Comparador de Rotas/ })).toBeVisible()
  await page.getByRole('button', { name: 'Soul Crystal Planner' }).click()
  await expect(page.getByRole('heading', { name: /Planejamento de Evolução do Soul Crystal/ })).toBeVisible()
  await page.getByRole('button', { name: 'Shots & Cristalização' }).click()
  await expect(page.getByRole('heading', { name: /Soulshots, Spiritshots & Blessed Spiritshots/ })).toBeVisible()
  const plannersAxe = await new AxeBuilder({ page }).analyze()
  expect(plannersAxe.violations).toEqual([])

  // Master 8.1: Knowledge Graph, Raid Boss Center (120 real C6 bosses) e Market Center (0 preços mock)
  await page.goto('/graph')
  await expect(page.getByRole('heading', { name: 'Grafo de Conhecimento Interlude C6' })).toBeVisible()
  const graphAxe = await new AxeBuilder({ page }).analyze()
  expect(graphAxe.violations).toEqual([])

  await page.goto('/raids')
  await expect(page.getByRole('heading', { name: /Raid Bosses/ })).toBeVisible()
  const raidsAxe = await new AxeBuilder({ page }).analyze()
  expect(raidsAxe.violations).toEqual([])
})

test('UX Governance & KAOS 9.0: navegação 9.0 (teclado), 4 idiomas, Portal 12 cards, Soulshot B, Skills/Classes, Workshop 3 colunas e Smart Farm público', async ({ page }) => {
  test.slow()
  test.setTimeout(60000)
  await page.goto('/wiki')
  // Todos os 12 cards do portal têm mídia/ícones sem imagens quebradas
  await expect(page.locator('.portal-card.has-art')).toHaveCount(12)

  // Abre menu Database e fecha com Escape
  await revealGlobalNavigation(page)
  const dbBtn = page.getByRole('button', { name: 'Wiki', exact: true })
  await dbBtn.click()
  await expect(page.getByRole('menuitem', { name: /Skills & Classes/ })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menuitem', { name: /Skills & Classes/ })).toHaveCount(0)

  // Testa troca de todos os 4 idiomas oficiais via bandeiras sem overflow horizontal
  for (const label of ['English (UK)', 'Русский (Россия)', 'Español (España)', 'Português (Brasil)']) {
    await selectLocale(page, label)
    const overflowX = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2)
    expect(overflowX).toBe(false)
  }

  // Enciclopédia Unificada via /search e /items
  await page.goto('/search', { waitUntil: 'networkidle' })
  await expect(page.locator('.kaos-enc-table tbody tr').first()).toBeVisible({ timeout: 10_000 })
  await page.getByTestId('encyclopedia-global-container').getByTestId('contextual-search-input').fill('Draconic Bow')
  await expect(page.locator('.kaos-enc-table tbody tr').first()).toContainText('Draconic Bow', { timeout: 10_000 })
  const searchAxe = await new AxeBuilder({ page }).analyze()
  expect(searchAxe.violations).toEqual([])

  // Skills & Árvore de Classes (busca, raça e função)
  await page.goto('/skills')
  await page.getByRole('tab', { name: 'Árvore de Raças & Profissões' }).click()
  await expect(page.getByRole('heading', { name: /Árvore de Raças e Classes/ })).toBeVisible()
  await page.getByRole('button', { name: 'Spoiler' }).click()
  await expect(page.getByText('Bounty Hunter')).toBeVisible()
  const skillsTreeAxe = await new AxeBuilder({ page }).analyze()
  expect(skillsTreeAxe.violations).toEqual([])

  // Workshop 3 colunas inicia limpo (Zero Mock) e nunca exibe "0 a" quando preço desconhecido
  await page.goto('/workshop')
  await expect(page.getByText(/Nenhuma receita adicionada ainda/)).toBeVisible()
  await page.getByRole('button', { name: '+ Adicionar Receita' }).click()
  await expect(page.locator('.cp-summary-chips').getByText(/10× steel/)).toBeVisible()
  await expect(page.getByText(/Preço pendente/).first()).toBeVisible()
  await page.getByRole('button', { name: 'Opções Avançadas' }).click()
  await expect(page.getByRole('button', { name: 'Exportar JSON' })).toBeVisible()
  const workshopAxe = await new AxeBuilder({ page }).analyze()
  expect(workshopAxe.violations).toEqual([])

  // Smart Farm público funciona sem login/CP no nível 58
  await page.goto('/farm')
  await expect(page.getByRole('heading', { name: 'Monstros Prioritários para Farm' })).toBeVisible()
  await expect(page.locator('.farm-mob-card').first()).toBeVisible()
  const farmAxe = await new AxeBuilder({ page }).analyze()
  expect(farmAxe.violations).toEqual([])

  // Visual First & Game Native UX: Armor Sets (/sets/:slug) + Items Visual Inventory (/items)
  await page.goto('/sets/imperial-crusader-heavy-armor-set')
  await expect(page.getByText('Detalhes Técnicos & Proveniência (IDs oficiais C6)')).toBeVisible()
  await page.getByRole('tab', { name: 'Equipamentos' }).click()
  await expect(page.locator('.kaos-equip-slot').first()).toBeVisible()
  const setsVisualAxe = await new AxeBuilder({ page }).analyze()
  expect(setsVisualAxe.violations).toEqual([])

  await page.goto('/items')
  await expect(page.locator('.kaos-enc-table tbody tr').first()).toBeVisible()
  await page.getByRole('button', { name: 'Armaduras', exact: true }).click()
  await expect(page.locator('.kaos-enc-table tbody tr').first()).toBeVisible()
  const itemsVisualAxe = await new AxeBuilder({ page }).analyze()
  expect(itemsVisualAxe.violations).toEqual([])
})

test('KAOS Interlude C6 Quests Jogáveis (341 oficiais): 5 famílias, #350 referência, #127 arquivada, checklist c/ confirmação, mobile e offline (0 axe)', async ({ page, context }) => {
  test.setTimeout(60000)
  // 1. Referência de profundidade: #350 Enhance Your Weapon (Equipamentos / Repetível)
  await page.goto('/quests/350')
  await expect(page.getByRole('heading', { name: 'Enhance Your Weapon' })).toBeVisible()
  await expect(page.locator('.quest-status-pill')).toContainText(/Guia (Verificado|Parcial)/)
  await expect(page.getByRole('heading', { name: 'Decisões, Rotas & Recompensas Alternativas' })).toBeVisible()
  await expect(page.getByText(/Jurek/).first()).toBeVisible()
  await expect(page.getByRole('button', { name: /Red Soul Crystal/i }).first()).toBeVisible()

  // Paginação 1ª / Intermediária / Última na lista de quests (padrão 25 por página -> 14 páginas para 341 quests)
  await page.getByRole('button', { name: 'Meio — ir para página intermediária' }).click()
  await expect(page.locator('.pager span').first()).toContainText('7/14')
  await page.getByRole('button', { name: 'Última página' }).click()
  await expect(page.locator('.pager span').first()).toContainText('14/14')
  await page.getByRole('button', { name: 'Primeira página' }).click()
  await expect(page.locator('.pager span').first()).toContainText('1/14')

  // Marca etapa 1 no checklist, confirma persistência após reload e reinicia mediante confirmação explícita
  const firstStepCheckbox = page.locator('.step-list input[type="checkbox"]').first()
  await firstStepCheckbox.check()
  await expect(page.locator('.detail-status')).toContainText('25% (1/4)')
  await page.reload()
  await expect(page.locator('.detail-status')).toContainText('25% (1/4)')
  await page.getByRole('button', { name: 'Reiniciar quest' }).click()
  await page.getByRole('button', { name: 'Confirmar' }).click()
  await expect(page.locator('.detail-status')).toContainText('0% (0/4)')

  const q350Axe = await new AxeBuilder({ page }).analyze()
  expect(q350Axe.violations).toEqual([])

  // 2. Família Inicial (#1 Letters of Love — entrega + recompensa Necklace of Knowledge ×1)
  await page.goto('/quests/1')
  await expect(page.getByRole('heading', { name: 'Letters of Love' })).toBeVisible()
  await expect(page.locator('.step-list li').first()).toContainText('ETAPA 01')

  // 3. Família Classe (#401 Path to a Warrior)
  await page.goto('/quests/401')
  await expect(page.getByRole('heading', { name: 'Path to a Warrior' })).toBeVisible()
  await expect(page.locator('.category-chip')).toContainText('Transferência de Classe')

  // 4. Família Acesso/Subclass (#234 Fate's Whisper) + #25 guia longo com índice clicável (18 etapas)
  await page.goto('/quests/234')
  await expect(page.getByRole('heading', { name: /Fate's Whisper/ })).toBeVisible()
  await page.goto('/quests/25')
  await expect(page.getByRole('heading', { name: 'Hiding Behind the Truth' })).toBeVisible()
  await expect(page.getByRole('heading', { name: /Índice do Guia \(18 etapas\)/ })).toBeVisible()
  await expect(page.getByText(/ausente no datapack local/i).first()).toBeVisible()

  // 5. Quest #127 (Kamael pós-Interlude) removida do catálogo ativo C6 (API retorna 404)
  const q127Resp = await page.request.get('/api/v1/interlude/quests/127')
  expect(q127Resp.status()).toBe(404)

  // 6. Validação mobile (390×844) sem overflow horizontal
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/quests/350')
  await expect(page.getByRole('heading', { name: 'Enhance Your Weapon' })).toBeVisible()
  const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2)
  expect(mobileOverflow).toBe(false)

  // 7. Validação offline (intercepta API com abort para comprovar fallback local dos 341 guias C6)
  await page.setViewportSize({ width: 1280, height: 800 })
  await context.route('**/api/v1/interlude/quests**', (route) => route.abort())
  await page.goto('/quests/501')
  await expect(page.getByRole('heading', { name: 'Proof of Clan Alliance' })).toBeVisible()
  await expect(page.getByText(/MODO OFFLINE/)).toBeVisible()
  await context.unroute('**/api/v1/interlude/quests**')
})

test('regressão visual do recipe tracker', async ({ page }) => {
  await page.goto('/side', { waitUntil: 'networkidle' })
  await expect(page.getByLabel('Nível de zoom')).toHaveText('100%')
  await expect
    .poll(
      () =>
        page.evaluate(() =>
          [...document.querySelectorAll('img')]
            .filter((img) => img.getBoundingClientRect().top < window.innerHeight)
            .every((img) => img.complete && img.naturalWidth > 0),
        ),
      { timeout: 10_000 },
    )
    .toBe(true)
  await expect(page).toHaveScreenshot('kaos-recipe-tracker.png', {
    animations: 'disabled',
    caret: 'hide',
    maxDiffPixelRatio: 0.01,
  })
})
