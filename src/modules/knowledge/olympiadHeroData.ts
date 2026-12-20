import type { KnowledgePillarConfig } from './knowledgeTypes'

export const OLYMPIAD_HERO_DATA: KnowledgePillarConfig = {
  id: 'olympiad',
  route: '/olympiad',
  heroImage: '/assets/knowledge-banners/v15/hero-olympiad.webp?v=o16',
  heroFocus: 'center 40%',
  heroTagline: {
    pt: 'Conquiste a Noblesse, enfrente a Grand Olympiad e erga-se como Hero de Aden.',
    en: 'Earn Noblesse, face the Grand Olympiad and rise as a Hero of Aden.',
    ru: 'Получите Noblesse, пройдите Великую Олимпиаду и станьте Героем Адена.',
    es: 'Obtén la Noblesse, enfrenta la Gran Olimpiada y álzate como Hero de Aden.',
  },
  heroAlt: {
    pt: 'Olympiad & Hero — Arena da Grande Olimpíada Interlude C6',
    en: 'Olympiad & Hero — Interlude C6 Grand Olympiad Arena',
    ru: 'Olympiad & Hero — Арена Великой Олимпиады Interlude C6',
    es: 'Olympiad & Hero — Arena de la Gran Olimpiada Interlude C6',
  },
  eyebrow: {
    pt: 'CONHECIMENTO DE ADEN · INTERLUDE C6',
    en: 'KNOWLEDGE OF ADEN · INTERLUDE C6',
    ru: 'ЗНАНИЯ АДЕНА · INTERLUDE C6',
    es: 'CONOCIMIENTO DE ADEN · INTERLUDE C6',
  },
  title: {
    pt: 'Olympiad & Hero',
    en: 'Olympiad & Hero',
    ru: 'Olympiad & Hero (Олимпиада и Герои)',
    es: 'Olympiad & Hero',
  },
  subtitle: {
    pt: 'Requisitos de Noblesse, regras e ciclos mensais da Grand Olympiad, pontuação, Noblesse Gate Pass, todas as 11 Infinity Weapons e as 5 habilidades exclusivas de Hero no Interlude C6.',
    en: 'Noblesse prerequisites, monthly Grand Olympiad rules, scoring, Noblesse Gate Pass rewards, all 11 Infinity Weapons, and the 5 exclusive Hero skills in Interlude C6.',
    ru: 'Требования Noblesse, правила Великой Олимпиады, очки, Noblesse Gate Pass, 11 видов оружия Hero и 5 умений Героя в Interlude C6.',
    es: 'Requisitos de Noblesse, reglas mensuales de Grand Olympiad, puntuación, Noblesse Gate Pass, 11 Armas Infinity y las 5 habilidades de Hero en Interlude C6.',
  },
  chronicleTag: 'Interlude C6 · 100% Verificado',
  stats: [
    { label: { pt: 'Requisito', en: 'Requirement', ru: 'Требование', es: 'Requisito' }, value: 'Noblesse + 3ª', hint: { pt: 'Base Class 3ª Profissão', en: 'Base Class 3rd Transfer', ru: 'Основа 3-я профа', es: 'Clase Base 3ª Prof.' } },
    { label: { pt: 'Pontos Iniciais', en: 'Starting Points', ru: 'Стартовые очки', es: 'Puntos Iniciales' }, value: '18 pts', hint: { pt: '+3 pts por semana', en: '+3 pts per week', ru: '+3 очка в неделю', es: '+3 pts por semana' } },
    { label: { pt: 'Mínimo p/ Hero', en: 'Min for Hero', ru: 'Минимум боёв', es: 'Mínimo p/ Hero' }, value: '9 lutas + 1V', hint: { pt: 'Top 1 da classe no mês', en: 'Class Rank #1 monthly', ru: 'Топ-1 класса за месяц', es: 'Top 1 de clase al mes' } },
    { label: { pt: 'Armas Infinity', en: 'Infinity Weapons', ru: 'Оружие Hero', es: 'Armas Infinity' }, value: '11 armas', hint: { pt: 'Poder S-Grade+ + SA único', en: 'S-Grade+ & unique SA', ru: 'S-Grade+ и уник. SA', es: 'S-Grade+ y SA único' } },
  ],
  sections: [
    {
      id: 'rules-periods',
      banners: [
        {
          id: 'oly-olympiad',
          image: '/assets/knowledge-banners/v15/sec-oly-arena.webp?v=o16',
          focus: 'center 32%',
          title: { pt: 'Grand Olympiad', en: 'Grand Olympiad', ru: 'Великая Олимпиада', es: 'Gran Olimpiada' },
          description: {
            pt: 'Requisitos, ciclos mensais, combates 1v1 e regras oficiais da arena Interlude C6.',
            en: 'Requirements, monthly cycles, 1v1 matches and official Interlude C6 arena rules.',
            ru: 'Требования, ежемесячные циклы, бои 1на1 и правила арены Interlude C6.',
            es: 'Requisitos, ciclos mensuales, combates 1v1 y reglas oficiales de la arena Interlude C6.',
          },
        },
      ],
      bannerImage: '/assets/knowledge-banners/sec-oly-arena.webp?v=v13',
      title: {
        pt: 'Requisitos, Períodos & Modalidades',
        en: 'Requirements, Periods & Match Modes',
        ru: 'Требования, Периоды и Режимы',
        es: 'Requisitos, Períodos y Modalidades',
      },
      summary: {
        pt: 'A Grand Olympiad ocorre em ciclos mensais (do dia 1 ao último dia do mês). Apenas personagens Noblesse que completaram a 3ª profissão na classe base podem competir nos horários oficiais (18:00 às 00:00 no horário do servidor).',
        en: 'The Grand Olympiad runs on monthly cycles (1st to last day of the month). Only Noblesse characters who completed their 3rd class transfer on their base class may compete during official hours (18:00–00:00 server time).',
        ru: 'Великая Олимпиада проходит ежемесячно. Участвовать могут только Noblesse с 3-й профессией на основном классе (18:00–00:00 по времени сервера).',
        es: 'La Grand Olympiad funciona en ciclos mensuales. Solo personajes Noblesse con 3ª profesión en su clase base pueden competir (18:00–00:00 hora del servidor).',
      },
      bullets: {
        pt: [
          'Pré-requisito obrigatório: concluir Subclass (Lv. 75) e a cadeia Noblesse (Possessor of a Precious Soul 1–4 + Flame of Splendor Barakiel).',
          'Modalidades C6: 1v1 Non-Class-Based (mínimo 9 inscritos no servidor) e 1v1 Class-Based (mínimo 5 inscritos da mesma classe).',
          'Início da arena: todos os buffs anteriores são removidos; HP/MP/CP restaurados; 60 segundos de preparação com 2 buffs gratuitos do Olympiad Manager (Haste, Wind Walk, Acumen, Berserker, Might, Shield, etc.) e até 6 minutos de combate.',
          'Restrições C6: proibido uso de Hero Skills, armas Infinity, poções de cura/CP, scrolls de teleporte e pets não-invocados por skill.',
        ],
        en: [
          'Mandatory prerequisite: Subclass Lv. 75 + Noblesse chain (Possessor of a Precious Soul 1–4 + Flame of Splendor Barakiel).',
          'C6 match modes: 1v1 Non-Class-Based (min 9 registered) and 1v1 Class-Based (min 5 of same class).',
          'Arena start: existing buffs cleared; HP/MP/CP restored; 60s prep with NPC buff choices and 6-minute combat timer.',
          'C6 restrictions: Hero Skills, Infinity weapons, healing/CP potions, and escape scrolls are forbidden inside the arena.',
        ],
        ru: [
          'Обязательно: Сабкласс 75+ и квест Noblesse (Possessor of a Precious Soul 1–4 + Barakiel).',
          'Режимы C6: 1v1 внеклассовые (от 9 участников) и 1v1 классовые (от 5 участников).',
          'На арене: старые баффы снимаются, HP/MP/CP полные, 60 сек подготовки, до 6 минут боя.',
          'Запрещено: Hero-скиллы, оружие Infinity, банки HP/CP и свитки телепорта.',
        ],
        es: [
          'Prerrequisito: Subclass Lv. 75 + cadena Noblesse (Possessor of a Precious Soul 1–4 + Barakiel).',
          'Modalidades C6: 1v1 sin restricción de clase (mín. 9) y 1v1 de la misma clase (mín. 5).',
          'Inicio en arena: buffs previos removidos, HP/MP/CP completos, 60s de preparación y 6 min de combate.',
          'Restricciones C6: prohibido usar Hero Skills, armas Infinity, pociones de HP/CP y scrolls de escape.',
        ],
      },
    },
    {
      id: 'scoring-rewards',
      banners: [
        {
          id: 'oly-noblesse',
          image: '/assets/knowledge-banners/v15/sec-oly-noblesse.webp?v=o16',
          focus: 'center 34%',
          title: { pt: 'Noblesse', en: 'Noblesse', ru: 'Noblesse', es: 'Noblesse' },
          description: {
            pt: 'Pontuação semanal, Noblesse Gate Pass, Wings of Destiny e o Monument of Heroes.',
            en: 'Weekly scoring, Noblesse Gate Pass, Wings of Destiny and the Monument of Heroes.',
            ru: 'Еженедельные очки, Noblesse Gate Pass, Wings of Destiny и Monument of Heroes.',
            es: 'Puntuación semanal, Noblesse Gate Pass, Wings of Destiny y el Monument of Heroes.',
          },
        },
      ],
      bannerImage: '/assets/knowledge-banners/sec-oly-noblesse.webp?v=v13',
      title: {
        pt: 'Pontuação, Noblesse Gate Pass & Monument of Heroes',
        en: 'Scoring, Noblesse Gate Pass & Monument of Heroes',
        ru: 'Очки, Noblesse Gate Pass и Monument of Heroes',
        es: 'Puntuación, Noblesse Gate Pass y Monument of Heroes',
      },
      summary: {
        pt: 'Todo competidor começa o mês com 18 pontos e recebe +3 pontos a cada semana (máximo 12 pontos extras por mês). Em vitórias, transfere-se 1/3 (Class-Based) ou 1/5 (Non-Class-Based) dos pontos do jogador com menor pontuação.',
        en: 'Every competitor starts with 18 points and receives +3 weekly points. Wins transfer 1/3 (Class-Based) or 1/5 (Non-Class-Based) of the lower-scoring player’s points.',
        ru: 'Старт — 18 очков + 3 очка каждую неделю. При победе передаётся 1/3 (классовые) или 1/5 (внеклассовые) очков игрока с меньшим счётом.',
        es: 'Cada competidor inicia con 18 puntos y recibe +3 semanales. Al ganar se transfiere 1/3 (clase) o 1/5 (libre) de los puntos del jugador con menor puntaje.',
      },
      tables: [
        {
          id: 'olymp-rewards-table',
          title: { pt: 'Recompensas & NPCs da Olimpíada (C6)', en: 'Olympiad Rewards & NPCs (C6)', ru: 'Награды и NPC Олимпиады (C6)', es: 'Recompensas y NPCs de Olimpiada (C6)' },
          headers: {
            pt: ['Item / Benefício', 'Condição C6', 'NPC / Troca'],
            en: ['Item / Benefit', 'C6 Condition', 'NPC / Exchange'],
            ru: ['Предмет / Бонус', 'Условие C6', 'NPC / Обмен'],
            es: ['Ítem / Beneficio', 'Condición C6', 'NPC / Canje'],
          },
          rows: [
            { iconId: 6651, iconKey: 'etc_nobless_teleport_coupon_i00.png', cells: ['Noblesse Gate Pass', '1.000 Gate Passes por ponto (mín. 9 lutas) · +100.000 bônus Hero', 'Grand Olympiad Manager (Enchants S/A, Secret Books of Giants, BSOE)'] },
            { iconId: 6842, iconKey: 'accessory_hero_cap_i00.png', cells: ['Wings of Destiny Circlet', 'Exclusivo do Hero ativo durante o mês', 'Monument of Heroes (todas as cidades)'] },
            { iconId: 6611, iconKey: 'weapon_the_sword_of_hero_i00.png', cells: ['Infinity Hero Weapon (1 escolha)', 'Não negociável, não encantável, não dropável; dura 1 ciclo', 'Monument of Heroes'] },
            { iconId: 6622, iconKey: 'etc_codex_of_giant_i00.png', cells: ['Secret Book of Giants', 'Comprado com Noblesse Gate Pass para Enchant Skills Lv. 76+', 'Grand Olympiad Manager'] },
          ],
        },
      ],
    },
    {
      id: 'hero-weapons-skills',
      banners: [
        {
          id: 'oly-hero-weapons',
          image: '/assets/knowledge-banners/v15/sec-oly-hero-weapons.webp?v=o16',
          focus: 'center 35%',
          title: { pt: 'Hero Weapons', en: 'Hero Weapons', ru: 'Оружие Героя', es: 'Hero Weapons' },
          description: {
            pt: 'As 11 armas Infinity exclusivas dos Heroes de Aden — poder S-Grade+ com SA embutido.',
            en: 'The 11 Infinity weapons exclusive to the Heroes of Aden — S-Grade+ power with built-in SA.',
            ru: '11 видов оружия Infinity для Героев Адена — сила S-Grade+ со встроенным SA.',
            es: 'Las 11 armas Infinity exclusivas de los Heroes de Aden — poder S-Grade+ con SA integrado.',
          },
        },
        {
          id: 'oly-hero-skills',
          placement: 'before:hero-skills-table',
          image: '/assets/knowledge-banners/v15/sec-oly-hero-skills.webp?v=o16',
          focus: 'center 50%',
          title: { pt: 'Hero Skills', en: 'Hero Skills', ru: 'Умения Героя', es: 'Hero Skills' },
          description: {
            pt: 'As 5 habilidades lendárias concedidas aos Heroes enquanto durar o título.',
            en: 'The 5 legendary skills granted to Heroes for as long as they hold the title.',
            ru: '5 легендарных умений, доступных Героям на время титула.',
            es: 'Las 5 habilidades legendarias otorgadas a los Heroes mientras mantengan el título.',
          },
        },
      ],
      bannerImage: '/assets/knowledge-banners/sec-oly-hero-weapons.webp?v=v13',
      title: {
        pt: 'Armas Infinity (11) & Habilidades de Hero (5)',
        en: 'Infinity Weapons (11) & Hero Skills (5)',
        ru: 'Оружие Infinity (11) и Умения Героя (5)',
        es: 'Armas Infinity (11) y Habilidades de Hero (5)',
      },
      summary: {
        pt: 'O Hero de cada uma das 31 classes de 3ª profissão recebe aura dourada exclusiva, acesso ao canal global Hero Voice (%), Wings of Destiny Circlet, 5 Hero Skills e pode escolher 1 das 11 armas Infinity no Monument of Heroes.',
        en: 'The Hero of each of the 31 3rd-class professions receives the golden Hero aura, global Hero Voice (%) chat, Wings of Destiny Circlet, 5 Hero Skills, and 1 of 11 Infinity weapons.',
        ru: 'Герой каждой из 31 профессий получает ауру, чат Героев (%), диадему, 5 умений и 1 из 11 видов оружия Infinity.',
        es: 'El Hero de cada una de las 31 clases recibe aura dorada, chat Hero (%), Wings of Destiny Circlet, 5 Hero Skills y 1 de las 11 armas Infinity.',
      },
      tables: [
        {
          id: 'hero-weapons-table',
          title: { pt: 'As 11 Armas Infinity (Interlude C6)', en: 'The 11 Infinity Weapons (Interlude C6)', ru: '11 видов оружия Infinity (C6)', es: 'Las 11 Armas Infinity (Interlude C6)' },
          headers: {
            pt: ['Arma Infinity', 'Tipo', 'Efeitos Especiais (C6)'],
            en: ['Infinity Weapon', 'Type', 'Special Effects (C6)'],
            ru: ['Оружие Infinity', 'Тип', 'Особые эффекты (C6)'],
            es: ['Arma Infinity', 'Tipo', 'Efectos Especiales (C6)'],
          },
          rows: [
            { iconId: 6611, iconKey: 'weapon_the_sword_of_hero_i00.png', cells: ['Infinity Blade', 'One-Hand Sword', 'Max HP/MP/CP, Reflect Damage, Chance de Shield/Decrease P.Def'] },
            { iconId: 6612, iconKey: 'weapon_the_two_handed_sword_of_hero_i00.png', cells: ['Infinity Cleaver', 'Two-Hand Sword', 'Max HP/CP, Critical, Reflect Damage'] },
            { iconId: 6613, iconKey: 'weapon_the_axe_of_hero_i00.png', cells: ['Infinity Axe', 'One-Hand Blunt', 'Max HP/CP, Stun on Crit, Reflect Damage'] },
            { iconId: 6614, iconKey: 'weapon_the_mace_of_hero_i00.png', cells: ['Infinity Rod', 'One-Hand Magic Blunt', 'Max MP/CP, Acumen, Chance de Cura no alvo/aliado'] },
            { iconId: 6615, iconKey: 'weapon_the_hammer_of_hero_i00.png', cells: ['Infinity Crusher', 'Two-Hand Blunt', 'Max HP/CP, Atk.Spd, Stun on Crit'] },
            { iconId: 6616, iconKey: 'weapon_the_staff_of_hero_i00.png', cells: ['Infinity Scepter', 'Two-Hand Magic Staff', 'Max MP/CP, M.Atk, Acumen, Restore MP'] },
            { iconId: 6617, iconKey: 'weapon_the_dagger_of_hero_i00.png', cells: ['Infinity Stinger', 'Dagger', 'Max MP/CP, Atk.Spd, Silent Move/Bleed on Crit'] },
            { iconId: 6618, iconKey: 'weapon_the_fist_of_hero_i00.png', cells: ['Infinity Fang', 'Dual Fist', 'Max HP/MP/CP, Evasion, Stun on Crit'] },
            { iconId: 6619, iconKey: 'weapon_the_bow_of_hero_i00.png', cells: ['Infinity Bow', 'Bow', 'Max MP/CP, Cheap Shot, Slow on Crit'] },
            { iconId: 6620, iconKey: 'weapon_the_dualsword_of_hero_i00.png', cells: ['Infinity Wing', 'Dual Sword', 'Max HP/MP/CP, Critical, Silence on Crit'] },
            { iconId: 6621, iconKey: 'weapon_the_pole_of_hero_i00.png', cells: ['Infinity Spear', 'Polearm', 'Max HP/CP, Atk.Spd, Cancel Buffs on Crit'] },
          ],
        },
        {
          id: 'hero-skills-table',
          title: { pt: 'As 5 Habilidades Exclusivas de Hero (C6)', en: 'The 5 Exclusive Hero Skills (C6)', ru: '5 Умений Героя (C6)', es: 'Las 5 Habilidades Exclusivas de Hero (C6)' },
          headers: {
            pt: ['Hero Skill', 'Tipo', 'Efeito Principal (Interlude C6)'],
            en: ['Hero Skill', 'Type', 'Main Effect (Interlude C6)'],
            ru: ['Умение Героя', 'Тип', 'Основной эффект (C6)'],
            es: ['Hero Skill', 'Tipo', 'Efecto Principal (C6)'],
          },
          rows: [
            { iconId: 6842, iconKey: 'skill0395.png', cells: ['Heroic Miracle', 'Self Buff', '+5.400 P.Def, +4.050 M.Def, +5 Speed e resistência a Cancel por 30s'] },
            { iconId: 6842, iconKey: 'skill0396.png', cells: ['Heroic Berserker', 'Self Buff', '+500 P.Atk, +500 M.Atk, +100 Atk/Cast Spd, +20 Speed, imunidade a debuffs (reduz defesas)'] },
            { iconId: 6842, iconKey: 'skill1374.png', cells: ['Heroic Valor', 'Clan Buff', 'Aumenta P.Atk (+250), P.Def (+500) e resistência a Cancel para todos os membros do Clã'] },
            { iconId: 6842, iconKey: 'skill1375.png', cells: ['Heroic Grandeur', 'AoE Debuff', 'Reduz P.Def/M.Def/Evasion e aplica Silence (físico e mágico) em inimigos próximos'] },
            { iconId: 6842, iconKey: 'skill1376.png', cells: ['Heroic Dread', 'AoE Fear', 'Aplica Fear em massa fazendo inimigos próximos fugirem com velocidade aumentada'] },
          ],
        },
      ],
    },
  ],
  relatedLinks: [
    { label: { pt: 'Quests de Noblesse', en: 'Noblesse Quests', ru: 'Квесты на Noblesse', es: 'Quests de Noblesse' }, desc: { pt: 'Possessor of a Precious Soul 1–4 + Barakiel', en: 'Possessor of a Precious Soul 1–4 + Barakiel', ru: 'Possessor of a Precious Soul 1–4 + Barakiel', es: 'Possessor of a Precious Soul 1–4 + Barakiel' }, route: '/quests?category=noblesse', iconId: 7694, iconKey: 'accessory_noblesse_tiara_i00.png' },
    { label: { pt: 'Quests de 3ª Profissão', en: '3rd Class Quests', ru: 'Квесты на 3-ю профу', es: 'Quests de 3ª Profesión' }, desc: { pt: 'Todas as 31 sagas de nível 76', en: 'All 31 Level 76 class sagas', ru: 'Все 31 квест 76 уровня', es: 'Todas las 31 sagas de nivel 76' }, route: '/quests?category=class-3', iconId: 5011, iconKey: 'etc_star_of_destiny_i00.png' },
    { label: { pt: 'SA-Buffs para Olimpíada', en: 'Olympiad SA-Buff Weapons', ru: 'SA-баффы для Олимпиады', es: 'Armas SA-Buff para Olimpiada' }, desc: { pt: 'Mental Shield, Blessed Body, Focus & Regeneration', en: 'Mental Shield, Blessed Body, Focus & Regen', ru: 'Mental Shield, Blessed Body, Focus', es: 'Mental Shield, Blessed Body y Focus' }, route: '/mechanics/olymp-sa-buff', iconId: 5908, iconKey: 'etc_crystal_red_i00.png' },
    { label: { pt: 'Guia Hero Weapons & Skills', en: 'Hero Weapons & Skills Guide', ru: 'Гайд по Hero оружию и скиллам', es: 'Guía Hero Weapons y Skills' }, desc: { pt: 'Artigos editoriais em Mecânicas', en: 'Editorial articles in Mechanics', ru: 'Статьи в разделе Механики', es: 'Artículos editoriales en Mecánicas' }, route: '/mechanics/hero-weapons', iconId: 6611, iconKey: 'weapon_the_sword_of_hero_i00.png' },
  ],
  sourceNote: {
    pt: 'Dados verificados exclusivamente para Lineage II Interlude C6 (Grand Olympiad, Noblesse, Infinity Weapons e Hero Skills).',
    en: 'Data verified exclusively for Lineage II Interlude C6 (Grand Olympiad, Noblesse, Infinity Weapons, and Hero Skills).',
    ru: 'Данные проверены исключительно для Lineage II Interlude C6.',
    es: 'Datos verificados exclusivamente para Lineage II Interlude C6.',
  },
}
