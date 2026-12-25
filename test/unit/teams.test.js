// Real clubs, and the promise that saves made by earlier versions still point at the same teams.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Sim = require('../../src/sim.js'); globalThis.Sim = Sim;
const Teams = require('../../src/teams.js'), { TEAMS, kitsFor } = Teams;
const pool = g => TEAMS.filter(t => t.group === g);
const rgb = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16));
const dist = (a, b) => { const x = rgb(a), y = rgb(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
const overall = t => (t.rating.att + t.rating.mid + t.rating.def + t.rating.gk) / 4;

test('the real clubs the player asked for are in the game', () => {
  const names = pool('real').map(t => t.name);
  for (const n of ['Real Madrid', 'Fenerbahçe', 'Galatasaray', 'Beşiktaş', 'Trabzonspor', 'Barcelona']) assert.ok(names.includes(n), n + ' is missing');
  assert.equal(names.length, 54);
});

test('the whole Süper Lig of 2026-27 is here, and a good spread of clubs and countries from elsewhere', () => {
  const names = TEAMS.map(t => t.name);
  for (const n of ['Galatasaray', 'Fenerbahçe', 'Beşiktaş', 'Trabzonspor', 'Başakşehir', 'Samsunspor', 'Göztepe', 'Kasımpaşa', 'Kocaelispor', 'Konyaspor', 'Rizespor', 'Gençlerbirliği', 'Alanyaspor',
    'Gaziantep FK', 'Eyüpspor', 'Amed', 'Çorum FK', 'Erzurumspor FK']) assert.ok(names.includes(n), n + ' is missing');
  assert.equal(TEAMS.filter(t => t.lg === 'tr').length, 18);
  for (const n of ['Tottenham Hotspur', 'Aston Villa', 'Newcastle United', 'Athletic Club', 'Villarreal', 'Real Betis', 'Napoli', 'Roma', 'Atalanta', 'Bayer Leverkusen', 'RB Leipzig', 'Marseille', 'Monaco',
    'Benfica', 'Porto', 'Sporting CP', 'Ajax', 'PSV', 'Celtic', 'Al Hilal', 'Al Nassr', 'Inter Miami']) assert.ok(names.includes(n), n + ' is missing');
  for (const n of ['Norway', 'Switzerland', 'Austria', 'Sweden', 'Denmark', 'Poland', 'Scotland', 'Uruguay', 'Colombia', 'Mexico', 'Ecuador', 'Canada', 'Ivory Coast', 'Algeria', 'Nigeria', 'South Korea']) assert.ok(names.includes(n), n + ' is missing');
  assert.equal(pool('nation').length, 32); assert.equal(pool('club').length, 8); assert.equal(TEAMS.length, 94);
});

test('every team plays in a league, every league has enough teams for a match, and each lists its strongest first', () => {
  const ids = Teams.LEAGUES.map(l => l.id); assert.equal(new Set(ids).size, ids.length);
  for (const t of TEAMS) assert.ok(ids.includes(t.lg), t.name + ' has no league: ' + t.lg);
  for (const l of Teams.LEAGUES) {
    const list = Teams.inLeague(l.id); assert.ok(list.length >= 2, l.name + ' has ' + list.length); assert.ok(l.name.length >= 4);
    for (const i of list) assert.equal(TEAMS[i].lg, l.id);
    for (let k = 1; k < list.length; k++) assert.ok(Teams.overall(TEAMS[list[k - 1]]) >= Teams.overall(TEAMS[list[k]]), l.name + ' is out of order at ' + TEAMS[list[k]].name);
  }
  assert.equal(Teams.LEAGUES[0].name, 'Süper Lig'); assert.equal(TEAMS[Teams.inLeague('tr')[0]].name, 'Galatasaray');
  assert.equal(Teams.LEAGUES.reduce((n, l) => n + Teams.inLeague(l.id).length, 0), TEAMS.length, 'every team is in exactly one league');
});

test('stars follow strength, in halves from half a star to five', () => {
  const T = n => TEAMS.find(t => t.name === n);
  for (const t of TEAMS) { const s = Teams.stars(t); assert.ok(s >= 0.5 && s <= 5 && s * 2 === Math.round(s * 2), t.name + ' ' + s); }
  assert.equal(Teams.stars(T('Real Madrid')), 5); assert.equal(Teams.stars(T('Paris Saint-Germain')), 5);
  assert.ok(Teams.stars(T('Fenerbahçe')) >= 4 && Teams.stars(T('Fenerbahçe')) < 5); assert.ok(Teams.stars(T('Eyüpspor')) <= 2.5); assert.ok(Teams.stars(T('Galatasaray')) > Teams.stars(T('Kocaelispor')));
  assert.equal(Teams.overall(T('Real Madrid')), Math.round((T('Real Madrid').rating.att + T('Real Madrid').rating.mid + T('Real Madrid').rating.def) / 3));
});

test('teams in older saves keep their place in the list', () => {
  const before = 'hbc red ngr sol irv kes gsm bpw esp arg fra eng mar por bra bel ned ger ita cro usa jpn sen tur'.split(' ');
  assert.deepEqual(TEAMS.slice(0, 24).map(t => t.id), before);
  assert.deepEqual(TEAMS.slice(24, 42).map(t => t.id), 'bay ars rma par int bar mci liv dor atl che mun fen mil juv gal bes tra'.split(' '), 'the first eighteen clubs');
  TEAMS.forEach((t, i) => assert.equal(t.index, i));
});

test('the first eighteen clubs are listed in the order of the UEFA coefficient table, and each is as strong as its players make it', () => {
  const order = ['Bayern München', 'Arsenal', 'Real Madrid', 'Paris Saint-Germain', 'Inter', 'Barcelona', 'Manchester City', 'Liverpool', 'Borussia Dortmund',
    'Atlético Madrid', 'Chelsea', 'Manchester United', 'Fenerbahçe', 'Milan', 'Juventus', 'Galatasaray', 'Beşiktaş', 'Trabzonspor'];
  assert.deepEqual(pool('real').slice(0, 18).map(t => t.name), order);
  const o = pool('real').slice(0, 18).map(overall);
  for (let i = 0; i < o.length; i++) assert.ok(o[i] >= 70 && o[i] <= 92, order[i] + ' ' + o[i]);
  const by = n => o[order.indexOf(n)]; assert.ok(by('Paris Saint-Germain') > by('Trabzonspor') + 5 && by('Real Madrid') > by('Beşiktaş') + 5, 'the strongest squads rate well above the weakest');
});

test('no pairing leaves the two sides hard to tell apart', () => {
  for (const a of TEAMS) for (const b of TEAMS) {      // any team can meet any other now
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

test('scoreboard codes and ids are unique across the whole game, since any team can meet any other', () => {
  for (const k of ['short', 'id', 'name']) { const s = TEAMS.map(t => t[k]), seen = new Set(); for (const v of s) { assert.ok(!seen.has(v), k + ' ' + v + ' is used twice'); seen.add(v); } }
  for (const t of TEAMS) assert.ok(/^\p{Lu}{3}$/u.test(t.short), t.name + ' ' + t.short);
});

test('two striped sides that share both colours do not both wear them', () => {
  const T = n => TEAMS.find(t => t.name === n), k = kitsFor(T('Juventus'), T('Beşiktaş'));
  const same = (a, b) => dist(a, b) < 60;
  const both = c => same(c, k[1].shirt) || (k[1].pattern !== 'plain' && same(c, k[1].trim));
  assert.ok(!(both(k[0].shirt) && both(k[0].trim)), 'both sides are in black and white');
});

test('the referee and his assistants wear a colour unlike both shirts and both keepers, whoever is playing', () => {
  let worst = 1e9, who = '';
  for (const a of TEAMS) for (const b of TEAMS) {
    if (a === b) continue; const k = kitsFor(a, b), r = k[2]; assert.ok(r && /^#[0-9a-f]{6}$/i.test(r.shirt), 'no officials kit for ' + a.name + ' v ' + b.name);
    for (const c of [k[0].shirt, k[1].shirt, k[0].gk, k[1].gk]) { const d = dist(r.shirt, c); if (d < worst) { worst = d; who = a.name + ' v ' + b.name + ': ' + r.shirt + ' against ' + c; } }
    assert.equal(r.pattern, 'plain'); assert.equal(k.length, 3);
  }
  assert.ok(worst >= 100, 'closest is ' + worst.toFixed(0) + ' in ' + who);
  const T = n => TEAMS.find(t => t.name === n); assert.equal(kitsFor(T('Germany'), T('Türkiye'))[2].shirt, '#17191f', 'black when nobody else is in it');
  assert.notEqual(kitsFor(T('Juventus'), T('Beşiktaş'))[2].shirt, '#17191f', 'and something else when a side plays in black');
});
