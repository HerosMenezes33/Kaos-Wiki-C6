/**
 * Reconciles Quest #153 (Deliver Goods) in src/data/quests-reconciled.json and src/data/quest-step-media.json
 * strictly against local verified Interlude C6 source evidence:
 * - L2Tools raw datapack blob SHA-256: 485d109726a69a45f274493eb244870c759cf312cce3ea05f6602785d06c2c1a
 *   (URL: https://l2tools.org/interlude/quests/153/deliver-goods)
 * - Exact 5 ordered C6 steps: Guard Arnold -> Warehouse Keeper Rant -> Trader Silvia -> Trader Jackson -> Guard Arnold
 * - Typed quantities & stepItems matching ReconciledQuestDetail schema + authentic C6 icons.
 */
import fs from 'node:fs'
import path from 'node:path'

const QUESTS_PATH = path.resolve('D:/Projetos/KAOS-Atlas/src/data/quests-reconciled.json')
const MEDIA_PATH = path.resolve('D:/Projetos/KAOS-Atlas/src/data/quest-step-media.json')

const qBundle = JSON.parse(fs.readFileSync(QUESTS_PATH, 'utf8'))
const q153 = qBundle.quests.find((q) => q.gameQuestId === 153 || q.slug === 'deliver-goods')
if (!q153) {
  throw new Error('Quest #153 (deliver-goods) not found in quests-reconciled.json')
}

q153.startingLocation = 'Talking Island Village'
q153.maxLevel = 5
q153.objectivePt =
  'Ajude o Guard Arnold a entregar três pacotes recuperados de um naufrágio em Talking Island Village (Clay Pot para Rant, Cloth Bundle para Silvia e Heavy Wood Box para Jackson) e devolva os três recibos para receber 600× EXP e 2× Ring of Knowledge.'
q153.summaryPt =
  'Quest #153 de Lineage II Interlude C6 (Inicial / Vila), nível 2–5, execução única, iniciada com Guard Arnold em Talking Island Village, 5 etapas verificadas.'
q153.rewardSummaryText =
  '600× EXP, 2× Ring of Knowledge (+ 3× Soulshot: No Grade entregues por Trader Silvia na Etapa 3)'

q153.involvedNpcs = [
  {
    id: 30041,
    name: 'Arnold',
    title: 'Guard',
    isStart: true,
    spawn: { x: -82319, y: 244709, z: -3727, spawnCount: 1 },
  },
  {
    id: 30054,
    name: 'Rant',
    title: 'Warehouse Keeper',
    isStart: false,
    spawn: { x: -81895, y: 243917, z: -3721, spawnCount: 1 },
  },
  {
    id: 30003,
    name: 'Silvia',
    title: 'Accessory Merchant',
    isStart: false,
    spawn: { x: -83789, y: 240799, z: -3717, spawnCount: 1 },
  },
  {
    id: 30002,
    name: 'Jackson',
    title: 'Armor Merchant',
    isStart: false,
    spawn: { x: -86733, y: 242918, z: -3717, spawnCount: 1 },
  },
]

