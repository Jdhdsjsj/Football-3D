// Builds the per-player ratings table for src/teams.js from the notes in research/ratings.txt (not shipped). Usage: node tools/ratings.js
const fs = require('fs'), path = require('path'); globalThis.Sim = require('../src/sim.js'); const T = require('../src/teams.js').TEAMS;
const R = {}; for (const l of fs.readFileSync(path.join(__dirname, '../research/ratings.txt'), 'utf8').split('\n')) { const m = /^([^#|][^|]*)\|(\w+)\|(\d+)\|([\d ]+)$/.exec(l.trim()); if (m) R[m[1]] = m[3] + ' ' + m[4].trim(); }
// names in a line-up that are written differently in the notes; '~NN' is my own estimate of an overall the pages did not have
const ALIAS = { '*': { 'Emi Martínez': 'Emi Martínez', 'Dias': 'Rúben Dias', 'Fernández': 'Enzo', 'Aydın': 'Oğuz Aydın', 'Simón': 'Unai Simón', 'Neto': 'Pedro Neto', 'Mendes': 'Nuno Mendes', 'L. Martínez': 'Lisandro', 'Fabián': 'Fabián Ruiz', 'Costa': 'Diogo Costa', 'Félix': 'João Félix', 'Neves': 'João Neves', 'Koné': 'Manu Koné', 'Brahim': 'Brahim Díaz', 'Kang-in': 'Kang-in', 'Díaz': 'Luis Díaz', 'G. Martín': 'Gerard Martín' },
  fen: { Brown: 'Archie Brown' }, ger: { Brown: 'N. Brown', Treu: '~76' }, mil: { Pavlović: 'S. Pavlović', Musah: '~76', Bartesaghi: '~75' }, int: { 'J. Martínez': '~80', Diouf: '~77' }, che: { Martínez: '~82' }, mun: { Yoro: '~81' }, gal: { Batrakov: '~78' },
   bra: { Danilo: '~80', 'D. Santos': '~79', Paquetá: '~82' }, sen: { Diatta: '~76' }, arg: { Giay: '~76' }, usa: { Freese: '~74', Freeman: '~73', Ream: '~74' } };
const out = [], miss = [];
for (const t of T) { if (t.group === 'club' || t.index >= 42) continue;      // the teams added later come from tools/teams2.js
  const row = t.players.map(p => { const a = (ALIAS[t.id] && ALIAS[t.id][p.name]) || ALIAS['*'][p.name] || p.name; if (a[0] === '~') return a; if (!R[a]) { miss.push(t.id + ':' + p.name); return '~?'; } return R[a]; }); out.push("  " + t.id + ": '" + row.join(',') + "'"); }
if (miss.length) console.error('NOT FOUND: ' + miss.join(', '));
console.log('var RATED = {\n' + out.join(',\n') + '\n};');
