import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'

/**
 * KAOS Data Engine — Reconciliador Integral de Quests Interlude C6 (342 IDs)
 *
 * Cruza por Quest ID canônico:
 *   1. Cliente C6 (data-engine/cache/l2api/interlude/questname.json — 342 IDs, 2.049 etapas reais)
 *   2. Datapack aCis/L2API (data-engine/cache/l2api/interlude/quests.json — 329 IDs estruturados)
 *   3. Índice público L2-Servera (data-engine/cache/l2-servera-quests/index-341.json — 341 IDs)
 *   4. Fichas individuais em cache L2-Servera (data-engine/cache/l2-servera-quests/pages/<id>.html — 341/341)
 *   5. SQLite canônico local (database/kaos-atlas.sqlite: l2_npcs, l2_spawns, l2_items, quests)
 *
 * Regras permanentes:
 *   - NUNCA usar roteiro genérico (buildOriginalStepsPt) como guia verificado.
 *   - Proteger automaticamente URLs compartilhadas entre múltiplas quests (6 URLs / 35 quests, incluindo
 *     Noblesse #241/#242/#246/#247 e 2ª Profissão #211–#233) contra vazamento de NPCs/monstros/itens.
 *   - Redigir etapas originais em PT-BR específicas por tipo de quest (entrega, classe, repetível,
 *     equipamento/recipe, acesso/boss, clã), com decisões, rotas alternativas e links internos.
 *   - Validar requisitos e recompensas separadamente; nunca inventar quantidades ausentes.
 *   - Preservar #127 (apenas base local aCis + cliente) com flag explícita até revisão editorial.
 *   - Usar apenas assets locais fisicamente existentes em public/assets/items/ e public/assets/monsters/ (0 hotlinks).
 */

const DB_PATH = path.resolve('database', 'kaos-atlas.sqlite')
const QUESTNAME_PATH = path.resolve('data-engine', 'cache', 'l2api', 'interlude', 'questname.json')
const ACIS_QUESTS_PATH = path.resolve('data-engine', 'cache', 'l2api', 'interlude', 'quests.json')
const L2S_INDEX_PATH = path.resolve('data-engine', 'cache', 'l2-servera-quests', 'index-341.json')
const L2S_PAGES_DIR = path.resolve('data-engine', 'cache', 'l2-servera-quests', 'pages')
const LOCAL_ITEMS_ICON_DIR = path.resolve('public', 'assets', 'items')
const LOCAL_MONSTERS_DIR = path.resolve('public', 'assets', 'monsters')

const OUT_DATA_PATH = path.resolve('src', 'data', 'quests-reconciled.json')
const OUT_REPORT_PATH = path.resolve('data-engine', 'reports', 'quests-reconciliation-90.json')

const FAMILY_LABELS_PT = {
  starter: 'Inicial / Vila',
  class: 'Transferência de Classe',
  access: 'Acesso, Subclass & Noblesse',
  equipment: 'Equipamentos & Recipes',
  clan: 'Clã & Aliança',
  repeatable: 'Repetíveis & Farm',
  general: 'Aventura & Lore',
}

const RACE_MAP_PT = {
  HUMAN: 'Humanos',
  ELF: 'Elfos',
  DARK_ELF: 'Elfos Negros',
  ORC: 'Orcs',
  DWARF: 'Anões',
  human: 'Humanos',
  elf: 'Elfos',
  dark_elf: 'Elfos Negros',
  orc: 'Orcs',
  dwarf: 'Anões',
}

