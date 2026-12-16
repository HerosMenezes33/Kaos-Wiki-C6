import type { ReconciledQuestDetail, ReconciledQuestSummary } from '../../lib/kaosApiClient'

export interface QuestLocationVisual {
  name: string
  imageSrc: string
  accent: string
}

interface TownCentroid {
  name: string
  x: number
  y: number
}

// Verified Lineage II Interlude C6 world coordinate centroids for Aden & Elmore
const C6_TOWN_CENTROIDS: TownCentroid[] = [
  { name: 'Talking Island Village', x: -84141, y: 244623 },
  { name: 'Elven Village', x: 46934, y: 51467 },
  { name: 'Dark Elven Village', x: 12181, y: 16675 },
  { name: 'Orc Village', x: -44836, y: -112524 },
  { name: 'Dwarven Village', x: 115113, y: -178212 },
  { name: 'Gludin Village', x: -80826, y: 149775 },
  { name: 'Town of Gludio', x: -12672, y: 122776 },
  { name: 'Town of Dion', x: 15670, y: 142983 },
  { name: 'Floran Village', x: 17838, y: 170274 },
  { name: 'Town of Giran', x: 83400, y: 147943 },
  { name: 'Heine', x: 111409, y: 219364 },
  { name: 'Town of Oren', x: 82956, y: 53162 },
  { name: 'Ivory Tower', x: 85337, y: 12728 },
  { name: 'Hunters Village', x: 117110, y: 76883 },
  { name: 'Town of Aden', x: 147450, y: 26741 },
  { name: 'Town of Goddard', x: 147725, y: -56517 },
  { name: 'Rune Township', x: 43799, y: -47727 },
  { name: 'Town of Schuttgart', x: 87386, y: -143246 },
  { name: 'Primeval Isle', x: 10468, y: -24569 },
]

// Authorized local artwork per Interlude C6 region (zero external hotlinks)
const REGION_ART_MAP: Array<{ match: RegExp; imageSrc: string; accent: string }> = [
  { match: /dark elven|dark elf/i, imageSrc: '/assets/hero-banners/hero-quests.webp', accent: '#a855f7' },
  { match: /elven village|elven ruins|elven forest/i, imageSrc: '/assets/hero-banners/hero-sets.webp', accent: '#38bdf8' },
  { match: /talking island/i, imageSrc: '/assets/mechanics-media/211006-l2-news-header-sneakpeek_aden-0fe8c37989.jpg', accent: '#60a5fa' },
  { match: /orc|ketra|varka/i, imageSrc: '/assets/mechanics-media/orcs-5dc0a569d3.jpg', accent: '#f97316' },
  { match: /dwarf|dwarven|schuttgart/i, imageSrc: '/assets/mechanics-media/sayaart-zykvpjmae8qlvsug7xspl-schuttgart_c-2fcdb059b0.jpg', accent: '#eab308' },
  { match: /giran/i, imageSrc: '/assets/hero-banners/hero-luxury.webp', accent: '#f59e0b' },
  { match: /aden|ivory|toi|tower of insolence/i, imageSrc: '/assets/mechanics-covers/castle-siege-b972805b.jpg', accent: '#fbbf24' },
  { match: /goddard|forge|hot springs|wall of argos/i, imageSrc: '/assets/hero-banners/hero-workshop.webp', accent: '#ef4444' },
  { match: /rune|swamp|forest of the dead|stakato/i, imageSrc: '/assets/hero-banners/hero-encyclopedia-bestiary.webp', accent: '#c084fc' },
  { match: /dion|floran|cruma/i, imageSrc: '/assets/mechanics-media/castle-siege2-1000x417-cb9e74879a.jpg', accent: '#22c55e' },
  { match: /gludio|gludin|wasteland|ant nest/i, imageSrc: '/assets/mechanics-media/castle-siege3-5abbb95934.jpg', accent: '#3b82f6' },
  { match: /oren|hunters|dragon valley|antharas/i, imageSrc: '/assets/mechanics-media/castle-siege4-1000x563-da76c48332.jpg', accent: '#14b8a6' },
  { match: /heine|innadril|alligator|garden of eva/i, imageSrc: '/assets/hero-banners/hero-map.webp', accent: '#06b6d4' },
  { match: /primeval/i, imageSrc: '/assets/hero-banners/hero-farm.webp', accent: '#10b981' },
]

