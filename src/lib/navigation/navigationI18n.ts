/**
 * 4-Language UI Dictionary for KAOS World & GPS Navigation Engine
 * Supports pt-BR, en-US, ru-RU, es-ES consistently across Map Hub, Quest Navigator & Contextual Modals.
 */
import type { LocaleCode } from '../i18n'
import type { MapViewMode, NavMode, NavSegmentType } from './navigationTypes'

export interface NavUiCopy {
  engineTitle: string
  engineSubtitle: string
  origin: string
  destination: string
  stops: string
  addStop: string
  swapPoints: string
  clearRoute: string
  recalculate: string
  fitRoute: string
  compareModes: string
  exportVideoJson: string
  copyCoords: string
  coordsCopied: string
  play: string
  pause: string
  resume: string
  reset: string
  nextObjective: string
  autoFollow: string
  speed: string
  playerLevel: string
  runSpeed: string
  costMultiplier: string
  allowTeleport: string
  allowSoe: string
  freeUnder40: string
  distance: string
  walkDistance: string
  eta: string
  adenaCost: string
  precision: string
  verifiedGeodata: string
  partialUnverified: string
  unreachable: string
  journeyOverview: string
  questStart: string
  mappedSteps: string
  completed: string
  remaining: string
  navigateHere: string
  setAsOrigin: string
  setAsDestination: string
  clickMapHint: string
  webglFallbackTitle: string
  webglFallbackDesc: string
  legendTitle: string
  modes: Record<NavMode, string>
  viewModes: Record<MapViewMode, string>
  segmentTypes: Record<NavSegmentType, string>
}

