import type { AssetEntityKind } from '../lib/assetEngine'

/**
 * KAOS Semantic Visual Engine — Camada Editorial do Portal + Wiki (Interlude C6).
 * Regras permanentes:
 * - Cada ícone/imagem representa uma entidade REAL e verificável do Lineage II Interlude C6.
 * - Zero itens aleatórios, zero mistura de Armor Sets, zero livros/armas aleatórias para Skills,
 *   zero equipamentos desconectados para o Simulador, zero mobs errados (ex.: #20088 em Noblesse),
 *   zero arte genérica de fantasia onde existem recursos originais autorizados.
 * - Toda resolução passa pelo Original Assets Engine (`ItemIcon` / `resolveEntityAsset`).
 */

export interface SemanticVisualEntity {
  entityKind: AssetEntityKind
  canonicalId: number | string
  iconKey?: string
  label: string
}

export interface PortalCardSemanticVisual {
  art: string
  artPosition?: string
  entities?: SemanticVisualEntity[]
}

export const PORTAL_SEMANTIC_MEDIA: Record<string, PortalCardSemanticVisual> = {
  // Quests: capa temática (personagem interagindo com NPC) + entidades C6 preservadas para a Wiki
  quests: {
    art: '/assets/portal-covers/cover-quests.webp?v=v13',
    artPosition: 'center 20%',
    entities: [
      { entityKind: 'item', canonicalId: 4639, iconKey: 'etc_crystal_red_i00', label: 'Red Soul Crystal - Stage 10 (#350)' },
      { entityKind: 'item', canonicalId: 5011, iconKey: 'etc_badge_gold_i00', label: 'Star of Destiny (#234)' },
      { entityKind: 'item', canonicalId: 3874, iconKey: 'etc_paper_white_i00', label: 'Alliance Manifesto (#501)' },
      { entityKind: 'item', canonicalId: 7678, iconKey: 'etc_letter_envelope_i00', label: "Caradine's Letter (#241)" },
      { entityKind: 'item', canonicalId: 7694, iconKey: 'accessory_noblesse_tiara_i00', label: 'Noblesse Tiara (#247)' },
    ],
  },

  // Monstros: capa temática (criaturas originais do Interlude) + retratos preservados para a Wiki
  monsters: {
    art: '/assets/portal-covers/cover-monsters.webp?v=v13',
    artPosition: 'center 32%',
    entities: [
      { entityKind: 'monster', canonicalId: 22111, label: 'Spiked Stakato Sorcerer (Nv.75)' },
      { entityKind: 'monster', canonicalId: 20674, label: 'Doom Knight (Nv.65)' },
      { entityKind: 'monster', canonicalId: 22098, label: 'Frost Yeti (Nv.63)' },
      { entityKind: 'monster', canonicalId: 20668, label: 'Grave Guard (Nv.54)' },
    ],
  },

  // Armor Sets: capa temática (personagens vestindo conjuntos completos) + conjunto C6 coerente para a Wiki
  sets: {
    art: '/assets/portal-covers/cover-sets.webp?v=v13',
    artPosition: 'center 18%',
    entities: [
      { entityKind: 'armor-piece', canonicalId: 6378, iconKey: 'armor_helmet_i00', label: 'Imperial Crusader Helmet' },
      { entityKind: 'armor-piece', canonicalId: 6373, iconKey: 'armor_t88_u_i00', label: 'Imperial Crusader Breastplate' },
      { entityKind: 'armor-piece', canonicalId: 6374, iconKey: 'armor_t88_l_i00', label: 'Imperial Crusader Gaiters' },
      { entityKind: 'armor-piece', canonicalId: 6375, iconKey: 'armor_t88_g_i00', label: 'Imperial Crusader Gauntlets' },
      { entityKind: 'armor-piece', canonicalId: 6376, iconKey: 'armor_t88_b_i00', label: 'Imperial Crusader Boots' },
      { entityKind: 'armor-piece', canonicalId: 6377, iconKey: 'shield_imperial_crusader_shield_i00', label: 'Imperial Crusader Shield' },
    ],
  },

  // Game Mechanics: capa temática (cena de combate ou aprimoramento) + entidades preservadas para a Wiki
  mechanics: {
    art: '/assets/portal-covers/cover-mechanics.webp?v=v13',
    artPosition: 'center 52%',
    entities: [
      { entityKind: 'item', canonicalId: 959, iconKey: 'etc_scroll_of_enchant_weapon_i05', label: 'Scroll: Enchant Weapon (S)' },
      { entityKind: 'item', canonicalId: 960, iconKey: 'etc_scroll_of_enchant_armor_i05', label: 'Scroll: Enchant Armor (S)' },
      { entityKind: 'item', canonicalId: 8762, iconKey: 'etc_mineral_unique_i03', label: 'Top-Grade Life Stone: lv.76' },
      { entityKind: 'item', canonicalId: 4481, iconKey: 'etc_str_hena_i01', label: 'Greater Dye of STR' },
      { entityKind: 'item', canonicalId: 1467, iconKey: 'etc_spirit_bullet_gold_i00', label: 'Soulshot: S-grade' },
    ],
  },

  // Items: capa temática (exposição de equipamentos originais) + representantes preservados para a Wiki
  items: {
    art: '/assets/portal-covers/cover-items.webp?v=v13',
    artPosition: 'center 24%',
    entities: [
      { entityKind: 'item', canonicalId: 6579, iconKey: 'weapon_arcana_mace_i00', label: 'Arcana Mace (Arma S)' },
      { entityKind: 'item', canonicalId: 6379, iconKey: 'armor_t89_ul_i00', label: 'Draconic Leather Armor (Armadura S)' },
      { entityKind: 'item', canonicalId: 6660, iconKey: 'accessory_ring_of_queen_ant_i00', label: 'Ring of Queen Ant (Joia Épica)' },
      { entityKind: 'item', canonicalId: 57, iconKey: 'etc_adena_i00', label: 'Adena (Moeda)' },
      { entityKind: 'item', canonicalId: 1462, iconKey: 'etc_crystal_gold_i00', label: 'Crystal: S Grade (Material)' },
    ],
  },

  // Skills & Classes: capa temática (personagens utilizando habilidades) + skills preservadas para a Wiki
  professions: {
    art: '/assets/portal-covers/cover-skills.webp?v=v13',
    artPosition: 'center 18%',
    entities: [
      { entityKind: 'skill', canonicalId: 28, iconKey: 'skill0028', label: 'Aggression (Tank)' },
      { entityKind: 'skill', canonicalId: 1085, iconKey: 'skill1085', label: 'Acumen (Buffer/Mystic)' },
      { entityKind: 'skill', canonicalId: 1, iconKey: 'skill0001', label: 'Triple Slash (Fighter)' },
      { entityKind: 'skill', canonicalId: 239, iconKey: 'skill0239', label: 'Expertise S (Passiva)' },
      { entityKind: 'skill', canonicalId: 1323, iconKey: 'skill1323', label: 'Noblesse Blessing (Endgame)' },
    ],
  },

  // Craft Workshop: capa temática (Warsmith trabalhando na forja) + cadeia preservada para a Wiki
  workshop: {
    art: '/assets/portal-covers/cover-workshop.webp?v=v13',
    artPosition: 'center 24%',
    entities: [
      { entityKind: 'skill', canonicalId: 172, iconKey: 'skill0172', label: 'Create Item (Warsmith)' },
      { entityKind: 'recipe', canonicalId: 6899, iconKey: 'etc_recipe_black_i00', label: 'Recipe: Arcana Mace (60%)' },
      { entityKind: 'item', canonicalId: 6697, iconKey: 'etc_squares_gray_i00', label: 'Arcana Mace Head' },
      { entityKind: 'item', canonicalId: 1890, iconKey: 'etc_lump_white_i00', label: 'Mithril Alloy' },
      { entityKind: 'item', canonicalId: 6579, iconKey: 'weapon_arcana_mace_i00', label: 'Arcana Mace' },
    ],
  },

  // Character Simulator: capa temática (personagem equipado e janela de atributos)
  simulator: {
    art: '/assets/portal-covers/cover-simulator.webp?v=v13',
    artPosition: 'center 16%',
    entities: [
      { entityKind: 'item', canonicalId: 6579, iconKey: 'weapon_arcana_mace_i00', label: 'Arcana Mace (S)' },
      { entityKind: 'armor-piece', canonicalId: 6383, iconKey: 'armor_t90_ul_i00', label: 'Major Arcana Robe (S)' },
      { entityKind: 'item', canonicalId: 6659, iconKey: 'accessory_earring_of_zaken_i00', label: "Zaken's Earring" },
      { entityKind: 'item', canonicalId: 959, iconKey: 'etc_scroll_of_enchant_weapon_i05', label: 'Scroll: Enchant Weapon (S)' },
      { entityKind: 'skill', canonicalId: 1085, iconKey: 'skill1085', label: 'Acumen (Buff)' },
    ],
  },

  // Subclass: capa temática (Cabrio e Tower of Insolence) + marcos preservados para a Wiki
  subclass: {
    art: '/assets/portal-covers/cover-subclass.webp?v=v13',
    artPosition: 'center 22%',
    entities: [
      { entityKind: 'item', canonicalId: 4666, iconKey: 'etc_bead_white_i00', label: "Reiria's Soul Orb (Cabrio)" },
      { entityKind: 'item', canonicalId: 4667, iconKey: 'etc_imperial_scepter_i02', label: "Kernon's Infernium Scepter (ToI 8F)" },
      { entityKind: 'item', canonicalId: 4673, iconKey: 'weapon_knife_i01', label: 'Red Pipette Knife (Baium)' },
      { entityKind: 'item', canonicalId: 5011, iconKey: 'etc_badge_gold_i00', label: "Star of Destiny (Fate's Whisper)" },
      { entityKind: 'item', canonicalId: 6319, iconKey: 'etc_lesser_potion_yellow_i00', label: "Mimir's Elixir" },
    ],
  },

  // Noblesse: capa temática (Barakiel e Valley of Saints) + elementos preservados para a Wiki
  noblesse: {
    art: '/assets/portal-covers/cover-noblesse.webp?v=v13',
    artPosition: 'center 20%',
    entities: [
      { entityKind: 'item', canonicalId: 7678, iconKey: 'etc_letter_envelope_i00', label: "Caradine's Letter" },
      { entityKind: 'item', canonicalId: 7591, iconKey: 'accessary_elven_ring_i00', label: 'Ring of Goddess: Waterbinder' },
      { entityKind: 'item', canonicalId: 7593, iconKey: 'weapon_sprites_staff_i00', label: 'Staff of Goddess: Rain Song (Barakiel)' },
      { entityKind: 'item', canonicalId: 7694, iconKey: 'accessory_noblesse_tiara_i00', label: 'Noblesse Tiara' },
      { entityKind: 'skill', canonicalId: 1323, iconKey: 'skill1323', label: 'Noblesse Blessing' },
    ],
  },

  // World Map: mapa calibrado oficial de Aden Interlude C6 (PRESERVADO)
  map: {
    art: '/assets/maps/aden-interlude.jpg',
    artPosition: 'center 50%',
  },

  // Servidores / Comunidade: capa temática (comunidade reunida em Giran)
  servers: {
    art: '/assets/portal-covers/cover-servers.webp?v=v13',
    artPosition: 'center 22%',
    entities: [
      { entityKind: 'skill', canonicalId: 391, iconKey: 'skill0391', label: 'Clan Imperium' },
      { entityKind: 'item', canonicalId: 3874, iconKey: 'etc_paper_white_i00', label: 'Alliance Manifesto' },
      { entityKind: 'item', canonicalId: 57, iconKey: 'etc_adena_i00', label: 'Adena' },
      { entityKind: 'item', canonicalId: 7694, iconKey: 'accessory_noblesse_tiara_i00', label: 'Noblesse Tiara' },
    ],
  },
}

