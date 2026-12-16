import { access, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const path = resolve('src/data/atlas.json')
const database = JSON.parse(await readFile(path, 'utf8'))
const errors = []
const allowedGrades = new Set(['D', 'C', 'B', 'A', 'S'])
const allowedCategories = new Set(['Materiais', 'Shots', 'Blacksmith'])
const allowedMethods = new Set(['Spoil', 'Drop', 'Blacksmith'])
const keys = new Set()

if (database.schemaVersion !== 1) errors.push('schemaVersion deve ser 1')
if (!/^\d{4}\.\d{2}\.\d{2}$/.test(database.contentVersion)) errors.push('contentVersion inválida')
if (!Array.isArray(database.recipes) || database.recipes.length === 0) errors.push('recipes deve conter registros')

for (const [index, recipe] of database.recipes.entries()) {
  const label = `recipes[${index}]`
  for (const field of ['key', 'name', 'grade', 'category', 'method', 'monster', 'slug', 'icon']) {
    if (typeof recipe[field] !== 'string' || recipe[field].trim() === '') errors.push(`${label}.${field} inválido`)
  }
  if (keys.has(recipe.key)) errors.push(`${label}.key duplicada: ${recipe.key}`)
  keys.add(recipe.key)
  if (!allowedGrades.has(recipe.grade)) errors.push(`${label}.grade inválido`)
  if (!allowedCategories.has(recipe.category)) errors.push(`${label}.category inválida`)
  if (!allowedMethods.has(recipe.method)) errors.push(`${label}.method inválido`)
  if (recipe.category !== 'Blacksmith' && !Number.isInteger(recipe.monsterId)) errors.push(`${label}.monsterId obrigatório`)
  if (recipe.monsterId && !database.monsters?.[String(recipe.monsterId)]) errors.push(`${label}.monsterId sem ficha correspondente`)
  if (recipe.recipeChance !== undefined && (recipe.recipeChance <= 0 || recipe.recipeChance > 100)) errors.push(`${label}.recipeChance fora do intervalo`)
}

for (const [id, monster] of Object.entries(database.monsters ?? {})) {
  if (String(monster.id) !== id) errors.push(`monsters.${id}.id divergente`)
  if (!monster.name || !Number.isFinite(monster.level)) errors.push(`monsters.${id} incompleto`)
  if (!Array.isArray(monster.drop) || !Array.isArray(monster.spoil)) errors.push(`monsters.${id} sem tabelas de loot`)
  if (monster.drop?.length === 0) errors.push(`monsters.${id} sem registros de drop`)
  if (monster.spoil?.length === 0) errors.push(`monsters.${id} sem registros de spoil`)
  if (!Number.isFinite(monster.hp) || !Number.isFinite(monster.exp) || !Number.isFinite(monster.sp)) errors.push(`monsters.${id} sem atributos essenciais`)
  try {
    await access(resolve(`public/assets/monsters/${id}.webp`))
  } catch {
    errors.push(`monsters.${id} sem imagem local`)
  }
}

if (errors.length) {
  console.error(`Database inválida (${errors.length} erro(s)):`)
  for (const error of errors) console.error(`- ${error}`)
  process.exit(1)
}

console.log(`Database válida: ${database.recipes.length} receitas, ${Object.keys(database.monsters).length} fichas de monstros.`)
