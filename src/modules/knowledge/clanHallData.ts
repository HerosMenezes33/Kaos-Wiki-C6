import type { KnowledgePillarConfig } from './knowledgeTypes'

export const CLAN_HALL_DATA: KnowledgePillarConfig = {
  id: 'clan-hall',
  route: '/clan-hall',
  heroImage: '/assets/knowledge-banners/v15/hero-clan-hall.webp?v=o16',
  heroFocus: 'center 40%',
  heroTagline: {
    pt: 'Estruture alianças, conquiste salões de clã e lidere cercos épicos pelos castelos de Aden.',
    en: 'Build alliances, conquer clan halls and lead epic sieges across the castles of Aden.',
    ru: 'Создавайте альянсы, захватывайте клан-холлы и ведите эпические осады замков Адена.',
    es: 'Forja alianzas, conquista clan halls y lidera asedios épicos en los castillos de Aden.',
  },
  heroAlt: {
    pt: 'Clan & Clan Hall — Castelos e Salões de Clã Interlude C6',
    en: 'Clan & Clan Hall — Interlude C6 Castles & Clan Halls',
    ru: 'Clan & Clan Hall — Замки и Клан Холлы Interlude C6',
    es: 'Clan & Clan Hall — Castillos y Clan Halls Interlude C6',
  },
  eyebrow: {
    pt: 'CONHECIMENTO DE ADEN · INTERLUDE C6',
    en: 'KNOWLEDGE OF ADEN · INTERLUDE C6',
    ru: 'ЗНАНИЯ АДЕНА · INTERLUDE C6',
    es: 'CONOCIMIENTO DE ADEN · INTERLUDE C6',
  },
  title: {
    pt: 'Clan & Clan Hall',
    en: 'Clan & Clan Hall',
    ru: 'Clan & Clan Hall (Кланы и Клан Холлы)',
    es: 'Clan & Clan Hall',
  },
  subtitle: {
    pt: 'Criação e níveis de clã (0→8), CRP, Clan Skills, Academy, Royal Guards, Order of Knights, Alianças e guia completo dos 38 Clan Halls leiloados e 6 conquistáveis no Interlude C6.',
    en: 'Clan creation and levels (0→8), CRP, Clan Skills, Academy, Royal Guards, Order of Knights, Alliances, and full guide to all 38 auctionable & 6 conquerable Clan Halls in Interlude C6.',
    ru: 'Создание и уровни клана (0→8), CRP, умения клана, Академия, Королевская Гвардия, Альянсы и полный справочник 38 аукционных и 6 захватываемых Клан Холлов.',
    es: 'Creación y niveles de clan (0→8), CRP, Clan Skills, Academy, Royal Guards, Order of Knights, Alianzas y guía completa de los 38 Clan Halls de subasta y 6 conquistables.',
  },
  chronicleTag: 'Interlude C6 · 100% Verificado',
  stats: [
    { label: { pt: 'Níveis de Clã', en: 'Clan Levels', ru: 'Уровни клана', es: 'Niveles de Clan' }, value: 'Lv. 0 → 8', hint: { pt: 'Até 140 membros totais', en: 'Up to 140 total members', ru: 'До 140 участников', es: 'Hasta 140 miembros' } },
    { label: { pt: 'Clan Halls Leilão', en: 'Auction Halls', ru: 'Аукционные КХ', es: 'Clan Halls Subasta' }, value: '38 salões', hint: { pt: 'Requer Clã Lv. 2+', en: 'Requires Clan Lv. 2+', ru: 'Требуется клан 2+ ур.', es: 'Requiere Clan Lv. 2+' } },
    { label: { pt: 'Conquistáveis', en: 'Conquerable', ru: 'Захватываемые', es: 'Conquistables' }, value: '6 salões', hint: { pt: 'Batalha / Siege próprio', en: 'Dedicated Siege / PvE', ru: 'Особая осада / PvE', es: 'Asedio / PvE propio' } },
    { label: { pt: 'Aliança C6', en: 'C6 Alliance', ru: 'Альянс C6', es: 'Alianza C6' }, value: 'Até 3 clãs', hint: { pt: 'Líder Clã Lv. 5+', en: 'Leader Clan Lv. 5+', ru: 'Лидер клана 5+ ур.', es: 'Líder Clan Lv. 5+' } },
  ],
  sections: [
    {
      id: 'clan-levels',
      banners: [
        {
          id: 'clan-levels',
          image: '/assets/knowledge-banners/v15/sec-clan-levels.webp?v=o16',
          icons: ['etc_adena_i00.png', 'etc_crest_red_i00.png', 'etc_badge_gold_i00.png'],
          title: { pt: 'Níveis de Clã', en: 'Clan Levels', ru: 'Уровни клана', es: 'Niveles de Clan' },
          description: {
            pt: 'Evolução do Nível 0 ao 8: SP, Adena, CRP, quests obrigatórias e desbloqueios Interlude C6.',
            en: 'Progression from Level 0 to 8: SP, Adena, CRP, mandatory quests and Interlude C6 unlocks.',
            ru: 'Развитие с 0 по 8 уровень: SP, Adena, CRP, обязательные квесты и открытия C6.',
            es: 'Evolución del Nivel 0 al 8: SP, Adena, CRP, quests obligatorias y desbloqueos Interlude C6.',
          },
        },
        {
          id: 'clan-royal-guards',
          placement: 'after:clan-levels-table',
          image: '/assets/knowledge-banners/v15/sec-clan-royal-guards.webp?v=o16',
          icons: ['shield_shield_of_pledge_i00.png', 'etc_badge_silver_i00.png'],
          title: { pt: 'Royal Guards & Order of Knights', en: 'Royal Guards & Order of Knights', ru: 'Royal Guards и Order of Knights', es: 'Royal Guards & Order of Knights' },
          description: {
            pt: 'Clã Lv. 6: 2 Royal Guards (+20 vagas cada) · Clã Lv. 7: 4 Order of Knights (+10 vagas cada).',
            en: 'Clan Lv. 6: 2 Royal Guards (+20 slots each) · Clan Lv. 7: 4 Orders of Knights (+10 slots each).',
            ru: 'Клан 6 ур.: 2 Royal Guards (+20 мест) · Клан 7 ур.: 4 Order of Knights (+10 мест).',
            es: 'Clan Lv. 6: 2 Royal Guards (+20 plazas c/u) · Clan Lv. 7: 4 Order of Knights (+10 plazas c/u).',
          },
        },
      ],
      bannerImage: '/assets/knowledge-banners/sec-clan-levels.webp?v=v13',
      title: {
        pt: 'Criação, Níveis de Clã (0 → 8) & Organização',
        en: 'Clan Creation, Levels (0 → 8) & Structure',
        ru: 'Создание, Уровни клана (0 → 8) и Структура',
        es: 'Creación, Niveles de Clan (0 → 8) y Estructura',
      },
      summary: {
        pt: 'Qualquer personagem de nível 10+ pode criar um clã gratuitamente em um Grand Master, High Priest ou Head Blacksmith. A partir do nível 6, o clã desbloqueia subunidades (Royal Guards e Order of Knights) e exige Clan Reputation Points (CRP).',
        en: 'Any Lv. 10+ character can found a clan at a Grand Master, High Priest, or Head Blacksmith. From Level 6 onward, clans unlock Royal Guards, Order of Knights, and require Clan Reputation Points (CRP).',
        ru: 'Создать клан можно с 10 уровня у Grand Master / High Priest. С 6 уровня открываются подразделения и требуются очки репутации клана (CRP).',
        es: 'Cualquier personaje Lv. 10+ puede fundar un clan en un Grand Master o High Priest. Desde nivel 6 se desbloquean subunidades y se requieren CRP.',
      },
      tables: [
        {
          id: 'clan-levels-table',
          title: { pt: 'Requisitos Oficiais de Nível de Clã (Interlude C6)', en: 'Official Clan Level Requirements (Interlude C6)', ru: 'Требования уровней клана (C6)', es: 'Requisitos Oficiales de Nivel de Clan (C6)' },
          headers: {
            pt: ['Nível', 'SP / Adena / CRP', 'Item / Quest Obrigatória', 'Desbloqueios C6'],
            en: ['Level', 'SP / Adena / CRP', 'Required Item / Quest', 'C6 Unlocks'],
            ru: ['Уровень', 'SP / Adena / CRP', 'Предмет / Квест', 'Открытия C6'],
            es: ['Nivel', 'SP / Adena / CRP', 'Ítem / Quest Obligatoria', 'Desbloqueos C6'],
          },
          rows: [
            { iconId: 57, iconKey: 'etc_adena_i00.png', cells: ['Lv. 1', '30.000 SP + 650.000 Adena', '—', 'Clan Warehouse (armazém do clã)'] },
            { iconId: 57, iconKey: 'etc_scroll_of_return_agit_i00.png', cells: ['Lv. 2', '150.000 SP + 2.500.000 Adena', '—', 'Elegível para leilão de Clan Hall'] },
            { iconId: 3874, iconKey: 'etc_crest_red_i00.png', cells: ['Lv. 3', '500.000 SP', 'Proof of Blood (drop Bloody Queen)', 'Emblema (Crest) e Guerra de Clãs'] },
            { iconId: 3874, iconKey: 'etc_royal_seal_of_lord_i00.png', cells: ['Lv. 4', '1.400.000 SP', 'Proof of Alliance (Quest #501)', 'Pode registrar-se em Castle Siege'] },
            { iconId: 3874, iconKey: 'accessory_academy_i00.png', cells: ['Lv. 5', '3.500.000 SP', 'Proof of Aspiration (Quest #503)', 'Academy (20 vagas), CRP, Clan Skills e Aliança (até 3 clãs)'] },
            { iconId: 3874, iconKey: 'shield_shield_of_pledge_i00.png', cells: ['Lv. 6', '10.000 CRP + 30 membros', '—', '2x Royal Guards (+20 vagas cada) · Clan Skills avançadas'] },
            { iconId: 3874, iconKey: 'etc_badge_silver_i00.png', cells: ['Lv. 7', '20.000 CRP + 80 membros', '—', '4x Order of Knights (+10 vagas cada) · Máx. 120 + Academy'] },
            { iconId: 3874, iconKey: 'etc_badge_gold_i00.png', cells: ['Lv. 8', '40.000 CRP + 120 membros', '—', 'Nível máximo Interlude C6 · Todas as Clan Skills'] },
          ],
        },
      ],
    },
    {
      id: 'crp-skills-academy',
      banners: [
        {
          id: 'clan-reputation',
          image: '/assets/knowledge-banners/v15/sec-clan-reputation.webp?v=o16',
          icons: ['etc_crest_yellow_i00.png', 'etc_dragon_egg_i00.png'],
          title: { pt: 'Clan Reputation (CRP)', en: 'Clan Reputation (CRP)', ru: 'Репутация клана (CRP)', es: 'Clan Reputation (CRP)' },
          description: {
            pt: 'A moeda de evolução do clã a partir do nível 5: níveis 6–8 e Clan Skills passivas.',
            en: 'The clan progression currency from Level 5: Levels 6–8 and passive Clan Skills.',
            ru: 'Валюта развития клана с 5 уровня: уровни 6–8 и пассивные Clan Skills.',
            es: 'La moneda de evolución del clan desde nivel 5: niveles 6–8 y Clan Skills pasivas.',
          },
        },
        {
          id: 'clan-academy',
          placement: 'after-summary',
          image: '/assets/knowledge-banners/v15/sec-clan-academy.webp?v=o16',
          icons: ['accessory_academy_i00.png'],
          title: { pt: 'Academy', en: 'Academy', ru: 'Академия', es: 'Academy' },
          description: {
            pt: 'Até 20 aprendizes abaixo do nível 40; a formatura na 2ª profissão gera 170–400 CRP + Academy Circlet.',
            en: 'Up to 20 apprentices under Lv. 40; graduating at 2nd class awards 170–400 CRP + Academy Circlet.',
            ru: 'До 20 учеников до 40 ур.; выпуск на 2-й профессии даёт 170–400 CRP + Academy Circlet.',
            es: 'Hasta 20 aprendices menores de Lv. 40; graduarse en 2ª profesión otorga 170–400 CRP + Academy Circlet.',
          },
        },
      ],
      bannerImage: '/assets/knowledge-banners/sec-clan-crp-academy.webp?v=v13',
      title: {
        pt: 'CRP, Academy & Clan Skills',
        en: 'CRP, Academy & Clan Skills',
        ru: 'CRP, Академия и Умения Клана',
        es: 'CRP, Academy y Clan Skills',
      },
      summary: {
        pt: 'Os Clan Reputation Points (CRP) são a moeda vital de evolução do clã a partir do nível 5, usados tanto para subir aos níveis 6–8 quanto para aprender Clan Skills passivas (que exigem também Raid Boss Life Crystals / Eggs).',
        en: 'Clan Reputation Points (CRP) power clan progression from Level 5 onward, spent on Levels 6–8 and passive Clan Skills (which also require Raid Boss Life Crystals / Eggs).',
        ru: 'Очки репутации (CRP) нужны для 6–8 уровней и изучения пассивных умений клана (вместе с яйцами Рейд-Боссов).',
        es: 'Los CRP impulsan el clan desde nivel 5, usándose para niveles 6–8 y Clan Skills pasivas (junto con Raid Eggs).',
      },
      bullets: {
        pt: [
          'Academy (Clã Lv. 5+): aceita até 20 novatos abaixo do nível 40 sem 2ª profissão. Ao completar a 2ª profissão, o aprendiz se forma e gera entre 170 e 400 CRP (quanto menor o nível ao entrar, maior o bônus) + Academy Circlet.',
          'Outras fontes de CRP: conquistar/defender castelo (+1.000 / +500), conquistar Clan Hall (+500), Hero da Olimpíada (+1.000 por Hero), Festival of Darkness (+200 por membro) e abates em Clan War mútua.',
          'Clan Skills (Clã Lv. 5–8): bônus permanentes de HP, CP, P.Atk, M.Atk, P.Def, M.Def, Speed, Resistências e redução de perda de EXP (Clan Luck), comprados no Grand Master com CRP + Eggs de Raid Bosses.',
        ],
        en: [
          'Academy (Clan Lv. 5+): holds up to 20 recruits under Lv. 40 without 2nd class. Graduating awards 170–400 CRP (higher for lower entry level) + Academy Circlet.',
          'Other CRP sources: taking/defending a castle (+1,000 / +500), capturing a Clan Hall (+500), monthly Hero (+1,000 per Hero), Festival of Darkness, and mutual Clan War kills.',
          'Clan Skills (Lv. 5–8): permanent clan-wide HP, CP, P.Atk/M.Atk, P.Def/M.Def, Speed, Resistances, and Clan Luck via CRP + Raid Eggs.',
        ],
        ru: [
          'Академия (5+ ур.): до 20 новичков до 40 ур. Выпуск даёт 170–400 CRP + диадему академика.',
          'Источники CRP: осады замков (+1000/+500), захват КХ (+500), Герой Олимпиады (+1000), Festival of Darkness и Clan War.',
          'Clan Skills: постоянные пассивки на HP, CP, атаку, защиту и снижение потери опыта за CRP + яйца боссов.',
        ],
        es: [
          'Academy (Clan Lv. 5+): hasta 20 reclutas menores de Lv. 40. Al graduarse otorga 170–400 CRP + Academy Circlet.',
          'Otras fuentes de CRP: castillos (+1.000/+500), Clan Hall (+500), Hero (+1.000), Festival of Darkness y Clan War.',
          'Clan Skills: bonos permanentes de HP, CP, P.Atk/M.Atk, P.Def/M.Def y Clan Luck con CRP + Raid Eggs.',
        ],
      },
    },
    {
      id: 'clan-halls-auctions',
      banners: [
        {
          id: 'clan-halls',
          image: '/assets/knowledge-banners/v15/sec-clan-halls.webp?v=o16',
          icons: ['etc_scroll_of_return_agit_i00.png', 'etc_hs_agit_war_joining_certificate_i00.png'],
          title: { pt: 'Clan Halls', en: 'Clan Halls', ru: 'Клан Холлы', es: 'Clan Halls' },
          description: {
            pt: '38 salões em leilão e 6 conquistáveis: teleporte, recuperação acelerada, buffs e produção de itens.',
            en: '38 auctionable and 6 conquerable halls: teleports, faster recovery, buffs and item production.',
            ru: '38 аукционных и 6 захватываемых: телепорт, регенерация, баффы и производство.',
            es: '38 de subasta y 6 conquistables: teleports, recuperación acelerada, buffs y producción de ítems.',
          },
        },
      ],
      bannerImage: '/assets/knowledge-banners/sec-clan-halls.webp?v=v13',
      title: {
        pt: 'Clan Halls — Leilão (38), Conquistáveis (6), Custos & Benefícios',
        en: 'Clan Halls — Auctionable (38), Conquerable (6), Costs & Benefits',
        ru: 'Клан Холлы — Аукцион (38), Захват (6), Цены и Бонусы',
        es: 'Clan Halls — Subasta (38), Conquistables (6), Costos y Beneficios',
      },
      summary: {
        pt: 'Existem 38 Clan Halls compráveis em leilão (NPC Auctioneer nas cidades, usando Adena da Clan Warehouse) e 6 Clan Halls conquistáveis por batalha ou evento. Cada Clan Hall oferece teleporte direto, recuperação acelerada de HP/MP/EXP, buffs de até 20–60 min e produção de itens.',
        en: 'There are 38 auctionable Clan Halls (via city Auctioneer NPCs using Clan Warehouse Adena) and 6 conquerable Clan Halls. Each provides direct teleports, accelerated HP/MP/EXP recovery, buffs, and item production.',
        ru: 'В C6 есть 38 аукционных Клан Холлов (через Auctioneer за Adena из КВХ) и 6 захватываемых КХ с телепортами, баффами и регенерацией.',
        es: 'Existen 38 Clan Halls de subasta (NPC Auctioneer con Adena del Clan Warehouse) y 6 conquistables con teleports, buffs y recuperación acelerada.',
      },
      tables: [
        {
          id: 'auction-halls-table',
          title: { pt: 'Distribuição dos 38 Clan Halls Leiloados (C6)', en: '38 Auctionable Clan Halls by City (C6)', ru: '38 аукционных Клан Холлов по городам (C6)', es: '38 Clan Halls de Subasta por Ciudad (C6)' },
          headers: {
            pt: ['Cidade', 'Qtd.', 'Grade / Porte', 'Destaque Estratégico'],
            en: ['City', 'Qty', 'Grade / Tier', 'Strategic Highlight'],
            ru: ['Город', 'Кол-во', 'Грейд', 'Преимущество'],
            es: ['Ciudad', 'Cant.', 'Grado', 'Ventaja Estratégica'],
          },
          rows: [
            { iconId: 1665, iconKey: 'etc_map_yellow_i00.png', cells: ['Town of Aden', '6', 'Grade A (Topo)', 'Proximidade de ToI, Blazing Swamp, Siege de Aden e buffs Lv. máximo'] },
            { iconId: 1665, iconKey: 'etc_map_yellow_i00.png', cells: ['Town of Rune', '7', 'Grade A (Topo)', 'Acesso rápido a Pagan, Monastery of Silence, Primeval e Stakato'] },
            { iconId: 1665, iconKey: 'etc_map_yellow_i00.png', cells: ['Town of Giran', '5', 'Grade A / B', 'Capital comercial, Luxury Shop, Dragon Valley e Antharas’ Lair'] },
            { iconId: 1665, iconKey: 'etc_map_yellow_i00.png', cells: ['Town of Goddard', '4', 'Grade A', 'Acesso a Ketra, Varka, Forge of the Gods e Hot Springs'] },
            { iconId: 1665, iconKey: 'etc_map_yellow_i00.png', cells: ['Gludin Village', '5', 'Grade B / C', 'Custo acessível para clãs em crescimento'] },
            { iconId: 1665, iconKey: 'etc_map_yellow_i00.png', cells: ['Town of Gludio', '4', 'Grade B / C', 'Acesso rápido a Ant Nest, Cruma e Patriot’s Necropolis'] },
            { iconId: 1665, iconKey: 'etc_map_yellow_i00.png', cells: ['Town of Schuttgart', '4', 'Grade B', 'Norte de Elmore, Pavel Ruins e Frozen Labyrinth'] },
            { iconId: 1665, iconKey: 'etc_map_yellow_i00.png', cells: ['Town of Dion', '3', 'Grade C', 'Cruma Tower, Execution Grounds e Heretics Catacomb'] },
          ],
        },
        {
          id: 'conquerable-halls-table',
          title: { pt: 'Os 6 Clan Halls Conquistáveis (Não Leiloados)', en: 'The 6 Conquerable Clan Halls', ru: '6 Захватываемых Клан Холлов', es: 'Los 6 Clan Halls Conquistables' },
          headers: {
            pt: ['Clan Hall', 'Região', 'Mecânica de Conquista C6'],
            en: ['Clan Hall', 'Region', 'C6 Capture Mechanic'],
            ru: ['Клан Холл', 'Регион', 'Механика захвата C6'],
            es: ['Clan Hall', 'Región', 'Mecánica de Conquista C6'],
          },
          rows: [
            { iconId: 1665, iconKey: 'etc_crest_red_i00.png', cells: ['Fortress of Resistance', 'Dion', 'Derrotar Bloody Lord Nurka (Clã Lv. 4+)'] },
            { iconId: 1665, iconKey: 'etc_crest_red_i00.png', cells: ['Devastated Castle', 'Aden', 'Derrotar Gustav (Clã Lv. 4+)'] },
            { iconId: 1665, iconKey: 'etc_crest_red_i00.png', cells: ['Bandit Stronghold', 'Oren', 'Torneio PvP/PvE de 5 clãs (Quest preliminar)'] },
            { iconId: 1665, iconKey: 'etc_crest_red_i00.png', cells: ['Wild Beast Reserve', 'Rune', 'Torneio de 5 clãs na Beast Farm'] },
            { iconId: 1665, iconKey: 'etc_crest_red_i00.png', cells: ['Rainbow Springs Chateau', 'Goddard (Hot Springs)', 'Minigame de pesca + arena de clãs'] },
            { iconId: 1665, iconKey: 'etc_crest_red_i00.png', cells: ['Fortress of the Dead', 'Rune (Forest of the Dead)', 'Derrotar Lidia von Hellmann à noite'] },
          ],
        },
      ],
    },
  ],
  relatedLinks: [
    { label: { pt: 'Meu Clã & Discord Center', en: 'My Clan & Discord Center', ru: 'Мой клан и Discord Center', es: 'Mi Clan y Discord Center' }, desc: { pt: 'Gerencie membros, CPs e webhooks do clã', en: 'Manage clan members, CPs & webhooks', ru: 'Управление кланом, КП и Discord', es: 'Gestiona miembros, CPs y Discord' }, route: '/clan', iconId: 3874, iconKey: 'etc_badge_gold_i00.png' },
    { label: { pt: 'Quests de Clã (Lv. 4 e 5)', en: 'Clan Quests (Lv. 4 & 5)', ru: 'Квесты на 4 и 5 ур. клана', es: 'Quests de Clan (Lv. 4 y 5)' }, desc: { pt: 'Proof of Alliance (#501) e Proof of Aspiration (#503)', en: 'Proof of Alliance (#501) & Aspiration (#503)', ru: 'Proof of Alliance и Proof of Aspiration', es: 'Proof of Alliance y Proof of Aspiration' }, route: '/quests?category=clan', iconId: 3874, iconKey: 'etc_dragon_blood_i00.png' },
    { label: { pt: 'Guia Detalhado de Clan Halls', en: 'Detailed Clan Halls Guide', ru: 'Подробный гайд по Клан Холлам', es: 'Guía Detallada de Clan Halls' }, desc: { pt: 'Artigo completo em Mecânicas', en: 'Full article in Mechanics', ru: 'Полная статья в Механиках', es: 'Artículo completo en Mecánicas' }, route: '/mechanics/clan-halls', iconId: 1665, iconKey: 'etc_map_yellow_i00.png' },
    { label: { pt: 'Lista de Clan Skills C6', en: 'C6 Clan Skills List', ru: 'Список Clan Skills C6', es: 'Lista de Clan Skills C6' }, desc: { pt: 'Todas as skills passivas e Eggs de Raid', en: 'All passive skills & Raid Eggs', ru: 'Все пассивные скиллы и яйца', es: 'Todas las skills pasivas y Raid Eggs' }, route: '/mechanics/clan-skills', iconId: 2867, iconKey: 'etc_scroll_of_enchant_weapon_i05.png' },
  ],
  sourceNote: {
    pt: 'Dados verificados exclusivamente para Lineage II Interlude C6 (Clan Levels 0–8, CRP, 38 Auctionable + 6 Conquerable Clan Halls).',
    en: 'Data verified exclusively for Lineage II Interlude C6 (Clan Levels 0–8, CRP, 38 Auctionable + 6 Conquerable Clan Halls).',
    ru: 'Данные проверены исключительно для Lineage II Interlude C6.',
    es: 'Datos verificados exclusivamente para Lineage II Interlude C6.',
  },
}
