import assert from 'node:assert/strict'
import test from 'node:test'
import { createKaosServer, validateAiEndpointUrl, validateExternalWebhookUrl } from './kaos-server.mjs'
import { generateTotpCode, isLocalhostRequest } from './admin-engine.mjs'

test('anti-SSRF bloqueia IPs privados, localhost, metadata cloud e HTTP inseguro em webhooks', () => {
  assert.equal(validateExternalWebhookUrl('http://discord.com/api/webhooks/1/2').allowed, false)
  assert.equal(validateExternalWebhookUrl('https://127.0.0.1/hook').allowed, false)
  assert.equal(validateExternalWebhookUrl('https://169.254.169.254/latest/meta-data/').allowed, false)
  assert.equal(validateExternalWebhookUrl('https://192.168.1.10/hook').allowed, false)
  assert.equal(validateExternalWebhookUrl('https://10.0.0.5/hook').allowed, false)
  assert.equal(validateExternalWebhookUrl('https://discord.com/api/webhooks/123456/token').allowed, true)
})

test('endpoint de IA permite apenas localhost ou hosts explicitamente autorizados', () => {
  assert.equal(validateAiEndpointUrl('http://127.0.0.1:11434', '').allowed, true)
  assert.equal(validateAiEndpointUrl('https://evil.example.com', '').allowed, false)
  assert.equal(validateAiEndpointUrl('https://ai.meuservidor.local', 'ai.meuservidor.local').allowed, true)
})

