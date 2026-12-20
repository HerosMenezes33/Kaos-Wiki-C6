import { useEffect, useState } from 'react'
import { ShareTriggerButton } from '../../components/ShareTriggerButton'
import {
  GlobalForm,
  GlobalFormButton,
  GlobalFormField,
  GlobalSelect,
  GlobalTextarea,
} from '../../components/forms'
import { useI18n } from '../../lib/i18nContext'
import {
  clearKaosLocalProgress,
  exportKaosLocalDataSnapshot,
  inspectKaosLocalStorage,
  resetKaosLocalPreferences,
  type LocalStorageAuditReport,
} from '../../lib/kaosLocalStorage'
import { useToast } from '../../lib/toastContext'

interface InstitutionalStats {
  chronicle: string
  source: string
  measuredAtIso: string
  counts: {
    items: number
    monstersAndNpcs: number
    quests: number
    classes: number
    skills: number
    recipes: number
    guides: number
    toolsAvailable: number
    languagesSupported: number
  }
}

interface AboutInstitutionalPageProps {
  initialSection?: string
  onNavigate: (to: string) => void
}

type Lang = 'pt' | 'en' | 'ru' | 'es'

function pickLang(locale: string): Lang {
  if (locale.startsWith('en')) return 'en'
  if (locale.startsWith('ru')) return 'ru'
  if (locale.startsWith('es')) return 'es'
  return 'pt'
}

const COPY: Record<
  Lang,
  {
    tagline: string
    eyebrowIdentity: string
    aboutTitle: string
    aboutP1: string
    aboutP2: string
    missionTitle: string
    missionBody: string
    visionTitle: string
    visionBody: string
    principlesEyebrow: string
    principlesTitle: string
    ecosystemEyebrow: string
    ecosystemTitle: string
    availableTag: string
    inDevTag: string
    openModule: string
    engEyebrow: string
    engTitle: string
    engSubtitle: string
    numbersEyebrow: string
    numbersTitle: string
    numbersSource: string
    privacyEyebrow: string
    privacyTitle: string
    privacyP1: string
    privacyP2: string
    privacyP3: string
    privacyP4: string
    localWarn: string
    indepEyebrow: string
    indepTitle: string
    collabEyebrow: string
    collabTitle: string
    shareEyebrow: string
    shareTitle: string
    copyLink: string
    linkCopied: string
    send: string
    sending: string
    sentOk: string
    sentErr: string
  }