export function resolveQuestLocationName(
  rawLocation?: string | null,
  coords?: { x: number; y: number } | null,
): string {
  const s = (rawLocation ?? '').trim()
  if (s) {
    const low = s.toLowerCase()
    if (low === 'giran' || low === 'giran castle town' || low === 'town of giran') return 'Town of Giran'
    if (low === 'dion' || low === 'town of dion') return 'Town of Dion'
    if (low === 'oren' || low === 'town of oren') return 'Town of Oren'
    if (low === 'gludio' || low === 'town of gludio') return 'Town of Gludio'
    if (low === 'gludin' || low === 'gludin village') return 'Gludin Village'
    if (low === 'talking island' || low === 'talking island village') return 'Talking Island Village'
    if (low === 'aden' || low === 'town of aden') return 'Town of Aden'
    if (low === 'rune' || low === 'rune township') return 'Rune Township'
    if (low === 'goddard' || low === 'town of goddard') return 'Town of Goddard'
    if (low === 'schuttgart' || low === 'town of schuttgart') return 'Town of Schuttgart'
    return s
  }
  if (coords && Number.isFinite(coords.x) && Number.isFinite(coords.y)) {
    let best: TownCentroid = C6_TOWN_CENTROIDS[0]
    let bestDist = Number.POSITIVE_INFINITY
    for (const c of C6_TOWN_CENTROIDS) {
      const dx = coords.x - c.x
      const dy = coords.y - c.y
      const d = dx * dx + dy * dy
      if (d < bestDist) {
        bestDist = d
        best = c
      }
    }
    return best.name
  }
  return 'Aden (Interlude C6)'
}

export function getQuestLocationVisual(
  rawLocation?: string | null,
  coords?: { x: number; y: number } | null,
): QuestLocationVisual {
  const name = resolveQuestLocationName(rawLocation, coords)
  for (const entry of REGION_ART_MAP) {
    if (entry.match.test(name)) {
      return { name, imageSrc: entry.imageSrc, accent: entry.accent }
    }
  }
  return { name, imageSrc: '/assets/maps/aden-interlude.jpg', accent: '#60a5fa' }
}

/**
 * Resolves an authentic Lineage II Interlude C6 icon for each quest row
 * (prioritizing verified reward/quest item icons, then official family scroll/emblem icons).
 */
export function resolveQuestIcon(quest: ReconciledQuestSummary | ReconciledQuestDetail): {
  canonicalId: number | string
  iconKey: string
} {
  const qid = 'gameQuestId' in quest ? quest.gameQuestId : quest.id
  if (qid === 168) return { canonicalId: 1153, iconKey: 'etc_scroll_white_i00.png' } // Deliver Supplies (Jenna's Letter)
  if (qid === 350) return { canonicalId: 4629, iconKey: 'etc_crystal_red_i00.png' } // Enhance Your Weapon
  if (qid === 234 || qid === 235) return { canonicalId: 5011, iconKey: 'etc_badge_gold_i00.png' } // Subclass
  if (qid === 241 || qid === 242 || qid === 246 || qid === 247) {
    return { canonicalId: 7694, iconKey: 'accessory_noblesse_tiara_i00.png' } // Noblesse
  }

  // Use first real item reward icon if available
  const firstItemReward = (quest.rewards ?? []).find((r) => r.icon && r.gameItemId)
  if (firstItemReward?.icon && firstItemReward.gameItemId) {
    return { canonicalId: firstItemReward.gameItemId, iconKey: firstItemReward.icon }
  }

  const fam = quest.family
  if (fam === 'class') return { canonicalId: 1206, iconKey: 'etc_mark_of_challenger_i00.png' }
  if (fam === 'clan') return { canonicalId: 3874, iconKey: 'etc_crest_red_i00.png' }
  if (fam === 'access') return { canonicalId: 4295, iconKey: 'etc_piece_of_cloth_red_i00.png' }
  if (fam === 'equipment') return { canonicalId: 1666, iconKey: 'etc_recipe_white_i00.png' }
  if (fam === 'repeatable') return { canonicalId: 57, iconKey: 'etc_scroll_of_resurrection_i00.png' }
  return { canonicalId: 706, iconKey: 'etc_letter_red_i00.png' }
}

/**
 * Editorial enrichment for our primary reference quest Deliver Supplies (#168)
 * verified against L2Servera (post:en:5564) and Interlude C6 aCis/L2API NPC spawns.
 */
