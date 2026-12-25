// Writes the benches into src/teams.js, between the bench:begin and bench:end marks.
// Sources: research/squads.txt (the first 18 clubs: full squads with starts; the first 16 nations: their latest and most-used elevens)
// and research/bench2.txt (every other team: "## id" then one line "number Name POS, ...", collected later).
// A bench is the keeper and the six outfield players with the most starts who are not in the game's eleven, one from each line at least.
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
globalThis.Sim = require(path.join(root, 'src/sim.js')); const Teams = require(path.join(root, 'src/teams.js'));
const LINE = { GK: 'GK', DEF: 'DEF', MID: 'MID', FWD: 'FWD', D: 'DEF', CB: 'DEF', LB: 'DEF', RB: 'DEF', LWB: 'DEF', RWB: 'DEF', M: 'MID', CM: 'MID', DM: 'MID', AM: 'MID', LM: 'MID', RM: 'MID', F: 'FWD', CF: 'FWD', LW: 'FWD', RW: 'FWD', ST: 'FWD' };
/* Names are compared without accents or capitals: Pulisic is Pulišić, Kang-in is Kang-In. */
const plain = n => n.toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const words = n => plain(n).replace(/[.]/g, ' ').split(/\s+/).filter(w => w.length >= 3);
/* Men who had left by December 2026: their old club's page no longer lists them and another club's does (research/people.txt). */
const GONE = { new: ['Woltemade'], avl: ['Martínez'], oma: ['Balerdi'], mon: ['Kehrer'], tot: ['Sarr'] };
/* Is this name one of the eleven? Yes if it shares a word with any of them: "Enzo Fernández" is the eleven's "Enzo". */
const inXI = id => { const set = new Set(); for (const p of team(id).players) for (const w of words(p.name)) set.add(w); return { has: name => words(name).some(w => set.has(w)) }; };
const text = fs.readFileSync(path.join(root, 'research/squads.txt'), 'utf8').split('\n'), out = {}, notes = [];
const team = id => Teams.TEAMS.find(t => t.id === id);
const pools = {}, short = n => { n = n.trim(); if (n.length > 14) n = n.split(' ').pop(); return n; };
function pick(id, pool) {      // pool: [{ num, name, pos, starts }] of players not in the eleven, best first within each line
  pools[id] = pool; for (const p of pool) p.name = short(p.name);
  const gk = pool.filter(p => p.pos === 'GK').slice(0, 1), rest = pool.filter(p => p.pos !== 'GK'), take = [];
  for (const line of ['DEF', 'MID', 'FWD']) { const p = rest.find(q => q.pos === line && !take.includes(q)); if (p) take.push(p); }
  for (const p of rest) if (take.length < 6 && !take.includes(p)) take.push(p);
  const order = { GK: 0, DEF: 1, MID: 2, FWD: 3 }, b = gk.concat(take).sort((a, c) => order[a.pos] - order[c.pos]); let n = 12;
  const used = new Set(team(id).players.map(p => p.num));
  for (const p of b) { if (!p.num || used.has(p.num)) { while (used.has(n)) n++; p.num = n; } used.add(p.num); }
  out[id] = b.map(p => p.num + ' ' + p.name + ' ' + p.pos + (p.ovr ? ' ' + p.ovr : '')).join(', '); 
}
for (let i = 0; i < text.length; i++) {
  let m = /^## ([a-z0-9]+)\s+\(updated/.exec(text[i]);
  if (m && team(m[1])) {      // a club: the next four lines are keepers, defenders, midfielders, forwards
    const xi = inXI(m[1]), pool = [];
    for (let k = 1; k <= 4 && text[i + k] && !text[i + k].startsWith('#'); k++) for (const e of text[i + k].split(';')) {
      const w = e.trim().split(' '); if (w.length < 5) continue; const starts = +w.pop(); w.pop(); const pos = LINE[w.pop()] || 'MID', num = +w.shift(), full = w.join(' '), alias = /^(.*)\((.*)\)$/.exec(full);
      if (!xi.has(alias ? alias[2] + ' ' + alias[1] : full)) pool.push({ num, name: alias ? alias[2].trim() : full, pos, starts });
    }
    pool.sort((a, b) => b.starts - a.starts); pick(m[1], pool); continue;
  }
  m = /^## ([a-z]+) pool: (.*)$/.exec(text[i]);
  if (m && team(m[1])) {      // a nation with its whole pool listed by line: the first few of each who are not in the eleven
    const xi = inXI(m[1]), pool = [];
    for (const g of m[2].split(';')) { const w = g.trim().split(' '), pos = LINE[w.shift()] || 'MID'; let n = 0; for (const e of w.join(' ').split(',')) { const q = e.trim().replace(/[?]/g, '').split(' '), num = /^\d+$/.test(q[q.length - 1]) ? +q.pop() : 0, name = q.join(' ').replace(/^[A-ZÇĞİÖŞÜ]\. /, ''); if (name && !xi.has(name) && n++ < (pos === 'GK' ? 1 : 3)) pool.push({ num, name, pos, starts: 0 }); } }
    pick(m[1], pool); continue;
  }
  m = /^## ([a-z]+) latest [^:]*: (.*?)\. Most-used/.exec(text[i]);
  if (m && team(m[1]) && !out[m[1]]) {      // a nation: whoever was in its latest eleven but is not in the game's
    const xi = inXI(m[1]), groups = m[2].split(';').map(g => g.split(',').map(s => s.trim()).filter(Boolean)), pool = [];
    groups.forEach((g, gi) => g.forEach(name => { if (!xi.has(name)) pool.push({ num: 0, name: name.replace(/^[A-ZÇĞİÖŞÜ]\. /, ''), pos: gi === 0 ? 'GK' : gi === 1 ? 'DEF' : gi === groups.length - 1 ? 'FWD' : 'MID', starts: 0 }); }));
    pick(m[1], pool);
  }
}
const extra = path.join(root, 'research/bench2.txt');
if (fs.existsSync(extra)) { let id = null; for (let l of fs.readFileSync(extra, 'utf8').split('\n')) { const m = /^## ([a-z0-9]+)/.exec(l); if (m) { id = m[1]; continue; } if (id && l.trim() && !l.startsWith('#') && team(id)) {
  const add = l.startsWith('+'); if (add) l = l.slice(1);      // "+ ..." adds to the bench found above instead of replacing it
  /* These lists were asked for without the eleven, so only an exact namesake is dropped; and a club's man is dropped if another club fields him (same name, same rating):
     the ratings pages are older than the elevens, and he has moved. */
  const low = plain, own = new Set(team(id).players.map(p => low(p.name)).concat((GONE[id] || []).map(low))), club = team(id).group !== 'nation';
  const moved = p => club && p.ovr && Teams.TEAMS.some(t => t.id !== id && t.group !== 'nation' && t.players.some(q => low(q.name) === low(p.name) && q.r && q.r.ovr === p.ovr));
  pick(id, (add ? pools[id] || [] : []).concat(l.split(',').map(e => { const w = e.trim().split(' '), ovr = /^\d+$/.test(w[w.length - 1]) ? +w.pop() : 0, pos = LINE[w.pop()] || 'MID', num = /^\d+$/.test(w[0]) ? +w.shift() : 0; return { num, name: w.join(' '), pos, starts: 0, ovr }; }).filter(p => { if (!p.name || own.has(low(p.name))) return false; if (moved(p)) { notes.push(id + ': ' + p.name + ' plays elsewhere'); return false; } return true; }))); id = null; } } }