export function getQuestSemanticEntities(questId: number, family: string): SemanticVisualEntity[] {
  if ([241, 242, 246, 247].includes(questId)) return PORTAL_SEMANTIC_MEDIA.noblesse.entities ?? []
  if ([234, 235].includes(questId)) return PORTAL_SEMANTIC_MEDIA.subclass.entities ?? []
  if (questId === 350) {
    return [
      { entityKind: 'item', canonicalId: 4639, iconKey: 'etc_crystal_red_i00', label: 'Red Soul Crystal - Stage 10' },
      { entityKind: 'item', canonicalId: 6579, iconKey: 'weapon_arcana_mace_i00', label: 'Arma SA (Arcana Mace)' },
      { entityKind: 'skill', canonicalId: 1085, iconKey: 'skill1085', label: 'Acumen (SA Mágica)' },
    ]
  }
  if (family === 'clan') {
    return [
      { entityKind: 'skill', canonicalId: 391, iconKey: 'skill0391', label: 'Clan Imperium' },
      { entityKind: 'item', canonicalId: 3874, iconKey: 'etc_paper_white_i00', label: 'Alliance Manifesto' },
    ]
  }
  if (family === 'class') return PORTAL_SEMANTIC_MEDIA.professions.entities ?? []
  if (family === 'equipment') return PORTAL_SEMANTIC_MEDIA.workshop.entities ?? []
  return PORTAL_SEMANTIC_MEDIA.quests.entities ?? []
}