> = {
  pt: {
    tagline: 'Conhecimento. Estratégia. Tecnologia.',
    eyebrowIdentity: 'IDENTIDADE INSTITUCIONAL · LINEAGE II INTERLUDE C6',
    aboutTitle: 'Sobre o KAOS',
    aboutP1:
      'O KAOS Wiki é uma plataforma independente de conhecimento, referência técnica, base de dados verificável e ferramentas interativas, dedicada exclusivamente ao universo de Lineage II Interlude C6.',
    aboutP2:
      'Nossa missão é centralizar informações verificáveis, preservar o conhecimento da comunidade e oferecer recursos tecnológicos que auxiliem jogadores, clãs e Constant Parties no planejamento, na estratégia e na tomada de decisões.',
    missionTitle: 'Nossa missão',
    missionBody:
      'Transformar conhecimento em ferramentas práticas, conectando informações, mecânicas, planejamento e tecnologia em uma plataforma integrada, acessível e confiável.',
    visionTitle: 'Nossa visão',
    visionBody:
      'Construir uma plataforma de referência para Lineage II Interlude C6, reconhecida pela qualidade das informações, profundidade técnica, independência tecnológica e experiência de utilização.',
    principlesEyebrow: 'FUNDAMENTOS DA PLATAFORMA',
    principlesTitle: 'Nossos Princípios',
    ecosystemEyebrow: 'PLATAFORMA INTEGRADA',
    ecosystemTitle: 'Ecossistema KAOS',
    availableTag: 'Disponível',
    inDevTag: 'Em desenvolvimento',
    openModule: 'Acessar módulo',
    engEyebrow: 'METODOLOGIA DE ENGENHARIA',
    engTitle: 'Engenharia e Confiabilidade',
    engSubtitle: 'Cada dado, fórmula e ferramenta segue uma cadeia contínua de verificação técnica dedicada à crônica Interlude C6.',
    numbersEyebrow: 'INDICADORES REAIS · BANCO CANÔNICO C6',
    numbersTitle: 'KAOS em Números',
    numbersSource: 'Contadores extraídos diretamente da base de dados canônica ativa (sem estimativas fixas ou valores fictícios).',
    privacyEyebrow: 'KAOS-STD-001 · PUBLIC FIRST & PRIVACY BY DESIGN',
    privacyTitle: 'Acesso e Privacidade',
    privacyP1: 'A KAOS Wiki oferece acesso público aos seus conteúdos e ferramentas de consulta, sem necessidade de cadastro.',
    privacyP2: 'As preferências de idioma e tema, assim como o progresso individual de recipes e quests, são armazenadas exclusivamente no navegador.',
    privacyP3: 'A autenticação global através do Discord ou Google é destinada às funcionalidades que necessitam de identificação, colaboração ou acesso privado.',
    privacyP4: 'As áreas privadas (Player Hub, Perfil, Clãs e CPs) utilizam sessões protegidas por cookies HttpOnly com persistência vinculada ao usuário no Neon PostgreSQL e validação no servidor. Na produção pública (wiki.kaoshub.com.br), métricas técnicas agregadas de performance e audiência (Vercel Web Analytics e Speed Insights) operam sem cookies de rastreamento, removendo parâmetros de consulta, fragmentos e excluindo integralmente rotas privadas (/api, /auth, /admin, /profile, /companion, /workspace, /clan).',
    localWarn: 'Aviso: dados armazenados exclusivamente no navegador podem ser perdidos ao limpar os dados do navegador ou trocar de dispositivo. Você pode exportar seu backup JSON abaixo.',
    indepEyebrow: 'TRANSPARÊNCIA & PROPRIEDADE INTELECTUAL',
    indepTitle: 'Independência e Transparência',
    collabEyebrow: 'PARTICIPAÇÃO COMUNITÁRIA · MODERAÇÃO INTEGRADA',
    collabTitle: 'Comunidade e Colaboração',
    shareEyebrow: 'SHARE & EMBED ENGINE',
    shareTitle: 'Compartilhar o KAOS Wiki',
    copyLink: 'Copiar link institucional',
    linkCopied: 'Link institucional copiado para a área de transferência.',
    send: 'Enviar para revisão',
    sending: 'Enviando…',
    sentOk: 'Solicitação registrada com sucesso na fila administrativa de moderação. Obrigado por colaborar com o KAOS Wiki.',
    sentErr: 'Não foi possível enviar agora. Tente novamente em instantes.',
  },
  en: {
    tagline: 'Knowledge. Strategy. Technology.',
    eyebrowIdentity: 'INSTITUTIONAL IDENTITY · LINEAGE II INTERLUDE C6',
    aboutTitle: 'About KAOS',
    aboutP1:
      'KAOS Wiki is an independent knowledge platform, technical reference, verifiable database, and interactive toolkit dedicated exclusively to Lineage II Interlude C6.',
    aboutP2:
      'Our mission is to centralize verifiable information, preserve community knowledge, and deliver practical technology that supports players, clans, and Constant Parties in planning, strategy, and decision-making.',
    missionTitle: 'Our mission',
    missionBody:
      'Transform knowledge into practical tools by connecting information, mechanics, planning, and technology in an integrated, accessible, and reliable platform.',
    visionTitle: 'Our vision',
    visionBody:
      'Build a benchmark platform for Lineage II Interlude C6, recognized for information accuracy, technical depth, technological independence, and user experience.',
    principlesEyebrow: 'PLATFORM FOUNDATIONS',
    principlesTitle: 'Our Principles',
    ecosystemEyebrow: 'INTEGRATED PLATFORM',
    ecosystemTitle: 'KAOS Ecosystem',
    availableTag: 'Available',
    inDevTag: 'In development',
    openModule: 'Open module',
    engEyebrow: 'ENGINEERING METHODOLOGY',
    engTitle: 'Engineering & Reliability',
    engSubtitle: 'Every record, formula, and tool follows a continuous technical verification chain focused exclusively on Interlude C6.',
    numbersEyebrow: 'LIVE METRICS · CANONICAL C6 DATABASE',
    numbersTitle: 'KAOS in Numbers',
    numbersSource: 'Live metrics queried directly from the active canonical database (zero hardcoded or fabricated counters).',
    privacyEyebrow: 'KAOS-STD-001 · PUBLIC FIRST & PRIVACY BY DESIGN',
    privacyTitle: 'Access & Privacy',
    privacyP1: 'KAOS Wiki provides public access to its content and reference tools with no registration required.',
    privacyP2: 'Language and theme preferences, as well as individual recipe and quest progress, are stored exclusively in your browser.',
    privacyP3: 'Global authentication via Discord or Google is reserved for features requiring identity, collaboration, or private access.',
    privacyP4: 'Private areas (Player Hub, Profile, Clans & CPs) use HttpOnly cookie sessions backed by Neon PostgreSQL with server-side validation. On public production pages (wiki.kaoshub.com.br), anonymized performance and traffic telemetry (Vercel Web Analytics & Speed Insights) runs without tracking cookies, stripping query strings/fragments and strictly excluding all private routes (/api, /auth, /admin, /profile, /companion, /workspace, /clan).',
    localWarn: 'Notice: browser-local data may be lost if you clear browser data or switch devices. Use the JSON export below for personal backups.',
    indepEyebrow: 'TRANSPARENCY & INTELLECTUAL PROPERTY',
    indepTitle: 'Independence & Transparency',
    collabEyebrow: 'COMMUNITY PARTICIPATION · INTEGRATED MODERATION',
    collabTitle: 'Community & Collaboration',
    shareEyebrow: 'SHARE & EMBED ENGINE',
    shareTitle: 'Share KAOS Wiki',
    copyLink: 'Copy institutional link',
    linkCopied: 'Institutional link copied to clipboard.',
    send: 'Submit for review',
    sending: 'Submitting…',
    sentOk: 'Submitted to the administrative moderation queue. Thank you for contributing to KAOS Wiki.',
    sentErr: 'Unable to submit right now. Please try again shortly.',
  },
  ru: {
    tagline: 'Знания. Стратегия. Технологии.',
    eyebrowIdentity: 'О ПЛАТФОРМЕ · LINEAGE II INTERLUDE C6',
    aboutTitle: 'О проекте KAOS',
    aboutP1:
      'KAOS Wiki — независимая база знаний, технический справочник и интерактивные инструменты, созданные исключительно для Lineage II Interlude C6.',
    aboutP2:
      'Наша миссия — объединять проверенные данные, сохранять знания сообщества и помогать игрокам, кланам и КП в планировании и стратегии.',
    missionTitle: 'Наша миссия',
    missionBody:
      'Превращать знания в практические инструменты, объединяя механику, планирование и технологии в единой надёжной платформе.',
    visionTitle: 'Наше видение',
    visionBody:
      'Создать эталонную платформу по Lineage II Interlude C6, признанную за точность данных, техническую глубину и удобство.',
    principlesEyebrow: 'ПРИНЦИПЫ ПЛАТФОРМЫ',
    principlesTitle: 'Наши принципы',
    ecosystemEyebrow: 'ЕДИНАЯ ЭКОСИСТЕМА',
    ecosystemTitle: 'Экосистема KAOS',
    availableTag: 'Доступно',
    inDevTag: 'В разработке',
    openModule: 'Открыть раздел',
    engEyebrow: 'МЕТОДОЛОГИЯ РАЗРАБОТКИ',
    engTitle: 'Инженерия и надёжность',
    engSubtitle: 'Каждая формула и инструмент проходят проверку и тестирование для хроники Interlude C6.',
    numbersEyebrow: 'РЕАЛЬНЫЕ ДАННЫЕ · БАЗА C6',
    numbersTitle: 'KAOS в цифрах',
    numbersSource: 'Показатели загружаются напрямую из канонической базы данных (без фиктивных счётчиков).',
    privacyEyebrow: 'KAOS-STD-001 · PUBLIC FIRST & PRIVACY BY DESIGN',
    privacyTitle: 'Доступ и конфиденциальность',
    privacyP1: 'KAOS Wiki открывает публичный доступ к базе знаний и инструментам без обязательной регистрации.',
    privacyP2: 'Настройки языка и темы, а также личный прогресс рецептов и квестов хранятся исключительно в браузере.',
    privacyP3: 'Глобальная авторизация через Discord или Google предназначена только для функций сотрудничества и закрытых разделов.',
    privacyP4: 'Закрытые разделы (Player Hub, Профиль, Кланы и КП) защищены серверными HttpOnly-сессиями и хранятся в Neon PostgreSQL. На публичных страницах wiki.kaoshub.com.br анонимизированная телеметрия производительности (Vercel Web Analytics и Speed Insights) работает без отслеживающих cookies, удаляет параметры URL и полностью исключает приватные маршруты.',
    localWarn: 'Внимание: локальные данные браузера могут быть удалены при очистке кэша или смене устройства.',
    indepEyebrow: 'НЕЗАВИСИМОСТЬ И ПРОЗРАЧНОСТЬ',
    indepTitle: 'Независимость и прозрачность',
    collabEyebrow: 'УЧАСТИЕ СООБЩЕСТВА',
    collabTitle: 'Сообщество и обратная связь',
    shareEyebrow: 'SHARE & EMBED ENGINE',
    shareTitle: 'Поделиться KAOS Wiki',
    copyLink: 'Копировать ссылку',
    linkCopied: 'Ссылка скопирована в буфер обмена.',
    send: 'Отправить на проверку',
    sending: 'Отправка…',
    sentOk: 'Сообщение отправлено в очередь модерации. Спасибо за участие!',
    sentErr: 'Не удалось отправить сообщение. Повторите позже.',
  },
  es: {
    tagline: 'Conocimiento. Estrategia. Tecnología.',
    eyebrowIdentity: 'IDENTIDAD INSTITUCIONAL · LINEAGE II INTERLUDE C6',
    aboutTitle: 'Sobre KAOS',
    aboutP1:
      'KAOS Wiki es una plataforma independiente de conocimiento, referencia técnica, base de datos verificable y herramientas interactivas dedicadas exclusivamente a Lineage II Interlude C6.',
    aboutP2:
      'Nuestra misión es centralizar información verificable, preservar el conocimiento de la comunidad y ofrecer tecnología práctica para jugadores, clanes y Constant Parties.',
    missionTitle: 'Nuestra misión',
    missionBody:
      'Transformar el conocimiento en herramientas prácticas, conectando mecánicas, planificación y tecnología en una plataforma integrada y confiable.',
    visionTitle: 'Nuestra visión',
    visionBody:
      'Construir una plataforma de referencia para Lineage II Interlude C6, reconocida por la calidad de sus datos, profundidad técnica e independencia tecnológica.',
    principlesEyebrow: 'FUNDAMENTOS DE LA PLATAFORMA',
    principlesTitle: 'Nuestros Principios',
    ecosystemEyebrow: 'PLATAFORMA INTEGRADA',
    ecosystemTitle: 'Ecosistema KAOS',
    availableTag: 'Disponible',
    inDevTag: 'En desarrollo',
    openModule: 'Abrir módulo',
    engEyebrow: 'METODOLOGÍA DE INGENIERÍA',
    engTitle: 'Ingeniería y Confiabilidad',
    engSubtitle: 'Cada dato, fórmula y herramienta sigue un proceso continuo de validación técnica para Interlude C6.',
    numbersEyebrow: 'INDICADORES REALES · BASE CANÓNICA C6',
    numbersTitle: 'KAOS en Números',
    numbersSource: 'Contadores consultados directamente desde la base de datos canónica activa.',
    privacyEyebrow: 'KAOS-STD-001 · PUBLIC FIRST & PRIVACY BY DESIGN',
    privacyTitle: 'Acceso y Privacidad',
    privacyP1: 'KAOS Wiki ofrece acceso público a sus contenidos y herramientas de consulta sin necesidad de registro.',
    privacyP2: 'Las preferencias de idioma y tema, así como el progreso individual de recetas y quests, se almacenan exclusivamente en tu navegador.',
    privacyP3: 'La autenticación global con Discord o Google está destinada a funciones que requieren identidad, colaboración o acceso privado.',
    privacyP4: 'Las áreas privadas (Player Hub, Perfil, Clanes y CPs) utilizan sesiones protegidas por cookies HttpOnly con persistencia en Neon PostgreSQL y validación en el servidor. En las páginas públicas (wiki.kaoshub.com.br), la telemetría agregada de rendimiento (Vercel Web Analytics y Speed Insights) opera sin cookies de rastreo, elimina parámetros y fragmentos de URL y excluye completamente rutas privadas.',
    localWarn: 'Aviso: los datos locales del navegador pueden perderse al borrar datos del navegador o cambiar de dispositivo.',
    indepEyebrow: 'TRANSPARENCIA Y PROPIEDAD INTELECTUAL',
    indepTitle: 'Independencia y Transparencia',
    collabEyebrow: 'PARTICIPACIÓN COMUNITARIA',
    collabTitle: 'Comunidad y Colaboración',
    shareEyebrow: 'SHARE & EMBED ENGINE',
    shareTitle: 'Compartir KAOS Wiki',
    copyLink: 'Copiar enlace institucional',
    linkCopied: 'Enlace institucional copiado al portapapeles.',
    send: 'Enviar a revisión',
    sending: 'Enviando…',
    sentOk: 'Enviado correctamente a la cola de moderación administrativa. ¡Gracias por colaborar!',
    sentErr: 'No se pudo enviar en este momento. Inténtalo nuevamente.',
  },
}

