import { useCallback, useEffect, useMemo, useState } from 'react'
import { GlobalContextualHeroHeader } from '../../components/GlobalContextualHeroHeader'
import {
  GlobalCommentSection,
  GlobalForm,
  GlobalFormButton,
  GlobalFormField,
  GlobalSelect,
  GlobalTextarea,
} from '../../components/forms'
import type { GoogleUserProfile } from '../../lib/googleAuth'
import { fetchOfficialPublicFeed, type OfficialFeedPost } from '../../lib/publicFeedClient'

interface CommunityFeedHubProps {
  initialKind?: string
  googleUser?: GoogleUserProfile | null
  onRequestGoogleAuth?: (actionLabel: string) => void
  onNavigate?: (to: string) => void
}

interface ApprovedContribution {
  id: number
  kind: string
  title: string
  description: string
  entity_ref: string
  author_name: string
  media_path: string | null
  media_mime: string | null
  moderated_at: string | null
  created_at: string
}

const KIND_LABELS: Record<string, string> = {
  news: 'Notícia',
  'patch-note': 'Patch Note',
  update: 'Update',
  guide: 'Guia',
  photo: 'Foto',
  screenshot: 'Print do Jogo',
  video: 'Vídeo',
  tutorial: 'Tutorial',
  gallery: 'Galeria',
  correction: 'Evidência de Correção',
}

