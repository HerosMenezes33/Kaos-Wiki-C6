import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { ItemIcon } from './visual/KaosVisualKit'
import { resolveShortLang, type ShortLang } from '../lib/heroAndPortalI18n'
import { useI18n } from '../lib/i18nContext'

export type ContextualShowcaseType = 'quest' | 'guide' | 'mechanic' | 'tool' | 'equipment' | 'location'

export type ContextualShowcaseTone =
  | 'blue'
  | 'purple'
  | 'gold'
  | 'teal'
  | 'orange'
  | 'green'
  | 'pink'
  | 'cyan'
  | 'red'
  | 'silver'

export interface ContextualShowcaseResource {
  entityKind?: 'item' | 'recipe' | 'skill'
  canonicalId: number
  name: string
  iconKey?: string | null
}

export interface ContextualShowcaseItem {
  id: string | number
  type: ContextualShowcaseType
  tone: ContextualShowcaseTone
  route: string
  title: Record<ShortLang, string> | string
  category: Record<ShortLang, string> | string
  meta?: Record<ShortLang, string> | string
  npcLabel?: string
  description: Record<ShortLang, string> | string
  backgroundSrc: string
  backgroundPosition?: string
  ctaLabel?: Record<ShortLang, string> | string
  ctaIcon?: ContextualShowcaseResource
  resources?: ContextualShowcaseResource[]
}

export interface ContextualShowcaseProps {
  items: ContextualShowcaseItem[]
  onNavigate: (to: string) => void
  heading?: Record<ShortLang, string> | string
  titleAs?: 'h2' | 'h3'
  ariaLabel?: string
  autoRotateMs?: number
  className?: string
  testId?: string
}

const DEFAULT_HEADING: Record<ShortLang, string> = {
  pt: 'Conteúdos Relacionados',
  en: 'Related Content',
  ru: 'Связанные материалы',
  es: 'Contenido Relacionado',
}

const DEFAULT_CTA_BY_TYPE: Record<ContextualShowcaseType, Record<ShortLang, string>> = {
  quest: { pt: 'Ver quest', en: 'View quest', ru: 'Открыть квест', es: 'Ver quest' },
  guide: { pt: 'Abrir guia completo', en: 'Open full guide', ru: 'Открыть гайд', es: 'Abrir guía completa' },
  mechanic: { pt: 'Consultar mecânica', en: 'Inspect mechanic', ru: 'Изучить механику', es: 'Consultar mecánica' },
  tool: { pt: 'Abrir ferramenta', en: 'Open tool', ru: 'Открыть инструмент', es: 'Abrir herramienta' },
  equipment: { pt: 'Consultar equipamentos', en: 'Browse equipment', ru: 'Смотреть экипировку', es: 'Consultar equipo' },
  location: { pt: 'Saiba mais', en: 'Learn more', ru: 'Подробнее', es: 'Saber más' },
}

const NAV_COPY: Record<
  ShortLang,
  { prev: string; next: string; pause: string; play: string; pausedTag: string; resources: string }
> = {
  pt: {
    prev: 'Conteúdo anterior',
    next: 'Próximo conteúdo',
    pause: 'Pausar reprodução automática',
    play: 'Retomar reprodução automática',
    pausedTag: 'Pausado',
    resources: 'Recursos relacionados',
  },
  en: {
    prev: 'Previous item',
    next: 'Next item',
    pause: 'Pause auto-play',
    play: 'Resume auto-play',
    pausedTag: 'Paused',
    resources: 'Related resources',
  },
  ru: {
    prev: 'Предыдущий материал',
    next: 'Следующий материал',
    pause: 'Пауза автопрокрутки',
    play: 'Продолжить автопрокрутку',
    pausedTag: 'Пауза',
    resources: 'Связанные ресурсы',
  },
  es: {
    prev: 'Contenido anterior',
    next: 'Siguiente contenido',
    pause: 'Pausar reproducción automática',
    play: 'Reanudar reproducción automática',
    pausedTag: 'Pausado',
    resources: 'Recursos relacionados',
  },
}

function pickLocalized(val: Record<ShortLang, string> | string | undefined, lang: ShortLang): string {
  if (!val) return ''
  if (typeof val === 'string') return val
  return val[lang] || val.pt || val.en || ''
}

function normalizeVerticalFocal(pos?: string): string {
  if (!pos) return 'center 22%'
  const parts = pos.trim().split(/\s+/)
  if (parts.length === 2 && /^\d+%$/.test(parts[0]) && Number.parseInt(parts[0], 10) >= 65) {
    return `center ${parts[1]}`
  }
  return pos
}

/**
 * KAOS Design System — ContextualShowcase (Global 40/60 Glassmorphism Hero Carousel)
 * Unified editorial showcase shared across /sets, /special-abilities, /quests, and all modules:
 * - Full-bleed continuous artwork: vivid upper 40% showcase transitioning seamlessly into translucent 60% Glassmorphism content
 * - Dynamic per-slide semantic palette synced with CategoryFilterCard tokens
 * - 12-second looping autoplay synchronized via rAF with a compact horizontal segmented progress bar
 * - Auto-pauses on hover, focus, hidden tab, or prefers-reduced-motion; includes manual Pause/Play toggle
 * - Preloads next slide image ahead of transitions to eliminate flicker
 * - Single unified bottom control bar (prev, segmented progress, next, pause/play, counter); hidden when items.length === 1
 */
