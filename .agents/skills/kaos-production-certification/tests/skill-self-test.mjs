import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { execSync } from 'node:child_process'

const root = process.cwd()
const skillDir = path.join(root, '.agents', 'skills', 'kaos-production-certification')

const requiredFiles = [
  'SKILL.md',
  'README.md',
  'config/certification.config.json',
  'workflows/master-certification.json',
  'schemas/inventory.schema.json',
  'schemas/coverage.schema.json',
  'templates/certification-report.md',
  'scripts/kaos-certify.ps1',
  'scripts/01-inventory.mjs',
  'scripts/02-audit-data-quests-i18n.mjs',
  'scripts/03-audit-images-assets.mjs',
  'scripts/04-audit-browser-e2e.mjs',
  'scripts/05-audit-security-auth-infra.mjs',
  'scripts/06-audit-performance.mjs',
  'scripts/07-build-reports-and-dashboard.mjs',
]

for (const rel of requiredFiles) {
  const full = path.join(skillDir, rel)
  assert.ok(fs.existsSync(full), `Missing required skill file: ${rel}`)
  if (rel.endsWith('.json')) {
    JSON.parse(fs.readFileSync(full, 'utf8'))
  }
  if (rel.endsWith('.mjs')) {
    execSync(`node --check "${full}"`, { cwd: root, stdio: 'pipe' })
  }
}

const cfg = JSON.parse(fs.readFileSync(path.join(skillDir, 'config/certification.config.json'), 'utf8'))
assert.equal(cfg.languages.length, 4)
assert.equal(cfg.viewports.length, 8)
assert.equal(cfg.environments.production, 'https://wiki.kaoshub.com.br')

console.log(JSON.stringify({ ok: true, skill: cfg.skill, version: cfg.version, filesValidated: requiredFiles.length }))