export function CommunityFeedHub({ initialKind = '', googleUser = null, onRequestGoogleAuth, onNavigate }: CommunityFeedHubProps) {
  const [feed, setFeed] = useState<OfficialFeedPost[]>([])
  const [contributions, setContributions] = useState<ApprovedContribution[]>([])
  const [filterKind, setFilterKind] = useState(['news', 'patch-note', 'update', 'guide'].includes(initialKind) ? initialKind : '')
  const [searchQuery, setSearchQuery] = useState('')
  const [contribModalOpen, setContribModalOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [focusedSlug, setFocusedSlug] = useState<string>(() => {
    if (typeof window === 'undefined') return ''
    return new URLSearchParams(window.location.search).get('post')?.trim() || ''
  })

  // Public contribution form (always enters moderation queue)
  const [kind, setKind] = useState('screenshot')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [entityRef, setEntityRef] = useState('')
  const [authorName, setAuthorName] = useState('')
  const [mediaBase64, setMediaBase64] = useState<string>('')
  const [mediaMime, setMediaMime] = useState<string>('')
  const [fileName, setFileName] = useState<string>('')
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [feedItems, contribResp] = await Promise.all([
        fetchOfficialPublicFeed({ kind: filterKind || undefined }),
        fetch('/api/v1/public/contributions', { cache: 'no-store' }),
      ])
      setFeed(feedItems)
      if (contribResp.ok) {
        const json = (await contribResp.json()) as { items?: ApprovedContribution[] }
        setContributions(json.items ?? [])
      }
    } catch {
      // Offline graceful state
    } finally {
      setLoading(false)
    }
  }, [filterKind])

  useEffect(() => {
    void loadData()
  }, [loadData])

  useEffect(() => {
    if (!focusedSlug || loading) return
    const target = document.getElementById(`feed-post-${focusedSlug}`)
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }, [focusedSlug, loading, feed])

  useEffect(() => {
    const syncSlug = () => {
      setFocusedSlug(new URLSearchParams(window.location.search).get('post')?.trim() || '')
    }
    window.addEventListener('popstate', syncSlug)
    return () => window.removeEventListener('popstate', syncSlug)
  }, [])

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) {
      setMediaBase64('')
      setMediaMime('')
      setFileName('')
      return
    }
    if (file.size > 8 * 1024 * 1024) {
      setFeedback({ type: 'err', text: 'Arquivo excede o limite máximo de 8 MB.' })
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      setMediaBase64(typeof reader.result === 'string' ? reader.result : '')
      setMediaMime(file.type)
      setFileName(file.name)
    }
    reader.readAsDataURL(file)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFeedback(null)
    setSubmitting(true)
    try {
      const resp = await fetch('/api/v1/public/contributions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind,
          title,
          description,
          entityRef,
          authorName: authorName || 'Jogador Interlude C6',
          mediaBase64: mediaBase64 || undefined,
          mediaMime: mediaMime || undefined,
        }),
      })
      const json = (await resp.json()) as { ok?: boolean; message?: string; error?: string }
      if (!resp.ok || !json.ok) {
        setFeedback({ type: 'err', text: json.error ?? 'Não foi possível enviar a contribuição.' })
      } else {
        setFeedback({
          type: 'ok',
          text: json.message ?? 'Enviado para moderação. Será publicado automaticamente após aprovação.',
        })
        setTitle('')
        setDescription('')
        setEntityRef('')
        setMediaBase64('')
        setMediaMime('')
        setFileName('')
      }
    } catch {
      setFeedback({ type: 'err', text: 'Serviço indisponível no modo offline.' })
    } finally {
      setSubmitting(false)
    }
  }

  const filteredFeed = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return feed
    return feed.filter((p) => `${p.title} ${p.summary} ${p.body} ${p.kind}`.toLowerCase().includes(q))
  }, [feed, searchQuery])

  const filteredContribs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return contributions
    return contributions.filter((c) => `${c.title} ${c.description} ${c.author_name} ${c.entity_ref}`.toLowerCase().includes(q))
  }, [contributions, searchQuery])

  return (
    <div className="kaos-community-page" id="catalogo" data-testid="community-hub-page">
      <GlobalContextualHeroHeader
        ariaLabel="Comunidade & Clãs — KAOS Wiki Interlude C6"
        eyebrow="COMUNIDADE INTERLUDE C6 · PUBLICAÇÕES, CLÃS & CONTRIBUIÇÕES"
        title="COMUNIDADE KAOS WIKI"
        titleAs="h1"
        description="Notícias oficiais, Patch Notes, contribuições verificadas da comunidade, discussões abertas e integração com Clan Tools."
        searchPlaceholder="Pesquisar notícias, patch notes, contribuições ou autores…"
        searchInputId="kaos-community-hero-search"
        searchLabel="Pesquisar na comunidade"
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        onSearchSubmit={setSearchQuery}
        onClearSearch={() => setSearchQuery('')}
        quickLinks={[
          { label: 'Servidores C6', href: '/servers', primary: true },
          { label: 'Meu Clã & Discord', href: '/clan' },
          { label: 'Enciclopédia C6', href: '/encyclopedia' },
          { label: 'Portal KAOS', href: '/portal' },
        ]}
        quickLinksAriaLabel="Atalhos relacionados à Comunidade KAOS Wiki"
        onNavigate={(to) => {
          if (onNavigate) onNavigate(to)
          else window.location.assign(to)
        }}
        backgroundSrc="/assets/hero-banners/hero-community.webp"
        backgroundPosition="center 24%"
        scrimOpacity={0.74}
        metaIndicatorsSlot={
          <div className="kaos-hero-indicators">
            <span><strong>{feed.length}</strong> publicações</span>
            <span aria-hidden="true">·</span>
            <span><strong>{contributions.length}</strong> contribuições aprovadas</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              className="pill is-active"
              data-testid="community-open-contrib-modal"
              onClick={() => setContribModalOpen(true)}
            >
              + Enviar Contribuição
            </button>
          </div>
        }
      />

      <div className="kaos-community-grid">
        <section className="kaos-community-card" aria-label="Feed de publicações e atualizações">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div>
              <span className="eyebrow">PUBLICAÇÕES OFICIAIS · ATUALIZAÇÃO AUTOMÁTICA</span>
              <h3 style={{ margin: '2px 0 0' }}>Notícias, Patch Notes &amp; Updates ({filteredFeed.length})</h3>
            </div>
            <div className="filter-pills" role="group" aria-label="Filtrar publicações">
              {['', 'news', 'patch-note', 'update', 'guide'].map((k) => (
                <button
                  key={k || 'all'}
                  type="button"
                  className={`pill ${filterKind === k ? 'is-active' : ''}`}
                  onClick={() => setFilterKind(k)}
                >
                  {k ? KIND_LABELS[k] : 'Todos'}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <p className="muted">Carregando feed oficial…</p>
          ) : filteredFeed.length === 0 ? (
            <p className="muted">Nenhuma publicação aprovada corresponde ao filtro atual.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {filteredFeed.map((post) => {
                const isFocused = Boolean(focusedSlug && post.slug === focusedSlug)
                return (
                  <article
                    key={post.id}
                    id={`feed-post-${post.slug}`}
                    data-post-slug={post.slug}
                    className={`kaos-community-feed-item ${isFocused ? 'is-focused' : ''}`}
                    style={isFocused ? { borderColor: 'rgba(230, 194, 122, 0.85)', boxShadow: '0 0 0 1px rgba(230, 194, 122, 0.45)' } : undefined}
                  >
                    {post.cover_image && (
                      <img
                        src={post.cover_image}
                        alt={post.title}
                        loading="lazy"
                        style={{ width: '100%', maxHeight: 200, objectFit: 'cover', borderRadius: 8, marginBottom: 8 }}
                      />
                    )}
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                      <span className="kaos-badge">{KIND_LABELS[post.kind] ?? post.kind}</span>
                      <small className="muted">{(post.published_at ?? post.updated_at).slice(0, 10)}</small>
                    </div>
                    <h4 style={{ margin: '2px 0' }}>{post.title}</h4>
                    {post.summary && <p style={{ margin: 0, color: 'var(--text-secondary)' }}>{post.summary}</p>}
                    {post.body && <p style={{ margin: 0, whiteSpace: 'pre-line', fontSize: '0.88rem' }}>{post.body}</p>}
                  </article>
                )
              })}
            </div>
          )}
        </section>

        <GlobalCommentSection
          entityRef="community-hub"
          user={googleUser}
          onRequestAuth={onRequestGoogleAuth}
        />
      </div>

      <section className="kaos-community-card" aria-label="Galeria comunitária aprovada">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div>
            <span className="eyebrow">GALERIA APROVADA PELA MODERAÇÃO</span>
            <h3 style={{ margin: '2px 0 0' }}>Contribuições Publicadas ({filteredContribs.length})</h3>
          </div>
          <button type="button" className="pill" onClick={() => setContribModalOpen(true)}>
            + Enviar Prints, Vídeos ou Evidências
          </button>
        </div>
        {filteredContribs.length === 0 ? (
          <p className="muted">Nenhuma contribuição comunitária aprovada ainda.</p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 12 }}>
            {filteredContribs.map((c) => (
              <article key={c.id} className="kaos-community-feed-item">
                <span className="kaos-badge">{KIND_LABELS[c.kind] ?? c.kind}</span>
                <h4 style={{ margin: '4px 0 2px' }}>{c.title}</h4>
                <small className="muted">Por {c.author_name}{c.entity_ref ? ` · ${c.entity_ref}` : ''}</small>
                {c.description && <p style={{ margin: '4px 0', fontSize: '0.86rem' }}>{c.description}</p>}
                {c.media_path && c.media_mime?.startsWith('image/') && (
                  <img
                    src={c.media_path}
                    alt={c.title}
                    loading="lazy"
                    style={{ width: '100%', maxHeight: 180, objectFit: 'cover', borderRadius: 6, marginTop: 4 }}
                  />
                )}
                {c.media_path && c.media_mime?.startsWith('video/') && (
                  <video src={c.media_path} controls style={{ width: '100%', maxHeight: 180, borderRadius: 6, marginTop: 4 }} />
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      {contribModalOpen && (
        <div
          className="kaos-luxury-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Enviar contribuição comunitária"
          data-testid="community-contrib-modal"
          onClick={() => setContribModalOpen(false)}
        >
          <section className="kaos-luxury-modal" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <div>
                <span className="eyebrow">CONTRIBUIÇÕES DA COMUNIDADE · MODERAÇÃO OBRIGATÓRIA</span>
                <h3 style={{ margin: '2px 0 0' }}>Enviar Prints, Vídeos, Tutoriais ou Evidências</h3>
              </div>
              <button type="button" className="kaos-luxury-modal-close" aria-label="Fechar" onClick={() => setContribModalOpen(false)}>
                ✕
              </button>
            </div>
            <p className="muted" style={{ marginTop: 0, fontSize: '0.84rem' }}>
              Todo material enviado passa pela moderação antes da publicação no site público.
            </p>
            <GlobalForm
              variant="frameless"
              submitting={submitting}
              onSubmit={handleSubmit}
              notice={
                feedback
                  ? { tone: feedback.type === 'ok' ? 'success' : 'error', text: feedback.text }
                  : null
              }
            >
              <GlobalSelect
                label="Tipo de contribuição"
                value={kind}
                onChange={(e) => setKind(e.target.value)}
                options={[
                  { value: 'screenshot', label: 'Print do Jogo (Screenshot)' },
                  { value: 'photo', label: 'Foto / Galeria' },
                  { value: 'video', label: 'Vídeo (MP4/WebM)' },
                  { value: 'tutorial', label: 'Tutorial / Guia' },
                  { value: 'correction', label: 'Evidência de Correção C6' },
                ]}
              />
              <GlobalFormField
                label="Título"
                type="text"
                required
                maxLength={140}
                placeholder="Ex.: Print da etapa #3 da Quest #350"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
              <GlobalFormField
                label="Entidade relacionada (opcional)"
                type="text"
                maxLength={120}
                placeholder="Ex.: Quest #350, Raid Boss Barakiel, Item #6373"
                value={entityRef}
                onChange={(e) => setEntityRef(e.target.value)}
              />
              <GlobalFormField
                label="Seu apelido / personagem"
                type="text"
                maxLength={60}
                placeholder={googleUser?.publicNickname || 'Jogador Interlude C6'}
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
              />
              <GlobalTextarea
                label="Descrição / Detalhes"
                rows={4}
                maxLength={2000}
                showCounter
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
              <div className="kaos-gf-field">
                <label className="kaos-gf-label">Anexo opcional (PNG, JPG, WebP, MP4 ou WebM — máx. 8 MB)</label>
                <input
                  className="kaos-gf-input"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,video/mp4,video/webm"
                  onChange={handleFileChange}
                />
                {fileName && <span className="kaos-gf-hint">Selecionado: {fileName}</span>}
              </div>
              <div className="kaos-gf-actions">
                <GlobalFormButton type="submit" loading={submitting} loadingLabel="Enviando…">
                  Enviar para Moderação
                </GlobalFormButton>
              </div>
            </GlobalForm>
          </section>
        </div>
      )}
    </div>
  )
}
