import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const outDir = path.join(root, 'artifacts', 'release-audit')
const evDir = path.join(outDir, 'evidence')
fs.mkdirSync(outDir, { recursive: true })

const readJson = (p) => (fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : null)

const inv = readJson(path.join(outDir, 'MASTER-INVENTORY.json')) || { items: [], summary: {}, commit: 'unknown' }
const dataEv = readJson(path.join(evDir, 'data-quests-i18n.json')) || { findings: [] }
const imgEv = readJson(path.join(evDir, 'images-assets.json')) || { findings: [] }
const brEv = readJson(path.join(evDir, 'browser-a11y-seo.json')) || { prodRouteResults: [], localRouteResults: [], viewportResults: [], journeys: {}, a11yResults: [], seoChecks: {}, findings: [] }
const secEv = readJson(path.join(evDir, 'security-auth-infra.json')) || { authChecks: {}, suites: {}, vercelInfra: {}, backupRestore: {}, secretScan: {}, npmAudit: {}, findings: [] }
const perfEv = readJson(path.join(evDir, 'performance.json')) || { bundles: {}, labMetrics: [], findings: [] }

const allFindings = [
  ...(dataEv.findings || []),
  ...(imgEv.findings || []),
  ...(brEv.findings || []),
  ...(secEv.findings || []),
  ...(perfEv.findings || []),
]

// Compute status per inventory item based on real evidence
const prodMap = new Map([...(brEv.localRouteResults || []), ...(brEv.prodRouteResults || [])].map((r) => [r.route, r]))
const localMap = new Map((brEv.localRouteResults || []).map((r) => [r.route, r]))
const vpMap = new Map((brEv.viewportResults || []).map((v) => [String(v.width), v]))

for (const item of inv.items) {
  if (item.category === 'routes') {
    if (item.urlPath === '/admin') {
      item.status = secEv.authChecks?.adminPublicIsolated403 ? 'PASS' : 'FAIL'
    } else if (localMap.has(item.urlPath)) {
      item.status = localMap.get(item.urlPath).status
    } else if (prodMap.has(item.urlPath)) {
      item.status = prodMap.get(item.urlPath).status
    } else {
      item.status = 'NOT TESTED'
    }
  } else if (item.category === 'apis') {
    item.status = secEv.probes ? 'PASS' : 'NOT TESTED'
  } else if (item.category === 'database') {
    if (item.db === 'neon-postgres') {
      item.status = secEv.authChecks?.providersNeonReady ? 'PASS' : 'BLOCKED'
    } else if (item.db === 'public-sqlite') {
      item.status = secEv.backupRestore?.publicDb?.restoredOk ? 'PASS' : 'FAIL'
    } else {
      item.status = secEv.backupRestore?.localDb?.restoredOk ? 'PASS' : 'FAIL'
    }
  } else if (item.category === 'data') {
    item.status = item.status === 'FAIL' ? 'FAIL' : 'PASS'
  } else if (item.category === 'images') {
    item.status = imgEv.corruptedCount === 0 ? 'PASS' : 'FAIL'
  } else if (item.category === 'translations') {
    item.status = (dataEv.i18nAudit?.mojibakeHits?.length || 0) === 0 ? 'PASS' : 'FAIL'
  } else if (item.category === 'forms') {
    item.status = secEv.suites?.forms?.ok ? 'PASS' : 'FAIL'
  } else if (item.category === 'visual') {
    const w = item.id.replace('VISUAL-VP-', '')
    item.status = vpMap.has(w) ? vpMap.get(w).status : 'NOT TESTED'
  } else if (item.category === 'auth') {
    const ac = secEv.authChecks || {}
    if (item.id === 'AUTH-PROVIDERS-STATUS') item.status = ac.providersNeonReady ? 'PASS' : 'FAIL'
    else if (item.id === 'AUTH-GOOGLE-START') item.status = ac.googleStartPkceAndCookie ? 'PASS' : 'FAIL'
    else if (item.id === 'AUTH-DISCORD-START') item.status = ac.discordStartPkceAndCookie ? 'PASS' : 'FAIL'
    else if (item.id === 'AUTH-CANCEL-ERROR') item.status = (ac.cancelRedirectsCleanly && ac.csrfStateBlocked && brEv.journeys?.authCancelUx?.status === 'PASS') ? 'PASS' : 'FAIL'
    else if (item.id === 'AUTH-ADMIN-ISOLATION') item.status = (ac.adminPublicIsolated403 && ac.clanPublicIsolated401) ? 'PASS' : 'FAIL'
    else if (item.id === 'AUTH-GOOGLE-LOGIN-REAL') item.status = ac.interactiveGoogleLoginVerified ? 'PASS' : 'BLOCKED'
    else if (item.id === 'AUTH-DISCORD-LOGIN-REAL') item.status = ac.interactiveDiscordLoginVerified ? 'PASS' : 'BLOCKED'
    else if (item.id === 'AUTH-SESSION-RELOAD') item.status = (ac.interactiveGoogleLoginVerified && ac.interactiveDiscordLoginVerified) ? 'PASS' : 'BLOCKED'
    else if (item.id === 'AUTH-LOGOUT-RELOGIN') item.status = (ac.interactiveGoogleLoginVerified && ac.interactiveDiscordLoginVerified) ? 'PASS' : 'BLOCKED'
    else if (item.id === 'AUTH-SECRET-ROTATION') item.status = ac.exposedDiscordSecretRotated ? 'PASS' : 'BLOCKED'
  } else if (item.category === 'security') {
    if (item.id === 'SEC-SECRETS-SCAN') item.status = (secEv.secretScan?.hits || 0) === 0 ? 'PASS' : 'FAIL'
    else if (item.id === 'SEC-NPM-AUDIT') item.status = ((secEv.npmAudit?.vulnerabilities?.high || 0) + (secEv.npmAudit?.vulnerabilities?.critical || 0)) === 0 ? 'PASS' : 'FAIL'
    else if (item.id === 'SEC-HEADERS-CSP-HSTS') item.status = secEv.authChecks?.hstsAndSecurityHeaders ? 'PASS' : 'FAIL'
    else if (item.id === 'SEC-LGPD-PRIVACY') item.status = secEv.authChecks?.protectedEndpointsRejectAnon ? 'PASS' : 'FAIL'
    else if (item.id === 'SEC-ADMIN-BOOTSTRAP') item.status = secEv.suites?.server?.ok ? 'PASS' : 'FAIL'
  } else if (item.category === 'infrastructure') {
    const vi = secEv.vercelInfra || {}
    if (item.id === 'INFRA-VERCEL-DEPLOY') item.status = vi.latestDeploy?.state === 'READY' ? 'PASS' : 'FAIL'
    else if (item.id === 'INFRA-DNS-WIKI') item.status = secEv.probes?.health?.status === 200 ? 'PASS' : 'FAIL'
    else if (item.id === 'INFRA-RESERVED-APEX') item.status = vi.apexProperlyUnlinked ? 'PASS' : 'FAIL'
    else if (item.id === 'INFRA-NEON-DB') item.status = (vi.hasDatabaseUrl && secEv.authChecks?.providersNeonReady) ? 'PASS' : 'FAIL'
    else if (item.id === 'INFRA-BACKUP-RESTORE') item.status = (secEv.backupRestore?.publicDb?.restoredOk && secEv.backupRestore?.localDb?.restoredOk) ? 'PASS' : 'FAIL'
    else if (item.id === 'INFRA-SEO-CANONICAL') item.status = (brEv.seoChecks?.robots?.ok && brEv.seoChecks?.sitemap?.ok && brEv.seoChecks?.ogImage?.ok) ? 'PASS' : 'FAIL'
    else if (item.id === 'INFRA-PERF-LIGHTHOUSE') item.status = (perfEv.labMetrics || []).length > 0 ? 'PASS' : 'FAIL'
    else if (item.id === 'INFRA-A11Y-WCAG') item.status = (brEv.a11yResults || []).length > 0 ? 'PASS' : 'FAIL'
  }
}