export function enrichQuestDetailIfReference(detail: ReconciledQuestDetail): ReconciledQuestDetail {
  if (detail.gameQuestId !== 168) {
    if (!detail.startingLocation && detail.startingCoords) {
      return {
        ...detail,
        startingLocation: resolveQuestLocationName(detail.startingLocation, detail.startingCoords),
      }
    }
    return detail
  }

  return {
    ...detail,
    startingLocation: 'Dark Elven Village',
    raceRestriction: 'Dark Elf',
    editorialStatus: 'verified-guide',
    objectivePt:
      'Entregar a carta de Sentry Jenna a Master Harant, retirar 3 Sentry Blades e distribuí-las às sentinelas Roselyn e Kristin em Dark Elven Village para receber 820 Adena.',
    summaryPt:
      'Quest #168 (Deliver Supplies) de Lineage II Interlude C6 — Nível mínimo 3, exclusiva para Dark Elves, rápida e não repetível. Recompensa verificada: 820 Adena.',
    requirements: ['Nível mínimo: 3+', 'Raça: Dark Elf', 'Repetibilidade: Única (não repetível)'],
    steps: [
      {
        ...detail.steps[0],
        order: 1,
        actionKind: 'talk',
        title: 'Etapa 1 — Falar com Sentry Jenna (Saída Leste)',
        clientTitleEn: "Jenna's Letter",
        completionNpcId: 30349,
        completionNpcName: 'Sentry Jenna',
        completionNpcTitle: 'Sentry',
        completionNpcCoords: { x: 17102, y: 13002, z: -3743 },
        locations: ['Dark Elven Village (Eastern Exit)'],
        howToReachPt:
          'Siga até a saída leste de Dark Elven Village e localize Sentry Jenna (coordenadas X: 17102, Y: 13002).',
        whatToDoPt:
          'Converse com Sentry Jenna para iniciar a quest Deliver Supplies e receber o item de missão Jenna\'s Letter.',
        dialogueHintPt: 'Fale com Sentry Jenna → "Quest" → "Deliver Supplies".',
        nextActionPt: 'Entre na vila em direção ao templo para falar com Master Harant.',
        stepItems: [{ id: 1153, name: "Jenna's Letter", icon: 'etc_scroll_white_i00.png', quantity: 1 }],
      },
      {
        ...detail.steps[1],
        order: 2,
        actionKind: 'deliver',
        title: 'Etapa 2 — Retirar 3 Sentry Blades com Master Harant',
        clientTitleEn: 'Three Swords',
        completionNpcId: 30360,
        completionNpcName: 'Master Harant',
        completionNpcTitle: 'Master',
        completionNpcCoords: { x: 10447, y: 14620, z: -4242 },
        locations: ['Dark Elven Village (Temple of Shilen)'],
        howToReachPt:
          'Entre em Dark Elven Village e siga até o templo principal para falar com Master Harant (X: 10447, Y: 14620).',
        whatToDoPt:
          'Entregue Jenna\'s Letter a Master Harant e receba 3× Sentry Blade para levar às sentinelas da vila.',
        dialogueHintPt: 'Fale com Master Harant → "Quest" → "Deliver Supplies".',
        nextActionPt: 'Retorne a Sentry Jenna na saída leste.',
        stepItems: [{ id: 1154, name: 'Sentry Blade', icon: 'weapon_bastard_sword_i00.png', quantity: 3 }],
      },
      {
        ...detail.steps[2],
        order: 3,
        actionKind: 'deliver',
        title: 'Etapa 3 — Reportar a Sentry Jenna',
        clientTitleEn: 'Delivery of a Sword',
        completionNpcId: 30349,
        completionNpcName: 'Sentry Jenna',
        completionNpcTitle: 'Sentry',
        completionNpcCoords: { x: 17102, y: 13002, z: -3743 },
        locations: ['Dark Elven Village (Eastern Exit)'],
        howToReachPt:
          'Volte à saída leste de Dark Elven Village onde está Sentry Jenna (X: 17102, Y: 13002).',
        whatToDoPt:
          'Entregue a primeira Sentry Blade para Sentry Jenna; ela pedirá que você entregue as outras duas espadas para Roselyn e Kristin.',
        dialogueHintPt: 'Fale com Sentry Jenna → "Quest" → "Deliver Supplies".',
        nextActionPt: 'Siga pela vila até Sentry Roselyn e Sentry Kristin para trocar pelas Old Bronze Swords.',
        stepItems: [{ id: 1154, name: 'Sentry Blade', icon: 'weapon_bastard_sword_i00.png', quantity: 2 }],
      },
      {
        ...detail.steps[3],
        order: 4,
        actionKind: 'deliver',
        title: 'Etapa 4 — Entregar para Sentry Roselyn & Sentry Kristin e Concluir com Jenna',
        clientTitleEn: 'Worn Out Old Bronze Sword',
        completionNpcId: 30355,
        completionNpcName: 'Sentry Roselyn & Sentry Kristin → Sentry Jenna',
        completionNpcTitle: 'Sentries',
        completionNpcCoords: { x: 15272, y: 16310, z: -4377 },
        locations: ['Dark Elven Village (Saídas da Vila)'],
        howToReachPt:
          'Fale com Sentry Roselyn (X: 15272, Y: 16310) e depois siga até a saída oposta para falar com Sentry Kristin (X: 7644, Y: 18048). Em seguida, retorne a Sentry Jenna (X: 17102, Y: 13002).',
        whatToDoPt:
          'Cada sentinela troca a Sentry Blade por uma Old Bronze Sword. Leve as duas Old Bronze Swords de volta a Sentry Jenna para concluir a quest e receber 820 Adena.',
        dialogueHintPt: 'Roselyn → Kristin → Sentry Jenna → "Quest" → "Deliver Supplies".',
        nextActionPt: 'Quest concluída! Recompensa recebida: 820× Adena.',
        stepItems: [{ id: 1157, name: 'Old Bronze Sword', icon: 'weapon_crimson_sword_i00.png', quantity: 2 }],
      },
    ],
  }
}