export function ContextualShowcase({
  items,
  onNavigate,
  heading = DEFAULT_HEADING,
  titleAs: Title = 'h3',
  ariaLabel,
  autoRotateMs = 12000,
  className = '',
  testId = 'contextual-showcase',
}: ContextualShowcaseProps) {
  const { locale } = useI18n()
  const lang = resolveShortLang(locale)
  const navCopy = NAV_COPY[lang]

  const count = items?.length ?? 0
  const hasMultiple = count > 1

  const [index, setIndex] = useState(0)
  const [hoverPaused, setHoverPaused] = useState(false)
  const [focusPaused, setFocusPaused] = useState(false)
  const [tabHidden, setTabHidden] = useState(
    () => (typeof document !== 'undefined' ? document.hidden : false),
  )
  const [reducedMotion, setReducedMotion] = useState(
    () => (typeof window !== 'undefined' ? Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) : false),
  )
  const [manualPaused, setManualPaused] = useState(false)
  const [progress, setProgress] = useState(0)

  const elapsedRef = useRef(0)
  const lastFrameRef = useRef<number | null>(null)

  const safeIndex = count > 0 ? ((index % count) + count) % count : 0
  const nextIndex = count > 1 ? (safeIndex + 1) % count : 0

  // Listen to prefers-reduced-motion and Page Visibility changes
  useEffect(() => {
    if (typeof window === 'undefined') return
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!mq) return
    setReducedMotion(mq.matches)
    const onChange = (ev: MediaQueryListEvent) => setReducedMotion(ev.matches)
    mq.addEventListener?.('change', onChange)
    return () => mq.removeEventListener?.('change', onChange)
  }, [])

  useEffect(() => {
    if (typeof document === 'undefined') return
    const onVis = () => setTabHidden(document.hidden)
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  // Preload next image ahead of transition to prevent flicker
  useEffect(() => {
    if (!hasMultiple || typeof window === 'undefined') return
    const nextSlide = items[nextIndex]
    if (!nextSlide?.backgroundSrc) return
    const pre = new window.Image()
    pre.decoding = 'async'
    pre.src = nextSlide.backgroundSrc
  }, [hasMultiple, items, nextIndex])

  const resetProgress = useCallback(() => {
    elapsedRef.current = 0
    lastFrameRef.current = null
    setProgress(0)
  }, [])

  const goTo = useCallback(
    (targetIdx: number) => {
      if (count <= 1) return
      resetProgress()
      setIndex(((targetIdx % count) + count) % count)
    },
    [count, resetProgress],
  )

  const goPrev = useCallback(() => {
    if (count <= 1) return
    resetProgress()
    setIndex((prev) => (prev - 1 + count) % count)
  }, [count, resetProgress])

  const goNext = useCallback(() => {
    if (count <= 1) return
    resetProgress()
    setIndex((prev) => (prev + 1) % count)
  }, [count, resetProgress])

  const isInteractionPaused = hoverPaused || focusPaused
  const isPlaying =
    hasMultiple &&
    autoRotateMs > 0 &&
    !manualPaused &&
    !isInteractionPaused &&
    !tabHidden &&
    !reducedMotion

  // Synchronized rAF 12s autoplay & active-segment progress bar
  useEffect(() => {
    if (!isPlaying) {
      lastFrameRef.current = null
      return
    }
    let rafId = 0
    const tick = (now: number) => {
      if (lastFrameRef.current === null) {
        lastFrameRef.current = now
      }
      const dt = Math.min(250, Math.max(0, now - lastFrameRef.current))
      lastFrameRef.current = now
      elapsedRef.current += dt

      if (elapsedRef.current >= autoRotateMs) {
        elapsedRef.current = 0
        setProgress(0)
        setIndex((prev) => (prev + 1) % count)
      } else {
        setProgress(Math.min(1, elapsedRef.current / autoRotateMs))
      }
      rafId = window.requestAnimationFrame(tick)
    }
    rafId = window.requestAnimationFrame(tick)
    return () => {
      window.cancelAnimationFrame(rafId)
      lastFrameRef.current = null
    }
  }, [isPlaying, autoRotateMs, count])

  if (count === 0) return null

  const active = items[safeIndex]
  const headingText = pickLocalized(heading, lang)
  const titleText = pickLocalized(active.title, lang)
  const categoryText = pickLocalized(active.category, lang)
  const metaText = pickLocalized(active.meta, lang)
  const descText = pickLocalized(active.description, lang)
  const ctaText = pickLocalized(active.ctaLabel, lang) || DEFAULT_CTA_BY_TYPE[active.type][lang]
  const ctaIcon = active.ctaIcon ?? active.resources?.[0]

  const handleKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (!hasMultiple) return
    if (e.key === 'ArrowLeft') {
      e.preventDefault()
      goPrev()
    } else if (e.key === 'ArrowRight') {
      e.preventDefault()
      goNext()
    }
  }

  return (
    <section
      className={`kaos-cxs-shell tone-${active.tone} ${className}`.trim()}
      aria-roledescription="carousel"
      aria-label={ariaLabel || headingText}
      data-testid={testId}
      data-showcase-tone={active.tone}
      data-showcase-type={active.type}
      data-active-index={safeIndex}
      data-autoplay-ms={autoRotateMs}
      data-playing={isPlaying ? 'true' : 'false'}
      data-manual-paused={manualPaused ? 'true' : 'false'}
      tabIndex={hasMultiple ? 0 : undefined}
      onMouseEnter={() => setHoverPaused(true)}
      onMouseLeave={() => setHoverPaused(false)}
      onFocusCapture={(e) => {
        if (e.target instanceof HTMLElement && e.target.matches(':focus-visible')) {
          setFocusPaused(true)
        }
      }}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setFocusPaused(false)
        }
      }}
      onKeyDown={handleKeyDown}
    >
      {/* Full-bleed continuous crossfade artwork layer (100% height; vivid top 40% + translucent Glassmorphism bottom 60%) */}
      <div className="kaos-cxs-bg-layer" aria-hidden="true">
        {items.map((slide, idx) => (
          <img
            key={slide.id}
            src={slide.backgroundSrc}
            alt=""
            className={`kaos-cxs-bg-img ${idx === safeIndex ? 'is-active' : ''}`}
            style={{ objectPosition: normalizeVerticalFocal(slide.backgroundPosition) }}
            loading={idx === safeIndex || idx === nextIndex ? 'eager' : 'lazy'}
            decoding="async"
          />
        ))}
        <div className="kaos-cxs-glass-curtain" />
        <div className="kaos-cxs-scrim" />
      </div>

      {/* Integrated 40% Vivid Visual Zone / 60% Translucent Content Zone */}
      <div className="kaos-cxs-inner">
        {/* 1 & 2. Section eyebrow floating delicately over the vivid upper 40% artwork */}
        <header className="kaos-cxs-top-zone">
          <span className="kaos-cxs-eyebrow">{headingText}</span>
          {hasMultiple && manualPaused && (
            <span className="kaos-cxs-paused-pill">{navCopy.pausedTag}</span>
          )}
        </header>

        {/* 3–8. Lower 60% translucent Glassmorphism reading & navigation zone */}
        <div className="kaos-cxs-bottom-zone">
          <div key={active.id} className="kaos-cxs-stage">
            <div className="kaos-cxs-meta">
              <span className="kaos-cxs-cat-pill">{categoryText}</span>
              {metaText && <span className="kaos-cxs-meta-pill">{metaText}</span>}
              {active.npcLabel && <span className="kaos-cxs-npc">{active.npcLabel}</span>}
            </div>

            <Title className="kaos-cxs-title">{titleText}</Title>
            <p className="kaos-cxs-desc">{descText}</p>

            {active.resources && active.resources.length > 0 && (
              <div className="kaos-cxs-resources" aria-label={navCopy.resources}>
                {active.resources.slice(0, 3).map((res) => (
                  <span key={`${res.canonicalId}:${res.name}`} className="kaos-cxs-res-chip" title={res.name}>
                    <ItemIcon
                      entityKind={res.entityKind ?? 'item'}
                      canonicalId={res.canonicalId}
                      iconKey={res.iconKey}
                      name={res.name}
                      size={18}
                      decorative
                    />
                    <span>{res.name}</span>
                  </span>
                ))}
              </div>
            )}
          </div>

          <footer className="kaos-cxs-footer-stack">
            <div className="kaos-cxs-cta-row">
              <a
                href={active.route}
                className="kaos-cxs-cta"
                onClick={(e) => {
                  e.preventDefault()
                  onNavigate(active.route)
                }}
              >
                {ctaIcon && (
                  <ItemIcon
                    entityKind={ctaIcon.entityKind ?? 'item'}
                    canonicalId={ctaIcon.canonicalId}
                    iconKey={ctaIcon.iconKey}
                    name={ctaIcon.name}
                    size={18}
                    decorative
                  />
                )}
                <span>{ctaText}</span>
                <span className="kaos-cxs-cta-arrow" aria-hidden="true">→</span>
              </a>
            </div>

            {hasMultiple && (
              <div className="kaos-cxs-nav-bar" data-testid="kaos-cxs-nav-bar">
                <button
                  type="button"
                  className="kaos-cxs-nav-btn"
                  aria-label={navCopy.prev}
                  data-action="prev"
                  onClick={goPrev}
                >
                  ‹
                </button>

                <div className="kaos-cxs-segments" role="tablist" aria-label={headingText}>
                  {items.map((slide, idx) => {
                    const isPast = idx < safeIndex
                    const isActive = idx === safeIndex
                    const fillScale = isPast ? 1 : isActive ? (reducedMotion ? 1 : progress) : 0
                    return (
                      <button
                        key={slide.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        aria-label={`${idx + 1}/${count}: ${pickLocalized(slide.title, lang)}`}
                        data-segment-index={idx}
                        className={`kaos-cxs-segment ${isPast ? 'is-past' : isActive ? 'is-active' : 'is-upcoming'}`}
                        onClick={() => goTo(idx)}
                      >
                        <span className="kaos-cxs-segment-track">
                          <span
                            className="kaos-cxs-segment-fill"
                            style={{ transform: `scaleX(${fillScale})` }}
                          />
                        </span>
                      </button>
                    )
                  })}
                </div>

                <button
                  type="button"
                  className="kaos-cxs-nav-btn"
                  aria-label={navCopy.next}
                  data-action="next"
                  onClick={goNext}
                >
                  ›
                </button>

                <button
                  type="button"
                  className={`kaos-cxs-nav-btn is-toggle ${manualPaused ? 'is-paused' : ''}`}
                  aria-label={manualPaused ? navCopy.play : navCopy.pause}
                  aria-pressed={manualPaused}
                  data-action="toggle-pause"
                  onClick={() => setManualPaused((p) => !p)}
                >
                  {manualPaused ? (
                    <svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true" fill="currentColor">
                      <path d="M3 2.2v7.6L9.8 6 3 2.2z" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true" fill="currentColor">
                      <rect x="2.5" y="2.2" width="2.4" height="7.6" rx="0.6" />
                      <rect x="7.1" y="2.2" width="2.4" height="7.6" rx="0.6" />
                    </svg>
                  )}
                </button>

                <span className="kaos-cxs-counter" aria-live="polite">
                  {safeIndex + 1}/{count}
                </span>
              </div>
            )}
          </footer>
        </div>
      </div>
    </section>
  )
}

