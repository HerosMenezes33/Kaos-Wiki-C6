import type { KnowledgePillarConfig } from './knowledgeTypes'

export const SEVEN_SIGNS_DATA: KnowledgePillarConfig = {
  id: 'seven-signs',
  route: '/seven-signs',
  heroImage: '/assets/knowledge-banners/v15/hero-seven-signs.webp?v=o16',
  heroFocus: 'center 45%',
  heroTagline: {
    pt: 'Escolha entre Dawn e Dusk, dispute os Selos de Aden e domine as Catacumbas e Necrópoles.',
    en: 'Choose Dawn or Dusk, fight for the Seals of Aden and master the Catacombs and Necropolises.',
    ru: 'Выберите Рассвет или Закат, сражайтесь за Печати Адена и покорите Катакомбы и Некрополи.',
    es: 'Elige Dawn o Dusk, disputa los Sellos de Aden y domina las Catacumbas y Necrópolis.',
  },
  heroAlt: {
    pt: 'Seven Signs — Catacumbas e Necrópoles Interlude C6',
    en: 'Seven Signs — Interlude C6 Catacombs & Necropolises',
    ru: 'Seven Signs — Катакомбы и Некрополи Interlude C6',
    es: 'Seven Signs — Catacumbas y Necrópolis Interlude C6',
  },
  eyebrow: {
    pt: 'CONHECIMENTO DE ADEN · INTERLUDE C6',
    en: 'KNOWLEDGE OF ADEN · INTERLUDE C6',
    ru: 'ЗНАНИЯ АДЕНА · INTERLUDE C6',
    es: 'CONOCIMIENTO DE ADEN · INTERLUDE C6',
  },
  title: {
    pt: 'Seven Signs',
    en: 'Seven Signs',
    ru: 'Seven Signs (Семь Печатей)',
    es: 'Seven Signs',
  },
  subtitle: {
    pt: 'Ciclos quinzenais, Lords of Dawn vs. Revolutionaries of Dusk, 3 Selos, Seal Stones, Ancient Adena, 14 Catacumbas & Necrópoles e os serviços exclusivos dos Mammons.',
    en: 'Bi-weekly cycles, Lords of Dawn vs. Revolutionaries of Dusk, 3 Seals, Seal Stones, Ancient Adena, 14 Catacombs & Necropolises, and Mammon services.',
    ru: 'Двухнедельные циклы, Dawn против Dusk, 3 Печати, Seal Stones, Ancient Adena, 14 Катакомб и Некрополей, а также услуги Маммонов.',
    es: 'Ciclos quincenales, Lords of Dawn vs. Revolutionaries of Dusk, 3 Sellos, Seal Stones, Ancient Adena, 14 Catacumbas y Necrópolis y servicios de Mammon.',
  },
  chronicleTag: 'Interlude C6 · 100% Verificado',
  stats: [
    { label: { pt: 'Ciclo Completo', en: 'Full Cycle', ru: 'Полный цикл', es: 'Ciclo Completo' }, value: '14 dias', hint: { pt: '7 competição + 7 validação', en: '7 competition + 7 validation', ru: '7 борьба + 7 победа', es: '7 competencia + 7 validación' } },
    { label: { pt: 'Facções', en: 'Factions', ru: 'Фракции', es: 'Facciones' }, value: 'Dawn vs Dusk', hint: { pt: 'Registro nos Priests', en: 'Register at Priests', ru: 'Регистрация у жрецов', es: 'Registro en Priests' } },
    { label: { pt: 'Catacumbas / Necros', en: 'Catacombs / Necros', ru: 'Каты / Некрополи', es: 'Catacumbas / Necros' }, value: '6 + 8 (14)', hint: { pt: 'Níveis 20 a 78+', en: 'Levels 20 to 78+', ru: 'Уровни 20–78+', es: 'Niveles 20 a 78+' } },
    { label: { pt: 'Conversão AA', en: 'AA Conversion', ru: 'Курс AA', es: 'Conversión AA' }, value: '3 : 5 : 10', hint: { pt: 'Blue / Green / Red Stone', en: 'Blue / Green / Red Stone', ru: 'Blue / Green / Red', es: 'Blue / Green / Red Stone' } },
  ],
  sections: [
    {
      id: 'cycle-factions',
      banners: [
        {
          id: 'ss-dawn-dusk',
          image: '/assets/knowledge-banners/v15/sec-ss-dawn-dusk.webp?v=o16',
          focus: 'center 30%',
          icons: ['etc_ssq_i00.png'],
          title: { pt: 'Dawn & Dusk', en: 'Dawn & Dusk', ru: 'Рассвет и Закат', es: 'Dawn & Dusk' },
          description: {
            pt: 'Ciclos de 14 dias, Lords of Dawn vs. Revolutionaries of Dusk e a disputa pelos Selos.',
            en: '14-day cycles, Lords of Dawn vs. Revolutionaries of Dusk and the battle for the Seals.',
            ru: '14-дневные циклы, Lords of Dawn против Revolutionaries of Dusk и борьба за Печати.',
            es: 'Ciclos de 14 días, Lords of Dawn vs. Revolutionaries of Dusk y la disputa por los Sellos.',
          },
        },
      ],
      bannerImage: '/assets/knowledge-banners/sec-ss-dawn-dusk.webp?v=v13',
      title: {
        pt: 'Ciclos & Facções (Dawn vs. Dusk)',
        en: 'Cycles & Factions (Dawn vs. Dusk)',
        ru: 'Циклы и Фракции (Dawn vs. Dusk)',
        es: 'Ciclos y Facciones (Dawn vs. Dusk)',
      },
      summary: {
        pt: 'Cada ciclo de Seven Signs dura exatamente 14 dias: 7 dias de Competição (Event Period, segunda 18:00 até segunda 18:00) seguidos por 7 dias de Validação dos Selos (Seal Validation), quando a facção vencedora controla as Catacumbas, Necrópoles e os NPCs de Mammon.',
        en: 'Each Seven Signs cycle lasts 14 days: 7 days of Competition (Monday 18:00 to Monday 18:00) followed by 7 days of Seal Validation, where the winning faction controls Catacombs, Necropolises, and Mammon NPCs.',
        ru: 'Каждый цикл длится 14 дней: 7 дней борьбы (Event Period) и 7 дней победы (Seal Validation), когда победившая сторона получает доступ к Маммонам и катам.',
        es: 'Cada ciclo dura 14 días: 7 días de Competencia seguidos de 7 días de Validación de Sellos, donde la facción ganadora controla Catacumbas, Necrópolis y los Mammon.',
      },
      bullets: {
        pt: [
          'Lords of Dawn: acesso automático para membros de clãs donos de castelo; demais jogadores sem castelo precisam de um Certificate of Approval (comprado do Lord do Castelo) ou taxa de 50.000 Adena no Priest of Dawn.',
          'Revolutionaries of Dusk: registro gratuito na Dusk Priestess; proibido para clãs que possuem castelo.',
          'Restrição C6: personagens sem 1ª profissão não podem registrar-se; a facção escolhida vale para toda a conta/personagem até o fim do ciclo de 14 dias.',
          'Pontuação final: 50% baseada na entrega de Seal Stones (Blue/Green/Red) e 50% no Festival of Darkness (Oracle of Dawn / Dusk).',
        ],
        en: [
          'Lords of Dawn: automatic for castle-owning clan members; others require a Lord’s Certificate of Approval or 50,000 Adena fee at Priest of Dawn.',
          'Revolutionaries of Dusk: free registration at Dusk Priestess; restricted from castle-owning clans.',
          'C6 restriction: characters must complete 1st class transfer; faction choice is locked for the full 14-day cycle.',
          'Final score: 50% from submitted Seal Stones and 50% from the Festival of Darkness.',
        ],
        ru: [
          'Lords of Dawn: бесплатно для кланов с замком; остальные платят 50 000 Adena или предъявляют Certificate of Approval у Priest of Dawn.',
          'Revolutionaries of Dusk: бесплатная регистрация у Dusk Priestess (запрещено владельцам замков).',
          'Ограничение C6: требуется 1-я профессия; выбор фракции фиксируется на весь 14-дневный цикл.',
          'Итоговый счёт: 50% — сданные Seal Stones, 50% — Festival of Darkness.',
        ],
        es: [
          'Lords of Dawn: gratuito para clanes con castillo; los demás pagan 50.000 Adena o presentan Certificate of Approval en Priest of Dawn.',
          'Revolutionaries of Dusk: registro gratuito en Dusk Priestess (prohibido para clanes con castillo).',
          'Restricción C6: requiere 1ª profesión completada; la facción queda bloqueada por los 14 días.',
          'Puntuación final: 50% por Seal Stones entregadas y 50% por Festival of Darkness.',
        ],
      },
    },
    {
      id: 'seals-stones',
      banners: [
        {
          id: 'ss-seals-stones',
          image: '/assets/knowledge-banners/v15/sec-ss-seals-stones.webp?v=o17',
          focus: 'center 50%',
          icons: ['etc_water_rune_i00.png', 'etc_crystal_green_i00.png', 'etc_fire_rune_i00.png'],
          title: { pt: 'Seals & Seal Stones', en: 'Seals & Seal Stones', ru: 'Печати и Seal Stones', es: 'Sellos & Seal Stones' },
          description: {
            pt: 'Os 3 Selos de Aden, Seal Stones (Blue, Green, Red) e conversão em Ancient Adena (3:5:10).',
            en: 'The 3 Seals of Aden, Seal Stones (Blue, Green, Red) and Ancient Adena conversion (3:5:10).',
            ru: '3 Печати Адена, Seal Stones (Blue, Green, Red) и обмен на Ancient Adena (3:5:10).',
            es: 'Los 3 Sellos de Aden, Seal Stones (Blue, Green, Red) y conversión a Ancient Adena (3:5:10).',
          },
        },
      ],
      bannerImage: '/assets/knowledge-banners/sec-ss-seals-stones.webp?v=v13',
      title: {
        pt: 'Os 3 Selos, Seal Stones & Ancient Adena',
        en: 'The 3 Seals, Seal Stones & Ancient Adena',
        ru: '3 Печати, Seal Stones и Ancient Adena',
        es: 'Los 3 Sellos, Seal Stones y Ancient Adena',
      },
      summary: {
        pt: 'Ao registrar-se, você escolhe qual Selo apoiar. Um Selo só é conquistado se ao menos 35% dos membros da facção vencedora votarem nele (ou 10% caso a mesma facção já o controlasse no ciclo anterior).',
        en: 'Upon registering, you choose a Seal to support. A Seal is claimed if at least 35% of the winning side chose it (or 10% to retain an already-owned Seal).',
        ru: 'При регистрации выбирается Печать. Для захвата нужно минимум 35% голосов победителей (или 10% для удержания).',
        es: 'Al registrarte eliges un Sello. Se conquista con al menos 35% de votos de la facción ganadora (o 10% para mantenerlo).',
      },
      tables: [
        {
          id: 'seals-table',
          title: { pt: 'Selos de Seven Signs (Interlude C6)', en: 'Seven Signs Seals (Interlude C6)', ru: 'Печати Seven Signs (C6)', es: 'Sellos de Seven Signs (C6)' },
          headers: {
            pt: ['Selo', 'Efeito Principal na Validação', 'Benefício Chave'],
            en: ['Seal', 'Validation Period Effect', 'Key Benefit'],
            ru: ['Печать', 'Эффект в период победы', 'Ключевая выгода'],
            es: ['Sello', 'Efecto en Validación', 'Beneficio Clave'],
          },
          rows: [
            { iconId: 6360, iconKey: 'etc_water_rune_i00.png', cells: ['Seal of Avarice', 'Libera Necrópoles, Merchant of Mammon e Anakim / Lilith (Disciple’s Necropolis)', 'Compra de Gemstones, Blank Scrolls, Crystals e SA'] },
            { iconId: 6361, iconKey: 'etc_wind_rune_i00.png', cells: ['Seal of Gnosis', 'Libera Catacumbas, Blacksmith of Mammon, teleporte barato dos Priests e buffs/debuffs de Orator/Preacher', 'Unseal A/S-Grade, Duals, Troca e Upgrade de Armas'] },
            { iconId: 6362, iconKey: 'etc_fire_rune_i00.png', cells: ['Seal of Strife', 'Altera regras de Castle Siege (HP de muralhas, mercenários de elite, taxas de castelo)', 'Controle estratégico de Sieges e impostos'] },
          ],
        },
        {
          id: 'stones-table',
          title: { pt: 'Conversão de Seal Stones em Ancient Adena (AA)', en: 'Seal Stones to Ancient Adena (AA) Rates', ru: 'Обмен Seal Stones на Ancient Adena (AA)', es: 'Conversión de Seal Stones a Ancient Adena (AA)' },
          headers: {
            pt: ['Item C6', 'ID', 'Taxa de Conversão', 'Onde Dropar'],
            en: ['C6 Item', 'ID', 'Conversion Rate', 'Drop Source'],
            ru: ['Предмет C6', 'ID', 'Курс обмена', 'Где падает'],
            es: ['Ítem C6', 'ID', 'Tasa de Conversión', 'Dónde Conseguir'],
          },
          rows: [
            { iconId: 6360, iconKey: 'etc_water_rune_i00.png', cells: ['Blue Seal Stone', '6360', '1 Blue = 3 Ancient Adena', 'Nephilim / Lilim / Lith / Gigant (Lv. 20–78)'] },
            { iconId: 6361, iconKey: 'etc_wind_rune_i00.png', cells: ['Green Seal Stone', '6361', '1 Green = 5 Ancient Adena', 'Mobs médios e altos em Catacumbas/Necrópoles'] },
            { iconId: 6362, iconKey: 'etc_fire_rune_i00.png', cells: ['Red Seal Stone', '6362', '1 Red = 10 Ancient Adena', 'Mobs de alto nível (Lv. 55–78+)'] },
            { iconId: 5575, iconKey: 'etc_ancient_adena_i00.png', cells: ['Ancient Adena', '5575', 'Moeda oficial de Mammon', 'Troca nos Priests durante Seal Validation'] },
          ],
        },
      ],
    },
    {
      id: 'catacombs-necropolises',
      banners: [
        {
          id: 'ss-catacombs',
          image: '/assets/knowledge-banners/v15/sec-ss-catacombs.webp?v=o17',
          focus: 'center 45%',
          title: { pt: 'Catacumbas & Necrópoles', en: 'Catacombs & Necropolises', ru: 'Катакомбы и Некрополи', es: 'Catacumbas & Necrópolis' },
          description: {
            pt: 'As 6 Catacumbas e 8 Necrópoles subterrâneas do Interlude C6 por faixa de nível.',
            en: 'All 6 Catacombs and 8 underground Necropolises of Interlude C6 by level range.',
            ru: 'Все 6 Катакомб и 8 Некрополей Interlude C6 по уровням.',
            es: 'Las 6 Catacumbas y 8 Necrópolis subterráneas de Interlude C6 por rango de nivel.',
          },
        },
      ],
      bannerImage: '/assets/knowledge-banners/sec-ss-catacombs.webp?v=v13',
      title: {
        pt: 'Catacumbas (6) & Necrópoles (8) — Guia de Níveis C6',
        en: 'Catacombs (6) & Necropolises (8) — C6 Level Guide',
        ru: 'Катакомбы (6) и Некрополи (8) — Уровни C6',
        es: 'Catacumbas (6) y Necrópolis (8) — Niveles C6',
      },
      summary: {
        pt: 'As 6 Catacumbas vinculam-se ao Seal of Gnosis (Blacksmith of Mammon) e as 8 Necrópoles ao Seal of Avarice (Merchant of Mammon). O acesso durante a Validação pertence exclusivamente à facção vencedora.',
        en: 'The 6 Catacombs are tied to Seal of Gnosis (Blacksmith of Mammon) and the 8 Necropolises to Seal of Avarice (Merchant of Mammon). Validation access belongs exclusively to the winning side.',
        ru: '6 Катакомб связаны с Seal of Gnosis (Кузнец Маммона), 8 Некрополей — с Seal of Avarice (Торговец Маммона).',
        es: 'Las 6 Catacumbas se vinculan a Seal of Gnosis y las 8 Necrópolis a Seal of Avarice.',
      },
      tables: [
        {
          id: 'catacombs-table',
          title: { pt: 'Catacumbas (Seal of Gnosis · Blacksmith of Mammon)', en: 'Catacombs (Seal of Gnosis · Blacksmith of Mammon)', ru: 'Катакомбы (Seal of Gnosis)', es: 'Catacumbas (Seal of Gnosis)' },
          headers: {
            pt: ['Catacumba', 'Nível C6', 'Cidade Próxima', 'Acesso'],
            en: ['Catacomb', 'C6 Level', 'Nearest Town', 'Access'],
            ru: ['Катакомба', 'Уровень C6', 'Ближайший город', 'Доступ'],
            es: ['Catacumba', 'Nivel C6', 'Ciudad Cercana', 'Acceso'],
          },
          rows: [
            { iconId: 1665, iconKey: 'etc_map_yellow_i00.png', cells: ['Catacomb of the Heretics', '30 – 40', 'Town of Dion', 'Execution Grounds (leste)'], route: '/map' },
            { iconId: 1665, iconKey: 'etc_map_yellow_i00.png', cells: ['Catacomb of the Branded', '40 – 50', 'Town of Giran', 'Giran Harbor (norte)'], route: '/map' },
            { iconId: 1665, iconKey: 'etc_map_yellow_i00.png', cells: ['Catacomb of the Apostate', '50 – 60', 'Town of Oren', 'Plains of the Lizardmen'], route: '/map' },
            { iconId: 1665, iconKey: 'etc_map_yellow_i00.png', cells: ['Catacomb of the Witch', '60 – 70', 'Hunters Village', 'Forest of Mirrors'], route: '/map' },
            { iconId: 1665, iconKey: 'etc_map_yellow_i00.png', cells: ['Catacomb of Dark Omens', '70 – 78', 'Dark Elven Village', 'Dark Forest (norte)'], route: '/map' },
            { iconId: 1665, iconKey: 'etc_map_yellow_i00.png', cells: ['Catacomb of the Forbidden Path', '70 – 78', 'Town of Aden', 'Cemetery / Forsaken Plains'], route: '/map' },
          ],
        },
        {
          id: 'necropolises-table',
          title: { pt: 'Necrópoles (Seal of Avarice · Merchant of Mammon)', en: 'Necropolises (Seal of Avarice · Merchant of Mammon)', ru: 'Некрополи (Seal of Avarice)', es: 'Necrópolis (Seal of Avarice)' },
          headers: {
            pt: ['Necrópole', 'Nível C6', 'Cidade Próxima', 'Referência'],
            en: ['Necropolis', 'C6 Level', 'Nearest Town', 'Reference'],
            ru: ['Некрополь', 'Уровень C6', 'Ближайший город', 'Ориентир'],
            es: ['Necrópolis', 'Nivel C6', 'Ciudad Cercana', 'Referencia'],
          },
          rows: [
            { iconId: 1665, iconKey: 'etc_map_yellow_i00.png', cells: ['Necropolis of Sacrifice', '20 – 30', 'Gludin Village', 'Southern Coast (sul)'], route: '/map' },
            { iconId: 1665, iconKey: 'etc_map_yellow_i00.png', cells: ['Pilgrim’s Necropolis', '30 – 40', 'Town of Dion', 'Fortress of Resistance (norte)'], route: '/map' },
            { iconId: 1665, iconKey: 'etc_map_yellow_i00.png', cells: ['Necropolis of Worship', '40 – 50', 'Heine', 'Alligator Island (noroeste)'], route: '/map' },
            { iconId: 1665, iconKey: 'etc_map_yellow_i00.png', cells: ['Patriot’s Necropolis', '50 – 60', 'Town of Gludio', 'Gludio Castle (nordeste)'], route: '/map' },
            { iconId: 1665, iconKey: 'etc_map_yellow_i00.png', cells: ['Necropolis of Devotion', '60 – 70', 'Town of Oren', 'Dragon Valley (oeste)'], route: '/map' },
            { iconId: 1665, iconKey: 'etc_map_yellow_i00.png', cells: ['Necropolis of Martyrdom', '60 – 70', 'Town of Giran', 'Giran Castle (leste)'], route: '/map' },
            { iconId: 1665, iconKey: 'etc_map_yellow_i00.png', cells: ['Saint’s Necropolis', '70 – 78', 'Heine', 'Field of Whispers'], route: '/map' },
            { iconId: 1665, iconKey: 'etc_map_yellow_i00.png', cells: ['Disciple’s Necropolis', '70 – 78+', 'Town of Aden', 'Devastated Castle · Bosses Anakim/Lilith'], route: '/map' },
          ],
        },
      ],
    },
    {
      id: 'mammon-npcs',
      banners: [
        {
          id: 'ss-mammons',
          image: '/assets/knowledge-banners/v15/sec-ss-mammons.webp?v=o17',
          focus: 'center 50%',
          icons: ['etc_ancient_adena_i00.png'],
          title: { pt: 'Merchant & Blacksmith of Mammon', en: 'Merchant & Blacksmith of Mammon', ru: 'Merchant и Blacksmith of Mammon', es: 'Merchant & Blacksmith of Mammon' },
          description: {
            pt: 'Unseal A/S-Grade, upgrade e troca de armas e itens exclusivos em Ancient Adena.',
            en: 'A/S-Grade unsealing, weapon upgrade/exchange and exclusive Ancient Adena items.',
            ru: 'Распечатывание A/S, улучшение и обмен оружия, товары за Ancient Adena.',
            es: 'Unseal A/S-Grade, mejora e intercambio de armas e ítems exclusivos por Ancient Adena.',
          },
        },
      ],
      bannerImage: '/assets/knowledge-banners/sec-ss-mammons.webp?v=v13',
      title: {
        pt: 'Merchant of Mammon & Blacksmith of Mammon',
        en: 'Merchant of Mammon & Blacksmith of Mammon',
        ru: 'Merchant of Mammon и Blacksmith of Mammon',
        es: 'Merchant of Mammon y Blacksmith of Mammon',
      },
      summary: {
        pt: 'Durante a semana de Seal Validation, ambos os NPCs de Mammon teleportam-se a cada ~30 minutos entre as salas iniciais das Necrópoles (Merchant) e Catacumbas (Blacksmith).',
        en: 'During Seal Validation week, both Mammon NPCs rotate every ~30 minutes among the entrance halls of Necropolises (Merchant) and Catacombs (Blacksmith).',
        ru: 'В неделю победы оба Маммона перемещаются каждые ~30 минут между Некрополями (Торговец) и Катакомбами (Кузнец).',
        es: 'Durante Seal Validation, ambos NPCs de Mammon rotan cada ~30 minutos entre Necrópolis (Merchant) y Catacumbas (Blacksmith).',
      },
      bullets: {
        pt: [
          'Merchant of Mammon (Necrópoles · Seal of Avarice): vende Blank Scrolls, Gemstones (B/A), Crystal D/C, Enchant Scrolls (via AA + Blank Scroll), Dye Greater (+4/-4) e Blessed Scroll of Escape/Resurrection.',
          'Blacksmith of Mammon (Catacumbas · Seal of Gnosis): remove selo (Unseal) de armaduras/joias A-Grade, insere/remove Special Ability em armas A-Grade, cria Duals A-Grade (Tallum*Dark Legion, etc.), troca armas Low-D até Top-B de mesmo valor e faz upgrade de armas D/C/B pagando a diferença em Ancient Adena.',
        ],
        en: [
          'Merchant of Mammon (Necropolises · Seal of Avarice): sells Blank Scrolls, Gemstones (B/A), D/C Crystals, Enchant Scrolls, Greater Dyes (+4/-4), and Blessed Scrolls.',
          'Blacksmith of Mammon (Catacombs · Seal of Gnosis): unseals A-Grade armor/jewelry, adds/removes A-Grade Weapon Special Abilities, crafts A-Grade Duals, exchanges equal-tier D–B weapons, and upgrades D/C/B weapons using Ancient Adena.',
        ],
        ru: [
          'Merchant of Mammon (Некрополи · Avarice): Blank Scrolls, Gemstones B/A, кристаллы, краски +4/-4, свитки заточки и BSOE/BRES.',
          'Blacksmith of Mammon (Катакомбы · Gnosis): распечатка A-Grade, SA для A-Grade, дуалы A-Grade, обмен и апгрейд оружия D–B за Ancient Adena.',
        ],
        es: [
          'Merchant of Mammon (Necrópolis · Avarice): Blank Scrolls, Gemstones B/A, Crystals, Greater Dyes (+4/-4) y Blessed Scrolls.',
          'Blacksmith of Mammon (Catacumbas · Gnosis): unseal A-Grade, SA en armas A-Grade, Duals A-Grade, intercambio y mejora de armas D/C/B con Ancient Adena.',
        ],
      },
    },
  ],
  relatedLinks: [
    { label: { pt: 'Guia Editorial Seven Signs', en: 'Editorial Seven Signs Guide', ru: 'Полный гайд Seven Signs', es: 'Guía Editorial Seven Signs' }, desc: { pt: 'Artigo detalhado em Mecânicas', en: 'Detailed article in Mechanics', ru: 'Подробная статья в Механиках', es: 'Artículo detallado en Mecánicas' }, route: '/mechanics/seven-sings', iconId: 5575, iconKey: 'etc_ancient_adena_i00.png' },
    { label: { pt: 'Loja do Merchant of Mammon', en: 'Merchant of Mammon Shop', ru: 'Магазин Merchant of Mammon', es: 'Tienda Merchant of Mammon' }, desc: { pt: 'Tabela completa de itens e preços em AA', en: 'Full item & AA price table', ru: 'Таблица товаров и цен в AA', es: 'Tabla completa de ítems y precios AA' }, route: '/mechanics/mammon-merchant-shop', iconId: 6360, iconKey: 'etc_water_rune_i00.png' },
    { label: { pt: 'Upgrade de Armas no Mammon', en: 'Mammon Weapon Upgrade', ru: 'Апгрейд оружия у Маммона', es: 'Mejora de Armas en Mammon' }, desc: { pt: 'Todas as rotas de upgrade D/C/B em AA', en: 'All D/C/B weapon upgrade paths', ru: 'Все пути апгрейда D/C/B', es: 'Todas las rutas de mejora D/C/B' }, route: '/mechanics/mammon-weapon-upgrade', iconId: 6579, iconKey: 'weapon_arcana_mace_i00.png' },
    { label: { pt: 'Weapon Special Abilities (SA)', en: 'Weapon Special Abilities (SA)', ru: 'Special Abilities (SA)', es: 'Weapon Special Abilities (SA)' }, desc: { pt: 'Soul Crystals e Gemstones por arma C6', en: 'Soul Crystals & Gemstones per C6 weapon', ru: 'Soul Crystals и Gemstones C6', es: 'Soul Crystals y Gemstones por arma C6' }, route: '/special-abilities', iconId: 5908, iconKey: 'etc_crystal_red_i00.png' },
  ],
  sourceNote: {
    pt: 'Dados verificados exclusivamente para Lineage II Interlude C6 a partir do acervo local KAOS Atlas (mechanics-editorial-rich.json / L2Tools C6).',
    en: 'Data verified exclusively for Lineage II Interlude C6 from the local KAOS Atlas repository (mechanics-editorial-rich.json / L2Tools C6).',
    ru: 'Данные проверены исключительно для Lineage II Interlude C6 по локальной базе KAOS Atlas.',
    es: 'Datos verificados exclusivamente para Lineage II Interlude C6 desde el repositorio local KAOS Atlas.',
  },
}