export function getMechanicsSemanticEntities(topic: string): SemanticVisualEntity[] {
  const t = topic.toLowerCase()
  if (t.includes('enchant') || t.includes('encant')) {
    return [
      { entityKind: 'item', canonicalId: 959, iconKey: 'etc_scroll_of_enchant_weapon_i05', label: 'Scroll: Enchant Weapon (S)' },
      { entityKind: 'item', canonicalId: 960, iconKey: 'etc_scroll_of_enchant_armor_i05', label: 'Scroll: Enchant Armor (S)' },
    ]
  }
  if (t.includes('augment') || t.includes('life stone')) {
    return [
      { entityKind: 'item', canonicalId: 8762, iconKey: 'etc_mineral_unique_i03', label: 'Top-Grade Life Stone: lv.76' },
      { entityKind: 'item', canonicalId: 6579, iconKey: 'weapon_arcana_mace_i00', label: 'Arma S-Grade' },
    ]
  }
  if (t.includes('dye') || t.includes('henna') || t.includes('tattoo')) {
    return [{ entityKind: 'item', canonicalId: 4481, iconKey: 'etc_str_hena_i01', label: 'Greater Dye of STR' }]
  }
  if (t.includes('craft') || t.includes('recipe')) {
    return PORTAL_SEMANTIC_MEDIA.workshop.entities ?? []
  }
  return PORTAL_SEMANTIC_MEDIA.mechanics.entities ?? []
}
