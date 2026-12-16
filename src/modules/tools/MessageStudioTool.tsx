import { useState } from 'react'
import { useI18n } from '../../lib/i18nContext'
import {
  CURATED_SYSTEM_MSG_PACKS,
  exportSystemMsgTsv,
  parseImportedSystemMsgJson,
  rgbHexToL2Bgr,
  sanitizeHexColor,
  sanitizeSystemMessageText,
  SYSTEM_MSG_STORAGE_KEY,
  type SystemMsgChannel,
  type SystemMsgEntryC6,
} from '../../lib/messageEngineC6'
import { useToast } from '../../lib/toastContext'

interface MessageStudioToolProps {
  onNavigate: (to: string) => void
}

function loadEntries(): SystemMsgEntryC6[] {
  try {
    const raw = window.localStorage.getItem(SYSTEM_MSG_STORAGE_KEY)
    if (!raw) return CURATED_SYSTEM_MSG_PACKS[0].entries
    const res = parseImportedSystemMsgJson(raw)
    return res.ok && res.entries.length > 0 ? res.entries : CURATED_SYSTEM_MSG_PACKS[0].entries
  } catch {
    return CURATED_SYSTEM_MSG_PACKS[0].entries
  }
}

export function MessageStudioTool({ onNavigate }: MessageStudioToolProps) {
  const { locale } = useI18n()
  const { pushToast } = useToast()
  const lang = locale.startsWith('en') ? 'en' : locale.startsWith('ru') ? 'ru' : locale.startsWith('es') ? 'es' : 'pt'

  const [tab, setTab] = useState<'editor' | 'library'>('editor')
  const [entries, setEntries] = useState<SystemMsgEntryC6[]>(loadEntries)
  const [selectedId, setSelectedId] = useState<number>(entries[0]?.id ?? 44)
  const [importText, setImportText] = useState('')
  const [importError, setImportError] = useState('')

  const persist = (next: SystemMsgEntryC6[]) => {
    setEntries(next)
    try {
      window.localStorage.setItem(SYSTEM_MSG_STORAGE_KEY, JSON.stringify(next))
    } catch {
      // ignore quota errors
    }
  }

  const active = entries.find((e) => e.id === selectedId) ?? entries[0]

  const updateActive = (patch: Partial<SystemMsgEntryC6>) => {
    if (!active) return
    const next = entries.map((e) =>
      e.id === active.id
        ? {
            ...e,
            ...patch,
            label: patch.label !== undefined ? sanitizeSystemMessageText(patch.label, 64) : e.label,
            template: patch.template !== undefined ? sanitizeSystemMessageText(patch.template, 220) : e.template,
            colorHex: patch.colorHex !== undefined ? sanitizeHexColor(patch.colorHex, e.colorHex) : e.colorHex,
          }
        : e,
    )
    persist(next)
  }

  const addMessage = () => {
    const nextId = Math.max(1000, ...entries.map((e) => e.id)) + 1
    const created: SystemMsgEntryC6 = {
      id: nextId,
      label: `Custom #${nextId}`,
      channel: 'system',
      template: 'Custom Interlude C6 system message ($s1).',
      colorHex: '#38BDF8',
      onScreen: false,
    }
    persist([created, ...entries])
    setSelectedId(nextId)
  }

  const copyTsv = async () => {
    try {
      await navigator.clipboard.writeText(exportSystemMsgTsv(entries))
      pushToast('Tabela TSV (systemmsg-e.txt) copiada com códigos BGR Interlude C6!', { tone: 'success' })
    } catch {
      pushToast('Não foi possível copiar para a área de transferência.', { tone: 'warning' })
    }
  }

  const handleImportJson = () => {
    const res = parseImportedSystemMsgJson(importText)
    if (!res.ok) {
      setImportError(res.error)
      return
    }
    setImportError('')
    persist(res.entries)
    if (res.entries[0]) setSelectedId(res.entries[0].id)
    setImportText('')
    pushToast(`${res.entries.length} mensagem(ns) importadas e sanitizadas com sucesso.`, { tone: 'success' })
  }

  return (
    <div className="companion-page" id="catalogo">
      <section className="companion-banner">
        <div>
          <span className="eyebrow">L2T-006 + L2T-007 · SYSTEMMSG STUDIO &amp; LIBRARY · SANITIZADO</span>
          <h2>
            {lang === 'en'
              ? 'SystemMsg-e Color Editor & Preset Library (Interlude C6)'
              : lang === 'ru'
                ? 'Редактор SystemMsg-e и библиотека пресетов (C6)'
                : lang === 'es'
                  ? 'Editor SystemMsg-e y Biblioteca de Packs (C6)'
                  : 'Editor de SystemMsg-e & Biblioteca de Packs (Interlude C6)'}
          </h2>
          <p>Personalize cores RGB/BGR, mensagens na tela e presets de PvP, Spoil e Raid com sanitização estrita anti-XSS e exportação compatível com L2FileEdit.</p>
        </div>
        <div className="companion-banner-actions">
          <button type="button" className="pill is-active" onClick={copyTsv}>
            Exportar TSV (L2FileEdit)
          </button>
          <button type="button" className="pill" onClick={() => onNavigate('/clan')}>
            Discord Center (Clã)
          </button>
        </div>
      </section>

      <nav className="companion-tabs" aria-label="Abas do SystemMsg Studio">
        <button type="button" className={`companion-tab ${tab === 'editor' ? 'is-active' : ''}`} aria-pressed={tab === 'editor'} onClick={() => setTab('editor')}>
          Editor Visual ({entries.length})
        </button>
        <button type="button" className={`companion-tab ${tab === 'library' ? 'is-active' : ''}`} aria-pressed={tab === 'library'} onClick={() => setTab('library')}>
          Biblioteca de Packs ({CURATED_SYSTEM_MSG_PACKS.length})
        </button>
      </nav>

      {tab === 'editor' ? (
        <div className="companion-grid">
          <section className="l2-window-box">
            <div className="window-head-row">
              <h3>Mensagens no Pack ({entries.length})</h3>
              <button type="button" className="pill is-active" onClick={addMessage}>+ Nova Mensagem</button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 10, maxHeight: 360, overflowY: 'auto' }}>
              {entries.map((e) => (
                <button
                  key={e.id}
                  type="button"
                  className={`farm-mob-card ${active?.id === e.id ? 'is-selected' : ''}`}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 10px', textAlign: 'left' }}
                  onClick={() => setSelectedId(e.id)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ width: 14, height: 14, borderRadius: 4, background: e.colorHex, border: '1px solid rgba(255,255,255,0.35)' }} />
                    <div>
                      <strong>#{e.id} · {e.label}</strong>
                      <div style={{ fontSize: 11.5, color: e.colorHex }}>{e.template}</div>
                    </div>
                  </div>
                  <span className="mini-tag">{e.onScreen ? 'Na Tela' : 'Chat'}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="l2-window-box">
            {active && (
              <>
                <span className="eyebrow">PRÉVIA IN-GAME · INTERLUDE C6 BGR: {rgbHexToL2Bgr(active.colorHex)}</span>
                <h3>Editar #{active.id} — {active.label}</h3>

                <div
                  style={{
                    background: '#0b0f17',
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: 10,
                    padding: 14,
                    margin: '10px 0',
                    fontFamily: 'monospace',
                  }}
                >
                  {active.onScreen && (
                    <div style={{ textAlign: 'center', fontSize: 16, fontWeight: 700, color: active.colorHex, marginBottom: 10, textShadow: '0 2px 6px #000' }}>
                      {active.template.replace('$s1', '2.840').replace('$c1', 'KaosArcher').replace('$s2', '1.420')}
                    </div>
                  )}
                  <div style={{ fontSize: 12.5, color: active.colorHex }}>
                    [System] {active.template.replace('$s1', '2.840').replace('$c1', 'KaosArcher').replace('$s2', '1.420')}
                  </div>
                </div>

                <div className="form-grid-2">
                  <label className="kaos-field">
                    <span>Rótulo</span>
                    <input value={active.label} onChange={(e) => updateActive({ label: e.target.value })} />
                  </label>
                  <label className="kaos-field">
                    <span>Grupo / Canal</span>
                    <select value={active.channel} onChange={(e) => updateActive({ channel: e.target.value as SystemMsgChannel })}>
                      <option value="combat">Combate</option>
                      <option value="spoil-drop">Spoil &amp; Drop</option>
                      <option value="enchant">Enchant</option>
                      <option value="raid-olympiad">Raid &amp; Olympiad</option>
                      <option value="system">Sistema</option>
                    </select>
                  </label>
                  <label className="kaos-field">
                    <span>Cor RGB (#RRGGBB) · BGR C6: {rgbHexToL2Bgr(active.colorHex)}</span>
                    <input type="color" value={active.colorHex} onChange={(e) => updateActive({ colorHex: e.target.value })} />
                  </label>
                  <label className="kaos-field checkbox-inline">
                    <input type="checkbox" checked={active.onScreen} onChange={(e) => updateActive({ onScreen: e.target.checked })} />
                    <span>Exibir aviso central na tela (On-Screen)</span>
                  </label>
                </div>

                <label className="kaos-field" style={{ marginTop: 8 }}>
                  <span>Texto da Mensagem (tokens $s1, $c1 — HTML/JS bloqueado automaticamente)</span>
                  <input value={active.template} onChange={(e) => updateActive({ template: e.target.value })} />
                </label>

                <div style={{ marginTop: 12 }}>
                  <label className="kaos-field">
                    <span>Importar Pack JSON (sanitização automática anti-XSS)</span>
                    <textarea
                      rows={3}
                      placeholder='[{"id":44,"label":"Crit","channel":"combat","template":"CRITICAL! $s1","colorHex":"#FACC15","onScreen":true}]'
                      value={importText}
                      onChange={(e) => setImportText(e.target.value)}
                    />
                  </label>
                  {importError && <p style={{ color: '#f87171', fontSize: 12 }}>{importError}</p>}
                  <button type="button" className="pill" style={{ marginTop: 6 }} onClick={handleImportJson}>
                    Validar e Importar JSON
                  </button>
                </div>
              </>
            )}
          </section>
        </div>
      ) : (
        <section className="l2-window-box">
          <h3>Biblioteca Pública Curada (Interlude C6)</h3>
          <div className="opportunity-list" style={{ marginTop: 10 }}>
            {CURATED_SYSTEM_MSG_PACKS.map((pack) => (
              <article key={pack.id} className="opportunity-card">
                <div className="opp-head">
                  <strong>{pack.name}</strong>
                  <span className="hit-kind">{pack.entries.length} mensagens · {pack.author}</span>
                </div>
                <p>{pack.description}</p>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
                  {pack.entries.map((e) => (
                    <span key={e.id} className="mini-tag" style={{ borderColor: e.colorHex, color: e.colorHex }}>
                      #{e.id} {e.label}
                    </span>
                  ))}
                </div>
                <button
                  type="button"
                  className="pill is-active"
                  onClick={() => {
                    persist(pack.entries)
                    setSelectedId(pack.entries[0]?.id ?? 44)
                    setTab('editor')
                    pushToast(`Pack "${pack.name}" carregado no editor.`, { tone: 'success' })
                  }}
                >
                  Carregar no Editor
                </button>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
