// League seasons and the group-stage cup: fixtures, tables, top scorers, the draw and the knockout rounds. No browser, no match engine.
const test = require('node:test'), assert = require('node:assert');
const Sim = require('../../src/sim.js'); globalThis.Sim = Sim;
const Teams = require('../../src/teams.js'), Season = require('../../src/season.js'), T = Teams.TEAMS;
const byId = id => T.find(t => t.id === id);
const sim = Season.simWith({ team: byId, quick: Sim.quickSim, formations: Sim.FORMATIONS });
const league = id => Teams.inLeague(id).map(i => T[i].id);
const best32 = group => T.filter(t => t.group === group).sort((a, b) => Teams.overall(b) - Teams.overall(a)).slice(0, 32).map(t => t.id);

test('a double round robin: everybody meets everybody once at each ground, nobody plays twice in a round', () => {
  const rounds = Season.roundRobin(18, 2), seen = {};
  assert.strictEqual(rounds.length, 34);
  for (const r of rounds) {
    assert.strictEqual(r.length, 9); const busy = new Set();
    for (const [h, a] of r) { assert.ok(h !== a && !busy.has(h) && !busy.has(a)); busy.add(h); busy.add(a); seen[h + '-' + a] = (seen[h + '-' + a] || 0) + 1; }
  }
  for (let h = 0; h < 18; h++) for (let a = 0; a < 18; a++) if (h !== a) assert.strictEqual(seen[h + '-' + a], 1, h + ' at home to ' + a);
});

test('home and away alternate fairly: never more than three in a row at home or away', () => {
  for (const n of [4, 6, 8, 18]) {
    const rounds = Season.roundRobin(n, 2);
    for (let t = 0; t < n; t++) {
      let run = 0, last = null, worst = 0;
      for (const r of rounds) { const f = r.find(x => x[0] === t || x[1] === t), home = f[0] === t; run = home === last ? run + 1 : 1; last = home; worst = Math.max(worst, run); }
      assert.ok(worst <= 3, n + ' teams: team ' + t + ' has ' + worst + ' in a row');
    }
  }
});

test('a single round robin of four is three rounds of two matches', () => {
  const rounds = Season.roundRobin(4, 1); assert.strictEqual(rounds.length, 3);
  const pairs = new Set(); for (const r of rounds) { assert.strictEqual(r.length, 2); for (const [h, a] of r) pairs.add([h, a].sort().join('-')); }
  assert.strictEqual(pairs.size, 6);
});

test('the table: three for a win, one for a draw; level on points goes by goal difference, then goals scored', () => {
  const rows = Season.table(4, [{ a: 0, b: 1, s: [2, 0] }, { a: 2, b: 3, s: [1, 1] }, { a: 0, b: 2, s: [0, 1] }, { a: 1, b: 3, s: [3, 0] }, { a: 3, b: 0, s: [4, 4] }]);
  assert.deepStrictEqual(rows.map(r => r.i), [0, 2, 1, 3]);      // 0 and 2 both have four points and +1; 0 has scored more. 1 has three points, 3 has two
  const r0 = rows.find(r => r.i === 0); assert.deepStrictEqual([r0.p, r0.w, r0.d, r0.l, r0.gf, r0.ga, r0.pts], [3, 1, 1, 1, 6, 5, 4]);
});

