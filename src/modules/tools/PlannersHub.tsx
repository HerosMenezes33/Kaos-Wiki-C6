import { useMemo, useState } from 'react'
import { ContextualMapModal } from '../../components/ContextualMapModal'
import { LocationBackdrop } from '../../components/visual/KaosVisualKit'
import { GradeBadge } from '../../components/visual/KaosVisualKit'
import {
  calculateCrystallization,
  calculateShotEconomics,
  INTERLUDE_SHOT_RECIPES,
  type ShotGrade,
} from '../../lib/economicCalculators'
import { buildRoute } from '../../lib/router'
import {
  getSoulCrystalPath,
  SA_GEMSTONE_TABLE_C6,
} from '../../lib/soulCrystalPlanner'
import {
  compareTeleportRoutes,
  INTERLUDE_TELEPORT_NODES,
} from '../../lib/teleportPlanner'

export type PlannerSubTab = 'teleport' | 'soul-crystal' | 'economics' | 'market'

const MARKET_PRICES_KEY = 'kaos-atlas:market-prices:v1'

interface MarketPriceEntry {
  id: string
  itemName: string
  serverName: string
  priceAdena: number
  kind: 'oferta-manual' | 'transacao-confirmada'
  updatedAtIso: string
}

function loadMarketPrices(): MarketPriceEntry[] {
  try {
    const raw = window.localStorage.getItem(MARKET_PRICES_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? (parsed as MarketPriceEntry[]) : []
  } catch {
    return []
  }
}

interface PlannersHubProps {
  mode: PlannerSubTab
  onNavigate: (to: string) => void
}

export function PlannersHub({ mode, onNavigate }: PlannersHubProps) {
  const [mapPopup, setMapPopup] = useState<{ title: string; subtitle?: string; layers?: Array<'cities' | 'gatekeepers' | 'raid-bosses' | 'dungeons'> } | null>(null)
  // 1. Teleport Planner state
  const [tpFrom, setTpFrom] = useState('giran')
  const [tpTo, setTpTo] = useState('goddard')
  const [tpLevel, setTpLevel] = useState(76)

  const tpComparison = useMemo(
    () => compareTeleportRoutes(tpFrom, tpTo, { playerLevel: tpLevel }),
    [tpFrom, tpTo, tpLevel],
  )

  // 2. Soul Crystal Planner state
  const [scFrom, setScFrom] = useState(10)
  const [scTo, setScTo] = useState(13)
  const scPath = useMemo(() => getSoulCrystalPath(scFrom, scTo), [scFrom, scTo])

  // 3. Economic Calculators state (Shots + Crystallization — zero invented market prices!)
  const [shotRecipeId, setShotRecipeId] = useState('ss-d')
  const [targetShots, setTargetShots] = useState(1000)
  const [ownedCrystals, setOwnedCrystals] = useState(0)
  const [castleTax, setCastleTax] = useState(10)
  const [crystalPriceStr, setCrystalPriceStr] = useState('')
  const [orePriceStr, setOrePriceStr] = useState('')
  const [marketShotPriceStr, setMarketShotPriceStr] = useState('')

  // 4. Market Center state (ZERO invented prices — starts empty until player logs real server prices)
  const [marketEntries, setMarketEntries] = useState<MarketPriceEntry[]>(loadMarketPrices)
  const [mktItem, setMktItem] = useState('')
  const [mktServer, setMktServer] = useState('')
  const [mktPrice, setMktPrice] = useState('')
  const [mktKind, setMktKind] = useState<MarketPriceEntry['kind']>('oferta-manual')

  const addMarketEntry = () => {
    const item = mktItem.trim()
    const price = Number(mktPrice)
    if (!item || !Number.isFinite(price) || price <= 0) return
    const next: MarketPriceEntry[] = [
      {
        id: `mkt-${Date.now().toString(36)}`,
        itemName: item,
        serverName: mktServer.trim() || 'Servidor não especificado',
        priceAdena: Math.round(price),
        kind: mktKind,
        updatedAtIso: new Date().toISOString(),
      },
      ...marketEntries,
    ].slice(0, 100)
    setMarketEntries(next)
    try {
      window.localStorage.setItem(MARKET_PRICES_KEY, JSON.stringify(next))
    } catch {
      // ignore
    }
    setMktItem('')
    setMktPrice('')
  }

  const shotResult = useMemo(
    () =>
      calculateShotEconomics({
        recipeId: shotRecipeId,
        targetShots,
        ownedCrystals,
        crystalUnitPriceAdena: crystalPriceStr.trim() ? Number(crystalPriceStr) : null,
        oreUnitPriceAdena: orePriceStr.trim() ? Number(orePriceStr) : null,
        castleTaxPct: castleTax,
        marketSellPricePerShot: marketShotPriceStr.trim() ? Number(marketShotPriceStr) : null,
      }),
    [shotRecipeId, targetShots, ownedCrystals, castleTax, crystalPriceStr, orePriceStr, marketShotPriceStr],
  )

  const [crystItemName, setCrystItemName] = useState('Karmian Gloves (C-Grade)')
  const [crystGrade, setCrystGrade] = useState<ShotGrade>('C')
  const [crystYield, setCrystYield] = useState(112)
  const [crystBuyStr, setCrystBuyStr] = useState('')
  const [crystMarketStr, setCrystMarketStr] = useState('')

  const crystResult = useMemo(
    () =>
      calculateCrystallization({
        itemName: crystItemName,
        grade: crystGrade,
        crystalCount: crystYield,
        itemBuyPriceAdena: crystBuyStr.trim() ? Number(crystBuyStr) : null,
        marketCrystalPriceAdena: crystMarketStr.trim() ? Number(crystMarketStr) : null,
      }),
    [crystItemName, crystGrade, crystYield, crystBuyStr, crystMarketStr],
  )

  if (mode === 'teleport') {
    const originNode = INTERLUDE_TELEPORT_NODES.find((n) => n.id === tpFrom)
    const destNode = INTERLUDE_TELEPORT_NODES.find((n) => n.id === tpTo)
    return (
      <div className="companion-grid">
        <section className="l2-window-box">
          <span className="eyebrow">KAOS TELEPORT PLANNER · REDE DE GATEKEEPERS INTERLUDE C6</span>
          <h2>Comparador de Rotas (Menor Custo vs Menor Número de Teleportes)</h2>

          <div className="form-grid-2" style={{ marginBottom: 10 }}>
            <div className="opportunity-card kaos-loc-host" style={{ minHeight: 74, justifyContent: 'center' }}>
              <LocationBackdrop locationName={originNode?.name} variant="teleport-stop" />
              <span className="eyebrow">ORIGEM</span>
              <strong>{originNode?.name ?? tpFrom}</strong>
            </div>
            <div className="opportunity-card kaos-loc-host" style={{ minHeight: 74, justifyContent: 'center' }}>
              <LocationBackdrop locationName={destNode?.name} variant="teleport-stop" />
              <span className="eyebrow">DESTINO</span>
              <strong>{destNode?.name ?? tpTo}</strong>
            </div>
          </div>

          <div className="form-grid-2">
            <label className="kaos-field">
              <span>Origem</span>
              <select value={tpFrom} onChange={(e) => setTpFrom(e.target.value)}>
                {INTERLUDE_TELEPORT_NODES.map((n) => (
                  <option key={n.id} value={n.id}>{n.name} ({n.kind})</option>
                ))}
              </select>
            </label>
            <label className="kaos-field">
              <span>Destino</span>
              <select value={tpTo} onChange={(e) => setTpTo(e.target.value)}>
                {INTERLUDE_TELEPORT_NODES.map((n) => (
                  <option key={n.id} value={n.id}>{n.name} ({n.kind})</option>
                ))}
              </select>
            </label>
            <label className="kaos-field">
              <span>Nível do Personagem (≤ 40 gratuito retail C6)</span>
              <input
                type="number"
                min={1}
                max={80}
                value={tpLevel}
                onChange={(e) => setTpLevel(Math.max(1, Math.min(80, Number(e.target.value) || 1)))}
              />
            </label>
          </div>

          <div className="sets-action-row" style={{ marginTop: 10 }}>
            <button
              type="button"
              className="detail-action"
              onClick={() =>
                setMapPopup({
                  title: `Destino: ${destNode?.name ?? 'Aden'}`,
                  subtitle: 'Popup contextual — sua rota de teleporte permanece preservada ao fechar.',
                  layers: ['gatekeepers', 'cities', 'dungeons'],
                })
              }
            >
              Visualizar Destino no Mapa (Popup)
            </button>
            <button type="button" className="detail-action ghost" onClick={() => onNavigate('/farm')}>
              Integrar ao Smart Farm
            </button>
          </div>

          {tpComparison.adenaSavings > 0 && (
            <div className="inline-toast" role="status" style={{ marginTop: 10 }}>
              Economia na rota mais barata: <strong>{tpComparison.adenaSavings.toLocaleString('pt-BR')} Adena</strong> em relação ao menor número de saltos!
            </div>
          )}
        </section>

        <section className="l2-window-box">
          <h2>Comparação de Rotas Verificadas</h2>
          <div className="opportunity-list">
            {[
              { title: 'Menor Custo (Adena)', data: tpComparison.cheapest },
              { title: 'Menor Número de Teleportes', data: tpComparison.fewestHops },
            ].map(({ title, data }) => (
              <article key={title} className="opportunity-card">
                <div className="opp-head">
                  <strong>{title}</strong>
                  <span className="hit-kind">
                    {data.found ? `${data.totalCostAdena.toLocaleString('pt-BR')} Adena · ${data.hops} salto(s)` : 'Sem rota direta'}
                  </span>
                </div>
                {data.found && data.steps.length > 0 ? (
                  <ol className="map-route-list">
                    {data.steps.map((st) => (
                      <li key={`${st.edgeId}-${st.to.id}`} className="kaos-loc-host" style={{ padding: '7px 10px', borderRadius: 8 }}>
                        <LocationBackdrop locationName={st.to.name} variant="teleport-stop" />
                        <span>
                          {st.from.name} → <strong>{st.to.name}</strong> ({st.costAdena.toLocaleString('pt-BR')} Adena)
                        </span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p>{data.found ? 'Origem e destino são o mesmo local.' : 'Nenhuma conexão Gatekeeper cadastrada para este par.'}</p>
                )}
              </article>
            ))}
          </div>
        </section>
        <ContextualMapModal
          open={Boolean(mapPopup)}
          title={mapPopup?.title ?? 'Mapa Contextual'}
          subtitle={mapPopup?.subtitle}
          entitySlug={destNode?.regionSlug}
          layers={mapPopup?.layers ?? ['gatekeepers', 'cities']}
          initialNavMode="walk-gk"
          initialWaypoints={
            originNode && destNode
              ? [
                  {
                    id: `tp-orig-${originNode.id}`,
                    label: originNode.name,
                    worldX: originNode.worldX,
                    worldY: originNode.worldY,
                    worldZ: -3400,
                    kind: 'origin',
                  },
                  {
                    id: `tp-dest-${destNode.id}`,
                    label: destNode.name,
                    worldX: destNode.worldX,
                    worldY: destNode.worldY,
                    worldZ: -3400,
                    kind: 'destination',
                  },
                ]
              : undefined
          }
          fullMapHref={buildRoute('map', destNode?.regionSlug)}
          onClose={() => setMapPopup(null)}
          onNavigate={onNavigate}
        />
      </div>
    )
  }

  if (mode === 'soul-crystal') {
    return (
      <div className="companion-grid">
        <section className="l2-window-box">
          <span className="eyebrow">KAOS SOUL CRYSTAL PLANNER · ESTÁGIOS 0 → 13 INTERLUDE C6</span>
          <h2>Planejamento de Evolução do Soul Crystal</h2>
          <div className="form-grid-2">
            <label className="kaos-field">
              <span>Estágio Atual (0–12)</span>
              <input
                type="number"
                min={0}
                max={12}
                value={scFrom}
                onChange={(e) => setScFrom(Math.max(0, Math.min(12, Number(e.target.value) || 0)))}
              />
            </label>
            <label className="kaos-field">
              <span>Estágio Alvo (1–13)</span>
              <input
                type="number"
                min={1}
                max={13}
                value={scTo}
                onChange={(e) => setScTo(Math.max(1, Math.min(13, Number(e.target.value) || 1)))}
              />
            </label>
          </div>

          <div className="opportunity-list" style={{ marginTop: 10 }}>
            {scPath.map((stage) => (
              <article key={`${stage.fromStage}-${stage.toStage}`} className="opportunity-card">
                <div className="opp-head">
                  <strong>Estágio {stage.fromStage} → {stage.toStage}</strong>
                  <span className="hit-kind">Grades: {stage.weaponGrades.join(' / ')}</span>
                </div>
                <p>
                  <strong>Regra:</strong> {stage.ruleLabel} · <strong>Chance:</strong> {stage.chanceLabel}
                </p>
                <ul className="bonus-list">
                  {stage.recommendedTargets.map((t) => (
                    <li key={t.npcId}>
                      <strong>{t.name}</strong> (#{t.npcId} · Nv.{t.level} · {t.kind}) — {t.location}{' '}
                      <small>({t.verifiedSource})</small>
                    </li>
                  ))}
                </ul>
                <small>{stage.notes}</small>
              </article>
            ))}
          </div>
        </section>

        <section className="l2-window-box">
          <span className="eyebrow">SPECIAL ABILITIES (SA) & GEMSTONES · INTERLUDE C6</span>
          <h2>Requisitos por Grade de Arma</h2>
          <table className="kaos-table">
            <thead>
              <tr>
                <th>Grade</th>
                <th>Estágio</th>
                <th>Gemstones</th>
                <th>Instalador</th>
              </tr>
            </thead>
            <tbody>
              {SA_GEMSTONE_TABLE_C6.map((row) => (
                <tr key={row.grade}>
                  <td><GradeBadge grade={row.grade} compact /><br /><small>{row.tierLabel}</small></td>
                  <td>Stage {row.requiredStage}</td>
                  <td>{row.gemstoneQtyRange}</td>
                  <td>{row.npcInstaller}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="sets-action-row" style={{ marginTop: 10 }}>
            <button type="button" className="detail-action ghost" onClick={() => onNavigate('/simulator')}>
              Simular SA no Simulador de Personagem
            </button>
            <button
              type="button"
              className="detail-action ghost"
              onClick={() =>
                setMapPopup({
                  title: 'Bosses de Soul Crystal no Mapa de Aden',
                  subtitle: 'Popup contextual — seu planejamento permanece preservado ao fechar.',
                  layers: ['raid-bosses', 'cities'],
                })
              }
            >
              Localizar Bosses no Mapa (Popup)
            </button>
          </div>
        </section>
        <ContextualMapModal
          open={Boolean(mapPopup)}
          title={mapPopup?.title ?? 'Mapa Contextual'}
          subtitle={mapPopup?.subtitle}
          layers={mapPopup?.layers ?? ['raid-bosses', 'cities']}
          fullMapHref="/map"
          onClose={() => setMapPopup(null)}
          onNavigate={onNavigate}
        />
      </div>
    )
  }

  if (mode === 'market') {
    return (
      <div className="companion-grid">
        <section className="l2-window-box">
          <span className="eyebrow">KAOS MARKET CENTER · ECONOMIA SEPARADA POR SERVIDOR (ZERO PREÇOS INVENTADOS)</span>
          <h2>Registrar Preço Real de Mercado</h2>
          <p className="window-note">
            Nunca exibimos preços artificiais ou ganhos/hora fictícios. Registre cotações reais do seu servidor distinguindo oferta manual de transação confirmada.
          </p>
          <div className="form-grid-2">
            <label className="kaos-field">
              <span>Item / Material</span>
              <input placeholder="Ex.: Crystal: D-Grade, Cokes, Mithril Alloy…" value={mktItem} onChange={(e) => setMktItem(e.target.value)} />
            </label>
            <label className="kaos-field">
              <span>Servidor</span>
              <input placeholder="Nome do servidor Interlude" value={mktServer} onChange={(e) => setMktServer(e.target.value)} />
            </label>
            <label className="kaos-field">
              <span>Preço Unitário (Adena)</span>
              <input type="number" min={1} placeholder="Ex.: 650" value={mktPrice} onChange={(e) => setMktPrice(e.target.value)} />
            </label>
            <label className="kaos-field">
              <span>Tipo de Evidência</span>
              <select value={mktKind} onChange={(e) => setMktKind(e.target.value as MarketPriceEntry['kind'])}>
                <option value="oferta-manual">Oferta Manual (Loja/Chat)</option>
                <option value="transacao-confirmada">Transação Confirmada</option>
              </select>
            </label>
          </div>
          <button type="button" className="detail-action" style={{ marginTop: 10 }} onClick={addMarketEntry}>
            + Registrar Cotação Real
          </button>
        </section>

        <section className="l2-window-box">
          <h2>Histórico de Cotações Registradas ({marketEntries.length})</h2>
          {marketEntries.length === 0 ? (
            <p className="window-note">
              Nenhuma cotação registrada ainda. Adicione a primeira cotação real do seu servidor ao lado.
            </p>
          ) : (
            <table className="kaos-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Servidor</th>
                  <th>Preço</th>
                  <th>Origem</th>
                  <th>Data</th>
                </tr>
              </thead>
              <tbody>
                {marketEntries.map((entry) => (
                  <tr key={entry.id}>
                    <td><strong>{entry.itemName}</strong></td>
                    <td>{entry.serverName}</td>
                    <td>{entry.priceAdena.toLocaleString('pt-BR')} Adena</td>
                    <td><span className="hit-kind">{entry.kind}</span></td>
                    <td>{new Date(entry.updatedAtIso).toLocaleDateString('pt-BR')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    )
  }

  return (
    <div className="companion-grid">
      <section className="l2-window-box">
        <span className="eyebrow">CALCULADORA ECONÔMICA DE SHOTS · INTERLUDE C6 (ZERO PREÇOS INVENTADOS)</span>
        <h2>Soulshots, Spiritshots & Blessed Spiritshots</h2>

        <div className="form-grid-2">
          <label className="kaos-field">
            <span>Receita Interlude C6</span>
            <select value={shotRecipeId} onChange={(e) => setShotRecipeId(e.target.value)}>
              {INTERLUDE_SHOT_RECIPES.map((r) => (
                <option key={r.id} value={r.id}>
                  [{r.grade}] {r.name} ({r.crystalsPerCraft} Cryst + {r.orePerCraft} Ore → {r.yieldPerCraft})
                </option>
              ))}
            </select>
          </label>
          <label className="kaos-field">
            <span>Quantidade Desejada de Shots</span>
            <input
              type="number"
              min={1}
              value={targetShots}
              onChange={(e) => setTargetShots(Math.max(1, Number(e.target.value) || 1))}
            />
          </label>
          <label className="kaos-field">
            <span>Crystals Já em Estoque</span>
            <input
              type="number"
              min={0}
              value={ownedCrystals}
              onChange={(e) => setOwnedCrystals(Math.max(0, Number(e.target.value) || 0))}
            />
          </label>
          <label className="kaos-field">
            <span>Taxa do Castelo (% · NPC Ore base {shotResult.recipe.npcBaseOrePriceAdena}a)</span>
            <input
              type="number"
              min={0}
              max={25}
              value={castleTax}
              onChange={(e) => setCastleTax(Math.max(0, Math.min(25, Number(e.target.value) || 0)))}
            />
          </label>
          <label className="kaos-field">
            <span>Preço Real do Crystal (Adena · seu servidor)</span>
            <input
              type="number"
              min={0}
              placeholder="Ex.: 650"
              value={crystalPriceStr}
              onChange={(e) => setCrystalPriceStr(e.target.value)}
            />
          </label>
          <label className="kaos-field">
            <span>Preço Unit. {shotResult.recipe.oreType} (vazio = NPC {shotResult.effectiveOreUnitPrice}a)</span>
            <input
              type="number"
              min={0}
              placeholder={`${shotResult.effectiveOreUnitPrice} (NPC + taxa)`}
              value={orePriceStr}
              onChange={(e) => setOrePriceStr(e.target.value)}
            />
          </label>
          <label className="kaos-field" style={{ gridColumn: '1 / -1' }}>
            <span>Preço de Mercado / Venda por Shot (opcional — compara Compra vs Fabricação)</span>
            <input
              type="number"
              min={0}
              step="0.1"
              placeholder="Deixe vazio se desconhecido (não inventamos preços)"
              value={marketShotPriceStr}
              onChange={(e) => setMarketShotPriceStr(e.target.value)}
            />
          </label>
        </div>

        <dl className="meta-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginTop: 10 }}>
          <div><dt>Crafts / Produção</dt><dd>{shotResult.craftsNeeded}× ({shotResult.totalShotsProduced.toLocaleString('pt-BR')} shots)</dd></div>
          <div><dt>Crystals ({shotResult.recipe.crystalGrade})</dt><dd>{shotResult.totalCrystalsNeeded} (comprar {shotResult.crystalsToBuy})</dd></div>
          <div><dt>{shotResult.recipe.oreType}</dt><dd>{shotResult.totalOreNeeded.toLocaleString('pt-BR')} ({shotResult.effectiveOreUnitPrice}a/un)</dd></div>
          <div><dt>Custo / Shot</dt><dd>{shotResult.costPerShotAdena !== null ? `${shotResult.costPerShotAdena} Adena` : '—'}</dd></div>
          <div><dt>Custo Desembolso</dt><dd>{shotResult.totalCraftCostAdena !== null ? `${shotResult.totalCraftCostAdena.toLocaleString('pt-BR')} a` : '—'}</dd></div>
          <div><dt>Margem / Lucro</dt><dd>{shotResult.marginPct !== null ? `${shotResult.marginPct}% (${shotResult.netProfitAdena?.toLocaleString('pt-BR')}a)` : 'Preço de mercado não informado'}</dd></div>
        </dl>

        <p className="window-note" style={{ marginTop: 8 }}>{shotResult.priceNote}</p>
      </section>

      <section className="l2-window-box">
        <span className="eyebrow">CALCULADORA DE CRISTALIZAÇÃO · WARSMITH / DWARF</span>
        <h2>Custo por Crystal & Viabilidade de Quebra</h2>
        <div className="form-grid-2">
          <label className="kaos-field">
            <span>Item Alvo</span>
            <input value={crystItemName} onChange={(e) => setCrystItemName(e.target.value)} />
          </label>
          <label className="kaos-field">
            <span>Grade</span>
            <select value={crystGrade} onChange={(e) => setCrystGrade(e.target.value as ShotGrade)}>
              {(['D', 'C', 'B', 'A', 'S'] as const).map((g) => <option key={g} value={g}>Crystal: {g}-Grade</option>)}
            </select>
          </label>
          <label className="kaos-field">
            <span>Rendimento em Crystals</span>
            <input type="number" min={1} value={crystYield} onChange={(e) => setCrystYield(Math.max(1, Number(e.target.value) || 1))} />
          </label>
          <label className="kaos-field">
            <span>Preço de Compra do Item (Adena)</span>
            <input type="number" min={0} placeholder="Opcional" value={crystBuyStr} onChange={(e) => setCrystBuyStr(e.target.value)} />
          </label>
          <label className="kaos-field" style={{ gridColumn: '1 / -1' }}>
            <span>Preço de Mercado do Crystal {crystGrade} (Adena)</span>
            <input type="number" min={0} placeholder="Opcional" value={crystMarketStr} onChange={(e) => setCrystMarketStr(e.target.value)} />
          </label>
        </div>

        <dl className="meta-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginTop: 10 }}>
          <div><dt>Custo / Crystal</dt><dd>{crystResult.costPerCrystal !== null ? `${crystResult.costPerCrystal} a` : '—'}</dd></div>
          <div><dt>Valor Bruto Crystals</dt><dd>{crystResult.totalMarketValue !== null ? `${crystResult.totalMarketValue.toLocaleString('pt-BR')} a` : '—'}</dd></div>
          <div><dt>Saldo Cristalização</dt><dd>{crystResult.profitAdena !== null ? `${crystResult.profitAdena >= 0 ? '+' : ''}${crystResult.profitAdena.toLocaleString('pt-BR')} a` : 'Informe preços'}</dd></div>
        </dl>
      </section>
    </div>
  )
}
