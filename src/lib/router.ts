import { useCallback, useEffect, useState } from 'react'

export type ModuleId =
  | 'portal'
  | 'wiki'
  | 'encyclopedia'
  | 'search'
  | 'recipes'
  | 'quests'
  | 'sets'
  | 'special-abilities'
  | 'monsters'
  | 'items'
  | 'luxury'
  | 'craft'
  | 'workshop'
  | 'simulator'
  | 'farm'
  | 'augmentation'
  | 'mob-comparator'
  | 'msg-editor'
  | 'teleport-cost'
  | 'tier-list'
  | 'xp-curve'
  | 'skills'
  | 'mechanics'
  | 'seven-signs'
  | 'olympiad'
  | 'clan-hall'
  | 'map'
  | 'graph'
  | 'raids'
  | 'servers'
  | 'community'
  | 'profile'
  | 'companion'
  | 'workspace'
  | 'clan'
  | 'about'
  | 'embed'
  | 'admin'

export interface ParsedRoute {
  module: ModuleId | 'not-found'
  slug?: string
  pathname: string
}

const VALID_MODULES = new Set<ModuleId>([
  'portal',
  'wiki',
  'encyclopedia',
  'search',
  'recipes',
  'quests',
  'sets',
  'special-abilities',
  'monsters',
  'items',
  'luxury',
  'craft',
  'workshop',
  'simulator',
  'farm',
  'augmentation',
  'mob-comparator',
  'msg-editor',
  'teleport-cost',
  'tier-list',
  'xp-curve',
  'skills',
  'mechanics',
  'seven-signs',
  'olympiad',
  'clan-hall',
  'map',
  'graph',
  'raids',
  'servers',
  'community',
  'profile',
  'companion',
  'workspace',
  'clan',
  'about',
  'embed',
  'admin',
])

export function parseRoute(pathname: string): ParsedRoute {
  const cleanPath = pathname.split('?')[0].replace(/\/+$/, '') || '/'
  if (cleanPath === '/') return { module: 'portal', pathname: '/' }

  const parts = cleanPath.slice(1).split('/').map((part) => decodeURIComponent(part))
  const first = parts[0]

  // Compatibility aliases: the approved preview is now the official portal.
  if (first === 'portal' || first === 'portal-2') {
    return { module: 'portal', pathname: cleanPath }
  }

  // Rota oficial literal aprovada para o Recipes Crafter V3
  if (first === 'side') {
    return { module: 'recipes', slug: parts[1] || undefined, pathname: cleanPath }
  }
  // Atalhos semânticos do Portal Principal & compatibilidade da Enciclopédia Unificada
  if (first === 'database' || first === 'enciclopedia') {
    return { module: 'encyclopedia', slug: parts[1] || undefined, pathname: cleanPath }
  }
  if (first === 'npcs' || first === 'bosses') {
    return { module: 'encyclopedia', slug: first === 'npcs' ? 'npcs-all' : 'raid-bosses', pathname: cleanPath }
  }
  if (first === 'professions' || first === 'classes') {
    return { module: 'skills', slug: parts[1] || undefined, pathname: cleanPath }
  }
  if (first === 'feed' || first === 'updates' || first === 'news') {
    return { module: 'community', slug: parts[1] || undefined, pathname: cleanPath }
  }
  if (first === 'sobre' || first === 'about') {
    return { module: 'about', slug: parts[1] || 'identidade', pathname: cleanPath }
  }
  if (first === 'privacidade' || first === 'privacy') {
    return { module: 'about', slug: 'privacidade', pathname: cleanPath }
  }
  if (first === 'termos' || first === 'terms') {
    return { module: 'about', slug: 'termos', pathname: cleanPath }
  }
  if (first === 'contato' || first === 'contact') {
    return { module: 'about', slug: 'colaboracao', pathname: cleanPath }
  }
  if (first === 'seven-seals' || first === 'seven-sings') {
    return { module: 'seven-signs', slug: parts[1] || undefined, pathname: cleanPath }
  }
  if (first === 'hero' || first === 'olympiad-hero') {
    return { module: 'olympiad', slug: parts[1] || undefined, pathname: cleanPath }
  }
  if (first === 'clan-halls' || first === 'clan-and-clan-hall') {
    return { module: 'clan-hall', slug: parts[1] || undefined, pathname: cleanPath }
  }
  if (first === 'embed') {
    return { module: 'embed', slug: parts.slice(1).join('/') || 'portal/overview', pathname: cleanPath }
  }

  if (!VALID_MODULES.has(first as ModuleId)) {
    return { module: 'not-found', pathname: cleanPath }
  }
  return {
    module: first as ModuleId,
    slug: parts[1] || undefined,
    pathname: cleanPath,
  }
}

export function buildRoute(module: ModuleId, slug?: string): string {
  if (!slug) {
    if (module === 'portal') return '/'
    if (module === 'recipes') return '/side'
    return `/${module}`
  }
  if (module === 'recipes') return `/recipes/${encodeURIComponent(slug)}`
  return `/${module}/${encodeURIComponent(slug)}`
}

export function useRouter() {
  const [route, setRoute] = useState<ParsedRoute>(() => parseRoute(window.location.pathname))

  useEffect(() => {
    const onPopState = () => setRoute(parseRoute(window.location.pathname))
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  const navigate = useCallback((to: string, { replace = false } = {}) => {
    const normalized = to.startsWith('/') ? to : `/${to}`
    const currentFull = `${window.location.pathname}${window.location.search}`
    if (currentFull !== normalized) {
      if (replace) window.history.replaceState(null, '', normalized)
      else window.history.pushState(null, '', normalized)
    }
    setRoute(parseRoute(normalized))
  }, [])

  return { route, navigate }
}