test('a Süper Lig season: 34 matchdays, my own results are kept as played, the rest are simulated, the top side is champion', () => {
  const ids = league('tr'); assert.strictEqual(ids.length, 18);
  const c = Season.newLeague({ ids, me: 'fen', legs: 2, name: 'Süper Lig' }), rng = Sim.makeRng(5);
  let n = 0, mine = [];
  while (!c.done) {
    const f = Season.next(c); assert.ok(f.home === 'fen' || f.away === 'fen'); assert.strictEqual(f.knockout, false);
    const score = [n % 3, (n + 1) % 2]; mine.push({ f, score });
    Season.play(c, { score, pens: null, goals: [{ id: 'fen', name: 'Talisca' }] }, sim, rng); n++;
  }
  assert.strictEqual(n, 34); assert.strictEqual(Season.next(c), null);
  const rows = Season.standing(c);
  assert.strictEqual(rows.length, 18); for (const r of rows) assert.strictEqual(r.p, 34, r.id);
  assert.strictEqual(rows.reduce((s, r) => s + r.gf - r.ga, 0), 0);
  assert.strictEqual(c.champion, rows[0].id);
  for (let k = 1; k < rows.length; k++) assert.ok(rows[k - 1].pts >= rows[k].pts);
  const me = rows.find(r => r.id === 'fen'); let gf = 0, ga = 0;
  for (const { f, score } of mine) { const home = f.home === 'fen'; gf += score[home ? 0 : 1]; ga += score[home ? 1 : 0]; }
  assert.deepStrictEqual([me.gf, me.ga], [gf, ga], 'my results are the ones I played');
  assert.strictEqual(mine.filter(x => x.f.home === 'fen').length, 17, 'seventeen at home');
});

test('a season is the same season again from the same dice, and survives being saved', () => {
  const run = () => { const c = Season.newLeague({ ids: league('en'), me: 'ars', legs: 2, name: 'x' }), rng = Sim.makeRng(11); let k = 0; while (!c.done) { let d = k++ < 3 ? JSON.parse(JSON.stringify(c)) : c; Season.play(d, null, sim, rng); Object.assign(c, d); } return JSON.stringify(Season.standing(c)); };
  assert.strictEqual(run(), run());
});

test('top scorers: every simulated goal goes to an outfield player of the side that scored; mine go to whoever scored them', () => {
  const c = Season.newLeague({ ids: league('tr'), me: 'gal', legs: 1, name: 'x' }), rng = Sim.makeRng(3);
  Season.play(c, { score: [2, 1], pens: null, goals: [{ id: 'gal', name: 'Osimhen' }, { id: 'gal', name: 'Osimhen' }] }, sim, rng);
  const first = Season.next(c), all = Season.scorers(c, 999);
  assert.strictEqual(all[0].goals >= 2, true); assert.ok(all.some(s => s.id === 'gal' && s.name === 'Osimhen' && s.goals === 2));
  let total = 0; for (const s of all) { total += s.goals; const t = byId(s.id); assert.ok(t.players.some(p => p.name === s.name), s.id + ' ' + s.name); assert.notStrictEqual(t.players[0].name, s.name, 'a keeper does not score in a simulated match'); }
  const rows = Season.standing(c), goals = rows.reduce((s, r) => s + r.gf, 0);
  assert.strictEqual(total, goals - 1, 'every goal but my opponents\' one (no name given for it) has a scorer');
  for (let k = 1; k < all.length; k++) assert.ok(all[k - 1].goals >= all[k].goals);
  assert.ok(first);
});

test('the draw for a group cup: eight groups of four, one side from each pot, and I am in one of them', () => {
  const ids = best32('nation'), c = Season.newTour({ ids, me: 'tur', legs: 1, name: 'World Finals', rng: Sim.makeRng(9) });
  assert.strictEqual(c.groups.length, 8); const seen = new Set();
  for (const g of c.groups) { assert.strictEqual(g.ids.length, 4); g.ids.forEach((id, k) => { assert.ok(ids.indexOf(id) >= k * 8 && ids.indexOf(id) < k * 8 + 8, id + ' is from pot ' + (k + 1)); seen.add(id); }); assert.strictEqual(g.rounds.length, 3); }
  assert.strictEqual(seen.size, 32); assert.ok(seen.has('tur'));
  const other = Season.newTour({ ids, me: 'tur', legs: 1, name: 'x', rng: Sim.makeRng(10) });
  assert.notDeepStrictEqual(other.groups.map(g => g.ids), c.groups.map(g => g.ids), 'another draw, other groups');
  assert.strictEqual(Season.newTour({ ids, me: 'tur', legs: 2, name: 'x', rng: Sim.makeRng(9) }).groups[0].rounds.length, 6);
});