/**
 * Verified Interlude C6 Contextual Showcase items for /sets (Armor Sets & Boss Jewelry).
 * Every single route is verified against src/data/mechanics.json & quests-reconciled.json.
 */
export const ARMOR_SETS_SHOWCASE_ITEMS: ContextualShowcaseItem[] = [
  {
    id: 'sets-enchant',
    type: 'mechanic',
    tone: 'gold',
    route: '/mechanics/enchant',
    category: { pt: 'Enchant & Bônus +6', en: 'Enchant & +6 Bonus', ru: 'Заточка и бонус +6', es: 'Enchant y Bono +6' },
    meta: { pt: 'Armor & Weapon C6', en: 'Armor & Weapon C6', ru: 'Броня и оружие C6', es: 'Armadura y Arma C6' },
    title: {
      pt: 'Encantamento de Armaduras, Armas & Bônus +6',
      en: 'Armor & Weapon Enchanting + Set +6 Bonuses',
      ru: 'Заточка брони, оружия и бонусы сетов +6',
      es: 'Encantamiento de Armaduras, Armas y Bonos +6',
    },
    description: {
      pt: 'Taxas reais do Interlude C6, limite seguro (+3/+4), brilho progressivo e atributos extras ao encantar o set completo para +6.',
      en: 'Verified Interlude C6 enchant rates, safe limits (+3/+4), glow tiers, and bonus stats unlocked when enchanting full sets to +6.',
      ru: 'Реальные шансы заточки Interlude C6, безопасный предел (+3/+4) и дополнительные бонусы полного сета на +6.',
      es: 'Tasas reales de Interlude C6, límite seguro (+3/+4) y atributos adicionales al encantar el set completo a +6.',
    },
    backgroundSrc: '/assets/mechanics-covers/enchant-9c6c3f3a.webp',
    backgroundPosition: '76% 34%',
    resources: [
      { canonicalId: 960, name: 'Enchant Armor (S)', iconKey: 'etc_scroll_of_enchant_armor_i05.png' },
      { canonicalId: 959, name: 'Enchant Weapon (S)', iconKey: 'etc_scroll_of_enchant_weapon_i05.png' },
    ],
  },
  {
    id: 'sets-unseal',
    type: 'guide',
    tone: 'purple',
    route: '/mechanics/sealed-armor-a-s',
    category: { pt: 'Remoção de Selos', en: 'Unsealing Armor', ru: 'Распечатка брони', es: 'Quitar Sellos' },
    meta: { pt: 'A / S-Grade · Mammon', en: 'A / S-Grade · Mammon', ru: 'A / S-ранг · Маммон', es: 'A / S-Grade · Mammon' },
    title: {
      pt: 'Remoção de Selos (Unseal) A/S-Grade & Luvas/Botas B',
      en: 'Unsealing A/S-Grade Sets & B-Grade Gloves/Boots',
      ru: 'Распечатка сетов A/S-ранга и перчаток/ботинок B',
      es: 'Desellar Sets A/S-Grade y Guantes/Botas B',
    },
    description: {
      pt: 'Como remover selos no Blacksmith of Mammon com Ancient Adena para liberar Heavy, Light ou Robe e ativar os bônus de conjunto.',
      en: 'How to unseal armor pieces at the Blacksmith of Mammon using Ancient Adena to unlock Heavy, Light, or Robe set bonuses.',
      ru: 'Как распечатать части брони у Кузнеца Маммона за Ancient Adena и активировать бонусы сета.',
      es: 'Cómo quitar sellos en Blacksmith of Mammon con Ancient Adena para activar los bonos de set.',
    },
    backgroundSrc: '/assets/mechanics-covers/sealed-armor-a-s-c71b9d07.webp',
    backgroundPosition: '74% 28%',
    resources: [
      { canonicalId: 5575, name: 'Ancient Adena', iconKey: 'etc_ancient_adena_i00.png' },
      { canonicalId: 6674, name: 'Sealed Imperial Crusader', iconKey: 'armor_t88_u_i02.png' },
    ],
  },
  {
    id: 'sets-augmentation',
    type: 'mechanic',
    tone: 'cyan',
    route: '/mechanics/augmentation',
    category: { pt: 'Augmentation C6', en: 'Augmentation C6', ru: 'Аугментация C6', es: 'Augmentation C6' },
    meta: { pt: 'Life Stones Lv. 46–76', en: 'Life Stones Lv. 46–76', ru: 'Life Stones ур. 46–76', es: 'Life Stones Nv. 46–76' },
    title: {
      pt: 'Weapon Augmentation — Life Stones & Skills de Augment',
      en: 'Weapon Augmentation — Life Stones & Augment Skills',
      ru: 'Аугментация оружия — Life Stones и умения ЛС',
      es: 'Weapon Augmentation — Life Stones y Skills',
    },
    description: {
      pt: 'Diferenças entre Normal, Mid, High e Top-Grade Life Stones, custos em Gemstones e lista de skills ativas, passivas e de chance.',
      en: 'Differences between Normal, Mid, High, and Top-Grade Life Stones, Gemstone costs, and active, passive, and chance skills.',
      ru: 'Отличия Normal, Mid, High и Top Life Stones, затраты на гемы и активные/пассивные умения.',
      es: 'Diferencias entre Life Stones Normal a Top-Grade, costos en Gemstones y habilidades activas/pasivas.',
    },
    backgroundSrc: '/assets/hero-banners/hero-special-abilities.webp',
    backgroundPosition: '72% 20%',
    resources: [
      { canonicalId: 8762, name: 'Top Life Stone Lv.76', iconKey: 'etc_mineral_unique_i03.png' },
      { canonicalId: 2132, name: 'Gemstone B', iconKey: 'etc_crystal_ball_blue_i00.png' },
    ],
  },
  {
    id: 'sets-boss-jewelry',
    type: 'equipment',
    tone: 'orange',
    route: '/mechanics/epic-jewerly',
    category: { pt: 'Boss Jewelry C6', en: 'Boss Jewelry C6', ru: 'Эпик-бижутерия C6', es: 'Boss Jewelry C6' },
    meta: { pt: '8 Joias Épicas', en: '8 Epic Jewels', ru: '8 эпических украшений', es: '8 Joyas Épicas' },
    title: {
      pt: 'Joias Épicas de Grand Bosses — Bônus & Resistências',
      en: 'Grand Boss Epic Jewelry — Stats & Resistances',
      ru: 'Эпическая бижутерия Grand Bosses — статы и резисты',
      es: 'Joyas Épicas de Grand Bosses — Bonos y Resistencias',
    },
    description: {
      pt: 'Valakas, Antharas, Baium, Zaken, Queen Ant, Frintezza, Orfen e Core: efeitos reais em PvP, M.Def e locais de drop.',
      en: 'Valakas, Antharas, Baium, Zaken, Queen Ant, Frintezza, Orfen & Core: verified PvP effects, M.Def, and boss drops.',
      ru: 'Valakas, Antharas, Baium, Zaken, Queen Ant, Frintezza, Orfen и Core: эффекты, M.Def и дроп.',
      es: 'Valakas, Antharas, Baium, Zaken, Queen Ant, Frintezza, Orfen y Core: efectos PvP, M.Def y drops.',
    },
    backgroundSrc: '/assets/hero-banners/hero-encyclopedia-bestiary.webp',
    backgroundPosition: '74% 25%',
    resources: [
      { canonicalId: 6658, name: 'Ring of Baium', iconKey: 'accessory_ring_of_baium_i00.png' },
      { canonicalId: 6656, name: 'Earring of Antharas', iconKey: 'accessory_earring_of_antaras_i00.png' },
      { canonicalId: 6657, name: 'Necklace of Valakas', iconKey: 'accessory_necklace_of_valakas_i00.png' },
    ],
  },
  {
    id: 'sets-ancient-adena',
    type: 'guide',
    tone: 'green',
    route: '/mechanics/ancient-adena-gajd',
    category: { pt: 'Ancient Adena', en: 'Ancient Adena', ru: 'Ancient Adena', es: 'Ancient Adena' },
    meta: { pt: 'Seven Signs · Catacumbas', en: 'Seven Signs · Catacombs', ru: 'Семь Печатей · Катакомбы', es: 'Seven Signs · Catacumbas' },
    title: {
      pt: 'Ancient Adena & Merchant of Mammon — Guia Econômico',
      en: 'Ancient Adena & Merchant of Mammon — Economy Guide',
      ru: 'Ancient Adena и Торговец Маммона — гайд',
      es: 'Ancient Adena y Merchant of Mammon — Guía',
    },
    description: {
      pt: 'Como farmar Seal Stones em Catacumbas/Necrópoles, trocar por Ancient Adena e financiar Gemstones e Unseals de armaduras.',
      en: 'How to farm Seal Stones in Catacombs/Necropolises, convert to Ancient Adena, and fund Gemstones & armor unseals.',
      ru: 'Фарм камней печати в катакомбах, обмен на Ancient Adena и покупка гемов и распечаток.',
      es: 'Cómo farmear Seal Stones, convertirlas en Ancient Adena y financiar Gemstones y unseals.',
    },
    backgroundSrc: '/assets/mechanics-covers/mammon-merchant-shop-be201d49.webp',
    backgroundPosition: '75% 28%',
    resources: [
      { canonicalId: 5575, name: 'Ancient Adena', iconKey: 'etc_ancient_adena_i00.png' },
      { canonicalId: 6361, name: 'Green Seal Stone', iconKey: 'etc_wind_rune_i00.png' },
    ],
  },
  {
    id: 'sets-bonuses-guide',
    type: 'guide',
    tone: 'teal',
    route: '/mechanics/all-sets-intelude',
    category: { pt: 'Bônus dos Sets', en: 'Set Bonuses', ru: 'Бонусы сетов', es: 'Bonos de Sets' },
    meta: { pt: 'Heavy · Light · Robe', en: 'Heavy · Light · Robe', ru: 'Heavy · Light · Robe', es: 'Heavy · Light · Robe' },
    title: {
      pt: 'Guia Completo de Bônus de Armor Sets Interlude C6',
      en: 'Complete Interlude C6 Armor Set Bonuses Guide',
      ru: 'Полный справочник бонусов сетов брони Interlude C6',
      es: 'Guía Completa de Bonos de Armor Sets Interlude C6',
    },
    description: {
      pt: 'Comparativo editorial de todos os sets D, C, B, A e S-Grade com modificadores de STR/DEX/CON/INT/WIT/MEN e bônus de escudo.',
      en: 'Editorial comparison of D, C, B, A, and S-Grade sets including STR/DEX/CON/INT/WIT/MEN modifiers and shield bonuses.',
      ru: 'Сравнение всех сетов D–S ранга с модификаторами характеристик и бонусами щитов.',
      es: 'Comparativa de todos los sets D–S con modificadores de atributos y bonos de escudo.',
    },
    backgroundSrc: '/assets/hero-banners/hero-sets.webp',
    backgroundPosition: '70% 20%',
    resources: [
      { entityKind: 'skill', canonicalId: 231, name: 'Heavy Mastery', iconKey: 'skill0231.png' },
      { entityKind: 'skill', canonicalId: 227, name: 'Light Mastery', iconKey: 'skill0227.png' },
      { entityKind: 'skill', canonicalId: 234, name: 'Robe Mastery', iconKey: 'skill0234.png' },
    ],
  },
  {
    id: 'sets-quest-617',
    type: 'quest',
    tone: 'pink',
    route: '/quests/617',
    category: { pt: 'Recipes & Equipamentos', en: 'Recipes & Gear', ru: 'Рецепты и экипировка', es: 'Recipes y Equipo' },
    meta: { pt: 'Lv. 74+ · Repetível', en: 'Lv. 74+ · Repeatable', ru: 'Ур. 74+ · Повторяемый', es: 'Nv. 74+ · Repetible' },
    npcLabel: 'NPC: Vulcan (FoG)',
    title: {
      pt: 'Gather the Flames (#617) — Recipes S-Grade',
      en: 'Gather the Flames (#617) — S-Grade Recipes',
      ru: 'Gather the Flames (#617) — Рецепты S-ранга',
      es: 'Gather the Flames (#617) — Recetas S-Grade',
    },
    description: {
      pt: 'Farme Torches em Forge of the Gods para trocar por recipes S-Grade 60% com Blacksmith of Flame Vulcan e Rooney.',
      en: 'Farm Torches in Forge of the Gods to exchange for 60% S-Grade recipes with Vulcan and Blacksmith of Wind Rooney.',
      ru: 'Фармите факелы в Forge of the Gods для обмена на рецепты S-ранга 60% у Vulcan и Rooney.',
      es: 'Farmea Torches en Forge of the Gods para canjear recetas S-Grade 60% con Vulcan y Rooney.',
    },
    backgroundSrc: '/assets/hero-banners/hero-workshop.webp',
    backgroundPosition: '76% 24%',
    resources: [
      { entityKind: 'recipe', canonicalId: 6881, name: 'Recipe S-Grade (60%)', iconKey: 'etc_recipe_black_i00.png' },
    ],
  },
]

