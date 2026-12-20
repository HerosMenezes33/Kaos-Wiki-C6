import { useRef, useState, type ReactNode } from 'react'
import { KaosAdminIcon, type KaosAdminIconName } from './KaosAdminIcons'

interface AdminKpiCardProps {
  label: string
  value: string | number
  hint?: string
  icon?: KaosAdminIconName
  onClick?: () => void
  tone?: 'default' | 'ok' | 'warn' | 'danger' | 'accent'
}

export function AdminKpiCard({ label, value, hint, icon, onClick, tone = 'default' }: AdminKpiCardProps) {
  const accentColor =
    tone === 'ok'
      ? 'var(--adm-ok)'
      : tone === 'warn'
        ? 'var(--adm-warn)'
        : tone === 'danger'
          ? 'var(--adm-danger)'
          : tone === 'accent'
            ? 'var(--adm-accent)'
            : 'var(--adm-gold)'

  const inner = (
    <>
      <div className="adm-kpi-top">
        <span>{label}</span>
        {icon && <KaosAdminIcon name={icon} size={16} style={{ color: accentColor }} />}
      </div>
      <strong>{value}</strong>
      {hint && <small>{hint}</small>}
    </>
  )

  if (onClick) {
    return (
      <button type="button" className="adm-kpi is-clickable" onClick={onClick}>
        {inner}
      </button>
    )
  }
  return <div className="adm-kpi">{inner}</div>
}

interface AdminConfirmDialogProps {
  open: boolean
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function AdminConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  danger = false,
  onConfirm,
  onCancel,
}: AdminConfirmDialogProps) {
  if (!open) return null
  return (
    <div className="adm-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="adm-confirm-title">
      <div className="adm-modal" style={{ maxWidth: 440 }}>
        <div className="adm-row" style={{ marginBottom: 10 }}>
          <KaosAdminIcon
            name={danger ? 'warning' : 'security'}
            size={20}
            style={{ color: danger ? 'var(--adm-danger)' : 'var(--adm-gold)' }}
          />
          <h3 id="adm-confirm-title" style={{ margin: 0, fontSize: 15, color: 'var(--adm-text)' }}>
            {title}
          </h3>
        </div>
        <p style={{ margin: '0 0 18px', color: 'var(--adm-text-secondary)', fontSize: 13.5 }}>{message}</p>
        <div className="adm-row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="adm-btn" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button type="button" className={`adm-btn ${danger ? 'danger' : 'primary'}`} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}

interface AdminDragDropUploadProps {
  label: string
  value: string
  onChangeUrl: (url: string) => void
  onFileSelected: (file: File) => void
  accept?: string
  disabled?: boolean
  placeholder?: string
  previewHeight?: number
}

export function AdminDragDropUpload({
  label,
  value,
  onChangeUrl,
  onFileSelected,
  accept = 'image/png,image/jpeg,image/webp,image/gif',
  disabled = false,
  placeholder = '/uploads/supporters/...',
  previewHeight = 56,
}: AdminDragDropUploadProps) {
  const [dragOver, setDragOver] = useState(false)
  const inputRef = useRef<HTMLInputElement | null>(null)

  const handleFiles = (files: FileList | null) => {
    const file = files?.[0]
    if (file && !disabled) onFileSelected(file)
  }

  return (
    <div className="adm-field" style={{ marginBottom: 0 }}>
      <label>{label}</label>
      <div
        className={`adm-dropzone ${dragOver ? 'is-dragover' : ''}`}
        onDragOver={(e) => {
          e.preventDefault()
          setDragOver(true)
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragOver(false)
          handleFiles(e.dataTransfer.files)
        }}
      >
        <div className="adm-dropzone-head">
          <span className="adm-row" style={{ gap: 6 }}>
            <KaosAdminIcon name="upload" size={15} />
            <span>Arraste PNG/JPG/WebP/GIF ou selecione</span>
          </span>
          <button
            type="button"
            className="adm-btn sm"
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
          >
            {disabled ? 'Enviando…' : 'Escolher arquivo'}
          </button>
          <input
            ref={inputRef}
            type="file"
            accept={accept}
            disabled={disabled}
            style={{ display: 'none' }}
            onChange={(e) => handleFiles(e.target.files)}
          />
        </div>
        <input
          value={value}
          onChange={(e) => onChangeUrl(e.target.value)}
          placeholder={placeholder}
          aria-label={`${label} URL`}
        />
        {value && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <img
              src={value}
              alt={label}
              style={{
                maxHeight: previewHeight,
                maxWidth: '100%',
                borderRadius: 6,
                border: '1px solid var(--adm-border)',
                objectFit: 'contain',
              }}
            />
          </div>
        )}
      </div>
    </div>
  )
}

interface AdminEmptyStateProps {
  icon?: KaosAdminIconName
  title: string
  description?: string
  action?: ReactNode
}

export function AdminEmptyState({ icon = 'database', title, description, action }: AdminEmptyStateProps) {
  return (
    <div className="adm-empty">
      <div style={{ marginBottom: 8, color: 'var(--adm-muted)' }}>
        <KaosAdminIcon name={icon} size={26} />
      </div>
      <strong style={{ display: 'block', color: 'var(--adm-text)', marginBottom: 4 }}>{title}</strong>
      {description && <p style={{ margin: '0 0 12px', fontSize: 12.5 }}>{description}</p>}
      {action}
    </div>
  )
}

export function AdminStatusBadge({ status, label }: { status: string; label?: string }) {
  const normalized = (status || 'unknown').toLowerCase()
  return <span className={`adm-badge ${normalized}`}>{label ?? status}</span>
}
