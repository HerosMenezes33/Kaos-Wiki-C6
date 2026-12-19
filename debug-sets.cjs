const d = require('./src/data/sets.json');
console.log('Sets:', d.sets.length);
console.log('Total pieces:', d.sets.reduce((s, p) => s + p.pieces.length, 0));
const grades = {};
const types = {};
d.sets.forEach(p => {
  grades[p.grade] = (grades[p.grade] || 0) + 1;
  types[p.armorType] = (types[p.armorType] || 0) + 1;
});
console.log('Grades:', grades);
console.log('Types:', types);
