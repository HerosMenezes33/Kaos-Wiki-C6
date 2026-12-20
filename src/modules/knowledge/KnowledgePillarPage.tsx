import { ItemIcon } from '../../components/visual/KaosVisualKit'
import { resolveShortLang, type ShortLang } from '../../lib/heroAndPortalI18n'
import { useI18n } from '../../lib/i18nContext'
import { KaosBrandOverlay, KnowledgeSectionBanner } from './KnowledgeSectionBanner'
import type { KnowledgePillarConfig, PillarSection, SectionBannerSpec } from './knowledgeTypes'
import './knowledge-pillar.css'

interface Props {
  config: KnowledgePillarConfig
  onNavigate: (to: string) => void
}

const UI_COPY: Record<
  ShortLang,
  {
    backPortal: string
    allMechanics: string
    toc: string
    relatedTitle: string
    sourceLabel: string
    otherPillars: string
  }
> = {
  pt: {
    backPortal: '← Voltar ao Portal V2',
    allMechanics: 'Ver todas as Mecânicas C6',
    toc: 'Navegação Rápida',
    relatedTitle: 'Guias & Ferramentas Relacionadas',
    sourceLabel: 'Proveniência Interlude C6',
    otherPillars: 'Conhecimento de Aden',
  },
  en: {
    backPortal: '← Back to Portal V2',
    allMechanics: 'View all C6 Mechanics',
    toc: 'Quick Navigation',
    relatedTitle: 'Related Guides & Tools',
    sourceLabel: 'Interlude C6 Provenance',
    otherPillars: 'Knowledge of Aden',
  },
  ru: {
    backPortal: '← Назад в Портал V2',
    allMechanics: 'Все механики C6',
    toc: 'Быстрая навигация',
    relatedTitle: 'Связанные гайды и инструменты',
    sourceLabel: 'Источник Interlude C6',
    otherPillars: 'Знания Адена',
  },
  es: {
    backPortal: '← Volver al Portal V2',
    allMechanics: 'Ver todas las Mecánicas C6',
    toc: 'Navegación Rápida',
    relatedTitle: 'Guías y Herramientas Relacionadas',
    sourceLabel: 'Procedencia Interlude C6',
    otherPillars: 'Conocimiento de Aden',
  },
}

const PILLAR_TABS = [
  { id: 'seven-signs', route: '/seven-signs', label: 'Seven Signs' },
  { id: 'olympiad', route: '/olympiad', label: 'Olympiad & Hero' },
  { id: 'clan-hall', route: '/clan-hall', label: 'Clan & Clan Hall' },
  { id: 'mechanics', route: '/mechanics', label: 'Mecânicas C6' },
]

