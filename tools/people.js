// Writes src/people.js: the age, position and country of every real club's players, and the rest of each squad.
// Source: research/people.txt ("@id page" then one line "number|name|position|age|nationality" per player), read from the squad pages
// of starting11.com in December 2026. Each man in the game's eleven and on its bench is matched to his line there: by name, then by a
// shared word of the name, then by shirt number (the game calls some players by a first name or a nickname). Whoever is left over is
// "the rest of the squad": real players the game did not have before.
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
globalThis.Sim = require(path.join(root, 'src/sim.js')); const Teams = require(path.join(root, 'src/teams.js'));
const NAT = {
  Turkey: 'TUR', Brazil: 'BRA', England: 'ENG', Netherlands: 'NED', Ghana: 'GHA', Germany: 'GER', Portugal: 'POR', Slovakia: 'SVK', Serbia: 'SRB', France: 'FRA', Spain: 'ESP', Belgium: 'BEL', Kosovo: 'KOS', Mali: 'MLI',
  Senegal: 'SEN', Colombia: 'COL', Hungary: 'HUN', "Côte d'Ivoire": 'CIV', 'Ivory Coast': 'CIV', Uruguay: 'URU', 'Guinea-Bissau': 'GNB', Russia: 'RUS', Gabon: 'GAB', Sweden: 'SWE', Nigeria: 'NGA', Romania: 'ROU', Panama: 'PAN',
  Benin: 'BEN', Czechia: 'CZE', Italy: 'ITA', 'South Korea': 'KOR', Austria: 'AUT', Cameroon: 'CMR', Montenegro: 'MNE', Ukraine: 'UKR', Albania: 'ALB', Morocco: 'MAR', Egypt: 'EGY', Poland: 'POL', Georgia: 'GEO',
  'Bosnia and Herzegovina': 'BIH', Uzbekistan: 'UZB', Denmark: 'DEN', Croatia: 'CRO', Iceland: 'ISL', Scotland: 'SCO', Guinea: 'GUI', Gambia: 'GAM', 'North Macedonia': 'MKD', Switzerland: 'SUI', Tanzania: 'TAN',
  'Republic of Ireland': 'IRL', Ireland: 'IRL', Greece: 'GRE', Tunisia: 'TUN', Suriname: 'SUR', Norway: 'NOR', Angola: 'ANG', Honduras: 'HON', Congo: 'CGO', 'DR Congo': 'COD', Uzbekistan_: 'UZB', Kosovo_: 'KOS',
  'Curaçao': 'CUW', Jamaica: 'JAM', Azerbaijan: 'AZE', Bulgaria: 'BUL', Israel: 'ISR', Comoros: 'COM', Madagascar: 'MAD', Iraq: 'IRQ', Venezuela: 'VEN', Canada: 'CAN', Japan: 'JPN', Ecuador: 'ECU', 'Northern Ireland': 'NIR',
  Argentina: 'ARG', Armenia: 'ARM', Algeria: 'ALG', USA: 'USA', 'United States': 'USA', Slovenia: 'SVN', Luxembourg: 'LUX', Wales: 'WAL', 'Cape Verde': 'CPV', 'Burkina Faso': 'BFA', 'Central African Republic': 'CTA',
  Finland: 'FIN', Australia: 'AUS', Thailand: 'THA', Mexico: 'MEX', Mozambique: 'MOZ', 'Saudi Arabia': 'KSA', Paraguay: 'PAR', Haiti: 'HAI', Greece_: 'GRE'
};
const CODES = new Set(Object.values(NAT)), LINE = { GK: 'GK', LB: 'DEF', RB: 'DEF', CB: 'DEF', DF: 'DEF', DM: 'MID', CM: 'MID', AM: 'MID', LW: 'FWD', RW: 'FWD', FW: 'FWD', CF: 'FWD' };
const plain = s => s.toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/ø/g, 'o').replace(/ł/g, 'l').replace(/đ/g, 'd').replace(/ß/g, 'ss').replace(/æ/g, 'ae').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const words = s => plain(s).split(' ').filter(w => w.length >= 3);
const short = n => { n = n.trim(); if (n.length > 14 && n.includes(' ')) n = n.split(' ').pop(); if (n.length > 14 && n.includes('-')) n = n.split('-').pop(); return n.slice(0, 14); };

