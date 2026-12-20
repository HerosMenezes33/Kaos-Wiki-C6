import type { ContextualShowcaseItem } from '../../components/ContextualShowcase'
import type { PublicSponsorServer } from '../../components/supporters/SponsorBanner'
import type { ShortLang } from '../../lib/heroAndPortalI18n'

export type ServersPortalTab = 'all' | 'servers' | 'launches' | 'clans' | 'recruitment' | 'partnerships'

export interface ServersPortalCopy {
  eyebrow: string
  title: string
  desc: string
  searchPlaceholder: string
  clear: string
  retry: string
  tabsAria: string
  quickLinksAria: string
  tabs: Record<ServersPortalTab, string>
  statsServers: string
  statsLaunches: string
  statsClans: string
  statsRecruiting: string
  showcaseHeading: string
  featuredHeading: string
  featuredSubtitle: string
  sponsoredTag: string
  partnerTag: string
  featuredTag: string
  sponsorshipDisclaimer: string
  directoryHeading: string
  directorySubtitle: string
  filtersHeading: string
  filterAll: string
  filterRates: string
  filterModality: string
  filterRegion: string
  filterLanguage: string
  filterLaunch: string
  filterLaunchAll: string
  filterLaunchUpcoming: string
  filterLaunchRecent: string
  filterLaunchTbd: string
  filterPartnersOnly: string
  filterFeaturedOnly: string
  resetFilters: string
  resultsCount: string
  stateLoading: string
  stateApiErrorTitle: string
  stateApiErrorDesc: string
  stateNoServersTitle: string
  stateNoServersDesc: string
  stateNoMatchesTitle: string
  stateNoMatchesDesc: string
  stateNoClansTitle: string
  stateNoClansDesc: string
  stateNoRecruitTitle: string
  stateNoRecruitDesc: string
  calendarHeading: string
  calendarSubtitle: string
  calUpcoming: string
  calRecent: string
  calTbd: string
  calEmpty: string
  countdownPrefix: string
  clansHeading: string
  clansSubtitle: string
  recruitHeading: string
  recruitSubtitle: string
  recruitTypeClan: string
  recruitTypeCp: string
  recruitClassesLabel: string
  recruitScheduleLabel: string
  recruitReqLabel: string
  recruitContactLabel: string
  recruitGuildCta: string
  recruitStatuses: Record<'open' | 'selective' | 'closed', string>
  visitSite: string
  joinDiscord: string
  viewDetails: string
  backToDirectory: string
  launchLabel: string
  regionLabel: string
  ratesLabel: string
  modalityLabel: string
  languagesLabel: string
  statusLabel: string
  leaderLabel: string
  serverLabel: string
  detailOverview: string
  detailConfigs: string
  detailNews: string
  detailGallery: string
  detailRelatedClans: string
  detailNoConfigs: string
  detailNoNews: string
  detailNotFoundTitle: string
  detailNotFoundDesc: string
  partnerHeading: string
  partnerSubtitle: string
  partnerDisclaimer: string
  partnerAuthGate: string
  partnerAuthBtn: string
  partnerFormTypeLabel: string
  partnerTypeServer: string
  partnerTypeClan: string
  partnerNameLabel: string
  partnerRatesOrServerLabel: string
  partnerLaunchOrLeaderLabel: string
  partnerRegionOrClassesLabel: string
  partnerSiteLabel: string
  partnerDiscordLabel: string
  partnerImageLabel: string
  partnerImageHint: string
  partnerDescLabel: string
  partnerSubmitBtn: string
  partnerSendingBtn: string
  partnerSentOk: string
  partnerSentErr: string
  partnerRequiredErr: string
  rankingPrepNote: string
  pauseCarousel: string
  playCarousel: string
  prevSlide: string
  nextSlide: string
}