const PRINCIPLES = [
  { key: 'open', title: 'Conhecimento aberto', desc: 'Consulta pública sem cadastro obrigatório.', icon: '/assets/items/etc_crystal_ball_white_i00.png' },
  { key: 'trust', title: 'Confiabilidade', desc: 'Dados verificáveis, fontes identificáveis e validação técnica.', icon: '/assets/items/etc_badge_gold_i00.png' },
  { key: 'indep', title: 'Independência', desc: 'Código, sistemas e infraestrutura próprios.', icon: '/assets/items/etc_blacksmiths_frame_i00.png' },
  { key: 'tech', title: 'Tecnologia', desc: 'Ferramentas interativas integradas ao conhecimento.', icon: '/assets/items/etc_dex_hena_i02.png' },
  { key: 'privacy', title: 'Privacidade', desc: 'Respeito às informações pessoais e preferências locais.', icon: '/assets/items/etc_gem_blue_i00.png' },
  { key: 'community', title: 'Comunidade', desc: 'Recursos destinados a jogadores, clãs e CPs.', icon: '/assets/items/etc_crest_yellow_i00.png' },
  { key: 'evolution', title: 'Evolução contínua', desc: 'Aperfeiçoamento permanente da plataforma.', icon: '/assets/items/etc_crystal_ball_green_i00.png' },
  { key: 'fidelity', title: 'Fidelidade ao Interlude', desc: 'Conteúdo dedicado exclusivamente à crônica C6.', icon: '/assets/items/etc_branch_gold_i00.png' },
] as const

