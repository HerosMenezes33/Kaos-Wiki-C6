import { useCallback, useEffect, useState } from 'react'
import { AdminConfirmDialog, AdminEmptyState, AdminStatusBadge } from '../components/AdminUiKit'
import { KaosAdminIcon } from '../components/KaosAdminIcons'
import { adminApi } from '../lib/adminApi'

interface BackupRecord {
  id: string
  created_at: string
  scope: string
  size_bytes: number
  sha256: string
  verified?: boolean
  verified_at?: string | null
}

interface BackupsTabProps {
  onNotice: (msg: string) => void
  onError: (msg: string) => void
}

export function BackupsTab({ onNotice, onError }: BackupsTabProps) {
  const [items, setItems] = useState<BackupRecord[]>([])
  const [available, setAvailable] = useState(true)
  const [busy, setBusy] = useState(false)
  const [restoreTarget, setRestoreTarget] = useState<string | null>(null)

  const load = useCallback(async () => {
    const res = await adminApi<{ items?: BackupRecord[] }>('/api/admin/backups')
    if (!res.ok) {
      if (res.status === 404 || res.status === 501) setAvailable(false)
      return
    }
    setAvailable(true)
    setItems(Array.isArray(res.items) ? res.items : [])
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const createBackup = async () => {
    setBusy(true)
    const res = await adminApi<{ id?: string }>('/api/admin/backups/create', { method: 'POST' })
    setBusy(false)
    if (!res.ok) return onError(res.error ?? 'Falha ao criar snapshot de backup.')
    onNotice(`Backup ${res.id ?? ''} criado com manifesto SHA-256 (sem segredos).`)
    await load()
  }

  const verifyBackup = async (id: string) => {
    setBusy(true)
    const res = await adminApi<{ integrity?: string }>(`/api/admin/backups/${encodeURIComponent(id)}/verify`, { method: 'POST' })
    setBusy(false)
    if (!res.ok) return onError(res.error ?? 'Falha na verificação de integridade.')
    onNotice(`Backup ${id} verificado com sucesso (${res.integrity ?? 'SHA-256 + PRAGMA integrity_check OK'}).`)
    await load()
  }

  const restoreTest = async (id: string) => {
    setBusy(true)
    const res = await adminApi<{ message?: string }>(`/api/admin/backups/${encodeURIComponent(id)}/restore-test`, { method: 'POST' })
    setBusy(false)
    if (!res.ok) return onError(res.error ?? 'Falha no teste isolado de restauração.')
    onNotice(res.message ?? `Restauração isolada validada para o backup ${id} (banco ativo intacto).`)
    await load()
  }

  return (
    <div data-testid="admin-backups-tab">
      <section className="adm-card">
        <div className="adm-card-head">
          <h3>
            <KaosAdminIcon name="backups" size={15} />
            <span>Snapshots Verificáveis (SQLite & Configurações · Sem Segredos)</span>
          </h3>
          <button type="button" className="adm-btn primary" disabled={!available || busy} onClick={() => void createBackup()}>
            <KaosAdminIcon name="plus" size={15} />
            <span>{busy ? 'Processando…' : 'Criar Backup Agora'}</span>
          </button>
        </div>

        {!available ? (
          <AdminEmptyState
            icon="backups"
            title="Motor de Backups aguardando ativação no backend"
            description="Contratos preparados: GET /api/admin/backups, POST /api/admin/backups/create, /verify e /restore-test."
          />
        ) : items.length === 0 ? (
          <AdminEmptyState icon="backups" title="Nenhum backup registrado" description="Clique em Criar Backup Agora para gerar o primeiro snapshot SHA-256." />
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Escopo</th>
                  <th>Tamanho</th>
                  <th>SHA-256</th>
                  <th>Integridade</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {items.map((b) => (
                  <tr key={b.id}>
                    <td><code>{b.id}</code><div><small>{b.created_at}</small></div></td>
                    <td>{b.scope}</td>
                    <td>{(b.size_bytes / (1024 * 1024)).toFixed(2)} MB</td>
                    <td><code>{b.sha256.slice(0, 14)}…</code></td>
                    <td>
                      <AdminStatusBadge
                        status={b.verified ? 'operational' : 'pending'}
                        label={b.verified ? 'Verificado' : 'Não verificado'}
                      />
                    </td>
                    <td>
                      <div className="adm-row">
                        <button type="button" className="adm-btn sm" disabled={busy} onClick={() => void verifyBackup(b.id)}>
                          Verificar SHA-256
                        </button>
                        <button type="button" className="adm-btn sm" disabled={busy} onClick={() => setRestoreTarget(b.id)}>
                          Teste de Restauração
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <AdminConfirmDialog
        open={restoreTarget !== null}
        title="Executar teste isolado de restauração"
        message={`O backup "${restoreTarget}" será restaurado em um diretório temporário isolado para validação de integridade (sem afetar o banco ativo). Continuar?`}
        confirmLabel="Validar Restauração"
        onCancel={() => setRestoreTarget(null)}
        onConfirm={() => {
          if (restoreTarget) void restoreTest(restoreTarget)
          setRestoreTarget(null)
        }}
      />
    </div>
  )
}
