import { useRef, useState } from 'react'
import { ItemIcon } from '../../components/visual/KaosVisualKit'
import { PORTAL_SEMANTIC_MEDIA } from '../../data/portalSemanticMedia'
import { resolveLocationBackdrop } from '../../lib/locationCatalog'
import './portal2.css'

type Hit = { id: string; title: string; route: string }
interface Props {
  onNavigate: (to: string) => void
  query: string
  setQuery: (value: string) => void
  hits: Hit[]
  loading: boolean
}

interface JourneyStage {
  id: 'early' | 'mid' | 'endgame'
  range: string
  badge: string
  title: string
  subtitle: string
  locationName: string
  accent: 'sky' | 'gold' | 'crimson'
  highlights: Array<{
    title: string
    meta: string
    desc: string
    route: string
    iconId: number
    iconKey?: string
  }>
  quickRoutes: Array<{ label: string; route: string }>
}

const QUICK_BAR = [
  { label: 'Enciclopédia C6', sub: '15.041 registros', route: '/encyclopedia', iconId: 6579, iconKey: 'weapon_arcana_mace_i00.png' },
  { label: '89 Classes & Skills', sub: '2.618 habilidades', route: '/skills', iconId: 2867, iconKey: 'etc_scroll_of_enchant_weapon_i05.png' },
  { label: '341 Quests C6', sub: 'Guias & GPS', route: '/quests', iconId: 5011, iconKey: 'etc_star_of_destiny_i00.png' },
  { label: 'Armor Sets & Joias', sub: '46 sets + Boss', route: '/sets', iconId: 6379, iconKey: 'armor_t89_ul_i00.png' },
  { label: 'Special Abilities', sub: 'Soul Crystals', route: '/special-abilities', iconId: 5908, iconKey: 'etc_crystal_red_i00.png' },
  { label: 'Luxury Shop', sub: 'Giran · Cristais', route: '/luxury', iconId: 1459, iconKey: 'etc_crystal_c_i00.png' },
  { label: 'Smart Farm', sub: 'Spots por nível', route: '/farm', iconId: 57, iconKey: 'etc_adena_i00.png' },
  { label: 'Mapa de Aden', sub: 'Exploração 2D', route: '/map', iconId: 1665, iconKey: 'etc_map_i00.png' },
]

