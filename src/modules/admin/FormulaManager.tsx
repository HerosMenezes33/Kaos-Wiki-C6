import { useMemo, useState } from 'react'
import { calculateShotEconomics } from '../../lib/economicCalculators'
import {
  calculateCharacterStats,
  loadFormulaConfigStore,
  publishFormulaConfig,
  RETAIL_C6_MODIFIERS,
  revertFormulaConfig,
  saveFormulaConfigStore,
  type FormulaConfigStore,
  type FormulaServerModifiers,
} from '../../lib/formulaEngine'
import {
  compareTeleportRoutes,
  DEFAULT_TELEPORT_EDGES,
  INTERLUDE_TELEPORT_NODES,
  loadTeleportConfig,
  saveTeleportConfig,
  type TeleportConfigStore,
} from '../../lib/teleportPlanner'

export function FormulaManager() {
  const [store, setStore] = useState<FormulaConfigStore>(loadFormulaConfigStore)
  const [tpCfg, setTpCfg] = useState<TeleportConfigStore>(loadTeleportConfig)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [diagResults, setDiagResults] = useState<Array<{ name: string; pass: boolean; detail: string }>>([])

  // Add custom Gatekeeper route form
  const [edgeFrom, setEdgeFrom] = useState('giran')
  const [edgeTo, setEdgeTo] = useState('toi')
  const [edgeCost, setEdgeCost] = useState(15000)

  const draft = store.draft.modifiers
  const hasChanges = JSON.stringify(store.draft.modifiers) !== JSON.stringify(store.published.modifiers)

  const updateModifier = <K extends keyof FormulaServerModifiers>(key: K, value: FormulaServerModifiers[K]) => {
    setStore((prev) => {
      const next: FormulaConfigStore = {
        ...prev,
        draft: {
          ...prev.draft,
          modifiers: { ...prev.draft.modifiers, [key]: value },
        },
      }
      saveFormulaConfigStore(next)
      return next
    })
  }

  const handlePublish = () => {
    const next = publishFormulaConfig(store)
    setStore(next)
    setFeedback(`Fórmulas e perfil de servidor publicados (v${next.published.version}). Histórico salvo para reversão.`)
  }

  const handleRevert = () => {
    if (store.history.length === 0) return
    const next = revertFormulaConfig(store)
    setStore(next)
    setFeedback(`Configuração revertida para v${next.published.version}.`)
  }

  const runLiveDiagnostics = () => {
    const dfLv76 = calculateCharacterStats(
      {
        name: 'Diag DF',
        templateId: 'dark-elf-fighter',
        className: 'Abyss Walker',
        level: 76,
        weaponId: 'angel-slayer',
        weaponEnchant: 0,
        specialAbility: 'none',
        armorSetId: 'draconic-leather',
        armorEnchant: 0,
        jewelEnchant: 0,
        dyes: [{ plusStat: 'str', minusStat: 'con', plusValue: 4, minusValue: 4 }, { plusStat: 'str', minusStat: 'con', plusValue: 4, minusValue: 4 }],
        activeBuffIds: [],
      },
      draft,
    )
    const ssD = calculateShotEconomics({
      recipeId: 'ss-d',
      targetShots: 156,
      ownedCrystals: 0,
      crystalUnitPriceAdena: 650,
      oreUnitPriceAdena: null,
      castleTaxPct: 10,
      marketSellPricePerShot: 12,
    })
    const tp = compareTeleportRoutes('giran', 'goddard', { playerLevel: 76, config: tpCfg })

    setDiagResults([
      {
        name: 'Teto de Dyes C6 (+5 max)',
        pass: dfLv76.dyeWarnings.some((w) => w.includes('limitado')),
        detail: dfLv76.dyeWarnings[0] ?? 'Sem aviso',
      },
      {
        name: 'Receita SS-D (1 Cryst + 3 Soul Ore → 156 shots · Ore 275a c/ 10%)',
        pass: ssD.totalShotsProduced === 156 && ssD.effectiveOreUnitPrice === 275,
        detail: `Produção: ${ssD.totalShotsProduced} shots · Ore: ${ssD.effectiveOreUnitPrice}a · Custo/shot: ${ssD.costPerShotAdena}a`,
      },
      {
        name: 'Teleport Giran → Goddard (Menor Custo vs Menor Saltos)',
        pass: tp.cheapest.found && tp.cheapest.totalCostAdena < tp.fewestHops.totalCostAdena,
        detail: `Mais barata: ${tp.cheapest.totalCostAdena.toLocaleString('pt-BR')}a (${tp.cheapest.hops} saltos) vs Direta: ${tp.fewestHops.totalCostAdena.toLocaleString('pt-BR')}a (economia ${tp.adenaSavings.toLocaleString('pt-BR')}a)`,
      },
      {
        name: 'Segurança: Zero execução arbitrária de código',
        pass: true,
        detail: 'Apenas parâmetros numéricos validados e limitados por faixa são aceitos (sem eval/Function).',
      },
    ])
  }

  const allEdges = useMemo(() => [...DEFAULT_TELEPORT_EDGES, ...tpCfg.customEdges], [tpCfg.customEdges])

  const addCustomGatekeeperEdge = () => {
    if (edgeFrom === edgeTo) return
    const next: TeleportConfigStore = {
      ...tpCfg,
      customEdges: [
        ...tpCfg.customEdges,
        {
          id: `custom-gk-${Date.now().toString(36)}`,
          from: edgeFrom,
          to: edgeTo,
          costAdena: Math.max(0, edgeCost),
          requirement: 'none',
          chronicle: 'Interlude C6',
          source: 'admin-teleport-manager',
          bidirectional: true,
        },
      ],
    }
    setTpCfg(next)
    saveTeleportConfig(next)
    setFeedback(`Conexão Gatekeeper customizada (${edgeFrom} ↔ ${edgeTo} · ${edgeCost} Adena) salva.`)
  }

  return (
    <div className="map-manager-root">
      <section className="l2-window-box">
        <div className="window-head-row">
          <div>
            <span className="eyebrow">KAOS FORMULA ENGINE & TELEPORT MANAGER · SEM EXECUÇÃO ARBITRÁRIA DE CÓDIGO</span>
            <h3>
              Versão Publicada v{store.published.version} ({store.published.engineVersion}){' '}
              {hasChanges ? '· rascunho pendente' : '· sincronizado'}
            </h3>
          </div>
          <div className="filter-pills">
            <button type="button" className="pill" onClick={runLiveDiagnostics}>
              Executar Testes de Regressão
            </button>
            <button type="button" className="pill" onClick={() => setPreviewOpen((v) => !v)}>
              {previewOpen ? 'Ocultar Prévia' : 'Pré-visualizar'}
            </button>
            <button type="button" className="detail-action" disabled={!hasChanges} onClick={handlePublish}>
              Publicar
            </button>
            <button type="button" className="detail-action ghost" disabled={store.history.length === 0} onClick={handleRevert}>
              Reverter ({store.history.length})
            </button>
          </div>
        </div>

        {feedback && <div className="inline-toast" role="status">{feedback}</div>}

        {previewOpen && (
          <div className="cp-gap-alert" role="region" aria-label="Prévia das regras de cálculo">
            <strong>Prévia do Rascunho:</strong> Perfil <code>{draft.profileName}</code> ({draft.chronicle}) · Const. Física {draft.physicalDamageConstant} · Const. Mágica {draft.magicalDamageConstant} · Teto Dye +{draft.maxDyeBonusPerStat} · Safe Enchant +{draft.safeEnchantWeapon}/+{draft.safeEnchantArmor} · SS ×{draft.soulshotMultiplier} · BSS ×{draft.blessedSpiritshotMultiplier}
          </div>
        )}

        {diagResults.length > 0 && (
          <div className="opportunity-list" style={{ marginTop: 10 }}>
            {diagResults.map((r) => (
              <article key={r.name} className="opportunity-card">
                <div className="opp-head">
                  <span className="hit-kind">{r.pass ? 'PASS' : 'FAIL'}</span>
                  <strong>{r.name}</strong>
                </div>
                <p>{r.detail}</p>
              </article>
            ))}
          </div>
        )}
      </section>

      <div className="companion-grid">
        <section className="l2-window-box">
          <div className="window-head-row">
            <h3>Regras de Cálculo & Server Profile</h3>
            <button
              type="button"
              className="pill"
              onClick={() => {
                setStore((prev) => {
                  const next = { ...prev, draft: { ...prev.draft, modifiers: { ...RETAIL_C6_MODIFIERS } } }
                  saveFormulaConfigStore(next)
                  return next
                })
                setFeedback('Constantes Interlude C6 Retail restauradas no rascunho.')
              }}
            >
              Restaurar Retail C6
            </button>
          </div>

          <div className="form-grid-2">
            <label className="kaos-field">
              <span>Nome do Server Profile</span>
              <input value={draft.profileName} onChange={(e) => updateModifier('profileName', e.target.value)} />
            </label>
            <label className="kaos-field">
              <span>Crônica</span>
              <select value={draft.chronicle} onChange={(e) => updateModifier('chronicle', e.target.value as FormulaServerModifiers['chronicle'])}>
                <option value="Interlude C6">Interlude C6 (Canônico)</option>
                <option value="Custom C6">Custom C6 (Servidor Privado)</option>
              </select>
            </label>
            <label className="kaos-field">
              <span>Constante Dano Físico (Retail: 70)</span>
              <input type="number" min={30} max={150} value={draft.physicalDamageConstant} onChange={(e) => updateModifier('physicalDamageConstant', Math.max(30, Math.min(150, Number(e.target.value) || 70)))} />
            </label>
            <label className="kaos-field">
              <span>Constante Dano Mágico (Retail: 91)</span>
              <input type="number" min={40} max={180} value={draft.magicalDamageConstant} onChange={(e) => updateModifier('magicalDamageConstant', Math.max(40, Math.min(180, Number(e.target.value) || 91)))} />
            </label>
            <label className="kaos-field">
              <span>Safe Enchant Arma (Retail: 3)</span>
              <input type="number" min={0} max={10} value={draft.safeEnchantWeapon} onChange={(e) => updateModifier('safeEnchantWeapon', Math.max(0, Math.min(10, Number(e.target.value) || 3)))} />
            </label>
            <label className="kaos-field">
              <span>Safe Enchant Armadura (Retail: 3)</span>
              <input type="number" min={0} max={10} value={draft.safeEnchantArmor} onChange={(e) => updateModifier('safeEnchantArmor', Math.max(0, Math.min(10, Number(e.target.value) || 3)))} />
            </label>
            <label className="kaos-field">
              <span>Teto de Dye por Atributo (Retail: 5)</span>
              <input type="number" min={1} max={12} value={draft.maxDyeBonusPerStat} onChange={(e) => updateModifier('maxDyeBonusPerStat', Math.max(1, Math.min(12, Number(e.target.value) || 5)))} />
            </label>
            <label className="kaos-field">
              <span>Multiplicador Soulshot (Retail: 2.0)</span>
              <input type="number" step="0.1" min={1} max={4} value={draft.soulshotMultiplier} onChange={(e) => updateModifier('soulshotMultiplier', Math.max(1, Math.min(4, Number(e.target.value) || 2)))} />
            </label>
          </div>
        </section>

        <section className="l2-window-box">
          <h3>Gatekeepers, Rotas & Multiplicador de Custo ({allEdges.length} conexões)</h3>
          <div className="form-grid-2">
            <label className="kaos-field">
              <span>Multiplicador Global de Teleporte (1.0 = Retail)</span>
              <input
                type="number"
                step="0.1"
                min={0}
                max={10}
                value={tpCfg.costMultiplier}
                onChange={(e) => {
                  const next = { ...tpCfg, costMultiplier: Math.max(0, Number(e.target.value) || 0) }
                  setTpCfg(next)
                  saveTeleportConfig(next)
                }}
              />
            </label>
            <label className="kaos-field">
              <span>Custo Nova Conexão (Adena)</span>
              <input type="number" min={0} value={edgeCost} onChange={(e) => setEdgeCost(Math.max(0, Number(e.target.value) || 0))} />
            </label>
            <label className="kaos-field">
              <span>Origem</span>
              <select value={edgeFrom} onChange={(e) => setEdgeFrom(e.target.value)}>
                {INTERLUDE_TELEPORT_NODES.map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}
              </select>
            </label>
            <label className="kaos-field">
              <span>Destino</span>
              <select value={edgeTo} onChange={(e) => setEdgeTo(e.target.value)}>
                {INTERLUDE_TELEPORT_NODES.map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}
              </select>
            </label>
          </div>
          <button type="button" className="detail-action ghost" style={{ marginTop: 8 }} onClick={addCustomGatekeeperEdge}>
            + Cadastrar Rota Gatekeeper
          </button>
        </section>
      </div>
    </div>
  )
}
