/**
 * Reconcile Quest #127 "Kamael: A Window to the Future" into src/data/quests-reconciled.json
 * Verified strictly against:
 *  - L2Tools Interlude C6 local raw archive:
 *    URL: https://l2tools.org/interlude/quests/127/kamael-a-window-to-the-future
 *    SHA-256: 8e902a2f2a8e6e47deacd550a6dff0d1bca6bf016042c9fb5c24c80c7a163300
 *  - Local Interlude C6 SQLite spawns (database/kaos-atlas.sqlite -> l2_npcs + l2_spawns):
 *    Dominic (#31350, Rune), Klaus Blackbird (#30187, Oren), Alder (#32092, Schuttgart),
 *    Aklan (#31288, Goddard), Oltlin (#30862, Aden), Juris (#30113, Giran), Sir Kristof Rodemai (#30756, Giran).
 */
import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const QUESTS_PATH = path.join(ROOT, 'src/data/quests-reconciled.json')

const data = JSON.parse(fs.readFileSync(QUESTS_PATH, 'utf8'))

const quest127 = {
  id: 'q-127',
  gameQuestId: 127,
  legacySlugId: 'kamael-a-window-to-the-future',
  slug: 'kamael-a-window-to-the-future',
  nameEn: 'Kamael: A Window to the Future',
  namePt: 'Kamael: Uma Janela para o Futuro',
  family: 'general',
  familyLabelPt: 'Quests Especiais / Lore C6',
  category: 'Quests Especiais',
  questType: 'special',
  repeatable: false,
  minLevel: 1,
  maxLevel: null,
  raceRestriction: 'Todas as raças',
  eligibleRaces: ['human', 'elf', 'dark-elf', 'orc', 'dwarf'],
  raceEligibilityStatus: 'universal',
  classRestrictions: [],
  eligibleClasses: [],
  classEligibilityStatus: 'universal',
  startingNpc: 'Priest Dominic',
  startingNpcId: 31350,
  startingLocation: 'Rune Township',
  startingCoords: { x: 35416, y: -48076, z: 899 },
  startingNpcs: [
    { id: 31350, name: 'Priest Dominic', title: 'Priest', location: 'Rune Township', coords: { x: 35416, y: -48076, z: 899 } },
  ],
  objectivePt:
    'Atenda ao chamado confidencial de Priest Dominic em Rune Township e visite representantes das cinco raças (Oren, Schuttgart, Goddard, Aden e Giran) para descobrir a posição de cada povo sobre a chegada dos Kamael.',
  summaryPt:
    'Quest #127 de Lineage II Interlude C6 (nível 1+, execução única), conectando 6 grandes cidades de Aden e Elmore com deslocamentos combinados de caminhada, Gatekeeper e Scroll of Escape.',
  requirements: ['Nível mínimo: 1+'],
  requirementsVerified: true,
  decisionsAndBranches: [],
  rewardSummaryText:
    'Sem recompensa final fixa documentada no dataset Interlude C6 (gera 5× Mark of the Future durante a etapa diplomática em Giran).',
  rewards: [],
  questItems: [
    { id: 8939, name: 'Mark of the Future', icon: 'etc_letter_red_i00.png' },
  ],
  monsters: [],
  involvedNpcs: [
    { id: 31350, name: 'Priest Dominic', title: 'Priest', isStart: true, spawn: { x: 35416, y: -48076, z: 899 } },
    { id: 30187, name: 'Grand Master Klaus Blackbird', title: 'Grand Master', isStart: false, spawn: { x: 79183, y: 56947, z: -1510 } },
    { id: 32092, name: 'Warehouse Chief Alder', title: 'Warehouse Chief', isStart: false, spawn: { x: 88529, y: -140816, z: -1527 } },
    { id: 31288, name: 'High Prefect Aklan', title: 'High Prefect', isStart: false, spawn: { x: 144204, y: -55780, z: -2965 } },
    { id: 30862, name: 'Grand Master Oltlin', title: 'Grand Master', isStart: false, spawn: { x: 143776, y: 23936, z: -2118 } },
    { id: 30113, name: 'Magister Juris', title: 'Magister', isStart: false, spawn: { x: 85253, y: 153153, z: -3494 } },
    { id: 30756, name: 'Sir Kristof Rodemai', title: null, isStart: false, spawn: { x: 84521, y: 146372, z: -3404 } },
  ],
  steps: [
    {
      order: 1,
      title: 'Etapa 1: Falar com Priest Dominic em Rune Township',
      clientTitleEn: 'Meet Priest Dominic',
      summary: 'Fale com Priest Dominic no templo de Rune Township para iniciar a investigação diplomática sobre os Kamael.',
      howToReachPt: 'Encontre Priest Dominic em Rune Township (X: 35416, Y: -48076).',
      whatToDoPt: 'Aceite a missão confidencial de Priest Dominic. Ele o instruirá a procurar Grand Master Klaus Blackbird em Town of Oren.',
      dialogueHintPt: 'Fale com Dominic → "Quest" → "Kamael: A Window to the Future".',
      nextActionPt: 'Viaje de Rune Township até Town of Oren (via Gatekeeper ou estrada) para encontrar Grand Master Klaus Blackbird.',
      completionNpcId: 31350,
      completionNpcName: 'Priest Dominic',
      completionNpcTitle: 'Priest',
      completionNpcCoords: { x: 35416, y: -48076, z: 899 },
      locations: ['Rune Township'],
      quantities: [],
      stepItems: [],
      stepMonsters: [],
    },
    {
      order: 2,
      title: 'Etapa 2: Consultar Grand Master Klaus Blackbird em Oren',
      clientTitleEn: 'Klaus Blackbird in Town of Oren',
      summary: 'Ouça a posição dos Humanos com Grand Master Klaus Blackbird na Warrior Guild de Town of Oren.',
      howToReachPt: 'Siga para a Warrior Guild de Town of Oren (X: 79183, Y: 56947).',
      whatToDoPt: 'Converse com Klaus Blackbird sobre a autoridade sobre os Kamael e receba a incumbência de ouvir as demais raças.',
      dialogueHintPt: 'Fale com Klaus Blackbird → "Quest".',
      nextActionPt: 'Viaje até Town of Schuttgart para ouvir o representante dos Anões, Warehouse Chief Alder.',
      completionNpcId: 30187,
      completionNpcName: 'Grand Master Klaus Blackbird',
      completionNpcTitle: 'Grand Master',
      completionNpcCoords: { x: 79183, y: 56947, z: -1510 },
      locations: ['Town of Oren'],
      quantities: [],
      stepItems: [],
      stepMonsters: [],
    },
    {
      order: 3,
      title: 'Etapa 3: Posição dos Anões com Warehouse Chief Alder',
      clientTitleEn: 'Enter the Dwarves (Schuttgart)',
      summary: 'Visite Warehouse Chief Alder em Town of Schuttgart para registrar a posição da Iron Gate Guild.',
      howToReachPt: 'Vá ao armazém central de Town of Schuttgart (X: 88529, Y: -140816).',
      whatToDoPt: 'Ouça as condições da Iron Gate Guild apresentadas por Warehouse Chief Alder.',
      dialogueHintPt: 'Fale com Alder → "Quest".',
      nextActionPt: 'Siga para Town of Goddard para falar com High Prefect Aklan.',
      completionNpcId: 32092,
      completionNpcName: 'Warehouse Chief Alder',
      completionNpcTitle: 'Warehouse Chief',
      completionNpcCoords: { x: 88529, y: -140816, z: -1527 },
      locations: ['Town of Schuttgart'],
      quantities: [],
      stepItems: [],
      stepMonsters: [],
    },
    {
      order: 4,
      title: 'Etapa 4: Posição dos Orcs com High Prefect Aklan',
      clientTitleEn: 'High Prefect Aklan (Goddard)',
      summary: 'Converse com High Prefect Aklan em Town of Goddard sobre a postura neutra e fraterna dos Orcs.',
      howToReachPt: 'Siga para a Orc Guild de Town of Goddard (X: 144204, Y: -55780).',
      whatToDoPt: 'Registre o posicionamento dos Orcs com High Prefect Aklan.',
      dialogueHintPt: 'Fale com Aklan → "Quest".',
      nextActionPt: 'Viaje para Town of Aden para encontrar Grand Master Oltlin.',
      completionNpcId: 31288,
      completionNpcName: 'High Prefect Aklan',
      completionNpcTitle: 'High Prefect',
      completionNpcCoords: { x: 144204, y: -55780, z: -2965 },
      locations: ['Town of Goddard'],
      quantities: [],
      stepItems: [],
      stepMonsters: [],
    },
    {
      order: 5,
      title: 'Etapa 5: Posição dos Dark Elves com Grand Master Oltlin',
      clientTitleEn: 'The Dissatisfaction of the Dark Elves (Aden)',
      summary: 'Visite Grand Master Oltlin na Dark Elf Guild de Town of Aden para registrar a demanda dos Dark Elves.',
      howToReachPt: 'Dirija-se à Dark Elf Guild em Town of Aden (X: 143776, Y: 23936).',
      whatToDoPt: 'Ouça Oltlin sobre a integração plena entre Dark Elves e Kamael.',
      dialogueHintPt: 'Fale com Oltlin → "Quest".',
      nextActionPt: 'Viaje até Giran Castle Town para consultar o representante élfico, Magister Juris.',
      completionNpcId: 30862,
      completionNpcName: 'Grand Master Oltlin',
      completionNpcTitle: 'Grand Master',
      completionNpcCoords: { x: 143776, y: 23936, z: -2118 },
      locations: ['Town of Aden'],
      quantities: [],
      stepItems: [],
      stepMonsters: [],
    },
    {
      order: 6,
      title: 'Etapa 6: Posição dos Elfos com Magister Juris em Giran',
      clientTitleEn: 'Magister Juris & 5 Marks of the Future',
      summary: 'Converse com Magister Juris em Giran Castle Town e receba as 5 Marks of the Future.',
      howToReachPt: 'Entre na Magic Guild / Temple de Giran Castle Town (X: 85253, Y: 153153).',
      whatToDoPt: 'Fale com Magister Juris para obter as 5 Marks of the Future e a indicação de procurar Sir Kristof Rodemai.',
      dialogueHintPt: 'Fale com Juris → "Quest".',
      nextActionPt: 'Caminhe dentro de Giran Castle Town até Sir Kristof Rodemai.',
      completionNpcId: 30113,
      completionNpcName: 'Magister Juris',
      completionNpcTitle: 'Magister',
      completionNpcCoords: { x: 85253, y: 153153, z: -3494 },
      locations: ['Giran Castle Town'],
      quantities: [{ quantity: 5, label: 'Mark of the Future' }],
      stepItems: [{ id: 8939, name: 'Mark of the Future', icon: 'etc_letter_red_i00.png', quantity: 5 }],
      stepMonsters: [],
    },
    {
      order: 7,
      title: 'Etapa 7: Relato de Sir Kristof Rodemai em Giran',
      clientTitleEn: 'Sir Kristof Rodemai',
      summary: 'Ouça o relato detalhado de Sir Kristof Rodemai sobre a ilha dos Kamael e fale novamente com ele após sua reflexão.',
      howToReachPt: 'Caminhe até Sir Kristof Rodemai na praça de Giran Castle Town (X: 84521, Y: 146372).',
      whatToDoPt: 'Converse com Sir Kristof Rodemai para ouvir sua profecia sobre a chegada iminente dos Kamael.',
      dialogueHintPt: 'Fale com Sir Kristof Rodemai → "Quest" (duas interações).',
      nextActionPt: 'Retorne a Rune Township (via Gatekeeper ou Scroll of Escape) para entregar o relatório final a Priest Dominic.',
      completionNpcId: 30756,
      completionNpcName: 'Sir Kristof Rodemai',
      completionNpcTitle: null,
      completionNpcCoords: { x: 84521, y: 146372, z: -3404 },
      locations: ['Giran Castle Town'],
      quantities: [],
      stepItems: [],
      stepMonsters: [],
    },
    {
      order: 8,
      title: 'Etapa 8: Retornar a Priest Dominic em Rune Township',
      clientTitleEn: 'Return to Priest Dominic',
      summary: 'Entregue o relatório consolidado das cinco raças a Priest Dominic em Rune Township para concluir a quest.',
      howToReachPt: 'Retorne ao templo de Rune Township (X: 35416, Y: -48076).',
      whatToDoPt: 'Converse com Priest Dominic para encerrar a missão diplomática.',
      dialogueHintPt: 'Fale com Dominic → "Quest" → "Kamael: A Window to the Future".',
      nextActionPt: 'Quest concluída!',
      completionNpcId: 31350,
      completionNpcName: 'Priest Dominic',
      completionNpcTitle: 'Priest',
      completionNpcCoords: { x: 35416, y: -48076, z: 899 },
      locations: ['Rune Township'],
      quantities: [],
      stepItems: [],
      stepMonsters: [],
    },
  ],
  editorialStatus: 'verified-guide',
  verifiedFromClient: true,
  rewardsVerified: true,
  objectives: [
    'Consultar os representantes das cinco raças (Oren, Schuttgart, Goddard, Aden e Giran) sobre a chegada dos Kamael.',
    'Coletar 5× Mark of the Future com Magister Juris em Giran Castle Town e ouvir Sir Kristof Rodemai.',
    'Retornar a Priest Dominic em Rune Township com o relatório final.',
  ],
  relatedTools: ['/craft/teleport', '/map/kamael-a-window-to-the-future'],
  reconciliationStatus: 'l2tools-sqlite-confirmed',
  guideStatus: 'verified-playable',
  isSharedL2ServeraUrl: false,
  divergences: [],
  gaps: [],
  sourceId: 'l2tools-interlude-c6+kaos-sqlite',
  sourceUrl: 'https://l2tools.org/interlude/quests/127/kamael-a-window-to-the-future',
  chronicle: 'Interlude C6',
  editorialMeta: {
    stepsTotal: 8,
    stepsWithVerifiedCoords: 8,
    locationScreenshotsAvailable: 0,
    locationScreenshotsPending: 0,
    reconciliationEvidence:
      'L2Tools Interlude C6 (SHA-256 8e902a2f2a8e6e47deacd550a6dff0d1bca6bf016042c9fb5c24c80c7a163300) + kaos-atlas.sqlite (l2_npcs + l2_spawns).',
  },
  classRestrictionLabel: 'Todas',
  classTransferStage: null,
  classificationSource: 'l2tools+sqlite+c6-canonical',
  classificationVerified: true,
  sources: ['l2tools-interlude-c6', 'kaos-sqlite-c6'],
  sourceAuditNote:
    'Reconciliada a partir de L2Tools Interlude C6 (SHA-256 8e902a2f2a8e6e47deacd550a6dff0d1bca6bf016042c9fb5c24c80c7a163300) e coordenadas verificadas em kaos-atlas.sqlite (l2_npcs + l2_spawns).',
}

const existingIdx = data.quests.findIndex((q) => q.gameQuestId === 127)
if (existingIdx >= 0) {
  data.quests[existingIdx] = quest127
} else {
  data.quests.push(quest127)
}

if (Array.isArray(data.archivedIncompatible)) {
  data.archivedIncompatible = data.archivedIncompatible.filter((q) => q.gameQuestId !== 127)
}
if (data.summary && typeof data.summary === 'object') {
  data.summary.total = data.quests.length
}

fs.writeFileSync(QUESTS_PATH, JSON.stringify(data, null, 2), 'utf8')
console.log('Reconciled Quest #127 Kamael: A Window to the Future. Total active C6 quests:', data.quests.length)
