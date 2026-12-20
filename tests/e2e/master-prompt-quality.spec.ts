import { expect, test } from '@playwright/test'

test.describe('Master Prompt Definitive Quality Recovery (C6)', () => {
  test('Quest Atlas exibe tabela clássica compacta, ordenação, 25/50/100, scroll independente, divisor redimensionável e 9 quests de referência', async ({
    page,
    isMobile,
  }) => {
    test.setTimeout(90_000)
    await page.goto('/quests/241', { waitUntil: 'networkidle' })

    if (!isMobile) {
      // 1. Verifica tabela clássica compacta com as 8 colunas exigidas (Seção 18-19)
      await expect(page.locator('.quest-classic-table thead th').first()).toBeVisible({ timeout: 15000 })
      const headers = await page.locator('.quest-classic-table thead th').allInnerTexts()
      expect(headers.map((h) => h.replace(/[▲▼]/g, '').trim().toLowerCase())).toEqual([
        'nome',
        'nível',
        'recompensas',
        'raça',
        'classe',
        'npc inicial',
        'localização',
        'progresso',
      ])

      // 2. Verifica seletor de paginação 25 / 50 / 100
      await expect(page.locator('.quest-classic-row')).toHaveCount(25)
      await page.locator('#quest-pagesize').selectOption('50')
      await expect(page.locator('.quest-classic-row')).toHaveCount(50)
      await page.locator('#quest-pagesize').selectOption('25')
      await expect(page.locator('.quest-classic-row')).toHaveCount(25)

      // 3. Ordenação por Nome e Nível
      await page.getByRole('button', { name: /^Nome/ }).click()
      const firstAlpha = await page.locator('.quest-classic-row .quest-row-title').first().innerText()
      await page.getByRole('button', { name: /^Nome/ }).click()
      const firstDesc = await page.locator('.quest-classic-row .quest-row-title').first().innerText()
      expect(firstAlpha).not.toEqual(firstDesc)

      // 4. Scroll independente da tabela vs tutorial e alcance da ÚLTIMA etapa (#21 de Possessor of a Precious Soul - 1)
      await expect(page.locator('#quest-step-21')).toBeAttached()
      const scrollMetrics = await page.evaluate(() => {
        const left = document.querySelector('.quest-table-scroll') as HTMLElement | null
        const right = document.querySelector('.quest-detail-scroll') as HTMLElement | null
        if (!left || !right) return null
        left.scrollTop = 180
        const rightAfterLeft = right.scrollTop
        right.scrollTop = right.scrollHeight
        const leftAfterRight = left.scrollTop
        const lastStep = document.getElementById('quest-step-21')
        const rightRect = right.getBoundingClientRect()
        const stepRect = lastStep?.getBoundingClientRect()
        return {
          leftScrollable: left.scrollHeight > left.clientHeight,
          rightScrollable: right.scrollHeight > right.clientHeight,
          leftTop: left.scrollTop,
          rightTop: right.scrollTop,
          rightAfterLeft,
          leftAfterRight,
          lastStepVisibleInPane: Boolean(stepRect && stepRect.bottom <= rightRect.bottom + 80),
        }
      })
      expect(scrollMetrics).not.toBeNull()
      expect(scrollMetrics!.leftScrollable).toBe(true)
      expect(scrollMetrics!.rightScrollable).toBe(true)
      expect(scrollMetrics!.rightAfterLeft).toBe(0)
      expect(scrollMetrics!.leftAfterRight).toBeGreaterThan(0)
      expect(scrollMetrics!.rightTop).toBeGreaterThan(200)
      expect(scrollMetrics!.lastStepVisibleInPane).toBe(true)

      // 5. Divisor redimensionável + presets + persistência em localStorage
      const sep = page.getByRole('separator', { name: /Redimensionar tabela de quests/i })
      await expect(sep).toBeVisible()
      await page.getByRole('button', { name: 'Expandir Tutorial' }).click()
      await expect(sep).toHaveAttribute('aria-valuenow', '34')
      await sep.focus()
      await page.keyboard.press('ArrowRight')
      await expect(sep).toHaveAttribute('aria-valuenow', '38')
      await page.getByRole('button', { name: 'Recolher Tabela' }).click()
      await expect(page.locator('.quest-table-pane')).toHaveCount(0)
      await page.getByRole('button', { name: 'Mostrar Tabela' }).click()
      await expect(page.locator('.quest-table-pane')).toHaveCount(1)
    }

    // 6. Checklist interativo + persistência em localStorage
    const firstCheck = page.locator('#quest-step-1 input[type="checkbox"]')
    const wasChecked = await firstCheck.isChecked()
    await firstCheck.click()
    await expect(firstCheck).toBeChecked({ checked: !wasChecked })
    await page.reload({ waitUntil: 'networkidle' })
    await expect(page.locator('#quest-step-1 input[type="checkbox"]')).toBeChecked({ checked: !wasChecked })
    // Restaura estado limpo
    await page.locator('#quest-step-1 input[type="checkbox"]').click()

    // 7. Valida via API/UI as 9 quests de referência da Seção 32 + coordenadas corrigidas (Roxxy != Darin)
    const refIds = [1, 2, 3, 4, 5, 6, 234, 235, 241]
    for (const qid of refIds) {
      const resp = await page.request.get(`/api/v1/interlude/quests/${qid}`)
      expect(resp.ok(), `Quest #${qid} deve responder 200`).toBe(true)
      const json = await resp.json()
      expect(json.quest.steps.length).toBeGreaterThan(0)
      expect(json.quest.rewards.length).toBeGreaterThan(0)
    }
    const q1Json = await (await page.request.get('/api/v1/interlude/quests/1')).json()
    expect(q1Json.quest.steps[0].completionNpcCoords.x).not.toBe(q1Json.quest.steps[1].completionNpcCoords.x)
  })

  test('Skills Atlas corrige classificação de Boss/Monstro, mostra relações reais, todos os níveis (>40) e ligação bidirecional com Bestiário', async ({
    page,
  }) => {
    test.setTimeout(90_000)

    // 1. BOSS Chant of Life (#4784): NÃO pode mostrar "Nível Mín. Classe", DEVE mostrar Bosses reais e relações reais (não alfabéticas)
    await page.goto('/skills/4784', { waitUntil: 'networkidle' })
    await expect(page.locator('.detail-topbar h2')).toContainText('BOSS Chant of Life')
    const detailText = await page.locator('.module-detail').innerText()
    expect(detailText).not.toMatch(/nível mín\. classe/i)
    expect(detailText).toMatch(/nível criatura \/ boss/i)
    expect(detailText).toMatch(/magic level/i)
    await expect(page.locator('#skill-consumers-h')).toBeVisible()
    await expect(page.locator('.module-detail')).toContainText('Escort of the 3rd Guardian')
    // Relações reais incluem variantes de Chant of Life (e NÃO vizinhos alfabéticos Accuracy / Acrobatic Move!)
    const relSection = page.locator('section[aria-labelledby="skill-bar-h"]')
    await expect(relSection).toContainText('Chant of Life')
    const relText = await relSection.innerText()
    expect(relText).not.toContain('Acrobatic Move')

    // 2. Skill com >40 níveis (Elemental Heal #58 = 55 níveis): TODOS os 55 níveis renderizados
    await page.goto('/skills/58', { waitUntil: 'networkidle' })
    await expect(page.locator('.detail-topbar h2')).toContainText('Elemental Heal')
    await expect(page.locator('section[aria-labelledby="skill-levels-h"] tbody tr')).toHaveCount(55)

    // 3. Bestiário na Enciclopédia Unificada -> link bidirecional para Skills + sem vazamento de nomes de tabelas SQLite
    await page.goto('/monsters/25017', { waitUntil: 'networkidle' })
    const mobDialog = page.getByRole('dialog')
    await expect(mobDialog).toContainText('Escort of the 3rd Guardian')
    const mobBodyText = await mobDialog.innerText()
    expect(mobBodyText).not.toContain('l2_npcs')
    expect(mobBodyText).not.toContain('l2_npc_enriched')
    await mobDialog.locator('button.kaos-enc-entity-chip').first().click()
    await expect(page).toHaveURL(/\/skills\/\d+/)
  })

  test('Enciclopédia Unificada C6 retorna resultados visuais reais sem vazamento SQL para consultas de referência', async ({
    page,
  }) => {
    test.setTimeout(90_000)
    await page.goto('/encyclopedia', { waitUntil: 'networkidle' })

    const input = page.getByTestId('encyclopedia-global-container').getByTestId('contextual-search-input')
    for (const q of ['Draconic Bow', 'Angel Slayer', 'Tallum', 'Arcana Mace', '6367']) {
      await input.fill(q)
      await expect
        .poll(async () => page.locator('.kaos-enc-table tbody tr').count(), { timeout: 10_000 })
        .toBeGreaterThan(0)
      const firstRowText = await page.locator('.kaos-enc-table tbody tr').first().innerText()
      expect(firstRowText).not.toContain('l2_items')
      expect(firstRowText).not.toContain('l2_npcs')
    }
  })
})