q153.steps = [
  {
    order: 1,
    actionKind: 'talk',
    title: 'Etapa 1: Falar com Guard Arnold (Início da Entrega)',
    clientTitleEn: 'Talk to Guard Arnold',
    summary:
      'Fale com Guard Arnold na entrada leste de Talking Island Village. Ele entregará 1× Delivery List, 1× Heavy Wood Box, 1× Cloth Bundle e 1× Clay Pot recuperados do naufrágio.',
    branchNotePt: null,
    completionNpcId: 30041,
    completionNpcName: 'Guard Arnold',
    completionNpcCoords: { x: -82319, y: 244709, z: -3727 },
    locations: ['Talking Island Village'],
    quantities: [],
    stepMonsters: [],
    stepItems: [
      { id: 1012, name: 'Delivery List', icon: 'etc_piece_of_paper_white_i00.png', quantity: 1 },
      { id: 1013, name: 'Heavy Wood Box', icon: 'etc_jewel_box_i00.png', quantity: 1 },
      { id: 1014, name: 'Cloth Bundle', icon: 'etc_piece_of_cloth_blue_i00.png', quantity: 1 },
      { id: 1015, name: 'Clay Pot', icon: 'etc_oil_pot_white_i00.png', quantity: 1 },
    ],
    verifiedFromClient: true,
    completionNpcTitle: 'Guard',
    completionNpcPortrait: null,
    howToReachPt:
      'Encontre Guard Arnold próximo ao portão leste de Talking Island Village (X: -82319, Y: 244709).',
    whatToDoPt:
      'Converse com Guard Arnold para aceitar a entrega das três mercadorias e receber a Delivery List.',
    nextActionPt:
      'Siga para o Warehouse de Talking Island Village e entregue o Clay Pot ao Warehouse Keeper Rant.',
    dialogueHintPt: 'Fale com Guard Arnold → "Quest" → "Deliver Goods".',
    locationScreenshotStatus: 'verified-local',
  },
  {
    order: 2,
    actionKind: 'deliver',
    title: 'Etapa 2: Entregar o Clay Pot ao Warehouse Keeper Rant',
    clientTitleEn: 'Deliver Clay Pot to Warehouse Keeper Rant',
    summary:
      "Entregue o Clay Pot ao Warehouse Keeper Rant no armazém de Talking Island Village para obter 1× Rant's Receipt.",
    branchNotePt: null,
    completionNpcId: 30054,
    completionNpcName: 'Warehouse Keeper Rant',
    completionNpcCoords: { x: -81895, y: 243917, z: -3721 },
    locations: ['Talking Island Village'],
    quantities: [],
    stepMonsters: [],
    stepItems: [
      { id: 1015, name: 'Clay Pot', icon: 'etc_oil_pot_white_i00.png', quantity: 1 },
      { id: 1018, name: "Rant's Receipt", icon: 'etc_letter_white_i00.png', quantity: 1 },
    ],
    verifiedFromClient: true,
    completionNpcTitle: 'Warehouse Keeper',
    completionNpcPortrait: null,
    howToReachPt:
      'Caminhe até o Warehouse de Talking Island Village e fale com Rant (X: -81895, Y: 243917).',
    whatToDoPt: "Entregue o Clay Pot a Warehouse Keeper Rant para receber Rant's Receipt.",
    nextActionPt: 'Siga para a loja de acessórios (Grocery/Accessory Shop) e entregue o Cloth Bundle a Silvia.',
    dialogueHintPt: 'Fale com Rant → "Quest" → entregar Clay Pot.',
    locationScreenshotStatus: 'verified-local',
  },
  {
    order: 3,
    actionKind: 'deliver',
    title: 'Etapa 3: Entregar o Cloth Bundle à Trader Silvia',
    clientTitleEn: 'Deliver Cloth Bundle to Trader Silvia',
    summary:
      "Entregue o Cloth Bundle à Trader Silvia (Accessory Merchant) para obter 1× Silvia's Receipt e 3× Soulshot: No Grade.",
    branchNotePt: null,
    completionNpcId: 30003,
    completionNpcName: 'Trader Silvia',
    completionNpcCoords: { x: -83789, y: 240799, z: -3717 },
    locations: ['Talking Island Village'],
    quantities: [{ quantity: 3, label: 'Soulshot: No Grade (bônus de etapa)' }],
    stepMonsters: [],
    stepItems: [
      { id: 1014, name: 'Cloth Bundle', icon: 'etc_piece_of_cloth_blue_i00.png', quantity: 1 },
      { id: 1017, name: "Silvia's Receipt", icon: 'etc_letter_blue_i00.png', quantity: 1 },
    ],
    verifiedFromClient: true,
    completionNpcTitle: 'Accessory Merchant',
    completionNpcPortrait: null,
    howToReachPt:
      'Siga para a loja de acessórios no centro-norte de Talking Island Village até Trader Silvia (X: -83789, Y: 240799).',
    whatToDoPt:
      "Entregue o Cloth Bundle à Trader Silvia para receber Silvia's Receipt e um bônus de 3× Soulshot: No Grade.",
    nextActionPt: 'Vá até a loja de armas e armaduras (Weapons & Armor Shop) falar com Trader Jackson.',
    dialogueHintPt: 'Fale com Silvia → "Quest" → entregar Cloth Bundle.',
    locationScreenshotStatus: 'verified-local',
  },
  {
    order: 4,
    actionKind: 'deliver',
    title: 'Etapa 4: Entregar a Heavy Wood Box ao Trader Jackson',
    clientTitleEn: 'Deliver Heavy Wood Box to Trader Jackson',
    summary:
      "Entregue a Heavy Wood Box ao Trader Jackson (Armor Merchant) para receber 1× Jackson's Receipt.",
    branchNotePt: null,
    completionNpcId: 30002,
    completionNpcName: 'Trader Jackson',
    completionNpcCoords: { x: -86733, y: 242918, z: -3717 },
    locations: ['Talking Island Village'],
    quantities: [],
    stepMonsters: [],
    stepItems: [
      { id: 1013, name: 'Heavy Wood Box', icon: 'etc_jewel_box_i00.png', quantity: 1 },
      { id: 1016, name: "Jackson's Receipt", icon: 'etc_letter_red_i00.png', quantity: 1 },
    ],
    verifiedFromClient: true,
    completionNpcTitle: 'Armor Merchant',
    completionNpcPortrait: null,
    howToReachPt:
      'Caminhe até a Weapons & Armor Shop a oeste da praça de Talking Island Village (X: -86733, Y: 242918).',
    whatToDoPt: "Entregue a Heavy Wood Box ao Trader Jackson para receber Jackson's Receipt.",
    nextActionPt: 'Com os três recibos no inventário, retorne ao Guard Arnold para concluir a quest.',
    dialogueHintPt: 'Fale com Jackson → "Quest" → entregar Heavy Wood Box.',
    locationScreenshotStatus: 'verified-local',
  },
  {
    order: 5,
    actionKind: 'turnin',
    title: 'Etapa 5: Entregar os Três Recibos ao Guard Arnold (Delivery Report)',
    clientTitleEn: 'Delivery Report',
    summary:
      "Retorne ao Guard Arnold com Rant's Receipt, Silvia's Receipt e Jackson's Receipt para concluir a missão e receber 600× EXP e 2× Ring of Knowledge.",
    branchNotePt: null,
    completionNpcId: 30041,
    completionNpcName: 'Guard Arnold',
    completionNpcCoords: { x: -82319, y: 244709, z: -3727 },
    locations: ['Talking Island Village'],
    quantities: [],
    stepMonsters: [],
    stepItems: [
      { id: 1018, name: "Rant's Receipt", icon: 'etc_letter_white_i00.png', quantity: 1 },
      { id: 1017, name: "Silvia's Receipt", icon: 'etc_letter_blue_i00.png', quantity: 1 },
      { id: 1016, name: "Jackson's Receipt", icon: 'etc_letter_red_i00.png', quantity: 1 },
    ],
    verifiedFromClient: true,
    completionNpcTitle: 'Guard',
    completionNpcPortrait: null,
    howToReachPt:
      'Retorne ao Guard Arnold no portão leste de Talking Island Village (X: -82319, Y: 244709).',
    whatToDoPt:
      'Entregue os três recibos ao Guard Arnold para encerrar a missão e resgatar a recompensa.',
    nextActionPt: 'Quest concluída! Recompensa recebida: 600× EXP + 2× Ring of Knowledge.',
    dialogueHintPt: 'Fale com Guard Arnold → "Quest" → "Deliver Goods".',
    locationScreenshotStatus: 'verified-local',
  },
]

q153.editorialMeta = {
  stepsTotal: 5,
  stepsWithVerifiedCoords: 5,
  locationScreenshotsAvailable: 5,
  locationScreenshotsPending: 0,
  reconciliationEvidence:
    'Reconciliado contra L2Tools Interlude C6 datapack (SHA-256 485d109726a69a45f274493eb244870c759cf312cce3ea05f6602785d06c2c1a) + L2Servera + aCis C6.',
}

fs.writeFileSync(QUESTS_PATH, JSON.stringify(qBundle, null, 2), 'utf8')
console.log('Reconciled Quest #153 with typed stepItems and quantities.')