const ECOSYSTEM_MODULES: Array<{
  id: string
  title: string
  desc: string
  href: string | null
  image: string
  status: 'available' | 'in-development'
}> = [
  { id: 'encyclopedia', title: 'Enciclopédia C6', desc: 'Itens, armas, armaduras, joias, materiais, monstros, Raid Bosses e NPCs.', href: '/encyclopedia', image: '/assets/hero-banners/hero-encyclopedia-equip.webp', status: 'available' },
  { id: 'mechanics', title: 'Mecânicas & Guias', desc: 'Artigos editoriais, fórmulas C6, encantamento, combate e referências.', href: '/mechanics', image: '/assets/hero-banners/hero-mechanics.webp', status: 'available' },
  { id: 'quests', title: 'Quest Engine', desc: 'Quests organizadas por região, checklist local, NPCs e recompensas.', href: '/quests', image: '/assets/hero-banners/hero-quests.webp', status: 'available' },
  { id: 'skills', title: 'Skills & Classes', desc: 'Árvore evolutiva completa das 5 raças e catálogo de habilidades C6.', href: '/skills', image: '/assets/hero-banners/hero-skills.webp', status: 'available' },
  { id: 'workshop', title: 'Craft Workshop', desc: 'Árvore de materiais, controle de estoque e planejamento de receitas.', href: '/workshop', image: '/assets/hero-banners/hero-workshop.webp', status: 'available' },
  { id: 'farm', title: 'Smart Farm', desc: 'Exploração pública por nível, EXP/SP, Adena, Drop e Spoil.', href: '/farm', image: '/assets/hero-banners/hero-farm.webp', status: 'available' },
  { id: 'world', title: 'World Engine', desc: 'Mapa interativo de Aden, dungeons multi-piso e rotas Gatekeeper.', href: '/map', image: '/assets/hero-banners/hero-map.webp', status: 'available' },
  { id: 'simulator', title: 'Build Forge & 3D', desc: 'Simulador determinístico de atributos, combate e visualização 3D C6.', href: '/simulator', image: '/assets/hero-banners/hero-simulator.webp', status: 'available' },
  { id: 'clan', title: 'Clan Tools', desc: 'Área privada autenticada para gestão de Clã, Constant Parties e Discord Center.', href: '/clan', image: '/assets/hero-banners/hero-clan.webp', status: 'available' },
  { id: 'servers', title: 'Servidores & Clãs', desc: 'Diretório comunitário de servidores Interlude C6 e transparência editorial.', href: '/servers', image: '/assets/hero-banners/hero-servers.webp', status: 'available' },
  { id: 'share', title: 'Share & Embed Engine', desc: 'Compartilhamento universal, Smart Links, Social Cards PNG/WebP, QR Code e widgets incorporáveis.', href: '#compartilhar', image: '/assets/hero-banners/hero-graph.webp', status: 'available' },
]

