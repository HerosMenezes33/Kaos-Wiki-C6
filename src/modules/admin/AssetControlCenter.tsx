import { useEffect, useMemo, useState } from 'react'
import { ItemIcon } from '../../components/visual/KaosVisualKit'
import {
  fetchApiCreatureCoverage,
  fetchApiSkillsCoverage,
  type ApiCreatureCoveragePayload,
  type ApiSkillsCoveragePayload,
} from '../../lib/kaosApiClient'
import {
  clearAssetResolutionCache,
  DEFAULT_ASSET_ENGINE_CONFIG,
  getAssetCoverageReport,
  loadAssetEngineConfig,
  resolveEntityAsset,
  saveAssetEngineConfig,
  validateAssetUrl,
  type AssetEntityKind,
  type AssetOverrideEntry,
} from '../../lib/assetEngine'

/**
 * KAOS Asset Control Center (Visual First & Game Native UX — Seção 12).
 * Integrado ao Admin Control Center existente (sem painel paralelo).
 * - Cobertura real com denominadores verificáveis por categoria.
 * - Separação explícita: Autorizado Local vs Impedimento Jurídico/Licença vs Ausente.
 * - Inspetor entidade ↔ asset lado a lado + override com anti-SSRF, prévia, publicação e reversão.
 */
