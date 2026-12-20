import fs from 'node:fs'
import path from 'node:path'
import { execSync } from 'node:child_process'
import { DatabaseSync } from 'node:sqlite'

const root = process.cwd()
const outFile = path.join(root, 'artifacts', 'release-audit', 'MASTER-INVENTORY.json')
fs.mkdirSync(path.dirname(outFile), { recursive: true })

function safeGit(cmd) {
  try {
    return execSync(cmd, { cwd: root, encoding: 'utf8' }).trim()
  } catch {
    return 'unknown'
  }
}

function walkFiles(dir, exts = null) {
  const out = []
  if (!fs.existsSync(dir)) return out
  const stack = [dir]
  while (stack.length > 0) {
    const cur = stack.pop()
    for (const entry of fs.readdirSync(cur, { withFileTypes: true })) {
      const full = path.join(cur, entry.name)
      if (entry.isDirectory()) {
        if (entry.name === 'node_modules' || entry.name === '.git') continue
        stack.push(full)
      } else if (!exts || exts.has(path.extname(entry.name).toLowerCase())) {
        out.push(full)
      }
    }
  }
  return out
}

const items = []
const add = (id, category, label, source, extra = {}) => {
  items.push({ id, category, label, source, applicable: true, status: 'PENDING', ...extra })
}

// 1. Discover Routes from src/App.tsx + src/config/globalNavigation.ts + admin/
const routeSet = new Set([
  '/', '/portal', '/portal-2', '/wiki', '/encyclopedia', '/items', '/weapons', '/armors',
  '/jewelry', '/materials', '/recipes', '/sets', '/special-abilities', '/luxury',
  '/skills', '/classes', '/quests', '/monsters', '/raids', '/npcs', '/dungeons',
  '/map', '/world', '/teleports', '/soul-crystal', '/market', '/craft', '/workshop',
  '/farm', '/smart-farm', '/mechanics', '/seven-signs', '/olympiad', '/clan-hall',
  '/graph', '/knowledge-graph', '/simulator', '/char-simulator', '/tier-list',
  '/xp-curve', '/mob-comparator', '/companion', '/message-studio', '/workspace',
  '/servers', '/community', '/feed', '/clan', '/profile', '/about', '/faq',
  '/privacy', '/terms', '/side', '/admin'
])