export function KnowledgePillarPage({ config, onNavigate }: Props) {
  const { locale } = useI18n()
  const lang = resolveShortLang(locale)
  const ui = UI_COPY[lang]
  const heroBranded = config.heroBranded === true

  const bannersAt = (sec: PillarSection, place: SectionBannerSpec['placement']) =>
    (sec.banners ?? [])
      .filter((b) => (b.placement ?? 'top') === place)
      .map((b) => <KnowledgeSectionBanner key={b.id} spec={b} lang={lang} />)

  return (
    <article className="kp-page" data-testid={`knowledge-pillar-${config.id}`}>
      <header className={heroBranded ? 'kp-hero is-branded' : 'kp-hero'}>
        <div className="kp-hero-art-frame">
          <img
            src={config.heroImage}
            alt={heroBranded ? config.heroAlt[lang] : ''}
            aria-hidden={heroBranded ? undefined : true}
            className="kp-hero-img"
            style={config.heroFocus ? { objectPosition: config.heroFocus } : undefined}
          />
          {!heroBranded && <div className="kp-hero-scrim" aria-hidden="true" />}
          <div className="kp-hero-art-fade" aria-hidden="true" />
          {!heroBranded && (
            <div className="kp-hero-overlay">
              <KaosBrandOverlay
                title={config.title[lang]}
                description={config.heroTagline?.[lang]}
                headingLevel={1}
                size="hero"
              />
            </div>
          )}
        </div>
        <div className="kp-hero-dock">
          <div className="kp-breadcrumb">
            <button type="button" className="kp-back-btn" onClick={() => onNavigate('/')}>
              {ui.backPortal}
            </button>
            <span className="kp-chronicle-pill">{config.chronicleTag}</span>
            <span className="kp-eyebrow-inline">{config.eyebrow[lang]}</span>
          </div>
          {heroBranded && <h1 className="kp-sr-only">{config.title[lang]}</h1>}
          {/* (O16) H1 is rendered visibly in the hero overlay; only branded legacy heroes need the sr-only H1. */}
          <p className="kp-subtitle">{config.subtitle[lang]}</p>

          <div className="kp-stats-row">
            {config.stats.map((st, idx) => (
              <div key={idx} className="kp-stat-card">
                <span className="kp-stat-label">{st.label[lang]}</span>
                <strong className="kp-stat-value">{st.value}</strong>
                {st.hint && <small className="kp-stat-hint">{st.hint[lang]}</small>}
              </div>
            ))}
          </div>
        </div>
      </header>

      <nav className="kp-pillar-switcher" aria-label={ui.otherPillars}>
        {PILLAR_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={tab.id === config.id ? 'kp-tab is-active' : 'kp-tab'}
            aria-current={tab.id === config.id ? 'page' : undefined}
            onClick={() => onNavigate(tab.route)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <div className="kp-layout">
        <aside className="kp-sidebar">
          <div className="kp-toc-box">
            <span className="kp-toc-title">{ui.toc}</span>
            <ul>
              {config.sections.map((sec) => (
                <li key={sec.id}>
                  <a href={`#${sec.id}`}>{sec.title[lang]}</a>
                </li>
              ))}
              <li>
                <a href="#related-links">{ui.relatedTitle}</a>
              </li>
            </ul>
          </div>
        </aside>

        <div className="kp-main">
          {config.sections.map((sec) => (
            <section key={sec.id} id={sec.id} className="kp-section">
              {sec.bannerImage && !sec.banners && (
                <figure className="kp-section-banner">
                  <img
                    src={sec.bannerImage}
                    alt={sec.title[lang]}
                    className="kp-section-banner-img"
                    loading="lazy"
                    decoding="async"
                  />
                </figure>
              )}
              {sec.banners && <div className="kp-sbanner-top">{bannersAt(sec, 'top')}</div>}
              <div className="kp-section-body">
                <h2 className="kp-section-title">{sec.title[lang]}</h2>
                <p className="kp-section-summary">{sec.summary[lang]}</p>
                {bannersAt(sec, 'after-summary')}

                {sec.bullets && (
                  <ul className="kp-bullets kp-bullets-grid">
                    {sec.bullets[lang].map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                )}
                {bannersAt(sec, 'after-bullets')}

              {sec.tables &&
                sec.tables.map((tbl) => (
                  <div key={tbl.id} className="kp-table-block">
                  {bannersAt(sec, `before:${tbl.id}`)}
                  <div className="kp-table-wrap">
                    <h3 className="kp-table-title">{tbl.title[lang]}</h3>
                    <div className="kp-table-scroll">
                      <table className="kp-table">
                        <thead>
                          <tr>
                            {tbl.headers[lang].map((h, hi) => (
                              <th key={hi}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {tbl.rows.map((row, ri) => (
                            <tr
                              key={ri}
                              className={row.route ? 'is-clickable' : undefined}
                              onClick={row.route ? () => onNavigate(row.route!) : undefined}
                            >
                              {row.cells.map((cell, ci) => (
                                <td key={ci}>
                                  {ci === 0 && (row.iconId || row.iconKey) ? (
                                    <span className="kp-cell-with-icon">
                                      <ItemIcon canonicalId={row.iconId ?? cell} iconKey={row.iconKey} name={cell} size={22} decorative />
                                      <span>{cell}</span>
                                    </span>
                                  ) : (
                                    cell
                                  )}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                  {bannersAt(sec, `after:${tbl.id}`)}
                  </div>
                ))}
              </div>
            </section>
          ))}

          <section id="related-links" className="kp-section">
            <h2 className="kp-section-title">{ui.relatedTitle}</h2>
            <div className="kp-related-grid">
              {config.relatedLinks.map((lnk, idx) => (
                <button
                  key={idx}
                  type="button"
                  className="kp-related-card"
                  onClick={() => onNavigate(lnk.route)}
                >
                  <ItemIcon canonicalId={lnk.iconId} iconKey={lnk.iconKey} name={lnk.label[lang]} size={28} decorative />
                  <div>
                    <strong>{lnk.label[lang]}</strong>
                    <span>{lnk.desc[lang]}</span>
                  </div>
                </button>
              ))}
            </div>
          </section>

          <footer className="kp-source-note">
            <strong>{ui.sourceLabel}:</strong> {config.sourceNote[lang]}
          </footer>
        </div>
      </div>
    </article>
  )
}