const file = path.join(root, 'src/teams.js'), src = fs.readFileSync(file, 'utf8'), a = src.indexOf('/* bench:begin'), b = src.indexOf('/* bench:end */');
if (a < 0 || b < 0) throw new Error('marks not found in src/teams.js');
const body = Object.keys(out).map(id => '  ' + id + ': ' + JSON.stringify(out[id])).join(',\n');
fs.writeFileSync(file, src.slice(0, a) + '/* bench:begin (written by tools/bench.js; do not edit by hand) */\nvar BENCH = {\n' + body + '\n};\n' + src.slice(b));
const none = Teams.TEAMS.filter(t => t.group !== 'club' && !out[t.id]).map(t => t.id);
for (const id of Object.keys(out)) { const b = out[id].split(', '); if (b.length < 5) notes.push(id + ': only ' + b.length); if (!/ GK( \d+)?$/.test(b[0])) notes.push(id + ': no keeper'); for (const e of b) if (e.replace(/^\d+ /, '').replace(/ (GK|DEF|MID|FWD)( \d+)?$/, '').length > 14) notes.push(id + ': too long: ' + e); }
console.log(Object.keys(out).length + ' benches written; none yet for ' + none.length + ': ' + none.join(' ')); if (notes.length) console.log('short: ' + notes.join('; '));
