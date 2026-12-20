/**
 * KAOS Atlas — Player Hub 2.0 Persistent Backend Engine (Neon PostgreSQL + Local SQLite Parity)
 * - Strictly bound to authenticated user ID from HttpOnly session cookie (`kaos_user_sid`)
 * - Full user isolation: every read/write/delete verifies ownership or explicit Clan/CP RBAC role
 * - Hierarchy enforced server-side: clan_leader > cp_leader > member (NEVER grants Admin)
 * - Supports voluntary explicit migration of local browser draft data (never auto-claims)
 */
import crypto from 'node:crypto'
import { neon } from '@neondatabase/serverless'

const USER_COOKIE_NAME = 'kaos_user_sid'

function sha256Hex(val) {
  return crypto.createHash('sha256').update(String(val)).digest('hex')
}

function parseCookies(req) {
  const raw = req.headers?.cookie || ''
  const out = {}
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=')
    if (idx === -1) continue
    out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim())
  }
  return out
}

function sendJson(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
  })
  res.end(JSON.stringify(payload))
  return true
}

function readJson(req, maxBytes = 128 * 1024) {
  if (req.body && typeof req.body === 'object') return Promise.resolve(req.body)
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > maxBytes) {
        reject(new Error('Payload excede o limite permitido.'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8')
        resolve(text ? JSON.parse(text) : {})
      } catch {
        reject(new Error('JSON inválido.'))
      }
    })
    req.on('error', reject)
  })
}

function checkSameOrigin(req) {
  const origin = String(req.headers?.origin || '')
  const host = String(req.headers?.host || '')
  if (!origin || !host) return true
  try {
    return new URL(origin).host === host
  } catch {
    return false
  }
}

function safeJsonParse(val, fallback) {
  if (val && typeof val === 'object') return val
  if (typeof val !== 'string' || !val.trim()) return fallback
  try {
    return JSON.parse(val)
  } catch {
    return fallback
  }
}

function clampInt(val, min, max, fallback) {
  const n = Number.parseInt(String(val ?? ''), 10)
  if (Number.isNaN(n)) return fallback
  return Math.max(min, Math.min(max, n))
}

function cleanStr(val, max = 120) {
  return String(val ?? '').trim().slice(0, max)
}

function makeNeonAdapter(connectionString) {
  const sql = neon(connectionString)
  let schemaPromise = null

  async function ensureSchema() {
    if (!schemaPromise) {
      schemaPromise = (async () => {
        const stmts = [
          `CREATE TABLE IF NOT EXISTS kaos_player_profiles (
            user_id text PRIMARY KEY REFERENCES kaos_users(id) ON DELETE CASCADE,
            active_character_id text NOT NULL DEFAULT '',
            server_profile_json jsonb NOT NULL DEFAULT '{}'::jsonb,
            hub_layout_json jsonb NOT NULL DEFAULT '["equipment","goals","missing","farm","crafting","notifications"]'::jsonb,
            workspace_layout_json jsonb NOT NULL DEFAULT '[]'::jsonb,
            preferences_json jsonb NOT NULL DEFAULT '{}'::jsonb,
            local_migrated_at timestamptz,
            updated_at timestamptz NOT NULL DEFAULT now()
          )`,
          `CREATE TABLE IF NOT EXISTS kaos_player_characters (
            id text PRIMARY KEY,
            user_id text NOT NULL REFERENCES kaos_users(id) ON DELETE CASCADE,
            name text NOT NULL,
            role_type text NOT NULL DEFAULT 'main',
            class_name text NOT NULL DEFAULT 'Fighter',
            level integer NOT NULL DEFAULT 1,
            subclass text NOT NULL DEFAULT '',
            noblesse boolean NOT NULL DEFAULT false,
            availability text NOT NULL DEFAULT '',
            equipment_json jsonb NOT NULL DEFAULT '{}'::jsonb,
            skills_json jsonb NOT NULL DEFAULT '[]'::jsonb,
            created_at timestamptz NOT NULL DEFAULT now(),
            updated_at timestamptz NOT NULL DEFAULT now()
          )`,
          `CREATE TABLE IF NOT EXISTS kaos_player_inventory (
            user_id text NOT NULL REFERENCES kaos_users(id) ON DELETE CASCADE,
            item_key text NOT NULL,
            item_name text NOT NULL,
            item_id integer,
            icon text NOT NULL DEFAULT '',
            quantity integer NOT NULL DEFAULT 0,
            updated_at timestamptz NOT NULL DEFAULT now(),
            PRIMARY KEY (user_id, item_key)
          )`,
          `CREATE TABLE IF NOT EXISTS kaos_player_quests (
            user_id text NOT NULL REFERENCES kaos_users(id) ON DELETE CASCADE,
            character_id text NOT NULL DEFAULT '',
            quest_slug text NOT NULL,
            quest_title text NOT NULL DEFAULT '',
            status text NOT NULL DEFAULT 'in_progress',
            completed_steps_json jsonb NOT NULL DEFAULT '[]'::jsonb,
            updated_at timestamptz NOT NULL DEFAULT now(),
            PRIMARY KEY (user_id, character_id, quest_slug)
          )`,
          `CREATE TABLE IF NOT EXISTS kaos_player_goals (
            id text PRIMARY KEY,
            user_id text NOT NULL REFERENCES kaos_users(id) ON DELETE CASCADE,
            character_id text NOT NULL DEFAULT '',
            goal_type text NOT NULL DEFAULT 'set',
            title text NOT NULL,
            target_slug text NOT NULL DEFAULT '',
            priority text NOT NULL DEFAULT 'media',
            done boolean NOT NULL DEFAULT false,
            notes text NOT NULL DEFAULT '',
            created_at timestamptz NOT NULL DEFAULT now(),
            updated_at timestamptz NOT NULL DEFAULT now()
          )`,
          `CREATE TABLE IF NOT EXISTS kaos_player_craft_projects (
            id text PRIMARY KEY,
            user_id text NOT NULL REFERENCES kaos_users(id) ON DELETE CASCADE,
            character_id text NOT NULL DEFAULT '',
            recipe_key text NOT NULL,
            target_name text NOT NULL,
            grade text NOT NULL DEFAULT 'NG',
            quantity integer NOT NULL DEFAULT 1,
            yield_per_craft integer NOT NULL DEFAULT 1,
            success_rate_pct integer NOT NULL DEFAULT 100,
            scope text NOT NULL DEFAULT 'individual',
            owner_name text NOT NULL DEFAULT '',
            reserved_materials_json jsonb NOT NULL DEFAULT '{}'::jsonb,
            completed_count integer NOT NULL DEFAULT 0,
            attempts_json jsonb NOT NULL DEFAULT '[]'::jsonb,
            status text NOT NULL DEFAULT 'ativo',
            created_at timestamptz NOT NULL DEFAULT now(),
            updated_at timestamptz NOT NULL DEFAULT now()
          )`,
          `CREATE TABLE IF NOT EXISTS kaos_player_notifications (
            id text PRIMARY KEY,
            user_id text NOT NULL REFERENCES kaos_users(id) ON DELETE CASCADE,
            category text NOT NULL DEFAULT 'pessoal',
            severity text NOT NULL DEFAULT 'info',
            title text NOT NULL,
            message text NOT NULL DEFAULT '',
            route text NOT NULL DEFAULT '/companion',
            read boolean NOT NULL DEFAULT false,
            archived boolean NOT NULL DEFAULT false,
            created_at timestamptz NOT NULL DEFAULT now()
          )`,
          `CREATE TABLE IF NOT EXISTS kaos_clans (
            id text PRIMARY KEY,
            name text NOT NULL,
            tag text NOT NULL DEFAULT '',
            server_name text NOT NULL DEFAULT '',
            leader_user_id text NOT NULL REFERENCES kaos_users(id) ON DELETE CASCADE,
            description text NOT NULL DEFAULT '',
            created_at timestamptz NOT NULL DEFAULT now(),
            updated_at timestamptz NOT NULL DEFAULT now()
          )`,
          `CREATE TABLE IF NOT EXISTS kaos_clan_cps (
            id text PRIMARY KEY,
            clan_id text NOT NULL REFERENCES kaos_clans(id) ON DELETE CASCADE,
            name text NOT NULL,
            leader_user_id text REFERENCES kaos_users(id) ON DELETE SET NULL,
            schedule text NOT NULL DEFAULT '',
            notes text NOT NULL DEFAULT '',
            created_at timestamptz NOT NULL DEFAULT now(),
            updated_at timestamptz NOT NULL DEFAULT now()
          )`,
          `CREATE TABLE IF NOT EXISTS kaos_clan_members (
            clan_id text NOT NULL REFERENCES kaos_clans(id) ON DELETE CASCADE,
            user_id text NOT NULL REFERENCES kaos_users(id) ON DELETE CASCADE,
            cp_id text REFERENCES kaos_clan_cps(id) ON DELETE SET NULL,
            role text NOT NULL DEFAULT 'member',
            character_name text NOT NULL DEFAULT '',
            class_name text NOT NULL DEFAULT '',
            joined_at timestamptz NOT NULL DEFAULT now(),
            PRIMARY KEY (clan_id, user_id)
          )`,
          `CREATE TABLE IF NOT EXISTS kaos_clan_invites (
            code text PRIMARY KEY,
            clan_id text NOT NULL REFERENCES kaos_clans(id) ON DELETE CASCADE,
            cp_id text REFERENCES kaos_clan_cps(id) ON DELETE SET NULL,
            role_grant text NOT NULL DEFAULT 'member',
            created_by_user_id text NOT NULL REFERENCES kaos_users(id) ON DELETE CASCADE,
            max_uses integer NOT NULL DEFAULT 10,
            uses_count integer NOT NULL DEFAULT 0,
            expires_at timestamptz NOT NULL,
            revoked_at timestamptz,
            created_at timestamptz NOT NULL DEFAULT now()
          )`,
        ]
        for (const s of stmts) await sql.query(s)
      })().catch((err) => {
        schemaPromise = null
        throw err
      })
    }
    return schemaPromise
  }

  return {
    kind: 'neon-postgres',
    ensureSchema,
    async query(pgSql, params = []) {
      return sql.query(pgSql, params)
    },
    async loadAuthUser(req) {
      const cookies = parseCookies(req)
      const raw = cookies[USER_COOKIE_NAME]
      if (!raw) return null
      const rows = await sql.query(
        `SELECT s.id AS session_id, s.expires_at, s.revoked_at, u.id, u.public_nickname, u.display_name, u.avatar_url, u.clan_role, u.banned, u.language
         FROM kaos_user_sessions s
         JOIN kaos_users u ON u.id = s.user_id
         WHERE s.token_hash = $1 LIMIT 1`,
        [sha256Hex(raw)],
      )
      const row = rows[0]
      if (!row || row.revoked_at || row.banned || Date.parse(row.expires_at) < Date.now()) return null
      return row
    },
    tables: {
      users: 'kaos_users',
      favorites: 'kaos_user_favorites',
      comments: 'kaos_community_comments',
    },
  }
}