const JOURNEY_STAGES: JourneyStage[] = [
  {
    id: 'early',
    range: 'Lv. 1 – 20',
    badge: 'ATO I · DESPERTAR',
    title: 'Vilas Iniciais & 1ª Profissão',
    subtitle: 'Comece com as quests iniciais mais lucrativas, equipamentos No-Grade / D-Grade e a mudança para sua 1ª profissão no nível 20.',
    locationName: 'Talking Island Village',
    accent: 'sky',
    highlights: [
      {
        title: 'Quests de 1ª Profissão (18)',
        meta: 'Nível 18–20 · Todas as 5 raças',
        desc: 'Caminho oficial de Warrior, Knight, Wizard, Cleric, Rogue, Orc Raider, Scavenger e mais.',
        route: '/quests?category=first-class',
        iconId: 1145,
        iconKey: 'etc_letter_red_i00.png',
      },
      {
        title: 'Deliver Goods (#153) & Iniciais',
        meta: 'Talking Island · Guia com GPS',
        desc: 'Rotas ilustradas passo a passo com retratos dos NPCs, recompensas verificadas e mapa lateral.',
        route: '/quests/deliver-goods',
        iconId: 875,
        iconKey: 'accessary_ring_of_knowledge_i00.png',
      },
      {
        title: 'Armas & Armaduras NG / D-Grade',
        meta: 'Drops, Spoils & Lojas',
        desc: 'Compare P.Atk, M.Atk, cristalização e encontre os mobs com maior taxa de drop em Aden.',
        route: '/encyclopedia',
        iconId: 2499,
        iconKey: 'weapon_elven_long_sword_i00.png',
      },
      {
        title: 'Árvore de Raças & Evolução',
        meta: 'Human · Elf · Dark Elf · Orc · Dwarf',
        desc: 'Visualize toda a progressão do Lv.1 ao Lv.76 com prévia instantânea de skills e Marks.',
        route: '/skills',
        iconId: 2867,
        iconKey: 'etc_scroll_of_enchant_weapon_i05.png',
      },
    ],
    quickRoutes: [
      { label: 'Ver Quests Iniciais →', route: '/quests' },
      { label: 'Abrir Mapa das Vilas →', route: '/map' },
      { label: 'Spots Lv. 1–20 →', route: '/farm' },
    ],
  },
  {
    id: 'mid',
    range: 'Lv. 20 – 60',
    badge: 'ATO II · ASCENSÃO',
    title: 'Marks de 2ª Classe, Giran & Mid-Game',
    subtitle: 'Domine as 3 Marks oficiais da 2ª profissão, monte seus sets C/B-Grade na Luxury Shop e planeje seus Soul Crystals.',
    locationName: 'Town of Giran',
    accent: 'gold',
    highlights: [
      {
        title: '2ª Profissão & 3 Marks Oficiais',
        meta: 'Lv. 35, 37 e 39 · 23 quests',
        desc: 'Passe o mouse em qualquer classe na árvore para ver as 3 Marks e abrir cada guia imediatamente.',
        route: '/quests?category=second-class',
        iconId: 2627,
        iconKey: 'etc_badge_gold_i00.png',
      },
      {
        title: 'Luxury Shop & Calculadora de Cristais',
        meta: 'Town of Giran · C-Grade & B-Grade',
        desc: 'Simule custos em Crystal C/D, compare mercado e planeje Karmian, Avadon, Blue Wolf e Doom.',
        route: '/luxury',
        iconId: 1459,
        iconKey: 'etc_crystal_c_i00.png',
      },
      {
        title: 'Weapon Special Abilities (SA)',
        meta: 'Acumen · Haste · Focus · Empower',
        desc: 'Descubra o estágio exato do Soul Crystal (Red, Green, Blue) e os monstros para evoluir.',
        route: '/special-abilities',
        iconId: 5908,
        iconKey: 'etc_crystal_red_i00.png',
      },
      {
        title: 'Smart Farm Mid-Game & Craft',
        meta: 'Cruma · Dragon Valley · Branded',
        desc: 'Encontre os melhores spots por EXP, Adena e Spoil e planeje receitas no Craft Workshop.',
        route: '/farm',
        iconId: 1875,
        iconKey: 'etc_stone_of_purity_i00.png',
      },
    ],
    quickRoutes: [
      { label: 'Sets C & B-Grade →', route: '/sets' },
      { label: 'Craft Workshop →', route: '/workshop' },
      { label: 'Teleport Cost Planner →', route: '/planners' },
    ],
  },
  {
    id: 'endgame',
    range: 'Lv. 61 – 80',
    badge: 'ATO III · ENDGAME',
    title: 'Subclass, Noblesse, 3ª Classe & Grand Bosses',
    subtitle: 'Conquiste Fate’s Whisper, Mimir’s Elixir, Barakiel, 3ª profissão e equipe Sets A/S-Grade e Boss Jewelry.',
    locationName: 'Town of Aden',
    accent: 'crimson',
    highlights: [
      {
        title: "Fate's Whisper (#234) & Mimir's Elixir (#235)",
        meta: 'Lv. 75+ · Cadeia oficial de Subclass',
        desc: 'Cabrio, Hallate, Kernon, Golkonda, Baium/Blooded Fabrics e Star of Destiny verificados C6.',
        route: '/quests?category=subclass',
        iconId: 5011,
        iconKey: 'etc_star_of_destiny_i00.png',
      },
      {
        title: 'Noblesse & 3ª Profissão (Lv. 76+)',
        meta: 'Barakiel · 31 sagas épicas C6',
        desc: 'Guias completos de Possessor of a Precious Soul 1–4 e todas as 31 terceiras profissões.',
        route: '/quests?category=noblesse',
        iconId: 7694,
        iconKey: 'etc_nobless_tiara_i00.png',
      },
      {
        title: 'Sets S-Grade & Boss Jewelry',
        meta: 'Draconic · Imperial · Major Arcana',
        desc: 'Bônus reais Interlude C6 de sets A/S-Grade e joias épicas: Baium, Antharas, Valakas, Zaken, Frintezza.',
        route: '/sets',
        iconId: 6656,
        iconKey: 'accessary_ring_of_baium_i00.png',
      },
      {
        title: 'Raid Bosses & Grand Bosses',
        meta: '208 Raids · 15 Grand Bosses',
        desc: 'Tabelas de drops ordenadas da melhor para a pior chance, níveis, skills de boss e localização 2D.',
        route: '/raids',
        iconId: 6579,
        iconKey: 'weapon_arcana_mace_i00.png',
      },
    ],
    quickRoutes: [
      { label: 'Ver Todos os Raid Bosses →', route: '/raids' },
      { label: 'Recipes Crafter (/side) →', route: '/side' },
      { label: 'Augmentation C6 →', route: '/planners' },
    ],
  },
]

