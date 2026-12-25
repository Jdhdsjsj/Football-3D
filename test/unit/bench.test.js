// The benches: who can come on for each side.
const test = require('node:test'), assert = require('node:assert');
globalThis.Sim = require('../../src/sim.js');
const Teams = require('../../src/teams.js'), T = Teams.TEAMS;
const NONE = [];      // sides with nobody to bring on, because no squad list was found: none now

test('every side has men to bring on, one keeper among them and he comes first', () => {
  for (const t of T) {
    if (NONE.includes(t.id)) { assert.strictEqual(t.bench.length, 0, t.id); continue; }
    assert.ok(t.bench.length >= 5 && t.bench.length <= 7, t.id + ' has ' + t.bench.length);
    assert.deepStrictEqual(t.bench.map(p => p.pos === 'GK'), t.bench.map((p, i) => i === 0), t.id + ': ' + t.bench.map(p => p.pos).join(' '));
    for (const p of t.bench) assert.ok(['GK', 'DEF', 'MID', 'FWD'].includes(p.pos), t.id + ' ' + p.name + ' ' + p.pos);
  }
});

test('nobody both starts and sits on the bench; names and shirt numbers are one of a kind within a squad', () => {
  for (const t of T) {
    const plain = n => n.toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '');      // Pulisic is Pulišić, Kang-in is Kang-In
    const all = t.players.concat(t.bench), names = new Set(all.map(p => plain(p.name))), nums = new Set(all.map(p => p.num));
    assert.strictEqual(names.size, all.length, t.id + ' names: ' + all.map(p => p.name).join(', '));
    assert.strictEqual(nums.size, all.length, t.id + ' numbers: ' + all.map(p => p.num).join(' '));
    for (const p of t.bench) assert.ok(p.num >= 1 && p.num <= 99, t.id + ' ' + p.name + ' #' + p.num);
  }
});

test('a name on the bench is never cut short', () => {
  for (const id of Object.keys(Teams.BENCH)) {
    const t = T.find(x => x.id === id), want = Teams.BENCH[id].split(', ').map(e => e.replace(/^\d+ /, '').replace(/ (GK|DEF|MID|FWD)( \d+)?$/, ''));
    assert.deepStrictEqual(t.bench.map(p => p.name), want, id);
  }
});

test('a rating that was looked up is kept; a guessed one is marked and sits below the weakest starter of that line', () => {
  const tot = T.find(t => t.id === 'tot'), mad = tot.bench.find(p => p.name === 'Maddison');
  assert.strictEqual(mad.r.ovr, 82); assert.ok(!mad.r.est);
  const fen = T.find(t => t.id === 'fen');
  assert.ok(fen.bench.length >= 5 && fen.bench.every(p => p.r.est), 'no ratings were looked up for this bench');
  for (const t of T) for (const p of t.bench) if (p.r) {
    assert.ok(p.r.ovr >= 56 && p.r.ovr <= 94, t.id + ' ' + p.name + ' ' + p.r.ovr);
    if (p.r.est) assert.ok(p.r.ovr < Math.max(...t.players.map(q => q.r ? q.r.ovr : 99)), t.id + ' ' + p.name);
  }
});

test('an invented club has seven invented substitutes', () => {
  for (const t of T) if (t.group === 'club') { assert.strictEqual(t.bench.length, 7, t.id); assert.ok(!Teams.BENCH[t.id]); }
});

test('a man who has moved on is not still on the bench of his old club (squad pages of December 2026)', () => {
  const bench = id => T.find(t => t.id === id).bench.map(p => p.name);
  assert.ok(!bench('new').includes('Woltemade'));      // at Juventus
  assert.ok(!bench('avl').includes('Martínez'));       // Chelsea's keeper
  assert.ok(!bench('oma').includes('Balerdi'));        // at Roma
  assert.ok(!bench('mon').includes('Kehrer'));         // at Ajax
  assert.ok(!bench('tot').includes('Sarr'));           // at Juventus
});
