import type { ShortLang } from './heroAndPortalI18n'

export type PublicFeedKind = 'news' | 'patch-note' | 'update' | 'guide'

export interface OfficialFeedPost {
  id: number
  slug: string
  kind: PublicFeedKind
  title: string
  summary: string
  body: string
  cover_image?: string
  published_at: string | null
  updated_at: string
}

export const FEED_KIND_LABELS: Record<PublicFeedKind, Record<ShortLang, string>> = {
  news: { pt: 'Notícia', en: 'News', ru: 'Новость', es: 'Noticia' },
  'patch-note': { pt: 'Patch Note', en: 'Patch Note', ru: 'Патчноут', es: 'Patch Note' },
  update: { pt: 'Atualização', en: 'Update', ru: 'Обновление', es: 'Actualización' },
  guide: { pt: 'Guia', en: 'Guide', ru: 'Гайд', es: 'Guía' },
}

const DEFAULT_KIND_COVERS: Record<PublicFeedKind, string> = {
  news: '/assets/portal2/knowledge-clan-hall-retro.webp',
  'patch-note': '/assets/portal2/knowledge-mechanics-retro.webp?v=v13',
  update: '/assets/portal2/knowledge-seven-signs-retro.webp',
  guide: '/assets/portal2/knowledge-olympiad-retro.webp',
}

export function resolveFeedPostCover(post: Pick<OfficialFeedPost, 'kind' | 'cover_image'>): string {
  const custom = (post.cover_image || '').trim()
  if (custom) return custom
  return DEFAULT_KIND_COVERS[post.kind] ?? DEFAULT_KIND_COVERS.news
}

export function getFeedPostRoute(slug: string): string {
  return `/community?post=${encodeURIComponent(slug)}`
}

export async function fetchOfficialPublicFeed(options?: {
  kind?: string
  limit?: number
  signal?: AbortSignal
}): Promise<OfficialFeedPost[]> {
  const params = new URLSearchParams()
  if (options?.kind) params.set('kind', options.kind)
  if (options?.limit) params.set('limit', String(options.limit))
  const qs = params.toString()
  const url = qs ? `/api/v1/public/feed?${qs}` : '/api/v1/public/feed'
  const resp = await fetch(url, { cache: 'no-store', signal: options?.signal })
  if (!resp.ok) return []
  const json = (await resp.json()) as { ok?: boolean; items?: OfficialFeedPost[] }
  return Array.isArray(json.items) ? json.items : []
}
