/// <reference types="vite/client" />

import { lazy, Suspense, useRef, useState } from 'react'
import { useI18n } from '../lib/i18nContext'
import { useKaosIdentity } from '../lib/identityContext'
import { buildSocialPlatformLinks, type ShareContextInput } from '../lib/shareEmbedEngine'
import { GlobalForm, GlobalFormButton, GlobalFormField, GlobalTextarea } from './forms'

const ShareEmbedModal = lazy(() =>
  import('./ShareEmbedModal').then((m) => ({ default: m.ShareEmbedModal })),
)

type LangKey = 'pt' | 'en' | 'ru' | 'es'
type DialogMode = 'about' | 'faq' | 'sitemap' | 'privacy' | 'terms' | 'contact' | 'feedback' | 'bug_report'

function getLang(locale: string): LangKey {
  if (locale.startsWith('en')) return 'en'
  if (locale.startsWith('ru')) return 'ru'
  if (locale.startsWith('es')) return 'es'
  return 'pt'
}

const COPY: Record<
  LangKey,
  {
    navAria: string
    about: string
    faq: string
    sitemap: string
    privacy: string
    terms: string
    socialsAria: string
    commAria: string
    contact: string
    contactTip: string
    feedback: string
    feedbackTip: string
    bugReport: string
    bugReportTip: string
    backToTop: string
    brandLine: string
    ecoWiki: string
    ecoBlog: string
    ecoApp: string
    ecoClan: string
    legal: string
    close: string
    send: string
    sending: string
    sentOk: string
    sentErr: string
    nameLabel: string
    subjectLabel: string
    messageLabel: string
    pageLabel: string
    adminQueueNote: string
    aboutBody: string
    faqItems: Array<{ q: string; a: string }>
    privacyBody: string
    termsBody: string
    sitemapTitle: string
  }
