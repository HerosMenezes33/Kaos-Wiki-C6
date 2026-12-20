import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { EXPECTED_CALLBACKS, EXPECTED_ORIGIN, validateOAuthEnvironment } from './oauth-local-doctor.mjs'

test('aprova contrato local exato sem conceder liderança', () => {
  const privateRoot = path.resolve('.local-private')
  fs.mkdirSync(privateRoot, { recursive: true })
  const testDir = fs.mkdtempSync(path.join(privateRoot, 'doctor-test-'))
  const envPath = path.join(testDir, '.env.oauth.local')
  fs.writeFileSync(
    envPath,
    [
      'DISCORD_CLIENT_ID=test',
      'DISCORD_CLIENT_SECRET=test',
      `DISCORD_REDIRECT_URI=${EXPECTED_CALLBACKS.DISCORD_REDIRECT_URI}`,
      'GOOGLE_CLIENT_ID=test',
      'GOOGLE_CLIENT_SECRET=test',
      `GOOGLE_REDIRECT_URI=${EXPECTED_CALLBACKS.GOOGLE_REDIRECT_URI}`,
      `KAOS_PUBLIC_ORIGIN=${EXPECTED_ORIGIN}`,
    ].join('\n'),
  )
  try {
    const result = validateOAuthEnvironment(
      {
        DISCORD_CLIENT_ID: 'test',
        DISCORD_CLIENT_SECRET: 'test',
        DISCORD_REDIRECT_URI: EXPECTED_CALLBACKS.DISCORD_REDIRECT_URI,
        GOOGLE_CLIENT_ID: 'test',
        GOOGLE_CLIENT_SECRET: 'test',
        GOOGLE_REDIRECT_URI: EXPECTED_CALLBACKS.GOOGLE_REDIRECT_URI,
        KAOS_PUBLIC_ORIGIN: EXPECTED_ORIGIN,
      },
      envPath,
    )
    assert.equal(result.ok, true, result.errors.join('\n'))
  } finally {
    fs.rmSync(testDir, { recursive: true, force: true })
  }
})

test('rejeita callback divergente, VITE secret e concessão de líder por env', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kaos-oauth-doctor-'))
  const envPath = path.join(tempDir, '.env.oauth.local')
  fs.writeFileSync(envPath, 'VITE_GOOGLE_CLIENT_SECRET=x\nKAOS_AUTHORIZED_LEADER_EMAILS=x@example.invalid\n')
  try {
    const result = validateOAuthEnvironment(
      {
        DISCORD_CLIENT_ID: 'test',
        DISCORD_CLIENT_SECRET: 'test',
        DISCORD_REDIRECT_URI: 'http://127.0.0.1:4173/wrong',
        GOOGLE_CLIENT_ID: 'test',
        GOOGLE_CLIENT_SECRET: 'test',
        GOOGLE_REDIRECT_URI: EXPECTED_CALLBACKS.GOOGLE_REDIRECT_URI,
        KAOS_PUBLIC_ORIGIN: EXPECTED_ORIGIN,
      },
      envPath,
    )
    assert.equal(result.ok, false)
    assert.ok(result.errors.some((entry) => entry.includes('deve permanecer dentro')))
    assert.ok(result.errors.some((entry) => entry.includes('DISCORD_REDIRECT_URI')))
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true })
  }
})
