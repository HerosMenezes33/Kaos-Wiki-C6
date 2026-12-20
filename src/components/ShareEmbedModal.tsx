import { useEffect, useMemo, useState } from 'react'
import {
  buildDiscordEmbedPayload,
  buildEmbedIframeSnippet,
  buildEmbedUrl,
  buildSmartLinkUrl,
  buildSocialPlatformLinks,
  CARD_DIMENSIONS,
  createShareSnapshot,
  duplicateShareSnapshot,
  exportAsBBCode,
  exportAsCsv,
  exportAsJson,
  exportAsMarkdown,
  exportAsPlainText,
  exportAsSanitizedHtml,
  generateQrCodeDataUrl,
  generateQrCodeSvg,
  renderClientSocialCardBlob,
  resolveGradeColorInt,
  resolveShareOrigin,
  type CardFormat,
  type EmbedLayoutMode,
  type EmbedWidgetConfig,
  type PersistedShareSnapshot,
  type ShareContextInput,
  type ShareMode,
  type ShareVisibility,
} from '../lib/shareEmbedEngine'
import { resolveShortLang, type ShortLang } from '../lib/heroAndPortalI18n'
import { useToast } from '../lib/toastContext'
import { stageShareToWebhookStudio } from '../lib/webhookStudio'

interface ShareEmbedModalProps {
  open: boolean
  context: ShareContextInput
  onClose: () => void
  initialTab?: 'link' | 'card' | 'export' | 'discord' | 'embed'
}

type ModalTab = 'link' | 'card' | 'export' | 'discord' | 'embed'

const SHARE_MODAL_COPY: Record<
  ShortLang,
  {
    close: string
    tabsAria: string
    tabLink: string
    tabCard: string
    tabExport: string
    tabDiscord: string
    tabEmbed: string
    localDevWarning: string
    modeLabel: string
    modeSnapshot: string
    modeLive: string
    visLabel: string
    visPublic: string
    visUnlisted: string
    visPrivate: string
    canonicalLinkLabel: string
    smartLinkLabel: string
    copyLink: string
    copySmartLink: string
    copiedLink: string
    copiedSmartLink: string
    copyFail: string
    webShare: string
    email: string
    duplicate: string
    duplicatedOk: string
    registeringSnap: string
    snapStatusSuffix: string
    localSmartStatus: string
    cardFormatLabel: string
    cardThemeLabel: string
    themeDark: string
    themeLight: string
    themeAuto: string
    includeQr: string
    qrDirect: string
    exportPng: string
    exportWebp: string
    downloadQrSvg: string
    serverPngCard: string
    downloadCardSvg: string
    copyMd: string
    copyBb: string
    copyHtml: string
    copyJson: string
    copyTxt: string
    downloadCsv: string
    mdPreviewLabel: string
    discordIntro: string
    discordTitleEdit: string
    discordDescEdit: string
    discordCopyMsg: string
    discordCopyJson: string
    discordOpenStudio: string
    discordStudioToast: string
    discordPayloadLabel: string
    embedModeLabel: string
    embedLangLabel: string
    embedDimsLabel: string
    embedImages: string
    embedInteractive: string
    embedCompact: string
    embedLiveSync: string
    embedSnippetLabel: string
    embedCopyCode: string
    embedCopiedToast: string
  }
