export type AdminTab =
  | 'dashboard'
  | 'operations'
  | 'site'
  | 'supporters'
  | 'share'
  | 'cms'
  | 'wiki'
  | 'media'
  | 'moderation'
  | 'users'
  | 'backups'
  | 'audit'
  | 'settings'

export type AdminLang = 'pt' | 'en' | 'ru' | 'es'
export type AdminTheme = 'dark' | 'light'

export const ADMIN_LOCALE_KEY = 'kaos-atlas:locale:v1'
export const ADMIN_THEME_KEY = 'kaos-admin:theme:v1'

export function loadAdminLang(): AdminLang {
  try {
    const raw = (window.localStorage.getItem(ADMIN_LOCALE_KEY) || 'pt-BR').toLowerCase()
    if (raw.startsWith('en')) return 'en'
    if (raw.startsWith('ru')) return 'ru'
    if (raw.startsWith('es')) return 'es'
  } catch {
    // ignore
  }
  return 'pt'
}

export function loadAdminTheme(): AdminTheme {
  try {
    const raw = window.localStorage.getItem(ADMIN_THEME_KEY)
    if (raw === 'light' || raw === 'dark') return raw
  } catch {
    // ignore
  }
  return 'dark'
}

export interface AdminCopy {
  sub: string
  checking: string
  userLabel: string
  passLabel: string
  authBtn: string
  totpLabel: string
  verify2fa: string
  cancel: string
  logout: string
  searchPlaceholder: string
  envDev: string
  envProd: string
  groups: {
    overview: string
    site: string
    content: string
    community: string
    system: string
  }
  tabs: Record<AdminTab, string>
  titles: Record<AdminTab, string>
  descriptions: Record<AdminTab, string>
}