const squads = {}; let cur = null;
for (const l of fs.readFileSync(path.join(root, 'research/people.txt'), 'utf8').split('\n')) {
  if (!l.trim() || l[0] === '#') continue;
  if (l[0] === '@') { cur = squads[l.slice(1).split(' ')[0]] = []; continue; }
  const f = l.split('|'); if (f.length < 5) throw new Error('bad line: ' + l);
  const nat = f[4].trim(), age = +f[3], code = /^[A-Z]{3}$/.test(nat) && CODES.has(nat) ? nat : nat.toLowerCase() === 'unknown' || !nat ? '' : NAT[nat];
  if (code === undefined) throw new Error('unknown country: ' + nat + ' in ' + l);
  if (!LINE[f[2]]) throw new Error('unknown position: ' + l);
  cur.push({ num: /^\d+$/.test(f[0]) ? +f[0] : 0, name: f[1].trim(), pos: f[2], age: age >= 15 && age <= 45 ? age : 0, nat: code });
}

/* Where a man of the eleven plays, from his place in the shape: y below nought is the right of the pitch. */
function slotPos(role, x, y) {
  if (role === 'GK') return 'GK';
  if (role === 'DEF') return Math.abs(y) > 0.5 ? (y < 0 ? 'RB' : 'LB') : 'CB';
  if (role === 'MID') return x < -0.2 ? 'DM' : x > 0.02 ? 'AM' : 'CM';
  return Math.abs(y) > 0.5 ? (y < 0 ? 'RW' : 'LW') : 'CF';
}
const GENERIC = { GK: 'GK', DEF: 'DF', MID: 'CM', FWD: 'FW' }, out = {}, notes = [], seen2 = [], count = { name: 0, word: 0, num: 0, none: 0, rest: 0 };
const REAL = Teams.TEAMS.filter(x => x.group === 'real');
for (const t of REAL) {
  const rows = squads[t.id]; if (!rows) throw new Error('no squad for ' + t.id);
  /* A shirt number is the man's own in every eleven, and on the benches of the first eighteen clubs (read with their numbers); the later
     benches were read from ratings lists and given spare numbers, which say nothing about who the man is. */
  const form = Sim.FORMATIONS[t.formation], early = REAL.indexOf(t) < 18;
  const men = t.players.map((p, k) => ({ p, role: form[k][0], want: slotPos(form[k][0], form[k][1], form[k][2]), real: true })).concat(t.bench.map(p => ({ p, role: p.pos, want: null, real: early })));
  const free = r => !r.used, gkOk = (m, r) => (m.role === 'GK') === (r.pos === 'GK');
  const take = (m, r, how) => { m.row = r; r.used = true; count[how]++; };
  // 1: the same name and number; 2: the same name; 3: a shared word of the name; 4: the same shirt number
  const bare = n => plain(n).replace(/^[a-z] /, ''), ALIAS = { 'hil:Al Dawsari': 'S. Al Dawsari', 'nas:Al Sharari': 'N. Al Sharari', 'pto:Hwang': 'In-Beom', 'vil:Júnior': 'Luíz' };      // the 80-rated Al Dawsari is Salem; of the two Al Shararis, the one with a first-team number (a guess); Hwang In-beom; Luiz Júnior
  for (const pass of ['both', 'name', 'word', 'num']) for (const m of men) {
    if (m.row) continue;
    let c = rows.filter(free).filter(r => gkOk(m, r));
    const alias = ALIAS[t.id + ':' + m.p.name];
    if (alias) c = c.filter(r => r.name === alias);
    else if (pass === 'both') c = c.filter(r => bare(r.name) === bare(m.p.name) && r.num && r.num === m.p.num);
    else if (pass === 'name') c = c.filter(r => bare(r.name) === bare(m.p.name));
    else if (pass === 'word') { const w = new Set(words(m.p.name)); c = c.filter(r => words(r.name).some(x => w.has(x))); }
    else c = m.real ? c.filter(r => r.num && r.num === m.p.num) : [];
    if (!c.length) continue;
    const same = c.filter(r => r.num && r.num === m.p.num);
    if (pass !== 'num' && c.length > 1 && !same.length) { const line = c.filter(r => LINE[r.pos] === m.role); if (line.length === 1) c = line; else { if (pass === 'word') notes.push(t.id + ': ' + m.p.name + ' could be ' + c.map(r => r.num + ' ' + r.name).join(' or ')); continue; } }
    const r = same[0] || c[0];
    if (pass === 'word' || pass === 'num') seen2.push(t.id + ' ' + pass + ': ' + m.p.num + ' ' + m.p.name + ' (' + m.role + ') = ' + r.num + ' ' + r.name + ' ' + r.pos + ' ' + r.age + ' ' + r.nat);
    take(m, r, pass === 'both' ? 'name' : pass);
  }
  const cell = m => {
    if (!m.row) { count.none++; notes.push(t.id + ': no line for ' + m.p.num + ' ' + m.p.name); return (m.want || GENERIC[m.role]) + ' ? ?'; }
    const r = m.row, fits = LINE[r.pos] === m.role && r.pos !== 'DF' && r.pos !== 'FW';
    /* in the eleven he is where the game puts him: a full-back's side comes from the shape even if the page calls him a centre-back */
    let pos = m.want ? (fits && (m.role !== 'DEF' || (r.pos === 'CB') === (m.want === 'CB')) && (m.role !== 'FWD' || (r.pos === 'CF') === (m.want === 'CF')) ? r.pos : m.want) : (fits ? r.pos : GENERIC[m.role]);
    return pos + ' ' + (r.age || '?') + ' ' + (r.nat || '?');
  };
  const parts = men.map((m, k) => (k < 11 ? 'x' : 'b') + ' ' + cell(m));
  const taken = new Set(t.players.concat(t.bench).map(p => plain(p.name))), nums = new Set(t.players.concat(t.bench).map(p => p.num)), seen = new Set();
  for (const r of rows.filter(free)) {
    const name = short(r.name.replace(/^([A-ZÇĞİÖŞÜ])\. /, (m, a) => rows.filter(q => q !== r && plain(q.name).replace(/^[a-z] /, '') === plain(r.name).replace(/^[a-z] /, '')).length ? m : ''));      // "B. Yılmaz" keeps its initial only beside a namesake
    if (taken.has(plain(name)) || seen.has(plain(name))) { notes.push(t.id + ': left out ' + r.num + ' ' + r.name + ' (a namesake is in the game)'); continue; }
    seen.add(plain(name)); let num = r.num; if (num && nums.has(num)) num = 0; if (num) nums.add(num);
    parts.push('r ' + (num || '-') + ' ' + name + ' ' + r.pos + ' ' + (r.age || '?') + ' ' + (r.nat || '?')); count.rest++;
  }
  out[t.id] = parts.join(';');
}

