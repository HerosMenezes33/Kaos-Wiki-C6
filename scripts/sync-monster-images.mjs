import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const database = JSON.parse(await readFile(resolve('src/data/atlas.json'), 'utf8'))
const outputDirectory = resolve('public/assets/monsters')
const monsters = [...new Map(
  database.recipes
    .filter((recipe) => recipe.monsterId)
    .map((recipe) => [recipe.monsterId, recipe]),
).values()]

await mkdir(outputDirectory, { recursive: true })

for (const [index, recipe] of monsters.entries()) {
  const pageUrl = `https://l2interlude.com/en/npc/${recipe.slug}/`
  const pageResponse = await fetch(pageUrl, { headers: { 'user-agent': 'KAOS-Atlas/1.0 (local asset sync)' } })
  if (!pageResponse.ok) throw new Error(`${pageUrl}: HTTP ${pageResponse.status}`)

  const html = await pageResponse.text()
  const pattern = new RegExp(`(?:src|data-src)=["']([^"']*/i/npc/${recipe.monsterId}-[^"']+\\.webp)["']`, 'i')
  const match = html.match(pattern)
  if (!match) throw new Error(`${pageUrl}: imagem do monstro não encontrada`)

  const imageUrl = new URL(match[1], pageUrl)
  const imageResponse = await fetch(imageUrl, { headers: { 'user-agent': 'KAOS-Atlas/1.0 (local asset sync)' } })
  if (!imageResponse.ok) throw new Error(`${imageUrl}: HTTP ${imageResponse.status}`)
  if (!imageResponse.headers.get('content-type')?.startsWith('image/')) throw new Error(`${imageUrl}: conteúdo inesperado`)

  await writeFile(resolve(outputDirectory, `${recipe.monsterId}.webp`), Buffer.from(await imageResponse.arrayBuffer()))
  console.log(`[${index + 1}/${monsters.length}] ${recipe.monster} — ${recipe.monsterId}.webp`)
}

console.log(`${monsters.length} imagens de monstros armazenadas localmente.`)