test('servidor monólito responde /api/health, /api/metrics, /api/auth/discord/status e rejeita SSRF', async () => {
  const server = createKaosServer()
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  const base = `http://127.0.0.1:${port}`

  try {
    const health = await fetch(`${base}/api/health`).then((r) => r.json())
    assert.equal(health.ok, true)
    assert.equal(health.sqlite.ok, true)

    const metrics = await fetch(`${base}/api/metrics`).then((r) => r.json())
    assert.equal(metrics.ok, true)
    assert.ok(metrics.processRssMB > 0)

    const auth = await fetch(`${base}/api/auth/discord/status`).then((r) => r.json())
    assert.equal(auth.ok, true)

    const ssrfResp = await fetch(`${base}/api/webhooks/dispatch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ platform: 'custom-webhook', targetUrl: 'https://127.0.0.1/steal', text: 'test' }),
    })
    assert.equal(ssrfResp.status, 403)

    // Visitante / cookie adulterado deve receber 401
    const unauthClan = await fetch(`${base}/api/tenants/clan/clan-kaos-pilot`)
    assert.equal(unauthClan.status, 401)
    const forgedClan = await fetch(`${base}/api/tenants/clan/clan-kaos-pilot`, {
      headers: { Cookie: 'kaos_eval_session=forged.invalidsignature' },
    })
    assert.equal(forgedClan.status, 401)

    // Emitir sessão HMAC assinada de Líder do Clan KAOS
    const leaderLogin = await fetch(`${base}/api/auth/local-eval-session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'clan-leader' }),
    })
    assert.equal(leaderLogin.status, 200)
    const leaderCookie = leaderLogin.headers.get('set-cookie').split(';')[0]

    // Líder KAOS acessa seu próprio clan e sua comunicação oficial (200), mas é BLOQUEADO em clan adversário (403)!
    assert.equal((await fetch(`${base}/api/tenants/clan/clan-kaos-pilot`, { headers: { Cookie: leaderCookie } })).status, 200)
    assert.equal((await fetch(`${base}/api/tenants/clan/clan-kaos-pilot/comms`, { method: 'POST', headers: { Cookie: leaderCookie } })).status, 200)
    assert.equal((await fetch(`${base}/api/tenants/clan/clan-rival-isolated`, { headers: { Cookie: leaderCookie } })).status, 403)

    // CP Líder acessa clan KAOS (200), mas é BLOQUEADO de alterar comunicação oficial do clan (403)!
    const cpLogin = await fetch(`${base}/api/auth/local-eval-session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'cp-leader' }),
    })
    const cpCookie = cpLogin.headers.get('set-cookie').split(';')[0]
    assert.equal((await fetch(`${base}/api/tenants/clan/clan-kaos-pilot`, { headers: { Cookie: cpCookie } })).status, 200)
    assert.equal((await fetch(`${base}/api/tenants/clan/clan-kaos-pilot/comms`, { method: 'POST', headers: { Cookie: cpCookie } })).status, 403)

    // KAOS API v1 — Validação dos endpoints estruturados locais (SQLite, 0 rede externa)
    const apiRoot = await fetch(`${base}/api/v1/interlude`).then((r) => r.json())
    assert.equal(apiRoot.ok, true)
    assert.equal(apiRoot.counts.items, 9206)
    assert.equal(apiRoot.counts.npcs, 6472)
    assert.equal(apiRoot.counts.monsters, 3150)
    assert.equal(apiRoot.counts.dropsAndSpoils, 29531)
    assert.equal(apiRoot.counts.spawns, 40878)
    assert.equal(apiRoot.counts.quests, 341)
    assert.equal(apiRoot.counts.questsAcisSql, 328)
    assert.equal(apiRoot.counts.uniqueSkills, 2618)
    assert.equal(apiRoot.counts.playableSkills, 677)
    assert.equal(apiRoot.counts.playableSkillsWithIcons, 677)
    assert.equal(apiRoot.counts.classes, 89)
    assert.equal(apiRoot.counts.armorSets, 51)
    assert.equal(apiRoot.counts.hennas, 180)
    assert.equal(apiRoot.counts.locations, 209)
    assert.equal(apiRoot.counts.regions, 19)

    // Interlude C6 Only: quest #127 (Kamael) removida do catálogo ativo + skills player classificadas + recompensas na listagem
    assert.equal((await fetch(`${base}/api/v1/interlude/quests/127`)).status, 404)
    const playerSkillsApi = await fetch(`${base}/api/v1/interlude/skills?category=player&limit=5`).then((r) => r.json())
    assert.equal(playerSkillsApi.ok, true)
    assert.equal(playerSkillsApi.total, 677)
    assert.ok(playerSkillsApi.items.every((s) => Boolean(s.icon_file)))

    // Skill Asset & Data Quality Pipeline: cobertura separada por universo/estados + Raid Bosses + zero 'none'
    const skillsCovApi = await fetch(`${base}/api/v1/interlude/skills/coverage`).then((r) => r.json())
    assert.equal(skillsCovApi.ok, true)
    assert.equal(skillsCovApi.skillsCoverage.universes.catalog_all.skillIdIdentified, 2618)
    assert.equal(skillsCovApi.skillsCoverage.universes.player.iconRefIdentified, 670)
    assert.equal(skillsCovApi.skillsCoverage.universes.raid_boss.skillIdIdentified, 248)
    assert.equal(skillsCovApi.skillsCoverage.universes.catalog_all.commerciallyApprovedLicensed, 0)
    const raidSkillsApi = await fetch(`${base}/api/v1/interlude/skills?category=raid_boss&limit=5`).then((r) => r.json())
    assert.equal(raidSkillsApi.ok, true)
    assert.equal(raidSkillsApi.total, 248)
    const npcWindStrike = await fetch(`${base}/api/v1/interlude/skills/4001`).then((r) => r.json())
    assert.equal(npcWindStrike.ok, true)
    assert.equal(npcWindStrike.description, null)
    assert.equal(npcWindStrike.descriptionSource, 'structured_derived')
    assert.ok(typeof npcWindStrike.structuredSummaryPt === 'string' && npcWindStrike.structuredSummaryPt.length > 10)

    const questByReward = await fetch(`${base}/api/v1/interlude/quests?reward=Necklace%20of%20Knowledge&limit=5`).then((r) => r.json())
    assert.equal(questByReward.ok, true)
    assert.ok(questByReward.items.some((q) => q.id === 1 && q.rewards.some((rw) => rw.gameItemId === 906 && rw.icon === 'accessary_necklace_of_knowledge_i00.png')))

    const enrichedMob = await fetch(`${base}/api/v1/interlude/monsters/18001`).then((r) => r.json())
    assert.equal(enrichedMob.ok, true)
    assert.ok(enrichedMob.enriched && enrichedMob.enriched.str > 0 && enrichedMob.enriched.race)

    const adena = await fetch(`${base}/api/v1/interlude/items/57`).then((r) => r.json())
    assert.equal(adena.ok, true)
    assert.equal(adena.item.name, 'Adena')
    assert.ok(adena.droppedBy.length > 0)

    const setsApi = await fetch(`${base}/api/v1/interlude/armor-sets`).then((r) => r.json())
    assert.equal(setsApi.total, 51)
    assert.ok(setsApi.items.every((s) => typeof s.total_armor_pdef === 'number' && s.total_armor_pdef > 0))

    const searchApi = await fetch(`${base}/api/v1/interlude/search?q=Draconic`).then((r) => r.json())
    assert.equal(searchApi.ok, true)
    assert.ok(searchApi.items.length > 0)

    // KAOS API First Gateway — Provedores, RBAC Admin, Anti-SSRF, Cache TTL hit/miss/clear e Fallback Offline
    const gwList = await fetch(`${base}/api/gateway/providers`).then((r) => r.json())
    assert.equal(gwList.ok, true)
    assert.ok(gwList.providers.length >= 4)

    // Visitante e CP Líder NÃO podem alterar configuração nem limpar cache do Gateway (401 / 403)
    assert.equal(
      (
        await fetch(`${base}/api/gateway/providers/config`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: 'l2api-remote', cacheTtlSec: 300 }),
        })
      ).status,
      401,
    )
    assert.equal(
      (
        await fetch(`${base}/api/gateway/providers/config`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: cpCookie },
          body: JSON.stringify({ id: 'l2api-remote', cacheTtlSec: 300 }),
        })
      ).status,
      403,
    )
    assert.equal((await fetch(`${base}/api/gateway/cache/clear`, { method: 'POST', headers: { Cookie: cpCookie } })).status, 403)

    // Emitir sessão Admin local e testar proteção anti-SSRF + atualização sem rebuild
    const adminLogin = await fetch(`${base}/api/auth/local-eval-session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'admin' }),
    })
    assert.equal(adminLogin.status, 200)
    const adminCookie = adminLogin.headers.get('set-cookie').split(';')[0]

    const ssrfProviderResp = await fetch(`${base}/api/gateway/providers/config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ id: 'l2api-remote', baseUrl: 'https://127.0.0.1/evil' }),
    })
    assert.equal(ssrfProviderResp.status, 403)

    const validUpdate = await fetch(`${base}/api/gateway/providers/config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ id: 'l2api-remote', cacheTtlSec: 600, timeoutMs: 3500 }),
    })
    assert.equal(validUpdate.status, 200)

    // Consulta com fallback offline determinístico + comprovação real de Cache TTL (miss -> hit -> clear -> miss)
    const firstCall = await fetch(`${base}/api/gateway/interlude/items/57?forceOffline=1`).then((r) => r.json())
    assert.equal(firstCall.ok, true)
    assert.equal(firstCall.data.name, 'Adena')
    assert.equal(firstCall.gateway.providerUsed, 'kaos-local-sqlite')
    assert.equal(firstCall.gateway.fallbackUsed, true)
    assert.equal(firstCall.gateway.cacheStatus, 'miss')

    const secondCall = await fetch(`${base}/api/gateway/interlude/items/57?forceOffline=1`).then((r) => r.json())
    assert.equal(secondCall.ok, true)
    assert.equal(secondCall.gateway.cacheStatus, 'hit')
    assert.equal(typeof secondCall.gateway.cacheAgeSec, 'number')

    // Verifica exposição de circuitBreaker e adaptador independente l2tools-public-api
    const gwAfter = await fetch(`${base}/api/gateway/providers`).then((r) => r.json())
    const l2tProv = gwAfter.providers.find((p) => p.id === 'l2tools-public-api')
    assert.ok(l2tProv)
    assert.equal(l2tProv.circuitBreaker.state, 'closed')

    const clearResp = await fetch(`${base}/api/gateway/cache/clear`, { method: 'POST', headers: { Cookie: adminCookie } }).then((r) => r.json())
    assert.equal(clearResp.ok, true)
    assert.ok(clearResp.clearedEntries >= 1)

    const thirdCall = await fetch(`${base}/api/gateway/interlude/items/57?forceOffline=1`).then((r) => r.json())
    assert.equal(thirdCall.gateway.cacheStatus, 'miss')

    // UX Governance: persistência de sessão /api/auth/me + /api/auth/logout + proteção de webhook de teste
    const meVisitor = await fetch(`${base}/api/auth/me`).then((r) => r.json())
    assert.equal(meVisitor.session, null)

    const meAdmin = await fetch(`${base}/api/auth/me`, { headers: { Cookie: adminCookie } }).then((r) => r.json())
    assert.equal(meAdmin.session.role, 'admin')

    const caps = await fetch(`${base}/api/webhooks/capabilities`).then((r) => r.json())
    assert.equal(caps.ok, true)
    assert.equal(typeof caps.hasAuthorizedTestWebhook, 'boolean')

    // Visitante não pode usar webhook de teste configurado no servidor
    const unauthTestHook = await fetch(`${base}/api/webhooks/dispatch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ platform: 'discord-webhook', useAuthorizedTestWebhook: true, discordPayload: { content: 'hi' } }),
    })
    assert.equal(unauthTestHook.status, 403)

    // Logout limpa o cookie HttpOnly
    const logoutResp = await fetch(`${base}/api/auth/logout`, { method: 'POST' })
    assert.equal(logoutResp.status, 200)
    assert.ok((logoutResp.headers.get('set-cookie') ?? '').includes('Max-Age=0'))

    // KAOS 9.0 + C6 Only: paginação filtrada em /skills (retorna total filtrado, 0 stubs Test/none ativos) + /classes (id=0 -> parent_class_id=0) + Soulshot B multi-token
    const skillsActiveP1 = await fetch(`${base}/api/v1/interlude/skills?operateType=OP_ACTIVE&limit=20&offset=0`).then((r) => r.json())
    assert.equal(skillsActiveP1.ok, true)
    assert.ok(typeof skillsActiveP1.total === 'number' && skillsActiveP1.total > 1700)
    assert.equal(skillsActiveP1.excludedStubsCount, 0)
    assert.equal(skillsActiveP1.items.length, 20)
    const lastOffset = Math.max(0, skillsActiveP1.total - 20)
    const skillsActiveLast = await fetch(`${base}/api/v1/interlude/skills?operateType=OP_ACTIVE&limit=20&offset=${lastOffset}`).then((r) => r.json())
    assert.equal(skillsActiveLast.ok, true)
    assert.equal(skillsActiveLast.items.some((s) => /test/i.test(s.name) || s.name.toLowerCase() === 'none'), false)

    // Expertise (#239) continua acessível com rótulos por nível (Lv.1 Expertise D .. Lv.5 Expertise S)
    const expertiseS = await fetch(`${base}/api/v1/interlude/skills/239`).then((r) => r.json())
    assert.equal(expertiseS.ok, true)
    assert.ok(expertiseS.name.includes('Expertise'))
    assert.equal(expertiseS.levels[0].name, 'Expertise D')
    assert.equal(expertiseS.levels[4].name, 'Expertise S')

    // /classes preserva id=0 (Human Fighter) e parent_class_id=0 (Warrior)
    const classesRes = await fetch(`${base}/api/v1/interlude/classes`).then((r) => r.json())
    assert.equal(classesRes.total, 89)
    const hf = classesRes.items.find((c) => c.id === 0)
    const warrior = classesRes.items.find((c) => c.name === 'Warrior')
    assert.equal(hf?.name, 'Human Fighter')
    assert.equal(warrior?.parent_class_id, 0)

    // Busca multi-token "Soulshot B" retorna IDs distintos (consumível #1465, receita #1806, pacote #5137)
    const ssB = await fetch(`${base}/api/v1/interlude/items?q=Soulshot%20B&limit=20`).then((r) => r.json())
    assert.equal(ssB.ok, true)
    assert.ok(ssB.items.some((i) => i.id === 1465))
    assert.ok(ssB.items.some((i) => i.id === 1806))
    assert.ok(ssB.items.some((i) => i.id === 5137))

    // KAOS Interlude C6 Only Quests (341 oficiais C6, #127 Kamael arquivada fora do catálogo ativo, 100% com recompensas verificadas)
    const questsAll = await fetch(`${base}/api/v1/interlude/quests?limit=400`).then((r) => r.json())
    assert.equal(questsAll.ok, true)
    assert.equal(questsAll.total, 341)
    assert.equal(questsAll.items.length, 341)
    assert.ok(questsAll.items.every((q) => Array.isArray(q.rewards) && q.rewards.length >= 1))

    const q350Resp = await fetch(`${base}/api/v1/interlude/quests/350`)
    assert.equal(q350Resp.status, 200)
    const q350 = await q350Resp.json()
    assert.equal(q350.ok, true)
    assert.equal(q350.quest.gameQuestId, 350)
    assert.equal(q350.quest.nameEn, 'Enhance Your Weapon')
    assert.equal(q350.quest.steps.length, 4)
    assert.ok(q350.quest.startingNpcs.some((n) => n.id === 30115))
    assert.ok(q350.quest.rewards.some((r) => r.gameItemId === 4629))

    // #127 Kamael removida do catálogo ativo Interlude C6
    const q127Resp = await fetch(`${base}/api/v1/interlude/quests/127`)
    assert.equal(q127Resp.status, 404)

    const onlyL2sIds = [25, 120, 334, 335, 336, 343, 386, 501, 503, 504, 505, 635, 655]
    for (const qid of onlyL2sIds) {
      const r = await fetch(`${base}/api/v1/interlude/quests/${qid}`)
      assert.equal(r.status, 200, `Quest #${qid} deveria responder 200`)
      const body = await r.json()
      assert.equal(body.quest.gameQuestId, qid)
      assert.ok(body.quest.steps.length >= 1, `Quest #${qid} deve ter etapas reais`)
      assert.equal(body.quest.reconciliationStatus, 'l2-servera-and-client')
    }

    const q404 = await fetch(`${base}/api/v1/interlude/quests/999999`)
    assert.equal(q404.status, 404)

    // Auditoria Funcional Integral — Recipe: Arcana Mace (60%) #6899 + deep-links por slug/ID em items, monsters, skills e recipes
    const r6899 = await fetch(`${base}/api/v1/interlude/recipes/6899`).then((r) => r.json())
    assert.equal(r6899.ok, true)
    assert.equal(r6899.recipe.recipe_item_id, 6899)
    assert.equal(r6899.recipe.product_name, 'Arcana Mace')
    assert.equal(r6899.recipe.success_rate, 60)
    assert.equal(r6899.ingredients.length, 9)
    assert.ok(r6899.intermediateRecipes.length >= 4, 'Deve expandir intermediários (Warsmith Holder, Mithril Alloy, Synthetic Cokes, DMP)')
    assert.ok(r6899.baseMaterials.length >= 8, 'Deve consolidar matérias-primas base')
    assert.equal(r6899.provenance.recipeItemId, 6899)

    const itemSlug = await fetch(`${base}/api/v1/interlude/items/recipe-arcana-mace-60-6899`).then((r) => r.json())
    assert.equal(itemSlug.ok, true)
    assert.equal(itemSlug.item.id, 6899)
    assert.equal(itemSlug.recipes.length, 1)

    const mobSlug = await fetch(`${base}/api/v1/interlude/monsters/zaken`).then((r) => r.json())
    assert.equal(mobSlug.ok, true)
    assert.equal(mobSlug.npc.id, 29022)
    assert.ok(mobSlug.drops.some((d) => d.icon_file === 'accessory_earring_of_zaken_i00.png'))

    const skillSlug = await fetch(`${base}/api/v1/interlude/skills/expertise-s`).then((r) => r.json())
    assert.equal(skillSlug.ok, true)
    assert.equal(skillSlug.skillId, 239)
    assert.equal(skillSlug.iconFile, 'skill0239.png')

    // Original Assets Engine: Gateway /api/assets/icon/:file + proteção traversal + cobertura 13 categorias
    const iconResp = await fetch(`${base}/api/assets/icon/weapon_small_sword_i00.png`)
    assert.equal(iconResp.status, 200)
    assert.equal(iconResp.headers.get('content-type'), 'image/png')

    const badIconResp = await fetch(`${base}/api/assets/icon/..%2F..%2Fetc%2Fpasswd`)
    assert.equal(badIconResp.status, 400)

    const assetsCov = await fetch(`${base}/api/v1/interlude/assets/coverage`).then((r) => r.json())
    assert.equal(assetsCov.ok, true)
    assert.equal(assetsCov.assetsCoverage.categories.length, 14)
    assert.ok(assetsCov.assetsCoverage.categories.every((c) => c.validationStates && typeof c.validationStates.mapped === 'number' && typeof c.validationStates.available === 'number'))
    assert.equal(assetsCov.assetsCoverage.physicalIntegrity.corruptedFilesCount, 0)
    assert.equal(assetsCov.assetsCoverage.physicalIntegrity.nonL2LocalItemIcons.length, 0)
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
})

