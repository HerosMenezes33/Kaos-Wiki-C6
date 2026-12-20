import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { DatabaseSync } from 'node:sqlite'
import { ensureIdentitySchema } from './identity-engine.mjs'
import { createPlayerHubHandler } from './player-hub-engine.mjs'

function sha256Hex(v) {
  return crypto.createHash('sha256').update(String(v)).digest('hex')
}

function seedTestUser(db, { id, name, email }) {
  const now = new Date().toISOString()
  db.prepare(
    `INSERT INTO users (id, google_sub, auth_provider, clan_role, display_name, public_nickname, email_private, avatar_url, permissions_json, created_at, last_login_at, updated_at)
     VALUES (?, ?, 'google', 'member', ?, ?, ?, '', '["community:write"]', ?, ?, ?)`,
  ).run(id, `sub_${id}`, name, name, email, now, now, now)
  const rawToken = crypto.randomBytes(24).toString('hex')
  const exp = new Date(Date.now() + 3600_000).toISOString()
  db.prepare(
    `INSERT INTO user_sessions (id, user_id, token_hash, ip, user_agent, created_at, expires_at)
     VALUES (?, ?, ?, '127.0.0.1', 'test-agent', ?, ?)`,
  ).run(crypto.randomUUID(), id, sha256Hex(rawToken), now, exp)
  return `kaos_user_sid=${rawToken}`
}

