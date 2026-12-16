/**
 * KAOS SystemMsg Studio & Library Engine — Lineage II Interlude C6 (L2T-006 + L2T-007)
 *
 * Segurança obrigatória:
 * - Sanitização estrita contra XSS, tags HTML, scripts, control chars e payloads maliciosos em qualquer texto ou importação.
 * - Conversão fiel RGB (#RRGGBB) <-> Interlude C6 systemmsg-e.dat BGR hex.
 * - Exportação segura em JSON e TSV (compatível com L2FileEdit systemmsg-e.txt).
 */

export type SystemMsgChannel = 'combat' | 'spoil-drop' | 'enchant' | 'raid-olympiad' | 'system'

export interface SystemMsgEntryC6 {
  id: number
  label: string
  channel: SystemMsgChannel
  template: string
  colorHex: string // #RRGGBB
  onScreen: boolean
  sound?: string
}

export interface SystemMsgPackC6 {
  id: string
  name: string
  author: string
  category: 'pvp' | 'spoil' | 'raid' | 'classic' | 'custom'
  description: string
  entries: SystemMsgEntryC6[]
}

export const SYSTEM_MSG_STORAGE_KEY = 'kaos-atlas:msg-studio:v1'

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/

/**
 * Sanitiza rigorosamente qualquer texto de mensagem (remove tags HTML, scripts, protocolos perigosos e caracteres de controle).
 */
export function sanitizeSystemMessageText(raw: string, maxLen = 220): string {
  const withoutTags = String(raw ?? '')
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<[^>]*>/g, '')
    .replace(/javascript\s*:/gi, '')
    .replace(/on[a-z]+\s*=/gi, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\r?\n/g, ' ')
    .trim()
  return withoutTags.slice(0, maxLen)
}

export function sanitizeHexColor(raw: string, fallback = '#F5C451'): string {
  const cleaned = String(raw ?? '').trim()
  return HEX_COLOR_RE.test(cleaned) ? cleaned.toUpperCase() : fallback
}

/**
 * Converte #RRGGBB para formato BGR (BBGGRR) usado pelo cliente Lineage II Interlude C6 (systemmsg-e.dat).
 */
export function rgbHexToL2Bgr(hex: string): string {
  const safe = sanitizeHexColor(hex)
  const r = safe.slice(1, 3)
  const g = safe.slice(3, 5)
  const b = safe.slice(5, 7)
  return `${b}${g}${r}`
}