test('Arquitetura Administrativa Independente: 2FA TOTP, noindex, moderação de mídia, CMS live sem redeploy e revogação de sessão', async () => {
  const adminServer = createKaosServer({ mode: 'admin' })
  await new Promise((resolve) => adminServer.listen(0, '127.0.0.1', resolve))
  const { port } = adminServer.address()
  const base = `http://127.0.0.1:${port}`

  try {
    // 1. Subdomínio administrativo bloqueia robôs (noindex + robots.txt Disallow: /)
    const robots = await fetch(`${base}/robots.txt`)
    assert.equal(robots.status, 200)
    assert.match(await robots.text(), /Disallow:\s*\//)
    assert.match(robots.headers.get('x-robots-tag') || '', /noindex/i)

    // 2. API administrativa bloqueia acesso anônimo (401)
    assert.equal((await fetch(`${base}/api/admin/dashboard`)).status, 401)

    // 3. Login Etapa 1 (credenciais -> pending_2fa; ainda bloqueado no dashboard 403!)
    const loginResp = await fetch(`${base}/api/admin/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: process.env.KAOS_ADMIN_BOOTSTRAP_USER || 'kaos-admin',
        password: process.env.KAOS_ADMIN_BOOTSTRAP_PASS || 'KaosAdmin#C6!',
      }),
    })
    assert.equal(loginResp.status, 200)
    const setCookie = loginResp.headers.get('set-cookie') || ''
    assert.match(setCookie, /HttpOnly/i)
    assert.match(setCookie, /SameSite=Strict/i)
    const adminCookie = setCookie.split(';')[0]
    const loginJson = await loginResp.json()
    assert.equal(loginJson.requires2fa, true)
    assert.equal((await fetch(`${base}/api/admin/dashboard`, { headers: { Cookie: adminCookie } })).status, 403)

    // 4. 2FA inválido rejeitado (401); 2FA TOTP RFC 6238 válido aceito (200)
    const bad2fa = await fetch(`${base}/api/admin/auth/verify-2fa`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ code: '000000' }),
    })
    assert.equal(bad2fa.status, 401)

    const validTotp = generateTotpCode(process.env.KAOS_ADMIN_BOOTSTRAP_TOTP || 'JBSWY3DPEHPK3PXP')
    const ok2fa = await fetch(`${base}/api/admin/auth/verify-2fa`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ code: validTotp }),
    })
    assert.equal(ok2fa.status, 200)
    const ok2faJson = await ok2fa.json()
    assert.equal(ok2faJson.authenticated, true)

    // 5. Contribuição pública com PNG real entra como pending e mídia fica bloqueada (403) até aprovação
    const tinyPngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
    const contribResp = await fetch(`${base}/api/v1/public/contributions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'screenshot',
        title: 'Print Teste Moderação C6',
        description: 'Evidência enviada pelo site público',
        entityRef: 'Quest #350',
        authorName: 'TesterC6',
        mediaBase64: tinyPngBase64,
        mediaMime: 'image/png',
      }),
    })
    assert.equal(contribResp.status, 201)
    const contribJson = await contribResp.json()
    assert.equal(contribJson.status, 'pending')

    // Antes da aprovação: NÃO aparece na listagem pública e mídia retorna 403 para anônimo
    const pubBefore = await fetch(`${base}/api/v1/public/contributions`).then((r) => r.json())
    assert.equal(pubBefore.items.some((i) => i.id === contribJson.id), false)
    const modList = await fetch(`${base}/api/admin/moderation?status=pending`, { headers: { Cookie: adminCookie } }).then((r) => r.json())
    const pendingRec = modList.items.find((i) => i.id === contribJson.id)
    assert.ok(pendingRec && pendingRec.media_path)
    assert.equal((await fetch(`${base}${pendingRec.media_path}`)).status, 403)

    // Aprovação no Admin -> aparece AUTOMATICAMENTE no público e mídia retorna 200 image/png!
    const approveResp = await fetch(`${base}/api/admin/moderation/${contribJson.id}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ note: 'Validado C6' }),
    })
    assert.equal(approveResp.status, 200)
    const pubAfter = await fetch(`${base}/api/v1/public/contributions`).then((r) => r.json())
    assert.equal(pubAfter.items.some((i) => i.id === contribJson.id), true)
    const mediaPublicResp = await fetch(`${base}${pendingRec.media_path}`)
    assert.equal(mediaPublicResp.status, 200)
    assert.equal(mediaPublicResp.headers.get('content-type'), 'image/png')

    // 6. CMS: publicação aprovada aparece AUTOMATICAMENTE no feed público sem redeploy
    const uniqueTitle = `Patch Note Live ${Date.now()}`
    const postResp = await fetch(`${base}/api/admin/cms/posts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ kind: 'patch-note', title: uniqueTitle, summary: 'Resumo C6', body: 'Detalhes', status: 'published' }),
    })
    assert.equal(postResp.status, 201)
    const feedJson = await fetch(`${base}/api/v1/public/feed?kind=patch-note`).then((r) => r.json())
    assert.equal(feedJson.items.some((p) => p.title === uniqueTitle), true)

    // 6b. ADR-031 Apoiadores, Hall of Clans & Banners: CRUD isolado 2FA + magic-byte upload + sync público + limpeza
    assert.equal((await fetch(`${base}/api/admin/supporters`)).status, 401)
    const badSupUpload = await fetch(`${base}/api/admin/supporters/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ kind: 'banner', base64: Buffer.from('<script>alert(1)</script>').toString('base64') }),
    })
    assert.equal(badSupUpload.status, 400)

    const validPngB64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
    const okSupUpload = await fetch(`${base}/api/admin/supporters/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ kind: 'test-flag', dataUrl: `data:image/png;base64,${validPngB64}` }),
    }).then((r) => r.json())
    assert.equal(okSupUpload.ok, true)
    assert.match(okSupUpload.url, /^\/uploads\/supporters\/test-flag-[a-f0-9]+\.png$/)
    assert.equal((await fetch(`${base}${okSupUpload.url}`)).headers.get('content-type'), 'image/png')

    const srvRes = await fetch(`${base}/api/admin/supporters/servers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ name: 'Test Server C6', chronicle: 'Interlude C6', rates: 'x10', logoUrl: okSupUpload.url, websiteUrl: 'https://example.org', active: true }),
    }).then((r) => r.json())
    assert.equal(srvRes.ok, true)

    const clanRes = await fetch(`${base}/api/admin/supporters/clans`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ name: 'Test Clan C6', tag: 'TST', serverName: 'Test Server C6', leaderName: 'Leader', bannerUrl: okSupUpload.url, active: true }),
    }).then((r) => r.json())
    assert.equal(clanRes.ok, true)

    const banRes = await fetch(`${base}/api/admin/supporters/banners`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ title: 'Test Banner', advertiser: 'Test', placement: 'servers_banner', format: '970x90', imageUrl: okSupUpload.url, targetUrl: 'https://example.org', active: true }),
    }).then((r) => r.json())
    assert.equal(banRes.ok, true)

    const pubSup = await fetch(`${base}/api/v1/supporters`).then((r) => r.json())
    assert.equal(pubSup.ok, true)
    assert.ok(pubSup.servers.some((s) => s.id === srvRes.server.id))
    assert.ok(pubSup.clans.some((c) => c.id === clanRes.clan.id))
    assert.ok(pubSup.banners.some((b) => b.id === banRes.banner.id))

    await fetch(`${base}/api/v1/supporters/banners/${banRes.banner.id}/event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: 'impression' }),
    })
    await fetch(`${base}/api/v1/supporters/banners/${banRes.banner.id}/event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: 'click' }),
    })
    const admSup = await fetch(`${base}/api/admin/supporters`, { headers: { Cookie: adminCookie } }).then((r) => r.json())
    const trackedBan = admSup.banners.find((b) => b.id === banRes.banner.id)
    assert.equal(trackedBan.impressions, 1)
    assert.equal(trackedBan.clicks, 1)

    await fetch(`${base}/api/admin/supporters/servers/${srvRes.server.id}`, { method: 'DELETE', headers: { Cookie: adminCookie } })
    await fetch(`${base}/api/admin/supporters/clans/${clanRes.clan.id}`, { method: 'DELETE', headers: { Cookie: adminCookie } })
    await fetch(`${base}/api/admin/supporters/banners/${banRes.banner.id}`, { method: 'DELETE', headers: { Cookie: adminCookie } })

    // 7. Revogação imediata da sessão administrativa
    const revokeResp = await fetch(`${base}/api/admin/auth/sessions/${encodeURIComponent(ok2faJson.sessionId)}/revoke`, {
      method: 'POST',
      headers: { Cookie: adminCookie },
    })
    assert.equal(revokeResp.status, 200)
    assert.equal((await fetch(`${base}/api/admin/dashboard`, { headers: { Cookie: adminCookie } })).status, 401)
  } finally {
    await new Promise((resolve) => adminServer.close(resolve))
  }
})

test('Identidade Google OAuth 2.0 / OIDC PKCE S256: RS256 JWKS, perfil automático, comentários/votos, retorno contextual, isolamento admin e exclusão LGPD', async () => {
  const crypto = await import('node:crypto')
  const http = await import('node:http')

  // Criar par RSA-2048 efêmero e mock IdP OIDC local exclusivamente para teste criptográfico real
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 })
  const pubJwk = { ...publicKey.export({ format: 'jwk' }), kid: 'kaos-test-key-1', use: 'sig', alg: 'RS256' }
  let capturedChallenge = ''
  let capturedNonce = ''

  const mockIdp = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://127.0.0.1')
    if (u.pathname === '/jwks') {
      res.writeHead(200, { 'Content-Type': 'application/json' })
      return res.end(JSON.stringify({ keys: [pubJwk] }))
    }
    if (u.pathname === '/token' && req.method === 'POST') {
      let body = ''
      req.on('data', (c) => (body += c))
      req.on('end', () => {
        const params = new URLSearchParams(body)
        // Validar PKCE S256 no IdP
        const verifier = params.get('code_verifier') || ''
        const expectedChallenge = crypto.createHash('sha256').update(verifier).digest('base64url')
        if (expectedChallenge !== capturedChallenge) {
          res.writeHead(400, { 'Content-Type': 'application/json' })
          return res.end(JSON.stringify({ error: 'invalid_grant' }))
        }
        const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid: 'kaos-test-key-1' })).toString('base64url')
        const nowSec = Math.floor(Date.now() / 1000)
        const payload = Buffer.from(
          JSON.stringify({
            iss: 'https://accounts.google.com',
            aud: 'kaos-test-google-client',
            sub: 'google-sub-test-9999',
            email: 'privado.teste@example.com',
            name: 'Nome Pessoal Privado',
            picture: 'https://example.com/avatar.png',
            nonce: capturedNonce,
            iat: nowSec,
            exp: nowSec + 300,
          }),
        ).toString('base64url')
        const sig = crypto.createSign('RSA-SHA256').update(`${header}.${payload}`).end().sign(privateKey, 'base64url')
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ access_token: 'mock-at', id_token: `${header}.${payload}.${sig}` }))
      })
      return
    }
    res.writeHead(404)
    res.end()
  })

  await new Promise((resolve) => mockIdp.listen(0, '127.0.0.1', resolve))
  const idpPort = mockIdp.address().port
  const prevEnv = {
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
    KAOS_GOOGLE_AUTH_URL: process.env.KAOS_GOOGLE_AUTH_URL,
    KAOS_GOOGLE_TOKEN_URL: process.env.KAOS_GOOGLE_TOKEN_URL,
    KAOS_GOOGLE_JWKS_URL: process.env.KAOS_GOOGLE_JWKS_URL,
  }
  process.env.GOOGLE_CLIENT_ID = 'kaos-test-google-client'
  process.env.GOOGLE_CLIENT_SECRET = 'kaos-test-google-secret'
  process.env.KAOS_GOOGLE_AUTH_URL = `http://127.0.0.1:${idpPort}/auth`
  process.env.KAOS_GOOGLE_TOKEN_URL = `http://127.0.0.1:${idpPort}/token`
  process.env.KAOS_GOOGLE_JWKS_URL = `http://127.0.0.1:${idpPort}/jwks`

  const server = createKaosServer({ mode: 'public' })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  const base = `http://127.0.0.1:${port}`

  try {
    // 1. Iniciar Authorization Code Flow + PKCE S256 com returnTo contextual
    const startResp = await fetch(`${base}/api/auth/google/start?returnTo=%2Fquests%2F350`, { redirect: 'manual' })
    assert.equal(startResp.status, 302)
    const loc = new URL(startResp.headers.get('location'))
    assert.equal(loc.searchParams.get('scope'), 'openid email profile')
    assert.equal(loc.searchParams.get('code_challenge_method'), 'S256')
    const state = loc.searchParams.get('state')
    capturedChallenge = loc.searchParams.get('code_challenge')
    capturedNonce = loc.searchParams.get('nonce')
    assert.ok(state && capturedChallenge && capturedNonce)

    // 2. Callback troca código com PKCE + valida RS256 JWKS + redireciona para /quests/350 com cookie HttpOnly
    const cbResp = await fetch(`${base}/api/auth/google/callback?code=auth-code-123&state=${encodeURIComponent(state)}`, {
      redirect: 'manual',
    })
    assert.equal(cbResp.status, 302)
    assert.equal(cbResp.headers.get('location'), '/quests/350')
    const userSetCookie = cbResp.headers.get('set-cookie') || ''
    assert.match(userSetCookie, /kaos_user_sid=/i)
    assert.match(userSetCookie, /HttpOnly/i)
    const userCookie = userSetCookie.split(';')[0]

    // 3. Reuso de state bloqueado (proteção CSRF / replay)
    const replayResp = await fetch(`${base}/api/auth/google/callback?code=auth-code-123&state=${encodeURIComponent(state)}`, {
      redirect: 'manual',
    })
    assert.equal(replayResp.status, 403)

    // 4. Perfil automático criado e NUNCA recebe permissão administrativa!
    const me = await fetch(`${base}/api/auth/me`, { headers: { Cookie: userCookie } }).then((r) => r.json())
    assert.equal(me.authenticated, true)
    assert.ok(me.user.id.startsWith('usr_'))
    assert.equal(me.user.emailPrivate, 'privado.teste@example.com')
    assert.equal((await fetch(`${base}/api/admin/dashboard`, { headers: { Cookie: userCookie } })).status, 401)

    // 5. Personalizar apelido público e comentar — e-mail/nome pessoal NUNCA aparecem na leitura pública!
    const profResp = await fetch(`${base}/api/auth/profile`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: userCookie },
      body: JSON.stringify({ publicNickname: 'ArqueiroAden', serverName: 'Interlude x4', mainClass: 'Sagittarius' }),
    })
    assert.equal(profResp.status, 200)

    const cPost = await fetch(`${base}/api/v1/public/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: userCookie },
      body: JSON.stringify({ entityRef: 'quest-350', body: 'Dica verificada de Soul Crystal!' }),
    })
    assert.equal(cPost.status, 201)
    const cPostJson = await cPost.json()

    const voteResp = await fetch(`${base}/api/v1/public/comments/${cPostJson.id}/vote`, {
      method: 'POST',
      headers: { Cookie: userCookie },
    })
    assert.equal(voteResp.status, 200)
    assert.equal((await voteResp.json()).upvotes, 1)

    const pubComments = await fetch(`${base}/api/v1/public/comments?entityRef=quest-350`).then((r) => r.json())
    const found = pubComments.items.find((c) => c.id === cPostJson.id)
    assert.ok(found)
    assert.equal(found.author_nickname, 'ArqueiroAden')
    assert.equal(JSON.stringify(found).includes('privado.teste@example.com'), false)
    assert.equal(JSON.stringify(found).includes('Nome Pessoal Privado'), false)

    // 6. Exclusão permanente de conta (LGPD) remove perfil, sessão e comentários
    const delResp = await fetch(`${base}/api/auth/account`, { method: 'DELETE', headers: { Cookie: userCookie } })
    assert.equal(delResp.status, 200)
    const meAfter = await fetch(`${base}/api/auth/me`, { headers: { Cookie: userCookie } }).then((r) => r.json())
    assert.equal(meAfter.authenticated, false)
  } finally {
    for (const [k, v] of Object.entries(prevEnv)) {
      if (v === undefined) delete process.env[k]
      else process.env[k] = v
    }
    await new Promise((resolve) => server.close(resolve))
    await new Promise((resolve) => mockIdp.close(resolve))
  }
})

test('conta administrativa localhost_only é restrita ao localhost e bloqueada em acessos externos e produção', async () => {
  // Validação unitária do guard isLocalhostRequest
  assert.equal(
    isLocalhostRequest({ socket: { remoteAddress: '127.0.0.1' }, headers: { host: 'localhost:4174' } }, '127.0.0.1'),
    true,
  )
  assert.equal(
    isLocalhostRequest({ socket: { remoteAddress: '::1' }, headers: { host: '127.0.0.1:4174' } }, '::1'),
    true,
  )
  assert.equal(
    isLocalhostRequest({ socket: { remoteAddress: '192.168.1.50' }, headers: { host: 'localhost:4174' } }, '192.168.1.50'),
    false,
  )
  assert.equal(
    isLocalhostRequest(
      { socket: { remoteAddress: '127.0.0.1' }, headers: { host: 'localhost:4174', 'x-forwarded-for': '203.0.113.10' } },
      '127.0.0.1',
    ),
    false,
  )
  assert.equal(
    isLocalhostRequest({ socket: { remoteAddress: '127.0.0.1' }, headers: { host: 'admin.kaoswiki.com' } }, '127.0.0.1'),
    false,
  )

  const prevNodeEnv = process.env.NODE_ENV
  try {
    process.env.NODE_ENV = 'production'
    assert.equal(
      isLocalhostRequest({ socket: { remoteAddress: '127.0.0.1' }, headers: { host: 'localhost:4174' } }, '127.0.0.1'),
      false,
    )
  } finally {
    if (prevNodeEnv === undefined) delete process.env.NODE_ENV
    else process.env.NODE_ENV = prevNodeEnv
  }

  // Validação HTTP real contra o servidor administrativo com cabeçalho externo X-Forwarded-For
  const server = createKaosServer({ mode: 'admin' })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  const base = `http://127.0.0.1:${port}`
  try {
    const extLogin = await fetch(`${base}/api/admin/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Forwarded-For': '203.0.113.10',
      },
      body: JSON.stringify({ username: 'kaos', password: 'any-non-empty-password' }),
    })
    assert.equal(extLogin.status, 403)
    const extBody = await extLogin.json()
    assert.equal(extBody.ok, false)
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
})
