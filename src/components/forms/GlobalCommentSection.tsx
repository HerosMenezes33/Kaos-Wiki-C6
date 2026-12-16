import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { consumeAuthReturnContext, saveAuthReturnContext, type GoogleUserProfile } from '../../lib/googleAuth'
import { useI18n } from '../../lib/i18nContext'
import { useKaosIdentity } from '../../lib/identityContext'
import { GlobalFormButton } from './GlobalFormButton'
import { GlobalFormValidation } from './GlobalFormValidation'
import { GlobalTextarea } from './GlobalTextarea'

export interface PublicCommentItem {
  id: number
  entity_ref: string
  parent_id: number | null
  body: string
  upvotes: number
  created_at: string
  updated_at?: string | null
  author_nickname: string
  author_avatar: string
  author_class: string
  is_owner?: boolean
}

export interface GlobalCommentSectionProps {
  entityRef: string
  entityTitle?: string
  user?: GoogleUserProfile | null
  onRequestAuth?: (actionLabel: string) => void
  className?: string
}

type LangKey = 'pt' | 'en' | 'ru' | 'es'

function getLang(locale: string): LangKey {
  if (locale.startsWith('en')) return 'en'
  if (locale.startsWith('ru')) return 'ru'
  if (locale.startsWith('es')) return 'es'
  return 'pt'
}

const COPY: Record<
  LangKey,
  {
    heading: string
    empty: string
    loading: string
    leaveTitle: string
    replyingTo: string
    cancelReply: string
    placeholder: string
    submit: string
    submitting: string
    signInPrompt: string
    signInBtn: string
    privacyTag: string
    edited: string
    upvote: string
    reply: string
    edit: string
    saveEdit: string
    cancel: string
    remove: string
    confirmRemove: string
    errEmpty: string
    errGeneric: string
    okPosted: string
    okEdited: string
    okRemoved: string
    actionComment: string
    actionVote: string
  }
> = {
  pt: {
    heading: 'Comentários',
    empty: 'Ainda não há comentários nesta página. Seja o primeiro a contribuir!',
    loading: 'Carregando comentários...',
    leaveTitle: 'Deixar um comentário',
    replyingTo: 'Respondendo a',
    cancelReply: 'Cancelar resposta',
    placeholder: 'Escreva seu comentário, dica de Interlude C6 ou dúvida...',
    submit: 'Enviar',
    submitting: 'Enviando...',
    signInPrompt:
      'Os comentários públicos são visíveis para todos. Para publicar, responder ou votar, entre com sua conta Discord ou Google — seu e-mail nunca é publicado.',
    signInBtn: 'Entrar com Discord ou Google para comentar',
    privacyTag: 'Identidade KAOS · E-mail privado',
    edited: 'editado',
    upvote: 'Útil',
    reply: 'Responder',
    edit: 'Editar',
    saveEdit: 'Salvar',
    cancel: 'Cancelar',
    remove: 'Excluir',
    confirmRemove: 'Confirmar exclusão?',
    errEmpty: 'Digite seu comentário antes de enviar (mínimo 3 caracteres).',
    errGeneric: 'Não foi possível concluir a ação agora. Tente novamente.',
    okPosted: 'Comentário publicado com sucesso.',
    okEdited: 'Comentário atualizado.',
    okRemoved: 'Comentário removido.',
    actionComment: 'publicar comentário',
    actionVote: 'votar em comentário',
  },
  en: {
    heading: 'Comments',
    empty: 'No comments on this page yet. Be the first to contribute!',
    loading: 'Loading comments...',
    leaveTitle: 'Leave a comment',
    replyingTo: 'Replying to',
    cancelReply: 'Cancel reply',
    placeholder: 'Write your comment, Interlude C6 tip, or question...',
    submit: 'Submit',
    submitting: 'Sending...',
    signInPrompt:
      'Public comments are readable by everyone. Sign in with Discord or Google to post, reply, or vote — your email is never published.',
    signInBtn: 'Sign in with Discord or Google to comment',
    privacyTag: 'KAOS Identity · Private email',
    edited: 'edited',
    upvote: 'Helpful',
    reply: 'Reply',
    edit: 'Edit',
    saveEdit: 'Save',
    cancel: 'Cancel',
    remove: 'Delete',
    confirmRemove: 'Confirm deletion?',
    errEmpty: 'Please enter a comment before submitting (at least 3 characters).',
    errGeneric: 'Unable to complete this action right now. Please try again.',
    okPosted: 'Comment posted successfully.',
    okEdited: 'Comment updated.',
    okRemoved: 'Comment deleted.',
    actionComment: 'post a comment',
    actionVote: 'vote on a comment',
  },
  ru: {
    heading: 'Комментарии',
    empty: 'Комментариев пока нет. Будьте первым!',
    loading: 'Загрузка комментариев...',
    leaveTitle: 'Оставить комментарий',
    replyingTo: 'Ответ пользователю',
    cancelReply: 'Отменить ответ',
    placeholder: 'Напишите ваш комментарий, совет по Interlude C6 или вопрос...',
    submit: 'Отправить',
    submitting: 'Отправка...',
    signInPrompt:
      'Публичные комментарии открыты для всех. Войдите через Discord или Google, чтобы оставлять комментарии и голосовать — ваш e-mail никогда не публикуется.',
    signInBtn: 'Войти через Discord или Google для комментария',
    privacyTag: 'KAOS Identity · Приватный e-mail',
    edited: 'изменено',
    upvote: 'Полезно',
    reply: 'Ответить',
    edit: 'Изменить',
    saveEdit: 'Сохранить',
    cancel: 'Отмена',
    remove: 'Удалить',
    confirmRemove: 'Подтвердить удаление?',
    errEmpty: 'Введите комментарий перед отправкой (минимум 3 символа).',
    errGeneric: 'Не удалось выполнить действие. Попробуйте снова.',
    okPosted: 'Комментарий опубликован.',
    okEdited: 'Комментарий обновлён.',
    okRemoved: 'Комментарий удалён.',
    actionComment: 'оставить комментарий',
    actionVote: 'проголосовать за комментарий',
  },
  es: {
    heading: 'Comentarios',
    empty: 'Aún no hay comentarios en esta página. ¡Sé el primero en aportar!',
    loading: 'Cargando comentarios...',
    leaveTitle: 'Dejar un comentario',
    replyingTo: 'Respondiendo a',
    cancelReply: 'Cancelar respuesta',
    placeholder: 'Escribe tu comentario, consejo de Interlude C6 o pregunta...',
    submit: 'Enviar',
    submitting: 'Enviando...',
    signInPrompt:
      'Los comentarios públicos son visibles para todos. Inicia sesión con Discord o Google para comentar o votar — tu correo nunca se publica.',
    signInBtn: 'Entrar con Discord o Google para comentar',
    privacyTag: 'Identidad KAOS · Correo privado',
    edited: 'editado',
    upvote: 'Útil',
    reply: 'Responder',
    edit: 'Editar',
    saveEdit: 'Guardar',
    cancel: 'Cancelar',
    remove: 'Eliminar',
    confirmRemove: '¿Confirmar eliminación?',
    errEmpty: 'Escribe tu comentario antes de enviar (mínimo 3 caracteres).',
    errGeneric: 'No fue posible completar la acción ahora. Intenta de nuevo.',
    okPosted: 'Comentario publicado correctamente.',
    okEdited: 'Comentario actualizado.',
    okRemoved: 'Comentario eliminado.',
    actionComment: 'publicar comentario',
    actionVote: 'votar comentario',
  },
}