test('the group stage: three matchdays, then the top two of each group go into a last sixteen where group-mates are kept apart', () => {
  const ids = best32('nation'), rng = Sim.makeRng(21), c = Season.newTour({ ids, me: 'esp', legs: 1, name: 'x', rng });
  for (let d = 0; d < 3; d++) { const f = Season.next(c); assert.ok(f.home === 'esp' || f.away === 'esp'); assert.strictEqual(f.knockout, false); Season.play(c, { score: f.home === 'esp' ? [3, 0] : [0, 3], pens: null, goals: [] }, sim, rng); }
  assert.strictEqual(c.stage, 'ko'); assert.strictEqual(c.out, false, 'three wins go through');
  const r16 = c.ko[0]; assert.strictEqual(r16.length, 8); const inIt = new Set();
  for (const t of r16) { inIt.add(t.a); inIt.add(t.b); }
  assert.strictEqual(inIt.size, 16);
  c.groups.forEach((g, gi) => { const rows = Season.standing(c, gi), top = [rows[0].id, rows[1].id]; assert.ok(inIt.has(top[0]) && inIt.has(top[1])); assert.ok(!inIt.has(rows[2].id) && !inIt.has(rows[3].id));
    const half = id => r16.findIndex(t => t.a === id || t.b === id) < 4; assert.notStrictEqual(half(top[0]), half(top[1]), 'group ' + gi + ': winner and runner-up are in opposite halves');
    const tie = r16.find(t => t.a === top[0]); assert.ok(tie, 'a group winner is drawn first, against a runner-up'); });
  const f = Season.next(c); assert.strictEqual(f.knockout, true); assert.ok(f.home === 'esp' || f.away === 'esp');
});

test('the knockout rounds: my ties count as played, a drawn one goes by the penalties, and a cup always ends with a champion', () => {
  const ids = best32('real'), rng = Sim.makeRng(4), c = Season.newTour({ ids, me: ids[5], legs: 2, name: 'Continental Cup', rng }), me = ids[5];
  while (c.stage === 'groups') { const f = Season.next(c); Season.play(c, { score: f.home === me ? [2, 0] : [0, 2], pens: null, goals: [] }, sim, rng); }
  assert.strictEqual(c.groups[0].rounds.length, 6); assert.strictEqual(c.out, false);
  let f = Season.next(c); Season.play(c, { score: [1, 1], pens: f.home === me ? [5, 4] : [4, 5], goals: [] }, sim, rng);      // through on penalties
  assert.strictEqual(c.out, false); assert.strictEqual(c.koRound, 1); assert.strictEqual(c.ko[1].length, 4); assert.ok(c.ko[1].some(t => t.a === me || t.b === me));
  f = Season.next(c); Season.play(c, { score: f.home === me ? [0, 1] : [1, 0], pens: null, goals: [] }, sim, rng);            // beaten in the quarter-final
  assert.strictEqual(c.out, true); assert.strictEqual(Season.next(c), null);
  Season.finish(c, sim, rng);
  assert.strictEqual(c.stage, 'done'); assert.ok(ids.includes(c.champion) && c.champion !== me);
  assert.strictEqual(c.ko[3].length, 1); assert.strictEqual(c.ko[3][0].w, c.champion);
  for (const round of c.ko) for (const t of round) { assert.ok(t.s && (t.w === t.a || t.w === t.b)); if (t.s[0] === t.s[1]) assert.ok(t.pens && t.pens[0] !== t.pens[1]); }
});

test('going out in the groups ends my cup but not the cup', () => {
  const ids = best32('nation'), rng = Sim.makeRng(2), c = Season.newTour({ ids, me: 'tur', legs: 1, name: 'x', rng });
  while (c.stage === 'groups') { const f = Season.next(c); Season.play(c, { score: f.home === 'tur' ? [0, 4] : [4, 0], pens: null, goals: [] }, sim, rng); }
  assert.strictEqual(c.out, true); assert.strictEqual(Season.next(c), null);
  Season.finish(c, sim, rng); assert.strictEqual(c.stage, 'done'); assert.ok(c.champion);
});
