import type { ModuleId, ParsedRoute } from './router'

export const SITE_ORIGIN = 'https://wiki.kaoshub.com.br'
export const SITE_NAME = 'KAOS Wiki — Lineage II Interlude C6'
export const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/assets/brand/kaos-wiki/institutional/kaos-wiki-share-og-1200x630.png`

export interface RouteSeoMetadata {
  title: string
  description: string
  canonicalUrl: string
  robots: string
  noindex: boolean
  ogType: 'website' | 'article'
  ogImage: string
  ogLocale: string
  htmlLang: string
  schemaGraph: Record<string, unknown>
}

export const NOINDEX_MODULES = new Set<ModuleId | 'not-found'>([
  'admin',
  'companion',
  'profile',
  'workspace',
  'clan',
  'embed',
  'not-found',
])

interface ModuleSeoConfig {
  canonicalPath: string
  title: string
  description: string
  breadcrumbLabel: string
  ogType?: 'website' | 'article'
  schemaType: 'CollectionPage' | 'TechArticle' | 'WebApplication' | 'AboutPage' | 'WebPage'
  keywords?: string
}

const MODULE_SEO: Record<ModuleId, ModuleSeoConfig> = {
  portal: {
    canonicalPath: '/',
    title: 'KAOS WIKI | Lineage II — Interlude C6',
    description:
      'KAOS Wiki — Enciclopédia interativa, base de dados canônica, visualizador 3D, quests, classes, skills, sets e ferramentas para Lineage II Interlude C6.',
    breadcrumbLabel: 'Início',
    schemaType: 'WebPage',
  },
  wiki: {
    canonicalPath: '/',
    title: 'KAOS WIKI | Lineage II — Interlude C6',
    description:
      'Portal completo de Lineage II Interlude C6 com enciclopédia, quests, skills, armor sets, craft workshop e simulador de personagem.',
    breadcrumbLabel: 'Início',
    schemaType: 'WebPage',
  },
  encyclopedia: {
    canonicalPath: '/encyclopedia',
    title: 'Enciclopédia Lineage II Interlude C6 — Itens, Armas, Armaduras e NPCs | KAOS Wiki',
    description:
      'Explore mais de 9.200 itens, armas, armaduras, joias, materiais, Raid Bosses e 6.472 NPCs canônicos do Lineage II Interlude C6.',
    breadcrumbLabel: 'Enciclopédia',
    schemaType: 'CollectionPage',
  },
  items: {
    canonicalPath: '/items',
    title: 'Banco de Itens Lineage II Interlude C6 — Armas, Armaduras, Joias e Drops | KAOS Wiki',
    description:
      'Catálogo técnico de itens do Lineage II Interlude C6 com atributos, grades NG a S, receitas de craft, drops e spoils verificados.',
    breadcrumbLabel: 'Itens',
    schemaType: 'CollectionPage',
  },
  monsters: {
    canonicalPath: '/monsters',
    title: 'Monstros e Drops Lineage II Interlude C6 — Bestiário Completo | KAOS Wiki',
    description:
      'Consulte 6.472 NPCs, monstros, níveis, HP, XP, SP, tabelas de Drop e Spoil e localizações de spawn no Lineage II Interlude C6.',
    breadcrumbLabel: 'Monstros',
    schemaType: 'CollectionPage',
  },
  raids: {
    canonicalPath: '/raids',
    title: 'Raid Bosses & Grand Bosses Lineage II Interlude C6 — Drops e Localização | KAOS Wiki',
    description:
      'Guia completo dos 208 Raid Bosses e Grand Bosses de Lineage II Interlude C6 com nível, drops, joias épicas e mapa de spawn.',
    breadcrumbLabel: 'Raid Bosses',
    schemaType: 'CollectionPage',
  },
  quests: {
    canonicalPath: '/quests',
    title: 'Quests Lineage II Interlude C6 — 341 Guias Passo a Passo | KAOS Wiki',
    description:
      'Todos os 341 guias de quests do Lineage II Interlude C6: 1ª, 2ª e 3ª classe, Subclass (Fate’s Whisper), Noblesse, Clan, Epic e repetíveis.',
    breadcrumbLabel: 'Quests',
    schemaType: 'CollectionPage',
  },
  skills: {
    canonicalPath: '/skills',
    title: 'Classes & Skills Lineage II Interlude C6 — 89 Classes e Árvores Completas | KAOS Wiki',
    description:
      'Base completa das 89 classes e 2.618 skills do Lineage II Interlude C6 com níveis, consumo de MP, cooldown, spellbooks e requisitos de transferência.',
    breadcrumbLabel: 'Classes & Skills',
    schemaType: 'CollectionPage',
  },
  sets: {
    canonicalPath: '/sets',
    title: 'Armor Sets Lineage II Interlude C6 — Bônus Heavy, Light e Robe (NG a S) | KAOS Wiki',
    description:
      'Todos os 51 Armor Sets do Lineage II Interlude C6 com bônus completos, peças, P.Def, visual 3D e comparativo por grade NG, D, C, B, A e S.',
    breadcrumbLabel: 'Armor Sets',
    schemaType: 'CollectionPage',
  },
  'special-abilities': {
    canonicalPath: '/special-abilities',
    title: 'Weapon Special Abilities (SA) & Soul Crystals — Lineage II Interlude C6 | KAOS Wiki',
    description:
      'Guia técnico de Special Abilities (Acumen, Focus, Haste, Empower, Health, Risk Focus) e estágios de Soul Crystals para armas C6.',
    breadcrumbLabel: 'Special Abilities',
    schemaType: 'CollectionPage',
  },
  luxury: {
    canonicalPath: '/luxury',
    title: 'Luxury Shop Giran — Armas, Armaduras e Joias Grade C/B | KAOS Wiki',
    description:
      'Tabela completa da Luxury Shop de Giran no Lineage II Interlude C6 com custos exatos em Crystals C e D.',
    breadcrumbLabel: 'Luxury Shop',
    schemaType: 'CollectionPage',
  },
  'seven-signs': {
    canonicalPath: '/seven-signs',
    title: 'Seven Signs Lineage II Interlude C6 — Dawn & Dusk, Catacumbas e Mammons | KAOS Wiki',
    description:
      'Guia definitivo de Seven Signs no Interlude C6: Lords of Dawn vs Revolutionaries of Dusk, Seal Stones, Ancient Adena, Catacumbas, Necrópoles e Mammons.',
    breadcrumbLabel: 'Seven Signs',
    ogType: 'article',
    schemaType: 'TechArticle',
  },
  olympiad: {
    canonicalPath: '/olympiad',
    title: 'Olympiad & Hero System — Lineage II Interlude C6 | KAOS Wiki',
    description:
      'Regras completas da Grand Olympiad no Lineage II Interlude C6: requisito Noblesse, cálculo de pontos, ciclos, Hero Weapons e Hero Skills.',
    breadcrumbLabel: 'Olympiad & Hero',
    ogType: 'article',
    schemaType: 'TechArticle',
  },
  'clan-hall': {
    canonicalPath: '/clan-hall',
    title: 'Clan & Clan Hall Lineage II Interlude C6 — Níveis, Reputação e Academy | KAOS Wiki',
    description:
      'Tudo sobre Clãs no Lineage II Interlude C6: criação, evolução até nível 8, Clan Reputation Points, Academy, Clan Skills e leilões de Clan Halls.',
    breadcrumbLabel: 'Clan & Clan Hall',
    ogType: 'article',
    schemaType: 'TechArticle',
  },
  mechanics: {
    canonicalPath: '/mechanics',
    title: 'Mecânicas & Fórmulas Lineage II Interlude C6 — Enchant, Combate e Craft | KAOS Wiki',
    description:
      '129 guias técnicos e fórmulas oficiais do Lineage II Interlude C6: dano físico/mágico, enchant, augmentation, atributos, debuffs, spoil e economia.',
    breadcrumbLabel: 'Mecânicas',
    ogType: 'article',
    schemaType: 'TechArticle',
  },
  craft: {
    canonicalPath: '/craft',
    title: 'Calculadora de Craft Lineage II Interlude C6 — Árvore de Materiais | KAOS Wiki',
    description:
      'Planeje receitas de craft do Lineage II Interlude C6 com explosão recursiva de materiais, custos em Adena e origem por Drop ou Spoil.',
    breadcrumbLabel: 'Craft',
    schemaType: 'WebApplication',
  },
  workshop: {
    canonicalPath: '/workshop',
    title: 'Craft Workshop Interlude C6 — Planejador Avançado de Receitas | KAOS Wiki',
    description:
      'Oficina interativa de craft para Lineage II Interlude C6 com lista de compras, etapas de produção e integração com o inventário do jogador.',
    breadcrumbLabel: 'Craft Workshop',
    schemaType: 'WebApplication',
  },
  recipes: {
    canonicalPath: '/side',
    title: 'Recipe Atlas & Checklist de Spoil — Lineage II Interlude C6 | KAOS Wiki',
    description:
      'Checklist interativo de recipes de materiais, soulshots e blacksmith para Dwarven Scavenger/Bounty Hunter e Warsmith no Interlude C6.',
    breadcrumbLabel: 'Recipes',
    schemaType: 'WebApplication',
  },
  simulator: {
    canonicalPath: '/simulator',
    title: 'Simulador de Personagem Lineage II Interlude C6 — Build, Sets e Buffs | KAOS Wiki',
    description:
      'Simule atributos de combate (P.Atk, M.Atk, P.Def, Cast Speed, Crit Rate) combinando classe, arma, armor set, joias, dyes e buffs no Interlude C6.',
    breadcrumbLabel: 'Simulador',
    schemaType: 'WebApplication',
  },
  farm: {
    canonicalPath: '/farm',
    title: 'Smart Farm & Rotas de Spoil/Drop — Lineage II Interlude C6 | KAOS Wiki',
    description:
      'Encontre os melhores spots de farm, spoil e drop por nível e material no Lineage II Interlude C6.',
    breadcrumbLabel: 'Smart Farm',
    schemaType: 'WebApplication',
  },
  map: {
    canonicalPath: '/map',
    title: 'Mapa Interativo de Aden & Elmore — Lineage II Interlude C6 | KAOS Wiki',
    description:
      'Explore o mapa interativo de Lineage II Interlude C6 com zonas de caça, cidades, Raid Bosses, Catacumbas, Necrópoles e localizações de NPCs.',
    breadcrumbLabel: 'Mapa Interativo',
    schemaType: 'WebApplication',
  },
  graph: {
    canonicalPath: '/graph',
    title: 'Grafo de Conhecimento Interlude C6 — Relações de Itens, Quests e Mobs | KAOS Wiki',
    description:
      'Visualize conexões interativas entre itens, monstros, receitas, skills e quests do Lineage II Interlude C6.',
    breadcrumbLabel: 'Grafo de Conhecimento',
    schemaType: 'WebApplication',
  },
  augmentation: {
    canonicalPath: '/augmentation',
    title: 'Simulador de Augmentation & Life Stones — Lineage II Interlude C6 | KAOS Wiki',
    description:
      'Consulte opções de Augmentation, skills ativas/passivas e taxas de Life Stones (No-Grade a Top-Grade Lv.76) no Interlude C6.',
    breadcrumbLabel: 'Augmentation',
    schemaType: 'WebApplication',
  },
  'mob-comparator': {
    canonicalPath: '/mob-comparator',
    title: 'Comparador de Monstros & XP/HP — Lineage II Interlude C6 | KAOS Wiki',
    description:
      'Compare lado a lado HP, P.Atk, M.Atk, defesas, XP/HP e drops de monstros do Lineage II Interlude C6.',
    breadcrumbLabel: 'Comparador de Monstros',
    schemaType: 'WebApplication',
  },
  'msg-editor': {
    canonicalPath: '/msg-editor',
    title: 'Message Studio & SystemMsg — Lineage II Interlude C6 | KAOS Wiki',
    description:
      'Ferramenta de criação e pré-visualização de anúncios e mensagens estilizadas para servidores Lineage II Interlude C6.',
    breadcrumbLabel: 'Message Studio',
    schemaType: 'WebApplication',
  },
  'teleport-cost': {
    canonicalPath: '/teleport-cost',
    title: 'Calculadora de Teleporte Gatekeeper — Lineage II Interlude C6 | KAOS Wiki',
    description:
      'Calcule rotas e custos exatos de teleporte via Gatekeeper entre todas as cidades e zonas de caça do Lineage II Interlude C6.',
    breadcrumbLabel: 'Teleporte',
    schemaType: 'WebApplication',
  },
  'tier-list': {
    canonicalPath: '/tier-list',
    title: 'Tier List de Classes PvP, PvE e Olympiad — Lineage II Interlude C6 | KAOS Wiki',
    description:
      'Comparativo estratégico e Tier List das classes de Lineage II Interlude C6 para PvP em massa, Olympiad, farm solo e Constant Party.',
    breadcrumbLabel: 'Tier List',
    schemaType: 'WebApplication',
  },
  'xp-curve': {
    canonicalPath: '/xp-curve',
    title: 'Tabela de XP & Curva de Nível (1–80) — Lineage II Interlude C6 | KAOS Wiki',
    description:
      'Calculadora de experiência necessária por nível (1 a 80), penalidade de party e metas de evolução no Lineage II Interlude C6.',
    breadcrumbLabel: 'Curva de XP',
    schemaType: 'WebApplication',
  },
  servers: {
    canonicalPath: '/servers',
    title: 'Servidores Lineage II Interlude C6 & Comunidade | KAOS Wiki',
    description:
      'Diretório de servidores Lineage II Interlude C6 parceiros e projetos comunitários acompanhados pela KAOS Wiki.',
    breadcrumbLabel: 'Servidores',
    schemaType: 'CollectionPage',
  },
  community: {
    canonicalPath: '/community',
    title: 'Comunidade, Patch Notes & Contribuições — KAOS Wiki Interlude C6',
    description:
      'Acompanhe atualizações editoriais, patch notes, contribuições da comunidade e novidades técnicas da KAOS Wiki.',
    breadcrumbLabel: 'Comunidade',
    schemaType: 'CollectionPage',
  },
  search: {
    canonicalPath: '/search',
    title: 'Busca Global Inteligente — KAOS Wiki Lineage II Interlude C6',
    description:
      'Pesquise instantaneamente itens, monstros, skills, quests, sets, receitas e guias do Lineage II Interlude C6.',
    breadcrumbLabel: 'Busca',
    schemaType: 'WebPage',
  },
  about: {
    canonicalPath: '/about',
    title: 'Sobre a KAOS Wiki — Metodologia, Privacidade e Termos | KAOSHUB',
    description:
      'Conheça a arquitetura institucional da KAOS Wiki, política de privacidade, termos de uso e como colaborar com a enciclopédia Interlude C6.',
    breadcrumbLabel: 'Sobre',
    schemaType: 'AboutPage',
  },
  // Private / non-indexable modules (always noindex, nofollow)
  companion: {
    canonicalPath: '/companion',
    title: 'Player Hub — Área Privada | KAOS Wiki',
    description: 'Área autenticada do jogador na KAOS Wiki.',
    breadcrumbLabel: 'Player Hub',
    schemaType: 'WebPage',
  },
  profile: {
    canonicalPath: '/profile',
    title: 'Meu Perfil — Área Privada | KAOS Wiki',
    description: 'Configurações de conta e perfil autenticado na KAOS Wiki.',
    breadcrumbLabel: 'Perfil',
    schemaType: 'WebPage',
  },
  workspace: {
    canonicalPath: '/workspace',
    title: 'Workspace Interativo — Área Privada | KAOS Wiki',
    description: 'Ambiente de planejamento autenticado na KAOS Wiki.',
    breadcrumbLabel: 'Workspace',
    schemaType: 'WebPage',
  },
  clan: {
    canonicalPath: '/clan',
    title: 'Gestão de Clã & CP — Área Privada | KAOS Wiki',
    description: 'Ferramenta autenticada de gestão de clãs e Constant Parties.',
    breadcrumbLabel: 'Clã',
    schemaType: 'WebPage',
  },
  embed: {
    canonicalPath: '/embed',
    title: 'Widget Incorporado | KAOS Wiki',
    description: 'Widget incorporado da KAOS Wiki.',
    breadcrumbLabel: 'Embed',
    schemaType: 'WebPage',
  },
  admin: {
    canonicalPath: '/admin',
    title: 'Painel Administrativo Isolado | KAOS Wiki',
    description: 'Superfície administrativa isolada fora do domínio público.',
    breadcrumbLabel: 'Admin',
    schemaType: 'WebPage',
  },
}

const ENCYCLOPEDIA_TAB_LABELS: Record<string, string> = {
  weapons: 'Armas',
  armors: 'Armaduras',
  jewels: 'Joias & Acessórios',
  materials: 'Materiais & Keymats',
  recipes: 'Recipes de Craft',
  others: 'Consumíveis & Outros Itens',
  trades: 'Comércio & Lojas',
  'raid-bosses': 'Raid Bosses',
  'grand-bosses': 'Grand Bosses',
  'npcs-service': 'NPCs de Serviço',
  'npcs-trade': 'NPCs Comerciantes',
  'npcs-all': 'Todos os NPCs',
}

function formatSlugLabel(slug: string): string {
  return decodeURIComponent(slug)
    .replace(/-\d+$/, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .trim()
}

function resolveLocaleInfo(locale: string): { htmlLang: string; ogLocale: string } {
  const low = (locale || 'pt-BR').toLowerCase()
  if (low.startsWith('en')) return { htmlLang: 'en', ogLocale: 'en_US' }
  if (low.startsWith('ru')) return { htmlLang: 'ru', ogLocale: 'ru_RU' }
  if (low.startsWith('es')) return { htmlLang: 'es', ogLocale: 'es_ES' }
  return { htmlLang: 'pt-BR', ogLocale: 'pt_BR' }
}

export function resolveRouteSeo(route: ParsedRoute, locale = 'pt-BR'): RouteSeoMetadata {
  const { htmlLang, ogLocale } = resolveLocaleInfo(locale)

  if (route.module === 'not-found') {
    return {
      title: 'Página não encontrada (404) | KAOS Wiki',
      description: 'O endereço solicitado não corresponde a nenhum registro da KAOS Wiki.',
      canonicalUrl: `${SITE_ORIGIN}${route.pathname}`,
      robots: 'noindex, nofollow',
      noindex: true,
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      ogLocale,
      htmlLang,
      schemaGraph: buildSchemaGraph({
        canonicalUrl: `${SITE_ORIGIN}${route.pathname}`,
        title: 'Página não encontrada (404) | KAOS Wiki',
        description: 'Página não encontrada na KAOS Wiki.',
        schemaType: 'WebPage',
        breadcrumbs: [{ name: 'Início', url: `${SITE_ORIGIN}/` }],
      }),
    }
  }

  const base = MODULE_SEO[route.module]
  const isNoindex = NOINDEX_MODULES.has(route.module) || (route.module === 'search' && Boolean(route.slug))

  let canonicalPath = base.canonicalPath
  let title = base.title
  let description = base.description
  let ogType: 'website' | 'article' = base.ogType ?? 'website'
  let schemaType = base.schemaType

  const breadcrumbs: Array<{ name: string; url: string }> = [{ name: 'Início', url: `${SITE_ORIGIN}/` }]
  if (base.canonicalPath !== '/') {
    breadcrumbs.push({ name: base.breadcrumbLabel, url: `${SITE_ORIGIN}${base.canonicalPath}` })
  }

  if (route.slug && !isNoindex) {
    const cleanSlug = encodeURIComponent(route.slug)
    if (route.module === 'encyclopedia' && ENCYCLOPEDIA_TAB_LABELS[route.slug]) {
      const label = ENCYCLOPEDIA_TAB_LABELS[route.slug]
      canonicalPath = `/encyclopedia/${cleanSlug}`
      title = `${label} — Enciclopédia Lineage II Interlude C6 | KAOS Wiki`
      description = `Catálogo verificado de ${label.toLowerCase()} do Lineage II Interlude C6 com filtros técnicos, atributos, drops e spoils.`
      breadcrumbs.push({ name: label, url: `${SITE_ORIGIN}${canonicalPath}` })
    } else if (route.module === 'quests') {
      const label = formatSlugLabel(route.slug)
      canonicalPath = `/quests/${cleanSlug}`
      title = `Quest ${label} — Guia Completo Interlude C6 | KAOS Wiki`
      description = `Passo a passo completo da quest ${label} no Lineage II Interlude C6: NPC inicial, requisitos de nível, objetivos, monstros e recompensas.`
      ogType = 'article'
      schemaType = 'TechArticle'
      breadcrumbs.push({ name: label, url: `${SITE_ORIGIN}${canonicalPath}` })
    } else if (route.module === 'sets') {
      const label = formatSlugLabel(route.slug)
      canonicalPath = `/sets/${cleanSlug}`
      title = `${label} — Armor Set Lineage II Interlude C6 | KAOS Wiki`
      description = `Atributos, bônus completos, peças e onde obter o set ${label} no Lineage II Interlude C6.`
      ogType = 'article'
      schemaType = 'TechArticle'
      breadcrumbs.push({ name: label, url: `${SITE_ORIGIN}${canonicalPath}` })
    } else if (route.module === 'mechanics') {
      const label = formatSlugLabel(route.slug)
      canonicalPath = `/mechanics/${cleanSlug}`
      title = `${label} — Mecânicas Lineage II Interlude C6 | KAOS Wiki`
      description = `Guia técnico detalhado sobre ${label} no Lineage II Interlude C6 com fórmulas, tabelas e referências oficiais.`
      ogType = 'article'
      schemaType = 'TechArticle'
      breadcrumbs.push({ name: label, url: `${SITE_ORIGIN}${canonicalPath}` })
    } else if (route.module === 'items') {
      canonicalPath = `/items/${cleanSlug}`
      title = `Item #${route.slug} — Database Lineage II Interlude C6 | KAOS Wiki`
      description = `Ficha técnica completa do item #${route.slug} no Lineage II Interlude C6: stats, grade, craft, drops e spoils.`
      breadcrumbs.push({ name: `Item #${route.slug}`, url: `${SITE_ORIGIN}${canonicalPath}` })
    } else if (route.module === 'monsters') {
      canonicalPath = `/monsters/${cleanSlug}`
      title = `Monstro / Boss #${route.slug} — Bestiário Interlude C6 | KAOS Wiki`
      description = `Atributos, nível, HP, tabela de drops, spoils e spawns do monstro #${route.slug} no Lineage II Interlude C6.`
      breadcrumbs.push({ name: `Monstro #${route.slug}`, url: `${SITE_ORIGIN}${canonicalPath}` })
    } else if (route.module === 'skills') {
      const label = /^\d+$/.test(route.slug) ? `Skill #${route.slug}` : formatSlugLabel(route.slug)
      canonicalPath = `/skills/${cleanSlug}`
      title = `${label} — Skills & Classes Lineage II Interlude C6 | KAOS Wiki`
      description = `Detalhes técnicos, níveis, consumo de MP, cooldown e classes que aprendem ${label} no Lineage II Interlude C6.`
      breadcrumbs.push({ name: label, url: `${SITE_ORIGIN}${canonicalPath}` })
    } else if (route.module === 'recipes') {
      const label = formatSlugLabel(route.slug)
      canonicalPath = `/recipes/${cleanSlug}`
      title = `Recipe ${label} — Craft & Spoil Interlude C6 | KAOS Wiki`
      description = `Onde dropar ou dar spoil na recipe ${label} e lista de ingredientes no Lineage II Interlude C6.`
      breadcrumbs.push({ name: label, url: `${SITE_ORIGIN}${canonicalPath}` })
    } else if (route.module === 'about') {
      if (route.slug === 'privacidade') {
        canonicalPath = '/about/privacidade'
        title = 'Política de Privacidade | KAOS Wiki'
        description = 'Política de privacidade, cookies essenciais e proteção de dados da KAOS Wiki (kaoshub.com.br).'
        breadcrumbs.push({ name: 'Privacidade', url: `${SITE_ORIGIN}${canonicalPath}` })
      } else if (route.slug === 'termos') {
        canonicalPath = '/about/termos'
        title = 'Termos de Uso | KAOS Wiki'
        description = 'Termos de uso e diretrizes comunitárias da KAOS Wiki dedicada ao Lineage II Interlude C6.'
        breadcrumbs.push({ name: 'Termos de Uso', url: `${SITE_ORIGIN}${canonicalPath}` })
      } else {
        canonicalPath = '/about'
      }
    }
  }

  const canonicalUrl = `${SITE_ORIGIN}${canonicalPath}`
  const robots = isNoindex
    ? 'noindex, nofollow, noarchive'
    : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'

  return {
    title,
    description,
    canonicalUrl,
    robots,
    noindex: isNoindex,
    ogType,
    ogImage: DEFAULT_OG_IMAGE,
    ogLocale,
    htmlLang,
    schemaGraph: buildSchemaGraph({
      canonicalUrl,
      title,
      description,
      schemaType,
      breadcrumbs,
    }),
  }
}