> = {
  pt: {
    close: 'Fechar',
    tabsAria: 'Opções de compartilhamento',
    tabLink: 'Link & Redes',
    tabCard: 'Card Visual & QR',
    tabExport: 'Exportar',
    tabDiscord: 'Discord',
    tabEmbed: 'Incorporar (Embed)',
    localDevWarning:
      'Ambiente local detectado (localhost/127.0.0.1): exportações locais (PNG, WebP, Markdown, BBCode, JSON, CSV, QR Code, Discord JSON e Embed) funcionam normalmente; prévias externas (Open Graph/crawlers) exigem domínio público HTTPS configurado em KAOS_PUBLIC_ORIGIN.',
    modeLabel: 'Modalidade de Compartilhamento',
    modeSnapshot: 'Snapshot (Congela estado & versão atual)',
    modeLive: 'Live (Acompanha atualizações públicas da Wiki)',
    visLabel: 'Visibilidade',
    visPublic: 'Público (Acesso aberto + Open Graph)',
    visUnlisted: 'Não listado (Acesso mediante link)',
    visPrivate: 'Privado (Acesso restrito · sem indexação)',
    canonicalLinkLabel: 'Link Canônico com Prévia Social',
    smartLinkLabel: 'Smart Link Direto (Preserva estado & idioma sem servidor)',
    copyLink: 'Copiar Link',
    copySmartLink: 'Copiar Smart Link',
    copiedLink: 'Link compartilhável copiado!',
    copiedSmartLink: 'Smart Link copiado!',
    copyFail: 'Não foi possível copiar automaticamente.',
    webShare: 'Compartilhar (Web Share)',
    email: 'E-mail',
    duplicate: 'Duplicar Cópia',
    duplicatedOk: 'Cópia independente criada sem alterar o original.',
    registeringSnap: 'Registrando snapshot versionado…',
    snapStatusSuffix: 'Sem dados privados, cookies ou tokens.',
    localSmartStatus: 'Smart Link local ativo (zero dados privados ou tokens).',
    cardFormatLabel: 'Formato do Card Social',
    cardThemeLabel: 'Tema do Card',
    themeDark: 'Tema Escuro (KAOS Official)',
    themeLight: 'Tema Claro',
    themeAuto: 'Automático',
    includeQr: 'Incluir QR Code escaneável no card',
    qrDirect: 'QR Code direto',
    exportPng: 'Exportar PNG',
    exportWebp: 'Exportar WebP Otimizado',
    downloadQrSvg: 'Baixar QR Code (SVG)',
    serverPngCard: 'Card Servidor (Visual Engine PNG)',
    downloadCardSvg: 'Baixar Card (SVG)',
    copyMd: 'Copiar Markdown',
    copyBb: 'Copiar BBCode',
    copyHtml: 'Copiar HTML Sanitizado',
    copyJson: 'Copiar JSON',
    copyTxt: 'Copiar Texto Formatado',
    downloadCsv: 'Baixar CSV',
    mdPreviewLabel: 'Prévia Markdown (Obsidian / Docs)',
    discordIntro:
      'Embed estruturado com cor oficial da Grade e divisão automática para conteúdos extensos. URLs privadas de webhooks nunca entram em links, snapshots ou LocalStorage.',
    discordTitleEdit: 'Título da mensagem / Embed (editável antes de copiar ou abrir no Studio)',
    discordDescEdit: 'Descrição do Embed',
    discordCopyMsg: 'Copiar Mensagem Discord',
    discordCopyJson: 'Copiar Embed JSON (Discohook)',
    discordOpenStudio: 'Abrir no Webhook Studio →',
    discordStudioToast: 'Embed carregado na fila do Webhook Studio (revise e confirme antes de enviar).',
    discordPayloadLabel: 'Payload Discord Embed JSON (compatível com Discohook)',
    embedModeLabel: 'Modo do Widget',
    embedLangLabel: 'Idioma',
    embedDimsLabel: 'Largura / Altura (px)',
    embedImages: 'Imagens',
    embedInteractive: 'Interativo',
    embedCompact: 'Compacto',
    embedLiveSync: 'Atualização Live',
    embedSnippetLabel: 'Código HTML Incorporável (Iframe Sandbox Seguro)',
    embedCopyCode: 'Copiar Código Embed',
    embedCopiedToast: 'Código de incorporação copiado!',
  },
  en: {
    close: 'Close',
    tabsAria: 'Sharing options',
    tabLink: 'Link & Social',
    tabCard: 'Social Card & QR',
    tabExport: 'Export',
    tabDiscord: 'Discord',
    tabEmbed: 'Embed',
    localDevWarning:
      'Local development origin detected (localhost/127.0.0.1): local exports (PNG, WebP, Markdown, BBCode, JSON, CSV, QR Code, Discord JSON & local Embed) work fully; external social crawlers / Open Graph require a public HTTPS origin via KAOS_PUBLIC_ORIGIN.',
    modeLabel: 'Share Mode',
    modeSnapshot: 'Snapshot (Freezes current state & version)',
    modeLive: 'Live (Follows public Wiki updates)',
    visLabel: 'Visibility',
    visPublic: 'Public (Open access + Open Graph)',
    visUnlisted: 'Unlisted (Accessible via direct link)',
    visPrivate: 'Private (Restricted · non-public)',
    canonicalLinkLabel: 'Canonical Link with Social Preview',
    smartLinkLabel: 'Direct Smart Link (Preserves state & language offline)',
    copyLink: 'Copy Link',
    copySmartLink: 'Copy Smart Link',
    copiedLink: 'Share link copied!',
    copiedSmartLink: 'Smart Link copied!',
    copyFail: 'Unable to copy automatically.',
    webShare: 'Share (Native)',
    email: 'Email',
    duplicate: 'Duplicate Copy',
    duplicatedOk: 'Independent copy created without modifying the original.',
    registeringSnap: 'Saving versioned snapshot…',
    snapStatusSuffix: 'Zero private data, cookies or tokens.',
    localSmartStatus: 'Local Smart Link active (zero private data or tokens).',
    cardFormatLabel: 'Social Card Format',
    cardThemeLabel: 'Card Theme',
    themeDark: 'Dark Theme (KAOS Official)',
    themeLight: 'Light Theme',
    themeAuto: 'Auto',
    includeQr: 'Include scannable QR Code on card',
    qrDirect: 'Direct QR Code',
    exportPng: 'Export PNG',
    exportWebp: 'Export Optimized WebP',
    downloadQrSvg: 'Download QR Code (SVG)',
    serverPngCard: 'Server Card (Visual Engine PNG)',
    downloadCardSvg: 'Download Card (SVG)',
    copyMd: 'Copy Markdown',
    copyBb: 'Copy BBCode',
    copyHtml: 'Copy Sanitized HTML',
    copyJson: 'Copy JSON',
    copyTxt: 'Copy Formatted Text',
    downloadCsv: 'Download CSV',
    mdPreviewLabel: 'Markdown Preview (Obsidian / Docs)',
    discordIntro:
      'Structured Discord embed with official Grade color and automatic multi-embed splitting. Private webhook URLs are never stored in links, snapshots, or LocalStorage.',
    discordTitleEdit: 'Embed Title (editable before copying or opening in Webhook Studio)',
    discordDescEdit: 'Embed Description',
    discordCopyMsg: 'Copy Discord Message',
    discordCopyJson: 'Copy Embed JSON (Discohook)',
    discordOpenStudio: 'Open in Webhook Studio →',
    discordStudioToast: 'Embed staged for Webhook Studio (review and confirm before sending).',
    discordPayloadLabel: 'Discord Embed JSON Payload (Discohook-compatible)',
    embedModeLabel: 'Widget Layout',
    embedLangLabel: 'Language',
    embedDimsLabel: 'Width / Height (px)',
    embedImages: 'Images',
    embedInteractive: 'Interactive',
    embedCompact: 'Compact',
    embedLiveSync: 'Live Sync',
    embedSnippetLabel: 'Embeddable HTML Code (Safe Sandbox Iframe)',
    embedCopyCode: 'Copy Embed Code',
    embedCopiedToast: 'Embed code copied!',
  },
  ru: {
    close: 'Закрыть',
    tabsAria: 'Параметры публикации',
    tabLink: 'Ссылка и соцсети',
    tabCard: 'Карточка и QR',
    tabExport: 'Экспорт',
    tabDiscord: 'Discord',
    tabEmbed: 'Встроить (Embed)',
    localDevWarning:
      'Обнаружена локальная среда (localhost/127.0.0.1): локальный экспорт (PNG, WebP, Markdown, BBCode, JSON, CSV, QR, Discord JSON и Embed) работает полностью; внешние превью Open Graph требуют публичный HTTPS в KAOS_PUBLIC_ORIGIN.',
    modeLabel: 'Режим ссылки',
    modeSnapshot: 'Snapshot (Фиксирует текущее состояние)',
    modeLive: 'Live (Обновляется вместе с Wiki)',
    visLabel: 'Видимость',
    visPublic: 'Публичный (Открытый доступ + Open Graph)',
    visUnlisted: 'По ссылке (Не индексируется)',
    visPrivate: 'Приватный (Ограниченный доступ)',
    canonicalLinkLabel: 'Каноническая ссылка с превью',
    smartLinkLabel: 'Прямая Smart-ссылка (Сохраняет состояние и язык)',
    copyLink: 'Копировать ссылку',
    copySmartLink: 'Копировать Smart Link',
    copiedLink: 'Ссылка скопирована!',
    copiedSmartLink: 'Smart-ссылка скопирована!',
    copyFail: 'Не удалось скопировать автоматически.',
    webShare: 'Поделиться',
    email: 'E-mail',
    duplicate: 'Создать копию',
    duplicatedOk: 'Независимая копия создана без изменения оригинала.',
    registeringSnap: 'Сохранение снапшота…',
    snapStatusSuffix: 'Без приватных данных и токенов.',
    localSmartStatus: 'Локальная Smart-ссылка активна (без приватных данных).',
    cardFormatLabel: 'Формат карточки',
    cardThemeLabel: 'Тема карточки',
    themeDark: 'Тёмная тема (KAOS)',
    themeLight: 'Светлая тема',
    themeAuto: 'Авто',
    includeQr: 'Добавить QR-код на карточку',
    qrDirect: 'Прямой QR-код',
    exportPng: 'Скачать PNG',
    exportWebp: 'Скачать WebP',
    downloadQrSvg: 'Скачать QR (SVG)',
    serverPngCard: 'Карточка сервера (PNG)',
    downloadCardSvg: 'Скачать карточку (SVG)',
    copyMd: 'Копировать Markdown',
    copyBb: 'Копировать BBCode',
    copyHtml: 'Копировать HTML',
    copyJson: 'Копировать JSON',
    copyTxt: 'Копировать текст',
    downloadCsv: 'Скачать CSV',
    mdPreviewLabel: 'Предпросмотр Markdown',
    discordIntro:
      'Официальный цвет грейда и автоматическое разбиение длинных сообщений. Приватные URL вебхуков никогда не сохраняются в ссылках и LocalStorage.',
    discordTitleEdit: 'Заголовок Embed (можно отредактировать)',
    discordDescEdit: 'Описание Embed',
    discordCopyMsg: 'Копировать сообщение',
    discordCopyJson: 'Копировать JSON (Discohook)',
    discordOpenStudio: 'Открыть в Webhook Studio →',
    discordStudioToast: 'Embed передан в Webhook Studio (проверьте перед отправкой).',
    discordPayloadLabel: 'Discord Embed JSON (совместим с Discohook)',
    embedModeLabel: 'Режим виджета',
    embedLangLabel: 'Язык',
    embedDimsLabel: 'Ширина / Высота (px)',
    embedImages: 'Изображения',
    embedInteractive: 'Интерактивный',
    embedCompact: 'Компактный',
    embedLiveSync: 'Live-обновление',
    embedSnippetLabel: 'HTML-код для встраивания (Безопасный Iframe)',
    embedCopyCode: 'Копировать код Embed',
    embedCopiedToast: 'Код встраивания скопирован!',
  },
  es: {
    close: 'Cerrar',
    tabsAria: 'Opciones para compartir',
    tabLink: 'Enlace y Redes',
    tabCard: 'Tarjeta y QR',
    tabExport: 'Exportar',
    tabDiscord: 'Discord',
    tabEmbed: 'Incrustar (Embed)',
    localDevWarning:
      'Entorno local detectado (localhost/127.0.0.1): las exportaciones locales (PNG, WebP, Markdown, BBCode, JSON, CSV, QR, Discord JSON y Embed) funcionan; las vistas previas externas Open Graph requieren un origen HTTPS público en KAOS_PUBLIC_ORIGIN.',
    modeLabel: 'Modalidad',
    modeSnapshot: 'Snapshot (Congela estado y versión actual)',
    modeLive: 'Live (Sigue actualizaciones públicas de la Wiki)',
    visLabel: 'Visibilidad',
    visPublic: 'Público (Acceso abierto + Open Graph)',
    visUnlisted: 'No listado (Acceso mediante enlace)',
    visPrivate: 'Privado (Acceso restringido)',
    canonicalLinkLabel: 'Enlace Canónico con Vista Previa',
    smartLinkLabel: 'Smart Link Directo (Preserva estado e idioma)',
    copyLink: 'Copiar Enlace',
    copySmartLink: 'Copiar Smart Link',
    copiedLink: '¡Enlace copiado!',
    copiedSmartLink: '¡Smart Link copiado!',
    copyFail: 'No se pudo copiar automáticamente.',
    webShare: 'Compartir (Nativo)',
    email: 'Correo',
    duplicate: 'Duplicar Copia',
    duplicatedOk: 'Copia independiente creada sin alterar el original.',
    registeringSnap: 'Registrando snapshot versionado…',
    snapStatusSuffix: 'Sin datos privados, cookies ni tokens.',
    localSmartStatus: 'Smart Link local activo (cero datos privados).',
    cardFormatLabel: 'Formato de Tarjeta Social',
    cardThemeLabel: 'Tema de la Tarjeta',
    themeDark: 'Tema Oscuro (KAOS Oficial)',
    themeLight: 'Tema Claro',
    themeAuto: 'Automático',
    includeQr: 'Incluir código QR escaneable',
    qrDirect: 'Código QR directo',
    exportPng: 'Exportar PNG',
    exportWebp: 'Exportar WebP Optimizado',
    downloadQrSvg: 'Descargar QR (SVG)',
    serverPngCard: 'Tarjeta Servidor (Visual Engine PNG)',
    downloadCardSvg: 'Descargar Tarjeta (SVG)',
    copyMd: 'Copiar Markdown',
    copyBb: 'Copiar BBCode',
    copyHtml: 'Copiar HTML Sanitizado',
    copyJson: 'Copiar JSON',
    copyTxt: 'Copiar Texto Formateado',
    downloadCsv: 'Descargar CSV',
    mdPreviewLabel: 'Vista previa Markdown (Obsidian / Docs)',
    discordIntro:
      'Embed con color oficial de Grado y división automática sin truncar contenido. Las URLs privadas de webhooks jamás se guardan en enlaces o LocalStorage.',
    discordTitleEdit: 'Título del Embed (editable antes de copiar o abrir en Studio)',
    discordDescEdit: 'Descripción del Embed',
    discordCopyMsg: 'Copiar Mensaje Discord',
    discordCopyJson: 'Copiar Embed JSON (Discohook)',
    discordOpenStudio: 'Abrir en Webhook Studio →',
    discordStudioToast: 'Embed enviado a Webhook Studio (revisa y confirma antes de enviar).',
    discordPayloadLabel: 'Payload Discord Embed JSON (compatible con Discohook)',
    embedModeLabel: 'Modo del Widget',
    embedLangLabel: 'Idioma',
    embedDimsLabel: 'Ancho / Alto (px)',
    embedImages: 'Imágenes',
    embedInteractive: 'Interactivo',
    embedCompact: 'Compacto',
    embedLiveSync: 'Sincronización Live',
    embedSnippetLabel: 'Código HTML Incrustable (Iframe Sandbox Seguro)',
    embedCopyCode: 'Copiar Código Embed',
    embedCopiedToast: '¡Código incrustable copiado!',
  },
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export function ShareEmbedModal({ open, context, onClose, initialTab = 'link' }: ShareEmbedModalProps) {
  const { pushToast } = useToast()
  const shortLang = resolveShortLang(context.locale)
  const t = SHARE_MODAL_COPY[shortLang]

  const [tab, setTab] = useState<ModalTab>(initialTab)
  const [mode, setMode] = useState<ShareMode>('snapshot')
  const [visibility, setVisibility] = useState<ShareVisibility>('public')
  const [snapshot, setSnapshot] = useState<PersistedShareSnapshot | null>(null)
  const [creating, setCreating] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  // Visual card & QR state
  const [cardFormat, setCardFormat] = useState<CardFormat>('og')
  const [cardTheme, setCardTheme] = useState<'dark' | 'light'>(context.theme === 'light' ? 'light' : 'dark')
  const [includeQr, setIncludeQr] = useState(true)
  const [qrDataUrl, setQrDataUrl] = useState('')

  // Editable Discord Embed fields
  const [discordTitle, setDiscordTitle] = useState(context.title)
  const [discordDesc, setDiscordDesc] = useState(context.description)

  // Embed configurator state
  const [embedCfg, setEmbedCfg] = useState<EmbedWidgetConfig>({
    entityType: context.entityType,
    entityId: context.entityId,
    layout: 'interactive',
    theme: context.theme,
    locale: context.locale,
    width: '100%',
    height: 360,
    showImages: true,
    interactive: true,
    compact: false,
    liveSync: mode === 'live',
  })

  useEffect(() => {
    setDiscordTitle(context.title)
    setDiscordDesc(context.description)
  }, [context.title, context.description])

  const { origin, isLocal } = useMemo(() => resolveShareOrigin(), [])
  const smartUrl = useMemo(() => buildSmartLinkUrl(origin, context, mode), [origin, context, mode])
  const activeUrl = snapshot?.shareUrl || smartUrl
  const effectiveIsLocal = snapshot?.isLocalOrigin ?? isLocal

  // Auto-create or deduplicate snapshot when opening so Open Graph, Cards, and Embeds work immediately
  useEffect(() => {
    if (!open) return
    let cancelled = false
    setCreating(true)
    setErrorMsg('')
    createShareSnapshot(context, mode, visibility)
      .then((snap) => {
        if (!cancelled) {
          setSnapshot(snap)
          setEmbedCfg((prev) => ({
            ...prev,
            shareId: snap.shareId,
            entityType: snap.entityType,
            entityId: snap.entityId,
            liveSync: mode === 'live',
          }))
        }
      })
      .catch((err) => {
        if (!cancelled) setErrorMsg(err instanceof Error ? err.message : t.localSmartStatus)
      })
      .finally(() => {
        if (!cancelled) setCreating(false)
      })
    return () => {
      cancelled = true
    }
  }, [open, context.canonicalPath, context.entityId, context.entityType, mode, visibility])

  useEffect(() => {
    if (!open) return
    generateQrCodeDataUrl(activeUrl)
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''))
  }, [open, activeUrl])

  if (!open) return null

  const socialLinks = buildSocialPlatformLinks(activeUrl, context.title, context.description)
  const markdownTxt = exportAsMarkdown(context, activeUrl, mode)
  const bbcodeTxt = exportAsBBCode(context, activeUrl)
  const htmlTxt = exportAsSanitizedHtml(context, activeUrl)
  const jsonTxt = exportAsJson(context, activeUrl, mode)
  const plainTxt = exportAsPlainText(context, activeUrl, mode)
  const csvTxt = context.tableRows?.length ? exportAsCsv(context.tableRows) : ''

  const editedDiscordContext: ShareContextInput = {
    ...context,
    title: discordTitle.trim() || context.title,
    description: discordDesc.trim() || context.description,
  }
  const discordPayload = buildDiscordEmbedPayload(
    editedDiscordContext,
    activeUrl,
    snapshot ? `${snapshot.cardPngUrl}?format=og&theme=${cardTheme}` : undefined,
    origin,
  )
  const gradeHex = `#${resolveGradeColorInt(context.grade).toString(16).padStart(6, '0')}`
  const previewUrl = new URL(buildEmbedUrl(window.location.origin, { ...embedCfg, shareId: snapshot?.shareId }))
  const embedPreviewPath = previewUrl.pathname + previewUrl.search
  const embedCode = buildEmbedIframeSnippet(origin, { ...embedCfg, shareId: snapshot?.shareId })

  const copyText = async (text: string, msg: string) => {
    try {
      await navigator.clipboard.writeText(text)
      pushToast(msg, { tone: 'success' })
    } catch {
      pushToast(t.copyFail, { tone: 'warning' })
    }
  }

  const handleWebShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: context.title, text: context.description, url: activeUrl })
        return
      } catch {
        // Fallback to copy
      }
    }
    await copyText(activeUrl, t.copiedLink)
  }

  const handleDuplicate = async () => {
    if (!snapshot) return
    try {
      const cloned = await duplicateShareSnapshot(snapshot.shareId)
      setSnapshot(cloned)
      pushToast(`${t.duplicatedOk} (${cloned.shareId})`, { tone: 'success' })
    } catch (err) {
      pushToast(err instanceof Error ? err.message : t.copyFail, { tone: 'warning' })
    }
  }

  const handleDownloadCard = async (ext: 'png' | 'webp') => {
    try {
      const blob = await renderClientSocialCardBlob(
        { ...context, theme: cardTheme },
        activeUrl,
        cardFormat,
        ext === 'webp' ? 'image/webp' : 'image/png',
        includeQr,
      )
      downloadBlob(blob, `kaos-wiki-${context.entityType}-${cardFormat}.${ext}`)
      pushToast(`${ext.toUpperCase()} (${CARD_DIMENSIONS[cardFormat].w}×${CARD_DIMENSIONS[cardFormat].h})`, { tone: 'success' })
    } catch {
      pushToast(t.copyFail, { tone: 'warning' })
    }
  }

  const handleDownloadQrSvg = async () => {
    try {
      const svg = await generateQrCodeSvg(activeUrl)
      downloadBlob(new Blob([svg], { type: 'image/svg+xml' }), `kaos-qr-${context.entityType}.svg`)
      pushToast('QR SVG', { tone: 'success' })
    } catch {
      pushToast(t.copyFail, { tone: 'warning' })
    }
  }

  const handleOpenWebhookStudio = () => {
    const ok = stageShareToWebhookStudio(
      discordPayload as unknown as Parameters<typeof stageShareToWebhookStudio>[0],
    )
    if (ok) {
      pushToast(t.discordStudioToast, { tone: 'info' })
      onClose()
      if (typeof window !== 'undefined') {
        window.history.pushState({}, '', '/clan?tab=webhooks')
        window.dispatchEvent(new PopStateEvent('popstate'))
      }
    }
  }

  return (
    <div
      className="kaos-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kaos-share-modal-title"
      data-testid="kaos-share-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="kaos-share-dialog">
        <header className="kaos-share-dialog-head">
          <div>
            <span className="eyebrow">KAOS SHARE &amp; EMBED ENGINE · INTERLUDE C6 · {mode.toUpperCase()}</span>
            <h2 id="kaos-share-modal-title">{context.title}</h2>
          </div>
          <button type="button" className="kaos-footer-action" onClick={onClose}>
            {t.close}
          </button>
        </header>

        <nav className="companion-tabs" aria-label={t.tabsAria} style={{ marginBottom: 12 }}>
          {([
            ['link', t.tabLink],
            ['card', t.tabCard],
            ['export', t.tabExport],
            ['discord', t.tabDiscord],
            ['embed', t.tabEmbed],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`companion-tab ${tab === id ? 'is-active' : ''}`}
              aria-pressed={tab === id}
              data-testid={`share-tab-${id}`}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </nav>

        {effectiveIsLocal && (
          <p className="window-note" data-testid="share-local-origin-notice" style={{ color: '#fbbf24', marginBottom: 8 }}>
            {t.localDevWarning}
          </p>
        )}
        {errorMsg && <p className="window-note" style={{ color: '#f87171', marginBottom: 8 }}>{errorMsg}</p>}

        {tab === 'link' && (
          <div className="kaos-share-pane">
            <div className="form-grid-2">
              <label className="kaos-field">
                <span>{t.modeLabel}</span>
                <select value={mode} onChange={(e) => setMode(e.target.value as ShareMode)}>
                  <option value="snapshot">{t.modeSnapshot}</option>
                  <option value="live">{t.modeLive}</option>
                </select>
              </label>
              <label className="kaos-field">
                <span>{t.visLabel}</span>
                <select value={visibility} onChange={(e) => setVisibility(e.target.value as ShareVisibility)}>
                  <option value="public">{t.visPublic}</option>
                  <option value="unlisted">{t.visUnlisted}</option>
                  <option value="private">{t.visPrivate}</option>
                </select>
              </label>
            </div>

            <label className="kaos-field" style={{ marginTop: 10 }}>
              <span>{snapshot ? `${t.canonicalLinkLabel} (${snapshot.shareId})` : 'Smart Link'}</span>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input readOnly value={activeUrl} style={{ flex: '1 1 auto', minWidth: 0, width: '100%' }} />
                <button
                  type="button"
                  className="detail-action"
                  style={{ width: 'auto', flex: '0 0 auto', whiteSpace: 'nowrap', paddingInline: 16 }}
                  onClick={() => copyText(activeUrl, t.copiedLink)}
                >
                  {t.copyLink}
                </button>
              </div>
            </label>

            <label className="kaos-field" style={{ marginTop: 8 }}>
              <span>{t.smartLinkLabel}</span>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input readOnly value={smartUrl} style={{ flex: '1 1 auto', minWidth: 0, width: '100%' }} />
                <button
                  type="button"
                  className="detail-action ghost"
                  style={{ width: 'auto', flex: '0 0 auto', whiteSpace: 'nowrap', paddingInline: 16 }}
                  onClick={() => copyText(smartUrl, t.copiedSmartLink)}
                >
                  {t.copySmartLink}
                </button>
              </div>
            </label>

            <div className="filter-pills" style={{ marginTop: 12 }}>
              <button type="button" className="pill is-active" onClick={handleWebShare}>
                {t.webShare}
              </button>
              <a className="pill" href={socialLinks.whatsapp} target="_blank" rel="noopener noreferrer">WhatsApp</a>
              <a className="pill" href={socialLinks.telegram} target="_blank" rel="noopener noreferrer">Telegram</a>
              <a className="pill" href={socialLinks.x} target="_blank" rel="noopener noreferrer">X / Twitter</a>
              <a className="pill" href={socialLinks.reddit} target="_blank" rel="noopener noreferrer">Reddit</a>
              <a className="pill" href={socialLinks.facebook} target="_blank" rel="noopener noreferrer">Facebook</a>
              <a className="pill" href={socialLinks.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn</a>
              <a className="pill" href={socialLinks.email}>{t.email}</a>
              {snapshot && (
                <button type="button" className="pill" onClick={handleDuplicate}>
                  {t.duplicate}
                </button>
              )}
            </div>

            <p className="window-note" style={{ marginTop: 10 }}>
              {creating
                ? t.registeringSnap
                : snapshot
                  ? `${snapshot.dataVersion} / ${snapshot.formulaVersion} · ${snapshot.mode.toUpperCase()} · ${t.snapStatusSuffix}`
                  : t.localSmartStatus}
            </p>
          </div>
        )}

        {tab === 'card' && (
          <div className="kaos-share-pane">
            <div className="form-grid-2">
              <label className="kaos-field">
                <span>{t.cardFormatLabel}</span>
                <select value={cardFormat} onChange={(e) => setCardFormat(e.target.value as CardFormat)}>
                  {(Object.keys(CARD_DIMENSIONS) as CardFormat[]).map((k) => (
                    <option key={k} value={k}>{CARD_DIMENSIONS[k].label}</option>
                  ))}
                </select>
              </label>
              <label className="kaos-field">
                <span>{t.cardThemeLabel}</span>
                <select value={cardTheme} onChange={(e) => setCardTheme(e.target.value as 'dark' | 'light')}>
                  <option value="dark">{t.themeDark}</option>
                  <option value="light">{t.themeLight}</option>
                </select>
              </label>
            </div>
            <label className="kaos-field checkbox-inline" style={{ marginTop: 8 }}>
              <input type="checkbox" checked={includeQr} onChange={(e) => setIncludeQr(e.target.checked)} />
              <span>{t.includeQr}</span>
            </label>

            <div className="kaos-share-card-preview-row">
              {snapshot ? (
                <img
                  src={`${snapshot.cardSvgUrl}?format=${cardFormat}&theme=${cardTheme}&qr=${includeQr ? '1' : '0'}`}
                  alt={context.title}
                  className="kaos-share-card-img"
                />
              ) : (
                <div className="kaos-share-card-placeholder">{context.title}</div>
              )}
              {qrDataUrl && (
                <div className="kaos-share-qr-box">
                  <img src={qrDataUrl} alt="QR Code KAOS Wiki" width={136} height={136} />
                  <small>{t.qrDirect}</small>
                </div>
              )}
            </div>

            <div className="filter-pills" style={{ marginTop: 12 }}>
              <button type="button" className="pill is-active" onClick={() => handleDownloadCard('png')}>
                {t.exportPng} ({CARD_DIMENSIONS[cardFormat].w}×{CARD_DIMENSIONS[cardFormat].h})
              </button>
              <button type="button" className="pill is-active" onClick={() => handleDownloadCard('webp')}>
                {t.exportWebp}
              </button>
              <button type="button" className="pill" onClick={handleDownloadQrSvg}>
                {t.downloadQrSvg}
              </button>
              {snapshot && (
                <>
                  <a
                    className="pill"
                    href={`${snapshot.cardPngUrl}?format=${cardFormat}&theme=${cardTheme}&qr=${includeQr ? '1' : '0'}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {t.serverPngCard}
                  </a>
                  <a
                    className="pill"
                    href={`${snapshot.cardSvgUrl}?format=${cardFormat}&theme=${cardTheme}&qr=${includeQr ? '1' : '0'}`}
                    download={`kaos-card-${context.entityType}.svg`}
                  >
                    {t.downloadCardSvg}
                  </a>
                </>
              )}
            </div>
          </div>
        )}

        {tab === 'export' && (
          <div className="kaos-share-pane">
            <div className="filter-pills" style={{ marginBottom: 10 }}>
              <button type="button" className="pill is-active" onClick={() => copyText(markdownTxt, 'Markdown!')}>
                {t.copyMd}
              </button>
              <button type="button" className="pill" onClick={() => copyText(bbcodeTxt, 'BBCode!')}>
                {t.copyBb}
              </button>
              <button type="button" className="pill" onClick={() => copyText(htmlTxt, 'HTML!')}>
                {t.copyHtml}
              </button>
              <button type="button" className="pill" onClick={() => copyText(jsonTxt, 'JSON!')}>
                {t.copyJson}
              </button>
              <button type="button" className="pill" onClick={() => copyText(plainTxt, 'TXT!')}>
                {t.copyTxt}
              </button>
              {csvTxt && (
                <button
                  type="button"
                  className="pill"
                  onClick={() => downloadBlob(new Blob([csvTxt], { type: 'text/csv;charset=utf-8' }), `kaos-${context.entityType}.csv`)}
                >
                  {t.downloadCsv}
                </button>
              )}
            </div>
            <label className="kaos-field">
              <span>{t.mdPreviewLabel}</span>
              <textarea readOnly rows={7} value={markdownTxt} />
            </label>
          </div>
        )}

        {tab === 'discord' && (
          <div className="kaos-share-pane">
            <p className="window-note">{t.discordIntro}</p>

            {/* Live Discord Embed Visual Preview */}
            <div
              data-testid="share-discord-preview"
              style={{
                marginTop: 8,
                padding: '12px 14px',
                borderRadius: 8,
                background: 'rgba(9, 14, 24, 0.88)',
                border: '1px solid rgba(112, 168, 224, 0.22)',
                borderLeft: `4px solid ${gradeHex}`,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <strong style={{ display: 'block', color: '#eef2f7', fontSize: 14 }}>{discordTitle}</strong>
                  <p style={{ margin: '4px 0 8px', color: '#a8bdd8', fontSize: 12.5 }}>{discordDesc}</p>
                  {context.highlights && context.highlights.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {context.highlights.slice(0, 6).map((h) => (
                        <span key={h} className="mini-tag gold">{h}</span>
                      ))}
                    </div>
                  )}
                </div>
                {context.iconPath && (
                  <img
                    src={context.iconPath}
                    alt=""
                    width={44}
                    height={44}
                    style={{ borderRadius: 6, objectFit: 'contain', flexShrink: 0 }}
                  />
                )}
              </div>
              <div style={{ marginTop: 8, fontSize: 11, color: '#7e93ad' }}>
                KAOS Wiki · Lineage II Interlude C6 · {context.locale}
                {context.grade ? ` · ${context.grade}-Grade` : ''}
                {discordPayload.embeds.length > 1 ? ` · ${discordPayload.embeds.length} embeds` : ''}
              </div>
            </div>

            <div className="form-grid-2" style={{ marginTop: 10 }}>
              <label className="kaos-field">
                <span>{t.discordTitleEdit}</span>
                <input value={discordTitle} onChange={(e) => setDiscordTitle(e.target.value)} maxLength={256} />
              </label>
              <label className="kaos-field">
                <span>{t.discordDescEdit}</span>
                <input value={discordDesc} onChange={(e) => setDiscordDesc(e.target.value)} maxLength={400} />
              </label>
            </div>

            <div className="filter-pills" style={{ margin: '10px 0' }}>
              <button type="button" className="pill is-active" onClick={() => copyText(markdownTxt, 'Discord Markdown!')}>
                {t.discordCopyMsg}
              </button>
              <button
                type="button"
                className="pill"
                onClick={() => copyText(JSON.stringify(discordPayload, null, 2), 'Discord Embed JSON!')}
              >
                {t.discordCopyJson}
              </button>
              <button
                type="button"
                className="pill is-active"
                data-testid="share-open-webhook-studio"
                onClick={handleOpenWebhookStudio}
              >
                {t.discordOpenStudio}
              </button>
            </div>
            <label className="kaos-field">
              <span>{t.discordPayloadLabel}</span>
              <textarea readOnly rows={6} value={JSON.stringify(discordPayload, null, 2)} />
            </label>
          </div>
        )}

        {tab === 'embed' && (
          <div className="kaos-share-pane">
            <div className="form-grid-2">
              <label className="kaos-field">
                <span>{t.embedModeLabel}</span>
                <select value={embedCfg.layout} onChange={(e) => setEmbedCfg((p) => ({ ...p, layout: e.target.value as EmbedLayoutMode }))}>
                  <option value="compact">Compact</option>
                  <option value="card">Card</option>
                  <option value="detailed">Detailed</option>
                  <option value="interactive">Interactive</option>
                  <option value="full">Full</option>
                </select>
              </label>
              <label className="kaos-field">
                <span>{t.cardThemeLabel}</span>
                <select value={embedCfg.theme} onChange={(e) => setEmbedCfg((p) => ({ ...p, theme: e.target.value as 'dark' | 'light' | 'auto' }))}>
                  <option value="dark">{t.themeDark}</option>
                  <option value="light">{t.themeLight}</option>
                  <option value="auto">{t.themeAuto}</option>
                </select>
              </label>
              <label className="kaos-field">
                <span>{t.embedLangLabel}</span>
                <select value={embedCfg.locale} onChange={(e) => setEmbedCfg((p) => ({ ...p, locale: e.target.value as EmbedWidgetConfig['locale'] }))}>
                  <option value="pt-BR">Português (BR)</option>
                  <option value="en-US">English (US)</option>
                  <option value="ru-RU">Русский</option>
                  <option value="es-ES">Español</option>
                </select>
              </label>
              <label className="kaos-field">
                <span>{t.embedDimsLabel}</span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input value={embedCfg.width} onChange={(e) => setEmbedCfg((p) => ({ ...p, width: e.target.value }))} style={{ width: '50%' }} />
                  <input
                    type="number"
                    min={180}
                    max={900}
                    value={embedCfg.height}
                    onChange={(e) => setEmbedCfg((p) => ({ ...p, height: Math.max(180, Number(e.target.value) || 360) }))}
                    style={{ width: '50%' }}
                  />
                </div>
              </label>
            </div>

            <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 8 }}>
              <label className="checkbox-inline"><input type="checkbox" checked={embedCfg.showImages} onChange={(e) => setEmbedCfg((p) => ({ ...p, showImages: e.target.checked }))} /> {t.embedImages}</label>
              <label className="checkbox-inline"><input type="checkbox" checked={embedCfg.interactive} onChange={(e) => setEmbedCfg((p) => ({ ...p, interactive: e.target.checked }))} /> {t.embedInteractive}</label>
              <label className="checkbox-inline"><input type="checkbox" checked={embedCfg.compact} onChange={(e) => setEmbedCfg((p) => ({ ...p, compact: e.target.checked }))} /> {t.embedCompact}</label>
              <label className="checkbox-inline"><input type="checkbox" checked={embedCfg.liveSync} onChange={(e) => setEmbedCfg((p) => ({ ...p, liveSync: e.target.checked }))} /> {t.embedLiveSync}</label>
            </div>

            <div className="kaos-embed-live-preview" style={{ marginTop: 10 }}>
              <iframe
                src={embedPreviewPath}
                title={context.title}
                style={{ width: '100%', height: Math.min(280, embedCfg.height), border: 0, borderRadius: 10 }}
              />
            </div>

            <label className="kaos-field" style={{ marginTop: 10 }}>
              <span>{t.embedSnippetLabel}</span>
              <textarea readOnly rows={3} value={embedCode} />
            </label>
            <button type="button" className="detail-action" style={{ marginTop: 8 }} onClick={() => copyText(embedCode, t.embedCopiedToast)}>
              {t.embedCopyCode}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