export const SERVERS_PORTAL_COPY: Record<ShortLang, ServersPortalCopy> = {
  pt: {
    eyebrow: 'LINEAGE II INTERLUDE C6 · DIRETÓRIO & COMUNIDADE',
    title: 'SERVIDORES & CLÃS',
    desc: 'Portal oficial de servidores Interlude C6, calendário de inaugurações, Hall of Clans, recrutamento de clãs/CPs e parcerias transparentes do KAOS Wiki.',
    searchPlaceholder: 'Buscar servidor, rate, região, clã, tag ou classe procurada…',
    clear: 'Limpar',
    retry: 'Tentar novamente',
    tabsAria: 'Navegação do Portal de Servidores e Clãs',
    quickLinksAria: 'Referências rápidas de Servidores e Clãs',
    tabs: {
      all: 'Todos',
      servers: 'Servidores',
      launches: 'Inaugurações',
      clans: 'Hall of Clans',
      recruitment: 'Recrutamento',
      partnerships: 'Parcerias',
    },
    statsServers: 'servidores',
    statsLaunches: 'inaugurações',
    statsClans: 'clãs',
    statsRecruiting: 'recrutando',
    showcaseHeading: 'Ecossistema Servidores & Clãs',
    featuredHeading: 'Servidores em Destaque',
    featuredSubtitle: 'Projetos Interlude C6 em destaque editorial ou patrocínio identificado com transparência.',
    sponsoredTag: 'Patrocinado',
    partnerTag: 'Parceiro',
    featuredTag: 'Destaque',
    sponsorshipDisclaimer:
      'Patrocínio e destaque editorial são claramente identificados e nunca representam certificação técnica, segurança ou posição artificial em ranking.',
    directoryHeading: 'Diretório de Servidores Interlude C6',
    directorySubtitle: 'Listagem verificável com rates, modalidade, região, idiomas e datas reais cadastradas pela administração.',
    filtersHeading: 'Filtros contextuais',
    filterAll: 'Todos',
    filterRates: 'Rates',
    filterModality: 'Modalidade',
    filterRegion: 'Região',
    filterLanguage: 'Idioma',
    filterLaunch: 'Inauguração',
    filterLaunchAll: 'Todas as datas',
    filterLaunchUpcoming: 'Próximas',
    filterLaunchRecent: 'Recentes',
    filterLaunchTbd: 'Sem data confirmada',
    filterPartnersOnly: 'Apenas parceiros',
    filterFeaturedOnly: 'Em destaque',
    resetFilters: 'Limpar filtros',
    resultsCount: 'resultados',
    stateLoading: 'Consultando diretório oficial de servidores e clãs…',
    stateApiErrorTitle: 'Falha de comunicação com a API',
    stateApiErrorDesc: 'Não foi possível carregar os registros do diretório neste momento. Verifique sua conexão e tente novamente.',
    stateNoServersTitle: 'Nenhum servidor cadastrado no momento',
    stateNoServersDesc:
      'O KAOS Wiki não publica servidores fictícios. Apenas servidores reais Interlude C6 aprovados pela administração aparecem aqui.',
    stateNoMatchesTitle: 'Nenhum resultado encontrado para os filtros atuais',
    stateNoMatchesDesc: 'Tente remover um filtro contextual ou alterar o termo pesquisado para visualizar outros registros.',
    stateNoClansTitle: 'Hall of Clans aguardando os primeiros estandartes',
    stateNoClansDesc: 'Nenhum clã aprovado publicado ainda. Clãs reais podem enviar seu estandarte e crest na aba Parcerias.',
    stateNoRecruitTitle: 'Nenhuma vaga de recrutamento publicada no momento',
    stateNoRecruitDesc: 'Clãs e Constant Parties com recrutamento aberto ou seletivo aparecerão automaticamente aqui.',
    calendarHeading: 'Calendário de Inaugurações',
    calendarSubtitle: 'Agenda real de estreias Interlude C6 separada por próximas inaugurações, estreias recentes e projetos sem data confirmada.',
    calUpcoming: 'Próximas inaugurações',
    calRecent: 'Inaugurações recentes',
    calTbd: 'Publicados sem data confirmada',
    calEmpty: 'Nenhum servidor nesta faixa de calendário.',
    countdownPrefix: 'Abre em',
    clansHeading: 'Hall of Clans',
    clansSubtitle: 'Salão de estandartes medievais, brasões, crests de clã/aliança e identidade dos clãs de Aden.',
    recruitHeading: 'Recrutamento de Clãs & CPs',
    recruitSubtitle: 'Vagas reais de Clãs e Constant Parties integradas ao ecossistema Clan Tools — zero dados privados expostos.',
    recruitTypeClan: 'Clã',
    recruitTypeCp: 'Constant Party (CP)',
    recruitClassesLabel: 'Classes procuradas',
    recruitScheduleLabel: 'Horário',
    recruitReqLabel: 'Requisitos',
    recruitContactLabel: 'Contato autorizado',
    recruitGuildCta: 'Abrir Clan Tools & Gestão de CP',
    recruitStatuses: { open: 'Recrutando', selective: 'Seletivo', closed: 'Fechado' },
    visitSite: 'Site Oficial',
    joinDiscord: 'Discord',
    viewDetails: 'Detalhes',
    backToDirectory: 'Voltar para Servidores & Clãs',
    launchLabel: 'Inauguração',
    regionLabel: 'Região',
    ratesLabel: 'Rates',
    modalityLabel: 'Modalidade',
    languagesLabel: 'Idiomas',
    statusLabel: 'Estado',
    leaderLabel: 'Líder',
    serverLabel: 'Servidor',
    detailOverview: 'Apresentação do Servidor',
    detailConfigs: 'Configurações & Características Informadas',
    detailNews: 'Notícias & Anúncios',
    detailGallery: 'Galeria',
    detailRelatedClans: 'Clãs Relacionados neste Servidor',
    detailNoConfigs: 'Nenhuma configuração adicional cadastrada pela equipe do servidor.',
    detailNoNews: 'Nenhuma notícia publicada para este servidor ainda.',
    detailNotFoundTitle: 'Servidor não encontrado no diretório',
    detailNotFoundDesc: 'O registro solicitado pode ter expirado, sido pausado ou não existir na lista ativa.',
    partnerHeading: 'Solicitar Cadastro de Servidor ou Clã',
    partnerSubtitle:
      'Envie os dados do seu servidor Interlude C6 ou clã para revisão administrativa. Toda publicação passa por validação manual.',
    partnerDisclaimer:
      'A aprovação de cadastro, patrocínio ou banner não implica endosso ou certificação técnica de segurança do servidor.',
    partnerAuthGate:
      'Para enviar uma solicitação de cadastro ou parceria, autentique-se com sua conta Discord ou Google. Seu e-mail privado nunca é publicado.',
    partnerAuthBtn: 'Entrar com Discord ou Google para solicitar',
    partnerFormTypeLabel: 'Tipo de cadastro',
    partnerTypeServer: 'Servidor Interlude C6',
    partnerTypeClan: 'Clã / Constant Party (Hall of Clans)',
    partnerNameLabel: 'Nome do servidor ou clã',
    partnerRatesOrServerLabel: 'Rates (ex: x10 XP / x10 SP / x7 Adena) ou Servidor onde joga',
    partnerLaunchOrLeaderLabel: 'Data de inauguração (ou nome do Líder do Clã)',
    partnerRegionOrClassesLabel: 'Região & idiomas (ou classes procuradas para recrutamento)',
    partnerSiteLabel: 'Site oficial (https://)',
    partnerDiscordLabel: 'Convite oficial do Discord (https://)',
    partnerImageLabel: 'Prévia de imagem (Logotipo, Banner ou Estandarte — PNG/JPG/WebP máx. 4MB)',
    partnerImageHint: 'A imagem é pré-visualizada localmente e enviada com segurança para moderação.',
    partnerDescLabel: 'Apresentação, diferenciais e configurações reais',
    partnerSubmitBtn: 'Enviar solicitação para aprovação',
    partnerSendingBtn: 'Enviando solicitação…',
    partnerSentOk: 'Solicitação encaminhada com sucesso para a fila administrativa do KAOS Wiki!',
    partnerSentErr: 'Não foi possível enviar sua solicitação agora. Tente novamente em instantes.',
    partnerRequiredErr: 'Preencha o nome e a apresentação antes de enviar.',
    rankingPrepNote:
      'Arquitetura preparada para futuro ranking comunitário com separação estrita entre destaque patrocinado, ordem editorial, popularidade e métricas verificadas.',
    pauseCarousel: 'Pausar carrossel',
    playCarousel: 'Retomar carrossel',
    prevSlide: 'Servidor anterior',
    nextSlide: 'Próximo servidor',
  },
  en: {
    eyebrow: 'LINEAGE II INTERLUDE C6 · DIRECTORY & COMMUNITY',
    title: 'SERVERS & CLANS',
    desc: 'Official Interlude C6 server portal, launch calendar, Hall of Clans, Clan/CP recruitment and transparent KAOS Wiki partnerships.',
    searchPlaceholder: 'Search server, rates, region, clan, tag or needed class…',
    clear: 'Clear',
    retry: 'Retry',
    tabsAria: 'Servers and Clans Portal navigation',
    quickLinksAria: 'Servers and clans quick links',
    tabs: {
      all: 'All',
      servers: 'Servers',
      launches: 'Launches',
      clans: 'Hall of Clans',
      recruitment: 'Recruitment',
      partnerships: 'Partnerships',
    },
    statsServers: 'servers',
    statsLaunches: 'launches',
    statsClans: 'clans',
    statsRecruiting: 'recruiting',
    showcaseHeading: 'Servers & Clans Ecosystem',
    featuredHeading: 'Featured Servers',
    featuredSubtitle: 'Curated Interlude C6 projects or clearly labeled sponsored showcases.',
    sponsoredTag: 'Sponsored',
    partnerTag: 'Partner',
    featuredTag: 'Featured',
    sponsorshipDisclaimer:
      'Sponsorship and editorial highlights are clearly labeled and never imply technical certification, security endorsement, or artificial ranking placement.',
    directoryHeading: 'Interlude C6 Server Directory',
    directorySubtitle: 'Verifiable directory with rates, modality, region, languages and real launch dates approved by administration.',
    filtersHeading: 'Contextual filters',
    filterAll: 'All',
    filterRates: 'Rates',
    filterModality: 'Modality',
    filterRegion: 'Region',
    filterLanguage: 'Language',
    filterLaunch: 'Launch',
    filterLaunchAll: 'All dates',
    filterLaunchUpcoming: 'Upcoming',
    filterLaunchRecent: 'Recent',
    filterLaunchTbd: 'Date TBD',
    filterPartnersOnly: 'Partners only',
    filterFeaturedOnly: 'Featured only',
    resetFilters: 'Reset filters',
    resultsCount: 'results',
    stateLoading: 'Loading official servers and clans directory…',
    stateApiErrorTitle: 'API communication error',
    stateApiErrorDesc: 'Unable to load directory records right now. Check your connection and try again.',
    stateNoServersTitle: 'No servers listed yet',
    stateNoServersDesc: 'KAOS Wiki never displays fictional servers. Only real admin-approved Interlude C6 projects appear here.',
    stateNoMatchesTitle: 'No results match your current filters',
    stateNoMatchesDesc: 'Try removing a contextual filter or adjusting your search query.',
    stateNoClansTitle: 'Hall of Clans awaiting its first banners',
    stateNoClansDesc: 'No approved clans published yet. Real clans can submit their banner and crest in the Partnerships tab.',
    stateNoRecruitTitle: 'No recruitment listings open right now',
    stateNoRecruitDesc: 'Clans and Constant Parties with open or selective recruitment will appear here automatically.',
    calendarHeading: 'Launch Calendar',
    calendarSubtitle: 'Real Interlude C6 launch schedule separated into upcoming launches, recent openings and listings without a confirmed date.',
    calUpcoming: 'Upcoming launches',
    calRecent: 'Recent launches',
    calTbd: 'Published without confirmed date',
    calEmpty: 'No servers in this calendar window.',
    countdownPrefix: 'Opens in',
    clansHeading: 'Hall of Clans',
    clansSubtitle: 'Medieval banner hall showcasing clan flags, crests, ally emblems and clan identities across Aden.',
    recruitHeading: 'Clan & CP Recruitment',
    recruitSubtitle: 'Real Clan and Constant Party openings integrated with Clan Tools — zero private player data exposed.',
    recruitTypeClan: 'Clan',
    recruitTypeCp: 'Constant Party (CP)',
    recruitClassesLabel: 'Classes needed',
    recruitScheduleLabel: 'Schedule',
    recruitReqLabel: 'Requirements',
    recruitContactLabel: 'Authorized contact',
    recruitGuildCta: 'Open Clan Tools & CP Manager',
    recruitStatuses: { open: 'Recruiting', selective: 'Selective', closed: 'Closed' },
    visitSite: 'Official Website',
    joinDiscord: 'Discord',
    viewDetails: 'Details',
    backToDirectory: 'Back to Servers & Clans',
    launchLabel: 'Launch',
    regionLabel: 'Region',
    ratesLabel: 'Rates',
    modalityLabel: 'Modality',
    languagesLabel: 'Languages',
    statusLabel: 'Status',
    leaderLabel: 'Leader',
    serverLabel: 'Server',
    detailOverview: 'Server Overview',
    detailConfigs: 'Declared Configurations & Features',
    detailNews: 'News & Announcements',
    detailGallery: 'Gallery',
    detailRelatedClans: 'Related Clans on This Server',
    detailNoConfigs: 'No additional configuration details registered yet.',
    detailNoNews: 'No news published for this server yet.',
    detailNotFoundTitle: 'Server not found in directory',
    detailNotFoundDesc: 'The requested listing may have expired, been paused, or does not exist.',
    partnerHeading: 'Submit a Server or Clan Listing',
    partnerSubtitle: 'Send your Interlude C6 server or clan details for administrative review. Every listing requires manual approval.',
    partnerDisclaimer: 'Listing approval, sponsorship or banners do not represent technical security certification of any server.',
    partnerAuthGate: 'Sign in with Discord or Google to submit a server or clan request. Your private email is never published.',
    partnerAuthBtn: 'Sign in with Discord or Google to submit',
    partnerFormTypeLabel: 'Submission type',
    partnerTypeServer: 'Interlude C6 Server',
    partnerTypeClan: 'Clan / Constant Party (Hall of Clans)',
    partnerNameLabel: 'Server or clan name',
    partnerRatesOrServerLabel: 'Rates (e.g. x10 XP / x10 SP / x7 Adena) or Server played',
    partnerLaunchOrLeaderLabel: 'Launch date (or Clan Leader name)',
    partnerRegionOrClassesLabel: 'Region & languages (or classes needed for recruitment)',
    partnerSiteLabel: 'Official website (https://)',
    partnerDiscordLabel: 'Official Discord invite (https://)',
    partnerImageLabel: 'Image preview (Logo, Banner or Flag — PNG/JPG/WebP max 4MB)',
    partnerImageHint: 'Previewed locally and forwarded securely to admin moderation.',
    partnerDescLabel: 'Overview, highlights and real configurations',
    partnerSubmitBtn: 'Submit for approval',
    partnerSendingBtn: 'Submitting request…',
    partnerSentOk: 'Request submitted directly to the KAOS Wiki admin approval queue!',
    partnerSentErr: 'Unable to submit right now. Please try again shortly.',
    partnerRequiredErr: 'Please provide a name and description before submitting.',
    rankingPrepNote:
      'Architecture prepared for future community ranking with strict separation between sponsored placement, editorial order, popularity and verified metrics.',
    pauseCarousel: 'Pause carousel',
    playCarousel: 'Resume carousel',
    prevSlide: 'Previous server',
    nextSlide: 'Next server',
  },
  ru: {
    eyebrow: 'LINEAGE II INTERLUDE C6 · КАТАЛОГ И СООБЩЕСТВО',
    title: 'СЕРВЕРЫ И КЛАНЫ',
    desc: 'Официальный портал серверов Interlude C6, календарь открытий, Зал Кланов, набор в кланы/КП и прозрачные партнёрства KAOS Wiki.',
    searchPlaceholder: 'Поиск сервера, рейтов, региона, клана, тега или класса…',
    clear: 'Сброс',
    retry: 'Повторить',
    tabsAria: 'Навигация портала серверов и кланов',
    quickLinksAria: 'Быстрые ссылки серверов и кланов',
    tabs: {
      all: 'Все',
      servers: 'Серверы',
      launches: 'Открытия',
      clans: 'Hall of Clans',
      recruitment: 'Набор',
      partnerships: 'Партнёрство',
    },
    statsServers: 'серверов',
    statsLaunches: 'открытий',
    statsClans: 'кланов',
    statsRecruiting: 'ведут набор',
    showcaseHeading: 'Экосистема серверов и кланов',
    featuredHeading: 'Рекомендуемые серверы',
    featuredSubtitle: 'Проекты Interlude C6 с редакционным выделением или прозрачной спонсорской отметкой.',
    sponsoredTag: 'Спонсор',
    partnerTag: 'Партнёр',
    featuredTag: 'В фокусе',
    sponsorshipDisclaimer:
      'Спонсорство и редакционные блоки всегда отмечены и не означают техническую сертификацию или искусственную позицию в рейтинге.',
    directoryHeading: 'Каталог серверов Interlude C6',
    directorySubtitle: 'Проверенный список с рейтами, форматом, регионом, языками и реальными датами старта.',
    filtersHeading: 'Контекстные фильтры',
    filterAll: 'Все',
    filterRates: 'Рейты',
    filterModality: 'Формат',
    filterRegion: 'Регион',
    filterLanguage: 'Язык',
    filterLaunch: 'Открытие',
    filterLaunchAll: 'Все даты',
    filterLaunchUpcoming: 'Скоро открытие',
    filterLaunchRecent: 'Недавние',
    filterLaunchTbd: 'Без точной даты',
    filterPartnersOnly: 'Только партнёры',
    filterFeaturedOnly: 'Рекомендуемые',
    resetFilters: 'Сбросить фильтры',
    resultsCount: 'результатов',
    stateLoading: 'Загрузка официального каталога серверов и кланов…',
    stateApiErrorTitle: 'Ошибка связи с API',
    stateApiErrorDesc: 'Не удалось загрузить данные каталога. Проверьте соединение и попробуйте снова.',
    stateNoServersTitle: 'Серверы пока не добавлены',
    stateNoServersDesc: 'KAOS Wiki не публикует вымышленные проекты — только реальные серверы, одобренные администрацией.',
    stateNoMatchesTitle: 'Ничего не найдено по текущим фильтрам',
    stateNoMatchesDesc: 'Попробуйте сбросить один из фильтров или изменить поисковый запрос.',
    stateNoClansTitle: 'Hall of Clans ожидает первые знамёна',
    stateNoClansDesc: 'Одобренные кланы появятся здесь после публикации через вкладку Партнёрство.',
    stateNoRecruitTitle: 'Открытых объявлений о наборе пока нет',
    stateNoRecruitDesc: 'Кланы и КП с открытым или выборочным набором отображаются здесь автоматически.',
    calendarHeading: 'Календарь открытий',
    calendarSubtitle: 'Реальное расписание стартов Interlude C6: ближайшие открытия, недавние старты и анонсы без точной даты.',
    calUpcoming: 'Ближайшие открытия',
    calRecent: 'Недавние старты',
    calTbd: 'Без подтверждённой даты',
    calEmpty: 'Нет серверов в этой категории календаря.',
    countdownPrefix: 'Старт через',
    clansHeading: 'Hall of Clans',
    clansSubtitle: 'Зал средневековых знамён, гербов кланов/альянсов и описаний сообществ Адена.',
    recruitHeading: 'Набор в кланы и КП',
    recruitSubtitle: 'Актуальные вакансии кланов и Constant Party без раскрытия личных данных игроков.',
    recruitTypeClan: 'Клан',
    recruitTypeCp: 'Constant Party (КП)',
    recruitClassesLabel: 'Нужные классы',
    recruitScheduleLabel: 'Прайм-тайм',
    recruitReqLabel: 'Требования',
    recruitContactLabel: 'Контакт',
    recruitGuildCta: 'Открыть Clan Tools и управление КП',
    recruitStatuses: { open: 'Набор открыт', selective: 'По заявкам', closed: 'Набор закрыт' },
    visitSite: 'Сайт',
    joinDiscord: 'Discord',
    viewDetails: 'Подробнее',
    backToDirectory: 'Назад к каталогу серверов и кланов',
    launchLabel: 'Старт',
    regionLabel: 'Регион',
    ratesLabel: 'Рейты',
    modalityLabel: 'Формат',
    languagesLabel: 'Языки',
    statusLabel: 'Статус',
    leaderLabel: 'Лидер',
    serverLabel: 'Сервер',
    detailOverview: 'Описание сервера',
    detailConfigs: 'Заявленные настройки и особенности',
    detailNews: 'Новости и объявления',
    detailGallery: 'Галерея',
    detailRelatedClans: 'Кланы на этом сервере',
    detailNoConfigs: 'Дополнительные настройки пока не указаны.',
    detailNoNews: 'Новостей по этому серверу пока нет.',
    detailNotFoundTitle: 'Сервер не найден в каталоге',
    detailNotFoundDesc: 'Запись могла быть скрыта, завершена или не существует в активном списке.',
    partnerHeading: 'Заявка на добавление сервера или клана',
    partnerSubtitle: 'Отправьте данные вашего сервера Interlude C6 или клана на модерацию администрации.',
    partnerDisclaimer: 'Одобрение заявки или спонсорское размещение не является технической гарантией безопасности сервера.',
    partnerAuthGate: 'Войдите через Discord или Google для отправки заявки. Ваш личный e-mail никогда не публикуется.',
    partnerAuthBtn: 'Войти через Discord или Google',
    partnerFormTypeLabel: 'Тип заявки',
    partnerTypeServer: 'Сервер Interlude C6',
    partnerTypeClan: 'Клан / КП (Hall of Clans)',
    partnerNameLabel: 'Название сервера или клана',
    partnerRatesOrServerLabel: 'Рейты (например, x10 XP / x10 SP) или сервер игры',
    partnerLaunchOrLeaderLabel: 'Дата старта (или ник лидера клана)',
    partnerRegionOrClassesLabel: 'Регион и языки (или нужные классы)',
    partnerSiteLabel: 'Официальный сайт (https://)',
    partnerDiscordLabel: 'Приглашение Discord (https://)',
    partnerImageLabel: 'Превью изображения (Лого, баннер или знамя — PNG/JPG/WebP до 4МБ)',
    partnerImageHint: 'Предпросмотр выполняется локально и передаётся на модерацию.',
    partnerDescLabel: 'Описание и реальные параметры',
    partnerSubmitBtn: 'Отправить на модерацию',
    partnerSendingBtn: 'Отправка…',
    partnerSentOk: 'Заявка успешно отправлена в очередь модерации KAOS Wiki!',
    partnerSentErr: 'Не удалось отправить заявку. Попробуйте позже.',
    partnerRequiredErr: 'Укажите название и описание перед отправкой.',
    rankingPrepNote:
      'Архитектура готова к будущему рейтингу сообщества со строгим разделением спонсорства, редакционного порядка и проверенных метрик.',
    pauseCarousel: 'Пауза',
    playCarousel: 'Продолжить',
    prevSlide: 'Предыдущий сервер',
    nextSlide: 'Следующий сервер',
  },
  es: {
    eyebrow: 'LINEAGE II INTERLUDE C6 · DIRECTORIO Y COMUNIDAD',
    title: 'SERVIDORES Y CLANES',
    desc: 'Portal oficial de servidores Interlude C6, calendario de estrenos, Hall of Clans, reclutamiento de clanes/CPs y alianzas transparentes de KAOS Wiki.',
    searchPlaceholder: 'Buscar servidor, rates, región, clan, tag o clase buscada…',
    clear: 'Limpiar',
    retry: 'Reintentar',
    tabsAria: 'Navegación del Portal de Servidores y Clanes',
    quickLinksAria: 'Enlaces rápidos de servidores y clanes',
    tabs: {
      all: 'Todos',
      servers: 'Servidores',
      launches: 'Estrenos',
      clans: 'Hall of Clans',
      recruitment: 'Reclutamiento',
      partnerships: 'Alianzas',
    },
    statsServers: 'servidores',
    statsLaunches: 'estrenos',
    statsClans: 'clanes',
    statsRecruiting: 'reclutando',
    showcaseHeading: 'Ecosistema de Servidores y Clanes',
    featuredHeading: 'Servidores Destacados',
    featuredSubtitle: 'Proyectos Interlude C6 destacados editorialmente o patrocinados con total transparencia.',
    sponsoredTag: 'Patrocinado',
    partnerTag: 'Socio',
    featuredTag: 'Destacado',
    sponsorshipDisclaimer:
      'El patrocinio y el destaque editorial siempre se identifican claramente y nunca implican certificación técnica ni posición artificial en rankings.',
    directoryHeading: 'Directorio de Servidores Interlude C6',
    directorySubtitle: 'Listado verificable con rates, modalidad, región, idiomas y fechas reales aprobadas por la administración.',
    filtersHeading: 'Filtros contextuales',
    filterAll: 'Todos',
    filterRates: 'Rates',
    filterModality: 'Modalidad',
    filterRegion: 'Región',
    filterLanguage: 'Idioma',
    filterLaunch: 'Estreno',
    filterLaunchAll: 'Todas las fechas',
    filterLaunchUpcoming: 'Próximos',
    filterLaunchRecent: 'Recientes',
    filterLaunchTbd: 'Sin fecha confirmada',
    filterPartnersOnly: 'Solo socios',
    filterFeaturedOnly: 'Destacados',
    resetFilters: 'Limpiar filtros',
    resultsCount: 'resultados',
    stateLoading: 'Cargando directorio oficial de servidores y clanes…',
    stateApiErrorTitle: 'Error de comunicación con la API',
    stateApiErrorDesc: 'No se pudieron cargar los registros del directorio ahora. Verifica tu conexión e intenta de nuevo.',
    stateNoServersTitle: 'Ningún servidor registrado por el momento',
    stateNoServersDesc: 'KAOS Wiki nunca publica servidores ficticios — solo proyectos reales Interlude C6 aprobados por administración.',
    stateNoMatchesTitle: 'Sin resultados para los filtros actuales',
    stateNoMatchesDesc: 'Prueba quitar un filtro contextual o ajustar el término de búsqueda.',
    stateNoClansTitle: 'Hall of Clans esperando sus primeros estandartes',
    stateNoClansDesc: 'Aún no hay clanes aprobados publicados. Los clanes reales pueden enviar su estandarte en Alianzas.',
    stateNoRecruitTitle: 'No hay anuncios de reclutamiento activos',
    stateNoRecruitDesc: 'Los clanes y CPs con reclutamiento abierto o selectivo aparecerán automáticamente aquí.',
    calendarHeading: 'Calendario de Estrenos',
    calendarSubtitle: 'Agenda real de aperturas Interlude C6 dividida en próximos estrenos, recientes y proyectos sin fecha confirmada.',
    calUpcoming: 'Próximos estrenos',
    calRecent: 'Estrenos recientes',
    calTbd: 'Publicados sin fecha confirmada',
    calEmpty: 'No hay servidores en esta franja del calendario.',
    countdownPrefix: 'Abre en',
    clansHeading: 'Hall of Clans',
    clansSubtitle: 'Salón de estandartes medievales, blasones, crests de clan/alianza e identidad de los clanes de Aden.',
    recruitHeading: 'Reclutamiento de Clanes y CPs',
    recruitSubtitle: 'Vacantes reales de Clanes y Constant Parties integradas a Clan Tools — sin exponer datos privados.',
    recruitTypeClan: 'Clan',
    recruitTypeCp: 'Constant Party (CP)',
    recruitClassesLabel: 'Clases buscadas',
    recruitScheduleLabel: 'Horario',
    recruitReqLabel: 'Requisitos',
    recruitContactLabel: 'Contacto autorizado',
    recruitGuildCta: 'Abrir Clan Tools y Gestión de CP',
    recruitStatuses: { open: 'Reclutando', selective: 'Selectivo', closed: 'Cerrado' },
    visitSite: 'Sitio Oficial',
    joinDiscord: 'Discord',
    viewDetails: 'Detalles',
    backToDirectory: 'Volver a Servidores y Clanes',
    launchLabel: 'Estreno',
    regionLabel: 'Región',
    ratesLabel: 'Rates',
    modalityLabel: 'Modalidad',
    languagesLabel: 'Idiomas',
    statusLabel: 'Estado',
    leaderLabel: 'Líder',
    serverLabel: 'Servidor',
    detailOverview: 'Presentación del Servidor',
    detailConfigs: 'Configuraciones y Características Informadas',
    detailNews: 'Noticias y Anuncios',
    detailGallery: 'Galería',
    detailRelatedClans: 'Clanes Relacionados en este Servidor',
    detailNoConfigs: 'No hay configuraciones adicionales registradas todavía.',
    detailNoNews: 'No hay noticias publicadas para este servidor todavía.',
    detailNotFoundTitle: 'Servidor no encontrado en el directorio',
    detailNotFoundDesc: 'El registro solicitado puede haber expirado, estar pausado o no existir.',
    partnerHeading: 'Solicitar Registro de Servidor o Clan',
    partnerSubtitle: 'Envía los datos de tu servidor Interlude C6 o clan para revisión administrativa obligatoria.',
    partnerDisclaimer: 'La aprobación de registro o patrocinio no representa certificación técnica ni garantía de seguridad del servidor.',
    partnerAuthGate: 'Inicia sesión con Discord o Google para enviar una solicitud. Tu correo privado nunca se publica.',
    partnerAuthBtn: 'Entrar con Discord o Google para solicitar',
    partnerFormTypeLabel: 'Tipo de registro',
    partnerTypeServer: 'Servidor Interlude C6',
    partnerTypeClan: 'Clan / Constant Party (Hall of Clans)',
    partnerNameLabel: 'Nombre del servidor o clan',
    partnerRatesOrServerLabel: 'Rates (ej. x10 XP / x10 SP) o Servidor donde juegan',
    partnerLaunchOrLeaderLabel: 'Fecha de estreno (o nombre del Líder del Clan)',
    partnerRegionOrClassesLabel: 'Región e idiomas (o clases buscadas para reclutamiento)',
    partnerSiteLabel: 'Sitio oficial (https://)',
    partnerDiscordLabel: 'Invitación oficial de Discord (https://)',
    partnerImageLabel: 'Vista previa de imagen (Logo, Banner o Estandarte — PNG/JPG/WebP máx. 4MB)',
    partnerImageHint: 'Vista previa local enviada de forma segura a la moderación administrativa.',
    partnerDescLabel: 'Presentación, características y configuraciones reales',
    partnerSubmitBtn: 'Enviar solicitud para aprobación',
    partnerSendingBtn: 'Enviando solicitud…',
    partnerSentOk: '¡Solicitud enviada directamente a la cola administrativa de KAOS Wiki!',
    partnerSentErr: 'No se pudo enviar la solicitud ahora. Intenta nuevamente.',
    partnerRequiredErr: 'Completa el nombre y la presentación antes de enviar.',
    rankingPrepNote:
      'Arquitectura preparada para futuro ranking comunitario con separación estricta entre patrocinio, orden editorial, popularidad y métricas verificadas.',
    pauseCarousel: 'Pausar carrusel',
    playCarousel: 'Reanudar carrusel',
    prevSlide: 'Servidor anterior',
    nextSlide: 'Siguiente servidor',
  },
}

