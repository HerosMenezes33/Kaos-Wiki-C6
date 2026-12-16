import { mkdir } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { resolve } from 'node:path'

const host = '127.0.0.1'
const port = 4173
const url = `http://${host}:${port}`
const vite = spawn(process.execPath, [resolve('node_modules/vite/bin/vite.js'), 'preview', '--host', host, '--port', String(port)], { stdio: 'inherit' })

async function waitForServer() {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const response = await fetch(url)
      if (response.ok) return
    } catch {}
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 250))
  }
  throw new Error('Servidor de preview não respondeu')
}

try {
  await waitForServer()
  await mkdir('.lighthouseci', { recursive: true })
  const exitCode = await new Promise((resolvePromise, reject) => {
    const audit = spawn(process.execPath, [
      resolve('node_modules/lighthouse/cli/index.js'), url,
      '--output=html', '--output=json', '--output-path=.lighthouseci/report',
      '--chrome-flags=--headless=new --no-sandbox', '--quiet',
    ], { stdio: 'inherit' })
    audit.once('error', reject)
    audit.once('exit', resolvePromise)
  })
  if (exitCode !== 0) process.exitCode = Number(exitCode) || 1
  else console.log('Relatórios: .lighthouseci/report.report.html e .report.json')
} finally {
  vite.kill('SIGTERM')
}
