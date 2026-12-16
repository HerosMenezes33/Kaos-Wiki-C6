import { useEffect, useMemo, useState } from 'react'
import { SUPPORTED_LOCALES, type LocaleCode } from '../../lib/i18n'
import { useToast } from '../../lib/toastContext'
import {
  buildDiscordWirePayload,
  buildDraftFromRealEntity,
  buildTemplateDraft,
  consumeShareToWebhookStudio,
  createEmptyDraft,
  detectMassMentionViolation,
  DISCORD_LIMITS,
  discordColorToHex,
  getWebhookEntityPickers,
  hexToDiscordColor,
  loadWebhookStudioStore,
  parseDiscohookJson,
  registerWebhookDestination,
  saveWebhookStudioStore,
  validateDiscordWebhookPayload,
  type DiscordWebhookDraft,
  type WebhookStudioDeliveryLog,
  type WebhookStudioDeliveryStatus,
} from '../../lib/webhookStudio'

interface WebhookStudioProps {
  clanId: string
  clanName: string
  canManage: boolean
  defaultLocale: LocaleCode
}

const DELIVERY_STATUS_META: Record<WebhookStudioDeliveryStatus, { label: string; badge: string }> = {
  previa: { label: 'Prévia (não enviado)', badge: 'subtle' },
  'aguardando-confirmacao': { label: 'Aguardando confirmação', badge: 'warning' },
  'na-fila': { label: 'Na fila de envio', badge: 'warning' },
  enviado: { label: 'Enviado ao relay', badge: 'subtle' },
  'aceito-discord': { label: 'Aceito pelo Discord', badge: 'ok' },
  falha: { label: 'Falha na entrega', badge: 'danger' },
  'rate-limit': { label: 'Limite de requisições (429)', badge: 'danger' },
}