export const SERVER_PORTAL_SHOWCASE_ITEMS: ContextualShowcaseItem[] = [
  {
    id: 'servers-clan-tools',
    type: 'tool',
    tone: 'gold',
    route: '/clan',
    category: {
      pt: 'CLAN TOOLS · GESTÃO DE CP',
      en: 'CLAN TOOLS · CP MANAGER',
      ru: 'CLAN TOOLS · УПРАВЛЕНИЕ КП',
      es: 'CLAN TOOLS · GESTIÓN DE CP',
    },
    title: {
      pt: 'Organize Clãs, CPs e Raid Bosses',
      en: 'Organize Clans, CPs & Raid Bosses',
      ru: 'Управление кланами, КП и боссами',
      es: 'Organiza Clanes, CPs y Raid Bosses',
    },
    description: {
      pt: 'Sincronize escalações de Constant Party, alertas no Discord Center e metas de equipamentos Interlude C6.',
      en: 'Coordinate Constant Party rosters, Discord Center alerts and Interlude C6 gearing goals.',
      ru: 'Координируйте составы КП, уведомления Discord Center и цели экипировки Interlude C6.',
      es: 'Coordina alineaciones de CP, alertas en Discord Center y metas de equipo Interlude C6.',
    },
    backgroundSrc: '/assets/hero-banners/hero-clan.webp',
    backgroundPosition: 'center 32%',
    ctaLabel: {
      pt: 'Abrir Clan Tools',
      en: 'Open Clan Tools',
      ru: 'Открыть Clan Tools',
      es: 'Abrir Clan Tools',
    },
    resources: [
      { entityKind: 'item', canonicalId: 3874, name: 'Clan Proof', iconKey: 'etc_pouch_brown_i00' },
      { entityKind: 'item', canonicalId: 57, name: 'Adena', iconKey: 'etc_adena_i00' },
    ],
  },
  {
    id: 'servers-xp-curve',
    type: 'tool',
    tone: 'blue',
    route: '/xp-curve',
    category: {
      pt: 'PLANEJAMENTO DE ESTREIA C6',
      en: 'C6 LAUNCH PLANNING',
      ru: 'ПЛАНИРОВАНИЕ СТАРТА C6',
      es: 'PLANIFICACIÓN DE ESTRENO C6',
    },
    title: {
      pt: 'Curva de XP & Meta de Nível para Inaugurações',
      en: 'XP Curve & Level Planner for New Launches',
      ru: 'Кривая опыта и план прокачки на старте',
      es: 'Curva de XP y Planificador de Estreno',
    },
    description: {
      pt: 'Simule a jornada do Lv.1 ao Lv.80 ajustando as rates reais do servidor para planejar a 1ª, 2ª e 3ª profissão.',
      en: 'Simulate Lv.1 to Lv.80 progression using real server rates to plan 1st, 2nd and 3rd class transfers.',
      ru: 'Рассчитайте путь с 1 по 80 уровень под реальные рейты сервера для 1-й, 2-й и 3-й профессии.',
      es: 'Simula la progresión del Nv.1 al Nv.80 con las rates reales del servidor.',
    },
    backgroundSrc: '/assets/hero-banners/hero-quests.webp',
    backgroundPosition: 'center 24%',
    ctaLabel: {
      pt: 'Calcular XP por Rate',
      en: 'Open XP Curve',
      ru: 'Открыть калькулятор XP',
      es: 'Abrir Curva de XP',
    },
    resources: [
      { entityKind: 'item', canonicalId: 1467, name: 'Soulshot S', iconKey: 'etc_spirit_bullet_gold_i00' },
    ],
  },
  {
    id: 'servers-craft-workshop',
    type: 'tool',
    tone: 'teal',
    route: '/workshop',
    category: {
      pt: 'ECONOMIA DE CLÃ · CRAFT',
      en: 'CLAN ECONOMY · CRAFTING',
      ru: 'ЭКОНОМИКА КЛАНА · КРАФТ',
      es: 'ECONOMÍA DE CLAN · CRAFT',
    },
    title: {
      pt: 'Craft Workshop & Estoque de Materiais',
      en: 'Craft Workshop & Material Stock Planner',
      ru: 'Мастерская крафта и учёт ресурсов',
      es: 'Craft Workshop y Stock de Materiales',
    },
    description: {
      pt: 'Planeje sets Grade A/S e armas com descontos de estoque compartilhado sem contagem dupla de sub-receitas.',
      en: 'Plan A/S-Grade sets and weapons with stock deduction and zero sub-recipe double-counting.',
      ru: 'Планируйте сеты и оружие A/S-грейда с учётом имеющихся ресурсов без двойного счёта.',
      es: 'Planifica sets y armas Grado A/S descontando stock real sin doble conteo.',
    },
    backgroundSrc: '/assets/hero-banners/hero-craft.webp',
    backgroundPosition: 'center 24%',
    ctaLabel: {
      pt: 'Planejar Craft',
      en: 'Open Workshop',
      ru: 'Открыть Workshop',
      es: 'Abrir Workshop',
    },
    resources: [
      { entityKind: 'item', canonicalId: 6373, name: 'Imperial Crusader Breastplate', iconKey: 'armor_t88_u_i00' },
    ],
  },
]