> = {
  pt: {
    navAria: 'Navegação institucional do KAOS Wiki',
    about: 'Sobre o KAOS',
    faq: 'FAQ',
    sitemap: 'Mapa do Site',
    privacy: 'Privacidade',
    terms: 'Termos de Uso',
    socialsAria: 'Redes sociais oficiais',
    commAria: 'Canais de comunicação e feedback',
    contact: 'Contato',
    contactTip: 'Enviar mensagem de contato à equipe KAOS Wiki',
    feedback: 'Enviar feedback',
    feedbackTip: 'Enviar sugestão ou melhoria diretamente ao painel administrativo',
    bugReport: 'Reportar erro',
    bugReportTip: 'Reportar erro de dado, link ou interface para correção',
    backToTop: 'Voltar ao topo da página',
    brandLine: 'KAOS Wiki — Conhecimento. Estratégia. Tecnologia.',
    ecoWiki: 'Wiki',
    ecoBlog: 'Atualizações',
    ecoApp: 'App',
    ecoClan: 'Clan Tools',
    legal: '© 2026 KAOS Wiki · Plataforma independente de conhecimento, base de dados verificável e ferramentas interativas para Lineage II Interlude C6.',
    close: 'Fechar',
    send: 'Enviar para revisão',
    sending: 'Enviando...',
    sentOk: 'Enviado com sucesso para a fila do painel administrativo. Obrigado por ajudar a evoluir o KAOS Wiki!',
    sentErr: 'Não foi possível enviar agora. Tente novamente em instantes.',
    nameLabel: 'Seu apelido ou nome',
    subjectLabel: 'Assunto',
    messageLabel: 'Detalhes',
    pageLabel: 'Página atual',
    adminQueueNote: 'Sua mensagem é encaminhada diretamente ao painel administrativo do KAOS Wiki.',
    aboutBody:
      'O KAOS Wiki é uma plataforma independente de conhecimento, database verificável e utilitários interativos dedicados exclusivamente ao Lineage II Interlude C6. O projeto não é um servidor privado e não comercializa itens.',
    faqItems: [
      {
        q: 'O KAOS Wiki é um servidor privado de Lineage II?',
        a: 'Não. É uma enciclopédia pública independente e um conjunto de ferramentas para jogadores de Lineage II Interlude C6.',
      },
      {
        q: 'Preciso criar conta para consultar a Wiki ou usar as calculadoras?',
        a: 'Não. Todo o conhecimento público, buscas, mapas, quests e calculadoras são abertos. Preferências locais ficam salvas no seu navegador.',
      },
      {
        q: 'Como os dados são validados para Interlude C6?',
        a: 'Os registros passam por auditoria estruturada e cruzamento entre fontes oficiais da crônica C6, mantendo proveniência rastreável.',
      },
    ],
    privacyBody:
      'A consulta pública do KAOS Wiki não exige cadastro e armazena preferências locais (idioma, tema, progresso de recipes e quests) exclusivamente no navegador. Áreas privadas de Clan Tools utilizam sessão HttpOnly validada no servidor.',
    termsBody:
      'O KAOS Wiki é um projeto independente de conhecimento e utilitários para jogadores de Lineage II Interlude C6, sem afiliação ou endosso da NCSOFT Corporation. Todas as marcas pertencem aos seus respectivos titulares.',
    sitemapTitle: 'Mapa do Site — KAOS Wiki',
  },
  en: {
    navAria: 'KAOS Wiki institutional navigation',
    about: 'About KAOS',
    faq: 'FAQ',
    sitemap: 'Sitemap',
    privacy: 'Privacy',
    terms: 'Terms of Use',
    socialsAria: 'Official social channels',
    commAria: 'Communication and feedback channels',
    contact: 'Contact',
    contactTip: 'Send a contact message to the KAOS Wiki team',
    feedback: 'Send feedback',
    feedbackTip: 'Send a suggestion directly to the admin panel',
    bugReport: 'Report bug',
    bugReportTip: 'Report a data, link or interface issue',
    backToTop: 'Back to top',
    brandLine: 'KAOS Wiki — Knowledge. Strategy. Technology.',
    ecoWiki: 'Wiki',
    ecoBlog: 'Updates',
    ecoApp: 'App',
    ecoClan: 'Clan Tools',
    legal: '© 2026 KAOS Wiki · Independent knowledge platform, verifiable database, and interactive tools for Lineage II Interlude C6.',
    close: 'Close',
    send: 'Submit',
    sending: 'Sending...',
    sentOk: 'Submitted directly to the admin moderation queue. Thank you for helping improve KAOS Wiki!',
    sentErr: 'Unable to submit right now. Please try again shortly.',
    nameLabel: 'Your nickname or name',
    subjectLabel: 'Subject',
    messageLabel: 'Details',
    pageLabel: 'Current page',
    adminQueueNote: 'Your message is sent directly to the KAOS Wiki admin panel.',
    aboutBody:
      'KAOS Wiki is an independent knowledge platform, verified database, and interactive toolset dedicated exclusively to Lineage II Interlude C6. It is not a private server and does not sell in-game items.',
    faqItems: [
      {
        q: 'Is KAOS Wiki a Lineage II private server?',
        a: 'No. It is an independent public encyclopedia and companion toolkit for Lineage II Interlude C6 players.',
      },
      {
        q: 'Do I need an account to browse the Wiki or use calculators?',
        a: 'No. All public articles, searches, maps, quests and calculators are open. Local preferences remain in your browser.',
      },
      {
        q: 'How is Interlude C6 data verified?',
        a: 'Records are audited against structured Interlude C6 sources with traceable provenance.',
      },
    ],
    privacyBody:
      'Public browsing on KAOS Wiki requires no registration and stores local preferences (language, theme, recipe and quest progress) solely in your browser. Private Clan Tools areas use server-validated HttpOnly sessions.',
    termsBody:
      'KAOS Wiki is an independent knowledge and utility platform for Lineage II Interlude C6 players, with no affiliation or endorsement from NCSOFT Corporation.',
    sitemapTitle: 'Sitemap — KAOS Wiki',
  },
  ru: {
    navAria: 'Навигация KAOS Wiki',
    about: 'О KAOS',
    faq: 'FAQ',
    sitemap: 'Карта сайта',
    privacy: 'Конфиденциальность',
    terms: 'Условия использования',
    socialsAria: 'Официальные социальные сети',
    commAria: 'Обратная связь и контакты',
    contact: 'Контакты',
    contactTip: 'Связаться с командой KAOS Wiki',
    feedback: 'Отзыв',
    feedbackTip: 'Отправить предложение напрямую в панель администратора',
    bugReport: 'Сообщить об ошибке',
    bugReportTip: 'Сообщить об ошибке данных, ссылки или интерфейса',
    backToTop: 'Наверх',
    brandLine: 'KAOS Wiki — Lineage II Knowledge & Tools',
    ecoWiki: 'Wiki',
    ecoBlog: 'Blog',
    ecoApp: 'App',
    ecoClan: 'Clan Tools',
    legal: '© 2026 KAOS Wiki · Независимый проект, не связанный с NCSOFT. Lineage II — зарегистрированный товарный знак NCSOFT Corporation.',
    close: 'Закрыть',
    send: 'Отправить',
    sending: 'Отправка...',
    sentOk: 'Успешно отправлено в панель администратора. Спасибо за помощь в развитии KAOS Wiki!',
    sentErr: 'Не удалось отправить сообщение. Повторите попытку позже.',
    nameLabel: 'Ваше имя или ник',
    subjectLabel: 'Тема',
    messageLabel: 'Подробности',
    pageLabel: 'Текущая страница',
    adminQueueNote: 'Сообщение поступает напрямую в панель администратора KAOS Wiki.',
    aboutBody:
      'KAOS Wiki — независимая база знаний и интерактивные инструменты для Lineage II Interlude C6. Проект не является игровым сервером.',
    faqItems: [
      {
        q: 'KAOS Wiki — это сервер Lineage II?',
        a: 'Нет. Это открытая энциклопедия и инструменты для игроков Interlude C6.',
      },
      {
        q: 'Нужна ли регистрация для использования базы?',
        a: 'Нет, все публичные разделы и калькуляторы доступны без аккаунта.',
      },
    ],
    privacyBody:
      'Публичный просмотр KAOS Wiki не требует регистрации; локальные настройки хранятся в браузере. Закрытые разделы Clan Tools используют серверные HttpOnly-сессии.',
    termsBody:
      'KAOS Wiki — независимый проект для игроков Lineage II Interlude C6, не связанный с NCSOFT Corporation.',
    sitemapTitle: 'Карта сайта — KAOS Wiki',
  },
  es: {
    navAria: 'Navegación institucional de KAOS Wiki',
    about: 'Sobre KAOS',
    faq: 'FAQ',
    sitemap: 'Mapa del Sitio',
    privacy: 'Privacidad',
    terms: 'Términos de Uso',
    socialsAria: 'Redes sociales oficiales',
    commAria: 'Canales de comunicación y feedback',
    contact: 'Contacto',
    contactTip: 'Enviar mensaje de contacto al equipo de KAOS Wiki',
    feedback: 'Enviar feedback',
    feedbackTip: 'Enviar sugerencia directamente al panel administrativo',
    bugReport: 'Reportar error',
    bugReportTip: 'Reportar un error de datos, enlace o interfaz',
    backToTop: 'Volver arriba',
    brandLine: 'KAOS Wiki — Lineage II Knowledge & Tools',
    ecoWiki: 'Wiki',
    ecoBlog: 'Blog',
    ecoApp: 'App',
    ecoClan: 'Clan Tools',
    legal: '© 2026 KAOS Wiki · Proyecto independiente sin vínculo oficial con NCSOFT. Lineage II es marca registrada de NCSOFT Corporation.',
    close: 'Cerrar',
    send: 'Enviar',
    sending: 'Enviando...',
    sentOk: 'Enviado directamente al panel administrativo. ¡Gracias por ayudar a mejorar KAOS Wiki!',
    sentErr: 'No se pudo enviar en este momento. Inténtalo de nuevo.',
    nameLabel: 'Tu apodo o nombre',
    subjectLabel: 'Asunto',
    messageLabel: 'Detalles',
    pageLabel: 'Página actual',
    adminQueueNote: 'Tu mensaje se envía directamente al panel administrativo de KAOS Wiki.',
    aboutBody:
      'KAOS Wiki es una plataforma independiente de conocimiento, base de datos verificada y herramientas interactivas dedicadas exclusivamente a Lineage II Interlude C6.',
    faqItems: [
      {
        q: '¿KAOS Wiki es un servidor privado de Lineage II?',
        a: 'No. Es una enciclopedia pública independiente y un conjunto de herramientas para Interlude C6.',
      },
      {
        q: '¿Necesito cuenta para consultar la Wiki?',
        a: 'No. Toda la consulta pública y las calculadoras son abiertas.',
      },
    ],
    privacyBody:
      'La navegación pública en KAOS Wiki no exige registro y guarda preferencias locales únicamente en tu navegador. Clan Tools utiliza sesiones HttpOnly validadas en el servidor.',
    termsBody:
      'KAOS Wiki es un proyecto independiente para jugadores de Lineage II Interlude C6, sin afiliación con NCSOFT Corporation.',
    sitemapTitle: 'Mapa del Sitio — KAOS Wiki',
  },
}

