import { useMemo, useState } from 'react'
import { AdminEmptyState } from '../components/AdminUiKit'
import { KaosAdminIcon } from '../components/KaosAdminIcons'
import { adminApi } from '../lib/adminApi'

interface WikiManagerTabProps {
  wikiOverrides: Array<Record<string, unknown>>
  wikiRevisions: Array<Record<string, unknown>>
  onReload: () => Promise<void>
  onNotice: (msg: string) => void
  onError: (msg: string) => void
}

export function WikiManagerTab({
  wikiOverrides,
  wikiRevisions,
  onReload,
  onNotice,
  onError,
}: WikiManagerTabProps) {
  const [entityType, setEntityType] = useState('quest')
  const [entityId, setEntityId] = useState('350')
  const [fieldName, setFieldName] = useState('editorial_note')
  const [valueText, setValueText] = useState('')
  const [reason, setReason] = useState('')
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')

  const filteredRevisions = useMemo(() => {
    const q = search.trim().toLowerCase()
    return wikiRevisions.filter((r) => {
      if (typeFilter !== 'all' && String(r.entity_type) !== typeFilter) return false
      if (!q) return true
      return (
        String(r.entity_id).toLowerCase().includes(q) ||
        String(r.field_name).toLowerCase().includes(q) ||
        String(r.new_value).toLowerCase().includes(q) ||
        String(r.reason || '').toLowerCase().includes(q)
      )
    })
  }, [wikiRevisions, search, typeFilter])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    onError('')
    const data = await adminApi('/api/admin/wiki/overrides', {
      method: 'POST',
      body: JSON.stringify({ entityType, entityId, fieldName, valueText, reason }),
    })
    if (!data.ok) {
      onError(data.error ?? 'Erro ao salvar revisão na Wiki.')
      return
    }
    setValueText('')
    setReason('')
    onNotice('Override da Wiki salvo e publicado automaticamente com histórico de revisão.')
    await onReload()
  }

  const exportOverridesJson = () => {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), overrides: wikiOverrides }, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `kaos-wiki-overrides-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div data-testid="admin-wiki-manager-tab">
      <section className="adm-card">
        <div className="adm-card-head">
          <h3>
            <KaosAdminIcon name="wiki" size={15} />
            <span>Editar Entidade Interlude C6 (Sem Novo Deploy)</span>
          </h3>
          <button type="button" className="adm-btn sm" onClick={exportOverridesJson}>
            Exportar Overrides JSON
          </button>
        </div>

        <form onSubmit={handleSave}>
          <div className="adm-form-grid" style={{ marginBottom: 14 }}>
            <label>
              Tipo de Entidade C6
              <select value={entityType} onChange={(e) => setEntityType(e.target.value)}>
                <option value="quest">Quest</option>
                <option value="monster">Monstro / Boss</option>
                <option value="item">Item / Equipamento</option>
                <option value="skill">Skill</option>
                <option value="npc">NPC</option>
              </select>
            </label>
            <label>
              ID Canônico *
              <input value={entityId} onChange={(e) => setEntityId(e.target.value)} required placeholder="Ex: 350" />
            </label>
            <label>
              Campo *
              <input value={fieldName} onChange={(e) => setFieldName(e.target.value)} required placeholder="editorial_note" />
            </label>
            <label>
              Motivo da Revisão
              <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Correção verificada contra fonte C6" />
            </label>
            <label style={{ gridColumn: '1 / -1' }}>
              Valor / Nota Oficial *
              <textarea rows={3} value={valueText} onChange={(e) => setValueText(e.target.value)} required />
            </label>
          </div>
          <button type="submit" className="adm-btn primary">
            Salvar e Publicar Revisão
          </button>
        </form>
      </section>

      <section className="adm-card">
        <div className="adm-card-head">
          <h3>
            <KaosAdminIcon name="audit" size={15} />
            <span>Revisões ({filteredRevisions.length}/{wikiRevisions.length}) · Overrides Ativos ({wikiOverrides.length})</span>
          </h3>
          <div className="adm-row">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              style={{ width: 150 }}
              aria-label="Filtrar por tipo"
            >
              <option value="all">Todos os tipos</option>
              <option value="quest">Quest</option>
              <option value="monster">Monstro</option>
              <option value="item">Item</option>
              <option value="skill">Skill</option>
              <option value="npc">NPC</option>
            </select>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrar ID, campo ou texto…"
              style={{ width: 220 }}
            />
          </div>
        </div>

        {filteredRevisions.length === 0 ? (
          <AdminEmptyState icon="wiki" title="Nenhuma revisão encontrada" description="Ajuste os filtros ou publique uma nova revisão acima." />
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Entidade</th>
                  <th>Campo</th>
                  <th>Novo Valor</th>
                  <th>Motivo</th>
                  <th>Data</th>
                </tr>
              </thead>
              <tbody>
                {filteredRevisions.map((r) => (
                  <tr key={String(r.id)}>
                    <td><strong>{String(r.entity_type)}</strong> <code>#{String(r.entity_id)}</code></td>
                    <td><code>{String(r.field_name)}</code></td>
                    <td>{String(r.new_value)}</td>
                    <td>{String(r.reason || '—')}</td>
                    <td><small>{String(r.created_at)}</small></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