const ADEN_REGIONS = [
  {
    id: 'giran',
    name: 'Town of Giran',
    tag: 'Capital Comercial · Luxury Shop',
    level: 'Todos os níveis',
    desc: 'Centro de comércio de Aden, Luxury Shop (cristais C/B), acesso a Dragon Valley, Antharas’ Lair e Giran Harbor.',
    route: '/luxury',
    cta: 'Abrir Luxury Shop',
  },
  {
    id: 'aden',
    name: 'Town of Aden',
    tag: 'Capital Imperial · Endgame',
    level: 'Lv. 60 – 80',
    desc: 'Base para Tower of Insolence, Seal of Shilen, Blazing Swamp, Subclass (#234) e grandes cercos de castelo.',
    route: '/map',
    cta: 'Explorar no Mapa',
  },
  {
    id: 'ivory',
    name: 'Ivory Tower',
    tag: 'Torre dos Magos · Mimir’s Elixir',
    level: 'Lv. 40 – 75+',
    desc: 'Sede das guildas místicas, Urna de Mistura de Mimir’s Elixir (#235), Spellbooks e áreas de Cratera.',
    route: '/skills',
    cta: 'Skills & Classes',
  },
  {
    id: 'toi',
    name: 'Tower of Insolence',
    tag: '14 Andares · Baium & Scepters',
    level: 'Lv. 65 – 80',
    desc: 'Lar de Hallate (3º), Kernon (8º), Golkonda (11º) e do Imperador Baium no topo — coração do endgame C6.',
    route: '/raids',
    cta: 'Ver Bosses & Drops',
  },
  {
    id: 'talking',
    name: 'Talking Island Village',
    tag: 'Vila Inicial Humana',
    level: 'Lv. 1 – 20',
    desc: 'Ponto de partida dos Humanos, Elven Ruins, Obelisk of Victory e quests clássicas como Deliver Goods (#153).',
    route: '/quests/deliver-goods',
    cta: 'Ver Quest Piloto',
  },
  {
    id: 'elven',
    name: 'Elven Village',
    tag: 'Floresta Élfica · Elven Fortress',
    level: 'Lv. 1 – 25',
    desc: 'Santuário da Árvore Mãe, Elven Fortress e primeiras jornadas de Elven Fighter e Elven Mystic.',
    route: '/farm',
    cta: 'Spots de Farm',
  },
]

const ARSENAL_CARDS = [
  {
    id: 'encyclopedia',
    eyebrow: 'DATABASE UNIFICADA',
    title: '15.041 Itens, Mobs & NPCs',
    desc: 'Busca instantânea, drops ordenados da melhor para a pior chance, visualização 3D e mapa 2D.',
    route: '/encyclopedia',
    art: PORTAL_SEMANTIC_MEDIA.monsters?.art || '/assets/portal-covers/cover-monsters.webp',
  },
  {
    id: 'skills',
    eyebrow: '89 PROFISSÕES C6',
    title: 'Árvore de Classes & Marks',
    desc: '5 raças, 2.618 skills por nível e cartões interativos com todas as Marks de 2ª e 3ª classe.',
    route: '/skills',
    art: PORTAL_SEMANTIC_MEDIA.quests?.art || '/assets/portal-covers/cover-quests.webp',
  },
  {
    id: 'sets',
    eyebrow: 'EQUIPAMENTOS & BOSSES',
    title: 'Armor Sets & Boss Jewelry',
    desc: '46 conjuntos oficiais S/A/B/C/D-Grade, bônus de encantamento +6 e joias de Grand Bosses.',
    route: '/sets',
    art: PORTAL_SEMANTIC_MEDIA.sets?.art || '/assets/portal-covers/cover-sets.webp',
  },
  {
    id: 'craft',
    eyebrow: 'PRODUÇÃO & ECONOMIA',
    title: 'Craft Workshop & Smart Farm',
    desc: 'Grafo de ingredientes, Recipes Crafter (/side), calculadora de cristais e rotas de farm.',
    route: '/workshop',
    art: PORTAL_SEMANTIC_MEDIA.mechanics?.art || '/assets/portal-covers/cover-mechanics.webp',
  },
]