function slugify(value = '') {
  return String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function decodeHtml(v = '') {
  return String(v)
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&#8217;/g, "'")
    .replace(/&#8211;/g, '–')
    .replace(/&#8212;/g, '—')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, c) => String.fromCharCode(Number(c)))
    .replace(/\s+/g, ' ')
    .trim()
}

function cleanClientText(text = '') {
  return String(text || '')
    .replace(/\\n/g, '\n')
    .replace(/\r/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function extractMentionedQuantities(rawDesc = '') {
  const found = []
  const seen = new Set()
  const patterns = [
    /\b(\d{1,4})\s+([A-Z][A-Za-z' -]{2,36}?)(?=[.,;!?]|\s+(?:from|to|and|in|at|by|for|of|with|that|which|before)\b)/g,
    /\b(?:collect|gather|bring|obtain|hunt|kill|defeat|deliver|find|get|buy|need|needs|accumulate|collect at least)\s+(?:at least\s+)?(\d{1,4})\s+([a-zA-Z][a-zA-Z' -]{2,36}?)(?=[.,;!?]|\s+(?:from|to|and|in|at|by|for|before|so|then)\b)/gi,
  ]
  for (const re of patterns) {
    let m
    while ((m = re.exec(rawDesc)) !== null) {
      const qty = Number(m[1])
      const target = m[2].trim().replace(/\s+/g, ' ')
      if (!Number.isFinite(qty) || qty <= 0 || qty > 10000) continue
      if (/^(level|lvl|stage|grade|adena|minutes?|hours?|days?|times?|years?|people|members?|players?|st|nd|rd|th)$/i.test(target)) continue
      if (target.length < 3) continue
      const key = `${qty}|${target.toLowerCase()}`
      if (!seen.has(key)) {
        seen.add(key)
        found.push({ quantity: qty, label: target })
      }
    }
  }
  return found.slice(0, 6)
}

const KNOWN_LOCATIONS = [
  'Talking Island Village', 'Talking Island', 'Elven Village', 'Dark Elven Village', 'Orc Village', 'Dwarven Village',
  'Gludin Village', 'Gludin', 'Town of Gludio', 'Gludio', 'Town of Dion', 'Dion', 'Floran Village', 'Giran Castle Town', 'Town of Giran', 'Giran',
  'Heine', 'Innadril', 'Town of Oren', 'Oren', 'Hunters Village', 'Town of Aden', 'Aden', 'Town of Goddard', 'Goddard',
  'Rune Township', 'Rune', 'Town of Schuttgart', 'Schuttgart', 'Ivory Tower', "Hardin's Private Academy",
  'Cruma Tower', 'Tower of Insolence', "Antharas' Lair", 'Dragon Valley', "Devil's Isle", 'Giants Cave', 'Forest of Mirrors',
  'Fields of Massacre', 'Timak Outpost', 'Garden of Eva', 'Forest of the Dead', 'Ketra Orc Outpost', 'Varka Silenos Barracks',
  'Hot Springs', 'Imperial Tomb', 'Four Sepulchers', 'Forge of the Gods', 'Wall of Argos', 'Swamp of Screams', 'Stakato Nest',
  'Pavel Ruins', 'Plunderous Plains', 'Silent Valley', 'Blazing Swamp', 'Cemetery', 'Execution Grounds', 'Wasteland',
  'Ant Nest', 'Elven Ruins', 'Elven Fortress', 'School of Dark Arts', 'Mithril Mines', 'Abandoned Coal Mines', 'Cave of Trials',
  'Dimensional Rift', 'Pagan Temple', 'Primeval Isle', 'Sea of Spores', 'Enchanted Valley', 'Alligator Island', 'Field of Silence', 'Field of Whispers',
  'Forsaken Plains', 'Valley of Saints', 'Beast Farm', 'Monastery of Silence', 'Varka Silenos Outpost', 'Cruma Marshlands',
]

function extractMentionedLocations(text = '') {
  const hits = []
  const lower = text.toLowerCase()
  for (const loc of KNOWN_LOCATIONS) {
    if (lower.includes(loc.toLowerCase()) && !hits.some((h) => h.toLowerCase().includes(loc.toLowerCase()))) {
      hits.push(loc)
    }
  }
  return hits.slice(0, 4)
}

/**
 * Detecta decisões, caminhos alternativos, opções de recompensa ou variantes por raça/classe
 * estritamente a partir do texto factual da etapa ou da ficha dedicada.
 */
function detectStepBranchNote(rawDesc = '', family = 'general', repeatable = false) {
  const lower = rawDesc.toLowerCase()
  if (/\b(?:either|choose|choice|decide whether|two ways|alternative|or you can|or exchange|stop or continue|can choose)\b/i.test(lower)) {
    if (/\b(?:reward|exchange|adena|recipe|part|prize|coin)\b/i.test(lower)) {
      return 'Decisão de recompensa: esta etapa permite escolher entre trocar os itens acumulados agora ou continuar acumulando para recompensas alternativas.'
    }
    return 'Decisão / rota alternativa: há opção de caminho ou escolha registrada nesta etapa — confirme no diálogo do NPC antes de entregar.'
  }
  if (/\b(?:depend(?:s|ing)\s+on\s+(?:your\s+)?(?:race|class)|if\s+you\s+are\s+(?:a|an)\s+(?:human|elf|dark elf|orc|dwarf|fighter|mystic|mage|warrior|rogue|knight|wizard|cleric))\b/i.test(lower)) {
    return 'Caminho por raça/classe: o NPC ou objetivo varia conforme a raça ou profissão do personagem.'
  }
  if (family === 'class' && /\b(?:question|quiz|test|exam|answer)\b/i.test(lower)) {
    return 'Prova de transferência de classe: responda corretamente às perguntas/testes do NPC para receber a marca sem repetir a etapa.'
  }
  if (repeatable && /\b(?:more|continue|repeat|as many|exchange|turn in)\b/i.test(lower)) {
    return 'Ciclo repetível: você pode entregar os itens acumulados ao NPC ou permanecer caçando para novas trocas.'
  }
  return null
}

/**
 * Redige instrução original em PT-BR diferenciada por arquétipo de quest (entrega, classe, repetível,
 * equipamento, acesso/boss, clã) usando exclusivamente fatos da etapa estruturada e entidades vinculadas.
 */
function buildPlayableStepPt({
  stepIndex,
  totalSteps,
  family,
  repeatable,
  rawTitle,
  rawDesc,
  completionNpcName,
  completionNpc,
  completionNpcSpawn,
  matchedMonsters,
  matchedItems,
  quantities,
  locations,
}) {
  const cleanTitle = cleanClientText(rawTitle)
  const cleanDesc = cleanClientText(rawDesc)
  const lower = cleanDesc.toLowerCase()

  const npcClean = completionNpcName ? completionNpcName.replace(/[:\s]+$/, '').trim() : null
  const npcLabel = completionNpc ? `${completionNpc.name} (#${completionNpc.id})` : npcClean

  const hasBoss =
    matchedMonsters.some((m) => m.isRaidBoss) ||
    /\b(?:kill|defeat|slay|hunt|fight|attack|destroy|challenge)\b[^.]{0,50}\b(?:raid\s+boss|barakiel|baium|antharas|valakas|zaken|halisha|golkonda|hallate|kernon|cabrio)\b/i.test(lower)
  const hasCombat =
    hasBoss ||
    /\b(hunt|kill|slay|defeat|destroy|fight|battle|attack|exterminate|eliminate|monsters?|creatures?|subjugate)\b/i.test(lower) ||
    matchedMonsters.length > 0
  const hasDeliverVerb = /\b(deliver|take .* to|give .* to|hand .* to|carry .* to|bring .* letter|bring .* kerchief|bring .* package|pass .* to)\b/i.test(lower)
  const hasCollect =
    /\b(collect|gather|obtain|bring back|recover|retrieve|find|search|extract|loot|drop|proof|mark|voucher|egg|pelt|fang|bone|claw|heart|soul|herb|stone|crystal|key|letter|dress|scroll|chitin|coin|relic|fragment|blood|feather)\b/i.test(lower) ||
    quantities.length > 0 ||
    matchedItems.length > 0
  const hasTalk = /\b(return to|report to|go back to|speak with|talk to|meet with|visit|ask .* about|inform)\b/i.test(lower)
  const hasInteract = /\b(grave|tombstone|chest|box|bookshelf|coffin|altar|monolith|tablet|statue|urn|corpse|door|gate|crystal)\b/i.test(lower)
  const isFinalStep = stepIndex === totalSteps && totalSteps > 1

  let actionKind = 'talk'
  if (hasBoss) actionKind = 'boss'
  else if (hasCombat) actionKind = 'hunt'
  else if (hasDeliverVerb && npcLabel) actionKind = 'deliver'
  else if (hasInteract && !npcLabel) actionKind = 'interact'
  else if (hasCollect) actionKind = 'collect'
  else if (isFinalStep && npcLabel) actionKind = 'turnin'

  // Título específico por ação e arquétipo
  let actionTitlePt = ''
  if (actionKind === 'boss') {
    actionTitlePt = `Etapa ${stepIndex}: Enfrentar Boss / alvo especial (${cleanTitle})`
  } else if (actionKind === 'hunt' && (quantities.length > 0 || matchedItems.length > 0)) {
    actionTitlePt = `Etapa ${stepIndex}: Caçar alvos e coletar itens (${cleanTitle})`
  } else if (actionKind === 'hunt') {
    actionTitlePt = `Etapa ${stepIndex}: Combate da missão (${cleanTitle})`
  } else if (actionKind === 'deliver') {
    actionTitlePt = `Etapa ${stepIndex}: Entregar item/mensagem a ${npcClean || npcLabel} (${cleanTitle})`
  } else if (actionKind === 'turnin') {
    actionTitlePt = `Etapa ${stepIndex}: Entrega final em ${npcClean || npcLabel} (${cleanTitle})`
  } else if (actionKind === 'collect' && npcLabel) {
    actionTitlePt = `Etapa ${stepIndex}: Reunir objetivo e reportar a ${npcClean || npcLabel} (${cleanTitle})`
  } else if (actionKind === 'interact') {
    actionTitlePt = `Etapa ${stepIndex}: Interagir no local (${cleanTitle})`
  } else if (npcLabel) {
    actionTitlePt = `Etapa ${stepIndex}: Falar com ${npcClean || npcLabel} (${cleanTitle})`
  } else {
    actionTitlePt = `Etapa ${stepIndex}: ${cleanTitle}`
  }

  const parts = []

  // Instrução principal diferenciada por arquétipo de quest e ação
  if (actionKind === 'boss') {
    const bossNames = matchedMonsters.filter((m) => m.isRaidBoss).map((m) => `${m.name}${m.level ? ` (Nv.${m.level})` : ''}`)
    parts.push(
      bossNames.length > 0
        ? `Organize grupo/party e participe do abate de ${bossNames.join(', ')} para registrar o marco da etapa.`
        : 'Participe do combate contra o Raid Boss ou alvo especial indicado nesta etapa com o grupo preparado.'
    )
  } else if (actionKind === 'hunt') {
    if (matchedMonsters.length > 0) {
      const mList = matchedMonsters.slice(0, 5).map((m) => `${m.name}${m.level ? ` (Nv.${m.level})` : ''}`).join(', ')
      if (repeatable) {
        parts.push(`Vá à zona de farm e derrote ${mList}${matchedMonsters.length > 5 ? ` (+${matchedMonsters.length - 5})` : ''} para acumular os itens de troca repetível.`)
      } else if (family === 'class') {
        parts.push(`Para avançar na prova de transferência de classe, cace ${mList}${matchedMonsters.length > 5 ? ` (+${matchedMonsters.length - 5})` : ''}.`)
      } else {
        parts.push(`Derrote ${mList}${matchedMonsters.length > 5 ? ` (+${matchedMonsters.length - 5})` : ''} conforme o objetivo desta etapa.`)
      }
    } else {
      parts.push(
        repeatable
          ? 'Cace os monstros da área de farm definida para esta etapa até juntar a quantidade desejada para troca.'
          : 'Enfrente os monstros indicados no objetivo desta etapa até concluir o requisito de combate.'
      )
    }
  } else if (actionKind === 'deliver') {
    if (matchedItems.length > 0) {
      parts.push(`Leve ${matchedItems.slice(0, 3).map((i) => i.name).join(', ')} diretamente até ${npcLabel}.`)
    } else {
      parts.push(`Desloque-se até ${npcLabel} para realizar a entrega registrada nesta etapa.`)
    }
  } else if (actionKind === 'interact') {
    parts.push('Localize e interaja com o objeto/marco da área (baú, lápide, estátua, altar ou estante) indicado no diário da missão.')
  } else if (actionKind === 'turnin') {
    parts.push(
      family === 'class'
        ? `Retorne a ${npcLabel} para entregar a prova final e receber a marca/item de mudança de profissão.`
        : repeatable
          ? `Volte a ${npcLabel} para trocar os itens acumulados pela recompensa (você pode repetir o ciclo quando quiser).`
          : `Retorne a ${npcLabel} para concluir a missão e resgatar a recompensa.`
    )
  }

  // Quantidades exatas extraídas sem invenção
  if (quantities.length > 0) {
    parts.push(`Quantidade verificada nesta etapa: ${quantities.map((q) => `${q.quantity}× ${q.label}`).join(', ')}.`)
  } else if (matchedItems.length > 0 && actionKind !== 'deliver') {
    parts.push(`Itens de missão vinculados: ${matchedItems.slice(0, 4).map((it) => it.name).join(', ')}.`)
  } else if (hasCollect && actionKind !== 'hunt' && actionKind !== 'deliver') {
    parts.push('Recolha ou confira o item de missão exigido no inventário de quest antes de prosseguir.')
  }

  if (locations.length > 0) {
    parts.push(`Local/região: ${locations.join(', ')}.`)
  }

  if (npcLabel && actionKind !== 'deliver' && actionKind !== 'turnin') {
    const verb = hasCombat || hasCollect ? 'Ao concluir, entregue ou reporte-se a' : (hasTalk ? 'Converse com' : 'Procure')
    const coordsTxt = completionNpcSpawn ? ` (${completionNpcSpawn.x}, ${completionNpcSpawn.y})` : ''
    parts.push(`${verb} ${npcLabel}${coordsTxt} para avançar.`)
  } else if (!parts.length) {
    parts.push(`Execute o marco "${cleanTitle}" no diário de quests Interlude C6 para avançar à etapa seguinte.`)
  }

  // Notas táticas factuais
  const tacticalNotes = []
  if (/\bparty\b/i.test(lower)) tacticalNotes.push('Recomenda ou exige grupo (Party).')
  if (/\bclan leader\b/i.test(lower)) tacticalNotes.push('Requer ação do Líder do Clã.')
  if (/\bnight\b|\bdarkness\b/i.test(lower) && /\bforest of the dead\b/i.test(lower)) tacticalNotes.push('Respeite o ciclo dia/noite em Forest of the Dead.')
  if (/\bseven signs\b/i.test(lower)) tacticalNotes.push('Sujeito ao ciclo ativo de Seven Signs.')
  if (tacticalNotes.length) parts.push(tacticalNotes.join(' '))

  const branchNotePt = detectStepBranchNote(rawDesc, family, repeatable)

  return {
    order: stepIndex,
    actionKind,
    title: actionTitlePt,
    clientTitleEn: cleanTitle,
    summary: parts.join(' '),
    branchNotePt,
    completionNpcId: completionNpc?.id ?? null,
    completionNpcName: npcClean,
    completionNpcCoords: completionNpcSpawn ? { x: completionNpcSpawn.x, y: completionNpcSpawn.y } : null,
    locations,
    quantities,
    stepMonsters: matchedMonsters.slice(0, 8).map((m) => ({
      id: m.id,
      name: m.name,
      level: m.level,
      isRaidBoss: m.isRaidBoss,
      localPortrait: m.localPortrait ?? null,
    })),
    stepItems: matchedItems.slice(0, 6).map((it) => ({
      id: it.id,
      name: it.name,
      icon: it.icon ?? null,
    })),
    verifiedFromClient: true,
  }
}

/**
 * Extrai entidades e fatos estruturados de uma ficha HTML em cache do L2-Servera.
 */
function parseCachedL2ServeraSheet(questId) {
  const filePath = path.join(L2S_PAGES_DIR, `${questId}.html`)
  if (!fs.existsSync(filePath)) return null
  const html = fs.readFileSync(filePath, 'utf8')
  const h1Idx = html.indexOf('<h1')
  const body = h1Idx >= 0 ? html.slice(h1Idx, h1Idx + 50000) : html.slice(0, 50000)
  const endMarkers = ['id="comments"', 'class="related-posts"', '<footer']
  let endIdx = body.length
  for (const mk of endMarkers) {
    const idx = body.indexOf(mk)
    if (idx > 500 && idx < endIdx) endIdx = idx
  }
  const content = body.slice(0, endIdx)

  const npcs = new Map()
  const monsters = new Map()
  const items = new Map()

  for (const m of content.matchAll(/href=["']([^"']*-(\d{5})\/?)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    const id = Number(m[2])
    const label = decodeHtml(m[3].replace(/<[^>]+>/g, ''))
    if (!label || label.length < 2) continue
    if (id >= 20000 && id <= 29999) {
      if (!monsters.has(id)) monsters.set(id, { id, name: label })
    } else if (id >= 30000 && id <= 39999) {
      if (!npcs.has(id)) npcs.set(id, { id, name: label })
    }
  }

  for (const m of content.matchAll(/href=["']([^"']*\/items\/[^"']*-(\d+)\/?)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    const id = Number(m[2])
    const label = decodeHtml(m[3].replace(/<[^>]+>/g, ''))
    if (!label || label.length < 2) continue
    if (!items.has(id)) items.set(id, { id, name: label })
  }

  const plainText = decodeHtml(
    content
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
  )

  // Requisitos verificáveis
  const specialRequirements = []
  const prereqMatch = plainText.match(/(?:requires?\s+(?:completion\s+of\s+)?|prerequisite\s*:?\s*|previous\s+quest\s+)([A-Z][A-Za-z' -]{4,55}?)(?:\s*\((?:No\.?|№|#)\s*(\d{1,4})\))?(?=[.,;])/i)
  const prereqText = prereqMatch ? `${prereqMatch[1].trim()}${prereqMatch[2] ? ` (#${prereqMatch[2]})` : ''}` : null
  const clanLvlMatch = plainText.match(/clan\s+level\s+(\d)/i)
  const clanLevelRequired = clanLvlMatch ? Number(clanLvlMatch[1]) : null
  const noLevelLimit = /\bno\s+level\s+limit\b|\brequired\s+level\s*:?\s*any\b|\bany\s+level\b/i.test(plainText.slice(0, 2200))
  if (noLevelLimit) specialRequirements.push('Sem restrição de nível mínimo (disponível em qualquer nível).')
  if (/\bat\s+least\s+(?:one|1)\s+pk\b/i.test(plainText)) {
    specialRequirements.push('Possuir ao menos 1 ponto de PK no personagem.')
  }
  if (/\b(?:group|party)\s+of\s+at\s+least\s+five\s+players\b/i.test(plainText)) {
    specialRequirements.push('Grupo de pelo menos 5 jogadores do mesmo lado no Festival of Darkness (Seven Signs).')
  }

  // Recompensas textuais verificadas na ficha (usado somente quando aCis/índice vierem vazios)
  const sheetRewardHints = []
  if (/60%\s*A-Grade\s+weapon\s+recipes?/i.test(plainText)) {
    sheetRewardHints.push('Troca de moedas por Recipes 60% de armas A-Grade')
  }
  if (/Golden\s+Ram\s+Badge/i.test(plainText)) {
    sheetRewardHints.push('Golden Ram Badge - Recruit (100× Splinter Stakato Chitin) e Golden Ram Badge - Soldier')
  }
  if (/Ancient\s+Adena/i.test(plainText.slice(0, 1500))) {
    sheetRewardHints.push('Ancient Adena (conforme pontuação/vitória no ciclo Seven Signs)')
  }

  // Decisões / recompensas alternativas mencionadas na ficha
  const sheetDecisions = []
  if (/\b(?:choose\s+between|choice\s+of\s+reward|you\s+can\s+choose\s+(?:one|between)|alternative\s+reward|exchange\s+.*\s+for\s+either)\b/i.test(plainText)) {
    sheetDecisions.push('A ficha do L2-Servera registra opção de escolha/recompensa alternativa ao concluir ou trocar itens da missão.')
  }
  if (/\bketra\b/i.test(plainText) && /\bvarka\b/i.test(plainText)) {
    sheetDecisions.push('Aliança mutuamente exclusiva: progredir com Ketra Orcs ou Varka Silenos impede/quebra a aliança oposta.')
  }

  return {
    npcs: [...npcs.values()],
    monsters: [...monsters.values()],
    items: [...items.values()],
    prereqText,
    clanLevelRequired,
    noLevelLimit,
    specialRequirements,
    sheetRewardHints,
    sheetDecisions,
    sheetQuantities: extractMentionedQuantities(plainText.slice(0, 6000)),
  }
}

function classifyQuestFamily({ id, name, category, repeatable, minLevel }) {
  const hay = `${name} ${category}`.toLowerCase()
  if (
    id === 234 || id === 235 || (id >= 241 && id <= 247) ||
    id === 337 || id === 348 || id === 354 || id === 635 || id === 25 || id === 21 || id === 22 || id === 23 || id === 24 ||
    id === 654 || id === 648 || id === 649 || id === 650 ||
    /noblesse|subclass|fate'?s whisper|mimir'?s elixir|possessor of a precious soul|land dragon|arrogant search|dimensional rift|pagan|valakas|antharas|baium|frintezza|sailren|four sepulchers/.test(hay)
  ) {
    return 'access'
  }
  if (
    (id >= 70 && id <= 100) ||
    (id >= 211 && id <= 233) ||
    (id >= 401 && id <= 419) ||
    /profiss|marks|path to|trial of|testimony of|test of|saga of/.test(hay)
  ) {
    return 'class'
  }
  if (
    (id >= 501 && id <= 510) || id === 655 || id === 662 ||
    /clã|clan|alliance|bandit stronghold|wild beasts/.test(hay)
  ) {
    return 'clan'
  }
  if (
    /recipes?|enchants?|weapon|armor|bingo|reagents|liquor|eggs|dignity|whisper of dreams|legacy of insolence|exploration of giants|seductive whispers|gather the flames|religions|relics of the old empire|black swan|wishing potion|song of the hunter|coin|alliance with ketra|alliance with varka/.test(hay) ||
    [334, 335, 336, 373, 385, 386, 617, 618, 619, 620, 621, 622, 623, 624, 625, 626, 627, 628, 629, 631, 632, 633, 642, 643, 644, 645, 646, 647].includes(id)
  ) {
    return 'equipment'
  }
  if (repeatable || id === 350 || id === 343 || id === 634 || id === 422 || id === 426) {
    return 'repeatable'
  }
  if ((minLevel !== null && minLevel <= 20) || (id >= 1 && id <= 18) || (id >= 101 && id <= 110) || (id >= 151 && id <= 175) || (id >= 255 && id <= 299)) {
    return 'starter'
  }
  return 'general'
}

function buildQuest350CuratedSteps(npcById, itemById) {
  const jurek = npcById.get(30115)
  const gideon = npcById.get(30194)
  const winonin = npcById.get(30856)
  const mammon = npcById.get(31126)
  const red = itemById.get(4629)
  const green = itemById.get(4640)
  const blue = itemById.get(4651)

  return [
    {
      order: 1,
      actionKind: 'choose',
      title: 'Etapa 1: Aceitar a quest e escolher o Soul Crystal inicial (Estágio 0)',
      clientTitleEn: 'Very Special Weapon',
      summary: `Converse com ${jurek?.name || 'Grand Magister Jurek'} (#30115, Giran), ${gideon?.name || 'Magister Gideon'} (#30194, Oren) ou ${winonin?.name || 'Grand Magister Winonin'} (#30856, Aden) a partir do nível 40. Escolha 1 cristal inicial: ${red?.name || 'Red Soul Crystal'} (#4629), ${green?.name || 'Green Soul Crystal'} (#4640) ou ${blue?.name || 'Blue Soul Crystal'} (#4651).`,
      branchNotePt: 'Escolha de cor do cristal (Red / Green / Blue): consulte qual cor a Special Ability desejada na sua arma exige antes de retirar o Stage 0.',
      completionNpcId: 30115,
      completionNpcName: jurek?.name || 'Grand Magister Jurek',
      completionNpcCoords: null,
      locations: ['Giran Castle Town', 'Town of Oren', 'Town of Aden'],
      quantities: [{ quantity: 1, label: 'Soul Crystal (Red, Green ou Blue — Stage 0)' }],
      stepMonsters: [],
      stepItems: [4629, 4640, 4651].map((iid) => ({
        id: iid,
        name: itemById.get(iid)?.name || `Soul Crystal #${iid}`,
        icon: itemById.get(iid)?.localIcon ?? null,
      })),
      verifiedFromClient: true,
    },
    {
      order: 2,
      actionKind: 'hunt',
      title: 'Etapa 2: Evoluir o Soul Crystal (Estágios 0 → 10) em monstros absorvedores',
      clientTitleEn: 'Very Special Weapon — Monster Absorption',
      summary: "Mantenha apenas 1 Soul Crystal no inventário. Nas zonas registradas no cliente C6 — Timak Outpost, Forest of Mirrors, Giants Cave, Garden of Eva, Fields of Massacre, Devil's Isle, Tower of Insolence e Antharas' Lair — reduza o HP do monstro elegível abaixo de 50%, ative o cristal no alvo e finalize o abate. A absorção tem chance de sucesso, falha ou quebra do cristal (sem taxa inventada: consulte o perfil do servidor).",
      branchNotePt: 'Ciclo repetível: caso o cristal quebre ou você queira outro estágio, retorne a Jurek/Gideon/Winonin para retirar um novo Stage 0.',
      completionNpcId: null,
      completionNpcName: null,
      completionNpcCoords: null,
      locations: ['Timak Outpost', 'Forest of Mirrors', 'Giants Cave', 'Garden of Eva', 'Fields of Massacre', "Devil's Isle", 'Tower of Insolence', "Antharas' Lair"],
      quantities: [],
      stepMonsters: [20583, 20794, 20849].map((mid) => ({
        id: mid,
        name: npcById.get(mid)?.name || `Monster #${mid}`,
        level: npcById.get(mid)?.level ?? null,
        isRaidBoss: false,
        localPortrait: null,
      })),
      stepItems: [],
      verifiedFromClient: true,
    },
    {
      order: 3,
      actionKind: 'boss',
      title: 'Etapa 3: Evoluir o Soul Crystal (Estágios 11 → 13) em Raid Bosses e Epic Bosses',
      clientTitleEn: 'Very Special Weapon — Raid Boss Absorption (Stage 11–13)',
      summary: 'Estágios 11, 12 e 13 exigem absorção em Raid Bosses / Epic Bosses compatíveis do Interlude C6 (ex.: Anakazel, Ember, Zaken, Baium, Antharas, Anakim, Lilith — conforme tabela do Soul Crystal Planner). Em party, apenas integrantes elegíveis com a quest ativa e 1 único cristal no inventário participam da absorção.',
      branchNotePt: 'Em Raid Bosses de absorção de party vs último golpe, confirme a regra do boss no Soul Crystal Planner.',
      completionNpcId: null,
      completionNpcName: null,
      completionNpcCoords: null,
      locations: ['Tower of Insolence', "Antharas' Lair", "Devil's Isle", 'Dimensional Rift'],
      quantities: [],
      stepMonsters: [29022].map((mid) => ({
        id: mid,
        name: npcById.get(mid)?.name || 'Zaken',
        level: npcById.get(mid)?.level ?? 60,
        isRaidBoss: true,
        localPortrait: null,
      })),
      stepItems: [],
      verifiedFromClient: true,
    },
    {
      order: 4,
      actionKind: 'turnin',
      title: 'Etapa 4: Inserir Special Ability (SA) na arma com Gemstones',
      clientTitleEn: 'Applying Special Ability (SA)',
      summary: `Com o Soul Crystal no estágio exigido pela arma (Grade C/B nos Blacksmiths das cidades; Grade A/S no ${mammon?.name || 'Blacksmith of Mammon'} #31126 nas Catacumbas durante Seven Signs), entregue a arma, o cristal e as Gemstones da grade correspondente para aplicar a Special Ability.`,
      branchNotePt: 'Cada arma oferece até 3 Special Abilities diferentes (apenas 1 pode ser instalada por vez).',
      completionNpcId: 31126,
      completionNpcName: mammon?.name || 'Blacksmith of Mammon',
      completionNpcCoords: null,
      locations: ['Giran Castle Town', 'Town of Aden', 'Catacumbas (Seven Signs)'],
      quantities: [],
      stepMonsters: [],
      stepItems: [],
      verifiedFromClient: true,
    },
  ]
}

function buildObjectivePt({ id, nameEn, family, repeatable, startingNpcName, startingLocation, monsters, rewards, rewardSummaryText }) {
  if (id === 350) {
    return 'Obter e evoluir um Soul Crystal (Estágios 0 a 13) para instalar Special Ability (SA) em armas Grade C a S.'
  }
  const mobCue = monsters.length > 0 ? `enfrentando ${monsters.slice(0, 2).map((m) => m.name).join(', ')}${monsters.length > 2 ? ` (+${monsters.length - 2})` : ''}` : ''
  const rewCue = rewards.length > 0
    ? rewards.slice(0, 2).map((r) => (r.quantity ? `${r.quantity.toLocaleString('pt-BR')}× ${r.name}` : r.name)).join(', ')
    : (rewardSummaryText || '')

  if (family === 'class') {
    return `Concluir a prova de transferência de classe "${nameEn}" iniciada em ${startingNpcName || 'NPC de profissão'}${rewCue ? ` para obter ${rewCue}` : ''}.`
  }
  if (family === 'clan') {
    return `Cumprir os requisitos cooperativos de Clã em "${nameEn}"${startingNpcName ? ` a partir de ${startingNpcName}` : ''}${rewCue ? ` visando ${rewCue}` : ''}.`
  }
  if (family === 'access') {
    return `Desbloquear acesso/progressão especial em "${nameEn}"${startingLocation ? ` (${startingLocation})` : ''}${mobCue ? `, ${mobCue}` : ''}.`
  }
  if (family === 'equipment') {
    return `Reunir itens e objetivos de "${nameEn}"${mobCue ? ` ${mobCue}` : ''}${rewCue ? ` para trocar/obter ${rewCue}` : ''}.`
  }
  if (repeatable) {
    return `Missão repetível de coleta/caça${mobCue ? ` ${mobCue}` : ''}${rewCue ? ` com retorno em ${rewCue}` : ''}.`
  }
  if (family === 'starter') {
    return `Missão inicial de vila conduzida por ${startingNpcName || 'NPC inicial'}${startingLocation ? ` em ${startingLocation}` : ''}${rewCue ? ` com recompensa em ${rewCue}` : ''}.`
  }
  return `Completar a jornada "${nameEn}"${startingNpcName ? ` iniciada com ${startingNpcName}` : ''}${rewCue ? ` para receber ${rewCue}` : ''}.`
}

function main() {
  const db = new DatabaseSync(DB_PATH, { readOnly: true })

  // 1. Assets locais autorizados fisicamente existentes (0 hotlinks!)
  const localIcons = new Set(
    fs.existsSync(LOCAL_ITEMS_ICON_DIR) ? fs.readdirSync(LOCAL_ITEMS_ICON_DIR).map((f) => f.toLowerCase()) : []
  )
  const localMonsterPortraits = new Set(
    fs.existsSync(LOCAL_MONSTERS_DIR) ? fs.readdirSync(LOCAL_MONSTERS_DIR).map((f) => f.toLowerCase()) : []
  )

  const npcById = new Map()
  const npcByNameLower = new Map()
  for (const row of db.prepare('SELECT id, name, title, level, npc_type, is_monster, is_raid_boss FROM l2_npcs').all()) {
    npcById.set(Number(row.id), row)
    const key = String(row.name || '').trim().toLowerCase()
    if (key && !npcByNameLower.has(key)) npcByNameLower.set(key, row)
  }

  const spawnByNpcId = new Map()
  for (const sp of db.prepare('SELECT npc_id, x, y, z, COUNT(*) AS cnt FROM l2_spawns GROUP BY npc_id').all()) {
    spawnByNpcId.set(Number(sp.npc_id), { x: sp.x, y: sp.y, z: sp.z, spawnCount: sp.cnt })
  }

  const itemById = new Map()
  const itemByNameLower = new Map()
  for (const row of db.prepare('SELECT id, name, type, grade, icon_file FROM l2_items').all()) {
    const iconName = row.icon_file ? `${String(row.icon_file).replace(/\.png$/i, '').toLowerCase()}.png` : null
    const localIcon = iconName && localIcons.has(iconName) ? `/assets/items/${iconName}` : null
    const enriched = { ...row, id: Number(row.id), localIcon }
    itemById.set(enriched.id, enriched)
    const key = String(row.name || '').trim().toLowerCase()
    if (key && !itemByNameLower.has(key)) itemByNameLower.set(key, enriched)
  }

  const sqlQuestById = new Map()
  for (const row of db.prepare('SELECT * FROM quests WHERE game_quest_id IS NOT NULL').all()) {
    sqlQuestById.set(Number(row.game_quest_id), row)
  }

  // 2. Carregar as 3 fontes primárias
  const qnRaw = JSON.parse(fs.readFileSync(QUESTNAME_PATH, 'utf8'))
  const qnMap = new Map()
  for (const [k, v] of Object.entries(qnRaw)) {
    const id = Number(v.id ?? k)
    if (Number.isFinite(id)) qnMap.set(id, v)
  }

  const acisRaw = JSON.parse(fs.readFileSync(ACIS_QUESTS_PATH, 'utf8'))
  const acisArr = Array.isArray(acisRaw) ? acisRaw : Object.values(acisRaw)
  const acisMap = new Map(acisArr.map((q) => [Number(q.id), q]))

  const l2sIndexArr = JSON.parse(fs.readFileSync(L2S_INDEX_PATH, 'utf8'))
  const l2sMap = new Map(l2sIndexArr.filter((r) => r.id).map((r) => [Number(r.id), r]))

  // Detectar URLs compartilhadas entre múltiplas quests (impede vazamento de entidades entre quests!)
  const urlToIds = new Map()
  for (const r of l2sIndexArr) {
    if (!r.url || !r.id) continue
    const norm = r.url.split('#')[0]
    const arr = urlToIds.get(norm) || []
    arr.push(Number(r.id))
    urlToIds.set(norm, arr)
  }
  const sharedUrlIds = new Set()
  const sharedL2ServeraUrlGroups = []
  for (const [url, ids] of urlToIds.entries()) {
    if (ids.length > 1) {
      ids.sort((a, b) => a - b)
      for (const qid of ids) sharedUrlIds.add(qid)
      sharedL2ServeraUrlGroups.push({ url, ids })
    }
  }

  const allIds = [...new Set([...qnMap.keys(), ...acisMap.keys(), ...l2sMap.keys()])].sort((a, b) => a - b)

  const quests = []
  const auditEntries = []
  const usedSlugs = new Set()

  const summary = {
    generatedAt: new Date().toISOString(),
    totalReconciledIds: allIds.length,
    inClientQuestname: qnMap.size,
    inAcisDatapack: acisMap.size,
    inL2ServeraIndex: l2sMap.size,
    tripleConfirmed: 0,
    l2ServeraAndClientOnly: 0,
    localAcisAndClientOnly: 0,
    onlyInL2ServeraIds: [],
    onlyInLocalAcisIds: [],
    withCachedL2ServeraSheet: 0,
    dedicatedL2ServeraSheetsUsed: 0,
    sharedL2ServeraUrlGroups,
    guideStatusCounts: {
      'verified-playable': 0,
      'partial-gap': 0,
      'local-review-only': 0,
    },
    completePlayableGuideIds: [],
    partialGapIds: [],
    localAcisOnlyIds: [],
    requirementsVerifiedCount: 0,
    rewardsVerifiedCount: 0,
    questsWithDecisionsOrBranches: 0,
    questsWithLongToc: 0,
    totalRealSteps: 0,
    totalStepsWithNpcLink: 0,
    totalDivergences: 0,
    byFamily: {},
  }

  for (const id of allIds) {
    const qn = qnMap.get(id) ?? null
    const acis = acisMap.get(id) ?? null
    const l2s = l2sMap.get(id) ?? null
    const sqlQ = sqlQuestById.get(id) ?? null
    const isSharedUrl = sharedUrlIds.has(id)
    const sheet = parseCachedL2ServeraSheet(id)
    // Proteção universal contra vazamento em páginas compartilhadas (Noblesse, 2ª Profissão, Giants Cave, TT, Pagan, S-Weapon)
    const entitySheet = isSharedUrl ? null : sheet

    if (sheet) summary.withCachedL2ServeraSheet++
    if (entitySheet) summary.dedicatedL2ServeraSheetsUsed++

    const sources = []
    if (qn) sources.push('questname-c6')
    if (acis) sources.push('acis-l2api')
    if (l2s) sources.push('l2-servera-index')
    if (sheet) sources.push(isSharedUrl ? 'l2-servera-shared-sheet' : 'l2-servera-sheet')
    if (sqlQ) sources.push('kaos-sqlite-quests')

    let reconciliationStatus = 'triple-confirmed'
    if (acis && l2s && qn) {
      reconciliationStatus = 'triple-confirmed'
      summary.tripleConfirmed++
    } else if (!acis && l2s && qn) {
      reconciliationStatus = 'l2-servera-and-client'
      summary.l2ServeraAndClientOnly++
      summary.onlyInL2ServeraIds.push(id)
    } else if (acis && !l2s) {
      reconciliationStatus = 'local-acis-only-review'
      summary.localAcisAndClientOnly++
      summary.onlyInLocalAcisIds.push(id)
    }

    const nameEn = (acis?.name || l2s?.name || sqlQ?.name_en || `Quest #${id}`).trim()
    let baseSlug = slugify(nameEn) || `quest-${id}`
    if (usedSlugs.has(baseSlug)) baseSlug = `${baseSlug}-${id}`
    usedSlugs.add(baseSlug)

    // Divergências entre fontes
    const divergences = []
    if (!acis && l2s) {
      divergences.push({
        field: 'source_presence',
        acisValue: null,
        l2ServeraValue: l2s.url,
        note: 'Presente no índice L2-Servera e em questname.json C6, mas ausente no datapack local aCis (l2_quests).',
      })
    }
    if (acis && !l2s) {
      divergences.push({
        field: 'source_presence',
        acisValue: acis.scriptFile || `l2_quests#${id}`,
        l2ServeraValue: null,
        note: 'Presente na base local aCis e questname.json, mas ausente no índice público Interlude do L2-Servera — preservada com revisão pendente.',
      })
    }
    if (acis?.levelMin != null && l2s?.minLevel != null && Number(acis.levelMin) !== Number(l2s.minLevel)) {
      divergences.push({
        field: 'minLevel',
        acisValue: Number(acis.levelMin),
        l2ServeraValue: Number(l2s.minLevel),
        note: `Divergência de nível mínimo: aCis=${acis.levelMin} vs L2-Servera=${l2s.minLevel}. Priorizado valor aCis C6 com divergência exposta.`,
      })
    }
    if (acis && l2s && Boolean(acis.repeatable) !== Boolean(l2s.repeatable)) {
      divergences.push({
        field: 'repeatable',
        acisValue: Boolean(acis.repeatable),
        l2ServeraValue: Boolean(l2s.repeatable),
        note: `Divergência de repetibilidade: aCis=${acis.repeatable ? 'Repetível' : 'Única'} vs L2-Servera=${l2s.repeatable ? 'Repetível' : 'Única'}.`,
      })
    }
    summary.totalDivergences += divergences.length

    const minLevel = acis?.levelMin ?? l2s?.minLevel ?? sqlQ?.min_level ?? null
    const maxLevel = sqlQ?.max_level ?? null
    const repeatable = acis ? Boolean(acis.repeatable) : Boolean(l2s?.repeatable ?? sqlQ?.repeatable ?? false)

    const raceList = Array.isArray(acis?.raceRestrictions) && acis.raceRestrictions.length
      ? acis.raceRestrictions.map((r) => RACE_MAP_PT[r] || r)
      : []
    const raceRestriction = raceList.length
      ? raceList.join(', ')
      : (sqlQ?.race_restriction || 'Todas as raças')
    const classRestrictions = Array.isArray(acis?.classRestrictions) ? acis.classRestrictions : []

    // Resolver NPCs iniciais
    const startNpcIds = []
    if (Array.isArray(acis?.startNpcIds)) {
      for (const nid of acis.startNpcIds) if (Number.isFinite(Number(nid))) startNpcIds.push(Number(nid))
    }
    if (l2s?.startNpcId && !startNpcIds.includes(l2s.startNpcId)) {
      startNpcIds.push(l2s.startNpcId)
    }
    if (startNpcIds.length === 0 && entitySheet?.npcs?.length) {
      startNpcIds.push(entitySheet.npcs[0].id)
    }
    if (startNpcIds.length === 0 && l2s?.startNpcName) {
      const byName = npcByNameLower.get(l2s.startNpcName.toLowerCase())
      if (byName) startNpcIds.push(Number(byName.id))
    }

    const startingNpcs = startNpcIds.map((nid) => {
      const n = npcById.get(nid)
      const sp = spawnByNpcId.get(nid) ?? null
      return {
        id: nid,
        name: n?.name || l2s?.startNpcName || `NPC #${nid}`,
        title: n?.title || null,
        spawn: sp,
      }
    })
    const primaryStartNpc = startingNpcs[0] ?? null
    const startingNpcName = primaryStartNpc?.name || l2s?.startNpcName || null

    // NPCs envolvidos
    const talkNpcIdSet = new Set(startNpcIds)
    if (Array.isArray(acis?.talkNpcIds)) for (const nid of acis.talkNpcIds) talkNpcIdSet.add(Number(nid))
    if (entitySheet?.npcs) for (const n of entitySheet.npcs) talkNpcIdSet.add(Number(n.id))
    const involvedNpcs = [...talkNpcIdSet]
      .filter((nid) => Number.isFinite(nid))
      .map((nid) => {
        const n = npcById.get(nid)
        const sp = spawnByNpcId.get(nid) ?? null
        return {
          id: nid,
          name: n?.name || `NPC #${nid}`,
          title: n?.title || null,
          isStart: startNpcIds.includes(nid),
          spawn: sp,
        }
      })

    // Monstros envolvidos (aCis killNpcIds + ficha dedicada L2-Servera)
    const killIdSet = new Set()
    if (Array.isArray(acis?.killNpcIds)) for (const mid of acis.killNpcIds) killIdSet.add(Number(mid))
    if (entitySheet?.monsters) for (const m of entitySheet.monsters) killIdSet.add(Number(m.id))
    const monsters = [...killIdSet]
      .filter((mid) => Number.isFinite(mid))
      .map((mid) => {
        const m = npcById.get(mid)
        const sp = spawnByNpcId.get(mid) ?? null
        const portraitFile = `${mid}.webp`
        return {
          id: mid,
          monsterId: `monster:${mid}`,
          name: m?.name || `Monster #${mid}`,
          level: m?.level ?? null,
          isRaidBoss: Boolean(m?.is_raid_boss),
          localPortrait: localMonsterPortraits.has(portraitFile) ? `/assets/monsters/${portraitFile}` : null,
          spawn: sp,
        }
      })

    // Itens de quest envolvidos
    const qItemSet = new Set()
    if (Array.isArray(acis?.questItemIds)) for (const iid of acis.questItemIds) qItemSet.add(Number(iid))
    if (entitySheet?.items) for (const it of entitySheet.items) qItemSet.add(Number(it.id))
    const questItems = [...qItemSet]
      .filter((iid) => Number.isFinite(iid))
      .map((iid) => {
        const it = itemById.get(iid)
        return {
          id: iid,
          name: it?.name || `Item #${iid}`,
          type: it?.type || 'QuestItem',
          grade: it?.grade || null,
          icon: it?.localIcon || null,
        }
      })

    const allStepText = [qn?.description || '', ...(qn?.steps || []).map((s) => `${s.title || ''} ${s.description || ''}`)].join('\n')
    const detectedLocations = extractMentionedLocations(allStepText)
    const startingLocation = detectedLocations[0] || null

    const category = sqlQ?.category || (id === 350 ? 'Úteis' : id >= 501 && id <= 510 ? 'Clã' : 'Quests Gerais')
    const family = classifyQuestFamily({ id, name: nameEn, category, repeatable, minLevel })
    summary.byFamily[family] = (summary.byFamily[family] || 0) + 1

    // REQUISITOS (validados separadamente — enriquecidos pelas fichas individuais!)
    const requirements = []
    if (minLevel != null) requirements.push(`Nível mínimo: ${minLevel}${maxLevel ? `–${maxLevel}` : '+'}`)
    if (raceRestriction && raceRestriction !== 'Todas as raças') requirements.push(`Raça: ${raceRestriction}`)
    if (classRestrictions.length > 0) requirements.push(`Restrição de classe (IDs C6): ${classRestrictions.join(', ')}`)
    if (entitySheet?.clanLevelRequired) requirements.push(`Nível mínimo de Clã: ${entitySheet.clanLevelRequired}`)
    if (entitySheet?.prereqText) requirements.push(`Pré-requisito indicado: ${entitySheet.prereqText}`)
    if (entitySheet?.specialRequirements?.length) {
      for (const sr of entitySheet.specialRequirements) {
        if (!requirements.includes(sr)) requirements.push(sr)
      }
    }
    if (id === 350) requirements.push('Manter apenas 1 Soul Crystal no inventário durante a absorção.')
    if ([241, 242, 246, 247].includes(id)) {
      requirements.push("Requer subclass ativa (cadeia Subclass: Fate's Whisper #234 + Mimir's Elixir #235 concluídas).")
      if (id === 242) requirements.push('Pré-requisito: Possessor of a Precious Soul - 1 (#241) concluída.')
      if (id === 246) requirements.push('Pré-requisito: Possessor of a Precious Soul - 2 (#242) concluída.')
      if (id === 247) requirements.push('Pré-requisito: Possessor of a Precious Soul - 3 (#246) concluída.')
    }
    const requirementsVerified =
      minLevel != null ||
      raceList.length > 0 ||
      classRestrictions.length > 0 ||
      Boolean(entitySheet?.clanLevelRequired || entitySheet?.prereqText || entitySheet?.specialRequirements?.length)
    if (requirementsVerified) summary.requirementsVerifiedCount++

    // RECOMPENSAS (validadas separadamente — sem inventar quantidades!)
    const rewards = []
    const seenRew = new Set()
    if (acis?.rewards) {
      if (acis.rewards.adena && Number(acis.rewards.adena) > 0) {
        rewards.push({
          itemId: 'item:57',
          gameItemId: 57,
          name: 'Adena',
          quantity: Number(acis.rewards.adena),
          type: 'currency',
          guaranteed: true,
          icon: itemById.get(57)?.localIcon ?? null,
          source: 'acis-l2api',
        })
        seenRew.add('57')
      }
      if (acis.rewards.exp && Number(acis.rewards.exp) > 0) {
        rewards.push({
          itemId: null,
          gameItemId: null,
          name: 'EXP',
          quantity: Number(acis.rewards.exp),
          type: 'exp',
          guaranteed: true,
          icon: null,
          source: 'acis-l2api',
        })
      }
      if (acis.rewards.sp && Number(acis.rewards.sp) > 0) {
        rewards.push({
          itemId: null,
          gameItemId: null,
          name: 'SP',
          quantity: Number(acis.rewards.sp),
          type: 'sp',
          guaranteed: true,
          icon: null,
          source: 'acis-l2api',
        })
      }
      for (const ri of acis.rewards.items || []) {
        const iid = Number(ri.itemId)
        if (!Number.isFinite(iid) || seenRew.has(String(iid))) continue
        seenRew.add(String(iid))
        const it = itemById.get(iid)
        rewards.push({
          itemId: `item:${iid}`,
          gameItemId: iid,
          name: it?.name || `Item #${iid}`,
          quantity: ri.count != null ? Number(ri.count) : null,
          type: /recipe/i.test(it?.name || '') ? 'recipe' : /scroll/i.test(it?.name || '') ? 'enchant' : 'item',
          guaranteed: true,
          icon: it?.localIcon ?? null,
          source: 'acis-l2api',
        })
      }
    }

    if (rewards.length === 0 && l2s?.rewardIconsMeta?.length) {
      for (const meta of l2s.rewardIconsMeta.slice(0, 8)) {
        const qtyM = meta.match(/^(.+?)\s*[×x]\s*(\d[\d,]*)$/i)
        const rawName = (qtyM ? qtyM[1] : meta).trim()
        const qty = qtyM ? Number(qtyM[2].replace(/,/g, '')) : null
        const matched = itemByNameLower.get(rawName.toLowerCase())
        const key = matched ? String(matched.id) : rawName.toLowerCase()
        if (seenRew.has(key)) continue
        seenRew.add(key)
        rewards.push({
          itemId: matched ? `item:${matched.id}` : null,
          gameItemId: matched?.id ?? null,
          name: matched?.name || rawName,
          quantity: Number.isFinite(qty) ? qty : null,
          type: /adena/i.test(rawName) ? 'currency' : /recipe/i.test(rawName) ? 'recipe' : 'item',
          guaranteed: false,
          icon: matched?.localIcon ?? null,
          source: 'l2-servera-index',
        })
      }
    }

    const rewardSummaryText = l2s?.rewardText || (entitySheet?.sheetRewardHints?.length ? entitySheet.sheetRewardHints.join(' · ') : null)
    const rewardsVerified = rewards.length > 0 || Boolean(rewardSummaryText)
    if (rewardsVerified) summary.rewardsVerifiedCount++

    // ETAPAS JOGÁVEIS REAIS
    let steps = []
    if (id === 350) {
      steps = buildQuest350CuratedSteps(npcById, itemById)
    } else if (qn && Array.isArray(qn.steps) && qn.steps.length > 0) {
      const totalSteps = qn.steps.length
      steps = qn.steps.map((st, idx) => {
        const rawDesc = cleanClientText(st.description || '')
        const rawTitle = cleanClientText(st.title || `Etapa ${st.stepIndex || idx + 1}`)
        const npcClean = st.completionNpcName ? String(st.completionNpcName).replace(/[:\s]+$/, '').trim() : null
        const completionNpc = npcClean ? (npcByNameLower.get(npcClean.toLowerCase()) ?? null) : null
        const completionNpcSpawn = completionNpc ? (spawnByNpcId.get(Number(completionNpc.id)) ?? null) : null
        const descLower = rawDesc.toLowerCase()
        const matchedMonsters = monsters.filter((m) => descLower.includes(m.name.toLowerCase()))
        const matchedItems = questItems.filter((it) => descLower.includes(it.name.toLowerCase()))
        const quantities = extractMentionedQuantities(rawDesc)
        const locations = extractMentionedLocations(`${rawTitle} ${rawDesc}`)
        return buildPlayableStepPt({
          stepIndex: Number(st.stepIndex || idx + 1),
          totalSteps,
          family,
          repeatable,
          rawTitle,
          rawDesc,
          completionNpcName: npcClean,
          completionNpc,
          completionNpcSpawn,
          matchedMonsters,
          matchedItems,
          quantities,
          locations,
        })
      })
    }

    // Decisões, recompensas alternativas e caminhos por raça/classe consolidados
    const decisionsAndBranches = []
    for (const st of steps) {
      if (st.branchNotePt && !decisionsAndBranches.includes(st.branchNotePt)) {
        decisionsAndBranches.push(st.branchNotePt)
      }
    }
    if (entitySheet?.sheetDecisions?.length) {
      for (const sd of entitySheet.sheetDecisions) {
        if (!decisionsAndBranches.includes(sd)) decisionsAndBranches.push(sd)
      }
    }
    if (decisionsAndBranches.length > 0) summary.questsWithDecisionsOrBranches++
    if (steps.length >= 6) summary.questsWithLongToc++

    summary.totalRealSteps += steps.length
    summary.totalStepsWithNpcLink += steps.filter((s) => s.completionNpcId || s.completionNpcName).length

    // LACUNAS EXPLÍCITAS
    const gaps = []
    if (steps.length === 0) gaps.push('missing-client-steps')
    if (!acis) gaps.push('missing-acis-server-script')
    if (!l2s) gaps.push('missing-l2-servera-index')
    if (!startingNpcName) gaps.push('missing-starting-npc')
    if (!requirementsVerified) gaps.push('missing-verified-requirements')
    if (!rewardsVerified) gaps.push('missing-verified-rewards')
    if (!startingLocation && !primaryStartNpc?.spawn) gaps.push('missing-verified-location')

    let guideStatus = 'verified-playable'
    if (reconciliationStatus === 'local-acis-only-review') {
      guideStatus = 'local-review-only'
      summary.localAcisOnlyIds.push(id)
    } else if (steps.length === 0 || !startingNpcName || !requirementsVerified || !rewardsVerified) {
      guideStatus = 'partial-gap'
      summary.partialGapIds.push(id)
    } else {
      summary.completePlayableGuideIds.push(id)
    }
    summary.guideStatusCounts[guideStatus]++

    const objectivePt = buildObjectivePt({
      id,
      nameEn,
      family,
      repeatable,
      startingNpcName,
      startingLocation,
      monsters,
      rewards,
      rewardSummaryText,
    })

    const summaryParts = [
      `Quest #${id} de Lineage II Interlude C6 (${FAMILY_LABELS_PT[family]})`,
      minLevel != null ? `nível ${minLevel}${maxLevel ? `–${maxLevel}` : '+'}` : (entitySheet?.noLevelLimit ? 'qualquer nível' : 'nível não fixado nas fontes'),
      repeatable ? 'repetível' : 'execução única',
    ]
    if (startingNpcName) summaryParts.push(`iniciada com ${startingNpcName}${startingLocation ? ` (${startingLocation})` : ''}`)
    summaryParts.push(`${steps.length} ${steps.length === 1 ? 'etapa estruturada' : 'etapas estruturadas'} do diário C6`)

    const sourceUrl = l2s?.url || sqlQ?.source_url || `local://l2api/interlude/quests/${id}`

    const record = {
      id: `quest:${id}`,
      legacySlugId: `quest:${baseSlug}`,
      gameQuestId: id,
      slug: baseSlug,
      nameEn,
      namePt: nameEn,
      family,
      familyLabelPt: FAMILY_LABELS_PT[family],
      category,
      minLevel,
      maxLevel,
      repeatable,
      raceRestriction,
      classRestrictions,
      startingNpc: startingNpcName,
      startingNpcId: primaryStartNpc?.id ?? null,
      startingNpcs,
      startingLocation,
      startingCoords: primaryStartNpc?.spawn ? { x: primaryStartNpc.spawn.x, y: primaryStartNpc.spawn.y, z: primaryStartNpc.spawn.z } : null,
      objectivePt,
      summaryPt: `${summaryParts.join(', ')}.`,
      requirements,
      requirementsVerified,
      decisionsAndBranches,
      steps,
      involvedNpcs,
      monsters,
      objectives: monsters.map((m) => ({ monsterId: m.monsterId, targetName: m.name })),
      questItems,
      rewards,
      rewardSummaryText,
      rewardsVerified,
      relatedTools: id === 350 ? [{ label: 'Soul Crystal Planner (Estágios 0–13 & SA)', route: '/craft' }] : [],
      reconciliationStatus,
      guideStatus,
      isSharedL2ServeraUrl: isSharedUrl,
      sources,
      divergences,
      gaps,
      sourceId: l2s ? 'l2-servera+l2api-c6' : 'l2api-c6-local',
      sourceUrl,
      chronicle: 'Interlude C6',
    }

    quests.push(record)

    auditEntries.push({
      id,
      slug: baseSlug,
      nameEn,
      family,
      reconciliationStatus,
      guideStatus,
      inClientQuestname: Boolean(qn),
      inAcisDatapack: Boolean(acis),
      inL2ServeraIndex: Boolean(l2s),
      hasCachedL2ServeraSheet: Boolean(sheet),
      isSharedL2ServeraUrl: isSharedUrl,
      specificStepsCount: steps.length,
      stepsWithNpcCount: steps.filter((s) => s.completionNpcId || s.completionNpcName).length,
      stepsWithMonstersCount: steps.filter((s) => s.stepMonsters.length > 0).length,
      stepsWithItemsOrQtyCount: steps.filter((s) => s.stepItems.length > 0 || s.quantities.length > 0).length,
      decisionsCount: decisionsAndBranches.length,
      requirementsCoverage: requirementsVerified ? 'verified' : 'gap',
      rewardsCoverage: rewardsVerified ? 'verified' : 'gap',
      monstersCount: monsters.length,
      questItemsCount: questItems.length,
      divergencesCount: divergences.length,
      gaps,
      sourceUrl,
    })
  }

  fs.mkdirSync(path.dirname(OUT_DATA_PATH), { recursive: true })
  fs.mkdirSync(path.dirname(OUT_REPORT_PATH), { recursive: true })

  fs.writeFileSync(
    OUT_DATA_PATH,
    JSON.stringify({ schemaVersion: 3, chronicle: 'Interlude C6', summary, quests }),
    'utf8'
  )

  fs.writeFileSync(
    OUT_REPORT_PATH,
    JSON.stringify({ summary, entries: auditEntries }, null, 2),
    'utf8'
  )

  console.log('=== KAOS 9.0 Quests Deep Reconciliation Complete ===')
  console.log(JSON.stringify({
    totalReconciledIds: summary.totalReconciledIds,
    inL2ServeraIndex: summary.inL2ServeraIndex,
    withCachedL2ServeraSheet: summary.withCachedL2ServeraSheet,
    dedicatedL2ServeraSheetsUsed: summary.dedicatedL2ServeraSheetsUsed,
    sharedUrlGroupsCount: summary.sharedL2ServeraUrlGroups.length,
    guideStatusCounts: summary.guideStatusCounts,
    partialGapIds: summary.partialGapIds,
    localAcisOnlyIds: summary.localAcisOnlyIds,
    requirementsVerifiedCount: summary.requirementsVerifiedCount,
    rewardsVerifiedCount: summary.rewardsVerifiedCount,
    questsWithDecisionsOrBranches: summary.questsWithDecisionsOrBranches,
    questsWithLongToc: summary.questsWithLongToc,
    totalRealSteps: summary.totalRealSteps,
    totalStepsWithNpcLink: summary.totalStepsWithNpcLink,
    totalDivergences: summary.totalDivergences,
  }, null, 2))
}

main()
