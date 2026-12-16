import { readFile, rename, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const databasePath = resolve('src/data/atlas.json')
const tempPath = `${databasePath}.tmp`
const database = JSON.parse(await readFile(databasePath, 'utf8'))
const uniqueMonsters = [...new Map(database.recipes.filter((recipe) => recipe.monsterId).map((recipe) => [recipe.monsterId, recipe])).values()]

const normalize = (value) => value.replace(/\s+/g, ' ').trim()
const decode = (value) => value
  .replace(/<[^>]*>/g, ' ')
  .replace(/&nbsp;/gi, ' ')
  .replace(/&amp;/gi, '&')
  .replace(/&quot;/gi, '"')
  .replace(/&#0*39;|&apos;/gi, "'")
  .replace(/&lt;/gi, '<')
  .replace(/&gt;/gi, '>')
  .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
  .replace(/&#x([\da-f]+);/gi, (_, code) => String.fromCodePoint(Number.parseInt(code, 16)))
  .replace(/\s+/g, ' ')
  .trim()
const numberFrom = (text, label) => {
  const match = text.match(new RegExp(`${label}:\\s*([\\d,.]+)`, 'i'))
  return match ? Number(match[1].replaceAll(',', '')) : undefined
}

async function fetchWithRetry(url, attempts = 3) {
  let lastError
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await fetch(url, { headers: { 'user-agent': 'KAOS-Atlas-Database-Updater/1.0' } })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      return await response.text()
    } catch (error) {
      lastError = error
      if (attempt < attempts) await new Promise((resolveDelay) => setTimeout(resolveDelay, 500 * attempt))
    }
  }
  throw lastError
}

function parseLoot(tableHtml, sectionName) {
  const entries = []
  let section = ''
  const rows = tableHtml.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi) ?? []
  for (const row of rows) {
    const cells = [...row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map((match) => match[1])
    const rowText = decode(cells.join(' '))
    if (cells.length === 1 && /^(Drop|Spoil)$/i.test(rowText)) {
      section = rowText.toLowerCase()
      continue
    }
    if (section !== sectionName || cells.length < 3 || /class=["'][^"']*first_line/i.test(row)) continue
    const item = decode(cells[0]).replace(/\s*\(\s*view\s*\)\s*$/i, '')
    const chance = decode(cells[2])
    if (!item || !chance) continue
    const source = cells[0].match(/<img\b[^>]*\bsrc=["']([^"']+)/i)?.[1] ?? ''
    const icon = source.startsWith('data/img/') ? source.split('/').at(-1)?.replace(/\.png$/i, '') : undefined
    entries.push({ item, chance, ...(icon ? { icon } : {}) })
  }
  return entries
}

for (const [index, recipe] of uniqueMonsters.entries()) {
  const url = `https://lineage.pmfun.com/npc/${recipe.monsterId}/${recipe.slug}.html`
  const html = await fetchWithRetry(url)
  const table = html.match(/<table\b[^>]*class=["'][^"']*show_list[^"']*["'][^>]*>[\s\S]*?<\/table>/i)?.[0] ?? ''
  const firstRow = table.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/i)?.[0] ?? ''
  const heading = decode(firstRow.match(/<span\b[^>]*class=["'][^"']*txtbig[^"']*["'][^>]*>([\s\S]*?)<\/span>/i)?.[1] ?? '')
  const summary = decode(firstRow)
  const levelMatch = heading.match(/\((\d+)\)/)
  const behaviorMatch = summary.match(/\b(Passive|Aggressive)\b/i)
  const genderMatch = summary.match(/\b(male|female)\b/i)
  const level = levelMatch ? Number(levelMatch[1]) : undefined

  if (!level || !table) throw new Error(`Não foi possível interpretar ${url}`)

  database.monsters[String(recipe.monsterId)] = {
    id: recipe.monsterId,
    name: recipe.monster,
    level,
    behavior: behaviorMatch?.[1] ?? 'Não informado',
    ...(genderMatch ? { gender: genderMatch[1] } : {}),
    exp: numberFrom(summary, 'Exp'),
    sp: numberFrom(summary, 'SP'),
    hp: numberFrom(summary, 'HP'),
    pAtk: numberFrom(summary, 'P\\.Atk'),
    mAtk: numberFrom(summary, 'M\\.Atk'),
    runSpeed: numberFrom(summary, 'RunSpd'),
    attackRange: numberFrom(summary, 'Atk\\.Range'),
    drop: parseLoot(table, 'drop'),
    spoil: parseLoot(table, 'spoil'),
    sourceCheckedAt: new Date().toISOString().slice(0, 10)
  }
  console.log(`[${index + 1}/${uniqueMonsters.length}] ${recipe.monster}`)
}

database.updatedAt = new Date().toISOString().slice(0, 10)
database.contentVersion = database.updatedAt.replaceAll('-', '.')
await writeFile(tempPath, `${JSON.stringify(database, null, 2)}\n`, 'utf8')
await rename(tempPath, databasePath)
console.log(`Importação concluída: ${uniqueMonsters.length} fichas armazenadas localmente.`)