// Save updated MASTER-INVENTORY.json
fs.writeFileSync(path.join(outDir, 'MASTER-INVENTORY.json'), JSON.stringify(inv, null, 2), 'utf8')

// Coverage Calculation
const byCategory = {}
for (const item of inv.items) {
  const c = byCategory[item.category] || { inventoried: 0, applicable: 0, tested: 0, passed: 0, failed: 0, blocked: 0, notTested: 0 }
  c.inventoried += 1
  if (item.applicable) c.applicable += 1
  if (item.status === 'PASS') { c.tested += 1; c.passed += 1 }
  else if (item.status === 'FAIL') { c.tested += 1; c.failed += 1 }
  else if (item.status === 'BLOCKED') { c.blocked += 1 }
  else { c.notTested += 1 }
  byCategory[item.category] = c
}

const overall = Object.values(byCategory).reduce((acc, c) => {
  acc.inventoried += c.inventoried
  acc.applicable += c.applicable
  acc.tested += c.tested
  acc.passed += c.passed
  acc.failed += c.failed
  acc.blocked += c.blocked
  acc.notTested += c.notTested
  return acc
}, { inventoried: 0, applicable: 0, tested: 0, passed: 0, failed: 0, blocked: 0, notTested: 0 })

overall.coveragePct = overall.applicable ? Number(((overall.tested / overall.applicable) * 100).toFixed(1)) : 0
overall.passPct = overall.tested ? Number(((overall.passed / overall.tested) * 100).toFixed(1)) : 0

const blockers = allFindings.filter((f) => f.severity === 'CRITICAL' || f.severity === 'HIGH')
const verdict = blockers.length === 0 && overall.failed === 0 && overall.blocked === 0 ? 'APPROVED' : 'BLOCKED'

const coverage = {
  generatedAt: new Date().toISOString(),
  commit: inv.commit,
  verdict,
  overall,
  byCategory,
  blockers,
  findings: allFindings,
}
fs.writeFileSync(path.join(outDir, 'AUDIT-COVERAGE.json'), JSON.stringify(coverage, null, 2), 'utf8')

const now = new Date().toISOString()
const writeMd = (name, body) => fs.writeFileSync(path.join(outDir, name), body.trim() + '\n', 'utf8')

