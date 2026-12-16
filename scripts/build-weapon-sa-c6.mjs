import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'

const ROOT = path.resolve(import.meta.dirname, '..')
const DB_PATH = path.join(ROOT, 'database', 'kaos-atlas.sqlite')
const ITEMS_CACHE_PATH = path.join(ROOT, 'data-engine', 'cache', 'l2api', 'interlude', 'items.json')
const SKILLS_CACHE_PATH = path.join(ROOT, 'data-engine', 'cache', 'l2api', 'interlude', 'skills.json')
const VERIFIED_SA_MAP_PATH = path.join(ROOT, 'data-engine', 'sources', 'weapon-sa-c6-map.json')
const OUT_PATH = path.join(ROOT, 'src', 'data', 'weapon-sa-c6.json')

// Referência factual Interlude C6: fallbacks de efeito e ícone de skill verificado no disco.
// A cor do Soul Crystal (Red/Green/Blue) e o Stage (5-13) são POR ARMA e resolvidos via weapon-sa-c6-map.json.
const SA_CATALOG = {
  Acumen: { color: 'Red', short: 'Casting Spd. +15%', skillIcon: 'skill1085.png', effect: 'Aumenta Casting Spd. em +15%.' },
  Empower: { color: 'Green', short: 'M. Atk. +', skillIcon: 'skill0378.png', effect: 'Aumenta M. Atk. da arma conforme grade/nível.' },
  'Mana Up': { color: 'Blue', short: 'Max MP +30%', skillIcon: 'skill0213.png', effect: 'Aumenta Max MP em +30%.' },
  Conversion: { color: 'Blue', short: 'Max MP +60% · HP -40%', skillIcon: 'skill1048.png', effect: 'Aumenta Max MP em +60% e reduz Max HP em -40%.' },
  'Magic Power': { color: 'Red', short: 'M. Atk. + · MP Cost +15%', skillIcon: 'skill1303.png', effect: 'Aumenta M. Atk. significativamente com +15% de consumo de MP.' },
  'Magic Mental Shield': { color: 'Blue', short: 'Proc: Mental Shield (buff)', skillIcon: 'skill1035.png', effect: 'Chance de aplicar Mental Shield ao lançar magias benéficas.' },
  'Magic Hold': { color: 'Green', short: 'Proc: Dryad Root (magia)', skillIcon: 'skill4047.png', effect: 'Chance de aplicar Dryad Root (Hold) ao lançar magias ofensivas.' },
  'Magic Silence': { color: 'Red', short: 'Proc: Silence (magia)', skillIcon: 'skill0437.png', effect: 'Chance de aplicar Silence ao lançar magias ofensivas.' },
  'Magic Regeneration': { color: 'Green', short: 'Proc: HP Regen (buff)', skillIcon: 'skill1044.png', effect: 'Chance de aplicar Regeneration ao lançar magias benéficas.' },
  'Magic Focus': { color: 'Blue', short: 'Proc: Focus (buff)', skillIcon: 'skill0137.png', effect: 'Chance de aplicar Focus ao lançar magias benéficas.' },
  'Magic Bless the Body': { color: 'Blue', short: 'Proc: Blessed Body (buff)', skillIcon: 'skill1045.png', effect: 'Chance de aplicar Blessed Body ao lançar magias benéficas.' },
  'Blessed Body': { color: 'Blue', short: 'Proc: Blessed Body (buff)', skillIcon: 'skill1045.png', effect: 'Chance de aplicar Blessed Body ao lançar magias benéficas.' },
  'Bodily Blessing': { color: 'Blue', short: 'Proc: Blessed Body (buff)', skillIcon: 'skill1045.png', effect: 'Chance de aplicar Blessed Body ao lançar magias benéficas.' },
  'Magic Poison': { color: 'Green', short: 'Proc: Poison (magia)', skillIcon: 'skill4035.png', effect: 'Chance de aplicar Poison ao lançar magias ofensivas.' },
  'Magic Weakness': { color: 'Red', short: 'Proc: Weakness (magia)', skillIcon: 'skill0087.png', effect: 'Chance de aplicar Curse Weakness ao lançar magias ofensivas.' },
  'Magic Chaos': { color: 'Blue', short: 'Proc: Curse Chaos (magia)', skillIcon: 'skill0087.png', effect: 'Chance de aplicar Curse of Chaos ao lançar magias ofensivas.' },
  'Magic Paralyze': { color: 'Blue', short: 'Proc: Paralyze (magia)', skillIcon: 'skill4047.png', effect: 'Chance de paralisar o alvo ao lançar magias ofensivas.' },
  'Magic Shield': { color: 'Blue', short: 'Proc: Mental Shield (buff)', skillIcon: 'skill1040.png', effect: 'Chance de aplicar Shield/Mental Shield ao lançar magias benéficas.' },
  'Magic Damage': { color: 'Red', short: 'Proc: Dano mágico extra', skillIcon: 'skill1303.png', effect: 'Chance de causar dano mágico adicional em magias ofensivas.' },
  Focus: { color: 'Green', short: 'Critical Rate +', skillIcon: 'skill0137.png', effect: 'Aumenta taxa de Critical (Critical Rate) da arma.' },
  'P.Focus': { color: 'Green', short: 'Critical Rate +', skillIcon: 'skill0137.png', effect: 'Aumenta taxa de Critical (Critical Rate) da arma.' },
  Haste: { color: 'Red', short: 'Atk. Spd. +7%', skillIcon: 'skill1086.png', effect: 'Aumenta Atk. Spd. em combate físico.' },
  Health: { color: 'Green', short: 'Max HP +25%', skillIcon: 'skill0329.png', effect: 'Aumenta Max HP em +25%.' },
  'Robust Health': { color: 'Green', short: 'HP +15% · MP +20% · CP +30%', skillIcon: 'skill0329.png', effect: 'Aumenta Max HP em +15%, Max MP em +20% e Max CP em +30% (+5% dano PvP).' },
  Guidance: { color: 'Blue', short: 'Accuracy +', skillIcon: 'skill1240.png', effect: 'Aumenta Accuracy em combate físico.' },
  Anger: { color: 'Red', short: 'P. Atk. + · HP -15%', skillIcon: 'skill1062.png', effect: 'Aumenta P. Atk. e reduz Max HP em -15%.' },
  'Critical Damage': { color: 'Green', short: 'Crit. Dmg +', skillIcon: 'skill0193.png', effect: 'Adiciona dano fixo extra em acertos críticos.' },
  'Crt. Damage': { color: 'Green', short: 'Crit. Dmg +', skillIcon: 'skill0193.png', effect: 'Adiciona dano fixo extra em acertos críticos.' },
  'Critical Stun': { color: 'Red', short: 'Proc: Stun no crítico', skillIcon: 'skill0100.png', effect: 'Chance de aplicar Stun em acertos críticos.' },
  'Crt. Stun': { color: 'Red', short: 'Proc: Stun no crítico', skillIcon: 'skill0100.png', effect: 'Chance de aplicar Stun em acertos críticos.' },
  'Critical Bleed': { color: 'Red', short: 'Proc: Bleed no crítico', skillIcon: 'skill0096.png', effect: 'Chance de aplicar Bleed em acertos críticos.' },
  'Crt. Bleed': { color: 'Red', short: 'Proc: Bleed no crítico', skillIcon: 'skill0096.png', effect: 'Chance de aplicar Bleed em acertos críticos.' },
  'Critical Poison': { color: 'Green', short: 'Proc: Poison no crítico', skillIcon: 'skill4035.png', effect: 'Chance de aplicar Poison em acertos críticos.' },
  'Crt. Poison': { color: 'Green', short: 'Proc: Poison no crítico', skillIcon: 'skill4035.png', effect: 'Chance de aplicar Poison em acertos críticos.' },
  'Critical Drain': { color: 'Red', short: 'HP Drain no crítico', skillIcon: 'skill1268.png', effect: 'Absorve HP do alvo em acertos críticos.' },
  'Crt. Drain': { color: 'Red', short: 'HP Drain no crítico', skillIcon: 'skill1268.png', effect: 'Absorve HP do alvo em acertos críticos.' },
  'Critical Anger': { color: 'Red', short: 'Crit. Dmg + · custo HP', skillIcon: 'skill1062.png', effect: 'Aumenta dano crítico consumindo HP por crítico.' },
  'Crt. Anger': { color: 'Red', short: 'Crit. Dmg + · custo HP', skillIcon: 'skill1062.png', effect: 'Aumenta dano crítico consumindo HP por crítico.' },
  'Critical Slow': { color: 'Blue', short: 'Proc: Slow no crítico', skillIcon: 'skill0101.png', effect: 'Chance de aplicar Slow temporário em acertos críticos.' },
  'Crt. Slow': { color: 'Blue', short: 'Proc: Slow no crítico', skillIcon: 'skill0101.png', effect: 'Chance de aplicar Slow temporário em acertos críticos.' },
  'Cheap Shot': { color: 'Green', short: 'Consumo MP (arco) -', skillIcon: 'skill0416.png', effect: 'Chance de reduzir o consumo de MP ao disparar flechas.' },
  'Quick Recovery': { color: 'Blue', short: 'Reuse Delay (arco) -', skillIcon: 'skill0416.png', effect: 'Reduz o tempo de recarga (reuse delay) do arco.' },
  'Back Blow': { color: 'Blue', short: 'Crit. Rate + (costas)', skillIcon: 'skill0030.png', effect: 'Aumenta Critical Rate ao atacar pelas costas.' },
  'Mortal Strike': { color: 'Green', short: 'Blow Success Rate +', skillIcon: 'skill0016.png', effect: 'Aumenta taxa de sucesso de habilidades de adaga (Blow).' },
  'Rsk. Focus': { color: 'Green', short: 'HP ≤60%: Crit. Rate +', skillIcon: 'skill0137.png', effect: 'Aumenta Critical Rate quando HP está em 60% ou menos.' },
  'Rsk.Focus': { color: 'Green', short: 'HP ≤60%: Crit. Rate +', skillIcon: 'skill0137.png', effect: 'Aumenta Critical Rate quando HP está em 60% ou menos.' },
  'Rsk. Haste': { color: 'Red', short: 'HP ≤60%: Atk. Spd. +', skillIcon: 'skill1086.png', effect: 'Aumenta Atk. Spd. quando HP está em 60% ou menos.' },
  'Rsk. Evasion': { color: 'Blue', short: 'HP ≤60%: Evasion +', skillIcon: 'skill0198.png', effect: 'Aumenta Evasion quando HP está em 60% ou menos.' },
  'Rsk., Evasion': { color: 'Blue', short: 'HP ≤60%: Evasion +', skillIcon: 'skill0198.png', effect: 'Aumenta Evasion quando HP está em 60% ou menos.' },
  'Wide Blow': { color: 'Green', short: 'Ângulo Polearm +', skillIcon: 'skill0216.png', effect: 'Amplia o ângulo de ataque da lança (Polearm).' },
  'Wild Blow': { color: 'Green', short: 'Ângulo Polearm +', skillIcon: 'skill0216.png', effect: 'Amplia o ângulo de ataque da lança (Polearm).' },
  'Towering Blow': { color: 'Blue', short: 'Alcance Polearm +', skillIcon: 'skill0216.png', effect: 'Aumenta a área/alcance de ataque da lança (Polearm).' },
  'Long Blow': { color: 'Blue', short: 'Alcance Polearm +', skillIcon: 'skill0216.png', effect: 'Aumenta o alcance físico da lança.' },
  'HP Drain': { color: 'Red', short: 'Vampiric HP Drain 3%', skillIcon: 'skill1268.png', effect: 'Restaura parte do dano físico causado como HP.' },
  'HP Regeneration': { color: 'Green', short: 'HP Regen +', skillIcon: 'skill1044.png', effect: 'Aumenta a taxa de regeneração de HP.' },
  'MP Regeneration': { color: 'Blue', short: 'MP Regen +', skillIcon: 'skill0214.png', effect: 'Aumenta a taxa de regeneração de MP.' },
  Light: { color: 'Blue', short: 'Peso da arma -', skillIcon: 'skill1257.png', effect: 'Reduz o peso da arma.' },
  Miser: { color: 'Blue', short: 'Consumo Soulshots -', skillIcon: 'skill0375.png', effect: 'Chance de reduzir consumo de Soulshots por ataque.' },
  Evasion: { color: 'Blue', short: 'Evasion +', skillIcon: 'skill0198.png', effect: 'Aumenta Evasion em combate.' },
  'Mental Shield': { color: 'Blue', short: 'Proc: Mental Shield', skillIcon: 'skill1035.png', effect: 'Chance de aplicar Mental Shield ao lançar magias benéficas.' },
  Updown: { color: 'Red', short: 'Dano/Alcance variável', skillIcon: 'skill0416.png', effect: 'Altera alcance/dano conforme distância.' },
}