function buildSchemaGraph(params: {
  canonicalUrl: string
  title: string
  description: string
  schemaType: string
  breadcrumbs: Array<{ name: string; url: string }>
}): Record<string, unknown> {
  const orgId = `${SITE_ORIGIN}/#organization`
  const websiteId = `${SITE_ORIGIN}/#website`
  const webpageId = `${params.canonicalUrl}#webpage`
  const breadcrumbId = `${params.canonicalUrl}#breadcrumb`

  const pageNode: Record<string, unknown> = {
    '@type': params.schemaType,
    '@id': webpageId,
    url: params.canonicalUrl,
    name: params.title,
    description: params.description,
    isPartOf: { '@id': websiteId },
    inLanguage: 'pt-BR',
    breadcrumb: { '@id': breadcrumbId },
  }

  if (params.schemaType === 'TechArticle') {
    pageNode.headline = params.title
    pageNode.author = { '@id': orgId }
    pageNode.publisher = { '@id': orgId }
    pageNode.image = DEFAULT_OG_IMAGE
  } else if (params.schemaType === 'WebApplication') {
    pageNode.applicationCategory = 'GameApplication'
    pageNode.operatingSystem = 'Any'
    pageNode.offers = { '@type': 'Offer', price: '0', priceCurrency: 'BRL' }
  }

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': orgId,
        name: 'KAOSHUB — KAOS Wiki',
        url: SITE_ORIGIN,
        logo: {
          '@type': 'ImageObject',
          url: `${SITE_ORIGIN}/assets/brand/kaos-wiki/favicons/apple-touch-icon.png`,
          width: 180,
          height: 180,
        },
        sameAs: ['https://github.com/HerosMenezes33/Kaos-Wiki-C6', 'https://kaoshub.com.br'],
      },
      {
        '@type': 'WebSite',
        '@id': websiteId,
        url: `${SITE_ORIGIN}/`,
        name: SITE_NAME,
        description:
          'Enciclopédia técnica, base de dados canônica e ferramentas interativas para Lineage II Interlude C6.',
        publisher: { '@id': orgId },
        inLanguage: ['pt-BR', 'en', 'ru', 'es'],
        potentialAction: {
          '@type': 'SearchAction',
          target: {
            '@type': 'EntryPoint',
            urlTemplate: `${SITE_ORIGIN}/search/{search_term_string}`,
          },
          'query-input': 'required name=search_term_string',
        },
      },
      pageNode,
      {
        '@type': 'BreadcrumbList',
        '@id': breadcrumbId,
        itemListElement: params.breadcrumbs.map((crumb, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: crumb.name,
          item: crumb.url,
        })),
      },
    ],
  }
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