const DICT: Record<LocaleCode, NavUiCopy> = {
  'pt-BR': {
    engineTitle: 'KAOS World & GPS Engine',
    engineSubtitle: 'Roteamento real Interlude C6 (Estradas, Menor Distância, Gatekeepers e SOE)',
    origin: 'Origem',
    destination: 'Destino',
    stops: 'Paradas intermediárias',
    addStop: '+ Parada',
    swapPoints: 'Inverter',
    clearRoute: 'Limpar rota',
    recalculate: 'Recalcular',
    fitRoute: 'Enquadrar rota',
    compareModes: 'Comparar modos',
    exportVideoJson: 'Exportar JSON Vídeo',
    copyCoords: 'Copiar X/Y/Z',
    coordsCopied: 'Coordenadas copiadas!',
    play: 'Iniciar GPS',
    pause: 'Pausar',
    resume: 'Continuar',
    reset: 'Reiniciar',
    nextObjective: 'Próximo objetivo',
    autoFollow: 'Acompanhar câmera',
    speed: 'Velocidade',
    playerLevel: 'Nível',
    runSpeed: 'Run Speed',
    costMultiplier: 'Taxa Servidor',
    allowTeleport: 'Gatekeepers',
    allowSoe: 'Scroll of Escape',
    freeUnder40: 'Nv ≤ 40 grátis (C6)',
    distance: 'Distância',
    walkDistance: 'Caminhada',
    eta: 'Tempo est.',
    adenaCost: 'Custo Adena',
    precision: 'Precisão',
    verifiedGeodata: 'Geodata C6 verificada',
    partialUnverified: 'Parcial (contém trecho não verificado)',
    unreachable: 'Sem rota caminhável verificada',
    journeyOverview: 'Visão Geral da Jornada (GPS)',
    questStart: 'Início da Quest',
    mappedSteps: 'Etapas mapeadas',
    completed: 'Concluído',
    remaining: 'Restante',
    navigateHere: 'Navegar até aqui',
    setAsOrigin: 'Definir Origem',
    setAsDestination: 'Definir Destino',
    clickMapHint: 'Clique no mapa ou selecione marcadores para definir Origem e Destino.',
    webglFallbackTitle: 'Modo 3D WebGL indisponível neste dispositivo',
    webglFallbackDesc: 'Seu navegador ou placa gráfica desativou WebGL. Use o modo Terreno (heightmap 156 tiles) ou Mapa 2D.',
    legendTitle: 'Legenda GPS',
    modes: {
      roads: 'Estradas',
      shortest: 'Menor Distância',
      fastest: 'Mais Rápido',
      cheapest: 'Mais Econômico',
      'walk-only': 'Só Caminhada',
      'walk-gk': 'Caminhada + GK',
      'walk-gk-soe': 'Caminhada + GK + SOE',
    },
    viewModes: {
      '2d': 'Mapa 2D',
      terrain: 'Terreno C6',
      '3d': 'Exploração 3D',
    },
    segmentTypes: {
      walk: 'Caminhada (Geodata)',
      teleport: 'Teleporte Gatekeeper',
      soe: 'Scroll of Escape',
      unverified: 'Trecho não verificado',
    },
  },
  'en-US': {
    engineTitle: 'KAOS World & GPS Engine',
    engineSubtitle: 'Real Interlude C6 routing (Roads, Shortest Path, Gatekeepers & SOE)',
    origin: 'Origin',
    destination: 'Destination',
    stops: 'Waypoints',
    addStop: '+ Waypoint',
    swapPoints: 'Swap',
    clearRoute: 'Clear route',
    recalculate: 'Recalculate',
    fitRoute: 'Fit route',
    compareModes: 'Compare modes',
    exportVideoJson: 'Export Video JSON',
    copyCoords: 'Copy X/Y/Z',
    coordsCopied: 'Coordinates copied!',
    play: 'Start GPS',
    pause: 'Pause',
    resume: 'Resume',
    reset: 'Reset',
    nextObjective: 'Next objective',
    autoFollow: 'Auto-follow camera',
    speed: 'Speed',
    playerLevel: 'Level',
    runSpeed: 'Run Speed',
    costMultiplier: 'Server Rate',
    allowTeleport: 'Gatekeepers',
    allowSoe: 'Scroll of Escape',
    freeUnder40: 'Lv ≤ 40 free (C6)',
    distance: 'Distance',
    walkDistance: 'Walk dist.',
    eta: 'Est. time',
    adenaCost: 'Adena Cost',
    precision: 'Precision',
    verifiedGeodata: 'Verified C6 geodata',
    partialUnverified: 'Partial (contains unverified gap)',
    unreachable: 'No verified walkable path',
    journeyOverview: 'Journey Overview (GPS)',
    questStart: 'Quest Start',
    mappedSteps: 'Mapped steps',
    completed: 'Completed',
    remaining: 'Remaining',
    navigateHere: 'Navigate here',
    setAsOrigin: 'Set Origin',
    setAsDestination: 'Set Destination',
    clickMapHint: 'Click on the map or pick markers to set Origin and Destination.',
    webglFallbackTitle: '3D WebGL mode unavailable on this device',
    webglFallbackDesc: 'WebGL is disabled or unsupported here. Switch to Terrain (156-tile heightmap) or 2D Map.',
    legendTitle: 'GPS Legend',
    modes: {
      roads: 'Roads',
      shortest: 'Shortest Path',
      fastest: 'Fastest',
      cheapest: 'Cheapest',
      'walk-only': 'Walk Only',
      'walk-gk': 'Walk + GK',
      'walk-gk-soe': 'Walk + GK + SOE',
    },
    viewModes: {
      '2d': '2D Map',
      terrain: 'C6 Terrain',
      '3d': '3D Explorer',
    },
    segmentTypes: {
      walk: 'Walk (Geodata)',
      teleport: 'Gatekeeper Teleport',
      soe: 'Scroll of Escape',
      unverified: 'Unverified gap',
    },
  },
  'ru-RU': {
    engineTitle: 'KAOS World & GPS Engine',
    engineSubtitle: 'Реальная навигация Interlude C6 (Дороги, Кратчайший путь, Гейткиперы и SOE)',
    origin: 'Начало',
    destination: 'Цель',
    stops: 'Промежуточные точки',
    addStop: '+ Точка',
    swapPoints: 'Поменять',
    clearRoute: 'Сбросить',
    recalculate: 'Пересчитать',
    fitRoute: 'По маршруту',
    compareModes: 'Сравнить режимы',
    exportVideoJson: 'Экспорт JSON Видео',
    copyCoords: 'Копировать X/Y/Z',
    coordsCopied: 'Координаты скопированы!',
    play: 'Старт GPS',
    pause: 'Пауза',
    resume: 'Продолжить',
    reset: 'Сначала',
    nextObjective: 'След. цель',
    autoFollow: 'Следовать камерой',
    speed: 'Скорость',
    playerLevel: 'Уровень',
    runSpeed: 'Скорость бега',
    costMultiplier: 'Множитель',
    allowTeleport: 'Гейткиперы',
    allowSoe: 'Scroll of Escape',
    freeUnder40: 'До 40 ур. бесплатно',
    distance: 'Дистанция',
    walkDistance: 'Пешком',
    eta: 'Время',
    adenaCost: 'Стоимость',
    precision: 'Точность',
    verifiedGeodata: 'Геодата C6 подтверждена',
    partialUnverified: 'Частично (есть непроверенный участок)',
    unreachable: 'Нет проверенного пешего пути',
    journeyOverview: 'Обзор маршрута (GPS)',
    questStart: 'Начало квеста',
    mappedSteps: 'Этапы на карте',
    completed: 'Выполнено',
    remaining: 'Осталось',
    navigateHere: 'Проложить сюда',
    setAsOrigin: 'Как начало',
    setAsDestination: 'Как цель',
    clickMapHint: 'Нажмите на карту или выберите маркеры для маршрута.',
    webglFallbackTitle: 'Режим 3D WebGL недоступен',
    webglFallbackDesc: 'WebGL отключен или не поддерживается. Используйте Рельеф C6 или 2D карту.',
    legendTitle: 'Легенда GPS',
    modes: {
      roads: 'По дорогам',
      shortest: 'Кратчайший',
      fastest: 'Быстрейший',
      cheapest: 'Дешевейший',
      'walk-only': 'Только пешком',
      'walk-gk': 'Пешком + ГК',
      'walk-gk-soe': 'Пешком + ГК + SOE',
    },
    viewModes: {
      '2d': '2D Карта',
      terrain: 'Рельеф C6',
      '3d': '3D Мир',
    },
    segmentTypes: {
      walk: 'Пешком (Геодата)',
      teleport: 'Телепорт ГК',
      soe: 'Scroll of Escape',
      unverified: 'Непроверенный участок',
    },
  },
  'es-ES': {
    engineTitle: 'KAOS World & GPS Engine',
    engineSubtitle: 'Enrutamiento real Interlude C6 (Caminos, Distancia Mínima, Gatekeepers y SOE)',
    origin: 'Origen',
    destination: 'Destino',
    stops: 'Paradas',
    addStop: '+ Parada',
    swapPoints: 'Invertir',
    clearRoute: 'Limpiar ruta',
    recalculate: 'Recalcular',
    fitRoute: 'Encuadrar ruta',
    compareModes: 'Comparar modos',
    exportVideoJson: 'Exportar JSON Video',
    copyCoords: 'Copiar X/Y/Z',
    coordsCopied: '¡Coordenadas copiadas!',
    play: 'Iniciar GPS',
    pause: 'Pausar',
    resume: 'Continuar',
    reset: 'Reiniciar',
    nextObjective: 'Siguiente objetivo',
    autoFollow: 'Seguir cámara',
    speed: 'Velocidad',
    playerLevel: 'Nivel',
    runSpeed: 'Vel. carrera',
    costMultiplier: 'Tasa servidor',
    allowTeleport: 'Gatekeepers',
    allowSoe: 'Scroll of Escape',
    freeUnder40: 'Nv ≤ 40 gratis (C6)',
    distance: 'Distancia',
    walkDistance: 'A pie',
    eta: 'Tiempo est.',
    adenaCost: 'Costo Adena',
    precision: 'Precisión',
    verifiedGeodata: 'Geodata C6 verificada',
    partialUnverified: 'Parcial (tramo sin verificar)',
    unreachable: 'Sin ruta caminable verificada',
    journeyOverview: 'Resumen de Ruta (GPS)',
    questStart: 'Inicio de Quest',
    mappedSteps: 'Etapas mapeadas',
    completed: 'Completado',
    remaining: 'Restante',
    navigateHere: 'Navegar aquí',
    setAsOrigin: 'Fijar Origen',
    setAsDestination: 'Fijar Destino',
    clickMapHint: 'Haz clic en el mapa o elige marcadores para trazar la ruta.',
    webglFallbackTitle: 'Modo 3D WebGL no disponible',
    webglFallbackDesc: 'WebGL está desactivado o no soportado. Usa el modo Terreno C6 o Mapa 2D.',
    legendTitle: 'Leyenda GPS',
    modes: {
      roads: 'Caminos',
      shortest: 'Más Corto',
      fastest: 'Más Rápido',
      cheapest: 'Más Económico',
      'walk-only': 'Solo Caminar',
      'walk-gk': 'Caminar + GK',
      'walk-gk-soe': 'Caminar + GK + SOE',
    },
    viewModes: {
      '2d': 'Mapa 2D',
      terrain: 'Terreno C6',
      '3d': 'Explorador 3D',
    },
    segmentTypes: {
      walk: 'Caminata (Geodata)',
      teleport: 'Teletransporte GK',
      soe: 'Scroll of Escape',
      unverified: 'Tramo no verificado',
    },
  },
}

export function getNavUiCopy(locale: LocaleCode): NavUiCopy {
  return DICT[locale] ?? DICT['pt-BR']
}