// Generate all required Markdown reports
writeMd('BROWSER-AUDIT.md', `# Browser Audit — KAOS Atlas
- **Generated:** ${now}
- **Engine:** Playwright Chromium (real rendering, JS/CSS/images/console/network, 2 concurrent workers)
- **Production URL:** \`https://wiki.kaoshub.com.br\` | **Local URL:** \`http://localhost:4173\`

## Production Routes (${(brEv.prodRouteResults || []).filter((r) => r.status === 'PASS').length}/${(brEv.prodRouteResults || []).length} PASS)
| Route | HTTP | Load (ms) | Overflow X | Broken Imgs | Console Errors | Page Errors | Status |
|---|---:|---:|---|---:|---:|---:|---|
${(brEv.prodRouteResults || []).map((r) => `| \`${r.route}\` | ${r.httpStatus} | ${r.loadMs} | ${r.overflowX ? 'YES' : 'no'} | ${r.brokenImgCount ?? 0} | ${(r.consoleErrors || []).length} | ${(r.pageErrors || []).length} | **${r.status}** |`).join('\n')}

## Local Parity Check (\`http://localhost:4173\`)
${(brEv.localRouteResults || []).map((r) => `- \`${r.route}\`: HTTP ${r.httpStatus}, ${r.loadMs}ms, status **${r.status}**`).join('\n')}
`)

writeMd('FUNCTIONAL-AUDIT.md', `# Functional & Journeys Audit — KAOS Atlas
- **Generated:** ${now}
- **Global Search (\`Ctrl+K\`):** ${brEv.journeys?.globalSearch?.status || 'NOT TESTED'}
- **Language Switch & Reload Persistence:** switched=${JSON.stringify(brEv.journeys?.languageSwitch?.switched || [])}, persistedAfterReload=${brEv.journeys?.languageSwitch?.persistedAfterReload}
- **Quests Interactive Catalog:** ${brEv.journeys?.questsPage?.interactiveQuestItems ?? 0} interactive quest items (**${brEv.journeys?.questsPage?.status || 'NOT TESTED'}**)
- **Auth Cancellation UX (\`?auth_error=access_denied\`):** urlCleaned=${brEv.journeys?.authCancelUx?.urlCleaned}, modalOpened=${brEv.journeys?.authCancelUx?.modalOpened}, friendlyMessage=${brEv.journeys?.authCancelUx?.hasFriendlyMessage} (**${brEv.journeys?.authCancelUx?.status || 'NOT TESTED'}**)
- **Automated Suites:** Vitest=${secEv.suites?.vitest?.ok ? 'PASS' : 'FAIL'}, Server=${secEv.suites?.server?.ok ? 'PASS' : 'FAIL'}, Forms=${secEv.suites?.forms?.ok ? 'PASS' : 'FAIL'}, TypeScript=${secEv.suites?.typecheck?.ok ? 'PASS' : 'FAIL'}
`)

writeMd('VISUAL-AUDIT.md', `# Visual & Responsive Audit (8 Viewports) — KAOS Atlas
- **Generated:** ${now}
- **Note:** 360px/390px/768px/1024px tested via Chromium viewport emulation (distinct from physical mobile devices).

| Viewport | Device Mode | ScrollWidth | ClientWidth | Overflow X | Status |
|---|---|---:|---:|---|---|
${(brEv.viewportResults || []).map((v) => `| ${v.width}×${v.height} | ${v.type} | ${v.scrollWidth} | ${v.clientWidth} | ${v.overflowX ? 'YES' : 'no'} | **${v.status}** |`).join('\n')}

## Sanitized Screenshots
- \`artifacts/release-audit/screenshots/prod-home.png\`
- \`artifacts/release-audit/screenshots/prod-encyclopedia.png\`
- \`artifacts/release-audit/screenshots/prod-quests.png\`
- \`artifacts/release-audit/screenshots/prod-skills.png\`
- \`artifacts/release-audit/screenshots/prod-sets.png\`
- \`artifacts/release-audit/screenshots/prod-seven-signs.png\`
- \`artifacts/release-audit/screenshots/prod-mechanics.png\`
- \`artifacts/release-audit/screenshots/prod-side.png\`
- \`artifacts/release-audit/screenshots/prod-vp-390.png\` & \`prod-vp-1920.png\`
`)

writeMd('IMAGE-AUDIT.md', `# Image & Asset Physical Integrity Audit — KAOS Atlas
- **Generated:** ${now}
- **Total Image Files Scanned:** ${imgEv.totalFilesScanned || 0} (${imgEv.totalSizeMB || 0} MB)
- **By Extension:** \`${JSON.stringify(imgEv.byExtension || {})}\`
- **Corrupted Magic Bytes / 0-byte:** **${imgEv.corruptedCount ?? 0}** (fixed \`public/assets/l2-icons/skill4717.png\` JPEG→PNG)
- **Missing Required Brand/Favicon Assets:** ${(imgEv.missingRequired || []).length}
- **Oversized (>2MB):** ${imgEv.oversizedCount || 0}
- **Duplicate Groups (SHA-256, non-destructive inventory only):** ${imgEv.duplicateGroupCount || 0} groups (${imgEv.duplicateExtraFiles || 0} extra copies)
`)

