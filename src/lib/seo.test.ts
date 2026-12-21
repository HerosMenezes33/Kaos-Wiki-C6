import { describe, expect, it } from 'vitest'
import { parseRoute } from './router'
import { applyRouteSeo, resolveRouteSeo, SITE_ORIGIN } from './seo'

describe('KAOS Wiki Technical SEO Engine', () => {
  it('resolves unique canonical URLs and deduplicates route aliases', () => {
    const portalAlias = resolveRouteSeo(parseRoute('/portal-2'))
    expect(portalAlias.canonicalUrl).toBe(`${SITE_ORIGIN}/`)
    expect(portalAlias.noindex).toBe(false)

    const classesAlias = resolveRouteSeo(parseRoute('/classes'))
    expect(classesAlias.canonicalUrl).toBe(`${SITE_ORIGIN}/skills`)

    const sevenSealsAlias = resolveRouteSeo(parseRoute('/seven-seals'))
    expect(sevenSealsAlias.canonicalUrl).toBe(`${SITE_ORIGIN}/seven-signs`)
    expect(sevenSealsAlias.ogType).toBe('article')

    const privacyAlias = resolveRouteSeo(parseRoute('/privacidade'))
    expect(privacyAlias.canonicalUrl).toBe(`${SITE_ORIGIN}/about/privacidade`)
  })

  it('enforces noindex, nofollow on private, admin, embed and 404 routes', () => {
    for (const path of ['/admin', '/companion', '/profile', '/workspace', '/clan', '/embed/portal/overview', '/rota-inexistente-xyz']) {
      const meta = resolveRouteSeo(parseRoute(path))
      expect(meta.noindex, `expected noindex for ${path}`).toBe(true)
      expect(meta.robots).toContain('noindex')
      expect(meta.robots).toContain('nofollow')
    }
  })

  it('generates entity-specific metadata and valid Schema.org JSON-LD for quests, sets and mechanics', () => {
    const quest = resolveRouteSeo(parseRoute('/quests/letters-of-love-1'))
    expect(quest.title).toContain('Letters Of Love')
    expect(quest.canonicalUrl).toBe(`${SITE_ORIGIN}/quests/letters-of-love-1`)
    expect(quest.ogType).toBe('article')
    const graph = quest.schemaGraph['@graph'] as Array<Record<string, unknown>>
    expect(graph.some((n) => n['@type'] === 'WebSite')).toBe(true)
    expect(graph.some((n) => n['@type'] === 'Organization')).toBe(true)
    expect(graph.some((n) => n['@type'] === 'TechArticle')).toBe(true)
    expect(graph.some((n) => n['@type'] === 'BreadcrumbList')).toBe(true)

    const armorSet = resolveRouteSeo(parseRoute('/sets/imperial-crusader'))
    expect(armorSet.title).toContain('Imperial Crusader')
    expect(armorSet.canonicalUrl).toBe(`${SITE_ORIGIN}/sets/imperial-crusader`)
  })

  it('updates DOM head tags cleanly and strips JSON-LD on noindex pages', () => {
    applyRouteSeo(parseRoute('/olympiad'), 'pt-BR')
    expect(document.title).toContain('Olympiad')
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(`${SITE_ORIGIN}/olympiad`)
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toContain('index, follow')
    expect(document.getElementById('kaos-seo-jsonld')?.textContent).toContain('TechArticle')

    applyRouteSeo(parseRoute('/admin'), 'pt-BR')
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toContain('noindex')
    expect(document.getElementById('kaos-seo-jsonld')).toBeNull()
  })
})