export const ADMIN_I18N: Record<AdminLang, AdminCopy> = {
  pt: {
    sub: 'KAOS Control Center V2 · Subdomínio Isolado · 2FA Obrigatório',
    checking: 'Verificando sessão administrativa isolada…',
    userLabel: 'Usuário administrativo',
    passLabel: 'Senha',
    authBtn: 'Autenticar (Etapa 1/2)',
    totpLabel: 'Código 2FA (TOTP 6 dígitos)',
    verify2fa: 'Confirmar 2FA e Entrar',
    cancel: 'Cancelar',
    logout: 'Encerrar Sessão',
    searchPlaceholder: 'Buscar módulos e ações…',
    envDev: 'DEV LOCAL',
    envProd: 'PRODUÇÃO',
    groups: {
      overview: 'Visão Geral',
      site: 'Gerenciamento do Site',
      content: 'Conteúdo & Dados',
      community: 'Comunidade',
      system: 'Sistema & Segurança',
    },
    tabs: {
      dashboard: 'Dashboard',
      operations: 'Live Operations (NOC)',
      site: 'Site & Portal V2',
      supporters: 'Apoiadores & Banners',
      share: 'Share & Embed',
      cms: 'CMS & Feed',
      wiki: 'Wiki & Revisões',
      media: 'Mídia & Uploads',
      moderation: 'Moderação',
      users: 'Usuários & Sessões',
      backups: 'Backups & Recuperação',
      audit: 'Auditoria',
      settings: 'Configurações',
    },
    titles: {
      dashboard: 'Dashboard Operacional',
      operations: 'Live Operations Center — Saúde, Hardware & Incidentes',
      site: 'Gerenciador Visual do Site — Portal V2',
      supporters: 'Apoiadores — Servidores Parceiros, Hall of Clans & Banners',
      share: 'Share & Embed Engine — Snapshots, Cache & Revogação',
      cms: 'CMS & Feed Oficial — Notícias, Patch Notes & Updates',
      wiki: 'Wiki Manager C6 — Overrides & Histórico de Revisões',
      media: 'Biblioteca de Mídia & Uploads Validados',
      moderation: 'Fila de Moderação Comunitária & Comentários',
      users: 'Administradores, Permissões RBAC & Sessões',
      backups: 'Backups Verificáveis & Recuperação Isolada',
      audit: 'Registro Imutável de Auditoria',
      settings: 'Configurações Globais & Políticas',
    },
    descriptions: {
      dashboard: 'Saúde real do ecossistema, pendências acionáveis, atalhos rápidos e atividade recente.',
      operations: 'Monitoramento em tempo real via SSE, métricas do host local e ciclo de incidentes.',
      site: 'Configuração estruturada de rascunho, pré-visualização, publicação e rollback do Portal V2.',
      supporters: 'Gestão completa de servidores parceiros, clãs/CPs e campanhas publicitárias.',
      share: 'Políticas de compartilhamento, estatísticas de views, cache e revogação.',
      cms: 'Fonte única oficial para o Feed e Novidades do Portal V2 (zero hotlinks externos).',
      wiki: 'Edições controladas da Wiki Interlude C6 com histórico de revisões sem redeploy.',
      media: 'Inspeção de mídias enviadas pela comunidade com validação SHA-256.',
      moderation: 'Aprovação de contribuições comunitárias e moderação de comentários.',
      users: 'Controle de papéis RBAC, status 2FA TOTP e revogação de sessões administrativas.',
      backups: 'Snapshots verificáveis por SHA-256 e teste de restauração isolado.',
      audit: 'Trilha imutável de ações administrativas, ator, recurso e IP.',
      settings: 'Parâmetros operacionais e políticas de segurança do KAOS Atlas.',
    },
  },
  en: {
    sub: 'KAOS Control Center V2 · Isolated Admin Subdomain · Mandatory 2FA',
    checking: 'Verifying isolated admin session…',
    userLabel: 'Admin username',
    passLabel: 'Password',
    authBtn: 'Sign In (Step 1/2)',
    totpLabel: '2FA Code (6-digit TOTP)',
    verify2fa: 'Verify 2FA & Enter',
    cancel: 'Cancel',
    logout: 'Sign Out',
    searchPlaceholder: 'Search modules & actions…',
    envDev: 'LOCAL DEV',
    envProd: 'PRODUCTION',
    groups: {
      overview: 'Overview',
      site: 'Site Management',
      content: 'Content & Data',
      community: 'Community',
      system: 'System & Security',
    },
    tabs: {
      dashboard: 'Dashboard',
      operations: 'Live Operations (NOC)',
      site: 'Site & Portal V2',
      supporters: 'Supporters & Banners',
      share: 'Share & Embed',
      cms: 'CMS & Feed',
      wiki: 'Wiki & Revisions',
      media: 'Media & Uploads',
      moderation: 'Moderation',
      users: 'Users & Sessions',
      backups: 'Backups & Recovery',
      audit: 'Audit Log',
      settings: 'Settings',
    },
    titles: {
      dashboard: 'Operational Dashboard',
      operations: 'Live Operations Center — Health, Hardware & Incidents',
      site: 'Visual Site Manager — Portal V2',
      supporters: 'Supporters — Partner Servers, Hall of Clans & Banners',
      share: 'Share & Embed Engine — Snapshots, Cache & Revocation',
      cms: 'CMS & Official Feed — News, Patch Notes & Updates',
      wiki: 'Wiki Manager C6 — Overrides & Revision History',
      media: 'Media Library & Verified Uploads',
      moderation: 'Community Moderation & Comments Queue',
      users: 'Admins, RBAC Permissions & Sessions',
      backups: 'Verifiable Backups & Isolated Recovery',
      audit: 'Immutable Audit Log',
      settings: 'Global Settings & Policies',
    },
    descriptions: {
      dashboard: 'Real ecosystem health, actionable queues, quick actions and recent activity.',
      operations: 'Real-time SSE service health, host metrics and controlled incident lifecycle.',
      site: 'Structured draft, live preview, publish and rollback for Portal V2.',
      supporters: 'Partner servers, Hall of Clans/CPs and sponsored ad banners.',
      share: 'Share & embed policies, view metrics, cache management and revocation.',
      cms: 'Single source of truth for Feed & Portal V2 news (local assets only).',
      wiki: 'Controlled Interlude C6 Wiki overrides with revision history.',
      media: 'Community media inspection with SHA-256 verification.',
      moderation: 'Community submissions and Wiki comment moderation.',
      users: 'RBAC roles, 2FA TOTP status and active session revocation.',
      backups: 'SHA-256 verifiable snapshots and isolated restore verification.',
      audit: 'Immutable administrative trail of actor, action, target and IP.',
      settings: 'Operational parameters and security policies.',
    },
  },
  ru: {
    sub: 'KAOS Control Center V2 · Изолированная админ-панель · 2FA',
    checking: 'Проверка изолированной админ-сессии…',
    userLabel: 'Логин администратора',
    passLabel: 'Пароль',
    authBtn: 'Войти (Шаг 1/2)',
    totpLabel: 'Код 2FA (6 цифр TOTP)',
    verify2fa: 'Подтвердить 2FA',
    cancel: 'Отмена',
    logout: 'Выйти',
    searchPlaceholder: 'Поиск модулей и действий…',
    envDev: 'LOCAL DEV',
    envProd: 'PROD',
    groups: {
      overview: 'Обзор',
      site: 'Управление сайтом',
      content: 'Контент и данные',
      community: 'Сообщество',
      system: 'Система и безопасность',
    },
    tabs: {
      dashboard: 'Панель',
      operations: 'Live Operations (NOC)',
      site: 'Сайт и Portal V2',
      supporters: 'Партнёры и баннеры',
      share: 'Share & Embed',
      cms: 'CMS и лента',
      wiki: 'Wiki и ревизии',
      media: 'Медиа и загрузки',
      moderation: 'Модерация',
      users: 'Пользователи и сессии',
      backups: 'Бэкапы и восстановление',
      audit: 'Журнал аудита',
      settings: 'Настройки',
    },
    titles: {
      dashboard: 'Операционная панель',
      operations: 'Live Operations Center — Сервисы, хост и инциденты',
      site: 'Визуальный менеджер сайта — Portal V2',
      supporters: 'Партнёры — Серверы, Hall of Clans и баннеры',
      share: 'Share & Embed Engine — Снапшоты и кэш',
      cms: 'CMS и официальная лента',
      wiki: 'Wiki Manager C6 — Правки и история',
      media: 'Медиатека и загрузки',
      moderation: 'Очередь модерации и комментарии',
      users: 'Администраторы, RBAC и сессии',
      backups: 'Проверяемые бэкапы и восстановление',
      audit: 'Неизменяемый журнал аудита',
      settings: 'Настройки и политики',
    },
    descriptions: {
      dashboard: 'Реальное состояние сервисов, очереди и последние действия.',
      operations: 'Мониторинг SSE в реальном времени, метрики хоста и инциденты.',
      site: 'Черновик, предпросмотр, публикация и откат Portal V2.',
      supporters: 'Управление серверами, кланами и рекламными баннерами.',
      share: 'Политики шаринга, кэш карточек и отзыв ссылок.',
      cms: 'Единый источник ленты и новостей Portal V2.',
      wiki: 'Контролируемые правки Interlude C6 с историей ревизий.',
      media: 'Проверка медиафайлов с SHA-256.',
      moderation: 'Модерация заявок сообщества и комментариев.',
      users: 'Роли RBAC, 2FA TOTP и отзыв сессий.',
      backups: 'Снапшоты SHA-256 и изолированная проверка восстановления.',
      audit: 'Журнал административных действий.',
      settings: 'Системные параметры и политики безопасности.',
    },
  },
  es: {
    sub: 'KAOS Control Center V2 · Subdominio Aislado · 2FA Obligatorio',
    checking: 'Verificando sesión administrativa aislada…',
    userLabel: 'Usuario administrativo',
    passLabel: 'Contraseña',
    authBtn: 'Autenticar (Paso 1/2)',
    totpLabel: 'Código 2FA (TOTP 6 dígitos)',
    verify2fa: 'Confirmar 2FA y Entrar',
    cancel: 'Cancelar',
    logout: 'Cerrar Sesión',
    searchPlaceholder: 'Buscar módulos y acciones…',
    envDev: 'DEV LOCAL',
    envProd: 'PRODUCCIÓN',
    groups: {
      overview: 'Visión General',
      site: 'Gestión del Sitio',
      content: 'Contenido y Datos',
      community: 'Comunidad',
      system: 'Sistema y Seguridad',
    },
    tabs: {
      dashboard: 'Dashboard',
      operations: 'Live Operations (NOC)',
      site: 'Sitio y Portal V2',
      supporters: 'Colaboradores y Banners',
      share: 'Share & Embed',
      cms: 'CMS y Feed',
      wiki: 'Wiki y Revisiones',
      media: 'Medios y Cargas',
      moderation: 'Moderación',
      users: 'Usuarios y Sesiones',
      backups: 'Backups y Recuperación',
      audit: 'Auditoría',
      settings: 'Configuración',
    },
    titles: {
      dashboard: 'Panel Operacional',
      operations: 'Live Operations Center — Salud, Host e Incidentes',
      site: 'Gestor Visual del Sitio — Portal V2',
      supporters: 'Colaboradores — Servidores, Hall of Clans y Banners',
      share: 'Share & Embed Engine — Snapshots y Caché',
      cms: 'CMS y Feed Oficial — Noticias y Updates',
      wiki: 'Wiki Manager C6 — Overrides e Historial',
      media: 'Biblioteca de Medios y Cargas',
      moderation: 'Moderación Comunitaria y Comentarios',
      users: 'Administradores, RBAC y Sesiones',
      backups: 'Backups Verificables y Recuperación',
      audit: 'Registro Inmutable de Auditoría',
      settings: 'Configuración Global y Políticas',
    },
    descriptions: {
      dashboard: 'Salud real del ecosistema, pendientes accionables y actividad reciente.',
      operations: 'Monitoreo SSE en tiempo real, métricas del host e incidentes.',
      site: 'Borrador, vista previa, publicación y rollback del Portal V2.',
      supporters: 'Servidores socios, Hall of Clans y banners patrocinados.',
      share: 'Políticas de uso compartido, caché y revocación.',
      cms: 'Fuente única oficial del Feed y Novedades del Portal V2.',
      wiki: 'Ediciones controladas de la Wiki Interlude C6 con historial.',
      media: 'Inspección de medios con verificación SHA-256.',
      moderation: 'Aprobación de envíos comunitarios y comentarios.',
      users: 'Roles RBAC, estado 2FA TOTP y revocación de sesiones.',
      backups: 'Snapshots verificables con SHA-256 y prueba aislada.',
      audit: 'Registro inmutable de acciones administrativas.',
      settings: 'Parámetros operacionales y políticas de seguridad.',
    },
  },
}
