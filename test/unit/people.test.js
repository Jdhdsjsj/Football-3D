// Who the real players are beyond a name and a number: age, position and country, and the rest of each club's squad.
const test = require('node:test'), assert = require('node:assert');
globalThis.Sim = require('../../src/sim.js');
const Teams = require('../../src/teams.js'), People = require('../../src/people.js');
const REAL = Teams.TEAMS.filter(t => t.group === 'real'), POS = ['GK', 'LB', 'RB', 'CB', 'DF', 'DM', 'CM', 'AM', 'LW', 'RW', 'FW', 'CF'];
const find = (id, name) => { const t = Teams.TEAMS.find(x => x.id === id), s = People.of(id); let k = t.players.findIndex(p => p.name === name); if (k >= 0) return s.xi[k]; k = t.bench.findIndex(p => p.name === name); return k >= 0 ? s.bench[k] : s.rest.find(p => p.name === name); };

test('every real club has a row for each of its eleven and each man on its bench', () => {
  assert.strictEqual(REAL.length, 54);
  for (const t of REAL) {
    const s = People.of(t.id);
    assert.ok(s, t.id);
    assert.strictEqual(s.xi.length, 11, t.id + ' eleven');
    assert.strictEqual(s.bench.length, t.bench.length, t.id + ' bench');
  }
});

test('a position is one of the twelve codes and agrees with where the man plays in the game', () => {
  for (const t of REAL) {
    const s = People.of(t.id), form = Sim.FORMATIONS[t.formation];
    s.xi.forEach((p, k) => { assert.ok(POS.includes(p.pos), t.id + ' ' + p.pos); assert.strictEqual(People.LINE[p.pos], form[k][0], t.id + ' ' + t.players[k].name + ' ' + p.pos); });
    s.bench.forEach((p, k) => assert.strictEqual(People.LINE[p.pos], t.bench[k].pos, t.id + ' ' + t.bench[k].name + ' ' + p.pos));
    for (const p of s.rest) assert.ok(POS.includes(p.pos), t.id + ' ' + p.name + ' ' + p.pos);
  }
});

test('ages are those of footballers, and a guessed age says so', () => {
  let known = 0, all = 0;
  for (const t of REAL) {
    const s = People.of(t.id);
    for (const p of s.xi.concat(s.bench, s.rest)) {
      all++; assert.ok(Number.isInteger(p.age) && p.age >= 15 && p.age <= 45, t.id + ' age ' + p.age);
      if (!p.est) known++;
    }
  }
  assert.ok(known / all > 0.93, known + ' of ' + all + ' ages were found');
});

test('a country is a three-letter code with a name, or nothing when it was not found', () => {
  for (const t of REAL) { const s = People.of(t.id); for (const p of s.xi.concat(s.bench, s.rest)) { if (p.nat) { assert.match(p.nat, /^[A-Z]{3}$/); assert.ok(People.country(p.nat), p.nat); } else assert.strictEqual(p.nat, ''); } }
  assert.strictEqual(People.country('TUR'), 'Turkey');
  assert.strictEqual(People.country('CIV'), "Côte d'Ivoire");
  assert.strictEqual(People.country('XXX'), '');
});

test('the rest of a squad: real men who are neither in the eleven nor on the bench, with names that fit above a head', () => {
  let n = 0;
  for (const t of REAL) {
    const s = People.of(t.id), low = x => x.toLocaleLowerCase('tr'), taken = new Set(t.players.concat(t.bench).map(p => low(p.name))), seen = new Set();
    assert.ok(s.rest.length >= 3 && s.rest.length <= 22, t.id + ' has ' + s.rest.length + ' more');
    for (const p of s.rest) {
      n++; assert.ok(p.name && p.name.length <= 14, t.id + ' ' + p.name);
      assert.ok(!taken.has(low(p.name)), t.id + ' ' + p.name + ' is already in the game');
      assert.ok(!seen.has(low(p.name)), t.id + ' ' + p.name + ' twice'); seen.add(low(p.name));
      assert.ok(p.num === 0 || (p.num >= 1 && p.num <= 99), t.id + ' ' + p.name + ' #' + p.num);
    }
    const nums = t.players.concat(t.bench).map(p => p.num).concat(s.rest.map(p => p.num).filter(Boolean));
    assert.strictEqual(new Set(nums).size, nums.length, t.id + ' shirt numbers: ' + nums.join(' '));
  }
  assert.ok(n > 350, n + ' more players');
});

test('spot checks against the squad pages', () => {
  assert.deepStrictEqual(find('fen', 'Ederson'), { pos: 'GK', age: 33, nat: 'BRA' });
  assert.deepStrictEqual(find('gal', 'Osimhen'), { pos: 'CF', age: 27, nat: 'NGA' });
  assert.deepStrictEqual(find('gal', 'Barış Alper'), { pos: 'LW', age: 26, nat: 'TUR' });      // listed there as B. Yılmaz, number 53: matched by his number
  assert.deepStrictEqual(find('mia', 'Messi'), { pos: 'CF', age: 39, nat: 'ARG' });      // the page calls him a right winger; the game plays him as one of two forwards, and the eleven goes by the game
  assert.deepStrictEqual(find('fen', 'Çetin'), { num: 13, name: 'Çetin', pos: 'GK', age: 29, nat: 'TUR' });
  assert.deepStrictEqual(find('liv', 'Van Dijk'), { pos: 'CB', age: 35, nat: 'NED' });
});

test('teams that are not real clubs have nothing', () => {
  assert.strictEqual(People.of('hbc'), null);
  assert.strictEqual(People.of('tur'), null);
  assert.strictEqual(People.of('nobody'), null);
});