/**
 * Converte a descrição factual Interlude C6 (verifiedMap.effectEn) em resumo numérico legível e texto completo em PT.
 */
function formatVerifiedEffect(saName, effectEn, hasPvpBonus, fallbackMeta) {
  if (!effectEn) {
    return {
      shortEffect: fallbackMeta.short || fallbackMeta.effect,
      effect: fallbackMeta.effect + (hasPvpBonus ? ' (+5% dano PvP).' : ''),
    }
  }
  const e = String(effectEn).trim()
  const pvpSuffix = hasPvpBonus ? ' Aumenta dano em PvP (+5%).' : ''
  let short = fallbackMeta.short || fallbackMeta.effect
  let pt = fallbackMeta.effect

  let m
  if ((m = e.match(/Increases critical (?:chance|attack) by (\d+) when attacking the enemy from behind/i))) {
    short = `Crit. Rate +${m[1]} (costas)`
    pt = `Aumenta Critical Rate em +${m[1]} ao atacar pelas costas.${pvpSuffix}`
  } else if ((m = e.match(/Increases Critical Attack by (\d+) when HP (?:becomes|drops to) 60% or lower/i))) {
    short = `HP ≤60%: Crit. +${m[1]}`
    pt = `Aumenta Critical Rate em +${m[1]} quando HP ≤ 60%.${pvpSuffix}`
  } else if ((m = e.match(/Increases (?:critical chance|Critical Attack) by (\d+)/i))) {
    short = `Critical Rate +${m[1]}`
    pt = `Aumenta Critical Rate em +${m[1]}.${pvpSuffix}`
  } else if ((m = e.match(/Increases Atk\. Spd\. by (?:about )?(\d+)% when HP (?:becomes|drops to) 60% or lower/i))) {
    short = `HP ≤60%: Atk. Spd. +${m[1]}%`
    pt = `Aumenta Atk. Spd. em +${m[1]}% quando HP ≤ 60%.${pvpSuffix}`
  } else if ((m = e.match(/Increases Atk\. Spd\. by (?:about )?(\d+)%/i))) {
    short = `Atk. Spd. +${m[1]}%`
    pt = `Aumenta Atk. Spd. em cerca de +${m[1]}%.${pvpSuffix}`
  } else if ((m = e.match(/Increases Casting Spd\. by (?:about )?(\d+)%/i))) {
    short = `Casting Spd. +${m[1]}%`
    pt = `Aumenta Casting Spd. em +${m[1]}%.${pvpSuffix}`
  } else if ((m = e.match(/Increases maximum HP by (\d+)%/i))) {
    short = `Max HP +${m[1]}%`
    pt = `Aumenta Max HP em +${m[1]}%.${pvpSuffix}`
  } else if ((m = e.match(/Increases maximum MP by (\d+)% and decreases maximum HP by (\d+)%/i))) {
    short = `Max MP +${m[1]}% · HP -${m[2]}%`
    pt = `Aumenta Max MP em +${m[1]}% e reduz Max HP em -${m[2]}%.${pvpSuffix}`
  } else if ((m = e.match(/Increases maximum MP by (\d+)%/i))) {
    short = `Max MP +${m[1]}%`
    pt = `Aumenta Max MP em +${m[1]}%.${pvpSuffix}`
  } else if ((m = e.match(/Increases MP Consumption by\s*(\d+)% and M\. Atk\.[^0-9]*(\d+)/i))) {
    short = `M. Atk. +${m[2]} · MP +${m[1]}%`
    pt = `Aumenta M. Atk. em +${m[2]} com +${m[1]}% no consumo de MP.${pvpSuffix}`
  } else if ((m = e.match(/Increases M\. Atk\. by (\d+)/i))) {
    short = `M. Atk. +${m[1]}`
    pt = `Aumenta M. Atk. em +${m[1]}.${pvpSuffix}`
  } else if ((m = e.match(/Decreases maximum HP by (\d+)% and increases P\. Atk\. by (\d+)/i))) {
    short = `P. Atk. +${m[2]} · HP -${m[1]}%`
    pt = `Aumenta P. Atk. em +${m[2]} e reduz Max HP em -${m[1]}%.${pvpSuffix}`
  } else if ((m = e.match(/Decreases player's HP by (\d+) while increasing P\. Atk\. by (\d+) during a critical/i))) {
    short = `Crit. Dmg +${m[2]} · -${m[1]} HP`
    pt = `Aumenta P. Atk. em +${m[2]} no crítico consumindo ${m[1]} HP.${pvpSuffix}`
  } else if ((m = e.match(/Increases P\. Atk\. (?:by|to) (\d+) during a critical attack/i))) {
    short = `Crit. Dmg +${m[1]}`
    pt = `Adiciona +${m[1]} de P. Atk. em acertos críticos.${pvpSuffix}`
  } else if ((m = e.match(/Increases Accuracy by (?:about )?(\d+)/i))) {
    short = `Accuracy +${m[1]}`
    pt = `Aumenta Accuracy em +${m[1]}.${pvpSuffix}`
  } else if ((m = e.match(/Increases Evasion by (?:about )?(\d+) when HP (?:becomes|drops to) 60% or lower/i))) {
    short = `HP ≤60%: Evasion +${m[1]}`
    pt = `Aumenta Evasion em +${m[1]} quando HP ≤ 60%.${pvpSuffix}`
  } else if ((m = e.match(/Increases Evasion by (?:about )?(\d+)/i))) {
    short = `Evasion +${m[1]}`
    pt = `Aumenta Evasion em +${m[1]}.${pvpSuffix}`
  } else if ((m = e.match(/Restores (\d+)% of melee damage/i))) {
    short = `HP Drain ${m[1]}%`
    pt = `Restaura ${m[1]}% do dano físico corpo a corpo como HP.${pvpSuffix}`
  } else if ((m = e.match(/absorbs (\d+) HP from target during critical/i))) {
    short = `Drain +${m[1]} HP (crítico)`
    pt = `Absorve ${m[1]} HP do alvo em acertos críticos.${pvpSuffix}`
  } else if ((m = e.match(/(\d+)% (?:probability|chance) that MP consumption will be decreased to (\d+)/i))) {
    short = `${m[1]}%: MP flecha → ${m[2]}`
    pt = `${m[1]}% de chance de reduzir o custo de MP da flecha para ${m[2]}.${pvpSuffix}`
  } else if ((m = e.match(/(\d+) MP will be consumed (\d+)% of the time/i))) {
    short = `${m[2]}%: MP flecha → ${m[1]}`
    pt = `${m[2]}% de chance de reduzir o custo de MP da flecha para ${m[1]}.${pvpSuffix}`
  } else if ((m = e.match(/Reduces re-use delay by (?:approximately )?(\d+)%/i))) {
    short = `Reuse Delay -${m[1]}%`
    pt = `Reduz o tempo de recarga (reuse delay) do arco em ~${m[1]}%.${pvpSuffix}`
  } else if ((m = e.match(/stun effect at a rate of about (\d+)%|(\d+)% chance of stun effect/i))) {
    const pct = m[1] || m[2]
    short = `Proc: Stun ${pct}% (crítico)`
    pt = `Chance de ~${pct}% de aplicar Stun em acertos críticos.${pvpSuffix}`
  } else if ((m = e.match(/drawing target's blood by (\d+)%|(\d+)% chance that target will bleed/i))) {
    const pct = m[1] || m[2]
    short = `Proc: Bleed ${pct}% (crítico)`
    pt = `Chance de ${pct}% de aplicar Bleed em acertos críticos.${pvpSuffix}`
  } else if ((m = e.match(/(\d+)% chance that target will be poisoned/i))) {
    short = `Proc: Poison ${m[1]}% (crítico)`
    pt = `Chance de ${m[1]}% de aplicar Poison em acertos críticos.${pvpSuffix}`
  } else if ((m = e.match(/Dryad Root[^0-9]*(\d+)%/i))) {
    short = `Proc: Root ${m[1]}% (magia)`
    pt = `Chance de ${m[1]}% de aplicar Dryad Root ao lançar magias ofensivas.${pvpSuffix}`
  } else if ((m = e.match(/Silence[^0-9]*(\d+)%/i))) {
    short = `Proc: Silence ${m[1]}% (magia)`
    pt = `Chance de ${m[1]}% de aplicar Silence ao lançar magias ofensivas.${pvpSuffix}`
  } else if ((m = e.match(/Mental Shield[^0-9]*(\d+)%/i))) {
    short = `Proc: Mental Shield ${m[1]}%`
    pt = `Chance de ${m[1]}% de aplicar Mental Shield em magias benéficas.${pvpSuffix}`
  } else if ((m = e.match(/Blessed Body[^0-9]*(\d+)%/i))) {
    short = `Proc: Blessed Body ${m[1]}%`
    pt = `Chance de ${m[1]}% de aplicar Blessed Body em magias benéficas.${pvpSuffix}`
  } else if ((m = e.match(/HP Regeneration[^0-9]*(\d+)%/i))) {
    short = `Proc: HP Regen ${m[1]}%`
    pt = `Chance de ${m[1]}% de aplicar HP Regeneration em magias benéficas.${pvpSuffix}`
  } else if ((m = e.match(/Focus magic[^0-9]*(\d+)%/i))) {
    short = `Proc: Focus ${m[1]}%`
    pt = `Chance de ${m[1]}% de aplicar Focus em magias benéficas.${pvpSuffix}`
  } else if ((m = e.match(/Curse Poison[^0-9]*(\d+)%/i))) {
    short = `Proc: Poison ${m[1]}% (magia)`
    pt = `Chance de ${m[1]}% de aplicar Curse Poison em magias ofensivas.${pvpSuffix}`
  } else if ((m = e.match(/Curse Weakness[^0-9]*(\d+)%/i))) {
    short = `Proc: Weakness ${m[1]}% (magia)`
    pt = `Chance de ${m[1]}% de aplicar Curse Weakness em magias ofensivas.${pvpSuffix}`
  } else if ((m = e.match(/Curse of Chaos[^0-9]*(\d+)%/i))) {
    short = `Proc: Chaos ${m[1]}% (magia)`
    pt = `Chance de ${m[1]}% de aplicar Curse of Chaos em magias ofensivas.${pvpSuffix}`
  } else if ((m = e.match(/paralyzes target with a (\d+)%/i))) {
    short = `Proc: Paralyze ${m[1]}%`
    pt = `Chance de ${m[1]}% de paralisar o alvo em magias ofensivas.${pvpSuffix}`
  } else if ((m = e.match(/(\d+)% chance to boost damage to Power (\d+)/i))) {
    short = `Proc: Magic Dmg ${m[1]}%`
    pt = `Chance de ${m[1]}% de causar dano mágico extra (Power ${m[2]}).${pvpSuffix}`
  } else if ((m = e.match(/(\d+)% rate of probability the number of soulshots consumed is reduced to (\d+)/i))) {
    short = `${m[1]}%: Soulshots → ${m[2]}`
    pt = `${m[1]}% de chance de reduzir o consumo de Soulshots para ${m[2]}.${pvpSuffix}`
  } else if ((m = e.match(/weight of a weapon will decrease by (\d+)%/i))) {
    short = `Peso da arma -${m[1]}%`
    pt = `Reduz o peso da arma em ${m[1]}%.${pvpSuffix}`
  } else if (/weight by half/i.test(e)) {
    short = 'Peso da arma -50%'
    pt = `Reduz o peso da arma pela metade (-50%).${pvpSuffix}`
  } else if (/MP regeneration rate/i.test(e)) {
    short = 'MP Regen +'
    pt = `Aumenta a taxa de regeneração de MP.${pvpSuffix}`
  } else if (/HP regeneration rate/i.test(e)) {
    short = 'HP Regen +'
    pt = `Aumenta a taxa de regeneração de HP.${pvpSuffix}`
  } else if (/Slow your target/i.test(e)) {
    short = 'Proc: Slow (crítico)'
    pt = `Chance de aplicar Slow temporário no alvo em acertos críticos.${pvpSuffix}`
  } else {
    pt = `${fallbackMeta.effect}${pvpSuffix}`
  }

  return { shortEffect: short, effect: pt }
}

// IDs oficiais Interlude C6 de Soul Crystals (l2_items: Red 4629-4639/5577/5580/5908, Green 4640-4650/5578/5581/5911, Blue 4651-4661/5579/5582/5914)
// Nunca usar Cristais de Crafting (1458-1462) nem Broken Soul Crystals (4662-4664).
const SOUL_CRYSTAL_STAGE_IDS = {
  Red: { 0: 4629, 1: 4630, 2: 4631, 3: 4632, 4: 4633, 5: 4634, 6: 4635, 7: 4636, 8: 4637, 9: 4638, 10: 4639, 11: 5577, 12: 5580, 13: 5908 },
  Green: { 0: 4640, 1: 4641, 2: 4642, 3: 4643, 4: 4644, 5: 4645, 6: 4646, 7: 4647, 8: 4648, 9: 4649, 10: 4650, 11: 5578, 12: 5581, 13: 5911 },
  Blue: { 0: 4651, 1: 4652, 2: 4653, 3: 4654, 4: 4655, 5: 4656, 6: 4657, 7: 4658, 8: 4659, 9: 4660, 10: 4661, 11: 5579, 12: 5582, 13: 5914 },
}

const SOUL_CRYSTAL_ICON_BY_COLOR = {
  Red: 'etc_crystal_red_i00.png',
  Green: 'etc_crystal_green_i00.png',
  Blue: 'etc_crystal_blue_i00.png',
}

function resolveSoulCrystal(color, stage, itemLookup) {
  const stageMap = SOUL_CRYSTAL_STAGE_IDS[color] || SOUL_CRYSTAL_STAGE_IDS.Red
  const itemId = stageMap[stage] ?? stageMap[0]
  const dbRow = itemLookup.get(itemId)
  return {
    itemId,
    iconFile: dbRow?.icon_file || SOUL_CRYSTAL_ICON_BY_COLOR[color] || 'etc_crystal_red_i00.png',
  }
}

const GEMSTONE_BY_GRADE = {
  C: { itemId: 2131, name: 'Gemstone C', iconFile: 'etc_crystal_ball_green_i00.png', npc: 'Blacksmith de Cidade (Giran / Aden / Rune)' },
  B: { itemId: 2132, name: 'Gemstone B', iconFile: 'etc_bead_green_i00.png', npc: 'Blacksmith de Cidade (Giran / Aden / Rune)' },
  A: { itemId: 2133, name: 'Gemstone A', iconFile: 'etc_bead_red_i00.png', npc: 'Blacksmith of Mammon (Catacumbas / Necrópoles)' },
  S: { itemId: 2134, name: 'Gemstone S', iconFile: 'etc_bead_silver_i00.png', npc: 'Blacksmith of Mammon (Catacumbas / Necrópoles)' },
}

function estimateStageByGrade(grade, pAtk) {
  if (grade === 'S') return 13
  if (grade === 'A') return pAtk >= 250 ? 12 : 11
  if (grade === 'B') return pAtk >= 200 ? 10 : 9
  if (grade === 'C') return pAtk >= 155 ? 8 : pAtk >= 135 ? 7 : pAtk >= 120 ? 6 : 5
  return null
}

// Load verified Interlude C6 per-weapon SA crystal color, stage and exact numeric effect map
const verifiedSaMap = fs.existsSync(VERIFIED_SA_MAP_PATH)
  ? JSON.parse(fs.readFileSync(VERIFIED_SA_MAP_PATH, 'utf8'))
  : {}

const db = new DatabaseSync(DB_PATH, { readOnly: true })
const itemById = new Map()
for (const row of db.prepare('SELECT * FROM l2_items').all()) {
  itemById.set(row.id, row)
}

// Load real aCis Interlude C6 Soulshot / Spiritshot consumption & enchant4_skill per weapon ID
const shotsByItemId = new Map()
const enchant4ByItemId = new Map()
if (fs.existsSync(ITEMS_CACHE_PATH)) {
  try {
    const cachedItems = JSON.parse(fs.readFileSync(ITEMS_CACHE_PATH, 'utf8'))
    for (const ci of cachedItems) {
      if (ci.id && (ci.soulshots != null || ci.spiritshots != null)) {
        shotsByItemId.set(ci.id, {
          soulshots: Number.isFinite(Number(ci.soulshots)) ? Number(ci.soulshots) : null,
          spiritshots: Number.isFinite(Number(ci.spiritshots)) ? Number(ci.spiritshots) : null,
        })
      }
      if (ci.id && ci.properties?.enchant4_skill) {
        enchant4ByItemId.set(ci.id, String(ci.properties.enchant4_skill))
      }
    }
  } catch {
    // ignore
  }
}

// Load skills.json for Dual Sword +4 enchant skills
const skillById = new Map()
if (fs.existsSync(SKILLS_CACHE_PATH)) {
  try {
    const skills = JSON.parse(fs.readFileSync(SKILLS_CACHE_PATH, 'utf8'))
    for (const s of skills) {
      if (s.id && !skillById.has(s.id)) skillById.set(s.id, s)
    }
  } catch {
    // ignore
  }
}

// Verify physical skill icons on disk so we ONLY emit verified existing icons
const physicalIcons = new Set()
for (const dir of [
  path.join(ROOT, 'public', 'assets', 'icons'),
  path.join(ROOT, 'public', 'assets', 'items'),
  path.join(ROOT, 'public', 'assets', 'skills'),
  path.join(ROOT, 'public', 'assets', 'ui'),
  path.join(ROOT, 'data-engine', 'cache', 'icons'),
]) {
  if (!fs.existsSync(dir)) continue
  for (const f of fs.readdirSync(dir)) physicalIcons.add(f.toLowerCase())
}
function resolveVerifiedSkillIcon(candidate) {
  if (!candidate) return null
  return physicalIcons.has(candidate.toLowerCase()) ? candidate : null
}

const npcLevelById = new Map()
for (const row of db.prepare('SELECT id, level, is_raid_boss FROM l2_npcs').all()) {
  npcLevelById.set(row.id, { level: row.level, isRaidBoss: Boolean(row.is_raid_boss) })
}

const dropsByItemId = new Map()
for (const row of db.prepare('SELECT npc_id, npc_name, item_id, kind, chance_pct FROM l2_drops ORDER BY chance_pct DESC').all()) {
  if (!dropsByItemId.has(row.item_id)) dropsByItemId.set(row.item_id, [])
  const arr = dropsByItemId.get(row.item_id)
  if (arr.length < 5) {
    const meta = npcLevelById.get(row.npc_id)
    arr.push({
      npcId: row.npc_id,
      npcName: row.npc_name,
      npcLevel: meta?.level ?? null,
      isRaidBoss: meta?.isRaidBoss ?? false,
      kind: row.kind === 'spoil' ? 'spoil' : 'drop',
      chancePct: Number(Number(row.chance_pct || 0).toFixed(4)),
    })
  }
}

const recipesByProductId = new Map()
for (const r of db.prepare('SELECT * FROM l2_recipes').all()) {
  let ingredients = []
  try {
    ingredients = JSON.parse(r.ingredients_json || '[]').map((ing) => {
      const it = itemById.get(ing.itemId)
      return {
        itemId: ing.itemId,
        name: ing.name || it?.name || `Item #${ing.itemId}`,
        count: Number(ing.count || 1),
        iconFile: it?.icon_file || null,
      }
    })
  } catch {
    ingredients = []
  }
  const obj = {
    recipeItemId: r.recipe_item_id,
    recipeName: r.recipe_item_name,
    productItemId: r.product_item_id,
    successRate: r.success_rate ?? 100,
    craftLevel: r.craft_level ?? 1,
    mpConsume: r.mp_consume ?? 0,
    iconFile: r.icon_file || null,
    ingredients,
    dropSources: dropsByItemId.get(r.recipe_item_id) || [],
  }
  if (!recipesByProductId.has(r.product_item_id)) recipesByProductId.set(r.product_item_id, [])
  recipesByProductId.get(r.product_item_id).push(obj)
}

const allWeapons = db
  .prepare("SELECT * FROM l2_items WHERE type = 'weapon' AND grade IN ('C', 'B', 'A', 'S') ORDER BY id")
  .all()

function normalizeWeaponBaseName(raw) {
  return String(raw || '')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

// Preserve the FIRST (lowest canonical ID) base weapon per normalized name
// so duplicate rows (e.g. Art of Battle Axe #7834, Dasparion's Staff #4903) never overwrite #175 / #212.
const baseByName = new Map()
for (const w of allWeapons) {
  if (!w.name.includes(' - ')) {
    const key = normalizeWeaponBaseName(w.name)
    if (!baseByName.has(key)) {
      baseByName.set(key, w)
    }
  }
}

const hasVerifiedMap = Object.keys(verifiedSaMap).length > 0

// Group active Interlude C6 SA variants by base weapon
const grouped = new Map()
for (const w of allWeapons) {
  if (!w.name.includes(' - ')) continue
  const [rawBase, rawSa] = w.name.split(' - ')
  const baseName = rawBase.trim()
  const saName = rawSa.trim()
  if (!baseName || !saName) continue

  const verified = verifiedSaMap[String(w.id)] || null
  // When the verified Interlude C6 map is present, skip obsolete pre-Interlude duplicate SA IDs
  // (e.g. C1/C2 Carnage Bow 4831-4833, Hell Knife 4786-4788, old Mortal Strike dagger IDs).
  if (hasVerifiedMap && !verified) continue

  const baseItem = baseByName.get(normalizeWeaponBaseName(baseName)) || null
  const key = baseItem ? `id:${baseItem.id}` : `name:${normalizeWeaponBaseName(baseName)}`
  if (!grouped.has(key)) {
    const baseId = baseItem?.id ?? w.id
    const pAtk = baseItem?.p_atk ?? w.p_atk ?? 0
    const mAtk = baseItem?.m_atk ?? w.m_atk ?? 0
    const grade = baseItem?.grade ?? w.grade
    const shots = shotsByItemId.get(baseId) || shotsByItemId.get(w.id) || { soulshots: null, spiritshots: null }
    grouped.set(key, {
      id: `wsa:${baseId}`,
      slug: (baseItem?.slug || baseName.toLowerCase().replace(/[^a-z0-9]+/g, '-')).replace(/-+$/, ''),
      baseItemId: baseId,
      name: baseItem?.name || baseName,
      grade,
      weaponType: baseItem?.weapon_type || w.weapon_type || 'SWORD',
      pAtk,
      mAtk,
      soulshots: shots.soulshots,
      spiritshots: shots.spiritshots,
      weight: baseItem?.weight ?? w.weight ?? null,
      crystalCount: baseItem?.crystal_count ?? w.crystal_count ?? null,
      iconFile: baseItem?.icon_file || w.icon_file || null,
      stage: verified?.stage ?? estimateStageByGrade(grade, pAtk),
      gemstone: GEMSTONE_BY_GRADE[grade] || null,
      isDualEnchant4: false,
      recipes: baseItem ? (recipesByProductId.get(baseItem.id) || []).sort((a, b) => b.successRate - a.successRate) : [],
      dropSources: baseItem ? dropsByItemId.get(baseItem.id) || [] : [],
      specialAbilities: [],
    })
  }

  const entry = grouped.get(key)
  if (verified?.stage && entry.stage !== verified.stage) {
    entry.stage = verified.stage
  }

  const meta = SA_CATALOG[saName] || { color: null, effect: `Habilidade especial ${saName} (Interlude C6).` }
  const color = verified?.color || meta.color || (entry.specialAbilities.length === 0 ? 'Red' : entry.specialAbilities.length === 1 ? 'Green' : 'Blue')
  const stage = verified?.stage ?? entry.stage
  const crys = resolveSoulCrystal(color, stage, itemById)
  const formatted = formatVerifiedEffect(saName, verified?.effectEn, Boolean(verified?.hasPvpBonus), meta)

  entry.specialAbilities.push({
    saItemId: w.id,
    saItemName: w.name,
    saName,
    color,
    crystalItemId: crys.itemId,
    crystalIcon: crys.iconFile,
    effect: formatted.effect,
    shortEffect: formatted.shortEffect,
    skillIcon: resolveVerifiedSkillIcon(meta.skillIcon),
    iconFile: w.icon_file || entry.iconFile,
  })
}

// Sort specialAbilities deterministically Red -> Green -> Blue on every weapon
const COLOR_ORDER = { Red: 0, Green: 1, Blue: 2 }
for (const entry of grouped.values()) {
  entry.specialAbilities.sort((a, b) => (COLOR_ORDER[a.color] ?? 9) - (COLOR_ORDER[b.color] ?? 9))
}

// Include real C/B/A/S Dual Swords (+4 SA mechanic in Interlude C6) prioritized S -> A -> B -> C
const GRADE_ORDER = { S: 0, A: 1, B: 2, C: 3 }
const dualSeen = new Set()
const dualCandidates = allWeapons
  .filter((w) => w.weapon_type === 'DUAL' && !w.name.includes(' - ') && /[*+]/.test(w.name) && !/shadow|monster/i.test(w.name))
  .sort((a, b) => {
    const gd = (GRADE_ORDER[a.grade] ?? 9) - (GRADE_ORDER[b.grade] ?? 9)
    if (gd !== 0) return gd
    if ((b.p_atk ?? 0) !== (a.p_atk ?? 0)) return (b.p_atk ?? 0) - (a.p_atk ?? 0)
    const ae = enchant4ByItemId.has(a.id) ? 0 : 1
    const be = enchant4ByItemId.has(b.id) ? 0 : 1
    if (ae !== be) return ae - be
    return a.id - b.id
  })
  .filter((d) => {
    const norm = normalizeWeaponBaseName(d.name).replace(/\s*\*\s*/g, '*')
    if (dualSeen.has(norm)) return false
    dualSeen.add(norm)
    return true
  })

function resolveDualEnchant4Sa(d) {
  const enc = enchant4ByItemId.get(d.id)
  const skId = enc ? Number(enc.split('-')[0]) : null
  const sk = skId ? skillById.get(skId) : null
  const rawName = sk?.name ? sk.name.replace(/^Special Ability:\s*/i, '').trim() : 'Dual +4 Bonus'
  const meta = SA_CATALOG[rawName] || {
    short: 'Bônus +4 (sem Soul Crystal)',
    skillIcon: null,
    effect: 'Em Interlude C6, Dual Swords não utilizam Soul Crystal: o bônus especial ativa automaticamente ao encantar para +4 ou superior.',
  }
  let shortEffect = meta.short
  let effect = meta.effect
  if (rawName === 'Haste') {
    shortEffect = '+4: Atk. Spd. +8%'
    effect = 'Ativado em +4 (sem Soul Crystal): aumenta Atk. Spd. em +8% e dano em PvP (+5%).'
  } else if (rawName === 'Health') {
    shortEffect = '+4: Max HP +25%'
    effect = 'Ativado em +4 (sem Soul Crystal): aumenta Max HP em +25% e dano em PvP (+5%).'
  } else if (rawName === 'Robust Health') {
    shortEffect = '+4: HP +15% · MP +20% · CP +30%'
    effect = 'Ativado em +4 (sem Soul Crystal): aumenta Max HP em +15%, Max MP em +20%, Max CP em +30% e dano em PvP (+5%).'
  } else if (rawName === 'Guidance') {
    shortEffect = '+4: Accuracy +'
    effect = 'Ativado em +4 (sem Soul Crystal): aumenta Accuracy em combate físico e dano em PvP (+5%).'
  } else if (rawName === 'Focus') {
    shortEffect = '+4: Critical Rate +'
    effect = 'Ativado em +4 (sem Soul Crystal): aumenta Critical Rate em combate físico.'
  } else {
    shortEffect = `+4: ${meta.short}`
  }
  return {
    saName: `${rawName} (+4)`,
    shortEffect,
    effect,
    skillIcon: resolveVerifiedSkillIcon(meta.skillIcon),
  }
}

for (const d of dualCandidates.slice(0, 24)) {
  const key = `id:${d.id}`
  if (grouped.has(key)) continue
  const dualShots = shotsByItemId.get(d.id) || { soulshots: null, spiritshots: null }
  const dualSa = resolveDualEnchant4Sa(d)
  grouped.set(key, {
    id: `wsa:${d.id}`,
    slug: d.slug,
    baseItemId: d.id,
    name: d.name,
    grade: d.grade,
    weaponType: 'DUAL',
    pAtk: d.p_atk ?? 0,
    mAtk: d.m_atk ?? 0,
    soulshots: dualShots.soulshots,
    spiritshots: dualShots.spiritshots,
    weight: d.weight ?? null,
    crystalCount: d.crystal_count ?? null,
    iconFile: d.icon_file || null,
    stage: null,
    gemstone: GEMSTONE_BY_GRADE[d.grade] || null,
    isDualEnchant4: true,
    recipes: [],
    dropSources: dropsByItemId.get(d.id) || [],
    specialAbilities: [
      {
        saItemId: d.id,
        saItemName: `${d.name} (+4)`,
        saName: dualSa.saName,
        color: 'Red',
        crystalItemId: 0,
        crystalIcon: '',
        effect: dualSa.effect,
        shortEffect: dualSa.shortEffect,
        skillIcon: dualSa.skillIcon,
        iconFile: d.icon_file || null,
      },
    ],
  })
}

const weaponsList = [...grouped.values()].sort(
  (a, b) => (GRADE_ORDER[a.grade] ?? 9) - (GRADE_ORDER[b.grade] ?? 9) || b.pAtk - a.pAtk || a.name.localeCompare(b.name),
)

const byGrade = {}
const byType = {}
let totalSaVariants = 0
let totalRecipesLinked = 0
for (const w of weaponsList) {
  byGrade[w.grade] = (byGrade[w.grade] || 0) + 1
  byType[w.weaponType] = (byType[w.weaponType] || 0) + 1
  totalSaVariants += w.specialAbilities.length
  totalRecipesLinked += w.recipes.length
}

const out = {
  schemaVersion: 1,
  chronicle: 'Interlude C6',
  generatedAt: new Date().toISOString(),
  audit: {
    baseWeaponsWithSA: weaponsList.length,
    totalSaVariants,
    totalRecipesLinked,
    dualEnchant4Weapons: weaponsList.filter((w) => w.isDualEnchant4).length,
    byGrade,
    byType,
    source: 'database/kaos-atlas.sqlite + data-engine/sources/weapon-sa-c6-map.json (Interlude C6 verified)',
  },
  weapons: weaponsList,
}

fs.writeFileSync(OUT_PATH, JSON.stringify(out, null, 2), 'utf8')
db.close()

console.log('=== WEAPON SPECIAL ABILITIES C6 BUILT ===')
console.log(JSON.stringify(out.audit, null, 2))