export function l2BgrToRgbHex(bgr: string): string {
  const clean = String(bgr ?? '').replace(/^#/, '').trim()
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return '#F5C451'
  const b = clean.slice(0, 2)
  const g = clean.slice(2, 4)
  const r = clean.slice(4, 6)
  return `#${r}${g}${b}`.toUpperCase()
}

export const CURATED_SYSTEM_MSG_PACKS: SystemMsgPackC6[] = [
  {
    id: 'kaos-pvp-clarity',
    name: 'KAOS PvP & Olympiad Clarity (C6)',
    author: 'KAOS Wiki Editorial',
    category: 'pvp',
    description: 'Cores de alto contraste para Crítico, Dano Recebido, Cancel/Debuff e Olympiad.',
    entries: [
      { id: 35, label: 'Dano Causado', channel: 'combat', template: 'You hit for $s1 damage.', colorHex: '#60A5FA', onScreen: false },
      { id: 44, label: 'Critical Hit!', channel: 'combat', template: 'CRITICAL HIT! ($s1)', colorHex: '#FACC15', onScreen: true },
      { id: 2261, label: 'Dano Recebido', channel: 'combat', template: '$c1 hit you for $s2 damage.', colorHex: '#F87171', onScreen: false },
      { id: 46, label: 'Skill Cast', channel: 'combat', template: 'You use $s1.', colorHex: '#38BDF8', onScreen: false },
      { id: 139, label: 'Skill Resistida', channel: 'combat', template: '$c1 has resisted your $s2.', colorHex: '#FB923C', onScreen: true },
      { id: 1492, label: 'Olympiad Início', channel: 'raid-olympiad', template: 'The Olympiad game has started!', colorHex: '#C084FC', onScreen: true },
    ],
  },
  {
    id: 'kaos-spoil-farm',
    name: 'Spoil & Smart Farm Alerts (C6)',
    author: 'KAOS Wiki Editorial',
    category: 'spoil',
    description: 'Destaque imediato para Spoil ativado, Adena, Drop de recipes e Enchant.',
    entries: [
      { id: 612, label: 'Spoil Ativado', channel: 'spoil-drop', template: 'The Spoil condition has been activated!', colorHex: '#4ADE80', onScreen: true },
      { id: 357, label: 'Spoil Coletado', channel: 'spoil-drop', template: 'It has already been spoiled.', colorHex: '#FBBF24', onScreen: false },
      { id: 28, label: 'Adena Obtida', channel: 'spoil-drop', template: 'You have obtained $s1 Adena.', colorHex: '#FDE047', onScreen: false },
      { id: 30, label: 'Item Obtido', channel: 'spoil-drop', template: 'You have obtained $s1.', colorHex: '#34D399', onScreen: true },
      { id: 62, label: 'Enchant Sucesso', channel: 'enchant', template: 'Your $s1 has been successfully enchanted.', colorHex: '#22C55E', onScreen: true },
      { id: 65, label: 'Enchant Falhou', channel: 'enchant', template: 'The enchantment has failed! Your $s1 has been crystallized.', colorHex: '#EF4444', onScreen: true },
    ],
  },
  {
    id: 'kaos-raid-clan',
    name: 'Raid Boss & Epic Tracker (C6)',
    author: 'KAOS Wiki Editorial',
    category: 'raid',
    description: 'Avisos limpos para Raid Boss, Soul Crystal absorb e Party loot.',
    entries: [
      { id: 1209, label: 'Raid Boss Derrotado', channel: 'raid-olympiad', template: 'Congratulations! Your raid was successful!', colorHex: '#F59E0B', onScreen: true },
      { id: 974, label: 'Soul Crystal Evoluiu', channel: 'raid-olympiad', template: 'The Soul Crystal succeeded in absorbing a soul.', colorHex: '#A78BFA', onScreen: true },
      { id: 975, label: 'Soul Crystal Não Absorveu', channel: 'raid-olympiad', template: 'The Soul Crystal was not able to absorb a soul.', colorHex: '#94A3B8', onScreen: false },
      { id: 300, label: 'Party Loot', channel: 'spoil-drop', template: '$c1 has obtained $s2.', colorHex: '#2DD4BF', onScreen: false },
    ],
  },
]

export function exportSystemMsgTsv(entries: SystemMsgEntryC6[]): string {
  const header = 'id\tmessage\tgroup\trgb_hex\tl2_bgr_hex\ton_screen'
  const rows = entries.map((e) => {
    const safeMsg = sanitizeSystemMessageText(e.template).replace(/\t/g, ' ')
    const hex = sanitizeHexColor(e.colorHex)
    const bgr = rgbHexToL2Bgr(hex)
    return `${Math.max(0, Math.floor(e.id))}\t${safeMsg}\t${e.channel}\t${hex}\t${bgr}\t${e.onScreen ? 1 : 0}`
  })
  return [header, ...rows].join('\n')
}

export function parseImportedSystemMsgJson(rawJson: string): { ok: true; entries: SystemMsgEntryC6[] } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(rawJson)
    const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.entries) ? parsed.entries : null
    if (!list) return { ok: false, error: 'JSON deve conter um array de mensagens ou { entries: [...] }.' }
    const entries: SystemMsgEntryC6[] = list.slice(0, 200).map((item: Record<string, unknown>, idx: number) => ({
      id: Number.isFinite(Number(item.id)) ? Math.max(0, Math.min(99999, Math.floor(Number(item.id)))) : idx + 1,
      label: sanitizeSystemMessageText(String(item.label ?? `Mensagem #${item.id ?? idx + 1}`), 64) || `Mensagem #${idx + 1}`,
      channel: (['combat', 'spoil-drop', 'enchant', 'raid-olympiad', 'system'].includes(String(item.channel))
        ? String(item.channel)
        : 'system') as SystemMsgChannel,
      template: sanitizeSystemMessageText(String(item.template ?? ''), 220),
      colorHex: sanitizeHexColor(String(item.colorHex ?? '#F5C451')),
      onScreen: Boolean(item.onScreen),
    }))
    return { ok: true, entries }
  } catch {
    return { ok: false, error: 'JSON inválido ou corrompido.' }
  }
}