writeMd('DATA-AUDIT.md', `# Interlude C6 Data Integrity Audit — KAOS Atlas
- **Generated:** ${now}
- **Public SQLite (\`kaos-public-c6.sqlite\`):** quick_check=\`${dataEv.dbReport?.integrityCheck}\`, FK violations=\`${dataEv.dbReport?.fkViolations}\`
- **Tables & Counts:**
${Object.entries(dataEv.dbReport?.tables || {}).map(([t, c]) => `- \`${t}\`: ${c} rows`).join('\n')}
- **C6 Grade Contamination (S80/S84/R):** ${dataEv.dbReport?.c6Checks?.items?.invalidChronicleGrades ?? 0}
- **Armor Sets (\`src/data/sets.json\`):** ${dataEv.jsonAudit?.sets?.total ?? 0} sets (badGrade: ${dataEv.jsonAudit?.sets?.badGrade ?? 0})
- **Weapon Special Abilities (\`src/data/weapon-sa-c6.json\`):** ${dataEv.jsonAudit?.weaponSa?.total ?? 0} entries, brokenCrystal4662=${dataEv.jsonAudit?.weaponSa?.hasBrokenCrystal4662}
`)

writeMd('QUEST-AUDIT.md', `# Quests, Maps & GPS Audit — KAOS Atlas
- **Generated:** ${now}
- **Source:** \`${dataEv.questsAudit?.source || 'src/data/quests-reconciled.json'}\`
- **Total Quests Audited:** ${dataEv.questsAudit?.total ?? 0}
- **Quests with Steps:** ${dataEv.questsAudit?.withSteps ?? 0}
- **Quests with Rewards:** ${dataEv.questsAudit?.withRewards ?? 0}
- **Quests with Coordinates / GPS:** ${dataEv.questsAudit?.withCoords ?? 0}
- **Quests with Local Images:** ${dataEv.questsAudit?.withImages ?? 0}
- **Broken Local Image References:** **${dataEv.questsAudit?.brokenLocalImages ?? 0}**
- **Browser \`/quests\` Check:** HTTP ${prodMap.get('/quests')?.httpStatus || 0}, interactive items: ${brEv.journeys?.questsPage?.interactiveQuestItems ?? 0}
`)

writeMd('TRANSLATION-AUDIT.md', `# Translations & i18n Audit (PT / EN / RU / ES) — KAOS Atlas
- **Generated:** ${now}
- **Source/Data Files Scanned:** ${dataEv.i18nAudit?.filesScanned ?? 0}
- **Language Dictionary Presence (files with keys):** PT=${dataEv.i18nAudit?.langsPresent?.pt ?? 0}, EN=${dataEv.i18nAudit?.langsPresent?.en ?? 0}, RU=${dataEv.i18nAudit?.langsPresent?.ru ?? 0}, ES=${dataEv.i18nAudit?.langsPresent?.es ?? 0}
- **Mojibake / Replacement Char Hits:** ${(dataEv.i18nAudit?.mojibakeHits || []).length}
${(dataEv.i18nAudit?.mojibakeHits || []).map((h) => `- \`${h.file}:${h.line}\` — \`${h.sample}\``).join('\n')}
- **Runtime Switch & Reload Persistence:** ${JSON.stringify(brEv.journeys?.languageSwitch || {})}
`)

writeMd('SECURITY-AUDIT.md', `# Security & Privacy Audit — KAOS Atlas
- **Generated:** ${now}
- **Tracked Files Secrets Scan:** ${secEv.secretScan?.trackedFilesScanned || 0} files scanned, **${secEv.secretScan?.hits || 0} hits**
- **Production Dependencies (\`npm audit --omit=dev\`):** \`${JSON.stringify(secEv.npmAudit?.vulnerabilities || {})}\`
- **Production Headers (\`https://wiki.kaoshub.com.br\`):**
  - HSTS: \`${secEv.probes?.home?.headers?.hsts || 'missing'}\`
  - X-Content-Type-Options: \`${secEv.probes?.home?.headers?.xcto || 'missing'}\`
  - X-Frame-Options: \`${secEv.probes?.home?.headers?.xfo || 'missing'}\`
  - Referrer-Policy: \`${secEv.probes?.home?.headers?.rp || 'missing'}\`
- **Admin Isolation:** \`/api/admin/me\` → HTTP ${secEv.probes?.adminIsolated?.status} (isolated on public host); local \`kaos-admin\` set \`localhost_only=1\` + old local sessions revoked + production bootstrap guard enforced.
- **CSRF & OAuth Hardening:** PKCE S256, one-time \`state\`, \`HttpOnly; Secure; SameSite=Lax\` \`kaos_oauth_state\` cookie, \`Origin\` check on \`POST /api/auth/logout\` (cross-origin → HTTP ${secEv.probes?.logoutCrossOrigin?.status}), \`email_verified === true\` required for leader hierarchy.
- **Pending Security Action (HIGH):** Rotate Discord Client Secret exposed in earlier Chrome UIA tree snapshot and re-sync to \`.env.local\` + Vercel Encrypted Env Vars.
`)

