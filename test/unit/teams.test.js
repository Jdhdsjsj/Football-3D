// Real clubs, and the promise that saves made by earlier versions still point at the same teams.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Sim = require('../../src/sim.js'); globalThis.Sim = Sim;
const { TEAMS, kitsFor } = require('../../src/teams.js');
const pool = g => TEAMS.filter(t => t.group === g);
const rgb = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16));
const dist = (a, b) => { const x = rgb(a), y = rgb(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
const overall = t => (t.rating.att + t.rating.mid + t.rating.def + t.rating.gk) / 4;

test('the real clubs the player asked for are in the game', () => {
  const names = pool('real').map(t => t.name);
  for (const n of ['Real Madrid', 'Fenerbahçe', 'Galatasaray', 'Beşiktaş', 'Trabzonspor', 'Barcelona']) assert.ok(names.includes(n), n + ' is missing');
  assert.equal(names.length, 18);
});

test('teams in older saves keep their place in the list', () => {
  const before = 'hbc red ngr sol irv kes gsm bpw esp arg fra eng mar por bra bel ned ger ita cro usa jpn sen tur'.split(' ');
  assert.deepEqual(TEAMS.slice(0, 24).map(t => t.id), before);
  TEAMS.forEach((t, i) => assert.equal(t.index, i));
});

test('the clubs are listed in the order of the UEFA coefficient table, and each is as strong as its players make it', () => {
  const order = ['Bayern München', 'Arsenal', 'Real Madrid', 'Paris Saint-Germain', 'Inter', 'Barcelona', 'Manchester City', 'Liverpool', 'Borussia Dortmund',
    'Atlético Madrid', 'Chelsea', 'Manchester United', 'Fenerbahçe', 'Milan', 'Juventus', 'Galatasaray', 'Beşiktaş', 'Trabzonspor'];
  assert.deepEqual(pool('real').map(t => t.name), order);
  const o = pool('real').map(overall);
  for (let i = 0; i < o.length; i++) assert.ok(o[i] >= 70 && o[i] <= 92, order[i] + ' ' + o[i]);
  const by = n => o[order.indexOf(n)]; assert.ok(by('Paris Saint-Germain') > by('Trabzonspor') + 5 && by('Real Madrid') > by('Beşiktaş') + 5, 'the strongest squads rate well above the weakest');
});

test('no pairing leaves the two sides hard to tell apart', () => {
  for (const g of ['real', 'nation', 'club']) for (const a of pool(g)) for (const b of pool(g)) {
    if (a === b) continue;
    const k = kitsFor(a, b), pair = a.name + ' v ' + b.name;
    assert.ok(dist(k[0].shirt, k[1].shirt) >= 185, pair + ' shirts');
    for (const c of [k[0].shirt, k[1].shirt]) for (const q of k) assert.ok(dist(q.gk, c) >= 105, pair + ' keeper');
  }
});

test('Fenerbahçe and Galatasaray both wear their own colours in the derby', () => {
  const T = n => TEAMS.find(t => t.name === n), k = kitsFor(T('Fenerbahçe'), T('Galatasaray'));
  assert.equal(k[0].shirt, T('Fenerbahçe').kit.shirt);
  assert.equal(k[1].shirt, T('Galatasaray').kit.shirt);
});

test('scoreboard codes are unique inside each pool', () => {
  for (const g of ['real', 'nation', 'club']) { const s = pool(g).map(t => t.short); assert.equal(new Set(s).size, s.length, g); }
});

test('two striped sides that share both colours do not both wear them', () => {
  const T = n => TEAMS.find(t => t.name === n), k = kitsFor(T('Juventus'), T('Beşiktaş'));
  const same = (a, b) => dist(a, b) < 60;
  const both = c => same(c, k[1].shirt) || (k[1].pattern !== 'plain' && same(c, k[1].trim));
  assert.ok(!(both(k[0].shirt) && both(k[0].trim)), 'both sides are in black and white');
});
