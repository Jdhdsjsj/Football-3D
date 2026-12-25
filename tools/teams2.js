// Turns the notes in research/teams2.txt (not shipped) into the line-ups and ratings of the teams added in December 2026, and writes them into src/teams.js
// between the two "teams2" marker comments. Usage: node tools/teams2.js
const fs = require('fs'), path = require('path');
const NUM = { '4-2-3-1': [1, 2, 4, 5, 3, 6, 8, 7, 10, 11, 9], '4-3-3': [1, 2, 4, 5, 3, 6, 8, 10, 7, 9, 11], '4-4-2': [1, 2, 4, 5, 3, 7, 8, 6, 10, 9, 11], '3-5-2': [1, 2, 5, 4, 7, 8, 6, 11, 3, 9, 10] };
const xi = [], rated = []; let cur = null;
const flush = () => { if (!cur) return; if (cur.rows.length !== 11) throw new Error(cur.id + ' has ' + cur.rows.length + ' players');
  xi.push('  ' + cur.id + ': "' + cur.form + '|' + cur.rows.map((r, i) => (cur.nation ? NUM[cur.form][i] : r.num) + ' ' + r.name).join(', ') + '"');
  rated.push("  " + cur.id + ": '" + cur.rows.map(r => r.rate).join(',') + "'"); };
for (const raw of fs.readFileSync(path.join(__dirname, '../research/teams2.txt'), 'utf8').split('\n')) {
  const line = raw.trim(), h = /^## (\w+) (\S+)( nation)?$/.exec(line);
  if (h) { flush(); if (!NUM[h[2]]) throw new Error('unknown shape ' + h[2]); cur = { id: h[1], form: h[2], nation: !!h[3], rows: [] }; continue; }
  if (!line || line[0] === '#') continue;
  const m = /^(?:(\d+) )?([^|]+)\|(~\d+|\d+\|[\d ]+)$/.exec(line); if (!m || !cur) throw new Error('cannot read: ' + line);
  if (!cur.nation && !m[1]) throw new Error(cur.id + ': no shirt number for ' + m[2]);
  const rate = m[3][0] === '~' ? m[3] : m[3].replace('|', ' ').trim(); if (rate[0] !== '~' && rate.split(' ').length !== 7) throw new Error(cur.id + ' ' + m[2] + ': ' + rate);
  cur.rows.push({ num: m[1], name: m[2].trim(), rate });
}
flush();
const file = path.join(__dirname, '../src/teams.js'), src = fs.readFileSync(file, 'utf8'), a = src.indexOf('/* teams2:begin'), b = src.indexOf('/* teams2:end */');
if (a < 0 || b < 0) throw new Error('markers not found in src/teams.js');
const head = src.slice(a, src.indexOf('\n', a) + 1);
fs.writeFileSync(file, src.slice(0, a) + head + 'var XI2 = {\n' + xi.join(',\n') + '\n};\nvar RATED2 = {\n' + rated.join(',\n') + '\n};\n' + src.slice(b));
console.log('wrote ' + xi.length + ' teams');