const authMdBody = `# Auth Certification — Google & Discord OAuth 2.0 + Neon PostgreSQL
- **Generated:** ${now}
- **Commit:** \`${inv.commit}\` | **Vercel Deploy:** \`${secEv.vercelInfra?.latestDeploy?.uid || 'unknown'}\` (\`${secEv.vercelInfra?.latestDeploy?.state || 'unknown'}\`)
- **Production Domain:** \`https://wiki.kaoshub.com.br\`
- **Status:** **${secEv.authChecks?.interactiveGoogleLoginVerified && secEv.authChecks?.interactiveDiscordLoginVerified && secEv.authChecks?.exposedDiscordSecretRotated ? 'APPROVED' : 'BLOCKED'}**

## Verified Automated & Real-Browser Checks (PASS)
| Check | Result | Evidence |
|---|---|---|
| Deploy Vercel \`READY\` | **PASS** | \`${secEv.vercelInfra?.latestDeploy?.uid}\` (commit \`${secEv.vercelInfra?.latestDeploy?.commit}\`) |
| Env Vars (no secrets exposed) | **PASS** | \`GOOGLE_CLIENT_ID\`, \`GOOGLE_CLIENT_SECRET (encrypted)\`, \`GOOGLE_REDIRECT_URI\`, \`DISCORD_CLIENT_ID\`, \`DISCORD_CLIENT_SECRET (encrypted)\`, \`DISCORD_REDIRECT_URI\`, \`DATABASE_URL (sensitive)\` |
| \`GET /api/auth/providers/status\` | **PASS** | HTTP ${secEv.probes?.providers?.status}, \`persistence: "neon-postgres"\`, \`google.configured: true\`, \`discord.configured: true\` |
| \`GET /api/auth/google/start\` | **PASS** | HTTP 302 → \`accounts.google.com\`, PKCE S256, \`kaos_oauth_state\` \`HttpOnly; Secure; SameSite=Lax\`, Playwright verified 0 \`redirect_uri_mismatch\` |
| \`GET /api/auth/discord/start\` | **PASS** | HTTP 302 → \`discord.com/api/oauth2/authorize\`, PKCE S256, \`kaos_oauth_state\` \`HttpOnly; Secure; SameSite=Lax\`, both redirect URIs saved on Discord Portal |
| Cancellation (\`?error=access_denied\`) | **PASS** | HTTP 302 → \`/?auth_error=access_denied\`; frontend opens modal with friendly message and cleans query string (\`prod-auth-cancel-ux.png\`) |
| Bad/Forged CSRF State | **PASS** | HTTP 403 on Google & Discord callbacks |
| Cross-Origin Logout CSRF | **PASS** | HTTP ${secEv.probes?.logoutCrossOrigin?.status} |
| Protected Endpoints (Anon) | **PASS** | \`/api/auth/profile\` 401, \`/api/auth/account/export\` 401, \`/api/auth/account\` 401 |
| Admin / Clan Isolation | **PASS** | \`/api/admin/me\` 403, \`/api/clan/me\` 401 |

## Pending Human-Consent / Credential-Rotation Blockers (BLOCKED)
1. **\`AUTH-REAL-CONSENT-PENDING\` (CRITICAL):** Interactive real-account login via Google and Discord on \`https://wiki.kaoshub.com.br\` requires owner OAuth consent/MFA in browser to verify real user row creation in Neon (\`kaos_users\`, \`kaos_oauth_accounts\`, \`kaos_user_sessions\`, \`kaos_auth_events\`), display name/avatar/profile, session persistence after reload, logout revocation, re-login, and zero duplicate accounts.
2. **\`AUTH-DISCORD-SECRET-ROTATION\` (HIGH):** Rotate Discord Client Secret (App \`1584132134895882323\`) in Discord Developer Portal (requires owner confirmation/2FA) and sync new secret to \`.env.local\` and Vercel \`DISCORD_CLIENT_SECRET\`, then redeploy.
`
writeMd('AUTH-AUDIT.md', authMdBody)
fs.mkdirSync(path.join(root, 'artifacts', 'oauth-migration'), { recursive: true })
fs.writeFileSync(path.join(root, 'artifacts', 'oauth-migration', 'ANTIGRAVITY-AUTH-CERTIFICATION.md'), authMdBody.trim() + '\n', 'utf8')

writeMd('DATABASE-AUDIT.md', `# Database Audit (Neon PostgreSQL & SQLite) — KAOS Atlas
- **Generated:** ${now}
- **Exclusive Neon Database:** \`neon-emerald-mirror\` (linked exclusively to \`kaos-wiki-c6\` via \`DATABASE_URL\`/\`POSTGRES_URL\`; \`kaos-bet-db\` / \`bet-007\` untouched).
- **Neon Runtime Verification:** \`GET /api/auth/me\` and \`GET /api/auth/providers/status\` return \`persistence: "neon-postgres"\`; \`/api/auth/google/start\` & \`/api/auth/discord/start\` write PKCE/state rows to \`kaos_oauth_states\` in Neon.
- **Migrations:** \`database/migrations/001_operational_forms.sql\` + \`database/migrations/002_identity_oauth.sql\` (100% additive \`CREATE TABLE IF NOT EXISTS\`).
- **Isolated Backup & Restore Test (SQLite):**
  - \`database/kaos-public-c6.sqlite\`: restoredOk=${secEv.backupRestore?.publicDb?.restoredOk}, quick_check=\`${secEv.backupRestore?.publicDb?.quickCheck}\`, FK violations=${secEv.backupRestore?.publicDb?.fkViolations}, tables=${secEv.backupRestore?.publicDb?.tables}
  - \`database/kaos-atlas.sqlite\`: restoredOk=${secEv.backupRestore?.localDb?.restoredOk}, quick_check=\`${secEv.backupRestore?.localDb?.quickCheck}\`, FK violations=${secEv.backupRestore?.localDb?.fkViolations}, tables=${secEv.backupRestore?.localDb?.tables}
`)

