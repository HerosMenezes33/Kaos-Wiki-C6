import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..', '..')
const REPORTS_DIR = path.join(ROOT, 'data-engine', 'reports')

const UA = 'KAOS-Atlas-DataEngine/3.0 (+local-research; factual-metadata-only)'

export async function runVindicationAudit() {
  const [robots, home] = await Promise.all([
    fetch('https://db.vindication.gr/robots.txt', { headers: { 'User-Agent': UA } }).then((r) => r.text()),
    fetch('https://db.vindication.gr/pt/vindicationx4/', { headers: { 'User-Agent': UA } }).then((r) => r.text()),
  ])

  const scripts = [...home.matchAll(/src=["']([^"']+\.js[^"']*)["']/gi)].map((m) => m[1])
  const audit = {
    generatedAt: new Date().toISOString(),
    domain: 'https://db.vindication.gr/',
    entryUrl: 'https://db.vindication.gr/pt/vindicationx4/',
    robotsText: robots,
    isSpaClientRendered: home.length < 15000 && scripts.length > 0,
    scriptsDetected: scripts,
    contentSignalsPresent: /Content-Signal/i.test(robots),
    reusableIconsAuthorized: 0,
    coverageStatus: 'partial-audit-only-spa-protected-by-content-signals',
    notes: 'Vindication x4 e uma SPA client-side com diretivas Content-Signal em robots.txt e customizacoes especificas do servidor x4. Nenhum icone foi extraido sem autorizacao explicita; dados do servidor x4 permanecem separados da base canonica Interlude C6.',
  }

  fs.mkdirSync(REPORTS_DIR, { recursive: true })
  fs.writeFileSync(path.join(REPORTS_DIR, 'audit-vindication.json'), `${JSON.stringify(audit, null, 2)}\n`, 'utf8')
  return audit
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runVindicationAudit()
    .then((audit) => console.log(JSON.stringify({ isSpa: audit.isSpaClientRendered, scripts: audit.scriptsDetected, contentSignals: audit.contentSignalsPresent, coverageStatus: audit.coverageStatus }, null, 2)))
    .catch((err) => { console.error(err); process.exit(1) })
}
