import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execSync } from 'node:child_process'
import { DatabaseSync } from 'node:sqlite'

const root = process.cwd()
const outFile = path.join(root, 'artifacts', 'release-audit', 'evidence', 'security-auth-infra.json')
fs.mkdirSync(path.dirname(outFile), { recursive: true })

const PROD = 'https://wiki.kaoshub.com.br'
const findings = []
const addFinding = (id, category, severity, summary, details = {}) => {
  findings.push({ id, category, severity, summary, details })
}

// 1. Secrets scan in tracked files & dist/
const secretPatterns = [
  { name: 'Google OAuth Secret', re: /GOCSPX-[A-Za-z0-9_-]{10,}/ },
  { name: 'NVIDIA API Key', re: /nvapi-[A-Za-z0-9_-]{20,}/ },
  { name: 'GitHub PAT', re: /ghp_[A-Za-z0-9]{20,}/ },
  { name: 'Private Key PEM', re: /-----BEGIN (?:RSA |EC )?PRIVATE KEY-----/ },
  { name: 'Postgres URI w/ creds', re: /postgres(?:ql)?:\/\/[^:\s]+:[^@\s]+@[^\s]+/ },
]
const trackedFiles = execSync('git ls-files', { cwd: root, encoding: 'utf8' }).split(/\r?\n/).filter(Boolean)
const secretHits = []
for (const rel of trackedFiles) {
  if (!/\.(mjs|js|ts|tsx|json|html|md|ps1|yml|yaml|sql|example)$/i.test(rel)) continue
  const full = path.join(root, rel)
  if (!fs.existsSync(full)) continue
  const st = fs.statSync(full)
  if (st.size > 2 * 1024 * 1024) continue
  const txt = fs.readFileSync(full, 'utf8')
  for (const pat of secretPatterns) {
    if (pat.re.test(txt)) {
      secretHits.push({ file: rel, pattern: pat.name })
    }
  }
}
if (secretHits.length > 0) {
  addFinding('SEC-SECRETS-FOUND', 'security', 'CRITICAL', `${secretHits.length} potential secrets found in tracked files`, secretHits)
}

