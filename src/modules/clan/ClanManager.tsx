import { useState } from 'react'
import {
  canAccessClan,
  canManageOfficialComms,
  loadTenantRegistry,
  saveTenantRegistry,
  type AuthSession,
  type ManagedClan,
} from '../../lib/authRbac'
import { useI18n } from '../../lib/i18nContext'
import { useToast } from '../../lib/toastContext'
import { WebhookStudio } from './WebhookStudio'
import {
  CONDITION_OPTIONS,
  DELIVERY_STATE_LABELS,
  duplicateWorkflowRule,
  EVENT_OPTIONS,
  loadWorkflowStore,
  PLATFORM_OPTIONS,
  saveDestinationSecret,
  saveWorkflowStore,
  testWorkflowRuleDelivery,
  type WorkflowConditionKind,
  type WorkflowEventKind,
  type WorkflowRule,
} from '../../lib/workflowBuilder'

interface ClanManagerProps {
  session: AuthSession
  onRequestAuthModal: () => void
  onNavigate: (to: string) => void
}

export function ClanManager({ session, onRequestAuthModal, onNavigate }: ClanManagerProps) {
  const { locale, t } = useI18n()
  const { pushToast } = useToast()
  const [registry, setRegistry] = useState(loadTenantRegistry)
  const [workflowStore, setWorkflowStore] = useState(loadWorkflowStore)
  const [activeTab, setActiveTab] = useState<'studio' | 'overview' | 'workflows' | 'destinations' | 'history'>('studio')
  const [setupClanName, setSetupClanName] = useState('')
  const [setupClanTag, setSetupClanTag] = useState('')
  const [newRuleName, setNewRuleName] = useState('')
  const [newRuleEvent, setNewRuleEvent] = useState<WorkflowEventKind>('craft_completed')
  const [newRuleCondition, setNewRuleCondition] = useState<WorkflowConditionKind>('grade_a_or_s')
  const [newRuleTitle, setNewRuleTitle] = useState('Conquista do Clan')
  const [newRuleBody, setNewRuleBody] = useState('{{player}} concluiu {{item}}.')
  const [newRuleDestId, setNewRuleDestId] = useState<string>(() => loadWorkflowStore().destinations[0]?.id ?? '')
  const [secretInputs, setSecretInputs] = useState<Record<string, string>>({})

  if (!session.authenticated) {
    return (
      <div className="companion-page" id="catalogo">
        <section className="l2-window-box" style={{ maxInlineSize: 640, margin: '24px auto', textAlign: 'center' }}>
          <span className="eyebrow">ACESSO PRIVADO DO CLAN</span>
          <h2>{t('clan.title')}</h2>
          <p className="window-note">{t('auth.privateLocked')}</p>
          <div className="sets-action-row" style={{ justifyContent: 'center' }}>
            <button type="button" className="detail-action" onClick={onRequestAuthModal}>
              {t('auth.login')}
            </button>
            <button type="button" className="detail-action ghost" onClick={() => onNavigate('/portal')}>
              {t('common.backPortal')}
            </button>
          </div>
        </section>
      </div>
    )
  }

  const accessibleClans = registry.clans.filter((c) => canAccessClan(session, c.id))
  const myClan = accessibleClans[0]
  const effectiveClanId = myClan?.id ?? session.clanId ?? (session.role === 'admin' ? 'clan-admin-workspace' : null)
  const effectiveClanName = myClan ? `${myClan.name} [${myClan.tag}]` : 'Meu Clan'
  const myCps = myClan ? registry.cps.filter((cp) => cp.clanId === myClan.id) : []
  const isOfficialCommsOwner = effectiveClanId ? canManageOfficialComms(session, effectiveClanId) : false

  const clanDestinations = effectiveClanId ? workflowStore.destinations.filter((d) => d.clanId === effectiveClanId) : []
  const clanRules = effectiveClanId ? workflowStore.rules.filter((r) => r.clanId === effectiveClanId) : []
  const clanHistory = effectiveClanId ? workflowStore.history.filter((h) => h.clanId === effectiveClanId) : []

  const registerInitialClanProfile = () => {
    if (!effectiveClanId || (!isOfficialCommsOwner && session.role !== 'admin')) return
    const cleanName = setupClanName.trim()
    if (!cleanName) {
      pushToast('Informe o nome do Clan para concluir o cadastro inicial.', { tone: 'warning' })
      return
    }
    const created: ManagedClan = {
      id: effectiveClanId,
      serverId: session.serverId ?? 'srv-custom',
      name: cleanName,
      tag: setupClanTag.trim().toUpperCase().slice(0, 6) || cleanName.slice(0, 4).toUpperCase(),
      crestLabel: cleanName.slice(0, 2).toUpperCase(),
      authorizedLeaderGoogleEmail: session.linkedGoogleEmail ?? '',
      leaderDisplayName: session.displayName,
      status: 'ativo',
      cpIds: [],
      announcements: [],
    }
    const nextReg = { ...registry, clans: [created, ...registry.clans] }
    setRegistry(nextReg)
    saveTenantRegistry(nextReg)
    setSetupClanName('')
    setSetupClanTag('')
    pushToast(`Perfil do Clan "${created.name}" ativado com sucesso.`)
  }

  const addWorkflowRule = () => {
    if (!isOfficialCommsOwner || !myClan || !newRuleName.trim()) return
    const rule: WorkflowRule = {
      id: `wf-${Date.now().toString(36)}`,
      clanId: myClan.id,
      name: newRuleName.trim(),
      enabled: true,
      event: newRuleEvent,
      condition: newRuleCondition,
      templateTitle: newRuleTitle.trim() || 'Aviso Oficial',
      templateBody: newRuleBody.trim() || '{{summary}}',
      destinationId: newRuleDestId || clanDestinations[0]?.id || '',
      updatedAt: new Date().toISOString(),
    }
    const next = { ...workflowStore, rules: [rule, ...workflowStore.rules] }
    setWorkflowStore(next)
    saveWorkflowStore(next)
    setNewRuleName('')
    pushToast(`Fluxo "${rule.name}" criado na Central de Comunicação.`)
  }

  const toggleRule = (ruleId: string) => {
    if (!isOfficialCommsOwner) return
    const next = {
      ...workflowStore,
      rules: workflowStore.rules.map((r) => (r.id === ruleId ? { ...r, enabled: !r.enabled } : r)),
    }
    setWorkflowStore(next)
    saveWorkflowStore(next)
    pushToast('Estado do fluxo atualizado.', { tone: 'info' })
  }

  const runTestDelivery = async (ruleId: string) => {
    if (!isOfficialCommsOwner) return
    const { store: updated, record } = await testWorkflowRuleDelivery(workflowStore, ruleId)
    setWorkflowStore(updated)
    pushToast(
      `Teste registrado: ${DELIVERY_STATE_LABELS[record.status]} (${record.destinationName}).`,
      { tone: record.status === 'aceito-provedor' ? 'success' : 'warning' },
    )
  }

  return (
    <div className="companion-page" id="catalogo">
      <section className="companion-banner">
        <div>
          <span className="eyebrow">CLAN TOOLS · HIERARQUIA, PERMISSÕES E DISCORD CENTER</span>
          <h2>{myClan ? `${myClan.name} [${myClan.tag}]` : t('clan.title')}</h2>
          <p>
            Conectado como <strong>{session.displayName}</strong> · Papel validado no servidor:{' '}
            <strong>
              {session.role === 'admin'
                ? 'Administrador'
                : session.role === 'clan-leader'
                  ? 'Líder do Clã'
                  : session.role === 'cp-leader'
                    ? 'Líder de CP'
                    : 'Membro'}
            </strong>{' '}
            · Líder do Clã: <strong>{myClan?.leaderDisplayName ?? '—'}</strong>
          </p>
        </div>
        <div className="filter-pills" role="tablist" aria-label="Abas de Clan Tools">
          <button type="button" role="tab" aria-selected={activeTab === 'studio'} className={`pill ${activeTab === 'studio' ? 'is-active' : ''}`} onClick={() => setActiveTab('studio')}>
            Discord Center
          </button>
          <button type="button" role="tab" aria-selected={activeTab === 'overview'} className={`pill ${activeTab === 'overview' ? 'is-active' : ''}`} onClick={() => setActiveTab('overview')}>
            Visão Geral & CPs
          </button>
          <button type="button" role="tab" aria-selected={activeTab === 'workflows'} className={`pill ${activeTab === 'workflows' ? 'is-active' : ''}`} onClick={() => setActiveTab('workflows')}>
            Automações ({clanRules.length})
          </button>
          <button type="button" role="tab" aria-selected={activeTab === 'destinations'} className={`pill ${activeTab === 'destinations' ? 'is-active' : ''}`} onClick={() => setActiveTab('destinations')}>
            Destinos ({clanDestinations.length})
          </button>
          <button type="button" role="tab" aria-selected={activeTab === 'history'} className={`pill ${activeTab === 'history' ? 'is-active' : ''}`} onClick={() => setActiveTab('history')}>
            Histórico ({clanHistory.length})
          </button>
        </div>
      </section>

      {!myClan && effectiveClanId && (
        <section className="l2-window-box" style={{ marginBottom: 14 }}>
          <span className="eyebrow">CONFIGURAÇÃO INICIAL DO CLAN</span>
          <h3>Nenhum perfil de Clan registrado ainda</h3>
          <p className="window-note">
            Seu acesso está autenticado para o espaço do Clã. Defina o nome e a tag do Clã abaixo para personalizar o mural, CPs e o Discord Center.
          </p>
          {(isOfficialCommsOwner || session.role === 'admin') && (
            <div className="inline-add-bar" style={{ borderBlockStart: 0, paddingBlockStart: 6 }}>
              <input placeholder="Nome do Clan (ex.: Guardiões de Aden)" value={setupClanName} onChange={(e) => setSetupClanName(e.target.value)} />
              <input placeholder="Tag (ex.: KAOS)" maxLength={6} style={{ maxWidth: 120 }} value={setupClanTag} onChange={(e) => setSetupClanTag(e.target.value)} />
              <button type="button" className="detail-action" onClick={registerInitialClanProfile}>
                Ativar Perfil do Clan
              </button>
            </div>
          )}
        </section>
      )}

      {effectiveClanId && activeTab === 'studio' && (
        <WebhookStudio
          clanId={effectiveClanId}
          clanName={effectiveClanName}
          canManage={isOfficialCommsOwner}
          defaultLocale={locale}
        />
      )}

      {myClan && activeTab === 'overview' && (
        <div className="companion-grid">
          <section className="l2-window-box">
            <span className="eyebrow">CONSTANT PARTIES DO CLAN</span>
            <h3>CPs Autorizadas ({myCps.length})</h3>
            <div className="opportunity-list">
              {myCps.map((cp) => (
                <article key={cp.id} className="opportunity-card">
                  <div className="opp-head">
                    <span className="hit-kind">CP</span>
                    <strong>{cp.name}</strong>
                    <small>Líder: {cp.leaderName}</small>
                  </div>
                  <p>{cp.memberDiscordIds.length} integrante(s) vinculados.</p>
                </article>
              ))}
            </div>
          </section>

          <section className="l2-window-box">
            <span className="eyebrow">COMUNICADOS OFICIAIS</span>
            <h3>Mural Privado do Clan</h3>
            <div className="opportunity-list">
              {myClan.announcements.map((a) => (
                <article key={a.id} className="opportunity-card">
                  <strong>{a.title}</strong>
                  <p>{a.body}</p>
                  <small>Publicado por {a.author}</small>
                </article>
              ))}
            </div>
          </section>
        </div>
      )}

      {myClan && activeTab === 'workflows' && (
        <section className="l2-window-box">
          <div className="window-head-row">
            <div>
              <span className="eyebrow">KAOS VISUAL WORKFLOW BUILDER · EVENTO → CONDIÇÃO → TEMPLATE → DESTINO → ENTREGA</span>
              <h3>Automações Oficiais de Comunicação (Sem JSON)</h3>
            </div>
            {!isOfficialCommsOwner && <span className="mini-tag spoil">Somente leitura (Exclusivo do Líder do Clan)</span>}
          </div>

          {!isOfficialCommsOwner && (
            <div className="cp-gap-alert">
              <strong>Permissão restrita:</strong> {t('clan.commsExclusive')}
            </div>
          )}

          {isOfficialCommsOwner && (
            <div className="workflow-creator-box">
              <div className="form-grid-2">
                <label className="kaos-field">
                  <span>Nome da Automação</span>
                  <input placeholder="Ex.: Alerta de Craft Grade S" value={newRuleName} onChange={(e) => setNewRuleName(e.target.value)} />
                </label>
                <label className="kaos-field">
                  <span>1. Evento</span>
                  <select aria-label="Evento do workflow" value={newRuleEvent} onChange={(e) => setNewRuleEvent(e.target.value as WorkflowEventKind)}>
                    {EVENT_OPTIONS.map((ev) => <option key={ev.id} value={ev.id}>{ev.label}</option>)}
                  </select>
                </label>
                <label className="kaos-field">
                  <span>2. Condição</span>
                  <select aria-label="Condição do workflow" value={newRuleCondition} onChange={(e) => setNewRuleCondition(e.target.value as WorkflowConditionKind)}>
                    {CONDITION_OPTIONS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                  </select>
                </label>
                <label className="kaos-field">
                  <span>4. Destino</span>
                  <select aria-label="Destino do workflow" value={newRuleDestId} onChange={(e) => setNewRuleDestId(e.target.value)}>
                    {clanDestinations.map((d) => <option key={d.id} value={d.id}>{d.name} ({d.channelLabel})</option>)}
                  </select>
                </label>
                <label className="kaos-field">
                  <span>3. Título da Mensagem</span>
                  <input value={newRuleTitle} onChange={(e) => setNewRuleTitle(e.target.value)} />
                </label>
                <label className="kaos-field">
                  <span>3. Corpo do Template</span>
                  <input value={newRuleBody} onChange={(e) => setNewRuleBody(e.target.value)} />
                </label>
              </div>
              <button type="button" className="detail-action" onClick={addWorkflowRule}>+ Criar Automação Visual</button>
            </div>
          )}

          <div className="workflow-cards-list">
            {clanRules.map((rule) => {
              const evLabel = EVENT_OPTIONS.find((e) => e.id === rule.event)?.label ?? rule.event
              const condLabel = CONDITION_OPTIONS.find((c) => c.id === rule.condition)?.label ?? rule.condition
              const dest = clanDestinations.find((d) => d.id === rule.destinationId)
              return (
                <article key={rule.id} className={`workflow-card ${rule.enabled ? 'is-enabled' : 'is-disabled'}`}>
                  <header className="window-head-row">
                    <strong>{rule.name}</strong>
                    <div className="filter-pills">
                      <span className={`mini-tag ${rule.enabled ? 'drop' : ''}`}>{rule.enabled ? 'Ativo' : 'Pausado'}</span>
                      {isOfficialCommsOwner && (
                        <>
                          <button type="button" className="pill" onClick={() => toggleRule(rule.id)}>
                            {rule.enabled ? 'Desativar' : 'Ativar'}
                          </button>
                          <button
                            type="button"
                            className="pill"
                            onClick={() => {
                              setWorkflowStore(duplicateWorkflowRule(workflowStore, rule.id))
                              pushToast('Automação duplicada.', { tone: 'info' })
                            }}
                          >
                            Duplicar
                          </button>
                          <button type="button" className="pill is-active" onClick={() => runTestDelivery(rule.id)}>
                            Testar Entrega
                          </button>
                        </>
                      )}
                    </div>
                  </header>

                  <div className="workflow-pipeline" aria-label="Fluxo visual da automação">
                    <div className="wf-node"><small>EVENTO</small><strong>{evLabel}</strong></div>
                    <span className="wf-arrow" aria-hidden="true">→</span>
                    <div className="wf-node"><small>CONDIÇÃO</small><strong>{condLabel}</strong></div>
                    <span className="wf-arrow" aria-hidden="true">→</span>
                    <div className="wf-node"><small>TEMPLATE</small><strong>{rule.templateTitle}</strong></div>
                    <span className="wf-arrow" aria-hidden="true">→</span>
                    <div className="wf-node"><small>DESTINO</small><strong>{dest?.name ?? 'Não vinculado'}</strong></div>
                  </div>
                </article>
              )
            })}
          </div>
        </section>
      )}

      {myClan && activeTab === 'destinations' && (
        <section className="l2-window-box">
          <span className="eyebrow">DESTINOS DE ENTREGA · CREDENCIAIS PROTEGIDAS</span>
          <h3>Canais e Provedores do Clan</h3>
          <p className="window-note">
            URLs e tokens secretos nunca são exibidos por completo após o salvamento. Webhooks comuns do Discord entregam somente em canais autorizados (nunca DM individual).
          </p>
          <div className="opportunity-list">
            {clanDestinations.map((dest) => {
              const platInfo = PLATFORM_OPTIONS.find((p) => p.id === dest.platform)
              return (
                <article key={dest.id} className="opportunity-card">
                  <div className="opp-head">
                    <span className="hit-kind">{platInfo?.label ?? dest.platform}</span>
                    <strong>{dest.name}</strong>
                    <small>Canal: {dest.channelLabel} · Destino salvo: {dest.maskedPreview}</small>
                  </div>
                  <p>{platInfo?.note}</p>
                  {isOfficialCommsOwner && dest.platform !== 'internal' && (
                    <div className="inline-add-bar">
                      <input
                        type="password"
                        aria-label={`Nova URL segura para ${dest.name}`}
                        placeholder="Cole a URL HTTPS autorizada (será mascarada ao salvar)…"
                        value={secretInputs[dest.id] ?? ''}
                        onChange={(e) => setSecretInputs((prev) => ({ ...prev, [dest.id]: e.target.value }))}
                      />
                      <button
                        type="button"
                        className="detail-action"
                        onClick={() => {
                          const raw = secretInputs[dest.id] ?? ''
                          setWorkflowStore(saveDestinationSecret(workflowStore, dest.id, raw))
                          setSecretInputs((prev) => ({ ...prev, [dest.id]: '' }))
                          pushToast('Destino salvo e credencial mascarada com segurança.')
                        }}
                      >
                        Salvar Destino
                      </button>
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        </section>
      )}

      {myClan && activeTab === 'history' && (
        <section className="l2-window-box">
          <span className="eyebrow">TRANSPARÊNCIA DE ENTREGAS</span>
          <h3>Histórico Visual de Comunicação ({clanHistory.length})</h3>
          <p className="window-note">
            Estados transparentes: Aguardando, Enviando, Aceito pelo provedor, Falhou, Reagendado e Cancelado. Aceitação pelo provedor não garante leitura pelo destinatário.
          </p>
          {clanHistory.length === 0 ? (
            <p className="window-note">Nenhum disparo registrado ainda. Use “Testar Entrega” em um fluxo para validar o canal.</p>
          ) : (
            <table className="kaos-table">
              <thead>
                <tr><th>Horário</th><th>Fluxo</th><th>Destino</th><th>Estado</th><th>Resultado</th></tr>
              </thead>
              <tbody>
                {clanHistory.map((h) => (
                  <tr key={h.id}>
                    <td>{new Date(h.timestamp).toLocaleTimeString('pt-BR')}</td>
                    <td><strong>{h.ruleName}</strong></td>
                    <td>{h.destinationName}</td>
                    <td><span className="hit-kind">{DELIVERY_STATE_LABELS[h.status]}</span></td>
                    <td>{h.errorDetail ? `${h.errorDetail} — ${h.resultNote}` : h.resultNote}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}
    </div>
  )
}
