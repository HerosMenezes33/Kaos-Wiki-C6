import type { ReconciledQuestDetail, ReconciledQuestSummary } from '../../lib/kaosApiClient'
import { classifyQuestType, QUEST_TYPE_ASSETS, type QuestType } from '../../components/visual/QuestIcon'
import { normalizeCanonicalLocationName, resolveLocationBackdrop } from '../../lib/locationCatalog'

export interface QuestLocationVisual {
  id: string | null
  name: string
  imageSrc: string | null
  focalPoint: string
  accent: string
  verified: boolean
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
  { name: 'Giran Castle Town', x: 83400, y: 147943 },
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

const CATEGORY_ACCENT: Record<string, string> = {
  city: '#f59e0b',
  village: '#38bdf8',
  dungeon: '#a855f7',
  hunting_ground: '#22c55e',
  arena: '#ef4444',
  landmark: '#eab308',
}

export function resolveQuestLocationName(
  rawLocation?: string | null,
  coords?: { x: number; y: number } | null,
): string {
  const s = (rawLocation ?? '').trim()
  if (s) {
    return normalizeCanonicalLocationName(s)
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

/**
 * Resolves verified Interlude C6 panoramic location scenery via the unified locationCatalog.
 * Never substitutes generic art or another city when the locality is pending extraction.
 */
export function getQuestLocationVisual(
  rawLocation?: string | null,
  coords?: { x: number; y: number } | null,
): QuestLocationVisual {
  const name = resolveQuestLocationName(rawLocation, coords)
  const hasExplicitName = Boolean(rawLocation && rawLocation.trim())
  const verified = hasExplicitName
    ? resolveLocationBackdrop({ name, allowCoordFallback: false })
    : resolveLocationBackdrop({ coords, allowCoordFallback: true }) ??
      resolveLocationBackdrop({ name, allowCoordFallback: false })
  if (verified) {
    return {
      id: verified.id,
      name: verified.canonicalName,
      imageSrc: verified.optimizedPath,
      focalPoint: verified.focalPoint,
      accent: CATEGORY_ACCENT[verified.category] ?? '#60a5fa',
      verified: true,
    }
  }
  return {
    id: null,
    name,
    imageSrc: null,
    focalPoint: '50% 60%',
    accent: '#60a5fa',
    verified: false,
  }
}

/**
 * Resolves the official standardized KAOS 4-tier quest classification icon:
 * 1. class_transfer (Class Transfer Scroll)
 * 2. special (Special Golden Royal Document)
 * 3. material (Official C6 Material Icon)
 * 4. normal (Contract Scroll)
 */
export function resolveQuestIcon(quest: ReconciledQuestSummary | ReconciledQuestDetail): {
  canonicalId: number | string
  iconKey: string
  kind: QuestType
  path: string
} {
  const kind = classifyQuestType(quest)
  const asset = QUEST_TYPE_ASSETS[kind]
  const iconKeyMap: Record<QuestType, string> = {
    class_transfer: 'etc_roll_of_paper_red_i00.png',
    special: 'etc_royal_membership_i00.png',
    material: 'etc_pouch_yellow_i00.png',
    normal: 'etc_paper_white_i00.png',
  }
  return {
    canonicalId: kind,
    iconKey: iconKeyMap[kind],
    kind,
    path: asset.path,
  }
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