test('Player Hub 2.0: persistência completa, isolamento rigoroso entre 2 usuários, RBAC de Clã/CP e migração voluntária', async () => {
  const tmpDb = path.join(os.tmpdir(), `kaos-ph2-test-${Date.now()}.sqlite`)
  const db = new DatabaseSync(tmpDb)
  ensureIdentitySchema(db)
  const handlePlayerHub = createPlayerHubHandler({ db })

  const cookieA = seedTestUser(db, { id: 'usr_alpha', name: 'AlphaKnight', email: 'alpha@test.local' })
  const cookieB = seedTestUser(db, { id: 'usr_beta', name: 'BetaMage', email: 'beta@test.local' })

  const server = http.createServer(async (req, res) => {
    const urlObj = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`)
    const handled = await handlePlayerHub(req, res, urlObj.pathname, urlObj)
    if (!handled) {
      res.writeHead(404)
      res.end('not found')
    }
  })

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  const base = `http://127.0.0.1:${port}`

  const api = async (pathname, { method = 'GET', cookie = '', body = null } = {}) => {
    const headers = {}
    if (cookie) headers.Cookie = cookie
    if (body !== null) headers['Content-Type'] = 'application/json'
    const res = await fetch(`${base}${pathname}`, {
      method,
      headers,
      body: body !== null ? JSON.stringify(body) : undefined,
    })
    return { status: res.status, json: await res.json() }
  }

  try {
    // 1. Anônimo bloqueado (401)
    const anon = await api('/api/v1/player-hub/state')
    assert.equal(anon.status, 401)

    // 2. User A cria personagem, equipamentos, inventário, quest, objetivo, craft project e favoritos
    const charRes = await api('/api/v1/player-hub/characters', {
      method: 'POST',
      cookie: cookieA,
      body: {
        name: 'KaosPaladin',
        className: 'Phoenix Knight',
        level: 78,
        subclass: 'Sagittarius',
        noblesse: true,
        equipment: {
          currentSetSlug: 'tallum-heavy',
          currentEnchant: 4,
          desiredSetSlug: 'imperial-crusader',
          desiredEnchant: 6,
          currentWeapon: 'Forgotten Blade +4',
          desiredWeapon: 'Forgotten Blade Focus +6',
        },
      },
    })
    assert.equal(charRes.status, 201)
    const charId = charRes.json.id
    assert.equal(charRes.json.state.characters.length, 1)
    assert.equal(charRes.json.state.profile.activeCharacterId, charId)

    const invRes = await api('/api/v1/player-hub/inventory', {
      method: 'PUT',
      cookie: cookieA,
      body: { itemName: 'Animal Bone', quantity: 250, mode: 'set' },
    })
    assert.equal(invRes.status, 200)
    assert.equal(invRes.json.state.inventory['Animal Bone'], 250)

    const craftRes = await api('/api/v1/player-hub/craft-projects', {
      method: 'POST',
      cookie: cookieA,
      body: { recipeKey: 'cokes', targetName: 'Cokes', grade: 'NG', quantity: 50, successRatePct: 100, characterId: charId },
    })
    assert.equal(craftRes.status, 201)
    const craftId = craftRes.json.id

    const goalRes = await api('/api/v1/player-hub/goals', {
      method: 'POST',
      cookie: cookieA,
      body: { type: 'set', title: 'Fechar Imperial Crusader Heavy', priority: 'alta', characterId: charId },
    })
    assert.equal(goalRes.status, 201)
    const goalId = goalRes.json.id

    const questRes = await api('/api/v1/player-hub/quests', {
      method: 'POST',
      cookie: cookieA,
      body: { characterId: charId, questSlug: 'possessor-of-a-precious-soul-1', questTitle: 'Possessor of a Precious Soul - 1', status: 'in_progress', completedSteps: [1, 2] },
    })
    assert.equal(questRes.status, 200)

    const favRes = await api('/api/v1/user/favorites', {
      method: 'POST',
      cookie: cookieA,
      body: { entityType: 'set', entityId: 'imperial-crusader', label: 'Imperial Crusader Heavy' },
    })
    assert.equal(favRes.status, 200)

    // 3. ISOLAMENTO RIGOROSO MULTI-USUÁRIO: User B não acessa nem altera NADA de User A
    const stateB = await api('/api/v1/player-hub/state', { cookie: cookieB })
    assert.equal(stateB.status, 200)
    assert.equal(stateB.json.characters.length, 0)
    assert.equal(stateB.json.craftProjects.length, 0)
    assert.equal(stateB.json.goals.length, 0)
    assert.equal(Object.keys(stateB.json.inventory).length, 0)

    const hijackChar = await api(`/api/v1/player-hub/characters/${charId}`, {
      method: 'PATCH',
      cookie: cookieB,
      body: { level: 1, name: 'Hacked' },
    })
    assert.equal(hijackChar.status, 404)

    const hijackGoal = await api(`/api/v1/player-hub/goals/${goalId}`, { method: 'DELETE', cookie: cookieB })
    assert.equal(hijackGoal.status, 404)

    const hijackCraft = await api(`/api/v1/player-hub/craft-projects/${craftId}`, { method: 'DELETE', cookie: cookieB })
    assert.equal(hijackCraft.status, 404)

    // 4. CLÃS, CPs, CONVITES E HIERARQUIA RBAC NO BACKEND (Clan Leader > CP Leader > Member)
    const clanRes = await api('/api/v1/clans', {
      method: 'POST',
      cookie: cookieA,
      body: { name: 'Ordem de Aden', tag: 'ADEN', serverName: 'Interlude 4x', characterName: 'KaosPaladin', className: 'Phoenix Knight' },
    })
    assert.equal(clanRes.status, 201)
    const clanId = clanRes.json.clanId

    const cpRes = await api(`/api/v1/clans/${clanId}/cps`, {
      method: 'POST',
      cookie: cookieA,
      body: { name: 'Archer CP Prime', schedule: '20h-23h BRT' },
    })
    assert.equal(cpRes.status, 201)
    const cpId = cpRes.json.cpId

    const invCodeRes = await api(`/api/v1/clans/${clanId}/invites`, {
      method: 'POST',
      cookie: cookieA,
      body: { cpId, roleGrant: 'member', maxUses: 5 },
    })
    assert.equal(invCodeRes.status, 201)
    const inviteCode = invCodeRes.json.code

    // User B aceita convite e entra como MEMBER
    const acceptRes = await api('/api/v1/clans/invites/accept', {
      method: 'POST',
      cookie: cookieB,
      body: { code: inviteCode, characterName: 'BetaMage', className: 'Archmage' },
    })
    assert.equal(acceptRes.status, 200)
    assert.equal(acceptRes.json.state.clans[0].myRole, 'member')

    // User B (member) tenta criar CP e gerar convite -> BLOQUEADO (403)!
    const memberCreateCp = await api(`/api/v1/clans/${clanId}/cps`, { method: 'POST', cookie: cookieB, body: { name: 'Unauthorized CP' } })
    assert.equal(memberCreateCp.status, 403)
    const memberInvite = await api(`/api/v1/clans/${clanId}/invites`, { method: 'POST', cookie: cookieB, body: {} })
    assert.equal(memberInvite.status, 403)

    // User A (clan_leader) promove User B a cp_leader -> agora User B pode convidar para sua CP, mas não promover membros!
    const promoteRes = await api(`/api/v1/clans/${clanId}/members/usr_beta`, {
      method: 'PATCH',
      cookie: cookieA,
      body: { role: 'cp_leader', cpId },
    })
    assert.equal(promoteRes.status, 200)

    const cpLeaderInvite = await api(`/api/v1/clans/${clanId}/invites`, { method: 'POST', cookie: cookieB, body: {} })
    assert.equal(cpLeaderInvite.status, 201)
    const cpLeaderPromoteFail = await api(`/api/v1/clans/${clanId}/members/usr_alpha`, {
      method: 'PATCH',
      cookie: cookieB,
      body: { role: 'member' },
    })
    assert.equal(cpLeaderPromoteFail.status, 403)

    // 5. Migração voluntária exige confirmOwnership === true
    const migDeny = await api('/api/v1/player-hub/migrate-local', { method: 'POST', cookie: cookieB, body: { characters: [{ name: 'DraftChar' }] } })
    assert.equal(migDeny.status, 400)

    const migOk = await api('/api/v1/player-hub/migrate-local', {
      method: 'POST',
      cookie: cookieB,
      body: { confirmOwnership: true, characters: [{ name: 'DraftMage', className: 'Spellhowler', level: 64 }], inventory: { Coal: 80 } },
    })
    assert.equal(migOk.status, 200)
    assert.equal(migOk.json.imported.characters, 1)
    assert.equal(migOk.json.state.inventory.Coal, 80)

    // 6. Confirma recuperação completa dos dados de User A em uma nova consulta
    const stateA2 = await api('/api/v1/player-hub/state', { cookie: cookieA })
    assert.equal(stateA2.status, 200)
    assert.equal(stateA2.json.characters[0].name, 'KaosPaladin')
    assert.equal(stateA2.json.inventory['Animal Bone'], 250)
    assert.equal(stateA2.json.craftProjects.length, 1)
    assert.equal(stateA2.json.goals.length, 1)
    assert.equal(stateA2.json.quests.length, 1)
    assert.equal(stateA2.json.favorites.length, 1)
    assert.equal(stateA2.json.clans[0].members.length, 2)

    // A notification failure must leave neither a character nor a changed profile.
    db.exec(`CREATE TRIGGER reject_test_notification BEFORE INSERT ON kaos_player_notifications
      WHEN NEW.title LIKE '%RollbackProbe%' BEGIN SELECT RAISE(ABORT, 'test notification failure'); END;`)
    const partial = await api('/api/v1/player-hub/characters', {
      method: 'POST', cookie: cookieA, body: { name: 'RollbackProbe' },
    })
    assert.equal(partial.status, 500)
    const afterRollback = await api('/api/v1/player-hub/state', { cookie: cookieA })
    assert.deepEqual(afterRollback.json.characters, stateA2.json.characters)
    assert.equal(afterRollback.json.profile.activeCharacterId, charId)

    const characterRoute = `/api/v1/player-hub/characters/${charId}`
    const edits = await Promise.all([
      api(characterRoute, { method: 'PATCH', cookie: cookieA, body: { equipment: { currentEnchant: 7 } } }),
      api(characterRoute, { method: 'PATCH', cookie: cookieA, body: { level: 79 } }),
    ])
    assert.deepEqual(edits.map(({ status }) => status), [200, 200])
    const afterEdits = await api('/api/v1/player-hub/state', { cookie: cookieA })
    assert.equal(afterEdits.json.characters[0].level, 79)
    assert.equal(afterEdits.json.characters[0].equipment.currentEnchant, 7)

    for (const [route, fields] of [
      ['active-character', {}],
      ['quests', { questSlug: 'fixture-quest' }],
      ['goals', { title: 'Fixture goal' }],
      ['craft-projects', { recipeKey: 'cokes' }],
    ]) {
      const result = await api(`/api/v1/player-hub/${route}`, {
        method: route === 'active-character' ? 'PUT' : 'POST', cookie: cookieB,
        body: { characterId: charId, ...fields },
      })
      assert.equal(result.status, 404)
    }

    const repeated = await api('/api/v1/player-hub/migrate-local', {
      method: 'POST', cookie: cookieB, body: { confirmOwnership: true, inventory: { Coal: 80 } },
    })
    assert.equal(repeated.status, 200)
    assert.equal(repeated.json.imported.inventory, 0)
    assert.equal(repeated.json.state.inventory.Coal, 80)

    const otherClan = await api('/api/v1/clans', {
      method: 'POST', cookie: cookieB, body: { name: 'Second clan' },
    })
    assert.equal(otherClan.status, 201)
    const otherParty = await api(`/api/v1/clans/${otherClan.json.clanId}/cps`, {
      method: 'POST', cookie: cookieB, body: { name: 'Second party' },
    })
    assert.equal(otherParty.status, 201)
    const crossClanInvite = await api(`/api/v1/clans/${clanId}/invites`, {
      method: 'POST', cookie: cookieA, body: { cpId: otherParty.json.cpId },
    })
    assert.equal(crossClanInvite.status, 404)
    const crossClanAssignment = await api(`/api/v1/clans/${clanId}/members/usr_beta`, {
      method: 'PATCH', cookie: cookieA, body: { role: 'member', cpId: otherParty.json.cpId },
    })
    assert.equal(crossClanAssignment.status, 404)
    assert.deepEqual(
      { ...db.prepare('SELECT cp_id, role FROM kaos_clan_members WHERE clan_id = ? AND user_id = ?').get(clanId, 'usr_beta') },
      { cp_id: cpId, role: 'cp_leader' },
    )

    const singleInvite = await api(`/api/v1/clans/${clanId}/invites`, {
      method: 'POST', cookie: cookieA, body: { maxUses: 1 },
    })
    assert.equal(singleInvite.status, 201)
    const attempts = await Promise.all([cookieA, cookieB].map((cookie) =>
      api('/api/v1/clans/invites/accept', { method: 'POST', cookie, body: { code: singleInvite.json.code } })))
    assert.deepEqual(attempts.map(({ status }) => status).sort(), [200, 404])
    assert.equal(db.prepare('SELECT uses_count FROM kaos_clan_invites WHERE code = ?').get(singleInvite.json.code).uses_count, 1)

    const removed = await api(characterRoute, { method: 'DELETE', cookie: cookieA })
    assert.equal(removed.status, 200)
    assert.equal(removed.json.state.profile.activeCharacterId, '')
    assert.equal(removed.json.state.quests.length, 1)
    assert.equal(db.prepare('SELECT active_character_id FROM kaos_player_profiles WHERE user_id = ?').get('usr_alpha').active_character_id, '')

  } finally {
    await new Promise((resolve) => server.close(resolve))
    db.close()
    fs.rmSync(tmpDb, { force: true })
  }
})