function upsertCanonical(href: string): void {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (!el) {
    el = document.createElement('link')
    el.setAttribute('rel', 'canonical')
    document.head.appendChild(el)
  }
  el.setAttribute('href', href)
}

function upsertJsonLd(schemaGraph: Record<string, unknown>, noindex: boolean): void {
  const existing = document.getElementById('kaos-seo-jsonld')
  if (noindex) {
    existing?.remove()
    return
  }
  let el = existing as HTMLScriptElement | null
  if (!el) {
    el = document.createElement('script')
    el.id = 'kaos-seo-jsonld'
    el.type = 'application/ld+json'
    document.head.appendChild(el)
  }
  el.textContent = JSON.stringify(schemaGraph)
}

export function applyRouteSeo(route: ParsedRoute, locale = 'pt-BR'): RouteSeoMetadata {
  const meta = resolveRouteSeo(route, locale)
  if (typeof document === 'undefined') return meta

  document.documentElement.lang = meta.htmlLang
  document.title = meta.title

  upsertMeta('name', 'description', meta.description)
  upsertMeta('name', 'robots', meta.robots)
  upsertCanonical(meta.canonicalUrl)

  upsertMeta('property', 'og:type', meta.ogType)
  upsertMeta('property', 'og:site_name', SITE_NAME)
  upsertMeta('property', 'og:locale', meta.ogLocale)
  upsertMeta('property', 'og:title', meta.title)
  upsertMeta('property', 'og:description', meta.description)
  upsertMeta('property', 'og:url', meta.canonicalUrl)
  upsertMeta('property', 'og:image', meta.ogImage)

  upsertMeta('name', 'twitter:card', 'summary_large_image')
  upsertMeta('name', 'twitter:title', meta.title)
  upsertMeta('name', 'twitter:description', meta.description)
  upsertMeta('name', 'twitter:image', meta.ogImage)

  upsertJsonLd(meta.schemaGraph, meta.noindex)
  return meta
}