function makeSqliteAdapter(db) {
  let ready = false
  async function ensureSchema() {
    if (ready) return
    db.exec(`
      CREATE TABLE IF NOT EXISTS kaos_player_profiles (
        user_id TEXT PRIMARY KEY,
        active_character_id TEXT NOT NULL DEFAULT '',
        server_profile_json TEXT NOT NULL DEFAULT '{}',
        hub_layout_json TEXT NOT NULL DEFAULT '["equipment","goals","missing","farm","crafting","notifications"]',
        workspace_layout_json TEXT NOT NULL DEFAULT '[]',
        preferences_json TEXT NOT NULL DEFAULT '{}',
        local_migrated_at TEXT,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS kaos_player_characters (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        name TEXT NOT NULL,
        role_type TEXT NOT NULL DEFAULT 'main',
        class_name TEXT NOT NULL DEFAULT 'Fighter',
        level INTEGER NOT NULL DEFAULT 1,
        subclass TEXT NOT NULL DEFAULT '',
        noblesse INTEGER NOT NULL DEFAULT 0,
        availability TEXT NOT NULL DEFAULT '',
        equipment_json TEXT NOT NULL DEFAULT '{}',
        skills_json TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS kaos_player_inventory (
        user_id TEXT NOT NULL,
        item_key TEXT NOT NULL,
        item_name TEXT NOT NULL,
        item_id INTEGER,
        icon TEXT NOT NULL DEFAULT '',
        quantity INTEGER NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL,
        PRIMARY KEY (user_id, item_key)
      );
      CREATE TABLE IF NOT EXISTS kaos_player_quests (
        user_id TEXT NOT NULL,
        character_id TEXT NOT NULL DEFAULT '',
        quest_slug TEXT NOT NULL,
        quest_title TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'in_progress',
        completed_steps_json TEXT NOT NULL DEFAULT '[]',
        updated_at TEXT NOT NULL,
        PRIMARY KEY (user_id, character_id, quest_slug)
      );
      CREATE TABLE IF NOT EXISTS kaos_player_goals (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        character_id TEXT NOT NULL DEFAULT '',
        goal_type TEXT NOT NULL DEFAULT 'set',
        title TEXT NOT NULL,
        target_slug TEXT NOT NULL DEFAULT '',
        priority TEXT NOT NULL DEFAULT 'media',
        done INTEGER NOT NULL DEFAULT 0,
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS kaos_player_craft_projects (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        character_id TEXT NOT NULL DEFAULT '',
        recipe_key TEXT NOT NULL,
        target_name TEXT NOT NULL,
        grade TEXT NOT NULL DEFAULT 'NG',
        quantity INTEGER NOT NULL DEFAULT 1,
        yield_per_craft INTEGER NOT NULL DEFAULT 1,
        success_rate_pct INTEGER NOT NULL DEFAULT 100,
        scope TEXT NOT NULL DEFAULT 'individual',
        owner_name TEXT NOT NULL DEFAULT '',
        reserved_materials_json TEXT NOT NULL DEFAULT '{}',
        completed_count INTEGER NOT NULL DEFAULT 0,
        attempts_json TEXT NOT NULL DEFAULT '[]',
        status TEXT NOT NULL DEFAULT 'ativo',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS kaos_player_notifications (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'pessoal',
        severity TEXT NOT NULL DEFAULT 'info',
        title TEXT NOT NULL,
        message TEXT NOT NULL DEFAULT '',
        route TEXT NOT NULL DEFAULT '/companion',
        read INTEGER NOT NULL DEFAULT 0,
        archived INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS kaos_clans (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        tag TEXT NOT NULL DEFAULT '',
        server_name TEXT NOT NULL DEFAULT '',
        leader_user_id TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS kaos_clan_cps (
        id TEXT PRIMARY KEY,
        clan_id TEXT NOT NULL,
        name TEXT NOT NULL,
        leader_user_id TEXT,
        schedule TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS kaos_clan_members (
        clan_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        cp_id TEXT,
        role TEXT NOT NULL DEFAULT 'member',
        character_name TEXT NOT NULL DEFAULT '',
        class_name TEXT NOT NULL DEFAULT '',
        joined_at TEXT NOT NULL,
        PRIMARY KEY (clan_id, user_id)
      );
      CREATE TABLE IF NOT EXISTS kaos_clan_invites (
        code TEXT PRIMARY KEY,
        clan_id TEXT NOT NULL,
        cp_id TEXT,
        role_grant TEXT NOT NULL DEFAULT 'member',
        created_by_user_id TEXT NOT NULL,
        max_uses INTEGER NOT NULL DEFAULT 10,
        uses_count INTEGER NOT NULL DEFAULT 0,
        expires_at TEXT NOT NULL,
        revoked_at TEXT,
        created_at TEXT NOT NULL
      );
    `)
    ready = true
  }

  function convertPgToSqlite(pgSql, params) {
    const mapped = []
    const sqliteSql = pgSql
      .replace(/::jsonb/g, '')
      .replace(/\bnow\(\)/gi, `'${new Date().toISOString()}'`)
      .replace(/\$(\d+)/g, (_, idxStr) => {
        const val = params[Number(idxStr) - 1]
        mapped.push(typeof val === 'boolean' ? (val ? 1 : 0) : val === undefined ? null : val)
        return '?'
      })
    return { sqliteSql, mapped }
  }

  return {
    kind: 'local-sqlite',
    ensureSchema,
    async query(pgSql, params = []) {
      const { sqliteSql, mapped } = convertPgToSqlite(pgSql, params)
      const stmt = db.prepare(sqliteSql)
      if (/^\s*(SELECT|WITH)/i.test(sqliteSql) || /\bRETURNING\b/i.test(sqliteSql)) {
        return stmt.all(...mapped)
      }
      stmt.run(...mapped)
      return []
    },
    async loadAuthUser(req) {
      const cookies = parseCookies(req)
      const raw = cookies[USER_COOKIE_NAME]
      if (!raw) return null
      const row = db
        .prepare(
          `SELECT s.id AS session_id, s.expires_at, s.revoked_at, u.id, u.public_nickname, u.display_name, u.avatar_url, u.clan_role, u.banned, u.language
           FROM user_sessions s
           JOIN users u ON u.id = s.user_id
           WHERE s.token_hash = ? LIMIT 1`,
        )
        .get(sha256Hex(raw))
      if (!row || row.revoked_at || row.banned || Date.parse(row.expires_at) < Date.now()) return null
      return row
    },
    tables: {
      users: 'users',
      favorites: 'user_favorites',
      comments: 'community_comments',
    },
  }
}