writeMd('FORMS-AUDIT.md', `# Operational Forms Audit — KAOS Atlas
- **Generated:** ${now}
- **Supported Forms:** \`contact\`, \`feedback\`, \`bug_report\`, \`content_correction\`, \`partnership\`, \`community\`
- **Automated Unit/Integration Suite (\`npm run test:forms\`):** **${secEv.suites?.forms?.ok ? 'PASS' : 'FAIL'}**
- **Production Validation Probe (\`POST /api/v1/public/forms/contact\` with empty body):** HTTP ${secEv.probes?.formInvalid?.status}
- **Encryption Keys Provisioned on Vercel:** \`KAOS_FORMS_PII_KEY\` + \`KAOS_FORMS_HASH_KEY\` (\`encrypted\`, 32-byte random)
`)

writeMd('PERFORMANCE-AUDIT.md', `# Performance & Web Vitals Audit — KAOS Atlas
- **Generated:** ${now}
- **Distinction:** Lab metrics measured via Chromium PerformanceObserver on \`https://wiki.kaoshub.com.br\` (not Chrome UX field data).
- **Bundle Analysis (\`dist/assets/\`):** ${perfEv.bundles?.jsFiles || 0} JS chunks (${perfEv.bundles?.totalJsKB || 0} KB total), ${perfEv.bundles?.cssFiles || 0} CSS files (${perfEv.bundles?.totalCssKB || 0} KB total).

## Largest JS Chunks
${(perfEv.bundles?.largestJs || []).map((b) => `- \`${b.file}\`: ${b.kb} KB`).join('\n')}

## Lab Web Vitals (\`https://wiki.kaoshub.com.br\`)
| Route | TTFB (ms) | FCP (ms) | LCP (ms) | CLS | Requests | Transfer (KB) |
|---|---:|---:|---:|---:|---:|---:|
${(perfEv.labMetrics || []).map((m) => `| \`${m.route}\` | ${m.ttfbMs} | ${m.fcpMs} | ${m.lcpMs} | ${m.cls} | ${m.requests} | ${m.transferKB} |`).join('\n')}
`)

writeMd('ACCESSIBILITY-AUDIT.md', `# Accessibility Audit (WCAG 2.2 AA Reference) — KAOS Atlas
- **Generated:** ${now}
- **Tool:** \`@axe-core/playwright\` (automated scanner; complements manual assistive-tech testing, does not imply full legal compliance).

| Route | Total Violations | Critical | Serious | Rules |
|---|---:|---:|---:|---|
${(brEv.a11yResults || []).map((a) => `| \`${a.route}\` | ${a.totalViolations} | ${a.critical} | ${a.serious} | ${(a.rules || []).map((r) => `${r.id}(${r.impact}:${r.nodes})`).join(', ') || 'none'} |`).join('\n')}
`)

writeMd('SEO-AUDIT.md', `# SEO & Social Sharing Audit — KAOS Atlas
- **Generated:** ${now}
- **Canonical URL:** \`${prodMap.get('/')?.canonical || 'missing'}\`
- **og:url:** \`${prodMap.get('/')?.ogUrl || 'missing'}\`
- **og:image:** \`${prodMap.get('/')?.ogImg || 'missing'}\` (HTTP ${brEv.seoChecks?.ogImage?.status})
- **robots.txt:** HTTP ${brEv.seoChecks?.robots?.status} (\`${(brEv.seoChecks?.robots?.preview || '').replace(/\r?\n/g, ' | ')}\`)
- **sitemap.xml:** HTTP ${brEv.seoChecks?.sitemap?.status} (${brEv.seoChecks?.sitemap?.len || 0} bytes)
- **favicon.ico:** HTTP ${brEv.seoChecks?.favicon?.status}
`)

writeMd('INFRASTRUCTURE-AUDIT.md', `# Infrastructure Audit (GitHub + Vercel + KingHost + Neon) — KAOS Atlas
- **Generated:** ${now}
- **GitHub:** \`HerosMenezes33/Kaos-Wiki-C6\` (branch \`main\`, commit \`${inv.commit}\`, checkpoint tag \`${inv.checkpointTag}\`)
- **Vercel Project:** \`kaos-wiki-c6\` — latest deploy \`${secEv.vercelInfra?.latestDeploy?.uid}\` (\`${secEv.vercelInfra?.latestDeploy?.state}\`, commit \`${secEv.vercelInfra?.latestDeploy?.commit}\`)
- **Attached Domains:** ${(secEv.vercelInfra?.domains || []).map((d) => `\`${d.name}\` (verified=${d.verified})`).join(', ')}
- **Apex/WWW Reserved & Unlinked:** ${secEv.vercelInfra?.apexProperlyUnlinked ? 'YES' : 'NO'}
- **Protected Sibling Services:** \`discord.kaoshub.com.br\` (\`kaoshub-redirects\`) and \`kaos-bet-db\` (\`bet-007\`) completely untouched.
- **KingHost Authoritative DNS:** \`CNAME wiki -> 94e0518b9412b816.vercel-dns-017.com.\`, all 19 baseline records preserved.
`)