const names = {}; for (const k of Object.keys(NAT)) if (!k.endsWith('_') && !names[NAT[k]]) names[NAT[k]] = k;
names.CIV = "Côte d'Ivoire"; names.IRL = 'Ireland'; names.USA = 'United States';
const file = path.join(root, 'src/people.js'), body = Object.keys(out).map(id => '  ' + id + ': ' + JSON.stringify(out[id])).join(',\n');
const natBody = Object.keys(names).sort().map(c => c + ': ' + JSON.stringify(names[c])).join(', ');
const head = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
if (!head) throw new Error('src/people.js is missing: it holds the code around the data');
const a = head.indexOf('/* people:begin'), b = head.indexOf('/* people:end */');
if (a < 0 || b < 0) throw new Error('marks not found in src/people.js');
fs.writeFileSync(file, head.slice(0, a) + '/* people:begin (written by tools/people.js; do not edit by hand) */\nvar DATA = {\n' + body + '\n};\nvar NAT = { ' + natBody + ' };\n' + head.slice(b));
console.log(Object.keys(out).length + ' clubs: ' + count.name + ' by name, ' + count.word + ' by a word, ' + count.num + ' by number, ' + count.none + ' not found; ' + count.rest + ' more players');
if (process.argv.includes('--why')) console.log(seen2.join('\n'));
if (notes.length) console.log(notes.join('\n'));