const SITEMAP_LINKS = [
  { href: '/wiki', label: 'Wiki' },
  { href: '/quests', label: 'Quests C6' },
  { href: '/monsters', label: 'Monstros & Bestiário' },
  { href: '/raids', label: 'Raid Bosses' },
  { href: '/items', label: 'Itens & Materiais' },
  { href: '/sets', label: 'Armor Sets' },
  { href: '/skills', label: 'Skills & Classes' },
  { href: '/mechanics', label: 'Mecânicas do Jogo' },
  { href: '/map', label: 'Mapa de Aden' },
  { href: '/luxury', label: 'Luxury Shop' },
  { href: '/workshop', label: 'Craft Workshop' },
  { href: '/simulator', label: 'Simulador de Personagem' },
  { href: '/side', label: 'Recipes Crafter' },
  { href: '/community', label: 'Blog & Comunidade' },
  { href: '/clan', label: 'Clan Tools' },
  { href: '/servers', label: 'Servidores' },
]

function officialLink(raw: string | undefined, hosts: string[]) {
  if (!raw?.trim()) return null
  try {
    const url = new URL(raw.trim())
    return url.protocol === 'https:' && !url.username && !url.password && hosts.includes(url.hostname) ? url.href : null
  } catch {
    return null
  }
}

type SocialId = 'discord' | 'youtube' | 'telegram' | 'x' | 'whatsapp'

