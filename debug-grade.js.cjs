const d = require('./src/data/sets.json');
// Check first set structure
console.log('First set keys:', Object.keys(d.sets[0]));
console.log('First set grade:', d.sets[0].grade);
console.log('First set pieces count:', d.sets[0].pieces.length);
console.log('First piece keys:', d.sets[0].pieces.length > 0 ? Object.keys(d.sets[0].pieces[0]) : 'no pieces');
if (d.sets[0].pieces.length > 0) {
  console.log('First piece itemId:', d.sets[0].pieces[0].itemId);
  console.log('First piece name:', d.sets[0].pieces[0].name);
  console.log('First piece slot:', d.sets[0].pieces[0].slot);
  console.log('First piece pDef:', d.sets[0].pieces[0].pDef);
  console.log('First piece sDef:', d.sets[0].pieces[0].sDef);
}
