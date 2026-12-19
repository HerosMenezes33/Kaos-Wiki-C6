const d = require('./src/data/sets.json');
let ids = [];
d.sets.forEach(s => {
  s.pieces.forEach(p => {
    if (!ids.includes(p.itemId)) ids.push(p.itemId);
  });
});
console.log('Unique piece itemIds:', ids.length);
console.log('First 20:', ids.slice(0, 20));