const SOCIAL_CHANNELS: Array<{ id: SocialId; label: string; href: string | null }> = [
  { id: 'discord', label: 'Discord', href: officialLink(import.meta.env.VITE_KAOS_DISCORD_URL, ['discord.gg', 'discord.com']) },
  { id: 'youtube', label: 'YouTube', href: officialLink(import.meta.env.VITE_KAOS_YOUTUBE_URL, ['youtube.com', 'www.youtube.com', 'youtu.be']) },
  { id: 'telegram', label: 'Telegram', href: officialLink(import.meta.env.VITE_KAOS_TELEGRAM_URL, ['t.me', 'telegram.me']) },
  { id: 'x', label: 'X', href: officialLink(import.meta.env.VITE_KAOS_X_URL, ['x.com', 'twitter.com']) },
]

function SocialIcon({ id }: { id: SocialId }) {
  if (id === 'whatsapp') {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.08-.3-.15-1.26-.46-2.39-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.08-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.21 3.07.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.69.62.71.23 1.36.2 1.87.12.57-.08 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35ZM12.05 21.78h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.88 9.9-9.88 2.64 0 5.12 1.03 6.99 2.9a9.82 9.82 0 0 1 2.89 6.99c0 5.45-4.44 9.88-9.89 9.88ZM20.47 3.51A11.82 11.82 0 0 0 12.05 0C5.49 0 .16 5.33.16 11.89c0 2.1.55 4.14 1.59 5.95L.06 24l6.3-1.65a11.88 11.88 0 0 0 5.68 1.45h.01c6.55 0 11.89-5.33 11.89-11.89 0-3.18-1.24-6.16-3.47-8.4Z" />
      </svg>
    )
  }
  if (id === 'discord') {
    return (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M20.32 4.37a19.8 19.8 0 0 0-4.9-1.52.07.07 0 0 0-.08.04c-.21.38-.45.87-.62 1.26a18.27 18.27 0 0 0-5.44 0 12.6 12.6 0 0 0-.63-1.26.07.07 0 0 0-.08-.04 19.74 19.74 0 0 0-4.9 1.52.07.07 0 0 0-.03.03C.53 9.04-.32 13.58.1 18.06a.08.08 0 0 0 .03.06 19.9 19.9 0 0 0 5.99 3.03.08.08 0 0 0 .08-.03c.46-.63.87-1.3 1.23-2a.08.08 0 0 0-.04-.11 13.1 13.1 0 0 1-1.87-.9.08.08 0 0 1-.01-.13c.13-.09.25-.19.37-.29a.07.07 0 0 1 .08-.01c3.93 1.79 8.18 1.79 12.06 0a.07.07 0 0 1 .08.01c.12.1.24.2.37.29a.08.08 0 0 1-.01.13c-.6.35-1.22.65-1.87.9a.08.08 0 0 0-.04.11c.36.7.77 1.37 1.22 2a.08.08 0 0 0 .09.03 19.84 19.84 0 0 0 6-3.03.08.08 0 0 0 .03-.06c.5-5.18-.84-9.68-3.55-13.66a.06.06 0 0 0-.03-.03ZM8.02 15.33c-1.18 0-2.16-1.08-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.34-.96 2.42-2.16 2.42Zm7.97 0c-1.18 0-2.16-1.08-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.34-.95 2.42-2.16 2.42Z" />
      </svg>
    )
  }
  if (id === 'youtube') {
    return (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31.4 31.4 0 0 0 0 12a31.4 31.4 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1c.5-1.9.5-5.8.5-5.8s0-3.9-.5-5.8ZM9.6 15.6V8.4l6.3 3.6-6.3 3.6Z" />
      </svg>
    )
  }
  if (id === 'telegram') {
    return (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M21.9 4.3 18.6 20c-.2 1.1-.9 1.4-1.8.9l-4.9-3.6-2.4 2.3c-.3.3-.5.5-1 .5l.4-5 9.1-8.2c.4-.4-.1-.6-.6-.2L6.2 13.7 1.4 12.2c-1-.3-1-1 .2-1.5L20.3 3.5c.9-.3 1.7.2 1.6.8Z" />
      </svg>
    )
  }
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.66l-5.21-6.82-5.97 6.82H1.67l7.73-8.84L1.25 2.25H8.1l4.71 6.23 5.43-6.23Z" />
    </svg>
  )
}

