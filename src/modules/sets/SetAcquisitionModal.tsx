import { useEffect, useRef } from 'react'
import {
  AcquisitionMethodBadge,
  AdenaAmount,
  AncientAdenaAmount,
  ClanReputationAmount,
  GradeBadge,
  ItemIcon,
} from '../../components/visual/KaosVisualKit'
import { resolveShortLang, type ShortLang } from '../../lib/heroAndPortalI18n'
import { useI18n } from '../../lib/i18nContext'
import { buildRoute } from '../../lib/router'
import type { ArmorSetRecord } from '../../types/sets'

export interface SetAcquisitionModalProps {
  open: boolean
  set: ArmorSetRecord | null
  onClose: () => void
  onNavigate: (to: string) => void
}

const ACQ_MODAL_COPY: Record<
  ShortLang,
  {
    titlePrefix: string
    close: string
    requirements: string
    clanLevel: string
    charRank: string
    npcsTitle: string
    pieceCostsTitle: string
    pieceCol: string
    crpCol: string
    adenaCol: string
    unsealCol: string
    totalLabel: string
    questsTitle: string
    dropsTitle: string
    openClanTools: string
    openLuxury: string
    openSmartFarm: string
    openSetDetails: string
  }
> = {
  pt: {
    titlePrefix: 'Como obter',
    close: 'Fechar',
    requirements: 'Requisitos Interlude C6',
    clanLevel: 'Nível mínimo do clã',
    charRank: 'Rank mínimo do personagem',
    npcsTitle: 'NPCs e Localizações',
    pieceCostsTitle: 'Custos por Peça (Clan Trader + Mammon Unseal)',
    pieceCol: 'Peça do Conjunto',
    crpCol: 'Reputação (CRP)',
    adenaCol: 'Adena',
    unsealCol: 'Unseal (Mammon)',
    totalLabel: 'Total do Conjunto Completo',
    questsTitle: 'Quests Oficiais de Obtenção',
    dropsTitle: 'Fontes Verificadas de Drop / Spoil',
    openClanTools: 'Abrir Clan Tools (Reputação)',
    openLuxury: 'Abrir Luxury Shop (Giran)',
    openSmartFarm: 'Localizar no Smart Farm',
    openSetDetails: 'Ver Ficha Completa do Set',
  },
  en: {
    titlePrefix: 'How to Obtain',
    close: 'Close',
    requirements: 'Interlude C6 Requirements',
    clanLevel: 'Minimum Clan Level',
    charRank: 'Minimum Character Rank',
    npcsTitle: 'NPCs & Locations',
    pieceCostsTitle: 'Per-Piece Costs (Clan Trader + Mammon Unseal)',
    pieceCol: 'Set Piece',
    crpCol: 'Clan Reputation (CRP)',
    adenaCol: 'Adena',
    unsealCol: 'Unseal (Mammon)',
    totalLabel: 'Full Set Total',
    questsTitle: 'Official Acquisition Quests',
    dropsTitle: 'Verified Drop / Spoil Sources',
    openClanTools: 'Open Clan Tools (Reputation)',
    openLuxury: 'Open Luxury Shop (Giran)',
    openSmartFarm: 'Locate in Smart Farm',
    openSetDetails: 'View Full Set Sheet',
  },
  ru: {
    titlePrefix: 'Как получить',
    close: 'Закрыть',
    requirements: 'Требования Interlude C6',
    clanLevel: 'Минимальный уровень клана',
    charRank: 'Минимальный ранг персонажа',
    npcsTitle: 'NPC и локации',
    pieceCostsTitle: 'Стоимость по частям (Clan Trader + Маммон)',
    pieceCol: 'Часть сета',
    crpCol: 'Репутация (CRP)',
    adenaCol: 'Адена',
    unsealCol: 'Распечатка (Маммон)',
    totalLabel: 'Итого за полный сет',
    questsTitle: 'Официальные квесты получения',
    dropsTitle: 'Проверенные источники дропа / спойла',
    openClanTools: 'Открыть Clan Tools (Репутация)',
    openLuxury: 'Открыть Luxury Shop (Гиран)',
    openSmartFarm: 'Найти в Smart Farm',
    openSetDetails: 'Открыть карточку сета',
  },
  es: {
    titlePrefix: 'Cómo obtener',
    close: 'Cerrar',
    requirements: 'Requisitos Interlude C6',
    clanLevel: 'Nivel mínimo de clan',
    charRank: 'Rango mínimo de personaje',
    npcsTitle: 'NPCs y Ubicaciones',
    pieceCostsTitle: 'Costos por Pieza (Clan Trader + Mammon)',
    pieceCol: 'Pieza del Conjunto',
    crpCol: 'Reputación (CRP)',
    adenaCol: 'Adena',
    unsealCol: 'Unseal (Mammon)',
    totalLabel: 'Total del Conjunto Completo',
    questsTitle: 'Quests Oficiales de Obtención',
    dropsTitle: 'Fuentes Verificadas de Drop / Spoil',
    openClanTools: 'Abrir Clan Tools (Reputación)',
    openLuxury: 'Abrir Luxury Shop (Giran)',
    openSmartFarm: 'Ubicar en Smart Farm',
    openSetDetails: 'Ver Ficha Completa del Set',
  },
}