// 2. npm audit (--omit=dev)
let npmAudit = { ok: false, vulnerabilities: {} }
try {
  const raw = execSync('npm audit --omit=dev --json', { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  const parsed = JSON.parse(raw)
  npmAudit = { ok: true, vulnerabilities: parsed.metadata?.vulnerabilities || {} }
} catch (err) {
  try {
    const parsed = JSON.parse(err.stdout || '{}')
    npmAudit = { ok: false, vulnerabilities: parsed.metadata?.vulnerabilities || {} }
  } catch {
    npmAudit = { ok: false, error: 'npm audit parse failed' }
  }
}
const hiCrit = (npmAudit.vulnerabilities?.high || 0) + (npmAudit.vulnerabilities?.critical || 0)
if (hiCrit > 0) {
  addFinding('SEC-NPM-VULN', 'security', 'HIGH', `${hiCrit} high/critical production dependency vulnerabilities`)
}

// 3. Live Production Security Headers + OAuth Endpoints + Permission Isolation
async function probe(pathname, opts = {}) {
  const res = await fetch(`${PROD}${pathname}`, { redirect: 'manual', ...opts })
  const text = await res.text().catch(() => '')
  let json = null
  try { json = JSON.parse(text) } catch {}
  return {
    pathname,
    method: opts.method || 'GET',
    status: res.status,
    location: res.headers.get('location') || '',
    setCookie: res.headers.get('set-cookie') || '',
    headers: {
      hsts: res.headers.get('strict-transport-security') || '',
      xcto: res.headers.get('x-content-type-options') || '',
      xfo: res.headers.get('x-frame-options') || '',
      rp: res.headers.get('referrer-policy') || '',
    },
    json,
    bodyLen: text.length,
  }
}

const probes = {
  home: await probe('/'),
  health: await probe('/api/health'),
  providers: await probe('/api/auth/providers/status'),
  meAnon: await probe('/api/auth/me'),
  googleStart: await probe('/api/auth/google/start?returnTo=/'),
  discordStart: await probe('/api/auth/discord/start?returnTo=/'),
  googleCancel: await probe('/api/auth/google/callback?error=access_denied'),
  discordCancel: await probe('/api/auth/discord/callback?error=access_denied'),
  googleMissing: await probe('/api/auth/google/callback'),
  discordMissing: await probe('/api/auth/discord/callback'),
  googleBadState: await probe('/api/auth/google/callback?code=fake&state=invalid123'),
  discordBadState: await probe('/api/auth/discord/callback?code=fake&state=invalid123'),
  logoutCrossOrigin: await probe('/api/auth/logout', { method: 'POST', headers: { Origin: 'https://evil.example' } }),
  adminIsolated: await probe('/api/admin/me'),
  clanIsolated: await probe('/api/clan/me'),
  profileUnauth: await probe('/api/auth/profile', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: '{}' }),
  exportUnauth: await probe('/api/auth/account/export'),
  deleteUnauth: await probe('/api/auth/account', { method: 'DELETE' }),
  formInvalid: await probe('/api/v1/public/forms/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }),
}

// Validate Auth & Security assertions
const authChecks = {
  providersNeonReady: probes.providers.status === 200 && probes.providers.json?.persistence === 'neon-postgres' && probes.providers.json?.google?.configured === true && probes.providers.json?.discord?.configured === true,
  googleStartPkceAndCookie: probes.googleStart.status === 302 && probes.googleStart.location.includes('accounts.google.com') && probes.googleStart.location.includes('code_challenge_method=S256') && /kaos_oauth_state=.*HttpOnly.*Secure/i.test(probes.googleStart.setCookie),
  discordStartPkceAndCookie: probes.discordStart.status === 302 && probes.discordStart.location.includes('discord.com/api/oauth2/authorize') && probes.discordStart.location.includes('code_challenge_method=S256') && /kaos_oauth_state=.*HttpOnly.*Secure/i.test(probes.discordStart.setCookie),
  cancelRedirectsCleanly: probes.googleCancel.status === 302 && probes.discordCancel.status === 302 && probes.googleCancel.location.includes('auth_error=access_denied'),
  csrfStateBlocked: probes.googleBadState.status === 403 && probes.discordBadState.status === 403,
  logoutCrossOriginBlocked: probes.logoutCrossOrigin.status === 403,
  adminPublicIsolated403: probes.adminIsolated.status === 403,
  clanPublicIsolated401: probes.clanIsolated.status === 401,
  protectedEndpointsRejectAnon: probes.profileUnauth.status === 401 && probes.exportUnauth.status === 401 && probes.deleteUnauth.status === 401,
  hstsAndSecurityHeaders: Boolean(probes.home.headers.hsts) && probes.home.headers.xcto === 'nosniff' && probes.home.headers.xfo === 'DENY',
  // Real interactive human consent & exposed Discord secret rotation tracking:
  interactiveGoogleLoginVerified: false,
  interactiveDiscordLoginVerified: false,
  exposedDiscordSecretRotated: false,
}

if (!authChecks.interactiveGoogleLoginVerified || !authChecks.interactiveDiscordLoginVerified) {
  addFinding('AUTH-REAL-CONSENT-PENDING', 'auth', 'CRITICAL', 'Interactive real-account OAuth login (Google + Discord) requires owner browser consent/MFA to complete session, Neon row, reload, logout, and duplicate-account certification')
}
if (!authChecks.exposedDiscordSecretRotated) {
  addFinding('AUTH-DISCORD-SECRET-ROTATION', 'security', 'HIGH', 'Discord Client Secret observed in earlier Chrome UIA snapshot must be rotated in Discord Developer Portal and re-synced to .env.local + Vercel')
}

// 4. Isolated Backup & Restore Integrity Test (SQLite public + local)
const backupRestore = { publicDb: null, localDb: null }
for (const [key, rel] of [['publicDb', 'database/kaos-public-c6.sqlite'], ['localDb', 'database/kaos-atlas.sqlite']]) {
  const src = path.join(root, rel)
  if (!fs.existsSync(src)) continue
  const tmpCopy = path.join(os.tmpdir(), `kaos-cert-restore-${key}-${Date.now()}.sqlite`)
  fs.copyFileSync(src, tmpCopy)
  for (const suffix of ['-wal', '-shm']) {
    if (fs.existsSync(src + suffix)) fs.copyFileSync(src + suffix, tmpCopy + suffix)
  }
  const db = new DatabaseSync(tmpCopy, { open: true, readOnly: true })
  const qc = db.prepare('PRAGMA quick_check').all().map((r) => Object.values(r)[0]).join(',')
  const fk = db.prepare('PRAGMA foreign_key_check').all().length
  const tables = db.prepare("SELECT COUNT(*) AS c FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").get().c
  db.close()
  for (const suffix of ['', '-wal', '-shm']) {
    fs.rmSync(tmpCopy + suffix, { force: true })
  }
  backupRestore[key] = { restoredOk: qc === 'ok' && fk === 0, quickCheck: qc, fkViolations: fk, tables }
}

// 5. Vercel Infrastructure Metadata (strictly key names only, zero secret values!)
let vercelInfra = { verified: false }
try {
  const authPath = path.join(process.env.APPDATA || '', 'com.vercel.cli', 'Data', 'auth.json')
  const projPath = path.join(root, '.vercel', 'project.json')
  if (fs.existsSync(authPath) && fs.existsSync(projPath)) {
    const token = JSON.parse(fs.readFileSync(authPath, 'utf8')).token
    const proj = JSON.parse(fs.readFileSync(projPath, 'utf8'))
    const headers = { Authorization: `Bearer ${token}` }
    const teamQ = proj.orgId ? `teamId=${proj.orgId}` : ''
    const depsRes = await fetch(`https://api.vercel.com/v6/deployments?projectId=${proj.projectId}&${teamQ}&limit=3`, { headers }).then((r) => r.json())
    const domsRes = await fetch(`https://api.vercel.com/v9/projects/${proj.projectId}/domains?${teamQ}`, { headers }).then((r) => r.json())
    const envRes = await fetch(`https://api.vercel.com/v9/projects/${proj.projectId}/env?${teamQ}`, { headers }).then((r) => r.json())
    const domains = (domsRes.domains || []).map((d) => ({ name: d.name, verified: d.verified, redirect: d.redirect || null }))
    const apexAttached = domains.some((d) => d.name === 'kaoshub.com.br' || d.name === 'www.kaoshub.com.br')
    vercelInfra = {
      verified: true,
      projectId: proj.projectId,
      latestDeploy: depsRes.deployments?.[0] ? {
        uid: depsRes.deployments[0].uid,
        state: depsRes.deployments[0].state,
        commit: depsRes.deployments[0].meta?.githubCommitSha?.slice(0, 7),
        target: depsRes.deployments[0].target,
      } : null,
      domains,
      apexProperlyUnlinked: !apexAttached,
      envKeysCount: (envRes.envs || []).length,
      hasDatabaseUrl: (envRes.envs || []).some((e) => e.key === 'DATABASE_URL'),
      hasOAuthKeys: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'DISCORD_CLIENT_ID', 'DISCORD_CLIENT_SECRET'].every((k) => (envRes.envs || []).some((e) => e.key === k)),
      hasFormsKeys: ['KAOS_FORMS_PII_KEY', 'KAOS_FORMS_HASH_KEY'].every((k) => (envRes.envs || []).some((e) => e.key === k)),
    }
  }
} catch (err) {
  vercelInfra = { verified: false, error: String(err).slice(0, 140) }
}

// 6. Automated Test Suites Execution (Vitest + Server + Forms)
function runTestCmd(cmd) {
  const t0 = Date.now()
  try {
    const out = execSync(cmd, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
    return { cmd, ok: true, ms: Date.now() - t0, tail: out.split(/\r?\n/).slice(-8).join('\n') }
  } catch (err) {
    return { cmd, ok: false, ms: Date.now() - t0, tail: String(err.stdout || err.stderr || err.message).slice(-500) }
  }
}

const suites = {
  vitest: runTestCmd('npm test'),
  server: runTestCmd('npm run test:server'),
  forms: runTestCmd('npm run test:forms'),
  typecheck: runTestCmd('npx tsc --noEmit'),
}
for (const [name, s] of Object.entries(suites)) {
  if (!s.ok) addFinding(`TEST-FAIL-${name}`, 'tests', 'HIGH', `Test suite '${name}' failed`, { tail: s.tail })
}

// Sanitize cookies from probes before writing to disk
const sanitizedProbes = Object.fromEntries(
  Object.entries(probes).map(([k, v]) => [
    k,
    {
      ...v,
      setCookie: v.setCookie ? v.setCookie.replace(/=[^;]+/g, '=[REDACTED]') : '',
      location: v.location ? v.location.replace(/(state|nonce|code_challenge)=[^&]+/g, '$1=[REDACTED]') : '',
    },
  ]),
)

const report = {
  generatedAt: new Date().toISOString(),
  secretScan: { trackedFilesScanned: trackedFiles.length, hits: secretHits.length, details: secretHits },
  npmAudit,
  authChecks,
  probes: sanitizedProbes,
  backupRestore,
  vercelInfra,
  suites,
  findings,
}

fs.writeFileSync(outFile, JSON.stringify(report, null, 2), 'utf8')
console.log(JSON.stringify({
  ok: true,
  output: path.relative(root, outFile),
  secretHits: secretHits.length,
  npmHighCrit: hiCrit,
  providersNeonReady: authChecks.providersNeonReady,
  suitesPassed: Object.values(suites).filter((s) => s.ok).length,
  suitesTotal: Object.keys(suites).length,
  findings: findings.length,
}))
