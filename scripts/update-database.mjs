import { spawn } from 'node:child_process'

const scripts = ['import-monsters.mjs', 'sync-assets.mjs', 'sync-monster-images.mjs', 'validate-data.mjs']
for (const script of scripts) {
  await new Promise((resolvePromise, reject) => {
    const child = spawn(process.execPath, [`scripts/${script}`], { stdio: 'inherit' })
    child.once('exit', (code) => code === 0 ? resolvePromise() : reject(new Error(`${script} terminou com código ${code}`)))
    child.once('error', reject)
  })
}