/**
 * Verified Interlude C6 Soul Crystal / Special Ability contextual items for /special-abilities.
 */
export const SPECIAL_ABILITIES_SHOWCASE_ITEMS: ContextualShowcaseItem[] = [
  {
    id: 'wsa-quest-350',
    type: 'quest',
    tone: 'gold',
    route: '/quests/350',
    category: { pt: 'Quest Soul Crystal', en: 'Soul Crystal Quest', ru: 'Квест Кристалла Души', es: 'Quest Soul Crystal' },
    meta: { pt: 'Lv. 40+ · Solo / Party', en: 'Lv. 40+ · Solo / Party', ru: 'Ур. 40+ · Соло / Пати', es: 'Nv. 40+ · Solo / Party' },
    npcLabel: 'NPC: Jurek (Giran)',
    title: {
      pt: 'Enhance Your Weapon (#350) — Soul Crystals',
      en: 'Enhance Your Weapon (#350) — Soul Crystals',
      ru: 'Enhance Your Weapon (#350) — Кристаллы Души',
      es: 'Enhance Your Weapon (#350) — Soul Crystals',
    },
    description: {
      pt: 'Obtenha e evolua Red, Green e Blue Soul Crystals (Stages 0→13) para aplicar Special Abilities em armas C, B, A e S-Grade.',
      en: 'Obtain and level Red, Green, and Blue Soul Crystals (Stages 0→13) to apply Special Abilities on C, B, A, and S-Grade weapons.',
      ru: 'Получите и прокачайте Red, Green и Blue Soul Crystal (уровни 0→13) для вставки SA в оружие C–S.',
      es: 'Obtén y evoluciona Red, Green y Blue Soul Crystals (Stages 0→13) para Special Abilities en armas C–S.',
    },
    backgroundSrc: '/assets/hero-banners/hero-special-abilities.webp',
    backgroundPosition: '74% 20%',
    resources: [
      { canonicalId: 4629, name: 'Red Soul Crystal', iconKey: 'etc_crystal_red_i00.png' },
      { canonicalId: 4640, name: 'Green Soul Crystal', iconKey: 'etc_crystal_green_i00.png' },
      { canonicalId: 4651, name: 'Blue Soul Crystal', iconKey: 'etc_crystal_blue_i00.png' },
    ],
  },
  {
    id: 'wsa-sc-mechanics',
    type: 'mechanic',
    tone: 'purple',
    route: '/mechanics/soul-crystal-mechanics',
    category: { pt: 'Mecânica de Evolução', en: 'Leveling Mechanics', ru: 'Механика прокачки СА', es: 'Mecánica de Evolución' },
    meta: { pt: 'Stages 1→13 · Bosses', en: 'Stages 1→13 · Bosses', ru: 'Уровни 1→13 · Боссы', es: 'Stages 1→13 · Bosses' },
    title: {
      pt: 'Evolução de Soul Crystals — Bosses, Chances & Regras',
      en: 'Soul Crystal Leveling — Bosses, Rates & Rules',
      ru: 'Прокачка Soul Crystal — боссы, шансы и правила',
      es: 'Evolución de Soul Crystals — Bosses, Tasas y Reglas',
    },
    description: {
      pt: 'Lista exata de monstros e Raid Bosses que evoluem cada Stage (incluindo Anakazel, Ember, Baium, Antharas e Valakas) sem quebrar o cristal.',
      en: 'Exact monsters and Raid Bosses that level each Stage (Anakazel, Ember, Baium, Antharas, Valakas) plus break-chance rules.',
      ru: 'Точный список монстров и боссов для каждого уровня СА (Anakazel, Ember, Baium, Antharas, Valakas).',
      es: 'Lista exacta de monstruos y Raid Bosses por Stage (Anakazel, Ember, Baium, Antharas, Valakas).',
    },
    backgroundSrc: '/assets/hero-banners/hero-encyclopedia-items.webp',
    backgroundPosition: '72% 36%',
    resources: [
      { canonicalId: 5908, name: 'Red Stage 13', iconKey: 'etc_crystal_red_i00.png' },
      { canonicalId: 5911, name: 'Green Stage 13', iconKey: 'etc_crystal_green_i00.png' },
      { canonicalId: 5914, name: 'Blue Stage 13', iconKey: 'etc_crystal_blue_i00.png' },
    ],
  },
  {
    id: 'wsa-sc-planner',
    type: 'tool',
    tone: 'cyan',
    route: '/craft/soul-crystal',
    category: { pt: 'Ferramenta C6', en: 'C6 Planner Tool', ru: 'Инструмент C6', es: 'Herramienta C6' },
    meta: { pt: 'Stage 0→13 Interativo', en: 'Interactive Stage 0→13', ru: 'Интерактивно 0→13', es: 'Interactivo 0→13' },
    title: {
      pt: 'Soul Crystal Planner — Rota de Evolução & Gemstones',
      en: 'Soul Crystal Planner — Upgrade Route & Gemstones',
      ru: 'Калькулятор прокачки СА и стоимости гемов',
      es: 'Soul Crystal Planner — Ruta y Gemstones',
    },
    description: {
      pt: 'Planeje passo a passo o Stage necessário da sua arma, calcule Gemstones C/B/A/S e encontre o melhor boss para evoluir.',
      en: 'Plan the exact Stage required for your weapon, calculate C/B/A/S Gemstones, and locate the best leveling boss.',
      ru: 'Спланируйте нужный уровень СА для оружия, рассчитайте гемы C/B/A/S и найдите боссов.',
      es: 'Planifica el Stage exacto para tu arma, calcula Gemstones C/B/A/S y ubica el mejor boss.',
    },
    backgroundSrc: '/assets/mechanics-covers/mammon-weapon-upgrade-4e9357c2.webp',
    backgroundPosition: '72% 22%',
    resources: [
      { canonicalId: 2134, name: 'Gemstone S', iconKey: 'etc_crystal_ball_gold_i00.png' },
      { canonicalId: 2133, name: 'Gemstone A', iconKey: 'etc_crystal_ball_silver_i00.png' },
    ],
  },
  {
    id: 'wsa-mammon-guide',
    type: 'guide',
    tone: 'orange',
    route: '/mechanics/mammon-weapon-upgrade',
    category: { pt: 'Blacksmith of Mammon', en: 'Blacksmith of Mammon', ru: 'Кузнец Маммона', es: 'Blacksmith of Mammon' },
    meta: { pt: 'Aplicação SA A/S', en: 'A/S SA Application', ru: 'Вставка SA A/S', es: 'Aplicación SA A/S' },
    title: {
      pt: 'Aplicação de SA, Upgrade & Troca no Blacksmith of Mammon',
      en: 'SA Application, Weapon Upgrade & Exchange at Mammon',
      ru: 'Вставка SA, улучшение и обмен оружия у Маммона',
      es: 'Aplicación de SA, Upgrade y Cambio en Mammon',
    },
    description: {
      pt: 'Onde aplicar SA em armas C/B (ferreiros das cidades) vs A/S-Grade (Blacksmith of Mammon) e custos em Ancient Adena.',
      en: 'Where to insert SA on C/B weapons (town blacksmiths) vs A/S-Grade (Blacksmith of Mammon) and Ancient Adena costs.',
      ru: 'Где вставить SA в оружие C/B (кузнецы городов) и A/S (Кузнец Маммона) и стоимость в AA.',
      es: 'Dónde aplicar SA en armas C/B (herreros) vs A/S-Grade (Blacksmith of Mammon) y costos en AA.',
    },
    backgroundSrc: '/assets/mechanics-covers/mammon-weapon-exchange-e8f548b0.webp',
    backgroundPosition: '75% 24%',
    resources: [
      { canonicalId: 5575, name: 'Ancient Adena', iconKey: 'etc_ancient_adena_i00.png' },
      { canonicalId: 2133, name: 'Gemstone A', iconKey: 'etc_crystal_ball_silver_i00.png' },
    ],
  },
]