const appSrc = fs.existsSync(path.join(root, 'src', 'App.tsx')) ? fs.readFileSync(path.join(root, 'src', 'App.tsx'), 'utf8') : ''
for (const m of appSrc.matchAll(/['"`](\/[a-z0-9][a-z0-9/_:-]*)['"`]/gi)) {
  const p = m[1]
  if (p.startsWith('/api/') || p.startsWith('/assets/') || p.startsWith('/data/') || p.includes('.')) continue
  if (p.length <= 40) routeSet.add(p)
}
const navSrc = fs.existsSync(path.join(root, 'src', 'config', 'globalNavigation.ts'))
  ? fs.readFileSync(path.join(root, 'src', 'config', 'globalNavigation.ts'), 'utf8')
  : ''
for (const m of navSrc.matchAll(/path:\s*['"`](\/[a-z0-9/_:-]*)['"`]/gi)) {
  routeSet.add(m[1])
}

const sortedRoutes = [...routeSet].sort()
for (const r of sortedRoutes) {
  const slug = r === '/' ? 'home' : r.replace(/^\/+/, '').replace(/[^a-z0-9]+/gi, '-')
  const surface = r === '/admin' ? 'admin-isolated' : r === '/side' ? 'recipes-crafter-exception' : 'public'
  add(`ROUTE-${slug}`, 'routes', r, 'src/App.tsx + globalNavigation.ts', { urlPath: r, surface })
}

// 2. Discover API Endpoints across api/index.mjs and server/*.mjs
const apiSet = new Set()
const apiFiles = [path.join(root, 'api', 'index.mjs'), ...walkFiles(path.join(root, 'server'), new Set(['.mjs']))]
for (const f of apiFiles) {
  if (!fs.existsSync(f)) continue
  const txt = fs.readFileSync(f, 'utf8')
  for (const m of txt.matchAll(/['"`](\/api\/[a-z0-9/_:-]+)['"`]/gi)) {
    apiSet.add(m[1])
  }
}
for (const ep of [...apiSet].sort()) {
  const slug = ep.replace(/^\/api\//, '').replace(/[^a-z0-9]+/gi, '-')
  add(`API-${slug}`, 'apis', ep, 'api/index.mjs + server/*.mjs', { endpoint: ep })
}

// 3. Discover SQLite Public & Local DB Tables + Entity Counts
const dbCounts = {}
const pubDbPath = path.join(root, 'database', 'kaos-public-c6.sqlite')
if (fs.existsSync(pubDbPath)) {
  const db = new DatabaseSync(pubDbPath, { open: true, readOnly: true })
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all()
  for (const t of tables) {
    const c = db.prepare(`SELECT COUNT(*) AS c FROM "${t.name}"`).get().c
    dbCounts[`public.${t.name}`] = c
    add(`DB-PUB-${t.name}`, 'database', `kaos-public-c6.sqlite :: ${t.name} (${c} rows)`, 'database/kaos-public-c6.sqlite', { rows: c, db: 'public-sqlite' })
  }
  db.close()
}
const localDbPath = path.join(root, 'database', 'kaos-atlas.sqlite')
if (fs.existsSync(localDbPath)) {
  const db = new DatabaseSync(localDbPath, { open: true, readOnly: true })
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all()
  for (const t of tables) {
    const c = db.prepare(`SELECT COUNT(*) AS c FROM "${t.name}"`).get().c
    dbCounts[`local.${t.name}`] = c
    add(`DB-LOC-${t.name}`, 'database', `kaos-atlas.sqlite :: ${t.name} (${c} rows)`, 'database/kaos-atlas.sqlite', { rows: c, db: 'local-sqlite' })
  }
  db.close()
}

// Neon Migrations
const migFiles = walkFiles(path.join(root, 'database', 'migrations'), new Set(['.sql']))
for (const mf of migFiles) {
  const sql = fs.readFileSync(mf, 'utf8')
  for (const m of sql.matchAll(/CREATE TABLE IF NOT EXISTS\s+([a-z0-9_]+)/gi)) {
    add(`DB-NEON-${m[1]}`, 'database', `Neon PostgreSQL :: ${m[1]}`, path.relative(root, mf), { db: 'neon-postgres' })
  }
}

// 4. Discover JSON Data Catalogs (Quests, Sets, SA, Classes, Skills, Mechanics)
const dataFiles = walkFiles(path.join(root, 'src', 'data'), new Set(['.json']))
const dataStats = {}
for (const df of dataFiles) {
  const rel = path.relative(root, df).replace(/\\/g, '/')
  try {
    const parsed = JSON.parse(fs.readFileSync(df, 'utf8'))
    const count = Array.isArray(parsed) ? parsed.length : typeof parsed === 'object' && parsed ? Object.keys(parsed).length : 1
    dataStats[rel] = count
    const slug = path.basename(df, '.json').replace(/[^a-z0-9]+/gi, '-')
    add(`DATA-${slug}`, 'data', `${rel} (${count} entries)`, rel, { entries: count })
  } catch {
    add(`DATA-ERR-${path.basename(df)}`, 'data', `INVALID JSON: ${rel}`, rel, { status: 'FAIL' })
  }
}

// 5. Discover All Public Image/Media Assets
const imgExts = new Set(['.png', '.webp', '.jpg', '.jpeg', '.svg', '.ico', '.gif'])
const assetFiles = walkFiles(path.join(root, 'public', 'assets'), imgExts)
const assetsByFolder = {}
for (const af of assetFiles) {
  const rel = path.relative(path.join(root, 'public', 'assets'), af).replace(/\\/g, '/')
  const top = rel.split('/')[0] || 'root'
  assetsByFolder[top] = (assetsByFolder[top] || 0) + 1
}
for (const [folder, count] of Object.entries(assetsByFolder).sort()) {
  add(`IMG-DIR-${folder}`, 'images', `public/assets/${folder} (${count} files)`, `public/assets/${folder}`, { fileCount: count })
}

// 6. Components, Forms, Languages, Auth, Security, A11y, Perf, SEO, Infra
const tsxComponents = walkFiles(path.join(root, 'src'), new Set(['.tsx']))
const adminComponents = walkFiles(path.join(root, 'admin', 'src'), new Set(['.tsx']))

for (const lang of ['pt', 'en', 'ru', 'es']) {
  add(`I18N-${lang}`, 'translations', `Language pack: ${lang.toUpperCase()}`, 'src/i18n + src/data', { lang })
}

for (const formType of ['contact', 'feedback', 'bug_report', 'content_correction', 'partnership', 'community']) {
  add(`FORM-${formType}`, 'forms', `Operational form: ${formType}`, 'server/forms-router.mjs', { formType })
}

for (const scenario of [
  ['AUTH-PROVIDERS-STATUS', 'Providers status (Google + Discord + Neon)'],
  ['AUTH-GOOGLE-START', 'Google OAuth2 + PKCE S256 start redirect'],
  ['AUTH-DISCORD-START', 'Discord OAuth2 + PKCE S256 start redirect'],
  ['AUTH-GOOGLE-LOGIN-REAL', 'Google real interactive login + Neon persistence'],
  ['AUTH-DISCORD-LOGIN-REAL', 'Discord real interactive login + Neon persistence'],
  ['AUTH-SESSION-RELOAD', 'Session persistence across reload + avatar/profile'],
  ['AUTH-LOGOUT-RELOGIN', 'Logout revocation + re-login zero account duplication'],
  ['AUTH-CANCEL-ERROR', 'Cancellation (?error=access_denied) + CSRF/state rejection'],
  ['AUTH-SECRET-ROTATION', 'Rotation of previously exposed credentials'],
  ['AUTH-ADMIN-ISOLATION', 'Admin 403 public isolation + RBAC/2FA separation'],
]) {
  add(scenario[0], 'auth', scenario[1], 'api/index.mjs + server/neon-identity-engine.mjs')
}

for (const sec of [
  ['SEC-SECRETS-SCAN', 'Git working tree + history secrets scan'],
  ['SEC-NPM-AUDIT', 'Production npm audit high/critical check'],
  ['SEC-HEADERS-CSP-HSTS', 'HTTPS, HSTS, CSP, X-Frame-Options, X-Content-Type-Options'],
  ['SEC-LGPD-PRIVACY', 'Privacy, Terms, LGPD export/delete, no PII leak'],
  ['SEC-ADMIN-BOOTSTRAP', 'Admin bootstrap guard + localhost_only + session revocation'],
]) {
  add(sec[0], 'security', sec[1], 'server/ + index.html + vercel.json')
}

for (const vp of [360, 390, 768, 1024, 1366, 1920, 2560, 3840]) {
  add(`VISUAL-VP-${vp}`, 'visual', `Responsive viewport ${vp}px check`, 'Playwright Chromium')
}

for (const infra of [
  ['INFRA-VERCEL-DEPLOY', 'Vercel production deploy READY (kaos-wiki-c6)'],
  ['INFRA-DNS-WIKI', 'DNS CNAME wiki.kaoshub.com.br + SSL/TLS'],
  ['INFRA-RESERVED-APEX', 'kaoshub.com.br & www unlinked/reserved + discord preserved'],
  ['INFRA-NEON-DB', 'Neon PostgreSQL exclusive DB (neon-emerald-mirror), kaos-bet-db untouched'],
  ['INFRA-BACKUP-RESTORE', 'Isolated DB backup & restore integrity verification'],
  ['INFRA-SEO-CANONICAL', 'Canonical, OG, Twitter, favicon, robots.txt, sitemap.xml'],
  ['INFRA-PERF-LIGHTHOUSE', 'Lighthouse & bundle/CWV audit'],
  ['INFRA-A11Y-WCAG', 'WCAG 2.2 AA automated audit (@axe-core/playwright)'],
]) {
  add(infra[0], 'infrastructure', infra[1], 'Vercel + KingHost + Neon + GitHub')
}

const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))

const inventory = {
  generatedAt: new Date().toISOString(),
  version: '2.0.0',
  commit: safeGit('git rev-parse --short HEAD'),
  branch: safeGit('git rev-parse --abbrev-ref HEAD'),
  checkpointTag: 'checkpoint/pre-cert-2026-12-20',
  summary: {
    totalInventoryIds: items.length,
    routesDiscovered: sortedRoutes.length,
    apiEndpointsDiscovered: apiSet.size,
    publicTsxComponents: tsxComponents.length,
    adminTsxComponents: adminComponents.length,
    totalImageAssetFiles: assetFiles.length,
    jsonCatalogFiles: dataFiles.length,
    dependenciesProd: Object.keys(pkg.dependencies || {}).length,
    dependenciesDev: Object.keys(pkg.devDependencies || {}).length,
    dbCounts,
    assetsByFolder,
    dataStats,
  },
  items,
}

fs.writeFileSync(outFile, JSON.stringify(inventory, null, 2), 'utf8')
console.log(JSON.stringify({
  ok: true,
  output: path.relative(root, outFile),
  totalInventoryIds: items.length,
  routes: sortedRoutes.length,
  apis: apiSet.size,
  imageFiles: assetFiles.length,
  tsxComponents: tsxComponents.length,
}))
