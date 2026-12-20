import { ENCYCLOPEDIA_NAV_ROWS } from '../encyclopedia/encyclopediaTypes'
import type { ShortLang } from '../../lib/heroAndPortalI18n'

type Text = Record<ShortLang, string>
const l = (pt: string, en: string, ru: string, es: string): Text => ({ pt, en, ru, es })
const fixed = (name: string) => l(name, name, name, name)
export const brand: { logo?: string; video?: string; poster?: string; hero: string } = {
  logo: '/assets/brand/png/kaos-logo-full-gold-on-black-512.png',
  video: '/assets/media/kaos-wiki-portal-trailer.mp4',
  poster: '/assets/media/kaos-wiki-portal-poster.jpg',
  hero: '/assets/hero-banners/hero-skills-ivory-c6.webp',
}
export const copy = {
  intro: l('Guias, mapas e ferramentas para planejar sua jornada em Aden.', 'Guides, maps and tools to plan your journey through Aden.', 'Гайды, карты и инструменты для путешествия по Адену.', 'Guías, mapas y herramientas para planear tu viaje por Aden.'),
  search: l('Busque itens, monstros, quests ou skills…','Search items, monsters, quests or skills…','Поиск предметов, монстров, квестов или умений…','Busca objetos, monstruos, misiones o habilidades…'),
  go: l('Buscar', 'Search', 'Найти', 'Buscar'),
  all: l('Ver todos os resultados','View all results','Все результаты','Ver todos los resultados'),
  video: l('Assistir à apresentação','Watch the introduction','Смотреть презентацию','Ver la presentación'),
  tools: l('Ferramentas do jogador','Player tools','Инструменты игрока','Herramientas del jugador'),
  more: l('Mais ferramentas','More tools','Ещё инструменты','Más herramientas'),
  open: l('Abrir ferramenta','Open tool','Открыть инструмент','Abrir herramienta'),
  preview: l('Captura em português', 'Screenshot in Portuguese', 'Снимок на португальском языке', 'Captura en portugués'),
  zoom: l('Ampliar prévia','Enlarge preview','Увеличить снимок','Ampliar vista'),
  close: l('Fechar','Close','Закрыть','Cerrar'),
  knowledge: l('Enciclopédia Interlude C6','Interlude C6 encyclopedia','Энциклопедия Interlude C6','Enciclopedia Interlude C6'),
  world: l('Explore o mundo de Aden','Explore the world of Aden','Исследуйте мир Адена','Explora el mundo de Aden'),
  city: l('Cidade','Town','Город','Ciudad'),
  zone: l('Região de caça','Hunting ground','Зона охоты','Zona de caza'),
  dungeon: l('Masmorra','Dungeon','Подземелье','Mazmorra'),
  locate: l('Localizar no mapa','Locate on map','Показать на карте','Localizar en el mapa'),
  clan: l('Comunidade e Clan Tools','Community and Clan Tools','Сообщество и кланы','Comunidad y Clan Tools'),
  team: l('Organize seus personagens e sua party. Entre com sua conta para acessar a área privada do clã.','Organize your characters and party. Sign in to enter the private clan area.','Управляйте персонажами и группой. Войдите в аккаунт для доступа в закрытый раздел клана.','Organiza tus personajes y tu grupo. Inicia sesión para entrar al área privada del clan.'),
  news: l('Notícias e atualizações','News and updates','Новости и обновления','Noticias y actualizaciones'),
  original: l('Portal original','Original portal','Исходный портал','Portal original'),
}
export const icon = (id: string) => id.startsWith('/') ? id : '/assets/l2-icons/' + id + '_i00.png'
const tool = (id:string, name:string, symbol:string, description:Text) => ({
  id, name, symbol, description, href:'/'+id, image:'/assets/portal2/'+id+'.jpg',
})
export const tools = [
  tool('simulator','Character Simulator','armor_t88_u',l('Monte sua build e compare o efeito de equipamentos, dyes e buffs nos atributos de combate.','Build your character and compare how gear, dyes and buffs affect combat stats.','Соберите билд и сравните влияние экипировки, красок и бафов на боевые характеристики.','Crea tu build y compara cómo el equipo, los tintes y los buffs afectan tus atributos de combate.')),
  tool('workshop','Craft Workshop','etc_oriharukon',l('Combine receitas, desconte seu estoque e descubra quais materiais ainda precisa reunir.','Combine recipes, deduct your stock and see which materials you still need.','Объединяйте рецепты и учитывайте запасы, чтобы узнать, каких материалов не хватает.','Combina recetas, descuenta tus reservas y descubre qué materiales te faltan.')),
  tool('side','Recipes Crafter','etc_recipe_yellow',l('Marque as receitas coletadas e veja no mapa onde conseguir as próximas por drop ou spoil.','Check off recipes and locate your next drop or spoil on the map.','Отмечайте собранные рецепты и находите на карте источники дропа и спойла.','Marca las recetas obtenidas y localiza las siguientes en el mapa por drop o spoil.')),
  tool('farm','Smart Farm','weapon_draconic_bow',l('Escolha seu nível e compare locais de caça por experiência, adena e recompensas.','Select your level and compare hunting spots by XP, adena and rewards.','Укажите уровень и сравните зоны охоты по опыту, адене и наградам.','Elige tu nivel y compara zonas de caza por experiencia, adena y recompensas.')),
  tool('teleport-cost','Teleport Cost Planner','etc_map_ivory',l('Compare o custo e o número de saltos entre Gatekeepers.','Compare costs and hops between Gatekeepers.','Сравните стоимость и количество телепортов.','Compara costes y saltos entre Gatekeepers.')),
  tool('craft','Craft & Planners','etc_crystal_blue',l('Calcule shots e cristais e planeje a evolução de Soul Crystals.','Calculate shots and crystals and plan Soul Crystal upgrades.','Рассчитайте заряды и кристаллы, спланируйте прокачку кристаллов души.','Calcula cargas y cristales y planifica tus Soul Crystals.')),
  tool('augmentation','Augmentation','etc_gem_blue',l('Consulte as Life Stones, os custos e as habilidades de aumento.','Check Life Stones, costs and augmentation skills.','Изучите камни жизни, расходы и умения аугментации.','Consulta Life Stones, costes y habilidades de aumento.')),
  tool('mob-comparator','Mob Comparator','weapon_soul_separator',l('Compare monstros por XP, SP, drop e spoil.','Compare XP, SP, drops and spoil across monsters.','Сравните опыт, SP, дроп и спойл монстров.','Compara monstruos por XP, SP, drop y spoil.')),
  tool('tier-list','Class Tier List','etc_scroll_of_enchant_weapon',l('Organize as classes no seu próprio ranking.','Create your own class ranking.','Составьте свой рейтинг классов.','Crea tu propia clasificación de clases.')),
  tool('xp-curve','XP Curve','etc_crystal_ball_gold',l('Calcule a experiência que falta até o nível desejado.','Calculate the XP needed for your target level.','Рассчитайте опыт до нужного уровня.','Calcula la experiencia necesaria para tu nivel objetivo.')),
  tool('msg-editor','SystemMsg Studio','etc_letter_white',l('Consulte a biblioteca e edite mensagens do sistema.','Browse and edit system messages.','Просматривайте и редактируйте системные сообщения.','Consulta y edita mensajes del sistema.')),
  tool('graph','Knowledge Graph','etc_crystal_ball_blue',l('Explore conexões entre itens, monstros e receitas.','Explore links between items, monsters and recipes.','Изучайте связи между предметами, монстрами и рецептами.','Explora relaciones entre objetos, monstruos y recetas.')),
  tool('map','Aden Map','etc_map_yellow',l('Explore cidades e masmorras e alterne as camadas do mapa.','Explore towns and dungeons with map layers.','Изучайте города и подземелья на слоях карты.','Explora ciudades y mazmorras con las capas del mapa.')),
]
const link = (href:string, label:Text, symbol?:string) => ({href,label,symbol})
const category = (id:string) => link('/encyclopedia/'+id, ENCYCLOPEDIA_NAV_ROWS.flatMap(row=>row.selectors).find(s=>s.id===id)!.label)
const quest = (key:string,title:Text) => link('/quests?category='+key,title)
const map = link('/map',l('Mapa de Aden','Aden map','Карта Адена','Mapa de Aden'),'etc_map_ivory')
const quests = link('/quests',l('Quests','Quests','Квесты','Misiones'),'/assets/quests/quest-scroll.png')
const classes = link('/skills',l('Raças e classes','Races & classes','Расы и классы','Razas y clases'), 'etc_spellbook_blue')
const sets = link('/sets',fixed('Armor Sets'),'armor_t88_u')
export const quick = [quests,classes,sets,map]
export const knowledge = [
  {title:l('Equipamentos e itens','Equipment and items','Экипировка и предметы','Equipo y objetos'), art:'encyclopedia-items',symbol:'weapon_arcana_mace',links:[
    category('weapons'),category('armors'),sets,category('jewels'),category('materials'),category('recipes'),link('/encyclopedia/trades',l('Trocas','Trades','Обмен','Intercambios')),link('/luxury',fixed('Luxury Shop')),link('/special-abilities',fixed('Special Abilities')),category('others')]},
  {title:l('Personagens e evolução','Character progression','Развитие персонажа','Personajes y progreso'),art:'sets',symbol:'etc_spellbook_blue',links:[
    classes,link('/skills?view=skills',l('Skills','Skills','Умения','Habilidades')),quest('class-1',l('1ª profissão','First class transfer','Первая профессия','Primera profesión')),quest('class-2',l('2ª profissão','Second class transfer','Вторая профессия','Segunda profesión')),quest('class-3',l('3ª profissão','Third class transfer','Третья профессия','Tercera profesión')),quest('subclass',fixed('Subclass')),quest('noblesse',fixed('Noblesse'))]},
  {title:l('Quests e aventuras','Quests and adventures','Квесты и приключения','Misiones y aventuras'),art:'quests',symbol:'/assets/quests/quest-scroll.png',links:[
    quests,quest('repeatable',l('Repetíveis','Repeatable','Повторяемые','Repetibles')),quest('access',l('Acesso a áreas','Area access','Доступ в зоны','Acceso a zonas')),quest('recipes',l('Receitas','Recipes','Рецепты','Recetas')),quest('fishing',l('Pesca','Fishing','Рыбалка','Pesca')),quest('clan',l('Clã','Clan','Клан','Clan')),link('/encyclopedia/npcs-all',fixed('NPCs'))]},
  {title:l('Bestiário','Bestiary','Бестиарий','Bestiario'),art:'encyclopedia-bestiary',symbol:'/assets/npcs/bestiary-category-monster.webp',links:[
    link('/monsters',l('Monstros','Monsters','Монстры','Monstruos')),link('/mob-comparator',fixed('Drop & Spoil')),category('raid-bosses'),category('grand-bosses'),link('/farm',fixed('Smart Farm'))]},
  {title:l('Conhecimento','Knowledge','База знаний','Conocimiento'),art:'mechanics',symbol:'etc_spellbook_red',links:[
    link('/mechanics',l('Mecânicas e guias','Mechanics and guides','Механики и гайды','Mecánicas y guías')),link('/mechanics/curse-death-link-formulas',l('Fórmulas de Curse Death Link','Curse Death Link formulas','Формулы Curse Death Link','Fórmulas de Curse Death Link')),link('/xp-curve',l('Calculadora de XP','XP calculator','Калькулятор опыта','Calculadora de XP')),link('/craft/shots',fixed('Shots')),link('/craft/soul-crystal',fixed('Soul Crystals')),link('/graph',fixed('Knowledge Graph'))]},
]
export const places = [
  {name:'Giran',scene:'giran-castle-town',kind:copy.city,href:'/map/town-of-giran'},
  {name:'Elven Village',scene:'elven-village',kind:copy.city,href:'/map/elven-village'},
  {name:'Death Pass',scene:'death-pass',kind:copy.zone,href:'/map/death-pass'},
  {name:'Cruma Tower',scene:'cruma-tower',kind:copy.dungeon,href:'/map/cruma-tower'},
  {name:'The Ant Nest',scene:'the-ant-nest',kind:copy.dungeon,href:'/map/the-ant-nest'},
]
export const travel = [map, link('/farm',fixed('Smart Farm')),link('/teleport-cost',l('Teletransportes','Teleports','Телепорты','Teletransportes'))]
export const community = [link('/companion',fixed('Player Hub & CP')),link('/clan',fixed('Clan Tools & Discord')),link('/servers',l('Servidores','Servers','Серверы','Servidores'))]
export const articles = [
  {href:'/community/news', art:'community',title:l('Notícias e anúncios','News and announcements','Новости и объявления','Noticias y anuncios')},
  {href:'/community/patch-note', art:'workshop',title:l('Notas de atualização','Patch notes','Список изменений','Notas de actualización')},
  {href:'/community', art:'companion',title:l('Publicações e contribuições','Posts and contributions','Публикации сообщества','Publicaciones y contribuciones')},
]

