import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const DEFAULT_ENV_PATH = path.join(ROOT, '.local-private', '.env.oauth.local')
export const EXPECTED_ORIGIN = 'http://localhost:4173'
export const EXPECTED_CALLBACKS = Object.freeze({
  DISCORD_REDIRECT_URI: `${EXPECTED_ORIGIN}/api/auth/discord/callback`,
  GOOGLE_REDIRECT_URI: `${EXPECTED_ORIGIN}/api/auth/google/callback`,
})

const REQUIRED_SECRET_KEYS = Object.freeze([
  'DISCORD_CLIENT_ID',
  'DISCORD_CLIENT_SECRET',
  'GOOGLE_CLIENT_ID',
  'GOOGLE_CLIENT_SECRET',
])

function readEnvKeysOnly(envPath) {
  const text = fs.readFileSync(envPath, 'utf8')
  const keys = new Set()
  for (const rawLine of text.split(/\r?\n/u)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const match = line.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=/u)
    if (match) keys.add(match[1])
  }
  return keys
}

function isIgnoredByGit(envPath) {
  const relative = path.relative(ROOT, envPath)
  const result = spawnSync('git', ['check-ignore', '--quiet', '--', relative], {
    cwd: ROOT,
    stdio: 'ignore',
    windowsHide: true,
  })
  return result.status === 0
}

export function validateOAuthEnvironment(env = process.env, envPath = DEFAULT_ENV_PATH) {
  const errors = []
  const warnings = []
  const resolved = path.resolve(envPath)
  const privateRoot = path.resolve(ROOT, '.local-private') + path.sep

  if (!resolved.startsWith(privateRoot)) {
    errors.push('O arquivo OAuth deve permanecer dentro de .local-private/.')
  }
  if (!fs.existsSync(resolved)) {
    errors.push('Arquivo privado ausente: .local-private/.env.oauth.local')
    return { ok: false, errors, warnings }
  }
  if (!isIgnoredByGit(resolved)) {
    errors.push('O arquivo privado não está ignorado pelo Git.')
  }

  const declaredKeys = readEnvKeysOnly(resolved)
  for (const key of REQUIRED_SECRET_KEYS) {
    if (!declaredKeys.has(key) || !String(env[key] || '').trim()) {
      errors.push(`${key} não configurado.`)
    }
  }

  for (const [key, expected] of Object.entries(EXPECTED_CALLBACKS)) {
    const actual = String(env[key] || '').trim()
    if (actual !== expected) errors.push(`${key} deve ser exatamente ${expected}`)
  }

  const origin = String(env.KAOS_PUBLIC_ORIGIN || '').trim()
  if (origin !== EXPECTED_ORIGIN) {
    errors.push(`KAOS_PUBLIC_ORIGIN deve ser exatamente ${EXPECTED_ORIGIN}`)
  }

  const forbidden = [...declaredKeys].filter(
    (key) => key.startsWith('VITE_') || key === 'KAOS_AUTHORIZED_LEADER_EMAILS',
  )
  if (forbidden.length) {
    errors.push(`Variáveis proibidas no arquivo OAuth local: ${forbidden.join(', ')}`)
  }

  if (String(env.KAOS_REQUIRE_HTTPS || '').trim().toLowerCase() === 'true') {
    warnings.push('KAOS_REQUIRE_HTTPS=true impede o cookie local em HTTP; use HTTPS real ou false somente no localhost.')
  }

  return { ok: errors.length === 0, errors, warnings }
}

async function checkLiveStatus(origin) {
  const response = await fetch(`${origin}/api/auth/providers/status`, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(3000),
  })
  if (!response.ok) throw new Error(`status HTTP ${response.status}`)
  const body = await response.json()
  const errors = []
  if (body?.discord?.configured !== true) errors.push('Discord ainda não aparece como configured:true.')
  if (body?.google?.configured !== true) errors.push('Google ainda não aparece como configured:true.')
  if (body?.google?.autoGrantsLeader !== false) errors.push('Google deve manter autoGrantsLeader:false.')
  if (body?.discord?.roleScope !== 'player') errors.push('Discord deve manter roleScope:player.')
  if (body?.google?.roleScope !== 'authorized_leader') errors.push('Google deve manter roleScope:authorized_leader.')
  return errors
}

async function main() {
  const args = process.argv.slice(2)
  const live = args.includes('--live')
  const envArg = args.find((arg) => arg.startsWith('--env='))
  const envPath = envArg ? path.resolve(ROOT, envArg.slice('--env='.length)) : DEFAULT_ENV_PATH

  if (fs.existsSync(envPath)) process.loadEnvFile(envPath)
  const result = validateOAuthEnvironment(process.env, envPath)
  for (const warning of result.warnings) console.warn(`WARN: ${warning}`)
  for (const error of result.errors) console.error(`ERRO: ${error}`)

  if (result.ok && live) {
    try {
      const liveErrors = await checkLiveStatus(EXPECTED_ORIGIN)
      for (const error of liveErrors) console.error(`ERRO: ${error}`)
      result.ok = liveErrors.length === 0
    } catch (error) {
      console.error(`ERRO: servidor local indisponível para validação ao vivo (${error.message}).`)
      result.ok = false
    }
  }

  if (!result.ok) process.exitCode = 1
  else console.log(live ? 'OAuth local configurado e status ao vivo aprovado.' : 'Configuração OAuth local aprovada (valores preservados).')
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main()
}