function formatCommentDate(iso: string, locale: string): string {
  try {
    return new Date(iso).toLocaleDateString(locale, {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return iso.slice(0, 10)
  }
}

export function GlobalCommentSection({
  entityRef,
  entityTitle,
  user: propUser,
  onRequestAuth: propRequestAuth,
  className = '',
}: GlobalCommentSectionProps) {
  const { locale } = useI18n()
  const identity = useKaosIdentity()
  const activeUser = propUser !== undefined ? propUser : identity.user
  const requestAuth = propRequestAuth || identity.requestAuth
  const lang = getLang(locale)
  const copy = COPY[lang]

  const [items, setItems] = useState<PublicCommentItem[]>([])
  const [loading, setLoading] = useState(true)
  const [draft, setDraft] = useState('')
  const [honeypot, setHoneypot] = useState('')
  const [replyTo, setReplyTo] = useState<{ id: number; nick: string } | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [notice, setNotice] = useState<{ tone: 'error' | 'success'; text: string } | null>(null)

  const [editingId, setEditingId] = useState<number | null>(null)
  const [editDraft, setEditDraft] = useState('')
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null)

  const loadComments = useCallback(async () => {
    setLoading(true)
    try {
      const resp = await fetch(`/api/v1/public/comments?entityRef=${encodeURIComponent(entityRef)}`, {
        credentials: 'include',
      })
      if (resp.ok) {
        const json = (await resp.json()) as { items?: PublicCommentItem[] }
        setItems(Array.isArray(json.items) ? json.items : [])
      }
    } catch {
      // Offline graceful state
    } finally {
      setLoading(false)
    }
  }, [entityRef])

  useEffect(() => {
    void loadComments()
    const restored = consumeAuthReturnContext()
    if (restored?.draftText && !draft) {
      setDraft(restored.draftText)
    }
  }, [loadComments])

  const handleOpenAuth = () => {
    saveAuthReturnContext({
      returnTo: window.location.pathname + window.location.search,
      actionLabel: copy.actionComment,
      draftText: draft || undefined,
    })
    requestAuth(copy.actionComment)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setNotice(null)
    setFieldError(null)
    const clean = draft.trim()
    if (clean.length < 3) {
      setFieldError(copy.errEmpty)
      return
    }
    if (!activeUser) {
      handleOpenAuth()
      return
    }
    setSubmitting(true)
    try {
      const resp = await fetch('/api/v1/public/comments', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entityRef,
          parentId: replyTo?.id ?? null,
          body: clean,
          kaosHp: honeypot,
        }),
      })
      const data = (await resp.json().catch(() => ({}))) as { ok?: boolean; error?: string }
      if (!resp.ok || !data.ok) {
        setNotice({ tone: 'error', text: data.error || copy.errGeneric })
        return
      }
      setDraft('')
      setReplyTo(null)
      setNotice({ tone: 'success', text: copy.okPosted })
      await loadComments()
    } catch {
      setNotice({ tone: 'error', text: copy.errGeneric })
    } finally {
      setSubmitting(false)
    }
  }

  const handleVote = async (commentId: number) => {
    if (!activeUser) {
      saveAuthReturnContext({ returnTo: window.location.pathname, actionLabel: copy.actionVote })
      requestAuth(copy.actionVote)
      return
    }
    const resp = await fetch(`/api/v1/public/comments/${commentId}/vote`, {
      method: 'POST',
      credentials: 'include',
    })
    if (resp.ok) await loadComments()
  }

  const handleSaveEdit = async (commentId: number) => {
    const clean = editDraft.trim()
    if (clean.length < 3) {
      setNotice({ tone: 'error', text: copy.errEmpty })
      return
    }
    const resp = await fetch(`/api/v1/public/comments/${commentId}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: clean }),
    })
    const data = (await resp.json().catch(() => ({}))) as { ok?: boolean; error?: string }
    if (!resp.ok || !data.ok) {
      setNotice({ tone: 'error', text: data.error || copy.errGeneric })
      return
    }
    setEditingId(null)
    setEditDraft('')
    setNotice({ tone: 'success', text: copy.okEdited })
    await loadComments()
  }

  const handleDelete = async (commentId: number) => {
    const resp = await fetch(`/api/v1/public/comments/${commentId}`, {
      method: 'DELETE',
      credentials: 'include',
    })
    if (resp.ok) {
      setConfirmDeleteId(null)
      setNotice({ tone: 'success', text: copy.okRemoved })
      await loadComments()
    } else {
      setNotice({ tone: 'error', text: copy.errGeneric })
    }
  }

  // Group replies cleanly under parent comments while keeping chronological order
  const topLevel = items.filter((c) => !c.parent_id)
  const repliesByParent = new Map<number, PublicCommentItem[]>()
  for (const c of items) {
    if (c.parent_id) {
      const list = repliesByParent.get(c.parent_id) ?? []
      list.push(c)
      repliesByParent.set(c.parent_id, list)
    }
  }

  const renderComment = (c: PublicCommentItem, isReply = false) => {
    const initial = (c.author_nickname || 'K').slice(0, 1).toUpperCase()
    const isEditing = editingId === c.id
    return (
      <li key={c.id} className={`kaos-comment-item ${isReply ? 'kaos-comment-item--reply' : ''}`}>
        <div className="kaos-comment-head">
          <div className="kaos-comment-author">
            {c.author_avatar ? (
              <img src={c.author_avatar} alt="" className="kaos-comment-avatar" width={30} height={30} loading="lazy" />
            ) : (
              <span className="kaos-comment-avatar" aria-hidden="true">
                {initial}
              </span>
            )}
            <span className="kaos-comment-nick">{c.author_nickname}</span>
            {c.author_class && <span className="kaos-comment-badge">{c.author_class}</span>}
          </div>
          <span className="kaos-comment-meta">
            {formatCommentDate(c.created_at, locale)}
            {c.updated_at ? ` · ${copy.edited}` : ''}
          </span>
        </div>

        {isEditing ? (
          <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <GlobalTextarea
              value={editDraft}
              onChange={(e) => setEditDraft(e.target.value)}
              maxLength={1500}
              rows={3}
              showCounter
            />
            <div className="kaos-gf-actions">
              <GlobalFormButton type="button" size="sm" onClick={() => void handleSaveEdit(c.id)}>
                {copy.saveEdit}
              </GlobalFormButton>
              <GlobalFormButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setEditingId(null)
                  setEditDraft('')
                }}
              >
                {copy.cancel}
              </GlobalFormButton>
            </div>
          </div>
        ) : (
          <p className="kaos-comment-body">{c.body}</p>
        )}

        {!isEditing && (
          <div className="kaos-comment-toolbar">
            <GlobalFormButton type="button" variant="ghost" size="sm" onClick={() => void handleVote(c.id)}>
              ▲ {copy.upvote} ({c.upvotes})
            </GlobalFormButton>
            {!isReply && (
              <GlobalFormButton
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setReplyTo({ id: c.id, nick: c.author_nickname })}
              >
                {copy.reply}
              </GlobalFormButton>
            )}
            {c.is_owner && (
              <>
                <GlobalFormButton
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setEditingId(c.id)
                    setEditDraft(c.body)
                  }}
                >
                  {copy.edit}
                </GlobalFormButton>
                {confirmDeleteId === c.id ? (
                  <>
                    <GlobalFormButton type="button" variant="danger" size="sm" onClick={() => void handleDelete(c.id)}>
                      {copy.confirmRemove}
                    </GlobalFormButton>
                    <GlobalFormButton type="button" variant="ghost" size="sm" onClick={() => setConfirmDeleteId(null)}>
                      {copy.cancel}
                    </GlobalFormButton>
                  </>
                ) : (
                  <GlobalFormButton
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setConfirmDeleteId(c.id)}
                  >
                    {copy.remove}
                  </GlobalFormButton>
                )}
              </>
            )}
          </div>
        )}
      </li>
    )
  }

  return (
    <section
      className={`kaos-gf-panel kaos-comments-wrap ${className}`.trim()}
      aria-label={entityTitle ? `${copy.heading} — ${entityTitle}` : copy.heading}
      data-testid="kaos-global-comments"
      data-entity-ref={entityRef}
    >
      <div className="kaos-gf-header">
        <h3 className="kaos-gf-title">
          {copy.heading} ({items.length})
        </h3>
        {entityTitle && <p className="kaos-gf-subtitle">{entityTitle}</p>}
      </div>

      {loading ? (
        <p className="kaos-comments-empty">{copy.loading}</p>
      ) : items.length === 0 ? (
        <p className="kaos-comments-empty">{copy.empty}</p>
      ) : (
        <ul className="kaos-comments-list">
          {topLevel.map((parent) => (
            <div key={parent.id} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {renderComment(parent, false)}
              {(repliesByParent.get(parent.id) ?? []).map((reply) => renderComment(reply, true))}
            </div>
          ))}
        </ul>
      )}

      <div className="kaos-comment-composer">
        <h4 className="kaos-comment-composer-title">{copy.leaveTitle}</h4>

        {activeUser ? (
          <form className="kaos-gf-form" onSubmit={handleSubmit} noValidate>
            <input
              type="text"
              name="kaosHp"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              className="kaos-gf-hp"
            />

            <div className="kaos-comment-identity-bar">
              <div className="kaos-comment-author">
                {activeUser.avatarUrl ? (
                  <img
                    src={activeUser.avatarUrl}
                    alt=""
                    className="kaos-comment-avatar"
                    width={30}
                    height={30}
                  />
                ) : (
                  <span className="kaos-comment-avatar" aria-hidden="true">
                    {(activeUser.publicNickname || 'K').slice(0, 1).toUpperCase()}
                  </span>
                )}
                <span className="kaos-comment-nick">{activeUser.publicNickname}</span>
                {activeUser.mainClass && <span className="kaos-comment-badge">{activeUser.mainClass}</span>}
              </div>
              <span className="kaos-comment-meta">{copy.privacyTag}</span>
            </div>

            {replyTo && (
              <div className="kaos-gf-notice kaos-gf-notice--info" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>
                  {copy.replyingTo}: <strong>{replyTo.nick}</strong>
                </span>
                <GlobalFormButton type="button" variant="ghost" size="sm" onClick={() => setReplyTo(null)}>
                  {copy.cancelReply}
                </GlobalFormButton>
              </div>
            )}

            <fieldset className="kaos-gf-fieldset" disabled={submitting}>
              <GlobalTextarea
                aria-label={copy.leaveTitle}
                placeholder={copy.placeholder}
                value={draft}
                onChange={(e) => {
                  setDraft(e.target.value)
                  if (fieldError) setFieldError(null)
                }}
                maxLength={1500}
                rows={5}
                required
                showCounter
                error={fieldError}
              />
              <div className="kaos-gf-actions">
                <GlobalFormButton type="submit" loading={submitting} loadingLabel={copy.submitting}>
                  {copy.submit}
                </GlobalFormButton>
              </div>
            </fieldset>

            {notice && <GlobalFormValidation tone={notice.tone} message={notice.text} />}
          </form>
        ) : (
          <div className="kaos-comment-auth-gate" data-testid="kaos-comments-auth-gate">
            <p>{copy.signInPrompt}</p>
            <div className="kaos-gf-actions">
              <GlobalFormButton type="button" variant="primary" onClick={handleOpenAuth}>
                {copy.signInBtn}
              </GlobalFormButton>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
