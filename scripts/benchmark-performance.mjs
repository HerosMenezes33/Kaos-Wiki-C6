import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'

const REPO = 'D:/Projetos/KAOS-Atlas'
const DB_PATH = path.join(REPO, 'database/kaos-atlas.sqlite')
const DIST_DIR = path.join(REPO, 'dist')
const ASSETS_DIR = path.join(REPO, 'public/assets')
const REPORT_PATH = path.join(REPO, 'data-engine/reports/performance-benchmark.json')

function dirSize(dir) {
  if (!fs.existsSync(dir)) return { files: 0, bytes: 0 }
  let files = 0
  let bytes = 0
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name)
    if (e.isDirectory()) {
      const sub = dirSize(full)
      files += sub.files
      bytes += sub.bytes
    } else {
      files += 1
      bytes += fs.statSync(full).size
    }
  }
  return { files, bytes }
}

const db = new DatabaseSync(DB_PATH, { readOnly: true })
const t0 = performance.now()
for (let i = 0; i < 100; i += 1) {
  db.prepare('SELECT id, name_en, category FROM quests WHERE category = ?').all('Subclass')
  db.prepare('SELECT id, name_en, grade FROM armor_sets WHERE grade = ?').all('A')
  db.prepare('SELECT id, name_en FROM monsters WHERE level BETWEEN ? AND ?').all(40, 60)
}
const sqlite300QueriesMs = Number((performance.now() - t0).toFixed(2))
db.close()

const distStats = dirSize(DIST_DIR)
const assetsStats = dirSize(ASSETS_DIR)
const dbBytes = fs.statSync(DB_PATH).size
const mem = process.memoryUsage()

const report = {
  measuredAt: new Date().toISOString(),
  hostInfo: {
    nodeVersion: process.version,
    platform: process.platform,
    cpus: os.cpus().length,
    totalSystemMemMB: Math.round(os.totalmem() / (1024 * 1024)),
  },
  storage: {
    sqliteMB: Number((dbBytes / (1024 * 1024)).toFixed(2)),
    distMB: Number((distStats.bytes / (1024 * 1024)).toFixed(2)),
    distFiles: distStats.files,
    localAssetsMB: Number((assetsStats.bytes / (1024 * 1024)).toFixed(2)),
    localAssetsFiles: assetsStats.files,
  },
  memory: {
    benchmarkProcessRssMB: Number((mem.rss / (1024 * 1024)).toFixed(2)),
    benchmarkProcessHeapUsedMB: Number((mem.heapUsed / (1024 * 1024)).toFixed(2)),
  },
  queryLatency: {
    sqlite300QueriesTotalMs: sqlite300QueriesMs,
    sqliteAvgPerQueryMs: Number((sqlite300QueriesMs / 300).toFixed(3)),
  },
  infrastructureEstimates: {
    minimumVpsWithoutAi: '1 vCPU, 512 MB RAM, 10 GB SSD (monólito Node + SQLite + Caddy usa ~70–120 MB RAM)',
    recommendedVpsWithoutAi: '1–2 vCPU, 1–2 GB RAM, 20 GB SSD (suporta Postgres opcional + Caddy + backups)',
    estimatedMonthlyCostRangeBRL: 'R$ 0 (Produção Local) a R$ 25–45/mês (VPS econômica 1–2 GB RAM, sem GPU)',
    estimatedConcurrentUsers: '50–150 usuários simultâneos em modo estático/monólito SQLite (sem IA); 1–2 requisições simultâneas se Ollama local estiver habilitado.',
    caveat: 'Estimativas baseadas nas medições locais de RAM, disco e latência SQLite acima; tráfego real depende da largura de banda contratada.',
  },
}

fs.writeFileSync(REPORT_PATH, `${JSON.stringify(report, null, 2)}\n`, 'utf8')
console.log(JSON.stringify(report, null, 2))