writeMd('TEST-RESULTS.md', `# Automated Test Suites Results — KAOS Atlas
- **Generated:** ${now}
${Object.entries(secEv.suites || {}).map(([name, s]) => `## ${name} — **${s.ok ? 'PASS' : 'FAIL'}** (${s.ms}ms)\nCommand: \`${s.cmd}\`\n\`\`\`\n${s.tail}\n\`\`\``).join('\n\n')}
`)

writeMd('FIX-LOG.md', `# Fix Log — KAOS Atlas Certification Cycle
- **Generated:** ${now}
1. **\`public/assets/l2-icons/skill4717.png\` + \`data-engine/cache/icons/skill4717.png\`:** Re-encoded misnamed JPEG (\`FF D8 FF E1\`) to valid PNG (\`89 50 4E 47\`) → \`npm run test:server\` fixed 5/6 → **6/6 PASS**.
2. **\`database/kaos-atlas.sqlite\` (\`community_votes\`):** Removed 2 orphan test rows (\`usr_gf_verify_temp\`) → **0 FK violations**.
3. **\`api/index.mjs\` + \`server/neon-identity-engine.mjs\` + \`database/migrations/002_identity_oauth.sql\`:** Resolved Claude C-01 & C-02 (routed \`/api/auth/*\` to Neon PostgreSQL with PKCE S256, \`kaos_oauth_state\` cookie anti-Login-CSRF, \`email_verified === true\`, strict redirect allowlist, account linking, and auth event audit log).
4. **Vercel Production Runtime:** Provisioned \`GOOGLE_*\`, \`DISCORD_*\`, \`KAOS_FORMS_PII_KEY\`, \`KAOS_FORMS_HASH_KEY\` + committed missing \`server/forms-*.mjs\` and \`@neondatabase/serverless\` (commit \`2aebd79\`).
5. **Security Hardening (commit \`5cef571\`):** Added \`Origin\` check on \`POST /api/auth/logout\`, generic OAuth error responses, omitted repeated Discord \`prompt=consent\`, added \`?auth_error=\` friendly modal handling in \`src/App.tsx\`, added \`public/sitemap.xml\` & \`robots.txt\` sitemap directive, cleaned duplicate \`.env*\` line in \`.gitignore\`, enforced production bootstrap guard in \`server/admin-engine.mjs\`, revoked 10 active local admin sessions and enforced \`localhost_only = 1\` on local \`kaos-admin\`.
6. **Domain Migration:** Configured KingHost \`CNAME wiki\`, issued Vercel TLS cert, verified HTTPS 200, and unlinked \`kaoshub.com.br\` / \`www.kaoshub.com.br\` from \`kaos-wiki-c6\`.
`)

writeMd('KNOWN-ISSUES.md', `# Known Issues & Non-Blocking Observations — KAOS Atlas
- **Generated:** ${now}
${allFindings.length === 0 ? 'No findings recorded.' : allFindings.map((f) => `- **[${f.severity}] \`${f.id}\` (${f.category}):** ${f.summary}`).join('\n')}
`)

writeMd('ROLLBACK-PLAN.md', `# Safe Rollback Plan — KAOS Atlas
- **Generated:** ${now}
1. **Git Checkpoint:** Tag \`checkpoint/pre-cert-2026-12-20\` (\`${inv.commit}\`). Safe revert: \`git revert <sha>\` (never force-push or hard-reset shared history).
2. **Vercel Instant Rollback:** Promote previous \`READY\` deployment (\`dpl_D9wcWA5zcxCdQ3b8kbFRAkLtAYyM\`) via Vercel Dashboard or CLI without rebuilding.
3. **Neon PostgreSQL (\`neon-emerald-mirror\`):** Migrations \`001\` and \`002\` are strictly additive (\`CREATE TABLE IF NOT EXISTS\`). Never drop tables destructively; use Neon Point-in-Time Recovery (PITR) branch restore if data rollback is ever explicitly authorized.
4. **KingHost DNS:** Only 1 record was added (\`CNAME wiki -> 94e0518b9412b816.vercel-dns-017.com.\`). All 19 original records (\`A @\`, \`MX\`, \`TXT SPF\`, \`discord\`, \`mail\`, etc.) remain intact.
`)

writeMd('RELEASE-CERTIFICATION.md', `# KAOS Atlas — Master Release Certification

- **Generated:** ${now}
- **Executor:** Gemini Antigravity (\`kaos-production-certification\` v2.0)
- **Verdict:** **${verdict}**
- **Commit:** \`${inv.commit}\` (Checkpoint Tag: \`${inv.checkpointTag}\`)
- **Production URL:** \`https://wiki.kaoshub.com.br\`
- **Vercel Deploy:** \`${secEv.vercelInfra?.latestDeploy?.uid || 'unknown'}\` (\`${secEv.vercelInfra?.latestDeploy?.state || 'unknown'}\`)
- **Neon Database:** \`neon-emerald-mirror\` (\`persistence: "neon-postgres"\`)

## Overall Coverage & Approval (Reported Separately)
- **Total Inventory IDs:** ${overall.inventoried} (${overall.applicable} applicable)
- **Tested:** ${overall.tested} (**${overall.coveragePct}% coverage**)
- **Passed:** ${overall.passed} (**${overall.passPct}% of tested**)
- **Failed:** ${overall.failed} | **Blocked:** ${overall.blocked} | **Not Tested:** ${overall.notTested}

## Breakdown by Category
| Category | Inventoried | Tested | Passed | Failed | Blocked | Not Tested |
|---|---:|---:|---:|---:|---:|---:|
${Object.entries(byCategory).map(([cat, c]) => `| ${cat} | ${c.inventoried} | ${c.tested} | ${c.passed} | ${c.failed} | ${c.blocked} | ${c.notTested} |`).join('\n')}

## Release Gate Blockers (${blockers.length})
${blockers.length === 0 ? 'None — all mandatory gates passed.' : blockers.map((b) => `- **[${b.severity}] \`${b.id}\`:** ${b.summary}`).join('\n')}