export default function PortalTwo({ onNavigate }: Props) {
  const [activeStageId, setActiveStageId] = useState<JourneyStage['id']>('early')
  const [activeRegionId, setActiveRegionId] = useState<string>('giran')
  const [videoPaused, setVideoPaused] = useState(false)
  const videoRef = useRef<HTMLVideoElement | null>(null)

  const activeStage = JOURNEY_STAGES.find((s) => s.id === activeStageId) ?? JOURNEY_STAGES[0]
  const activeRegion = ADEN_REGIONS.find((r) => r.id === activeRegionId) ?? ADEN_REGIONS[0]

  return (
    <div className="p2-journey-shell" data-testid="portal-two-journey">
      {/* 1. Cinema Ultrawide Header (1920x620 silent trailer) + Quick Command Bar */}
      <section className="p2-cinema-block" aria-label="Apresentação KAOS WIKI">
        <div className="p2-video-stage">
          <video
            ref={videoRef}
            className="p2-video-el"
            src="/assets/media/kaos-wiki-portal-trailer.mp4"
            poster="/assets/media/kaos-wiki-portal-poster.jpg"
            autoPlay
            loop
            muted
            playsInline
            preload="metadata"
          />
          <button
            type="button"
            className="p2-video-toggle"
            aria-label={videoPaused ? 'Reproduzir vídeo' : 'Pausar vídeo'}
            onClick={() => {
              const v = videoRef.current
              if (!v) return
              if (v.paused) {
                v.play().catch(() => {})
                setVideoPaused(false)
              } else {
                v.pause()
                setVideoPaused(true)
              }
            }}
          >
            {videoPaused ? '▶ Reproduzir' : '⏸ Pausar'}
          </button>
        </div>

        <nav className="p2-command-strip" aria-label="Acesso rápido às ferramentas C6">
          {QUICK_BAR.map((item) => (
            <button
              key={item.route}
              type="button"
              className="p2-cmd-pill"
              onClick={() => onNavigate(item.route)}
            >
              <ItemIcon entityKind="item" canonicalId={item.iconId} iconKey={item.iconKey} name={item.label} size={28} decorative />
              <span>
                <strong>{item.label}</strong>
                <small>{item.sub}</small>
              </span>
            </button>
          ))}
        </nav>
      </section>

      {/* 2. Trilha de Jornada em Aden (Lv. 1-20 -> Lv. 20-60 -> Lv. 61-80 Endgame) */}
      <section className="p2-section p2-journey-section" aria-labelledby="p2-journey-heading">
        <header className="p2-sec-head">
          <div>
            <span className="p2-eyebrow">TRILHA DE PROGRESSÃO · INTERLUDE C6</span>
            <h2 id="p2-journey-heading">Sua Jornada em Aden, do Nível 1 ao Endgame</h2>
          </div>
          <div className="p2-stage-tabs" role="tablist" aria-label="Fases da jornada">
            {JOURNEY_STAGES.map((st, idx) => {
              const active = st.id === activeStage.id
              return (
                <button
                  key={st.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`p2-stage-tab is-${st.accent} ${active ? 'is-active' : ''}`}
                  onClick={() => setActiveStageId(st.id)}
                >
                  <span className="p2-stage-step">0{idx + 1}</span>
                  <span>
                    <strong>{st.range}</strong>
                    <small>{st.badge.split('·')[1]?.trim() ?? st.badge}</small>
                  </span>
                </button>
              )
            })}
          </div>
        </header>

        <div className={`p2-stage-panel is-${activeStage.accent}`}>
          <div className="p2-stage-hero">
            <img
              className="p2-stage-backdrop"
              src={resolveLocationBackdrop(activeStage.locationName)?.optimizedPath ?? '/assets/portal-covers/cover-quests.webp'}
              alt=""
              aria-hidden="true"
            />
            <div className="p2-stage-scrim" />
            <div className="p2-stage-hero-copy">
              <span className="p2-stage-badge">{activeStage.badge} · {activeStage.range}</span>
              <h3>{activeStage.title}</h3>
              <p>{activeStage.subtitle}</p>
              <div className="p2-stage-actions">
                {activeStage.quickRoutes.map((qr) => (
                  <button key={qr.label} type="button" className="p2-stage-cta" onClick={() => onNavigate(qr.route)}>
                    {qr.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="p2-stage-cards">
            {activeStage.highlights.map((card) => (
              <button
                key={card.title}
                type="button"
                className="p2-highlight-card"
                onClick={() => onNavigate(card.route)}
              >
                <div className="p2-hl-top">
                  <span className="p2-hl-icon">
                    <ItemIcon entityKind="item" canonicalId={card.iconId} iconKey={card.iconKey} name={card.title} size={36} decorative />
                  </span>
                  <div className="p2-hl-titles">
                    <strong>{card.title}</strong>
                    <small>{card.meta}</small>
                  </div>
                </div>
                <p>{card.desc}</p>
                <span className="p2-hl-arrow">Explorar →</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Atlas Vivo de Regiões de Aden */}
      <section className="p2-section p2-regions-section" aria-labelledby="p2-regions-heading">
        <header className="p2-sec-head">
          <div>
            <span className="p2-eyebrow">ATLAS CARTOGRÁFICO DE ADEN</span>
            <h2 id="p2-regions-heading">Regiões Icônicas do Interlude C6</h2>
          </div>
          <button type="button" className="p2-outline-btn" onClick={() => onNavigate('/map')}>
            Abrir Mapa Interativo Completo →
          </button>
        </header>

        <div className="p2-regions-layout">
          <div className="p2-region-list" role="tablist" aria-label="Regiões de Aden">
            {ADEN_REGIONS.map((reg) => {
              const active = reg.id === activeRegion.id
              return (
                <button
                  key={reg.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`p2-region-item ${active ? 'is-active' : ''}`}
                  onClick={() => setActiveRegionId(reg.id)}
                >
                  <strong>{reg.name}</strong>
                  <small>{reg.tag} · {reg.level}</small>
                </button>
              )
            })}
          </div>

          <div className="p2-region-viewer">
            <img
              className="p2-region-backdrop"
              src={resolveLocationBackdrop(activeRegion.name)?.optimizedPath ?? '/assets/portal-covers/cover-quests.webp'}
              alt=""
              aria-hidden="true"
            />
            <div className="p2-region-scrim" />
            <div className="p2-region-overlay">
              <span className="p2-region-chip">{activeRegion.level} · {activeRegion.tag}</span>
              <h3>{activeRegion.name}</h3>
              <p>{activeRegion.desc}</p>
              <div className="p2-region-btns">
                <button type="button" className="p2-gold-btn" onClick={() => onNavigate(activeRegion.route)}>
                  {activeRegion.cta} →
                </button>
                <button type="button" className="p2-ghost-btn" onClick={() => onNavigate('/map')}>
                  Ver no Mapa de Aden
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Arsenal & Ferramentas Interativas */}
      <section className="p2-section" aria-labelledby="p2-arsenal-heading">
        <header className="p2-sec-head">
          <div>
            <span className="p2-eyebrow">ECOSSISTEMA KAOS WIKI</span>
            <h2 id="p2-arsenal-heading">Database &amp; Ferramentas em Destaque</h2>
          </div>
        </header>

        <div className="p2-arsenal-grid">
          {ARSENAL_CARDS.map((card) => (
            <button key={card.id} type="button" className="p2-arsenal-card" onClick={() => onNavigate(card.route)}>
              <div className="p2-arsenal-media">
                <img src={card.art} alt="" aria-hidden="true" loading="lazy" decoding="async" />
              </div>
              <div className="p2-arsenal-body">
                <span>{card.eyebrow}</span>
                <h3>{card.title}</h3>
                <p>{card.desc}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 5. Comunidade & Servidores Interlude C6 */}
      <section className="p2-community-strip" aria-label="Servidores e Comunidade">
        <div className="p2-comm-card">
          <div>
            <span className="p2-eyebrow">SERVIDORES INTERLUDE C6</span>
            <h3>Diretório de Servidores</h3>
            <p>Encontre servidores Interlude ativos com rates, datas de abertura e detalhes verificados.</p>
          </div>
          <button type="button" className="p2-gold-btn" onClick={() => onNavigate('/servers')}>
            Explorar Servidores →
          </button>
        </div>
        <div className="p2-comm-card">
          <div>
            <span className="p2-eyebrow">COMUNIDADE KAOS</span>
            <h3>Feed &amp; Contribuições</h3>
            <p>Acompanhe atualizações da Wiki, melhorias de dados C6 e novidades da comunidade de Aden.</p>
          </div>
          <button type="button" className="p2-outline-btn" onClick={() => onNavigate('/community')}>
            Abrir Comunidade →
          </button>
        </div>
      </section>
    </div>
  )
}
