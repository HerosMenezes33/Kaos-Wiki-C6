import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'

const database = JSON.parse(await readFile(resolve('src/data/atlas.json'), 'utf8'))
const assets = new Map()
assets.set('maps/aden-interlude.jpg', 'https://lineage.pmfun.com/data/maps/world/Aden%20World%20Map%20Interlude.jpg')

for (const recipe of database.recipes) {
  assets.set(`items/${recipe.icon}.png`, `https://lineage.pmfun.com/data/img/${recipe.icon}.png`)
  if (recipe.monsterId) assets.set(`spawns/${recipe.monsterId}.png`, `https://lineage.pmfun.com/xes.php?npc=${recipe.monsterId}`)
}
for (const monster of Object.values(database.monsters ?? {})) {
  for (const entry of [...monster.drop, ...monster.spoil]) {
    if (entry.icon) assets.set(`items/${entry.icon}.png`, `https://lineage.pmfun.com/data/img/${entry.icon}.png`)
  }
}

async function download(relativePath, url) {
  const output = resolve('public/assets', relativePath)
  try {
    const current = await stat(output)
    if (current.size > 100) return 'cached'
  } catch {}

  const response = await fetch(url, { headers: { 'user-agent': 'KAOS-Atlas-Asset-Sync/1.0' } })
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`)
  const type = response.headers.get('content-type') ?? ''
  if (!type.startsWith('image/')) throw new Error(`${url}: conteúdo inesperado (${type})`)
  const bytes = new Uint8Array(await response.arrayBuffer())
  if (bytes.byteLength < 100) throw new Error(`${url}: arquivo incompleto`)
  await mkdir(dirname(output), { recursive: true })
  const temp = `${output}.tmp`
  await writeFile(temp, bytes)
  await rename(temp, output)
  return `${bytes.byteLength} bytes`
}

let index = 0
for (const [relativePath, url] of assets) {
  index += 1
  const result = await download(relativePath, url)
  console.log(`[${index}/${assets.size}] ${relativePath} (${result})`)
}
console.log(`${assets.size} recursos disponíveis localmente.`)