export function normalizeSearchText(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
}

export function classifyRateBucket(srv: PublicSponsorServer): 'low' | 'mid' | 'high' | 'pvp' | 'other' {
  const combined = `${srv.rateXp || ''} ${srv.rates || ''} ${srv.serverType || ''}`.toLowerCase()
  if (combined.includes('pvp') || combined.includes('gve') || combined.includes('custom pvp')) return 'pvp'
  const match = combined.match(/x\s*(\d+)/)
  if (match) {
    const val = Number(match[1])
    if (val <= 10) return 'low'
    if (val <= 50) return 'mid'
    if (val <= 200) return 'high'
    return 'pvp'
  }
  if (combined.includes('low')) return 'low'
  if (combined.includes('mid')) return 'mid'
  if (combined.includes('high')) return 'high'
  return 'other'
}

export type LaunchBucket = 'upcoming' | 'recent' | 'tbd'

export function parseLaunchBucket(srv: PublicSponsorServer, nowMs = Date.now()): LaunchBucket {
  const raw = srv.launchAtIso || srv.launchDate
  if (!raw) return 'tbd'
  const ts = Date.parse(raw)
  if (!Number.isFinite(ts)) return 'tbd'
  if (ts > nowMs) return 'upcoming'
  return 'recent'
}

export function formatReliableCountdown(launchAtIso?: string | null, nowMs = Date.now()): string | null {
  if (!launchAtIso) return null
  // Require explicit timezone offset or Z in ISO string so countdown is genuinely reliable
  if (!/(?:Z|[+-]\d{2}:?\d{2})$/i.test(launchAtIso.trim())) return null
  const target = Date.parse(launchAtIso)
  if (!Number.isFinite(target) || target <= nowMs) return null
  const diffSec = Math.floor((target - nowMs) / 1000)
  const days = Math.floor(diffSec / 86400)
  const hours = Math.floor((diffSec % 86400) / 3600)
  const mins = Math.floor((diffSec % 3600) / 60)
  if (days > 0) return `${days}d ${hours}h ${mins}m`
  if (hours > 0) return `${hours}h ${mins}m`
  return `${mins}m`
}

export const LANG_FLAG_META: Record<string, { code: string; label: string }> = {
  pt: { code: 'BR/PT', label: 'Português' },
  en: { code: 'EN', label: 'English' },
  ru: { code: 'RU', label: 'Русский' },
  es: { code: 'ES', label: 'Español' },
}