export function AssetControlCenter() {
  const [config, setConfig] = useState(loadAssetEngineConfig)
  const [inspectKind, setInspectKind] = useState<AssetEntityKind>('armor-piece')
  const [inspectId, setInspectId] = useState('6378')
  const [inspectChronicle, setInspectChronicle] = useState('interlude-c6')

  // Draft override
  const [overrideUrl, setOverrideUrl] = useState('')
  const [overrideLicense, setOverrideLicense] = useState('Autorizado localmente')
  const [previewOverride, setPreviewOverride] = useState<AssetOverrideEntry | null>(null)
  const [feedback, setFeedback] = useState('')
  const [creatureCov, setCreatureCov] = useState<ApiCreatureCoveragePayload['creatureCoverage']>(null)
  const [skillsCov, setSkillsCov] = useState<ApiSkillsCoveragePayload['skillsCoverage']>(null)

  useEffect(() => {
    const ctrl = new AbortController()
    fetchApiCreatureCoverage(ctrl.signal).then((res) => {
      if (!ctrl.signal.aborted && res?.creatureCoverage) setCreatureCov(res.creatureCoverage)
    })
    fetchApiSkillsCoverage(ctrl.signal).then((res) => {
      if (!ctrl.signal.aborted && res?.skillsCoverage) setSkillsCov(res.skillsCoverage)
    })
    return () => ctrl.abort()
  }, [])

  const coverage = useMemo(() => getAssetCoverageReport(), [])
  const inspected = useMemo(
    () =>
      resolveEntityAsset({
        entityKind: inspectKind,
        canonicalId: inspectId,
        chronicle: inspectChronicle,
        config,
      }),
    [inspectKind, inspectId, inspectChronicle, config],
  )

  const handlePreviewOverride = () => {
    setFeedback('')
    const check = validateAssetUrl(overrideUrl)
    if (!check.allowed) {
      setFeedback(`Bloqueado: ${check.reason}`)
      return
    }
    setPreviewOverride({
      key: `${inspectKind}:${inspectId.trim()}`,
      entityKind: inspectKind,
      canonicalId: inspectId.trim(),
      url: overrideUrl.trim(),
      provider: 'admin-override',
      licenseNote: overrideLicense.trim() || 'Revisado pela administração',
      validated: true,
      updatedAt: new Date().toISOString(),
    })
  }

  const handlePublishOverride = () => {
    if (!previewOverride) return
    const nextOverrides = { ...config.overrides, [previewOverride.key]: previewOverride }
    const nextConfig = {
      ...config,
      overrides: nextOverrides,
      history: [
        {
          timestamp: new Date().toISOString(),
          action: `Publicado override ${previewOverride.key}`,
          overridesSnapshot: { ...config.overrides },
        },
        ...config.history,
      ].slice(0, 30),
    }
    setConfig(nextConfig)
    saveAssetEngineConfig(nextConfig)
    setPreviewOverride(null)
    setOverrideUrl('')
    setFeedback(`Associação publicada para ${previewOverride.key}.`)
  }

  const handleRevertLast = () => {
    const [latest, ...rest] = config.history
    if (!latest) return
    const nextConfig = {
      ...config,
      overrides: latest.overridesSnapshot,
      history: rest,
    }
    setConfig(nextConfig)
    saveAssetEngineConfig(nextConfig)
    setFeedback(`Revertida ação: ${latest.action}.`)
  }

  const toggleProvider = (providerId: string) => {
    const next = {
      ...config,
      providers: config.providers.map((p) => (p.id === providerId ? { ...p, enabled: !p.enabled } : p)),
    }
    setConfig(next)
    saveAssetEngineConfig(next)
  }

  return (
    <div className="companion-grid">
      <section className="l2-window-box">
        <div className="window-head-row">
          <div>
            <span className="eyebrow">KAOS ASSET CONTROL CENTER · COBERTURA VERIFICÁVEL (SEÇÃO 12)</span>
            <h3>Cobertura Real por Categoria ({coverage.totalLocalFiles} arquivos locais validados)</h3>
          </div>
          <button
            type="button"
            className="pill"
            onClick={() => {
              clearAssetResolutionCache()
              setFeedback('Cache de resolução do KAOS Asset Engine limpo.')
            }}
          >
            Limpar Cache
          </button>
        </div>

        <p className="window-note">
          Denominadores reais auditados na base local. Nunca marcamos como validado o que aguarda autorização comercial.
        </p>

        <table className="kaos-table">
          <thead>
            <tr>
              <th>Categoria</th>
              <th>Universo Auditado</th>
              <th>Autorizado Local</th>
              <th>Revisão Comercial / Jurídica</th>
              <th>Ausente</th>
              <th>Prioridade</th>
            </tr>
          </thead>
          <tbody>
            {coverage.categories.map((row) => (
              <tr key={row.category}>
                <td><strong>{row.category}</strong></td>
                <td>{row.universeAudited.toLocaleString('pt-BR')}</td>
                <td><strong style={{ color: '#8be2b8' }}>{row.authorizedLocal.toLocaleString('pt-BR')}</strong></td>
                <td><span style={{ color: '#f4d692' }}>{row.commercialReviewPending.toLocaleString('pt-BR')}</span></td>
                <td>{row.unavailable}</td>
                <td><small>{row.providerPriority}</small></td>
              </tr>
            ))}
          </tbody>
        </table>

        <h4 style={{ marginTop: 14 }}>Original Creature Asset Pipeline (Monstros, Raid Bosses & NPCs C6)</h4>
        {creatureCov ? (
          <div className="opportunity-card" style={{ marginTop: 6 }}>
            <div className="opp-head">
              <span className="hit-kind">{creatureCov.status}</span>
              <strong>
                {creatureCov.pipelineStages.entitiesMappedToPhysicalPortrait.toLocaleString('pt-BR')} /{' '}
                {creatureCov.entities.total.toLocaleString('pt-BR')} entidades com WebP físico (
                {creatureCov.models.legacyLocalUniqueVisualHashes} hashes únicos · 0 chutes por nome)
              </strong>
            </div>
            <p style={{ margin: '4px 0' }}>
              Modelos identificados (<code>npcgrp.txt</code>): <strong>{creatureCov.models.modelsIdentifiedFromClientNpcgrp}</strong> ·{' '}
              Aprovados comercialmente: <strong>{creatureCov.pipelineStages.commerciallyApprovedLicensed}</strong> ·{' '}
              Legado pendente revisão comercial: <strong>{creatureCov.pipelineStages.legacyLocalPendingCommercialReview}</strong> ·{' '}
              Sem imagem: <strong>{creatureCov.pipelineStages.entitiesStillWithoutImages.toLocaleString('pt-BR')}</strong>
            </p>
            <small>{creatureCov.blockersAndOwnerChecklist.exactBlockers[0]}</small>
          </div>
        ) : (
          <p className="window-note">Carregando telemetria da Original Creature Asset Pipeline…</p>
        )}

        <h4 style={{ marginTop: 14 }}>Skill Asset & Data Quality Pipeline (2.618 Skills C6 — 7 Universos)</h4>
        {skillsCov ? (
          <div className="opportunity-card" style={{ marginTop: 6 }}>
            <div className="opp-head">
              <span className="hit-kind">{skillsCov.status}</span>
              <strong>
                {skillsCov.universes.catalog_all?.iconRefIdentified.toLocaleString('pt-BR')} /{' '}
                {skillsCov.universes.catalog_all?.skillIdIdentified.toLocaleString('pt-BR')} referências de ícone comprovadas (Jogador:{' '}
                {skillsCov.universes.player?.iconRefIdentified}/{skillsCov.universes.player?.skillIdIdentified} · Raid Bosses:{' '}
                {skillsCov.universes.raid_boss?.skillIdIdentified})
              </strong>
            </div>
            <p style={{ margin: '4px 0' }}>
              Arquivos físicos válidos (PNG): <strong>{skillsCov.universes.catalog_all?.canonicalCorrespondenceVerified}</strong> ·{' '}
              Aprovados comercialmente: <strong>{skillsCov.universes.catalog_all?.commerciallyApprovedLicensed}</strong> ·{' '}
              Descrições oficiais/derivadas/ausentes:{' '}
              <strong>
                {skillsCov.universes.catalog_all?.descriptions.officialVerified} /{' '}
                {skillsCov.universes.catalog_all?.descriptions.structuredDerived} /{' '}
                {skillsCov.universes.catalog_all?.descriptions.missing}
              </strong>{' '}
              (0 literais &quot;none&quot;)
            </p>
            <small>{skillsCov.blockersAndOwnerChecklist.exactBlockers[0]}</small>
          </div>
        ) : (
          <p className="window-note">Carregando telemetria da Skill Asset Pipeline…</p>
        )}

        <h4 style={{ marginTop: 14 }}>Provedores & Prioridade (API First + Direitos Comerciais)</h4>
        <div className="opportunity-list">
          {config.providers.map((prov) => (
            <article key={prov.id} className="opportunity-card">
              <div className="opp-head">
                <span className="hit-kind">P{prov.priority}</span>
                <strong>{prov.name}</strong>
                <button type="button" className={`pill ${prov.enabled ? 'is-active' : ''}`} onClick={() => toggleProvider(prov.id)}>
                  {prov.enabled ? 'Ativo' : 'Desativado'}
                </button>
              </div>
              <p>{prov.role}</p>
              <small>Status comercial: {prov.commercialStatus} · Cache TTL: {prov.cacheTtlSec}s</small>
            </article>
          ))}
        </div>
      </section>

      <section className="l2-window-box">
        <span className="eyebrow">INSPETOR ENTIDADE ↔ ASSET & REVISÃO ADMINISTRATIVA</span>
        <h3>Validar, Corrigir, Publicar e Reverter</h3>

        <div className="form-grid-2">
          <label className="kaos-field">
            <span>Tipo de Entidade</span>
            <select value={inspectKind} onChange={(e) => setInspectKind(e.target.value as AssetEntityKind)}>
              <option value="armor-piece">Peça de Armor Set</option>
              <option value="item">Item (ID canônico)</option>
              <option value="monster">Monstro (NPC ID)</option>
              <option value="skill">Skill (Skill ID)</option>
              <option value="map">Mapa</option>
            </select>
          </label>
          <label className="kaos-field">
            <span>ID Canônico</span>
            <input value={inspectId} onChange={(e) => setInspectId(e.target.value)} placeholder="Ex.: 6378, 1879, 20035, aden-interlude" />
          </label>
          <label className="kaos-field">
            <span>Crônica</span>
            <select value={inspectChronicle} onChange={(e) => setInspectChronicle(e.target.value)}>
              <option value="interlude-c6">Interlude C6</option>
              <option value="high-five">High Five (bloqueado em C6)</option>
            </select>
          </label>
        </div>

        <div className="opportunity-card" style={{ marginTop: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <ItemIcon
              entityKind={inspectKind}
              canonicalId={inspectId}
              name={`${inspectKind} #${inspectId}`}
              size={44}
              chronicle={inspectChronicle}
            />
            <div>
              <strong>Status: {inspected.status}</strong>
              <p style={{ margin: '2px 0' }}>{inspected.reason}</p>
              <small>
                Provedor: {inspected.provider} · Tipo visual: {inspected.assetKind} · Dimensões: {inspected.dimensions.width}×{inspected.dimensions.height} · Licença: {inspected.licenseNote}
              </small>
            </div>
          </div>
        </div>

        <div className="workflow-creator-box" style={{ marginTop: 12 }}>
          <strong>Associar / Corrigir Asset (com validação anti-SSRF)</strong>
          <div className="form-grid-2" style={{ marginTop: 6 }}>
            <label className="kaos-field">
              <span>Caminho /assets/... ou URL HTTPS autorizada</span>
              <input placeholder="/assets/items/armor_helmet_i00.png" value={overrideUrl} onChange={(e) => setOverrideUrl(e.target.value)} />
            </label>
            <label className="kaos-field">
              <span>Nota de Licença / Origem</span>
              <input value={overrideLicense} onChange={(e) => setOverrideLicense(e.target.value)} />
            </label>
          </div>
          <div className="filter-pills" style={{ marginTop: 8 }}>
            <button type="button" className="pill is-active" onClick={handlePreviewOverride}>Pré-visualizar</button>
            <button type="button" className="pill" disabled={!previewOverride} onClick={handlePublishOverride}>Publicar Associação</button>
            <button type="button" className="pill" disabled={config.history.length === 0} onClick={handleRevertLast}>
              Reverter Última ({config.history.length})
            </button>
            <button
              type="button"
              className="pill"
              onClick={() => {
                setConfig(DEFAULT_ASSET_ENGINE_CONFIG)
                saveAssetEngineConfig(DEFAULT_ASSET_ENGINE_CONFIG)
                setFeedback('Configurações do Asset Control Center restauradas ao padrão.')
              }}
            >
              Restaurar Padrão
            </button>
          </div>

          {previewOverride && (
            <div className="webhook-confirm-box" style={{ marginTop: 8 }}>
              <strong>Prévia pendente de publicação:</strong> {previewOverride.key} → <code>{previewOverride.url}</code> ({previewOverride.licenseNote})
            </div>
          )}

          {feedback && <p className="inline-toast" role="status" style={{ marginTop: 8 }}>{feedback}</p>}
        </div>
      </section>
    </div>
  )
}