export function SetAcquisitionModal({ open, set, onClose, onNavigate }: SetAcquisitionModalProps) {
  const { locale } = useI18n()
  const shortLang = resolveShortLang(locale)
  const copy = ACQ_MODAL_COPY[shortLang]
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dlg = dialogRef.current
    if (!dlg) return
    if (open && set) {
      if (!dlg.open) dlg.showModal()
    } else if (dlg.open) {
      dlg.close()
    }
  }, [open, set])

  if (!open || !set) return null
  const acq = set.acquisition
  const summary = shortLang === 'pt' ? (acq?.summaryPt || acq?.summaryEn) : (acq?.summaryEn || acq?.summaryPt)
  const piecesWithDrops = set.pieces.filter((p) => (p.dropSources?.length ?? 0) > 0)

  return (
    <dialog
      ref={dialogRef}
      className="kaos-recipe-dialog kaos-acq-dialog"
      aria-labelledby="kaos-acq-dialog-title"
      data-testid="set-acquisition-modal"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose()
      }}
    >
      <div className="kaos-recipe-dialog-head">
        <div className="kaos-recipe-dialog-titlewrap">
          <ItemIcon
            entityKind="armor-piece"
            canonicalId={set.pieces[0]?.itemId ?? set.slug}
            iconKey={set.pieces[0]?.iconFile}
            name={set.nameEn}
            size={44}
            decorative
          />
          <div>
            <div className="kaos-setcard-meta">
              <GradeBadge grade={set.grade} compact />
              {acq ? <AcquisitionMethodBadge method={acq.method} locale={locale} /> : null}
              {acq?.secondaryMethods?.map((m) => (
                <AcquisitionMethodBadge key={m} method={m} locale={locale} />
              ))}
            </div>
            <h2 id="kaos-acq-dialog-title">
              {copy.titlePrefix}: {set.nameEn}
            </h2>
          </div>
        </div>
        <button type="button" className="kaos-footer-action" onClick={onClose}>
          {copy.close}
        </button>
      </div>

      <div className="kaos-acq-dialog-body">
        {summary ? <p className="kaos-acq-summary">{summary}</p> : null}

        {acq?.clanLevelMin || acq?.characterRankMin ? (
          <section className="kaos-acq-box">
            <h3>{copy.requirements}</h3>
            <div className="kaos-acq-req-grid">
              {acq.clanLevelMin ? (
                <div className="kaos-acq-req-item">
                  <span>{copy.clanLevel}</span>
                  <strong>Level {acq.clanLevelMin}+</strong>
                </div>
              ) : null}
              {acq.characterRankMin ? (
                <div className="kaos-acq-req-item">
                  <span>{copy.charRank}</span>
                  <strong>{acq.characterRankMin}</strong>
                </div>
              ) : null}
              {acq.totalCrp ? (
                <div className="kaos-acq-req-item">
                  <span>{copy.totalLabel}</span>
                  <ClanReputationAmount amount={acq.totalCrp} size={22} locale={locale} />
                </div>
              ) : null}
            </div>
          </section>
        ) : null}

        {acq?.pieceCosts && acq.pieceCosts.length > 0 ? (
          <section className="kaos-acq-box">
            <h3>{copy.pieceCostsTitle}</h3>
            <div className="kaos-enc-table-wrap">
              <table className="kaos-enc-table kaos-acq-table">
                <thead>
                  <tr>
                    <th scope="col">{copy.pieceCol}</th>
                    <th scope="col">{copy.crpCol}</th>
                    <th scope="col">{copy.adenaCol}</th>
                    <th scope="col">{copy.unsealCol}</th>
                  </tr>
                </thead>
                <tbody>
                  {acq.pieceCosts.map((pc) => (
                    <tr key={`${pc.itemId ?? pc.name}`}>
                      <td><strong>{pc.name}</strong></td>
                      <td><ClanReputationAmount amount={pc.crp} size={20} locale={locale} /></td>
                      <td><AdenaAmount amount={pc.adena} size={18} locale={locale} /></td>
                      <td><AncientAdenaAmount amount={pc.unsealAa} size={18} locale={locale} /></td>
                    </tr>
                  ))}
                  <tr className="kaos-acq-total-row">
                    <td><strong>{copy.totalLabel}</strong></td>
                    <td><ClanReputationAmount amount={acq.totalCrp ?? 0} size={22} locale={locale} /></td>
                    <td><AdenaAmount amount={acq.totalAdena ?? 0} size={20} locale={locale} /></td>
                    <td><AncientAdenaAmount amount={acq.totalUnsealAa ?? 0} size={20} locale={locale} /></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        {acq?.npcs && acq.npcs.length > 0 ? (
          <section className="kaos-acq-box">
            <h3>{copy.npcsTitle}</h3>
            <ul className="kaos-acq-list">
              {acq.npcs.map((npc) => (
                <li key={npc.npcId}>
                  <strong>{npc.name}</strong> <span className="kaos-acq-muted">(#{npc.npcId} · {npc.location})</span> — {npc.role}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {acq?.quests && acq.quests.length > 0 ? (
          <section className="kaos-acq-box">
            <h3>{copy.questsTitle}</h3>
            <div className="kaos-acq-quest-links">
              {acq.quests.map((q) => (
                <button
                  key={q.questId}
                  type="button"
                  className="kaos-set-btn is-primary"
                  onClick={() => {
                    onClose()
                    onNavigate(`/quests/${q.questId}`)
                  }}
                >
                  #{q.questId} · {q.name} (Lv.{q.minLevel}+)
                </button>
              ))}
            </div>
          </section>
        ) : null}

        {piecesWithDrops.length > 0 ? (
          <section className="kaos-acq-box">
            <h3>{copy.dropsTitle}</h3>
            <ul className="kaos-acq-list">
              {piecesWithDrops.slice(0, 6).map((p) => {
                const top = p.dropSources![0]
                return (
                  <li key={`${p.itemId ?? p.name}`}>
                    <strong>{p.name}</strong> — {top.npcName} (Lv.{top.npcLevel ?? '?'}) · {top.kind === 'spoil' ? 'Spoil' : 'Drop'} {top.chancePct}%
                  </li>
                )
              })}
            </ul>
          </section>
        ) : null}

        <div className="kaos-acq-actions">
          {acq?.clanToolsLink ? (
            <button
              type="button"
              className="kaos-set-btn is-primary"
              onClick={() => {
                onClose()
                onNavigate(acq.clanToolsLink!)
              }}
            >
              {copy.openClanTools}
            </button>
          ) : null}
          {acq?.method === 'luxury_shop' || acq?.secondaryMethods?.includes('luxury_shop') ? (
            <button
              type="button"
              className="kaos-set-btn is-primary"
              onClick={() => {
                onClose()
                onNavigate('/luxury')
              }}
            >
              {copy.openLuxury}
            </button>
          ) : null}
          <button
            type="button"
            className="kaos-set-btn"
            onClick={() => {
              onClose()
              onNavigate(`/farm?item=${encodeURIComponent(set.pieces[0]?.name ?? set.nameEn)}`)
            }}
          >
            {copy.openSmartFarm}
          </button>
          <button
            type="button"
            className="kaos-set-btn"
            onClick={() => {
              onClose()
              onNavigate(buildRoute('sets', set.slug))
            }}
          >
            {copy.openSetDetails}
          </button>
        </div>
      </div>
    </dialog>
  )
}