export function WebhookStudio({ clanId, clanName, canManage, defaultLocale }: WebhookStudioProps) {
  const { pushToast } = useToast()
  const [store, setStore] = useState(loadWebhookStudioStore)
  const [advancedMode, setAdvancedMode] = useState(false)
  const [draft, setDraft] = useState<DiscordWebhookDraft>(() => {
    const handedOff = consumeShareToWebhookStudio()
    return handedOff ?? buildTemplateDraft('raid', clanName)
  })
  const [selectedDestId, setSelectedDestId] = useState<string>('')
  const [useServerTestHook, setUseServerTestHook] = useState(false)
  const [hasServerTestHook, setHasServerTestHook] = useState(false)

  // Cadastro de novo destino
  const [addingDest, setAddingDest] = useState(false)
  const [destName, setDestName] = useState('')
  const [destChannel, setDestChannel] = useState('#avisos-clan')
  const [destLang, setDestLang] = useState<LocaleCode>(defaultLocale)
  const [destRecipients, setDestRecipients] = useState('Membros do Clan')
  const [destUrl, setDestUrl] = useState('')

  // Seleção de entidade real C6
  const pickers = useMemo(() => getWebhookEntityPickers(), [])
  const [entityKind, setEntityKind] = useState<'raid' | 'recipe' | 'quest'>('raid')
  const [entityId, setEntityId] = useState<string>(() => String(pickers.raids[0]?.id ?? ''))

  // Discohook JSON import/export
  const [jsonText, setJsonText] = useState('')
  const [jsonError, setJsonError] = useState('')

  // Confirmação explícita antes de enviar
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [deliveryState, setDeliveryState] = useState<WebhookStudioDeliveryStatus>('previa')
  const [lastDeliveryMessage, setLastDeliveryMessage] = useState('')

  useEffect(() => {
    fetch('/api/webhooks/capabilities')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { ok?: boolean; hasAuthorizedTestWebhook?: boolean } | null) => {
        if (d?.ok && d.hasAuthorizedTestWebhook) setHasServerTestHook(true)
      })
      .catch(() => {
        // Offline/estático
      })
  }, [])

  const clanDests = store.destinations.filter((d) => d.clanId === clanId)
  const activeDest = clanDests.find((d) => d.id === selectedDestId) ?? clanDests[0] ?? null
  const clanLogs = store.logs.filter((l) => l.clanId === clanId)

  const validation = useMemo(() => validateDiscordWebhookPayload(draft), [draft])
  const embed0 = draft.embeds[0] ?? createEmptyDraft().embeds[0]

  const updateEmbed0 = (patch: Partial<typeof embed0>) => {
    setDraft((cur) => ({
      ...cur,
      embeds: [{ ...(cur.embeds[0] ?? createEmptyDraft().embeds[0]), ...patch }, ...cur.embeds.slice(1)],
    }))
    setDeliveryState('previa')
  }

  const handleSaveDestination = () => {
    if (!canManage) return
    if (!destName.trim() || !/^https:\/\//i.test(destUrl.trim())) {
      pushToast('Informe um nome e uma URL HTTPS válida de Webhook do Discord.', { tone: 'error' })
      return
    }
    const next = registerWebhookDestination(store, {
      clanId,
      name: destName,
      channelLabel: destChannel,
      language: destLang,
      recipientsLabel: destRecipients,
      webhookUrl: destUrl,
    })
    setStore(next)
    setSelectedDestId(next.destinations[0]?.id ?? '')
    setDestName('')
    setDestUrl('')
    setAddingDest(false)
    pushToast('Destino salvo com URL mascarada por segurança.')
  }

  const handleApplyRealEntity = () => {
    const built = buildDraftFromRealEntity(entityKind, entityId, clanName)
    if (!built) return
    setDraft(built)
    setDeliveryState('previa')
    pushToast('Prévia preenchida com dados reais Interlude C6 (não enviada).', { tone: 'info' })
  }

  const handleImportDiscohookJson = () => {
    setJsonError('')
    const parsed = parseDiscohookJson(jsonText)
    if (!parsed.ok) {
      setJsonError(parsed.error)
      return
    }
    setDraft(parsed.draft)
    setDeliveryState('previa')
    pushToast('JSON Discohook importado na prévia com sucesso.')
  }

  const handleExportDiscohookJson = () => {
    const exported = JSON.stringify(buildDiscordWirePayload(draft), null, 2)
    setJsonText(exported)
    setJsonError('')
    pushToast('JSON gerado no editor avançado.', { tone: 'info' })
  }

  const executeConfirmedSend = async () => {
    if (!canManage || !validation.valid) return
    if (detectMassMentionViolation(draft)) {
      pushToast('Menções coletivas (@everyone / @here) são bloqueadas por segurança sem autorização explícita.', { tone: 'error' })
      setConfirmOpen(false)
      setDeliveryState('previa')
      return
    }
    if (!useServerTestHook && (!activeDest || !activeDest.webhookUrl)) {
      pushToast('Informe a URL HTTPS do destino nesta sessão (URLs privadas não são persistidas em LocalStorage).', { tone: 'warning' })
      return
    }

    setConfirmOpen(false)
    setDeliveryState('na-fila')
    setLastDeliveryMessage('Na fila — encaminhando ao servidor de relay seguro…')

    const destLabel = useServerTestHook ? 'Webhook de Teste Autorizado (Ambiente)' : activeDest!.name
    const channelLabel = useServerTestHook ? '#teste-autorizado' : activeDest!.channelLabel
    const lang: LocaleCode = useServerTestHook ? defaultLocale : activeDest!.language
    const recipients = useServerTestHook ? 'Canal de Teste Autorizado' : activeDest!.recipientsLabel

    let finalStatus: WebhookStudioDeliveryStatus = 'falha'
    let upstreamStatus: number | null = null
    let detail = 'Falha desconhecida ao contatar relay.'

    try {
      setDeliveryState('enviado')
      const resp = await fetch('/api/webhooks/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          platform: 'discord-webhook',
          useAuthorizedTestWebhook: useServerTestHook,
          targetUrl: useServerTestHook ? undefined : activeDest?.webhookUrl,
          discordPayload: buildDiscordWirePayload(draft),
        }),
      })
      const data = (await resp.json().catch(() => ({}))) as { ok?: boolean; upstreamStatus?: number; error?: string }
      upstreamStatus = data.upstreamStatus ?? resp.status
      if (resp.ok && data.ok) {
        finalStatus = 'aceito-discord'
        detail = `Aceito pelo Discord (HTTP ${upstreamStatus}).`
      } else if (upstreamStatus === 429 || resp.status === 429) {
        finalStatus = 'rate-limit'
        detail = data.error ?? 'Limite de requisições do Discord/relay atingido (HTTP 429). Aguarde antes de reenviar.'
      } else {
        finalStatus = 'falha'
        detail = data.error ?? `Entrega recusada (HTTP ${upstreamStatus}).`
      }
    } catch {
      finalStatus = 'falha'
      detail = 'Servidor local/rede indisponível — nenhuma entrega simulada.'
    }

    setDeliveryState(finalStatus)
    setLastDeliveryMessage(detail)

    const logEntry: WebhookStudioDeliveryLog = {
      id: `whlog-${Date.now().toString(36)}`,
      clanId,
      destinationName: destLabel,
      channelLabel,
      language: lang,
      recipientsLabel: recipients,
      status: finalStatus,
      upstreamStatus,
      detail,
      timestamp: new Date().toISOString(),
    }
    const nextStore = { ...store, logs: [logEntry, ...store.logs].slice(0, 100) }
    setStore(nextStore)
    saveWebhookStudioStore(nextStore)
    pushToast(detail, { tone: finalStatus === 'aceito-discord' ? 'success' : 'error' })
  }

  return (
    <div className="webhook-studio-root">
      <section className="l2-window-box">
        <div className="window-head-row">
          <div>
            <span className="eyebrow">KAOS DISCORD CENTER · COMUNICAÇÃO DO CLÃ (RBAC NO SERVIDOR)</span>
            <h3>Comunicação Direta e Prévia Instantânea — {clanName}</h3>
          </div>
          <div className="filter-pills">
            <button type="button" className={`pill ${!advancedMode ? 'is-active' : ''}`} onClick={() => setAdvancedMode(false)}>
              Modo Simples
            </button>
            <button type="button" className={`pill ${advancedMode ? 'is-active' : ''}`} onClick={() => setAdvancedMode(true)}>
              Editor Avançado & JSON
            </button>
          </div>
        </div>

        {!canManage && (
          <div className="cp-gap-alert">
            <strong>Somente leitura:</strong> apenas o Líder autorizado do Clan pode cadastrar webhooks e confirmar envios externos.
          </div>
        )}

        {/* Passo 1: Destino */}
        <div className="webhook-step-bar">
          <div className="webhook-step-head">
            <strong>1. Destino</strong>
            {canManage && (
              <button type="button" className="pill" onClick={() => setAddingDest((v) => !v)}>
                {addingDest ? 'Cancelar cadastro' : '+ Novo Destino Discord'}
              </button>
            )}
          </div>

          <div className="webhook-dest-meta">
            {clanDests.length > 0 ? (
              <label className="kaos-field" style={{ flex: 1 }}>
                <span>Canal cadastrado</span>
                <select
                  aria-label="Selecionar destino Discord"
                  value={activeDest?.id ?? ''}
                  disabled={useServerTestHook}
                  onChange={(e) => setSelectedDestId(e.target.value)}
                >
                  {clanDests.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.channelLabel} · {d.language} · {d.maskedUrl})
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <p className="window-note">
                Nenhum webhook cadastrado ainda para <strong>{clanName}</strong>. Cadastre um canal autorizado para enviar (a prévia funciona livremente sem envio).
              </p>
            )}

            {hasServerTestHook && canManage && (
              <label className="kaos-field checkbox-inline">
                <input
                  type="checkbox"
                  checked={useServerTestHook}
                  onChange={(e) => setUseServerTestHook(e.target.checked)}
                />
                <span>Usar Webhook de Teste Autorizado (segredo protegido no servidor)</span>
              </label>
            )}
          </div>

          {(activeDest || useServerTestHook) && (
            <div className="cp-summary-chips" aria-label="Contexto do destino selecionado">
              <span>Clan: <strong>{clanName}</strong></span>
              <span>Canal: <strong>{useServerTestHook ? '#teste-autorizado' : activeDest?.channelLabel}</strong></span>
              <span>Idioma: <strong>{useServerTestHook ? defaultLocale : activeDest?.language}</strong></span>
              <span>Destinatários: <strong>{useServerTestHook ? 'Canal de Teste Autorizado' : activeDest?.recipientsLabel}</strong></span>
            </div>
          )}

          {addingDest && canManage && (
            <div className="workflow-creator-box" style={{ marginTop: 10 }}>
              <div className="form-grid-2">
                <label className="kaos-field">
                  <span>Nome do Destino</span>
                  <input placeholder="Ex.: Discord Oficial — Raids" value={destName} onChange={(e) => setDestName(e.target.value)} />
                </label>
                <label className="kaos-field">
                  <span>Canal</span>
                  <input placeholder="#avisos-clan" value={destChannel} onChange={(e) => setDestChannel(e.target.value)} />
                </label>
                <label className="kaos-field">
                  <span>Idioma</span>
                  <select value={destLang} onChange={(e) => setDestLang(e.target.value as LocaleCode)}>
                    {SUPPORTED_LOCALES.map((loc) => (
                      <option key={loc.code} value={loc.code}>{loc.nativeName} ({loc.code})</option>
                    ))}
                  </select>
                </label>
                <label className="kaos-field">
                  <span>Destinatários</span>
                  <input placeholder="Ex.: Membros do Clan / CP Leaders" value={destRecipients} onChange={(e) => setDestRecipients(e.target.value)} />
                </label>
              </div>
              <label className="kaos-field" style={{ marginTop: 8 }}>
                <span>URL do Webhook Discord (HTTPS — mascarada imediatamente ao salvar)</span>
                <input
                  type="password"
                  autoComplete="off"
                  placeholder="https://discord.com/api/webhooks/..."
                  value={destUrl}
                  onChange={(e) => setDestUrl(e.target.value)}
                />
              </label>
              <button type="button" className="detail-action" style={{ marginTop: 8 }} onClick={handleSaveDestination}>
                Salvar Destino Seguro
              </button>
            </div>
          )}
        </div>

        {/* Passo 2: Template ou Entidade Real C6 */}
        <div className="webhook-step-bar">
          <div className="webhook-step-head">
            <strong>2. Origem — Template Rápido ou Entidade Real Interlude C6</strong>
            <div className="filter-pills">
              <button type="button" className="pill" onClick={() => setDraft(buildTemplateDraft('raid', clanName))}>Raid Boss</button>
              <button type="button" className="pill" onClick={() => setDraft(buildTemplateDraft('craft', clanName))}>Craft</button>
              <button type="button" className="pill" onClick={() => setDraft(buildTemplateDraft('cp-event', clanName))}>Evento CP</button>
              <button type="button" className="pill" onClick={() => setDraft(buildTemplateDraft('announcement', clanName))}>Comunicado</button>
            </div>
          </div>

          <div className="inline-add-bar" style={{ borderBlockStart: 0, paddingBlockStart: 4 }}>
            <select
              aria-label="Tipo de entidade real C6"
              value={entityKind}
              onChange={(e) => {
                const nextKind = e.target.value as 'raid' | 'recipe' | 'quest'
                setEntityKind(nextKind)
                if (nextKind === 'raid') setEntityId(String(pickers.raids[0]?.id ?? ''))
                else if (nextKind === 'recipe') setEntityId(pickers.recipes[0]?.key ?? '')
                else setEntityId(pickers.quests[0]?.slug ?? '')
              }}
            >
              <option value="raid">Raid Boss C6 (real)</option>
              <option value="recipe">Receita C6 (real)</option>
              <option value="quest">Quest C6 (real)</option>
            </select>

            <select aria-label="Selecionar entidade real C6" value={entityId} onChange={(e) => setEntityId(e.target.value)}>
              {entityKind === 'raid' && pickers.raids.map((b) => (
                <option key={b.id} value={String(b.id)}>[Lv.{b.level}] {b.name} (#{b.id})</option>
              ))}
              {entityKind === 'recipe' && pickers.recipes.map((r) => (
                <option key={r.key} value={r.key}>[{r.grade}] {r.name}</option>
              ))}
              {entityKind === 'quest' && pickers.quests.map((q) => (
                <option key={q.slug} value={q.slug}>{q.namePt || q.nameEn}</option>
              ))}
            </select>

            <button type="button" className="detail-action ghost" onClick={handleApplyRealEntity}>
              Preencher com Entidade Real
            </button>
          </div>
        </div>
      </section>

      {/* Passo 3: Editor + Prévia Instantânea Lado a Lado */}
      <div className="webhook-studio-split">
        <section className="l2-window-box">
          <span className="eyebrow">3. EDITAR MENSAGEM & EMBED</span>
          <label className="kaos-field">
            <span>Mensagem principal ({draft.content.length}/{DISCORD_LIMITS.CONTENT_MAX})</span>
            <textarea
              rows={2}
              placeholder="Texto opcional acima do card embed..."
              value={draft.content}
              onChange={(e) => {
                setDraft((c) => ({ ...c, content: e.target.value }))
                setDeliveryState('previa')
              }}
            />
            {validation.errors.content && <span className="field-error" role="alert">{validation.errors.content}</span>}
          </label>

          <div className="form-grid-2" style={{ marginTop: 8 }}>
            <label className="kaos-field">
              <span>Título do Embed ({embed0.title.length}/{DISCORD_LIMITS.EMBED_TITLE_MAX})</span>
              <input value={embed0.title} onChange={(e) => updateEmbed0({ title: e.target.value })} />
              {validation.errors['embeds.0.title'] && <span className="field-error" role="alert">{validation.errors['embeds.0.title']}</span>}
            </label>

            <label className="kaos-field">
              <span>Cor da borda</span>
              <input
                type="color"
                aria-label="Cor do embed"
                value={discordColorToHex(embed0.color)}
                onChange={(e) => updateEmbed0({ color: hexToDiscordColor(e.target.value) })}
                style={{ minBlockSize: 34, padding: 2 }}
              />
            </label>
          </div>

          <label className="kaos-field" style={{ marginTop: 8 }}>
            <span>Descrição do Embed ({embed0.description.length}/{DISCORD_LIMITS.EMBED_DESCRIPTION_MAX})</span>
            <textarea rows={3} value={embed0.description} onChange={(e) => updateEmbed0({ description: e.target.value })} />
            {validation.errors['embeds.0.description'] && <span className="field-error" role="alert">{validation.errors['embeds.0.description']}</span>}
          </label>

          {advancedMode && (
            <div className="webhook-advanced-panel">
              <h4>Opções Avançadas do Embed & Discohook JSON</h4>
              <div className="form-grid-2">
                <label className="kaos-field">
                  <span>Nome do remetente ({draft.username.length}/{DISCORD_LIMITS.USERNAME_MAX})</span>
                  <input value={draft.username} onChange={(e) => setDraft((c) => ({ ...c, username: e.target.value }))} />
                  {validation.errors.username && <span className="field-error" role="alert">{validation.errors.username}</span>}
                </label>
                <label className="kaos-field">
                  <span>Autor do Embed</span>
                  <input value={embed0.authorName} onChange={(e) => updateEmbed0({ authorName: e.target.value })} />
                  {validation.errors['embeds.0.authorName'] && <span className="field-error" role="alert">{validation.errors['embeds.0.authorName']}</span>}
                </label>
                <label className="kaos-field">
                  <span>Rodapé ({embed0.footerText.length}/{DISCORD_LIMITS.EMBED_FOOTER_MAX})</span>
                  <input value={embed0.footerText} onChange={(e) => updateEmbed0({ footerText: e.target.value })} />
                  {validation.errors['embeds.0.footerText'] && <span className="field-error" role="alert">{validation.errors['embeds.0.footerText']}</span>}
                </label>
                <label className="kaos-field">
                  <span>Thumbnail HTTPS (opcional)</span>
                  <input placeholder="https://..." value={embed0.thumbnailUrl} onChange={(e) => updateEmbed0({ thumbnailUrl: e.target.value })} />
                  {validation.errors['embeds.0.thumbnailUrl'] && <span className="field-error" role="alert">{validation.errors['embeds.0.thumbnailUrl']}</span>}
                </label>
              </div>

              <div className="window-head-row" style={{ marginTop: 10 }}>
                <strong>Campos do Embed ({embed0.fields.length}/{DISCORD_LIMITS.EMBED_FIELDS_MAX})</strong>
                <button
                  type="button"
                  className="pill"
                  disabled={embed0.fields.length >= DISCORD_LIMITS.EMBED_FIELDS_MAX}
                  onClick={() => updateEmbed0({ fields: [...embed0.fields, { name: 'Campo', value: 'Valor', inline: true }] })}
                >
                  + Adicionar Campo
                </button>
              </div>
              {validation.errors['embeds.0.fields'] && <span className="field-error" role="alert">{validation.errors['embeds.0.fields']}</span>}

              {embed0.fields.map((field, idx) => (
                <div key={idx} className="webhook-field-row">
                  <label className="kaos-field">
                    <span>Nome</span>
                    <input
                      value={field.name}
                      onChange={(e) => {
                        const next = embed0.fields.map((f, i) => (i === idx ? { ...f, name: e.target.value } : f))
                        updateEmbed0({ fields: next })
                      }}
                    />
                    {validation.errors[`embeds.0.fields.${idx}.name`] && (
                      <span className="field-error" role="alert">{validation.errors[`embeds.0.fields.${idx}.name`]}</span>
                    )}
                  </label>
                  <label className="kaos-field">
                    <span>Valor</span>
                    <input
                      value={field.value}
                      onChange={(e) => {
                        const next = embed0.fields.map((f, i) => (i === idx ? { ...f, value: e.target.value } : f))
                        updateEmbed0({ fields: next })
                      }}
                    />
                    {validation.errors[`embeds.0.fields.${idx}.value`] && (
                      <span className="field-error" role="alert">{validation.errors[`embeds.0.fields.${idx}.value`]}</span>
                    )}
                  </label>
                  <label className="kaos-field checkbox-inline">
                    <input
                      type="checkbox"
                      checked={Boolean(field.inline)}
                      onChange={(e) => {
                        const next = embed0.fields.map((f, i) => (i === idx ? { ...f, inline: e.target.checked } : f))
                        updateEmbed0({ fields: next })
                      }}
                    />
                    <span>Inline</span>
                  </label>
                  <button
                    type="button"
                    className="pill"
                    aria-label={`Remover campo ${idx + 1}`}
                    onClick={() => updateEmbed0({ fields: embed0.fields.filter((_, i) => i !== idx) })}
                  >
                    Remover
                  </button>
                </div>
              ))}

              <div style={{ marginTop: 12 }}>
                <div className="window-head-row">
                  <strong>Importar / Exportar JSON (Compatível com Discohook)</strong>
                  <div className="filter-pills">
                    <button type="button" className="pill" onClick={handleExportDiscohookJson}>Gerar JSON atual</button>
                    <button type="button" className="pill is-active" onClick={handleImportDiscohookJson}>Importar JSON</button>
                  </div>
                </div>
                <textarea
                  rows={5}
                  aria-label="JSON Discohook"
                  placeholder='Cole aqui JSON do Discohook (ex.: { "content": "...", "embeds": [...] } ou { "messages": [{ "data": ... }] })'
                  value={jsonText}
                  onChange={(e) => setJsonText(e.target.value)}
                />
                {jsonError && <span className="field-error" role="alert">{jsonError}</span>}
              </div>
            </div>
          )}

          {validation.errors.payload && <p className="field-error" role="alert">{validation.errors.payload}</p>}
          {validation.errors['embeds.total'] && <p className="field-error" role="alert">{validation.errors['embeds.total']}</p>}
        </section>

        {/* Prévia estilo Discord + Confirmação explícita */}
        <section className="l2-window-box">
          <div className="window-head-row">
            <div>
              <span className="eyebrow">PRÉVIA INSTANTÂNEA (NENHUM ENVIO AUTOMÁTICO)</span>
              <h3>Visualização no Discord</h3>
            </div>
            <span className={`webhook-status-pill state-${DELIVERY_STATUS_META[deliveryState].badge}`}>
              {DELIVERY_STATUS_META[deliveryState].label}
            </span>
          </div>

          <div className="discord-preview-shell" aria-label="Prévia da mensagem no Discord">
            <div className="discord-preview-head">
              <div className="discord-avatar-badge" aria-hidden="true">K</div>
              <div>
                <strong>{draft.username || 'KAOS Atlas'}</strong>
                <span className="discord-app-tag">WEBHOOK</span>
                <small>Hoje · Prévia local</small>
              </div>
            </div>

            {draft.content.trim() && <p className="discord-preview-content">{draft.content}</p>}

            {(embed0.title || embed0.description || embed0.fields.length > 0 || embed0.authorName || embed0.footerText) && (
              <div className="discord-embed-card" style={{ borderInlineStartColor: discordColorToHex(embed0.color) }}>
                {embed0.authorName && <div className="discord-embed-author">{embed0.authorName}</div>}
                {embed0.title && <div className="discord-embed-title">{embed0.title}</div>}
                {embed0.description && <p className="discord-embed-desc">{embed0.description}</p>}
                {embed0.fields.length > 0 && (
                  <div className="discord-embed-fields">
                    {embed0.fields.map((f, idx) => (
                      <div key={idx} className={`discord-embed-field ${f.inline ? 'is-inline' : ''}`}>
                        <strong>{f.name || '(Sem nome)'}</strong>
                        <span>{f.value || '(Vazio)'}</span>
                      </div>
                    ))}
                  </div>
                )}
                {embed0.footerText && <div className="discord-embed-footer">{embed0.footerText}</div>}
              </div>
            )}
          </div>

          <div className="webhook-chars-bar">
            <span>Caracteres nos embeds: <strong>{validation.totalEmbedChars}</strong> / {DISCORD_LIMITS.EMBEDS_TOTAL_CHARS_MAX}</span>
            <span>{validation.valid ? '✓ Dentro dos limites oficiais' : '⚠ Corrija os campos marcados'}</span>
          </div>

          {lastDeliveryMessage && (
            <p className="window-note" role="status" style={{ marginTop: 6 }}>
              Último estado: <strong>{DELIVERY_STATUS_META[deliveryState].label}</strong> — {lastDeliveryMessage}
            </p>
          )}

          {!confirmOpen ? (
            <div className="sets-action-row" style={{ marginTop: 12 }}>
              <button
                type="button"
                className="detail-action"
                disabled={!canManage || !validation.valid || (!activeDest && !useServerTestHook)}
                onClick={() => setConfirmOpen(true)}
              >
                4. Revisar e Enviar ao Discord
              </button>
              <button
                type="button"
                className="detail-action ghost"
                onClick={() => {
                  setDraft(createEmptyDraft())
                  setDeliveryState('previa')
                  setLastDeliveryMessage('')
                }}
              >
                Limpar Rascunho
              </button>
            </div>
          ) : (
            <div className="webhook-confirm-box" role="region" aria-label="Confirmação obrigatória de envio externo">
              <strong>Confirmar envio externo para o Discord?</strong>
              <p className="window-note">
                Clan: <strong>{clanName}</strong> · Canal: <strong>{useServerTestHook ? '#teste-autorizado' : activeDest?.channelLabel}</strong> · Idioma: <strong>{useServerTestHook ? defaultLocale : activeDest?.language}</strong> · Destinatários: <strong>{useServerTestHook ? 'Canal de Teste Autorizado' : activeDest?.recipientsLabel}</strong>
              </p>
              <div className="filter-pills">
                <button type="button" className="detail-action" onClick={() => void executeConfirmedSend()}>
                  Confirmar Envio Real
                </button>
                <button type="button" className="detail-action ghost" onClick={() => setConfirmOpen(false)}>
                  Cancelar
                </button>
              </div>
            </div>
          )}

          {clanLogs.length > 0 && (
            <div style={{ marginTop: 14 }}>
              <h4>Registros de Envio ({clanLogs.length})</h4>
              <div className="opportunity-list">
                {clanLogs.slice(0, 5).map((log) => (
                  <article key={log.id} className="opportunity-card">
                    <div className="opp-head">
                      <strong>{log.destinationName} ({log.channelLabel})</strong>
                      <span className={`webhook-status-pill state-${DELIVERY_STATUS_META[log.status].badge}`}>
                        {DELIVERY_STATUS_META[log.status].label}
                      </span>
                    </div>
                    <p>{log.detail}</p>
                    <small>{new Date(log.timestamp).toLocaleString('pt-BR')} · {log.language} · {log.recipientsLabel}</small>
                  </article>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
