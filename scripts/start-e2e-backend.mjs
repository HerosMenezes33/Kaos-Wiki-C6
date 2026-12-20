import { copyFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

if (!existsSync('dist/index.html')) {
  throw new Error('Run npm run build before starting the Playwright backend.')
}

const directory = mkdtempSync(join(tmpdir(), 'kaos-e2e-'))
try {
  const database = join(directory, 'kaos-atlas.sqlite')
  copyFileSync('database/kaos-public-c6.sqlite', database)
  for (const key of Object.keys(process.env)) {
    if (/^(DATABASE_URL|POSTGRES_URL|NEON_|DISCORD_|GOOGLE_|KAOS_.*WEBHOOK)/i.test(key)) {
      delete process.env[key]
    }
  }
  process.env.KAOS_LOAD_ENV_FILES = '0'
  process.env.KAOS_HOSTING_PROFILE = 'playwright'
  process.env.KAOS_DB_PATH = database
  const { createKaosServer } = await import('../server/kaos-server.mjs')
  const server = createKaosServer()
  server.listen(44211, '127.0.0.1')
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
      server.close()
      server.closeAllConnections()
    })
  }
  await new Promise((resolve, reject) => {
    server.once('close', resolve)
    server.once('error', reject)
  })
} finally {
  try {
    rmSync(directory, { recursive: true, force: true })
  } catch (error) {
    console.warn('Could not remove the isolated Playwright database:', error.code)
  }
}