export function createPlayerHubHandler({ db = null } = {}) {
  let adapter = null

  function getAdapter() {
    if (adapter) return adapter
    if (db) {
      adapter = makeSqliteAdapter(db)
      return adapter
    }
    const conn = String(process.env.DATABASE_URL || process.env.POSTGRES_URL || '').trim()
    if (!conn) return null
    adapter = makeNeonAdapter(conn)
    return adapter
  }

  async function buildFullState(ad, user) {
    const uid = user.id
    const nowIso = new Date().toISOString()
    await ad.query(
      `INSERT INTO kaos_player_profiles (user_id, updated_at)
       VALUES ($1, $2) ON CONFLICT (user_id) DO NOTHING`,
      [uid, nowIso],
    )
    const [profiles, chars, invRows, quests, goals, projects, notifs, favs, clanMemberships] = await Promise.all([
      ad.query('SELECT * FROM kaos_player_profiles WHERE user_id = $1 LIMIT 1', [uid]),
      ad.query('SELECT * FROM kaos_player_characters WHERE user_id = $1 ORDER BY created_at ASC', [uid]),
      ad.query('SELECT * FROM kaos_player_inventory WHERE user_id = $1 ORDER BY item_name ASC', [uid]),
      ad.query('SELECT * FROM kaos_player_quests WHERE user_id = $1 ORDER BY updated_at DESC', [uid]),
      ad.query('SELECT * FROM kaos_player_goals WHERE user_id = $1 ORDER BY created_at DESC', [uid]),
      ad.query('SELECT * FROM kaos_player_craft_projects WHERE user_id = $1 ORDER BY created_at DESC', [uid]),
      ad.query('SELECT * FROM kaos_player_notifications WHERE user_id = $1 AND archived = $2 ORDER BY created_at DESC LIMIT 60', [uid, false]),
      ad.query(`SELECT entity_type, entity_id, label, created_at FROM ${ad.tables.favorites} WHERE user_id = $1 ORDER BY created_at DESC`, [uid]),
      ad.query(
        `SELECT m.clan_id, m.cp_id, m.role, m.character_name, m.class_name, m.joined_at,
                c.name AS clan_name, c.tag AS clan_tag, c.server_name, c.leader_user_id, c.description
         FROM kaos_clan_members m
         JOIN kaos_clans c ON c.id = m.clan_id
         WHERE m.user_id = $1
         ORDER BY m.joined_at ASC`,
        [uid],
      ),
    ])

    const clans = []
    for (const cm of clanMemberships) {
      const [cps, members, invites] = await Promise.all([
        ad.query('SELECT * FROM kaos_clan_cps WHERE clan_id = $1 ORDER BY created_at ASC', [cm.clan_id]),
        ad.query(
          `SELECT m.user_id, m.cp_id, m.role, m.character_name, m.class_name, m.joined_at,
                  u.public_nickname, u.avatar_url
           FROM kaos_clan_members m
           JOIN ${ad.tables.users} u ON u.id = m.user_id
           WHERE m.clan_id = $1
           ORDER BY CASE m.role WHEN 'clan_leader' THEN 1 WHEN 'cp_leader' THEN 2 ELSE 3 END, m.joined_at ASC`,
          [cm.clan_id],
        ),
        cm.role === 'clan_leader' || cm.role === 'cp_leader'
          ? ad.query(
              'SELECT code, clan_id, cp_id, role_grant, max_uses, uses_count, expires_at, created_at FROM kaos_clan_invites WHERE clan_id = $1 AND revoked_at IS NULL ORDER BY created_at DESC LIMIT 20',
              [cm.clan_id],
            )
          : Promise.resolve([]),
      ])
      clans.push({
        id: cm.clan_id,
        name: cm.clan_name,
        tag: cm.clan_tag,
        serverName: cm.server_name,
        description: cm.description,
        leaderUserId: cm.leader_user_id,
        myRole: cm.role,
        myCpId: cm.cp_id || null,
        cps: cps.map((cp) => ({
          id: cp.id,
          clanId: cp.clan_id,
          name: cp.name,
          leaderUserId: cp.leader_user_id || null,
          schedule: cp.schedule || '',
          notes: cp.notes || '',
        })),
        members: members.map((m) => ({
          userId: m.user_id,
          cpId: m.cp_id || null,
          role: m.role,
          characterName: m.character_name || '',
          className: m.class_name || '',
          publicNickname: m.public_nickname || 'Jogador',
          avatarUrl: m.avatar_url || '',
          joinedAt: m.joined_at,
        })),
        invites,
      })
    }

    const prof = profiles[0] || {}
    const inventoryMap = {}
    const inventoryItems = invRows.map((r) => {
      inventoryMap[r.item_name] = Number(r.quantity || 0)
      return {
        itemKey: r.item_key,
        itemName: r.item_name,
        itemId: r.item_id ?? null,
        icon: r.icon || '',
        quantity: Number(r.quantity || 0),
        updatedAt: r.updated_at,
      }
    })

    return {
      ok: true,
      persisted: true,
      storage: ad.kind,
      userId: uid,
      profile: {
        activeCharacterId: prof.active_character_id || chars[0]?.id || '',
        serverProfile: safeJsonParse(prof.server_profile_json, {}),
        hubLayout: safeJsonParse(prof.hub_layout_json, ['equipment', 'goals', 'missing', 'farm', 'crafting', 'notifications']),
        workspaceLayout: safeJsonParse(prof.workspace_layout_json, []),
        preferences: safeJsonParse(prof.preferences_json, {}),
        localMigratedAt: prof.local_migrated_at || null,
      },
      characters: chars.map((c) => ({
        id: c.id,
        name: c.name,
        roleType: c.role_type === 'box' ? 'box' : 'main',
        className: c.class_name,
        level: Number(c.level || 1),
        subclass: c.subclass || '',
        noblesse: Boolean(c.noblesse),
        availability: c.availability || '',
        equipment: {
          currentSetSlug: '',
          currentEnchant: 0,
          desiredSetSlug: '',
          desiredEnchant: 0,
          obtainedPieceIds: [],
          currentWeapon: '',
          desiredWeapon: '',
          ...safeJsonParse(c.equipment_json, {}),
        },
        skills: safeJsonParse(c.skills_json, []),
        createdAt: c.created_at,
        updatedAt: c.updated_at,
      })),
      inventory: inventoryMap,
      inventoryItems,
      quests: quests.map((q) => ({
        characterId: q.character_id || '',
        questSlug: q.quest_slug,
        questTitle: q.quest_title || q.quest_slug,
        status: q.status,
        completedSteps: safeJsonParse(q.completed_steps_json, []),
        updatedAt: q.updated_at,
      })),
      goals: goals.map((g) => ({
        id: g.id,
        characterId: g.character_id || '',
        type: g.goal_type,
        title: g.title,
        targetSlug: g.target_slug || '',
        priority: g.priority,
        done: Boolean(g.done),
        notes: g.notes || '',
        createdAt: g.created_at,
      })),
      craftProjects: projects.map((p) => ({
        id: p.id,
        characterId: p.character_id || '',
        recipeKey: p.recipe_key,
        targetName: p.target_name,
        grade: p.grade,
        quantity: Number(p.quantity || 1),
        yieldPerCraft: Number(p.yield_per_craft || 1),
        successRatePct: Number(p.success_rate_pct || 100),
        scope: p.scope === 'cp-shared' ? 'cp-shared' : 'individual',
        ownerName: p.owner_name || '',
        reservedMaterials: safeJsonParse(p.reserved_materials_json, {}),
        completedCount: Number(p.completed_count || 0),
        attempts: safeJsonParse(p.attempts_json, []),
        status: p.status === 'concluido' ? 'concluido' : 'ativo',
      })),
      notifications: notifs.map((n) => ({
        id: n.id,
        category: n.category,
        severity: n.severity,
        title: n.title,
        message: n.message,
        route: n.route,
        read: Boolean(n.read),
        archived: Boolean(n.archived),
        createdAt: n.created_at,
      })),
      favorites: favs,
      clans,
    }
  }

  async function pushNotification(ad, userId, { category = 'pessoal', severity = 'info', title, message = '', route = '/companion' }) {
    const id = `ntf_${crypto.randomUUID()}`
    await ad.query(
      `INSERT INTO kaos_player_notifications (id, user_id, category, severity, title, message, route, read, archived, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [id, userId, category, severity, cleanStr(title, 120), cleanStr(message, 280), cleanStr(route, 120), false, false, new Date().toISOString()],
    )
  }

  return async function handlePlayerHub(req, res, pathname) {
    const isHubPath =
      pathname.startsWith('/api/v1/player-hub') ||
      pathname.startsWith('/api/v1/clans') ||
      pathname === '/api/v1/user/favorites' ||
      pathname === '/api/v1/user/history'
    if (!isHubPath) return false

    const ad = getAdapter()
    if (!ad) {
      return sendJson(res, 503, { ok: false, error: 'Banco de dados persistente não configurado.' })
    }

    if (req.method !== 'GET' && !checkSameOrigin(req)) {
      return sendJson(res, 403, { ok: false, error: 'Origem cross-site bloqueada pela proteção CSRF.' })
    }

    await ad.ensureSchema()
    const user = await ad.loadAuthUser(req)
    if (!user) {
      return sendJson(res, 401, { ok: false, error: 'Autenticação obrigatória para acessar seus dados.' })
    }

    const uid = user.id
    const nowIso = new Date().toISOString()

    try {
      // === 1. FULL PLAYER HUB STATE ===
      if (pathname === '/api/v1/player-hub/state' && req.method === 'GET') {
        const state = await buildFullState(ad, user)
        return sendJson(res, 200, state)
      }

      // === 2. CHARACTERS CRUD ===
      if (pathname === '/api/v1/player-hub/characters' && req.method === 'POST') {
        const body = await readJson(req)
        const name = cleanStr(body.name, 40)
        if (!name) return sendJson(res, 400, { ok: false, error: 'Nome do personagem é obrigatório.' })
        const id = `chr_${crypto.randomUUID()}`
        const roleType = body.roleType === 'box' ? 'box' : 'main'
        const className = cleanStr(body.className || 'Fighter', 60)
        const level = clampInt(body.level, 1, 80, 1)
        const subclass = cleanStr(body.subclass, 60)
        const noblesse = Boolean(body.noblesse)
        const availability = cleanStr(body.availability, 80)
        const equipment = body.equipment && typeof body.equipment === 'object' ? body.equipment : {}
        const skills = Array.isArray(body.skills) ? body.skills.slice(0, 80) : []

        await ad.query(
          `INSERT INTO kaos_player_characters (id, user_id, name, role_type, class_name, level, subclass, noblesse, availability, equipment_json, skills_json, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11::jsonb, $12, $13)`,
          [id, uid, name, roleType, className, level, subclass, noblesse, availability, JSON.stringify(equipment), JSON.stringify(skills), nowIso, nowIso],
        )
        await ad.query(
          `INSERT INTO kaos_player_profiles (user_id, active_character_id, updated_at)
           VALUES ($1, $2, $3)
           ON CONFLICT (user_id) DO UPDATE SET active_character_id = $2, updated_at = $3`,
          [uid, id, nowIso],
        )
        await pushNotification(ad, uid, {
          category: 'pessoal',
          title: `Personagem ${name} criado`,
          message: `${className} Nv.${level} salvo permanentemente na sua conta.`,
          route: '/companion',
        })
        return sendJson(res, 201, { ok: true, id, state: await buildFullState(ad, user) })
      }

      const charMatch = pathname.match(/^\/api\/v1\/player-hub\/characters\/([a-z0-9_-]+)$/i)
      if (charMatch && req.method === 'PATCH') {
        const charId = charMatch[1]
        const existing = await ad.query('SELECT * FROM kaos_player_characters WHERE id = $1 AND user_id = $2 LIMIT 1', [charId, uid])
        if (!existing[0]) return sendJson(res, 404, { ok: false, error: 'Personagem não encontrado na sua conta.' })
        const cur = existing[0]
        const body = await readJson(req)
        const name = body.name !== undefined ? cleanStr(body.name, 40) || cur.name : cur.name
        const roleType = body.roleType !== undefined ? (body.roleType === 'box' ? 'box' : 'main') : cur.role_type
        const className = body.className !== undefined ? cleanStr(body.className, 60) || cur.class_name : cur.class_name
        const level = body.level !== undefined ? clampInt(body.level, 1, 80, Number(cur.level)) : Number(cur.level)
        const subclass = body.subclass !== undefined ? cleanStr(body.subclass, 60) : cur.subclass
        const noblesse = body.noblesse !== undefined ? Boolean(body.noblesse) : Boolean(cur.noblesse)
        const availability = body.availability !== undefined ? cleanStr(body.availability, 80) : cur.availability
        const curEquip = safeJsonParse(cur.equipment_json, {})
        const nextEquip = body.equipment && typeof body.equipment === 'object' ? { ...curEquip, ...body.equipment } : curEquip
        const curSkills = safeJsonParse(cur.skills_json, [])
        const nextSkills = Array.isArray(body.skills) ? body.skills.slice(0, 100) : curSkills

        await ad.query(
          `UPDATE kaos_player_characters
           SET name = $3, role_type = $4, class_name = $5, level = $6, subclass = $7, noblesse = $8, availability = $9, equipment_json = $10::jsonb, skills_json = $11::jsonb, updated_at = $12
           WHERE id = $1 AND user_id = $2`,
          [charId, uid, name, roleType, className, level, subclass, noblesse, availability, JSON.stringify(nextEquip), JSON.stringify(nextSkills), nowIso],
        )
        return sendJson(res, 200, { ok: true, state: await buildFullState(ad, user) })
      }

      if (charMatch && req.method === 'DELETE') {
        const charId = charMatch[1]
        const existing = await ad.query('SELECT id FROM kaos_player_characters WHERE id = $1 AND user_id = $2 LIMIT 1', [charId, uid])
        if (!existing[0]) return sendJson(res, 404, { ok: false, error: 'Personagem não encontrado.' })
        await ad.query('DELETE FROM kaos_player_characters WHERE id = $1 AND user_id = $2', [charId, uid])
        return sendJson(res, 200, { ok: true, state: await buildFullState(ad, user) })
      }

      if (pathname === '/api/v1/player-hub/active-character' && req.method === 'PUT') {
        const body = await readJson(req)
        const charId = cleanStr(body.characterId, 80)
        if (charId) {
          const own = await ad.query('SELECT id FROM kaos_player_characters WHERE id = $1 AND user_id = $2 LIMIT 1', [charId, uid])
          if (!own[0]) return sendJson(res, 404, { ok: false, error: 'Personagem inválido.' })
        }
        await ad.query(
          `INSERT INTO kaos_player_profiles (user_id, active_character_id, updated_at)
           VALUES ($1, $2, $3)
           ON CONFLICT (user_id) DO UPDATE SET active_character_id = $2, updated_at = $3`,
          [uid, charId, nowIso],
        )
        return sendJson(res, 200, { ok: true, activeCharacterId: charId, state: await buildFullState(ad, user) })
      }

      // === 3. INVENTORY ===
      if (pathname === '/api/v1/player-hub/inventory' && (req.method === 'PUT' || req.method === 'POST')) {
        const body = await readJson(req)
        const itemName = cleanStr(body.itemName, 100)
        if (!itemName) return sendJson(res, 400, { ok: false, error: 'Nome do material/item é obrigatório.' })
        const itemKey = cleanStr(body.itemKey || itemName.toLowerCase().replace(/[^a-z0-9]+/g, '-'), 100)
        const itemId = body.itemId ? Number.parseInt(String(body.itemId), 10) || null : null
        const icon = cleanStr(body.icon, 160)
        const mode = body.mode === 'delta' ? 'delta' : 'set'
        const qtyInput = Number.parseInt(String(body.quantity ?? 0), 10)
        if (Number.isNaN(qtyInput)) return sendJson(res, 400, { ok: false, error: 'Quantidade inválida.' })

        let nextQty = Math.max(0, Math.min(100_000_000, qtyInput))
        if (mode === 'delta') {
          const cur = await ad.query('SELECT quantity FROM kaos_player_inventory WHERE user_id = $1 AND item_key = $2 LIMIT 1', [uid, itemKey])
          nextQty = Math.max(0, Math.min(100_000_000, Number(cur[0]?.quantity || 0) + qtyInput))
        }

        if (nextQty === 0) {
          await ad.query('DELETE FROM kaos_player_inventory WHERE user_id = $1 AND item_key = $2', [uid, itemKey])
        } else {
          await ad.query(
            `INSERT INTO kaos_player_inventory (user_id, item_key, item_name, item_id, icon, quantity, updated_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7)
             ON CONFLICT (user_id, item_key)
             DO UPDATE SET item_name = EXCLUDED.item_name, item_id = COALESCE(EXCLUDED.item_id, kaos_player_inventory.item_id), icon = CASE WHEN EXCLUDED.icon <> '' THEN EXCLUDED.icon ELSE kaos_player_inventory.icon END, quantity = EXCLUDED.quantity, updated_at = EXCLUDED.updated_at`,
            [uid, itemKey, itemName, itemId, icon, nextQty, nowIso],
          )
        }
        return sendJson(res, 200, { ok: true, itemKey, quantity: nextQty, state: await buildFullState(ad, user) })
      }

      // === 4. QUESTS PROGRESS ===
      if (pathname === '/api/v1/player-hub/quests' && (req.method === 'POST' || req.method === 'PUT')) {
        const body = await readJson(req)
        const questSlug = cleanStr(body.questSlug, 100)
        if (!questSlug) return sendJson(res, 400, { ok: false, error: 'Slug da quest obrigatório.' })
        const characterId = cleanStr(body.characterId, 80)
        const questTitle = cleanStr(body.questTitle || questSlug, 140)
        const status = ['planned', 'in_progress', 'completed'].includes(body.status) ? body.status : 'in_progress'
        const completedSteps = Array.isArray(body.completedSteps) ? body.completedSteps.slice(0, 100) : []
        await ad.query(
          `INSERT INTO kaos_player_quests (user_id, character_id, quest_slug, quest_title, status, completed_steps_json, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7)
           ON CONFLICT (user_id, character_id, quest_slug)
           DO UPDATE SET quest_title = EXCLUDED.quest_title, status = EXCLUDED.status, completed_steps_json = EXCLUDED.completed_steps_json, updated_at = EXCLUDED.updated_at`,
          [uid, characterId, questSlug, questTitle, status, JSON.stringify(completedSteps), nowIso],
        )
        return sendJson(res, 200, { ok: true, state: await buildFullState(ad, user) })
      }

      const questDel = pathname.match(/^\/api\/v1\/player-hub\/quests\/([a-z0-9_-]+)$/i)
      if (questDel && req.method === 'DELETE') {
        await ad.query('DELETE FROM kaos_player_quests WHERE user_id = $1 AND quest_slug = $2', [uid, questDel[1]])
        return sendJson(res, 200, { ok: true, state: await buildFullState(ad, user) })
      }

      // === 5. GOALS CRUD ===
      if (pathname === '/api/v1/player-hub/goals' && req.method === 'POST') {
        const body = await readJson(req)
        const title = cleanStr(body.title, 140)
        if (!title) return sendJson(res, 400, { ok: false, error: 'Título do objetivo é obrigatório.' })
        const id = `goal_${crypto.randomUUID()}`
        const goalType = ['set', 'recipe', 'quest', 'farm', 'raid', 'equipment', 'skill'].includes(body.type) ? body.type : 'set'
        const priority = ['alta', 'media', 'baixa'].includes(body.priority) ? body.priority : 'media'
        await ad.query(
          `INSERT INTO kaos_player_goals (id, user_id, character_id, goal_type, title, target_slug, priority, done, notes, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
          [id, uid, cleanStr(body.characterId, 80), goalType, title, cleanStr(body.targetSlug, 100), priority, Boolean(body.done), cleanStr(body.notes, 300), nowIso, nowIso],
        )
        return sendJson(res, 201, { ok: true, id, state: await buildFullState(ad, user) })
      }

      const goalMatch = pathname.match(/^\/api\/v1\/player-hub\/goals\/([a-z0-9_-]+)$/i)
      if (goalMatch && req.method === 'PATCH') {
        const goalId = goalMatch[1]
        const cur = await ad.query('SELECT * FROM kaos_player_goals WHERE id = $1 AND user_id = $2 LIMIT 1', [goalId, uid])
        if (!cur[0]) return sendJson(res, 404, { ok: false, error: 'Objetivo não encontrado.' })
        const body = await readJson(req)
        const done = body.done !== undefined ? Boolean(body.done) : Boolean(cur[0].done)
        const title = body.title !== undefined ? cleanStr(body.title, 140) || cur[0].title : cur[0].title
        const priority = ['alta', 'media', 'baixa'].includes(body.priority) ? body.priority : cur[0].priority
        const notes = body.notes !== undefined ? cleanStr(body.notes, 300) : cur[0].notes
        await ad.query(
          'UPDATE kaos_player_goals SET done = $3, title = $4, priority = $5, notes = $6, updated_at = $7 WHERE id = $1 AND user_id = $2',
          [goalId, uid, done, title, priority, notes, nowIso],
        )
        return sendJson(res, 200, { ok: true, state: await buildFullState(ad, user) })
      }

      if (goalMatch && req.method === 'DELETE') {
        const goalId = goalMatch[1]
        const cur = await ad.query('SELECT id FROM kaos_player_goals WHERE id = $1 AND user_id = $2 LIMIT 1', [goalId, uid])
        if (!cur[0]) return sendJson(res, 404, { ok: false, error: 'Objetivo não encontrado.' })
        await ad.query('DELETE FROM kaos_player_goals WHERE id = $1 AND user_id = $2', [goalId, uid])
        return sendJson(res, 200, { ok: true, state: await buildFullState(ad, user) })
      }

      // === 6. CRAFT PROJECTS CRUD ===
      if (pathname === '/api/v1/player-hub/craft-projects' && req.method === 'POST') {
        const body = await readJson(req)
        const recipeKey = cleanStr(body.recipeKey, 100)
        const targetName = cleanStr(body.targetName || recipeKey, 120)
        if (!recipeKey) return sendJson(res, 400, { ok: false, error: 'Recipe obrigatória para criar projeto de craft.' })
        const id = `crf_${crypto.randomUUID()}`
        const grade = cleanStr(body.grade || 'NG', 12)
        const quantity = clampInt(body.quantity, 1, 100000, 1)
        const yieldPerCraft = clampInt(body.yieldPerCraft, 1, 1000, 1)
        const successRatePct = clampInt(body.successRatePct, 1, 100, 100)
        const scope = body.scope === 'cp-shared' ? 'cp-shared' : 'individual'
        const ownerName = cleanStr(body.ownerName || user.public_nickname, 60)

        await ad.query(
          `INSERT INTO kaos_player_craft_projects (id, user_id, character_id, recipe_key, target_name, grade, quantity, yield_per_craft, success_rate_pct, scope, owner_name, reserved_materials_json, completed_count, attempts_json, status, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb, 0, '[]'::jsonb, 'ativo', $13, $14)`,
          [id, uid, cleanStr(body.characterId, 80), recipeKey, targetName, grade, quantity, yieldPerCraft, successRatePct, scope, ownerName, JSON.stringify({}), nowIso, nowIso],
        )
        await pushNotification(ad, uid, {
          category: 'crafting',
          title: `Projeto de craft criado: ${targetName}`,
          message: `Meta de ${quantity}x (${successRatePct}%) adicionada ao seu planejamento.`,
          route: '/companion/craft',
        })
        return sendJson(res, 201, { ok: true, id, state: await buildFullState(ad, user) })
      }

      const craftMatch = pathname.match(/^\/api\/v1\/player-hub\/craft-projects\/([a-z0-9_-]+)$/i)
      if (craftMatch && req.method === 'PATCH') {
        const projId = craftMatch[1]
        const cur = await ad.query('SELECT * FROM kaos_player_craft_projects WHERE id = $1 AND user_id = $2 LIMIT 1', [projId, uid])
        if (!cur[0]) return sendJson(res, 404, { ok: false, error: 'Projeto de craft não encontrado.' })
        const body = await readJson(req)
        const completedCount = body.completedCount !== undefined ? clampInt(body.completedCount, 0, 100000, Number(cur[0].completed_count)) : Number(cur[0].completed_count)
        const status = body.status === 'concluido' || completedCount >= Number(cur[0].quantity) ? 'concluido' : 'ativo'
        const attempts = Array.isArray(body.attempts) ? body.attempts.slice(0, 100) : safeJsonParse(cur[0].attempts_json, [])
        const reserved = body.reservedMaterials && typeof body.reservedMaterials === 'object' ? body.reservedMaterials : safeJsonParse(cur[0].reserved_materials_json, {})
        await ad.query(
          `UPDATE kaos_player_craft_projects
           SET completed_count = $3, status = $4, attempts_json = $5::jsonb, reserved_materials_json = $6::jsonb, updated_at = $7
           WHERE id = $1 AND user_id = $2`,
          [projId, uid, completedCount, status, JSON.stringify(attempts), JSON.stringify(reserved), nowIso],
        )
        return sendJson(res, 200, { ok: true, state: await buildFullState(ad, user) })
      }

      if (craftMatch && req.method === 'DELETE') {
        const projId = craftMatch[1]
        const cur = await ad.query('SELECT id FROM kaos_player_craft_projects WHERE id = $1 AND user_id = $2 LIMIT 1', [projId, uid])
        if (!cur[0]) return sendJson(res, 404, { ok: false, error: 'Projeto de craft não encontrado.' })
        await ad.query('DELETE FROM kaos_player_craft_projects WHERE id = $1 AND user_id = $2', [projId, uid])
        return sendJson(res, 200, { ok: true, state: await buildFullState(ad, user) })
      }

      // === 7. PREFERENCES & NOTIFICATIONS ===
      if (pathname === '/api/v1/player-hub/preferences' && req.method === 'PUT') {
        const body = await readJson(req)
        const existing = await ad.query('SELECT * FROM kaos_player_profiles WHERE user_id = $1 LIMIT 1', [uid])
        const cur = existing[0] || {}
        const serverProfile = body.serverProfile && typeof body.serverProfile === 'object' ? body.serverProfile : safeJsonParse(cur.server_profile_json, {})
        const hubLayout = Array.isArray(body.hubLayout) ? body.hubLayout.slice(0, 12) : safeJsonParse(cur.hub_layout_json, ['equipment', 'goals', 'missing', 'farm', 'crafting', 'notifications'])
        const workspaceLayout = Array.isArray(body.workspaceLayout) ? body.workspaceLayout.slice(0, 20) : safeJsonParse(cur.workspace_layout_json, [])
        const preferences = body.preferences && typeof body.preferences === 'object' ? { ...safeJsonParse(cur.preferences_json, {}), ...body.preferences } : safeJsonParse(cur.preferences_json, {})

        await ad.query(
          `INSERT INTO kaos_player_profiles (user_id, server_profile_json, hub_layout_json, workspace_layout_json, preferences_json, updated_at)
           VALUES ($1, $2::jsonb, $3::jsonb, $4::jsonb, $5::jsonb, $6)
           ON CONFLICT (user_id)
           DO UPDATE SET server_profile_json = $2::jsonb, hub_layout_json = $3::jsonb, workspace_layout_json = $4::jsonb, preferences_json = $5::jsonb, updated_at = $6`,
          [uid, JSON.stringify(serverProfile), JSON.stringify(hubLayout), JSON.stringify(workspaceLayout), JSON.stringify(preferences), nowIso],
        )
        return sendJson(res, 200, { ok: true, state: await buildFullState(ad, user) })
      }

      if (pathname === '/api/v1/player-hub/notifications/read-all' && req.method === 'POST') {
        await ad.query('UPDATE kaos_player_notifications SET read = $2 WHERE user_id = $1', [uid, true])
        return sendJson(res, 200, { ok: true, state: await buildFullState(ad, user) })
      }

      const ntfMatch = pathname.match(/^\/api\/v1\/player-hub\/notifications\/([a-z0-9_-]+)$/i)
      if (ntfMatch && req.method === 'PATCH') {
        const body = await readJson(req)
        await ad.query(
          'UPDATE kaos_player_notifications SET read = $3, archived = $4 WHERE id = $1 AND user_id = $2',
          [ntfMatch[1], uid, Boolean(body.read ?? true), Boolean(body.archived ?? false)],
        )
        return sendJson(res, 200, { ok: true, state: await buildFullState(ad, user) })
      }

      // === 8. VOLUNTARY LOCAL DATA MIGRATION (EXPLICIT USER CONSENT ONLY) ===
      if (pathname === '/api/v1/player-hub/migrate-local' && req.method === 'POST') {
        const body = await readJson(req, 256 * 1024)
        if (body.confirmOwnership !== true) {
          return sendJson(res, 400, { ok: false, error: 'Confirmação explícita (confirmOwnership: true) obrigatória para migrar dados locais.' })
        }
        let importedChars = 0
        let importedGoals = 0
        let importedProjects = 0
        let importedInventory = 0

        if (Array.isArray(body.characters)) {
          for (const c of body.characters.slice(0, 15)) {
            const name = cleanStr(c.name, 40)
            if (!name) continue
            const id = `chr_${crypto.randomUUID()}`
            await ad.query(
              `INSERT INTO kaos_player_characters (id, user_id, name, role_type, class_name, level, subclass, noblesse, availability, equipment_json, skills_json, created_at, updated_at)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, '[]'::jsonb, $11, $12)`,
              [id, uid, name, c.roleType === 'box' ? 'box' : 'main', cleanStr(c.className || 'Fighter', 60), clampInt(c.level, 1, 80, 1), cleanStr(c.subclass, 60), Boolean(c.noblesse), cleanStr(c.availability, 80), JSON.stringify(c.equipment || {}), nowIso, nowIso],
            )
            importedChars += 1
          }
        }
        if (Array.isArray(body.goals)) {
          for (const g of body.goals.slice(0, 40)) {
            const title = cleanStr(g.title, 140)
            if (!title) continue
            await ad.query(
              `INSERT INTO kaos_player_goals (id, user_id, character_id, goal_type, title, target_slug, priority, done, notes, created_at, updated_at)
               VALUES ($1, $2, '', $3, $4, $5, $6, $7, $8, $9, $10)`,
              [`goal_${crypto.randomUUID()}`, uid, ['set', 'recipe', 'quest', 'farm', 'raid'].includes(g.type) ? g.type : 'set', title, cleanStr(g.targetSlug, 100), ['alta', 'media', 'baixa'].includes(g.priority) ? g.priority : 'media', Boolean(g.done), cleanStr(g.notes, 300), nowIso, nowIso],
            )
            importedGoals += 1
          }
        }
        if (body.inventory && typeof body.inventory === 'object') {
          for (const [itemName, qty] of Object.entries(body.inventory).slice(0, 150)) {
            const q = clampInt(qty, 0, 100_000_000, 0)
            const name = cleanStr(itemName, 100)
            if (!name || q <= 0) continue
            const key = name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
            await ad.query(
              `INSERT INTO kaos_player_inventory (user_id, item_key, item_name, quantity, updated_at)
               VALUES ($1, $2, $3, $4, $5)
               ON CONFLICT (user_id, item_key) DO UPDATE SET quantity = kaos_player_inventory.quantity + EXCLUDED.quantity, updated_at = EXCLUDED.updated_at`,
              [uid, key, name, q, nowIso],
            )
            importedInventory += 1
          }
        }
        if (Array.isArray(body.craftProjects)) {
          for (const p of body.craftProjects.slice(0, 30)) {
            const rk = cleanStr(p.recipeKey, 100)
            if (!rk) continue
            await ad.query(
              `INSERT INTO kaos_player_craft_projects (id, user_id, character_id, recipe_key, target_name, grade, quantity, yield_per_craft, success_rate_pct, scope, owner_name, reserved_materials_json, completed_count, attempts_json, status, created_at, updated_at)
               VALUES ($1, $2, '', $3, $4, $5, $6, $7, $8, $9, $10, '{}'::jsonb, $11, '[]'::jsonb, $12, $13, $14)`,
              [`crf_${crypto.randomUUID()}`, uid, rk, cleanStr(p.targetName || rk, 120), cleanStr(p.grade || 'NG', 12), clampInt(p.quantity, 1, 100000, 1), clampInt(p.yieldPerCraft, 1, 1000, 1), clampInt(p.successRatePct, 1, 100, 100), p.scope === 'cp-shared' ? 'cp-shared' : 'individual', cleanStr(p.ownerName || user.public_nickname, 60), clampInt(p.completedCount, 0, 100000, 0), p.status === 'concluido' ? 'concluido' : 'ativo', nowIso, nowIso],
            )
            importedProjects += 1
          }
        }
        await ad.query(
          `INSERT INTO kaos_player_profiles (user_id, local_migrated_at, updated_at)
           VALUES ($1, $2, $2)
           ON CONFLICT (user_id) DO UPDATE SET local_migrated_at = $2, updated_at = $2`,
          [uid, nowIso],
        )
        return sendJson(res, 200, {
          ok: true,
          imported: { characters: importedChars, goals: importedGoals, inventory: importedInventory, craftProjects: importedProjects },
          state: await buildFullState(ad, user),
        })
      }

      // === 9. USER FAVORITES & HISTORY (Used by UserProfileHub & Encyclopedia) ===
      if (pathname === '/api/v1/user/favorites' && req.method === 'GET') {
        const items = await ad.query(`SELECT entity_type, entity_id, label, created_at FROM ${ad.tables.favorites} WHERE user_id = $1 ORDER BY created_at DESC`, [uid])
        return sendJson(res, 200, { ok: true, items })
      }
      if (pathname === '/api/v1/user/favorites' && req.method === 'POST') {
        const body = await readJson(req)
        const entityType = cleanStr(body.entityType || body.entity_type, 40)
        const entityId = cleanStr(body.entityId || body.entity_id, 80)
        const label = cleanStr(body.label, 120)
        if (!entityType || !entityId) return sendJson(res, 400, { ok: false, error: 'entityType e entityId são obrigatórios.' })
        await ad.query(
          `INSERT INTO ${ad.tables.favorites} (user_id, entity_type, entity_id, label, created_at)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (user_id, entity_type, entity_id) DO UPDATE SET label = EXCLUDED.label`,
          [uid, entityType, entityId, label, nowIso],
        )
        const items = await ad.query(`SELECT entity_type, entity_id, label, created_at FROM ${ad.tables.favorites} WHERE user_id = $1 ORDER BY created_at DESC`, [uid])
        return sendJson(res, 200, { ok: true, items })
      }
      if (pathname === '/api/v1/user/favorites' && req.method === 'DELETE') {
        const body = await readJson(req)
        const entityType = cleanStr(body.entityType || body.entity_type, 40)
        const entityId = cleanStr(body.entityId || body.entity_id, 80)
        await ad.query(`DELETE FROM ${ad.tables.favorites} WHERE user_id = $1 AND entity_type = $2 AND entity_id = $3`, [uid, entityType, entityId])
        const items = await ad.query(`SELECT entity_type, entity_id, label, created_at FROM ${ad.tables.favorites} WHERE user_id = $1 ORDER BY created_at DESC`, [uid])
        return sendJson(res, 200, { ok: true, items })
      }
      if (pathname === '/api/v1/user/history' && req.method === 'GET') {
        const comments = await ad.query(
          `SELECT id, entity_ref, body, upvotes, created_at FROM ${ad.tables.comments} WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50`,
          [uid],
        ).catch(() => [])
        return sendJson(res, 200, { ok: true, comments, submissions: [] })
      }

      // === 10. CLANS, CPs, MEMBERS & INVITES (SERVER-ENFORCED RBAC: Clan Leader > CP Leader > Member) ===
      if (pathname === '/api/v1/clans/mine' && req.method === 'GET') {
        const state = await buildFullState(ad, user)
        return sendJson(res, 200, { ok: true, clans: state.clans })
      }

      if (pathname === '/api/v1/clans' && req.method === 'POST') {
        const body = await readJson(req)
        const name = cleanStr(body.name, 60)
        if (!name) return sendJson(res, 400, { ok: false, error: 'Nome do clã é obrigatório.' })
        const tag = cleanStr(body.tag || name.slice(0, 4), 10).toUpperCase()
        const serverName = cleanStr(body.serverName, 60)
        const description = cleanStr(body.description, 240)
        const clanId = `cln_${crypto.randomUUID()}`

        await ad.query(
          `INSERT INTO kaos_clans (id, name, tag, server_name, leader_user_id, description, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [clanId, name, tag, serverName, uid, description, nowIso, nowIso],
        )
        await ad.query(
          `INSERT INTO kaos_clan_members (clan_id, user_id, role, character_name, class_name, joined_at)
           VALUES ($1, $2, 'clan_leader', $3, $4, $5)`,
          [clanId, uid, cleanStr(body.characterName || user.public_nickname, 40), cleanStr(body.className, 60), nowIso],
        )
        return sendJson(res, 201, { ok: true, clanId, state: await buildFullState(ad, user) })
      }

      const cpCreate = pathname.match(/^\/api\/v1\/clans\/([a-z0-9_-]+)\/cps$/i)
      if (cpCreate && req.method === 'POST') {
        const clanId = cpCreate[1]
        const mem = await ad.query('SELECT role FROM kaos_clan_members WHERE clan_id = $1 AND user_id = $2 LIMIT 1', [clanId, uid])
        if (!mem[0] || mem[0].role !== 'clan_leader') {
          return sendJson(res, 403, { ok: false, error: 'Apenas o Clan Leader pode criar Constant Parties neste clã.' })
        }
        const body = await readJson(req)
        const name = cleanStr(body.name, 60)
        if (!name) return sendJson(res, 400, { ok: false, error: 'Nome da Constant Party é obrigatório.' })
        const cpId = `cp_${crypto.randomUUID()}`
        await ad.query(
          `INSERT INTO kaos_clan_cps (id, clan_id, name, leader_user_id, schedule, notes, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [cpId, clanId, name, uid, cleanStr(body.schedule, 80), cleanStr(body.notes, 240), nowIso, nowIso],
        )
        return sendJson(res, 201, { ok: true, cpId, state: await buildFullState(ad, user) })
      }

      const invCreate = pathname.match(/^\/api\/v1\/clans\/([a-z0-9_-]+)\/invites$/i)
      if (invCreate && req.method === 'POST') {
        const clanId = invCreate[1]
        const mem = await ad.query('SELECT role, cp_id FROM kaos_clan_members WHERE clan_id = $1 AND user_id = $2 LIMIT 1', [clanId, uid])
        if (!mem[0] || (mem[0].role !== 'clan_leader' && mem[0].role !== 'cp_leader')) {
          return sendJson(res, 403, { ok: false, error: 'Apenas Clan Leader ou CP Leader pode gerar convites.' })
        }
        const body = await readJson(req)
        const roleGrant = mem[0].role === 'clan_leader' && body.roleGrant === 'cp_leader' ? 'cp_leader' : 'member'
        const cpId = mem[0].role === 'cp_leader' ? mem[0].cp_id : (cleanStr(body.cpId, 80) || null)
        const code = `KAOS-${crypto.randomBytes(4).toString('hex').toUpperCase()}`
        const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
        await ad.query(
          `INSERT INTO kaos_clan_invites (code, clan_id, cp_id, role_grant, created_by_user_id, max_uses, uses_count, expires_at, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, 0, $7, $8)`,
          [code, clanId, cpId, roleGrant, uid, clampInt(body.maxUses, 1, 50, 10), expiresAt, nowIso],
        )
        return sendJson(res, 201, { ok: true, code, expiresAt, state: await buildFullState(ad, user) })
      }

      if (pathname === '/api/v1/clans/invites/accept' && req.method === 'POST') {
        const body = await readJson(req)
        const code = cleanStr(body.code, 40).toUpperCase()
        if (!code) return sendJson(res, 400, { ok: false, error: 'Informe um código de convite válido.' })
        const invRows = await ad.query('SELECT * FROM kaos_clan_invites WHERE code = $1 AND revoked_at IS NULL LIMIT 1', [code])
        const inv = invRows[0]
        if (!inv || Date.parse(inv.expires_at) < Date.now() || Number(inv.uses_count) >= Number(inv.max_uses)) {
          return sendJson(res, 404, { ok: false, error: 'Convite inválido, expirado ou esgotado.' })
        }
        await ad.query(
          `INSERT INTO kaos_clan_members (clan_id, user_id, cp_id, role, character_name, class_name, joined_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (clan_id, user_id) DO UPDATE SET cp_id = COALESCE(EXCLUDED.cp_id, kaos_clan_members.cp_id)`,
          [inv.clan_id, uid, inv.cp_id || null, inv.role_grant || 'member', cleanStr(body.characterName || user.public_nickname, 40), cleanStr(body.className, 60), nowIso],
        )
        await ad.query('UPDATE kaos_clan_invites SET uses_count = uses_count + 1 WHERE code = $1', [code])
        return sendJson(res, 200, { ok: true, clanId: inv.clan_id, state: await buildFullState(ad, user) })
      }

      const memUpdate = pathname.match(/^\/api\/v1\/clans\/([a-z0-9_-]+)\/members\/([a-z0-9_-]+)$/i)
      if (memUpdate && req.method === 'PATCH') {
        const [, clanId, targetUserId] = memUpdate
        const actor = await ad.query('SELECT role, cp_id FROM kaos_clan_members WHERE clan_id = $1 AND user_id = $2 LIMIT 1', [clanId, uid])
        if (!actor[0] || actor[0].role !== 'clan_leader') {
          return sendJson(res, 403, { ok: false, error: 'Apenas o Clan Leader pode alterar cargos ou CPs dos membros.' })
        }
        const body = await readJson(req)
        const role = ['cp_leader', 'member'].includes(body.role) ? body.role : undefined
        const cpId = body.cpId !== undefined ? (cleanStr(body.cpId, 80) || null) : undefined
        if (role && targetUserId !== uid) {
          await ad.query('UPDATE kaos_clan_members SET role = $3 WHERE clan_id = $1 AND user_id = $2', [clanId, targetUserId, role])
        }
        if (cpId !== undefined) {
          await ad.query('UPDATE kaos_clan_members SET cp_id = $3 WHERE clan_id = $1 AND user_id = $2', [clanId, targetUserId, cpId])
        }
        return sendJson(res, 200, { ok: true, state: await buildFullState(ad, user) })
      }

      if (memUpdate && req.method === 'DELETE') {
        const [, clanId, targetUserId] = memUpdate
        const actor = await ad.query('SELECT role FROM kaos_clan_members WHERE clan_id = $1 AND user_id = $2 LIMIT 1', [clanId, uid])
        if (!actor[0] || (targetUserId !== uid && actor[0].role !== 'clan_leader')) {
          return sendJson(res, 403, { ok: false, error: 'Sem permissão para remover este membro.' })
        }
        await ad.query('DELETE FROM kaos_clan_members WHERE clan_id = $1 AND user_id = $2', [clanId, targetUserId])
        return sendJson(res, 200, { ok: true, state: await buildFullState(ad, user) })
      }

      return sendJson(res, 404, { ok: false, error: `Endpoint Player Hub não encontrado: ${pathname}` })
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : 'Erro ao processar requisição.' })
    }
  }
}