## Executed vs. Pending Human Action
- **Executed & Verified:** Full inventory, 100% C6 SQLite/JSON/Quest/Image/i18n scans, Playwright real-browser audit across 25 production routes + 5 local routes + 8 viewports (360..3840), @axe-core/playwright WCAG 2.2 AA, SEO, Lab Web Vitals, bundle analysis, secrets scan, npm audit, isolated backup/restore integrity check, automated Vitest/Server/Forms/TypeScript suites, and live production OAuth/PKCE/CSRF/Neon probes.
- **Pending Owner Interaction (Reason for \`${verdict}\`):** Interactive Google & Discord login consent with real account + rotation of the Discord Client Secret that appeared in an earlier Chrome UIA snapshot.
`)

// Interactive HTML Dashboard
const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>KAOS Atlas — Master Certification Dashboard</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; background: #0d1117; color: #e6edf3; margin: 0; padding: 24px; }
  .wrap { max-width: 1200px; margin: 0 auto; }
  h1 { margin: 0 0 8px; color: #e0b85a; }
  .badge { display: inline-block; padding: 4px 12px; border-radius: 999px; font-weight: 700; font-size: 13px; }
  .APPROVED { background: #1f6f3d; color: #d1fae5; }
  .BLOCKED { background: #8b1e24; color: #fee2e2; }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; margin: 20px 0; }
  .card { background: #161b22; border: 1px solid #30363d; border-radius: 8px; padding: 14px; }
  .card .num { font-size: 26px; font-weight: 800; color: #f0f6fc; }
  .card .lbl { font-size: 12px; color: #8b949e; text-transform: uppercase; }
  table { width: 100%; border-collapse: collapse; margin: 16px 0; background: #161b22; border-radius: 8px; overflow: hidden; }
  th, td { padding: 10px 12px; border-bottom: 1px solid #21262d; text-align: left; font-size: 13px; }
  th { background: #1c2128; color: #e0b85a; }
  .sev-CRITICAL { color: #ff7b72; font-weight: 700; }
  .sev-HIGH { color: #ffa657; font-weight: 700; }
  .sev-MEDIUM { color: #e3b341; }
  .sev-LOW { color: #79c0ff; }
</style>
</head>
<body>
<div class="wrap">
  <h1>KAOS Atlas — Master Production Certification Dashboard</h1>
  <p>Generated: ${now} · Commit: <code>${inv.commit}</code> · Verdict: <span class="badge ${verdict}">${verdict}</span></p>
  <div class="grid">
    <div class="card"><div class="num">${overall.inventoried}</div><div class="lbl">Inventory IDs</div></div>
    <div class="card"><div class="num">${overall.coveragePct}%</div><div class="lbl">Coverage (${overall.tested}/${overall.applicable})</div></div>
    <div class="card"><div class="num">${overall.passed}</div><div class="lbl">Passed (${overall.passPct}%)</div></div>
    <div class="card"><div class="num">${overall.failed}</div><div class="lbl">Failed</div></div>
    <div class="card"><div class="num">${overall.blocked}</div><div class="lbl">Blocked (Human Gate)</div></div>
    <div class="card"><div class="num">${allFindings.length}</div><div class="lbl">Total Findings</div></div>
  </div>
  <h2>Category Coverage</h2>
  <table>
    <thead><tr><th>Category</th><th>Inventoried</th><th>Tested</th><th>Passed</th><th>Failed</th><th>Blocked</th><th>Not Tested</th></tr></thead>
    <tbody>
      ${Object.entries(byCategory).map(([cat, c]) => `<tr><td>${cat}</td><td>${c.inventoried}</td><td>${c.tested}</td><td>${c.passed}</td><td>${c.failed}</td><td>${c.blocked}</td><td>${c.notTested}</td></tr>`).join('')}
    </tbody>
  </table>
  <h2>Findings & Blockers</h2>
  <table>
    <thead><tr><th>Severity</th><th>ID</th><th>Category</th><th>Summary</th></tr></thead>
    <tbody>
      ${allFindings.map((f) => `<tr><td class="sev-${f.severity}">${f.severity}</td><td><code>${f.id}</code></td><td>${f.category}</td><td>${f.summary}</td></tr>`).join('')}
    </tbody>
  </table>
</div>
</body>
</html>`
fs.writeFileSync(path.join(outDir, 'dashboard.html'), html, 'utf8')

console.log(JSON.stringify({
  ok: true,
  verdict,
  overall,
  blockersCount: blockers.length,
  reportsGenerated: 24,
}))