const ENGINEERING_STAGES = [
  'Pesquisa',
  'Inspeção',
  'Análise',
  'Validação',
  'Desenvolvimento',
  'Testes',
  'Auditoria',
  'Evolução',
] as const

const ENGINEERING_PILLARS = [
  'Consolidação de fontes verificáveis da crônica C6',
  'Validação estruturada de dados e integridade relacional',
  'Verificação explícita de fórmulas e separação de regras de servidor',
  'Compatibilidade dedicada exclusivamente ao Lineage II Interlude C6',
  'Desenvolvimento independente em arquitetura própria',
  'Testes funcionais, matemáticos, de segurança e de regressão',
  'Integração contextual entre enciclopédia, mapas e ferramentas',
  'Atualização contínua orientada pelo feedback da comunidade',
] as const

export function AboutInstitutionalPage({ initialSection, onNavigate }: AboutInstitutionalPageProps) {
  const { locale } = useI18n()
  const { pushToast } = useToast()
  const lang = pickLang(locale)
  const copy = COPY[lang]

  const [stats, setStats] = useState<InstitutionalStats | null>(null)
  const [statsError, setStatsError] = useState(false)
  const [storageAudit, setStorageAudit] = useState<LocalStorageAuditReport>(() => inspectKaosLocalStorage())

  // Community & Collaboration form state
  const [collabKind, setCollabKind] = useState<'feedback' | 'bug_report' | 'correction' | 'partnership' | 'contact'>('feedback')
  const [authorName, setAuthorName] = useState('')
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitFeedback, setSubmitFeedback] = useState<{ ok: boolean; text: string } | null>(null)

  // Live canonical SQLite stats
  useEffect(() => {
    const ctrl = new AbortController()
    fetch('/api/v1/interlude/institutional/stats', { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('unavailable'))))
      .then((data: InstitutionalStats & { ok?: boolean }) => {
        if (!ctrl.signal.aborted && data?.ok) setStats(data)
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setStatsError(true)
      })
    return () => ctrl.abort()
  }, [])

  // Open Graph & Canonical URL metadata (Share & Embed Engine)
  useEffect(() => {
    if (typeof document === 'undefined') return
    document.title = `${copy.aboutTitle} — KAOS Wiki (Lineage II Interlude C6)`
    const canonicalHref = `${window.location.origin}/sobre`
    const ensureMeta = (attr: 'property' | 'name', key: string, content: string) => {
      let el = document.querySelector(`meta[${attr}="${key}"]`)
      if (!el) {
        el = document.createElement('meta')
        el.setAttribute(attr, key)
        document.head.appendChild(el)
      }
      el.setAttribute('content', content)
    }
    ensureMeta('property', 'og:title', 'KAOS Wiki — Knowledge. Strategy. Technology.')
    ensureMeta('property', 'og:description', copy.aboutP1)
    ensureMeta('property', 'og:type', 'website')
    ensureMeta('property', 'og:url', canonicalHref)
    ensureMeta('property', 'og:image', `${window.location.origin}/assets/hero-banners/hero-encyclopedia-equip.webp`)

    let link = document.querySelector('link[rel="canonical"]')
    if (!link) {
      link = document.createElement('link')
      link.setAttribute('rel', 'canonical')
      document.head.appendChild(link)
    }
    link.setAttribute('href', canonicalHref)
  }, [copy.aboutTitle, copy.aboutP1])

  // Anchor scroll for /privacidade, /termos, /contato
  useEffect(() => {
    if (!initialSection) return
    const target = document.getElementById(initialSection)
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [initialSection])

  const handleCopyInstitutionalLink = async () => {
    const url = `${window.location.origin}/sobre`
    try {
      await navigator.clipboard.writeText(url)
      pushToast(copy.linkCopied, { tone: 'success' })
    } catch {
      pushToast(url, { tone: 'info' })
    }
  }

  const handleDownloadLocalBackup = () => {
    const json = exportKaosLocalDataSnapshot()
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `kaos-local-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    pushToast('Backup JSON das preferências e progresso local exportado.', { tone: 'success' })
  }

  const handleResetPrefs = () => {
    resetKaosLocalPreferences()
    setStorageAudit(inspectKaosLocalStorage())
    pushToast('Preferências locais de idioma e tema redefinidas.', { tone: 'info' })
  }

  const handleClearProgress = () => {
    if (!window.confirm('Tem certeza de que deseja limpar seu progresso local de recipes e quests neste navegador?')) return
    clearKaosLocalProgress(true)
    setStorageAudit(inspectKaosLocalStorage())
    pushToast('Progresso local de recipes e quests limpo com confirmação.', { tone: 'info' })
  }

  const handleCollabSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!subject.trim() || !message.trim() || submitting) return
    setSubmitting(true)
    setSubmitFeedback(null)
    try {
      const res = await fetch('/api/v1/public/contributions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: collabKind,
          title: subject.trim().slice(0, 140),
          description: message.trim().slice(0, 2000),
          entityRef: '/sobre',
          authorName: authorName.trim().slice(0, 60) || 'Jogador Interlude C6',
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok && data?.ok) {
        setSubmitFeedback({ ok: true, text: copy.sentOk })
        setSubject('')
        setMessage('')
      } else {
        setSubmitFeedback({ ok: false, text: data?.error || copy.sentErr })
      }
    } catch {
      setSubmitFeedback({ ok: false, text: copy.sentErr })
    } finally {
      setSubmitting(false)
    }
  }

  const numberCards = stats
    ? [
        { label: 'Itens catalogados', value: stats.counts.items },
        { label: 'Monstros e NPCs', value: stats.counts.monstersAndNpcs },
        { label: 'Quests C6', value: stats.counts.quests },
        { label: 'Classes', value: stats.counts.classes },
        { label: 'Skills', value: stats.counts.skills },
        { label: 'Recipes', value: stats.counts.recipes },
        { label: 'Guias & Mecânicas', value: stats.counts.guides },
        { label: 'Ferramentas ativas', value: stats.counts.toolsAvailable },
        { label: 'Idiomas suportados', value: stats.counts.languagesSupported },
      ]
    : []

  return (
    <div className="kaos-about-page" id="catalogo">
      {/* Contextual section navigation */}
      <nav className="kaos-about-subnav" aria-label="Seções institucionais">
        <a href="#identidade" className="pill is-active">{copy.aboutTitle}</a>
        <a href="#principios" className="pill">{copy.principlesTitle}</a>
        <a href="#ecossistema" className="pill">{copy.ecosystemTitle}</a>
        <a href="#engenharia" className="pill">{copy.engTitle}</a>
        <a href="#numeros" className="pill">{copy.numbersTitle}</a>
        <a href="#privacidade" className="pill">{copy.privacyTitle}</a>
        <a href="#termos" className="pill">{copy.indepTitle}</a>
        <a href="#colaboracao" className="pill">{copy.collabTitle}</a>
      </nav>

      {/* 01. Identidade Institucional */}
      <section className="kaos-about-section" id="identidade">
        <div className="kaos-about-identity-hero">
          <div className="kaos-about-identity-copy">
            <span className="eyebrow">{copy.eyebrowIdentity}</span>
            <h2 className="kaos-about-gold-title">{copy.aboutTitle}</h2>
            <p className="kaos-about-lead">{copy.aboutP1}</p>
            <p>{copy.aboutP2}</p>
            <p className="kaos-about-tagline">{copy.tagline}</p>
          </div>
          <div className="kaos-about-mv-grid">
            <article className="kaos-about-glass-card">
              <span className="eyebrow">MISSÃO</span>
              <h3>{copy.missionTitle}</h3>
              <p>{copy.missionBody}</p>
            </article>
            <article className="kaos-about-glass-card">
              <span className="eyebrow">VISÃO</span>
              <h3>{copy.visionTitle}</h3>
              <p>{copy.visionBody}</p>
            </article>
          </div>
        </div>
      </section>

      {/* 02. Nossos Princípios */}
      <section className="kaos-about-section" id="principios">
        <header className="kaos-about-section-head">
          <span className="eyebrow">{copy.principlesEyebrow}</span>
          <h2 className="kaos-about-gold-title">{copy.principlesTitle}</h2>
        </header>
        <div className="kaos-about-principles-grid">
          {PRINCIPLES.map((p) => (
            <article key={p.key} className="kaos-about-principle-card">
              <img src={p.icon} alt="" width={36} height={36} loading="lazy" />
              <div>
                <h3>{p.title}</h3>
                <p>{p.desc}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 03. Ecossistema KAOS */}
      <section className="kaos-about-section" id="ecossistema">
        <header className="kaos-about-section-head">
          <span className="eyebrow">{copy.ecosystemEyebrow}</span>
          <h2 className="kaos-about-gold-title">{copy.ecosystemTitle}</h2>
        </header>
        <div className="kaos-about-eco-grid">
          {ECOSYSTEM_MODULES.map((m) => (
            <article key={m.id} className="kaos-about-eco-card">
              <div className="kaos-about-eco-media">
                <img src={m.image} alt={m.title} loading="lazy" />
                <span className={`kaos-about-status-badge ${m.status === 'available' ? 'is-live' : 'is-dev'}`}>
                  {m.status === 'available' ? copy.availableTag : copy.inDevTag}
                </span>
              </div>
              <div className="kaos-about-eco-body">
                <h3>{m.title}</h3>
                <p>{m.desc}</p>
                {m.href && m.href.startsWith('/') ? (
                  <button type="button" className="detail-action ghost" onClick={() => onNavigate(m.href!)}>
                    {copy.openModule} →
                  </button>
                ) : (
                  <a href={m.href ?? '#compartilhar'} className="detail-action ghost">
                    {copy.shareTitle} →
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 04. Engenharia e Confiabilidade */}
      <section className="kaos-about-section" id="engenharia">
        <header className="kaos-about-section-head">
          <span className="eyebrow">{copy.engEyebrow}</span>
          <h2 className="kaos-about-gold-title">{copy.engTitle}</h2>
          <p className="window-note">{copy.engSubtitle}</p>
        </header>
        <ol className="kaos-about-pipeline" aria-label="Metodologia de engenharia KAOS">
          {ENGINEERING_STAGES.map((stage, i) => (
            <li key={stage} className="kaos-about-pipeline-step">
              <span className="kaos-about-step-num">0{i + 1}</span>
              <strong>{stage}</strong>
            </li>
          ))}
        </ol>
        <ul className="kaos-about-pillars-grid">
          {ENGINEERING_PILLARS.map((item) => (
            <li key={item} className="kaos-about-pillar-item">{item}</li>
          ))}
        </ul>
      </section>

      {/* 05. KAOS em Números (Live Canonical SQLite Metrics — ZERO fake numbers) */}
      <section className="kaos-about-section" id="numeros">
        <header className="kaos-about-section-head">
          <span className="eyebrow">{copy.numbersEyebrow}</span>
          <h2 className="kaos-about-gold-title">{copy.numbersTitle}</h2>
          <p className="window-note">{copy.numbersSource}</p>
        </header>
        {stats ? (
          <dl className="kaos-about-metrics-grid" data-testid="kaos-live-institutional-metrics">
            {numberCards.map((c) => (
              <div key={c.label} className="kaos-about-metric-card">
                <dt>{c.label}</dt>
                <dd>{c.value.toLocaleString(locale)}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="window-note">
            {statsError
              ? 'Indicadores dinâmicos temporariamente indisponíveis (não exibimos contadores estimados ou fictícios).'
              : 'Consultando indicadores reais na base canônica Interlude C6…'}
          </p>
        )}
      </section>

      {/* 06. Acesso, Privacidade & KAOS-STD-001 Local Storage Controls */}
      <section className="kaos-about-section" id="privacidade">
        <header className="kaos-about-section-head">
          <span className="eyebrow">{copy.privacyEyebrow}</span>
          <h2 className="kaos-about-gold-title">{copy.privacyTitle}</h2>
        </header>
        <div className="companion-grid">
          <article className="l2-window-box">
            <h3>Declaração Institucional de Acesso e Privacidade</h3>
            <p>{copy.privacyP1}</p>
            <p>{copy.privacyP2}</p>
            <p>{copy.privacyP3}</p>
            <p>{copy.privacyP4}</p>
            <p className="window-note" style={{ marginTop: 10 }}>{copy.localWarn}</p>
          </article>

          <article className="l2-window-box" data-testid="kaos-std001-panel">
            <span className="eyebrow">KAOS-STD-001 · CONTROLE LOCAL &amp; LGPD</span>
            <h3>Armazenamento Local do Navegador (v{storageAudit.version})</h3>
            <dl className="meta-grid" style={{ marginTop: 8 }}>
              <div><dt>Status</dt><dd>{storageAudit.available ? 'Ativo (Local)' : 'Bloqueado'}</dd></div>
              <div><dt>Espaço Utilizado</dt><dd>{storageAudit.totalBytes.toLocaleString('pt-BR')} bytes</dd></div>
              <div><dt>Tokens OAuth Locais</dt><dd>{storageAudit.containsSensitiveTokens ? 'Alerta' : '0 (Protegido)'}</dd></div>
              <div><dt>Sincronização Auto</dt><dd>Desativada</dd></div>
            </dl>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
              <button type="button" className="pill is-active" onClick={handleDownloadLocalBackup}>
                Exportar Dados Locais (JSON)
              </button>
              <button type="button" className="pill" onClick={handleResetPrefs}>
                Redefinir Preferências
              </button>
              <button type="button" className="pill" onClick={handleClearProgress}>
                Limpar Progresso Local
              </button>
              <button type="button" className="pill" onClick={() => onNavigate('/profile')}>
                Perfil &amp; LGPD (Conta)
              </button>
            </div>
          </article>
        </div>
      </section>

      {/* 07. Independência e Transparência */}
      <section className="kaos-about-section" id="termos">
        <header className="kaos-about-section-head">
          <span className="eyebrow">{copy.indepEyebrow}</span>
          <h2 className="kaos-about-gold-title">{copy.indepTitle}</h2>
        </header>
        <div className="l2-window-box">
          <ul className="kaos-about-pillars-grid">
            <li className="kaos-about-pillar-item">O KAOS Wiki é um projeto independente dedicado ao conhecimento e tecnologia para Lineage II Interlude C6.</li>
            <li className="kaos-about-pillar-item">Não é um servidor privado de Lineage II e não opera servidores de jogo.</li>
            <li className="kaos-about-pillar-item">Não comercializa itens virtuais, adena, contas ou serviços dentro do jogo.</li>
            <li className="kaos-about-pillar-item">Possui finalidade estritamente informativa, tecnológica e comunitária.</li>
            <li className="kaos-about-pillar-item">Respeita direitos de propriedade intelectual de terceiros e utiliza recursos conforme suas permissões e licenças.</li>
            <li className="kaos-about-pillar-item">Eventuais parcerias publicitárias ou campanhas patrocinadas são identificadas de forma transparente e separadas do conteúdo editorial.</li>
          </ul>
          <p className="window-note" style={{ marginTop: 10 }}>
            Todas as marcas comerciais mencionadas pertencem aos seus respectivos titulares. O KAOS Wiki atua de maneira independente, sem reivindicar representação oficial de terceiros.
          </p>
        </div>
      </section>

      {/* 08. Comunidade e Colaboração + 09. Share & Embed */}
      <section className="kaos-about-section" id="colaboracao">
        <div className="companion-grid">
          <article className="l2-window-box">
            <GlobalForm
              eyebrow={copy.collabEyebrow}
              title={copy.collabTitle}
              subtitle="Envie sugestões, reporte informações incorretas, proponha correções, solicite parcerias ou entre em contato diretamente com a moderação administrativa."
              variant="frameless"
              submitting={submitting}
              onSubmit={handleCollabSubmit}
              notice={
                submitFeedback
                  ? { tone: submitFeedback.ok ? 'success' : 'error', text: submitFeedback.text }
                  : null
              }
            >
              <div className="kaos-gf-row">
                <GlobalSelect
                  label="Tipo de solicitação"
                  value={collabKind}
                  onChange={(e) => setCollabKind(e.target.value as typeof collabKind)}
                  options={[
                    { value: 'feedback', label: 'Enviar sugestão' },
                    { value: 'bug_report', label: 'Reportar informação incorreta / erro' },
                    { value: 'correction', label: 'Propor correção de dado C6' },
                    { value: 'partnership', label: 'Solicitar parceria' },
                    { value: 'contact', label: 'Entrar em contato' },
                  ]}
                />
                <GlobalFormField
                  label="Seu apelido ou nome"
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  maxLength={60}
                  placeholder="Jogador Interlude C6"
                />
              </div>
              <GlobalFormField
                label="Assunto"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                maxLength={140}
                required
                placeholder="Resumo objetivo da contribuição"
              />
              <GlobalTextarea
                label="Detalhes"
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                maxLength={2000}
                required
                showCounter
                placeholder="Descreva os detalhes, ID do item/quest ou proposta..."
              />
              <div className="kaos-gf-actions">
                <GlobalFormButton type="submit" loading={submitting} loadingLabel={copy.sending}>
                  {copy.send}
                </GlobalFormButton>
                <GlobalFormButton type="button" variant="secondary" onClick={() => onNavigate('/community')}>
                  Acompanhar Atualizações →
                </GlobalFormButton>
              </div>
            </GlobalForm>
          </article>

          <article className="l2-window-box" id="compartilhar">
            <span className="eyebrow">{copy.shareEyebrow}</span>
            <h3 className="kaos-about-gold-title" style={{ fontSize: '1.25rem' }}>{copy.shareTitle}</h3>
            <div className="kaos-about-share-card">
              <img src="/assets/brand/kaos-wiki/institutional/kaos-wiki-share-card-1600x360.webp?v=inst1" alt="KAOS Wiki — Lineage II Interlude C6 | Knowledge. Strategy. Technology." />
              <div className="kaos-about-share-card-body">
                <span className="eyebrow">KAOS WIKI · INTERLUDE C6</span>
                <strong>KAOS Wiki — Knowledge. Strategy. Technology.</strong>
                <p>{copy.aboutP1}</p>
                <code>{typeof window !== 'undefined' ? `${window.location.origin}/sobre` : '/sobre'}</code>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
              <button type="button" className="pill is-active" onClick={handleCopyInstitutionalLink}>
                {copy.copyLink}
              </button>
              <ShareTriggerButton
                className="pill"
                context={{
                  entityType: 'about',
                  entityId: 'kaos-wiki',
                  title: 'KAOS Wiki — Knowledge. Strategy. Technology.',
                  description: copy.aboutP1,
                  canonicalPath: '/sobre',
                  highlights: ['Interlude C6', 'Public First', 'Open Knowledge'],
                }}
              />
              <button type="button" className="pill" onClick={() => onNavigate('/')}>
                Explorar KAOS Wiki →
              </button>
            </div>
          </article>
        </div>
      </section>
    </div>
  )
}