function CommIcon({ kind }: { kind: 'contact' | 'feedback' | 'bug_report' | 'top' }) {
  if (kind === 'contact') {
    return (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="m3 7 9 6 9-6" />
      </svg>
    )
  }
  if (kind === 'feedback') {
    return (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      </svg>
    )
  }
  if (kind === 'bug_report') {
    return (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M8 2l1.88 1.88M16 2l-1.88 1.88M9 7.13v-1a3.003 3.003 0 1 1 6 0v1" />
        <path d="M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6" />
        <path d="M12 20v-9M6.53 9C4.6 8.8 3 7.1 3 5M6 13H2M3 21c0-2.1 1.7-3.9 3.8-4M20.97 5c0 2.1-1.6 3.8-3.5 4M22 13h-4M17.2 17c2.1.1 3.8 1.9 3.8 4" />
      </svg>
    )
  }
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m18 15-6-6-6 6" />
    </svg>
  )
}

export function GlobalFooter({ onNavigate }: { onNavigate: (href: string) => void }) {
  const { locale } = useI18n()
  const { user: kaosUser } = useKaosIdentity()
  const [discordShareOpen, setDiscordShareOpen] = useState(false)

  const shareLabels = {
    pt: { label: 'Compartilhar', wa: 'Compartilhar esta página no WhatsApp', dc: 'Compartilhar no Discord (Embed & Webhook Studio)', tg: 'Compartilhar esta página no Telegram' },
    en: { label: 'Share', wa: 'Share this page on WhatsApp', dc: 'Share on Discord (Embed & Webhook Studio)', tg: 'Share this page on Telegram' },
    ru: { label: 'Поделиться', wa: 'Поделиться страницей в WhatsApp', dc: 'Поделиться в Discord (Embed и Webhook Studio)', tg: 'Поделиться страницей в Telegram' },
    es: { label: 'Compartir', wa: 'Compartir esta página en WhatsApp', dc: 'Compartir en Discord (Embed y Webhook Studio)', tg: 'Compartir esta página en Telegram' },
  }[getLang(locale)]

  const buildCurrentShareContext = (): ShareContextInput => {
    const pathname = typeof window !== 'undefined' ? window.location.pathname : '/'
    const currentTitle =
      typeof document !== 'undefined' && document.title
        ? document.title
        : 'KAOS Wiki — Lineage II Interlude C6'
    const seg = pathname.split('/').filter(Boolean)
    const mod = seg[0] || 'portal'
    const entityId = seg.slice(1).join('/') || mod
    const entityType =
      mod === 'sets'
        ? 'armor-set'
        : mod === 'skills'
          ? 'class'
          : mod === 'quests'
            ? 'quest'
            : mod === 'encyclopedia' || mod === 'items'
              ? 'item'
              : mod === 'monsters'
                ? 'monster'
                : mod === 'mechanics'
                  ? 'mechanics'
                  : mod === 'servers'
                    ? 'server'
                    : 'guide'
    return {
      entityType,
      entityId,
      title: currentTitle,
      description: `${currentTitle} — Lineage II Interlude C6 (KAOS Wiki)`,
      canonicalPath: pathname,
      locale: locale as ShareContextInput['locale'],
      theme:
        typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'light'
          ? 'light'
          : 'dark',
    }
  }

  const handleExternalSocialShare = (platform: 'whatsapp' | 'telegram') => {
    const ctx = buildCurrentShareContext()
    const currentUrl = typeof window !== 'undefined' ? window.location.href : 'https://kaos.wiki'
    const links = buildSocialPlatformLinks(currentUrl, ctx.title, ctx.description)
    window.open(links[platform], '_blank', 'noopener,noreferrer')
  }
  const lang = getLang(locale)
  const copy = COPY[lang]

  const dialog = useRef<HTMLDialogElement>(null)
  const dialogTrigger = useRef<HTMLButtonElement>(null)
  const [mode, setMode] = useState<DialogMode>('feedback')
  const [submitting, setSubmitting] = useState(false)
  const [submitState, setSubmitState] = useState<{ ok: boolean; text: string } | null>(null)
  const [subjectError, setSubjectError] = useState<string | null>(null)
  const [messageError, setMessageError] = useState<string | null>(null)

  const configuredSocials = SOCIAL_CHANNELS.filter((c) => Boolean(c.href))
  const isFormMode = mode === 'contact' || mode === 'feedback' || mode === 'bug_report'

  const openDialog = (nextMode: DialogMode, trigger: HTMLButtonElement) => {
    dialogTrigger.current = trigger
    setMode(nextMode)
    setSubmitState(null)
    setSubjectError(null)
    setMessageError(null)
    dialog.current?.showModal()
  }

  function internalLink(event: React.MouseEvent<HTMLAnchorElement>, href: string) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    if (dialog.current?.open) dialog.current.close()
    onNavigate(href)
    window.scrollTo({ top: 0, behavior: 'auto' })
  }

  async function handleAdminSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!isFormMode || submitting) return
    const form = event.currentTarget
    const fields = new FormData(form)
    if (String(fields.get('kaosHp') || '').trim() !== '') return
    const authorName =
      kaosUser?.publicNickname || String(fields.get('authorName') || '').trim() || 'Jogador Interlude C6'
    const subject = String(fields.get('subject') || '').trim()
    const message = String(fields.get('message') || '').trim()
    setSubjectError(!subject ? copy.subjectLabel : null)
    setMessageError(!message ? copy.messageLabel : null)
    if (!subject || !message) return

    setSubmitting(true)
    setSubmitState(null)
    try {
      const res = await fetch('/api/v1/public/contributions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: mode,
          title: subject,
          description: message,
          entityRef: typeof window !== 'undefined' ? window.location.pathname : '/',
          authorName,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data?.ok) {
        setSubmitState({ ok: false, text: data?.error || copy.sentErr })
      } else {
        setSubmitState({ ok: true, text: copy.sentOk })
        form.reset()
      }
    } catch {
      setSubmitState({ ok: false, text: copy.sentErr })
    } finally {
      setSubmitting(false)
    }
  }

  const dialogTitle =
    mode === 'about'
      ? copy.about
      : mode === 'faq'
        ? copy.faq
        : mode === 'sitemap'
          ? copy.sitemapTitle
          : mode === 'privacy'
            ? copy.privacy
            : mode === 'terms'
              ? copy.terms
              : mode === 'contact'
                ? copy.contact
                : mode === 'bug_report'
                  ? copy.bugReport
                  : copy.feedback

  return (
    <footer className="kaos-site-footer" id="kaos-contato" data-standard="KAOS-Global-Footer-Standard">
      <div className="kaos-footer-inner">
        {/* Linha 1 — Banner institucional compacto (esquerda, Ordem 08) + Navegação institucional */}
        <div className="kaos-footer-top-band">
          <a
            href="/"
            className="kaos-footer-inst-banner"
            data-testid="kaos-footer-inst-banner"
            onClick={(e) => internalLink(e, '/')}
            aria-label="KAOS WIKI — Interlude C6"
          >
            <img
              src="/assets/brand/kaos-wiki/footer-institutional-banner-c6.webp?v=o16"
              alt=""
              className="kaos-footer-inst-banner-bg"
              loading="lazy"
              decoding="async"
            />
            <div className="kaos-footer-inst-banner-scrim" aria-hidden="true" />
            <div className="kaos-footer-inst-banner-content">
              <img
                src="/assets/brand/kaos-wiki/logos/kaos-ii-logo-128.webp?v=kaosii2"
                alt="KAOS Wiki"
                className="kaos-footer-inst-banner-logo"
                width={48}
                height={48}
                loading="lazy"
                decoding="async"
              />
              <div className="kaos-footer-inst-banner-text">
                <span className="kaos-footer-inst-banner-kicker">INTERLUDE C6</span>
                <strong className="kaos-footer-inst-banner-title">KAOS WIKI</strong>
                <span className="kaos-footer-inst-banner-sub">
                  {lang === 'en'
                    ? 'Knowledge. Strategy. Technology.'
                    : lang === 'ru'
                      ? 'Знания. Стратегия. Технологии.'
                      : lang === 'es'
                        ? 'Conocimiento. Estrategia. Tecnología.'
                        : 'Conhecimento. Estratégia. Tecnologia.'}
                </span>
              </div>
            </div>
          </a>

          <nav className="kaos-footer-row-nav" aria-label={copy.navAria}>
          <a href="/sobre" className="kaos-footer-nav-link" onClick={(e) => internalLink(e, '/sobre')}>
            {copy.about}
          </a>
          <span className="kaos-footer-sep" aria-hidden="true">|</span>
          <a href="/privacidade" className="kaos-footer-nav-link" onClick={(e) => internalLink(e, '/privacidade')}>
            {copy.privacy}
          </a>
          <span className="kaos-footer-sep" aria-hidden="true">|</span>
          <a href="/termos" className="kaos-footer-nav-link" onClick={(e) => internalLink(e, '/termos')}>
            {copy.terms}
          </a>
          <span className="kaos-footer-sep" aria-hidden="true">|</span>
          <button type="button" className="kaos-footer-nav-link" onClick={(e) => openDialog('faq', e.currentTarget)}>
            {copy.faq}
          </button>
          <span className="kaos-footer-sep" aria-hidden="true">|</span>
          <button type="button" className="kaos-footer-nav-link" onClick={(e) => openDialog('sitemap', e.currentTarget)}>
            {copy.sitemap}
          </button>
          <span className="kaos-footer-sep" aria-hidden="true">|</span>
          <a href="/contato" className="kaos-footer-nav-link" onClick={(e) => internalLink(e, '/contato')}>
            {lang === 'en' ? 'Partnerships' : lang === 'ru' ? 'Партнёрство' : lang === 'es' ? 'Alianzas' : 'Parcerias'}
          </a>
          <span className="kaos-footer-sep" aria-hidden="true">|</span>
          <a href="/community" className="kaos-footer-nav-link" onClick={(e) => internalLink(e, '/community')}>
            {copy.ecoBlog}
          </a>
        </nav>
        </div>

        {/* Linha 2 — Comunicação (Esquerda: Redes configuradas | Direita: Contato, Feedback, Reportar erro) */}
        <div className="kaos-footer-row-comm">
          <div className="kaos-footer-socials" role={configuredSocials.length > 0 ? 'group' : undefined} aria-label={configuredSocials.length > 0 ? copy.socialsAria : undefined}>
            {configuredSocials.map(({ id, label, href }) => (
              <a
                key={id}
                className="kaos-footer-icon-link"
                href={href!}
                target="_blank"
                rel="noopener noreferrer"
                title={label}
                aria-label={label}
              >
                <SocialIcon id={id} />
              </a>
            ))}
          </div>

          <div className="kaos-footer-comm-actions" role="group" aria-label={copy.commAria}>
            <button
              type="button"
              className="kaos-footer-comm-btn"
              title={copy.contactTip}
              aria-label={copy.contact}
              onClick={(e) => openDialog('contact', e.currentTarget)}
            >
              <CommIcon kind="contact" />
              <span>{copy.contact}</span>
            </button>
            <button
              type="button"
              className="kaos-footer-comm-btn"
              title={copy.feedbackTip}
              aria-label={copy.feedback}
              onClick={(e) => openDialog('feedback', e.currentTarget)}
            >
              <CommIcon kind="feedback" />
              <span>{copy.feedback}</span>
            </button>
            <button
              type="button"
              className="kaos-footer-comm-btn"
              title={copy.bugReportTip}
              aria-label={copy.bugReport}
              onClick={(e) => openDialog('bug_report', e.currentTarget)}
            >
              <CommIcon kind="bug_report" />
              <span>{copy.bugReport}</span>
            </button>
          </div>
        </div>

        {/* Linha 3 — Informações institucionais + Voltar ao topo + Slot comercial reservado */}
        <div className="kaos-footer-row-inst">
          <div className="kaos-footer-inst-main">
            <div className="kaos-footer-inst-top">
              <strong className="kaos-footer-brand-line" data-testid="kaos-footer-brand-line">
                <img
                  src="/assets/brand/kaos-wiki/logos/kaos-ii-logo-128.webp?v=kaosii2"
                  alt=""
                  aria-hidden="true"
                  className="kaos-footer-brand-icon"
                  width={22}
                  height={22}
                  loading="lazy"
                  decoding="async"
                />
                <span>{copy.brandLine}</span>
              </strong>
              <span className="kaos-footer-eco">
                <a href="/wiki" onClick={(e) => internalLink(e, '/wiki')}>{copy.ecoWiki}</a>
                <span aria-hidden="true">•</span>
                <a href="/community" onClick={(e) => internalLink(e, '/community')}>{copy.ecoBlog}</a>
                <span aria-hidden="true">•</span>
                <a href="/side" onClick={(e) => internalLink(e, '/side')}>{copy.ecoApp}</a>
                <span aria-hidden="true">•</span>
                <a href="/clan" onClick={(e) => internalLink(e, '/clan')}>{copy.ecoClan}</a>
              </span>
            </div>
            <p className="kaos-footer-legal">{copy.legal}</p>
            <div className="kaos-footer-commercial-slot" data-commercial-slot="reserved" hidden />
          </div>

          <div className="kaos-footer-right-group">
            <div
              className="kaos-footer-share-bar"
              role="group"
              aria-label={shareLabels.label}
              data-testid="kaos-footer-share-bar"
            >
              <span className="kaos-footer-share-label">{shareLabels.label}</span>
              <span className="kaos-footer-share-divider" aria-hidden="true" />
              <div className="kaos-footer-share-icons">
                <button
                  type="button"
                  className="kaos-footer-share-btn is-whatsapp"
                  title={shareLabels.wa}
                  aria-label={shareLabels.wa}
                  data-testid="footer-share-whatsapp"
                  onClick={() => handleExternalSocialShare('whatsapp')}
                >
                  <SocialIcon id="whatsapp" />
                </button>
                <button
                  type="button"
                  className="kaos-footer-share-btn is-discord"
                  title={shareLabels.dc}
                  aria-label={shareLabels.dc}
                  data-testid="footer-share-discord"
                  onClick={() => setDiscordShareOpen(true)}
                >
                  <SocialIcon id="discord" />
                </button>
                <button
                  type="button"
                  className="kaos-footer-share-btn is-telegram"
                  title={shareLabels.tg}
                  aria-label={shareLabels.tg}
                  data-testid="footer-share-telegram"
                  onClick={() => handleExternalSocialShare('telegram')}
                >
                  <SocialIcon id="telegram" />
                </button>
              </div>
            </div>

            <button
              type="button"
              className="kaos-footer-top-btn"
              title={copy.backToTop}
              aria-label={copy.backToTop}
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            >
              <CommIcon kind="top" />
            </button>
          </div>
        </div>
      </div>

      {discordShareOpen && (
        <Suspense fallback={null}>
          <ShareEmbedModal
            open={discordShareOpen}
            initialTab="discord"
            context={buildCurrentShareContext()}
            onClose={() => setDiscordShareOpen(false)}
          />
        </Suspense>
      )}

      <dialog
        className="kaos-contact-dialog"
        ref={dialog}
        aria-labelledby="kaos-contact-title"
        onClose={() => dialogTrigger.current?.focus()}
      >
        <h2 id="kaos-contact-title">{dialogTitle}</h2>

        {isFormMode && (
          <GlobalForm
            key={mode}
            variant="frameless"
            subtitle={copy.adminQueueNote}
            submitting={submitting}
            onSubmit={handleAdminSubmit}
            aria-label={dialogTitle}
            notice={
              submitState
                ? { tone: submitState.ok ? 'success' : 'error', text: submitState.text }
                : null
            }
          >
            {kaosUser ? (
              <div className="kaos-comment-identity-bar">
                <div className="kaos-comment-author">
                  {kaosUser.avatarUrl ? (
                    <img src={kaosUser.avatarUrl} alt="" className="kaos-comment-avatar" width={28} height={28} />
                  ) : (
                    <span className="kaos-comment-avatar" aria-hidden="true">
                      {kaosUser.publicNickname.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <span className="kaos-comment-nick">{kaosUser.publicNickname}</span>
                </div>
                <span className="kaos-comment-meta">KAOS Identity</span>
              </div>
            ) : (
              <GlobalFormField
                label={copy.nameLabel}
                name="authorName"
                autoComplete="name"
                maxLength={60}
                placeholder="Jogador Interlude C6"
              />
            )}
            <GlobalFormField
              label={copy.subjectLabel}
              name="subject"
              maxLength={140}
              required
              error={subjectError}
              onChange={() => subjectError && setSubjectError(null)}
            />
            <GlobalTextarea
              label={copy.messageLabel}
              name="message"
              rows={5}
              maxLength={2000}
              required
              error={messageError}
              onChange={() => messageError && setMessageError(null)}
            />
            <div className="kaos-gf-actions kaos-gf-actions--between">
              <GlobalFormButton type="submit" variant="primary" loading={submitting} loadingLabel={copy.sending}>
                {copy.send}
              </GlobalFormButton>
              <GlobalFormButton
                type="button"
                variant="secondary"
                onClick={() => dialog.current?.close()}
              >
                {copy.close}
              </GlobalFormButton>
            </div>
          </GlobalForm>
        )}

        {mode === 'about' && <p>{copy.aboutBody}</p>}

        {mode === 'faq' && (
          <dl className="kaos-faq-list">
            {copy.faqItems.map((item) => (
              <div key={item.q}>
                <dt>{item.q}</dt>
                <dd>{item.a}</dd>
              </div>
            ))}
          </dl>
        )}

        {mode === 'sitemap' && (
          <ul className="kaos-sitemap-grid">
            {SITEMAP_LINKS.map((item) => (
              <li key={item.href}>
                <a href={item.href} onClick={(e) => internalLink(e, item.href)}>
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        )}

        {mode === 'privacy' && <p>{copy.privacyBody}</p>}
        {mode === 'terms' && <p>{copy.termsBody}</p>}

        {!isFormMode && (
          <form method="dialog" className="kaos-dialog-close-row">
            <GlobalFormButton type="submit" variant="secondary">{copy.close}</GlobalFormButton>
          </form>
        )}
      </dialog>
    </footer>
  )
}