/**
 * Verified Interlude C6 Luxury Shop contextual items for /luxury (Giran Luxury Shop).
 * Covers Luxury Shop trade, Crystallization, C/D Crystals, Economy, Enchant risks, Soul Crystals & Adena quests.
 * Every route & local asset is verified against src/data/mechanics.json & public/assets/.
 */
export const LUXURY_SHOP_SHOWCASE_ITEMS: ContextualShowcaseItem[] = [
  {
    id: 'lux-traders-guide',
    type: 'equipment',
    tone: 'gold',
    route: '/encyclopedia?tab=weapons&grade=C',
    category: { pt: 'Luxury Shop · Giran', en: 'Luxury Shop · Giran', ru: 'Luxury Shop · Гиран', es: 'Luxury Shop · Giran' },
    meta: { pt: 'Galladucci & Alexandria', en: 'Galladucci & Alexandria', ru: 'Galladucci и Alexandria', es: 'Galladucci y Alexandria' },
    title: {
      pt: 'Equipamentos C & B-Grade — Comerciantes de Giran',
      en: 'C & B-Grade Gear — Giran Luxury Traders',
      ru: 'Экипировка C и B-ранга — Торговцы Гирана',
      es: 'Equipos C y B-Grade — Comerciantes de Giran',
    },
    description: {
      pt: 'Compare armas, armaduras e joias vendidas por Trader Galladucci e Trader Alexandria usando Cristais C e D oficiais do Interlude C6.',
      en: 'Compare weapons, armor, and jewelry sold by Trader Galladucci & Alexandria using official Interlude C6 C/D Crystals.',
      ru: 'Сравните оружие, броню и бижутерию у Galladucci и Alexandria за кристаллы C и D Interlude C6.',
      es: 'Compara armas, armaduras y joyas de Galladucci y Alexandria con Cristales C y D de Interlude C6.',
    },
    backgroundSrc: '/assets/hero-banners/hero-luxury.webp',
    backgroundPosition: 'center 22%',
    resources: [
      { canonicalId: 1459, name: 'Crystal: C-Grade', iconKey: 'etc_crystal_green_i00.png' },
      { canonicalId: 1458, name: 'Crystal: D-Grade', iconKey: 'etc_crystal_blue_i00.png' },
    ],
  },
  {
    id: 'lux-crystallization-workshop',
    type: 'tool',
    tone: 'blue',
    route: '/workshop',
    category: { pt: 'Cristalização & Craft', en: 'Crystallization & Craft', ru: 'Кристаллизация и крафт', es: 'Cristalización y Craft' },
    meta: { pt: 'Cristais B / C / D', en: 'B / C / D Crystals', ru: 'Кристаллы B / C / D', es: 'Cristales B / C / D' },
    title: {
      pt: 'Cristalização de Equipamentos & Planejador de Cristais',
      en: 'Equipment Crystallization & Crystal Yield Planner',
      ru: 'Кристаллизация вещей и расчёт выхода кристаллов',
      es: 'Cristalización de Equipos y Planificador de Cristales',
    },
    description: {
      pt: 'Avalie quanto cada item retorna em Cristais D, C ou B no Warsmith e calcule se vale mais fabricar, comprar ou cristalizar.',
      en: 'Evaluate exact D, C, or B Crystal yields on a Warsmith and decide whether crafting, buying, or crystallizing pays more.',
      ru: 'Узнайте точный выход кристаллов D/C/B у кузнеца и сравните выгоду крафта и покупки.',
      es: 'Evalúa el retorno exacto en Cristales D, C o B y compara si conviene fabricar, comprar o cristalizar.',
    },
    backgroundSrc: '/assets/hero-banners/hero-workshop.webp',
    backgroundPosition: 'center 24%',
    resources: [
      { canonicalId: 1460, name: 'Crystal: B-Grade', iconKey: 'etc_crystal_red_i00.png' },
      { canonicalId: 1459, name: 'Crystal: C-Grade', iconKey: 'etc_crystal_green_i00.png' },
      { canonicalId: 1458, name: 'Crystal: D-Grade', iconKey: 'etc_crystal_blue_i00.png' },
    ],
  },
  {
    id: 'lux-enchant-risk',
    type: 'mechanic',
    tone: 'orange',
    route: '/mechanics/enchant',
    category: { pt: 'Enchant & Cristalização', en: 'Enchant & Crystal Break', ru: 'Заточка и слом на кристаллы', es: 'Enchant y Cristalización' },
    meta: { pt: 'Seguro +3/+4 · Quebra C6', en: 'Safe +3/+4 · C6 Break', ru: 'Безопасно +3/+4', es: 'Seguro +3/+4' },
    title: {
      pt: 'Encantamento de Equipamentos & Risco de Cristalização',
      en: 'Equipment Enchanting & Crystallization Risk Rates',
      ru: 'Заточка экипировки и риски слома на кристаллы',
      es: 'Encantamiento de Equipo y Riesgo de Cristalización',
    },
    description: {
      pt: 'Entenda as probabilidades reais de sucesso em armas/armaduras C e B-Grade e quantos cristais retornam em caso de falha.',
      en: 'Review real Interlude C6 enchant success rates on C/B-Grade gear and how many crystals return if an enchant fails.',
      ru: 'Реальные шансы заточки C/B экипировки и количество кристаллов, возвращаемых при неудаче.',
      es: 'Consulta tasas reales de éxito C6 en armas/armaduras C/B y cuántos cristales retornan al fallar.',
    },
    backgroundSrc: '/assets/mechanics-covers/enchant-9c6c3f3a.webp',
    backgroundPosition: 'center 28%',
    resources: [
      { canonicalId: 951, name: 'Enchant Weapon (C)', iconKey: 'etc_scroll_of_enchant_weapon_i02.png' },
      { canonicalId: 952, name: 'Enchant Armor (C)', iconKey: 'etc_scroll_of_enchant_armor_i02.png' },
    ],
  },
  {
    id: 'lux-soul-crystals',
    type: 'quest',
    tone: 'purple',
    route: '/quests/350',
    category: { pt: 'Soul Crystals & SA', en: 'Soul Crystals & SA', ru: 'Кристаллы Души и SA', es: 'Soul Crystals y SA' },
    meta: { pt: 'Stage 0→13 · Quest #350', en: 'Stage 0→13 · Quest #350', ru: 'Ур. 0→13 · Квест #350', es: 'Stage 0→13 · Quest #350' },
    npcLabel: 'NPC: Alexandria / Jurek',
    title: {
      pt: 'Soul Crystals na Luxury Shop & Evolução (Quest #350)',
      en: 'Luxury Shop Soul Crystals & Leveling Guide (#350)',
      ru: 'Soul Crystal в Luxury Shop и прокачка (#350)',
      es: 'Soul Crystals en Luxury Shop y Evolución (#350)',
    },
    description: {
      pt: 'Adquira Soul Crystals Red, Green e Blue em Giran e evolua-os até o Stage necessário para ativar Special Abilities nas armas.',
      en: 'Acquire Red, Green, and Blue Soul Crystals in Giran and level them to unlock Special Abilities on C–S weapons.',
      ru: 'Покупайте кристаллы души в Гиране и прокачивайте их для вставки Special Abilities в оружие.',
      es: 'Adquiere Soul Crystals Red, Green y Blue en Giran y súbelos de nivel para activar Special Abilities.',
    },
    backgroundSrc: '/assets/hero-banners/hero-special-abilities.webp',
    backgroundPosition: 'center 20%',
    resources: [
      { canonicalId: 4629, name: 'Red Soul Crystal', iconKey: 'etc_crystal_red_i00.png' },
      { canonicalId: 4640, name: 'Green Soul Crystal', iconKey: 'etc_crystal_green_i00.png' },
      { canonicalId: 4651, name: 'Blue Soul Crystal', iconKey: 'etc_crystal_blue_i00.png' },
    ],
  },
  {
    id: 'lux-economy-ancient-adena',
    type: 'guide',
    tone: 'green',
    route: '/mechanics/ancient-adena-gajd',
    category: { pt: 'Economia & Ancient Adena', en: 'Economy & Ancient Adena', ru: 'Экономика и Ancient Adena', es: 'Economía y Ancient Adena' },
    meta: { pt: 'Custo-Benefício C6', en: 'C6 Cost-Benefit', ru: 'Выгода Interlude C6', es: 'Costo-Beneficio C6' },
    title: {
      pt: 'Economia de Cristais, Adena & Merchant of Mammon',
      en: 'Crystals, Adena & Merchant of Mammon Economy',
      ru: 'Экономика кристаллов, адены и Торговца Маммона',
      es: 'Economía de Cristales, Adena y Merchant of Mammon',
    },
    description: {
      pt: 'Combine farm de Catacumbas, Ancient Adena e cotações de Cristais C/D para maximizar lucro na compra e revenda em Giran.',
      en: 'Combine Catacomb Seal Stones, Ancient Adena, and C/D Crystal quotes to maximize profit when buying or reselling in Giran.',
      ru: 'Сочетайте фарм катакомб, Ancient Adena и цены кристаллов C/D для максимальной прибыли.',
      es: 'Combina Seal Stones, Ancient Adena y precios de Cristales C/D para maximizar ganancias en Giran.',
    },
    backgroundSrc: '/assets/mechanics-covers/mammon-merchant-shop-be201d49.webp',
    backgroundPosition: 'center 24%',
    resources: [
      { canonicalId: 5575, name: 'Ancient Adena', iconKey: 'etc_ancient_adena_i00.png' },
      { canonicalId: 57, name: 'Adena', iconKey: 'etc_adena_i00.png' },
    ],
  },
  {
    id: 'lux-mammon-exchange',
    type: 'guide',
    tone: 'cyan',
    route: '/mechanics/mammon-weapon-exchange',
    category: { pt: 'Comércio & Trocas', en: 'Trade & Exchanges', ru: 'Торговля и обмен', es: 'Comercio y Trocas' },
    meta: { pt: 'Upgrade C→Top C / Low B', en: 'C→Top C / Low B Upgrade', ru: 'Обмен и апгрейд C/B', es: 'Mejora C→Top C / B' },
    title: {
      pt: 'Trocas & Upgrades de Armas no Blacksmith of Mammon',
      en: 'Weapon Exchanges & Upgrades at Blacksmith of Mammon',
      ru: 'Обмен и улучшение оружия у Кузнеца Маммона',
      es: 'Intercambios y Mejoras en Blacksmith of Mammon',
    },
    description: {
      pt: 'Compre armas Top D ou Low C na Luxury Shop e evolua no Blacksmith of Mammon economizando milhões de Adena na progressão.',
      en: 'Buy Top-D or Low-C weapons at the Luxury Shop and upgrade via Blacksmith of Mammon to save millions of Adena.',
      ru: 'Покупайте оружие в Luxury Shop и улучшайте у Кузнеца Маммона с экономией миллионов адены.',
      es: 'Compra armas en Luxury Shop y mejóralas en Blacksmith of Mammon ahorrando millones de Adena.',
    },
    backgroundSrc: '/assets/mechanics-covers/mammon-weapon-exchange-e8f548b0.webp',
    backgroundPosition: 'center 22%',
    resources: [
      { canonicalId: 5575, name: 'Ancient Adena', iconKey: 'etc_ancient_adena_i00.png' },
      { canonicalId: 2131, name: 'Gemstone C', iconKey: 'etc_crystal_ball_green_i00.png' },
    ],
  },
  {
    id: 'lux-adena-quests',
    type: 'quest',
    tone: 'teal',
    route: '/quests?category=repeatable',
    category: { pt: 'Quests de Adena & Mats', en: 'Adena & Material Quests', ru: 'Квесты на адену и ресурсы', es: 'Quests de Adena y Mats' },
    meta: { pt: '182 Quests Repetíveis', en: '182 Repeatable Quests', ru: '182 повторяемых квеста', es: '182 Quests Repetibles' },
    title: {
      pt: 'Quests Repetíveis para Farm de Adena, Cristais & Materiais',
      en: 'Repeatable Quests for Adena, Crystals & Materials',
      ru: 'Повторяемые квесты для фарма адены и кристаллов',
      es: 'Quests Repetibles para Farm de Adena y Cristales',
    },
    description: {
      pt: 'Acesse as melhores quests repetíveis do Interlude C6 para levantar Adena rápida e financiar suas compras na Luxury Shop.',
      en: 'Browse the best Interlude C6 repeatable quests to farm steady Adena and fund your Luxury Shop crystal purchases.',
      ru: 'Лучшие повторяемые квесты Interlude C6 для быстрого фарма адены на покупки в Luxury Shop.',
      es: 'Explora las mejores quests repetibles C6 para farmear Adena y financiar tus compras en Luxury Shop.',
    },
    backgroundSrc: '/assets/portal-covers/cover-quests.webp?v=v13',
    backgroundPosition: 'center 24%',
    resources: [
      { canonicalId: 57, name: 'Adena', iconKey: 'etc_adena_i00.png' },
      { canonicalId: 1458, name: 'Crystal: D-Grade', iconKey: 'etc_crystal_blue_i00.png' },
    ],
  },
]
