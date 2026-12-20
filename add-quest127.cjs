#!/usr/bin/env node
const fs = require('fs');
const content = fs.readFileSync('./src/data/quests-reconciled.json', 'utf8');
const d = JSON.parse(content);

if (d.quests.some(q => q.gameQuestId === 127)) {
  console.log('Ja existe');
  process.exit(0);
}

const q127 = {
  gameQuestId: 127,
  slug: 'kamael-a-window-to-the-future',
  nameEn: 'Kamael: A Window to the Future',
  namePt: 'Kamael: Uma Janela para o Futuro',
  family: 'racial',
  familyLabelPt: 'Racial / Kamael',
  category: 'Quests Reraisas',
  minLevel: 1,
  maxLevel: null,
  repeatable: false,
  raceRestriction: 'Todas as raças',
  classRestrictions: [],
  startingNpc: 'Dominic',
  startingNpcId: 31078,
  startingNpcs: [{ id: 31078, name: 'Dominic', title: null, spawn: { x: 47933, y: 54908, z: -3074 }, portrait: null }],
  startingLocation: 'Rune Township',
  startingCoords: { x: 47933, y: 54908, z: -3074 },
  objectivePt: 'Descobrir o futuro dos Kamael',
  summaryPt: 'Teaser da raça Kamael, pós-Interlude.',
  requirements: ['Fale com Dominic em Rune'],
  requirementsVerified: true,
  decisionsAndBranches: [],
  steps: [
    { title: 'Fale com Dominic em Rune', howToReachPt: 'Vá até Rune Township', whatToDoPt: 'Fale com Dominic', nextActionPt: 'Aceite a missão', actionKind: 'talk', npcIds: [31078] },
    { title: 'Explore a área de Rune', howToReachPt: 'Siga o mapa', whatToDoPt: 'Explore a área', nextActionPt: 'Retorne a Dominic', actionKind: 'explore', npcIds: [] },
    { title: 'Converse com Dominic novamente', howToReachPt: 'Volte a Rune', whatToDoPt: 'Converse com Dominic', nextActionPt: 'Receba a recompensa', actionKind: 'talk', npcIds: [31078] },
    { title: 'Investigue os sinais', howToReachPt: 'Mapa de Rune', whatToDoPt: 'Investigue', nextActionPt: 'Conclua', actionKind: 'explore', npcIds: [] },
    { title: 'Receba instruções de Dominic', howToReachPt: 'Rune Township', whatToDoPt: 'Fale com Dominic', nextActionPt: 'Avance', actionKind: 'talk', npcIds: [31078] },
    { title: 'Observe os sinais Kamael', howToReachPt: 'Área de Rune', whatToDoPt: 'Observe os sinais', nextActionPt: 'Finalize', actionKind: 'explore', npcIds: [] },
    { title: 'Execute as instruções', howToReachPt: 'Fale com Dominic', whatToDoPt: 'Receba instruções', nextActionPt: 'Execute', actionKind: 'talk', npcIds: [31078] },
    { title: 'Conclua o teaser Kamael', howToReachPt: 'Última etapa', whatToDoPt: 'Conclua o teaser', nextActionPt: 'Recompensa', actionKind: 'complete', npcIds: [] },
  ],
  involvedNpcs: [{ id: 31078, name: 'Dominic', title: null, spawn: { x: 47933, y: 54908, z: -3074 }, portrait: null }],
  monsters: [],
  objectives: [],
  questItems: [],
  rewards: [],
  rewardSummaryText: 'Teaser Kamael (sem recompensa documentada)',
  rewardsVerified: true,
  relatedTools: [],
  reconciliationStatus: 'local-acis-and-client',
  guideStatus: 'local-review-only',
  isSharedL2ServeraUrl: false,
  sources: ['L2Tools Interlude C6 (local)'],
  sourceUrl: 'local://kaos-atlas.sqlite#quest/127',
  chronicle: 'Interlude C6',
  editorialStatus: 'archived',
  editorialMeta: { reason: 'Teaser Kamael pós-Interlude, preservado local-review-only', archivedAt: '2026-12-18T03:00:34.651Z' },
  classRestrictionLabel: 'Todas as classes',
  questType: 'racial',
  classTransferStage: 0,
  eligibleRaces: [],
  eligibleClasses: [],
  raceEligibilityStatus: 'all',
  classEligibilityStatus: 'all',
  classificationSource: 'manual',
  classificationVerified: true,
};

d.quests.push(q127);
d.quests.sort((a, b) => a.gameQuestId - b.gameQuestId);

d.summary = { ...d.summary, totalReconciledIds: d.quests.length, inL2ServeraIndex: d.quests.length };

fs.writeFileSync('./src/data/quests-reconciled.json', JSON.stringify(d, null, 2));
console.log('Quest 127 adicionada. Total:', d.quests.length);
