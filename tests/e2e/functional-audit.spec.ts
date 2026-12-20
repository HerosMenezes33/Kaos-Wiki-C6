import { expect, test } from '@playwright/test'

test.describe('Auditoria Funcional Integral — Recipes, Deep-Links e Fluxos Interativos', () => {
  test('Recipe: Arcana Mace (60%) (#6899) — Busca unificada, Abrir, Planejar Craft, Grafo e Proveniência', async ({ page }) => {
    const consoleErrors: string[] = []
    const pageErrors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text())
    })
    page.on('pageerror', (err) => pageErrors.push(err.message))

    // 1. Enciclopédia C6 (Itens e Materiais -> Recipes) -> busca por ID #6899 -> pop-up da receita -> Planejar Craft -> Grafo
    await page.goto('/encyclopedia')
    await page.getByRole('button', { name: 'Recipes', exact: true }).click()
    await page.getByTestId('encyclopedia-global-container').getByTestId('contextual-search-input').fill('6899')
    const row = page.locator('.kaos-enc-table tbody tr').filter({ hasText: 'Recipe: Arcana Mace (60%)' })
    await expect(row).toHaveCount(1, { timeout: 8000 })

    // 2. Abrir modal contextual da receita com ingredientes reais
    await row.first().click()
    const detail = page.getByRole('dialog')
    await expect(detail).toContainText('Recipe: Arcana Mace (60%)')
    await expect(detail).toContainText('Arcana Mace Head')
    await expect(detail).toContainText('Mithril Alloy')
    await expect(detail).toContainText('Durable Metal Plate')

    // 3. Planejar Craft -> /workshop/6899 com ingredientes, intermediários recursivos, base e recálculo 2x
    await detail.getByRole('button', { name: /Planejar Craft/i }).first().click()
    await expect(page).toHaveURL(/\/workshop\/6899$/)
    const main = page.locator('main')
    await expect(main).toContainText('Recipe: Arcana Mace (60%) → Arcana Mace')
    await expect(main).toContainText(/Ingredientes Diretos \(9\)/i)
    await expect(main).toContainText(/Materiais Intermediários Recursivos/i)
    await expect(main).toContainText(/Lista Consolidada de Materiais/i)
    await expect(main).toContainText(/Proveniência:/i)

    const qtyInput = page.getByLabel('Quantidade de crafts planejados')
    await qtyInput.fill('2')
    await expect(main).toContainText('×34')

    // 4. Grafo -> /graph/recipe:6899 focado na receita real com arestas tipadas e proveniência
    await page.getByRole('button', { name: 'Ver no Grafo' }).click()
    await expect(page).toHaveURL(/\/graph\/recipe:6899$/)
    await expect(main).toContainText('Recipe: Arcana Mace (60%)')
    await expect(main).toContainText(/Produz ×1 \(60%\)/i)
    await expect(main).toContainText(/Proveniência:/i)
    expect(await main.locator('svg circle').count()).toBeGreaterThanOrEqual(8)

    expect(consoleErrors).toEqual([])
    expect(pageErrors).toEqual([])
  })

  test('Outras receitas (#7580 Draconic Bow 60%, #1806 Soulshot B) e slug legado /items/recipe-arcana-mace-60-6899', async ({ page }) => {
    await page.goto('/items/recipe-arcana-mace-60-6899')
    await expect(page.getByRole('dialog')).toContainText('Recipe: Arcana Mace (60%)')

    await page.goto('/workshop/7580')
    await expect(page.locator('main')).toContainText('Draconic Bow')
    await expect(page.locator('main')).toContainText(/Ingredientes Diretos/i)

    await page.goto('/graph/recipe:7580')
    await expect(page.locator('main')).toContainText('Draconic Bow')
    await expect(page.locator('main')).toContainText(/Proveniência:/i)

    await page.goto('/workshop/1806')
    await expect(page.locator('main')).toContainText('Soulshot')
    await expect(page.locator('main')).toContainText(/Ingredientes Diretos/i)
  })

  test('Deep-links reais de Monstros (/monsters/29022), Skills (/skills/239) e Smart Farm -> Bestiário', async ({ page }) => {
    await page.goto('/monsters/29022')
    await expect(page.getByRole('dialog')).toContainText(/Zaken/i)

    await page.goto('/skills/239')
    await expect(page.locator('aside.detail h2')).toContainText(/Expertise/i)

    await page.goto('/farm')
    await expect(page.locator('main')).toContainText(/Alvos Recomendados \(/i, { timeout: 8000 })
    const detailRegion = page.getByRole('region', { name: 'Detalhes de drops, spoils e mapa' })
    await expect(detailRegion).toContainText(/NPC #\d+/)
    const bestiaryBtn = detailRegion.getByRole('button', { name: 'Bestiário', exact: true })
    await bestiaryBtn.scrollIntoViewIfNeeded()
    await bestiaryBtn.click()
    await expect(page).toHaveURL(/\/monsters\//)
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 8000 })
    await expect(page.getByRole('dialog')).not.toContainText('Young Squash')
  })

  test('Original Assets Engine — ícones originais L2 Interlude carregados (0 broken) e consistência entre páginas', async ({ page }) => {
    await page.goto('/items', { waitUntil: 'networkidle' })
    const firstItemImg = page.locator('.kaos-enc-table tbody img').first()
    await firstItemImg.scrollIntoViewIfNeeded()
    await expect(firstItemImg).toBeVisible({ timeout: 8000 })
    await expect
      .poll(
        () => firstItemImg.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0),
        { timeout: 8000 },
      )
      .toBe(true)

    await page.goto('/skills/239', { waitUntil: 'networkidle' })
    const skillImg = page.locator('aside.detail img[alt^="Expertise"]').first()
    await skillImg.scrollIntoViewIfNeeded()
    await expect(skillImg).toBeVisible({ timeout: 8000 })
    await expect
      .poll(() => skillImg.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0), { timeout: 8000 })
      .toBe(true)

    await page.goto('/encyclopedia', { waitUntil: 'networkidle' })
    await page.getByTestId('encyclopedia-global-container').getByTestId('contextual-search-input').fill('Arcana Mace')
    const searchImg = page.locator('.kaos-enc-table tbody tr').filter({ hasText: 'Arcana Mace' }).first().locator('.kaos-item-cell-trigger img').first()
    await expect(searchImg).toBeVisible({ timeout: 8000 })
    const searchSrc = await searchImg.getAttribute('src')

    await page.goto('/items/6579', { waitUntil: 'networkidle' })
    const detailImg = page.getByRole('dialog').locator('.kaos-enc-detail-icon img').first()
    await expect(detailImg).toBeVisible({ timeout: 8000 })
    const detailSrc = await detailImg.getAttribute('src')
    expect(searchSrc).toBe(detailSrc)
  })

  test('Wiki Completeness C6 — Contagens dinâmicas, Bestiário enriquecido, Skills C6 classificadas e Quests (Recompensas + Tutoriais + Checklist)', async ({ page }) => {
    const consoleErrors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text())
    })

    // 1. Portal com contagens dinâmicas da API + 12 cards com capas temáticas (padrão Mapa de Aden, 0 fileiras de ícones)
    await page.goto('/wiki', { waitUntil: 'networkidle' })
    await expect(page.locator('main')).toContainText('341 quests C6')
    await expect(page.locator('main')).toContainText('2.044 etapas')
    await expect(page.locator('main')).toContainText('677 skills jogáveis')
    await expect(page.locator('.portal-card')).toHaveCount(12)
    await expect(page.locator('.portal-card-showcase, .portal-showcase-row')).toHaveCount(0)
    const portalCovers = page.locator('.portal-card .portal-card-media img')
    await expect(portalCovers).toHaveCount(12)
    for (let idx = 0; idx < 12; idx++) {
      const cover = portalCovers.nth(idx)
      await cover.scrollIntoViewIfNeeded()
      await expect
        .poll(() => cover.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0), { timeout: 8000 })
        .toBe(true)
    }

    // 2. Bestiário na Enciclopédia Unificada: retratos locais reais, atributos base e habilidades
    await page.goto('/monsters/18001', { waitUntil: 'networkidle' })
    const mobDialog = page.getByRole('dialog')
    await expect(mobDialog).toContainText('Blood Queen')
    await expect(mobDialog).toContainText(/STR 40/i)
    await page.keyboard.press('Escape')

    // 3. Skills C6 Only: padrão Jogador (677), 100% ícones, sem NPC/Test misturados, e Expertise D..S por nível
    await page.goto('/skills', { waitUntil: 'networkidle' })
    await expect(page.locator('.toolbar-count')).toContainText('677 skills')
    const firstSkillImg = page.locator('ul.entity-list img').first()
    await expect(firstSkillImg).toBeVisible({ timeout: 8000 })
    await expect
      .poll(() => firstSkillImg.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0), { timeout: 8000 })
      .toBe(true)
    await page.goto('/skills/239', { waitUntil: 'networkidle' })
    await expect(page.locator('aside.detail')).toContainText('Expertise D')
    await expect(page.locator('aside.detail')).toContainText('Expertise S')

    // 4. Quest Atlas: tabela clássica com recompensas visuais, filtro por recompensa, tooltip, clique -> item, tutorial e checklist c/ confirmação
    await page.goto('/quests', { waitUntil: 'networkidle' })
    const rewardSearch = page.getByLabel('Filtrar por recompensa')
    await rewardSearch.fill('Necklace of Knowledge')
    const lettersRow = page.locator('tr.quest-classic-row').filter({ hasText: 'Letters of Love' }).first()
    await expect(lettersRow).toBeVisible({ timeout: 8000 })
    await expect(lettersRow).toContainText('Necklace of Knowledge')
    await expect(lettersRow).toContainText('×1')
    await expect(lettersRow).toContainText('2+')

    const rewardChip = lettersRow.locator('.quest-table-reward-btn').filter({ hasText: 'Necklace of Knowledge' }).first()
    const rewardImg = rewardChip.locator('img')
    await rewardImg.scrollIntoViewIfNeeded()
    await expect(rewardImg).toBeVisible({ timeout: 8000 })
    await expect
      .poll(() => rewardImg.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0), { timeout: 8000 })
      .toBe(true)

    await rewardChip.hover()
    await expect(lettersRow.getByRole('tooltip')).toContainText('Necklace of Knowledge')

    await rewardChip.click()
    await expect(page).toHaveURL(/\/items\/906$/)
    await expect(page.getByRole('dialog')).toContainText('Necklace of Knowledge')

    // 5. Tutorial jogável estruturado + checklist persistente + reset com confirmação explícita em /quests/1
    await page.goto('/quests/1', { waitUntil: 'networkidle' })
    await expect(page.locator('aside.detail')).toContainText('ETAPA 01')
    await expect(page.locator('aside.detail')).toContainText('Como chegar')
    await expect(page.locator('aside.detail')).toContainText('O que fazer')
    await expect(page.locator('aside.detail')).toContainText('Próxima etapa')
    await expect(page.locator('.quest-minimap-pin')).toBeVisible()

    const step1Check = page.locator('#quest-step-1 input[type="checkbox"]')
    await step1Check.check()
    await expect(step1Check).toBeChecked()
    await page.reload({ waitUntil: 'networkidle' })
    await expect(page.locator('#quest-step-1 input[type="checkbox"]')).toBeChecked()

    await page.getByRole('button', { name: 'Reiniciar quest' }).click()
    await expect(page.getByRole('alertdialog', { name: /Confirmar reinício/i })).toBeVisible()
    await page.getByRole('button', { name: 'Confirmar' }).click()
    await expect(page.locator('#quest-step-1 input[type="checkbox"]')).not.toBeChecked()

    expect(consoleErrors).toEqual([])
  })

  test('Original Creature Asset Pipeline: cobertura separada, modelos representativos, Keltir/Fox e consistência nos módulos consumidores', async ({
    page,
    request,
  }) => {
    const consoleErrors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text())
    })
    page.on('pageerror', (err) => consoleErrors.push(err.message))

    // 1. API de cobertura da Original Creature Asset Pipeline com métricas estritamente separadas
    const covRes = await request.get('/api/v1/interlude/creatures/coverage')
    expect(covRes.status()).toBe(200)
    const covJson = await covRes.json()
    expect(covJson.ok).toBe(true)
    const cov = covJson.creatureCoverage
    expect(cov.entities.total).toBe(6472)
    expect(cov.models.nameSimilarityGuessesActive).toBe(0)
    expect(cov.models.legacyLocalUniqueVisualHashes).toBe(35)
    expect(cov.pipelineStages.physicalFilesRecoveredOnDisk).toBe(38)
    expect(cov.pipelineStages.corruptedPhysicalFiles).toBe(0)
    expect(cov.pipelineStages.commerciallyApprovedLicensed).toBe(0)
    expect(cov.pipelineStages.entitiesStillWithoutImages).toBe(6434)
    expect(cov.keltirAndFoxAudit.length).toBe(14)
    expect(cov.blockersAndOwnerChecklist.isBlockedFor100Pct).toBe(true)

    // 2. Verificar metadados canônicos de modelo em /api/v1/interlude/npcs/20530 (Keltir) e 20313 (par SHA-256)
    const keltirApi = await (await request.get('/api/v1/interlude/npcs/20530')).json()
    expect(keltirApi.ok).toBe(true)
    expect(keltirApi.creatureModel.radius).toBe(9.5)
    expect(keltirApi.creatureModel.height).toBe(10)
    expect(keltirApi.creatureModel.portraitFile).toBeNull()
    expect(keltirApi.creatureModel.modelIdentificationStatus).toBe('unidentified_needs_client_npcgrp')

    const impApi = await (await request.get('/api/v1/interlude/npcs/20313')).json()
    expect(impApi.ok).toBe(true)
    expect(impApi.creatureModel.sharingProof).toBe('identical_sha256_binary')
    expect(impApi.creatureModel.portraitCanonicalNpcId).toBe(20312)

    // 3. Bestiário: modelos representativos verificados carregam WebP real (naturalWidth > 0) no modal de detalhe
    for (const repId of [20035, 20043, 20312, 20521]) {
      await page.goto(`/monsters/${repId}`, { waitUntil: 'networkidle' })
      const detailImg = page.getByRole('dialog').locator('.kaos-enc-portrait-frame img').first()
      await expect(detailImg).toBeVisible({ timeout: 8000 })
      await expect
        .poll(() => detailImg.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0), { timeout: 8000 })
        .toBe(true)
    }

    // 4. Seção 05: Keltir (#20530) e Fox (#20116) exibem estado honesto indisponível sem substitutos inventados
    await page.goto('/monsters/20530', { waitUntil: 'networkidle' })
    await expect(page.getByRole('dialog')).toContainText('Young Red Keltir')
    await expect(page.getByRole('dialog')).toContainText('Retrato 3D indisponível')
    await expect(page.getByRole('dialog').locator('.kaos-enc-portrait-frame img')).toHaveCount(0)

    await page.goto('/monsters/20116', { waitUntil: 'networkidle' })
    await expect(page.getByRole('dialog')).toContainText('Fox')
    await expect(page.getByRole('dialog')).toContainText('Retrato 3D indisponível')
    await expect(page.getByRole('dialog').locator('.kaos-enc-portrait-frame img')).toHaveCount(0)

    // 5. Consistência entre módulos consumidores (Enciclopédia, Knowledge Graph e Portal Quick Search)
    await page.goto('/monsters', { waitUntil: 'networkidle' })
    await page.getByTestId('encyclopedia-global-container').getByTestId('contextual-search-input').fill('Tracker Skeleton')
    const searchMobImg = page.locator('img[src*="/assets/monsters/20035.webp"]').first()
    await expect(searchMobImg).toBeVisible({ timeout: 8000 })
    await expect
      .poll(() => searchMobImg.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0), { timeout: 8000 })
      .toBe(true)

    await page.goto('/graph/monster:20035', { waitUntil: 'networkidle' })
    const graphMobImg = page.locator('img[src*="/assets/monsters/20035.webp"]').first()
    await expect(graphMobImg).toBeVisible({ timeout: 8000 })
    await expect
      .poll(() => graphMobImg.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0), { timeout: 8000 })
      .toBe(true)

    await page.goto('/wiki', { waitUntil: 'networkidle' })
    await page.locator('#portal-search-input').fill('Tracker Skeleton')
    const quickHitImg = page.locator('.portal-search-results img[src*="/assets/monsters/20035.webp"]').first()
    await expect(quickHitImg).toBeVisible({ timeout: 8000 })
    await expect
      .poll(() => quickHitImg.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0), { timeout: 8000 })
      .toBe(true)

    expect(consoleErrors).toEqual([])
  })

  test('Skill Asset & Data Quality Pipeline: 7 universos, cobertura separada, zero "none" e zero vazamento técnico na UI', async ({
    page,
    request,
  }) => {
    const consoleErrors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text())
    })
    page.on('pageerror', (err) => consoleErrors.push(err.message))

    // 1. API de cobertura de skills com 7 universos e estados estritamente separados
    const covRes = await request.get('/api/v1/interlude/skills/coverage')
    expect(covRes.status()).toBe(200)
    const covJson = await covRes.json()
    expect(covJson.ok).toBe(true)
    const u = covJson.skillsCoverage.universes
    expect(u.catalog_all.skillIdIdentified).toBe(2618)
    expect(u.player.skillIdIdentified).toBe(677)
    expect(u.player.iconRefIdentified).toBe(670)
    expect(u.raid_boss.skillIdIdentified).toBe(248)
    expect(u.monster.skillIdIdentified).toBe(346)
    expect(u.npc.skillIdIdentified).toBe(437)
    expect(u.item.skillIdIdentified).toBe(328)
    expect(u.equipment.skillIdIdentified).toBe(396)
    expect(u.event.skillIdIdentified).toBe(186)
    expect(u.catalog_all.commerciallyApprovedLicensed).toBe(0)
    expect(covJson.skillsCoverage.classificationAudit.encodingAnomalies.cyrillicAnomalies).toBe(0)
    expect(covJson.skillsCoverage.classificationAudit.encodingAnomalies.mojibakeAnomalies).toBe(0)

    // 2. Skill Jogador (#1085 Acumen): ícone PNG real carregado, Descrição Oficial C6, alvo traduzido e ZERO vazamento técnico
    await page.goto('/skills/1085', { waitUntil: 'networkidle' })
    await expect(page.locator('aside.detail')).toContainText(/Descrição Oficial C6/i, { timeout: 8000 })
    const detailText = await page.locator('aside.detail').innerText()
    expect(detailText).toContain('Acumen')
    expect(detailText).toContain('Alvo Único')
    expect(detailText).not.toMatch(/OP_ACTIVE|OP_PASSIVE|OP_TOGGLE|TARGET_ONE|TARGET_SELF|l2_skills|l2_skill_metadata|l2_classes/)
    const acumenImg = page.locator('aside.detail .recipe-slot img').first()
    await acumenImg.scrollIntoViewIfNeeded()
    await expect(acumenImg).toBeVisible({ timeout: 8000 })
    await expect
      .poll(() => acumenImg.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0), { timeout: 8000 })
      .toBe(true)

    // 3. Skill não-jogável que antes exibia literal "none" (#4001 NPC Wind Strike): exibe resumo derivado factual e alvo traduzido
    await page.goto('/skills/4001', { waitUntil: 'networkidle' })
    await expect(page.locator('aside.detail')).toContainText(/Resumo Derivado de Atributos C6/i, { timeout: 8000 })
    const npcSkillText = await page.locator('aside.detail').innerText()
    expect(npcSkillText).toContain('NPC Wind Strike')
    expect(npcSkillText).toContain('Alvo Único')
    expect(npcSkillText).not.toMatch(/\bnone\b/i)
    expect(npcSkillText).not.toMatch(/OP_ACTIVE|TARGET_ONE|l2_skills/)

    // 4. Categoria Raid Bosses (248) e Equipamento / Augment filtram corretamente
    await page.goto('/skills', { waitUntil: 'networkidle' })
    await page.getByRole('button', { name: /Raid Bosses \(248\)/i }).click()
    await expect(page.locator('.toolbar-count')).toContainText('248 skills', { timeout: 8000 })

    await page.getByRole('button', { name: /Equipamento \/ SA \(396\)/i }).click()
    await expect(page.locator('.toolbar-count')).toContainText('396 skills', { timeout: 8000 })

    expect(consoleErrors).toEqual([])
  })
})
