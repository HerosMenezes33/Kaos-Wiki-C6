import type { ShortLang } from '../../lib/heroAndPortalI18n'

export type LocalizedText = Record<ShortLang, string>

export interface PillarStat {
  label: LocalizedText
  value: string
  hint?: LocalizedText
}

export interface PillarTable {
  id: string
  title: LocalizedText
  headers: Record<ShortLang, string[]>
  rows: Array<{
    iconId?: number
    iconKey?: string
    cells: string[]
    route?: string
  }>
}

export interface PillarSection {
  id: string
  title: LocalizedText
  summary: LocalizedText
  bullets?: Record<ShortLang, string[]>
  tables?: PillarTable[]
  callouts?: Array<{
    tone: 'gold' | 'info' | 'warn'
    title: LocalizedText
    body: LocalizedText
  }>
}

export interface PillarLink {
  label: LocalizedText
  desc: LocalizedText
  route: string
  iconId: number
  iconKey?: string
}

export interface KnowledgePillarConfig {
  id: 'seven-signs' | 'olympiad' | 'clan-hall'
  route: string
  heroImage: string
  heroAlt: LocalizedText
  eyebrow: LocalizedText
  title: LocalizedText
  subtitle: LocalizedText
  chronicleTag: string
  stats: PillarStat[]
  sections: PillarSection[]
  relatedLinks: PillarLink[]
  sourceNote: LocalizedText
}
