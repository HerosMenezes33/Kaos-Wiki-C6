const d = require('./src/data/sets.json');

// Current pilot batch from renderer
const pilotBatch = [
  { id: 7575, name: 'Draconic Bow', kind: 'weapon', grade: 'S' },
  { id: 6367, name: 'Angel Slayer', kind: 'weapon', grade: 'S' },
  { id: 6579, name: 'Arcana Mace', kind: 'weapon', grade: 'S' },
  { id: 6372, name: "Heaven's Divider", kind: 'weapon', grade: 'S' },
  { id: 6594, name: 'Shining Bow', kind: 'weapon', grade: 'S' },
  { id: 81, name: 'Dragon Slayer', kind: 'weapon', grade: 'A' },
  { id: 6373, name: 'Imperial Crusader Breastplate', kind: 'armor', grade: 'S' },
  { id: 6379, name: 'Draconic Leather Armor', kind: 'armor', grade: 'S' },
  { id: 6383, name: 'Major Arcana Robe', kind: 'armor', grade: 'S' },
  { id: 2376, name: 'Avadon Breastplate', kind: 'armor', grade: 'B' },
];

const pilotIds = new Set(pilotBatch.map(i => i.id));
const allPieceIds = new Set();
d.sets.forEach(s => { s.pieces.forEach(p => allPieceIds.add(p.itemId)); });

console.log('Pilot batch IDs:', [...pilotIds].sort((a,b) => a-b));
console.log('How many pilot IDs are in sets:', [...pilotIds].filter(id => allPieceIds.has(id)).length);
console.log('Missing from pilot (in sets but not in batch):');
const missing = [...allPieceIds].filter(id => !pilotIds.has(id));
console.log('Total missing:', missing.length);
console.log('First 20 missing:', missing.slice(0, 20));

// Check grade distribution of missing
const missingByGrade = {};
d.sets.forEach(s => {
  s.pieces.forEach(p => {
    if (!pilotIds.has(p.itemId)) {
      missingByGrade[p.grade] = (missingByGrade[p.grade] || 0) + 1;
    }
  });
});
console.log('Missing by grade:', missingByGrade);
