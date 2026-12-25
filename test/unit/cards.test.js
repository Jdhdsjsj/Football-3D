// My squad: the game's players as cards, packs bought with coins won by playing, and an eleven of my own built from them.
const { test } = require('node:test'); const assert = require('node:assert/strict');
const { Sim, TEAMS, DT } = require('./pitch.js');
const Cards = require('../../src/cards.js');
const POOL = Cards.pool(TEAMS, Sim.FORMATIONS), BY = Cards.index(POOL);
const fresh = seed => Cards.newClub(POOL, Sim.makeRng(seed || 1));
const role = (c, k) => Sim.FORMATIONS[c.formation][k][0];

test('the cards are the players of the clubs in the game: each with a name, a place on the pitch and an overall', () => {
  assert.ok(POOL.length > 900, POOL.length + ' cards'); assert.equal(new Set(POOL.map(c => c.id)).size, POOL.length, 'every card has its own id');
  const nations = new Set(TEAMS.filter(t => t.group === 'nation').map(t => t.id));
  for (const c of POOL) {
    assert.ok(c.name && typeof c.name === 'string', c.id); assert.ok(['GK', 'DEF', 'MID', 'FWD'].includes(c.role), c.id + ' ' + c.role);
    assert.ok(c.ovr >= 40 && c.ovr <= 99 && c.ovr === Math.round(c.ovr), c.id + ' ' + c.ovr); assert.ok(!nations.has(c.clubId), 'no national sides: ' + c.id); assert.ok(c.club && c.club.length <= 4, c.id);
  }
  const mb = POOL.find(c => c.name === 'Mbappé' && c.clubId === 'rma'); assert.ok(mb && mb.ovr === 91 && mb.role === 'FWD' && mb.r.pac > 90, 'a rated player keeps his own ratings');
  const hbc = TEAMS.find(t => t.id === 'hbc'), made = POOL.filter(c => c.clubId === 'hbc'); assert.ok(made.length >= 11);
  for (const c of made) { const line = c.role === 'GK' ? hbc.rating.gk : c.role === 'DEF' ? hbc.rating.def : c.role === 'MID' ? hbc.rating.mid : hbc.rating.att; assert.ok(Math.abs(c.ovr - line) <= 6, 'an invented player is about as good as his club: ' + c.name + ' ' + c.ovr + ' in a ' + line + ' line'); }
  assert.deepEqual(Cards.pool(TEAMS, Sim.FORMATIONS).map(c => c.id + c.ovr), POOL.map(c => c.id + c.ovr), 'the same every time');
  assert.equal(BY[mb.id], mb);
});

test('four tiers by overall: bronze below 70, silver to 77, gold to 84, elite from 85', () => {
  assert.deepEqual([40, 69, 70, 77, 78, 84, 85, 99].map(Cards.tier), [0, 0, 1, 1, 2, 2, 3, 3]); assert.deepEqual(Cards.TIERS.map(t => t.name), ['Bronze', 'Silver', 'Gold', 'Elite']);
  for (let t = 0; t < 4; t++) assert.ok(POOL.filter(c => Cards.tier(c.ovr) === t).length >= 60, 'plenty of ' + Cards.TIERS[t].name + ' cards');
  for (let t = 0; t < 4; t++) assert.ok(POOL.some(c => Cards.tier(c.ovr) === t && c.role === 'GK'), 'keepers in every tier');
});

test('a new club: a thousand coins, sixteen modest cards, and an eleven already picked from them', () => {
  const c = fresh(3); assert.equal(c.coins, 1000); assert.equal(c.owned.length, 16); assert.equal(new Set(c.owned).size, 16); assert.equal(c.name, 'My Squad'); assert.equal(c.short, 'MYS'); assert.ok(Sim.FORMATIONS[c.formation]);
  const mine = c.owned.map(id => BY[id]); assert.ok(mine.every(Boolean)); assert.ok(mine.every(k => k.ovr >= 60 && k.ovr <= 74), 'bronze and low silver: ' + mine.map(k => k.ovr).join(' '));
  assert.equal(mine.filter(k => k.role === 'GK').length, 2); assert.ok(mine.filter(k => k.role === 'DEF').length >= 5 && mine.filter(k => k.role === 'MID').length >= 4 && mine.filter(k => k.role === 'FWD').length >= 3);
  assert.equal(c.xi.length, 11); assert.equal(new Set(c.xi).size, 11); c.xi.forEach((id, k) => { assert.ok(c.owned.includes(id)); assert.equal(BY[id].role, role(c, k), 'everybody starts in his own position'); });
  assert.notDeepEqual(fresh(4).owned, c.owned, 'another club starts with other players'); assert.deepEqual(fresh(3).owned, c.owned);
  assert.ok(Cards.overall(c, POOL) >= 62 && Cards.overall(c, POOL) <= 73, 'overall ' + Cards.overall(c, POOL));
});

test('three packs, dearer and better: what each costs and the chances printed on it add up', () => {
  assert.deepEqual(Cards.PACKS.map(p => p.id), ['bronze', 'silver', 'gold']); assert.ok(Cards.PACKS[0].cost < Cards.PACKS[1].cost && Cards.PACKS[1].cost < Cards.PACKS[2].cost);
  for (const p of Cards.PACKS) { assert.equal(p.n, 5); assert.equal(p.odds.length, 4); assert.equal(p.odds.reduce((a, b) => a + b, 0), 100, p.id + ' adds up to a hundred'); assert.ok(p.sure >= 0 && p.sure <= 3); assert.ok(p.name && p.cost % 50 === 0); }
  assert.ok(Cards.PACKS[2].odds[3] > Cards.PACKS[1].odds[3] && Cards.PACKS[1].odds[3] >= Cards.PACKS[0].odds[3], 'the dearer the pack, the likelier an elite card');
  assert.ok(Cards.PACKS[0].cost <= 400, 'a win pays for a bronze pack');
});

test('opening a pack takes its price and gives five different cards; new ones join the club', () => {
  const c = fresh(5), had = c.owned.slice(), got = Cards.open(c, 'bronze', POOL, Sim.makeRng(9));
  assert.ok(got); assert.equal(got.cards.length, 5); assert.equal(new Set(got.cards.map(x => x.card.id)).size, 5); assert.equal(got.pack.id, 'bronze');
  const fresh5 = got.cards.filter(x => x.isNew), back = got.cards.filter(x => !x.isNew).reduce((s, x) => s + x.coins, 0);
  assert.equal(c.coins, 1000 - Cards.PACKS[0].cost + back); assert.equal(c.owned.length, had.length + fresh5.length); for (const x of fresh5) { assert.ok(c.owned.includes(x.card.id) && !had.includes(x.card.id)); assert.equal(x.coins, 0); }
  assert.equal(c.packs, 1); assert.deepEqual(c.xi.length, 11, 'the eleven is left as it was');
  const again = fresh(5), got2 = Cards.open(again, 'bronze', POOL, Sim.makeRng(9)); assert.deepEqual(got2.cards.map(x => x.card.id), got.cards.map(x => x.card.id), 'the same luck gives the same cards');
});

test('no coins, no pack; and a name that is not a pack is nothing', () => {
  const c = fresh(6); c.coins = Cards.PACKS[2].cost - 1; const before = JSON.stringify(c);
  assert.equal(Cards.open(c, 'gold', POOL, Sim.makeRng(1)), null); assert.equal(JSON.stringify(c), before, 'nothing is taken'); assert.equal(Cards.open(c, 'platinum', POOL, Sim.makeRng(1)), null);
  assert.equal(Cards.canOpen(c, 'gold'), false); assert.equal(Cards.canOpen(c, 'bronze'), true);
});

test('a card I already have comes back as coins, more the better it is, and is not kept twice', () => {
  const c = fresh(7); c.owned = POOL.map(k => k.id); c.coins = 5000;      // I have everything
  const got = Cards.open(c, 'gold', POOL, Sim.makeRng(2)); assert.ok(got.cards.every(x => !x.isNew && x.coins > 0)); assert.equal(c.owned.length, POOL.length);
  for (const x of got.cards) assert.equal(x.coins, Cards.TIERS[Cards.tier(x.card.ovr)].dup);
  assert.equal(c.coins, 5000 - Cards.PACKS[2].cost + got.cards.reduce((s, x) => s + x.coins, 0));
  assert.ok(Cards.TIERS[0].dup < Cards.TIERS[1].dup && Cards.TIERS[1].dup < Cards.TIERS[2].dup && Cards.TIERS[2].dup < Cards.TIERS[3].dup);
  for (const p of Cards.PACKS) { const back = p.n * p.odds.reduce((sum, w, t) => sum + w / 100 * Cards.TIERS[t].dup, 0); assert.ok(back < p.cost * 0.7, 'a ' + p.id + ' pack of cards I already have gives back ' + back.toFixed(0) + ' of its ' + p.cost + ': opening packs is never a way to make coins'); }
});

test('the packs keep their promises: the chances are roughly the printed ones, and the sure card is always there', () => {
  for (const p of Cards.PACKS) {
    const seen = [0, 0, 0, 0]; let n = 0;
    for (let s = 1; s <= 300; s++) { const c = fresh(1); c.coins = 99999; const got = Cards.open(c, p.id, POOL, Sim.makeRng(s * 7 + 1)); assert.ok(got.cards.some(x => Cards.tier(x.card.ovr) >= p.sure), p.id + ' pack ' + s + ' has its sure card'); for (const x of got.cards) { seen[Cards.tier(x.card.ovr)]++; n++; } }
    for (let t = 0; t < 4; t++) { const share = 100 * seen[t] / n; assert.ok(Math.abs(share - p.odds[t]) <= 9, p.id + ': ' + Cards.TIERS[t].name + ' came up ' + share.toFixed(1) + ' % against ' + p.odds[t] + ' printed'); }
  }
});

test('even the worst luck there is gives five different cards and the sure one', () => {
  for (const p of Cards.PACKS) for (const luck of [0, 0.001, 0.5, 0.999]) {
    const c = fresh(2); c.coins = 99999; const got = Cards.open(c, p.id, POOL, () => luck);
    assert.equal(new Set(got.cards.map(x => x.card.id)).size, 5, p.id + ' with luck ' + luck + ': five different cards'); assert.ok(got.cards.some(x => Cards.tier(x.card.ovr) >= p.sure), p.id + ' with luck ' + luck + ': the sure card');
  }
});

test('picking the eleven: a card I own goes in a place, two men swap, keepers keep goal and nobody else does', () => {
  const c = fresh(8), spare = c.owned.map(id => BY[id]).filter(k => !c.xi.includes(k.id)), sub = spare.find(k => k.role !== 'GK'), gk2 = spare.find(k => k.role === 'GK'), was = c.xi.slice();
  assert.equal(Cards.setSlot(c, 9, sub.id, POOL), true); assert.equal(c.xi[9], sub.id); assert.ok(!c.xi.includes(was[9]), 'the man he replaced is out');
  assert.equal(Cards.setSlot(c, 3, c.xi[7], POOL), true); assert.equal(c.xi[3], was[7]); assert.equal(c.xi[7], was[3], 'two men of the eleven change places'); assert.equal(new Set(c.xi).size, 11);
  assert.equal(Cards.setSlot(c, 0, gk2.id, POOL), true); assert.equal(c.xi[0], gk2.id);
  assert.equal(Cards.setSlot(c, 0, sub.id, POOL), false, 'an outfield player cannot keep goal'); assert.equal(Cards.setSlot(c, 5, was[0], POOL), false, 'and a keeper plays nowhere else');
  const stranger = POOL.find(k => !c.owned.includes(k.id) && k.role === 'FWD'); assert.equal(Cards.setSlot(c, 9, stranger.id, POOL), false, 'a card I do not own'); assert.equal(Cards.setSlot(c, 14, sub.id, POOL), false); assert.equal(Cards.setSlot(c, 2, 'nobody', POOL), false);
  assert.equal(c.xi.length, 11); assert.equal(new Set(c.xi).size, 11);
});

test('the best eleven: the strongest cards I own, each in his own position where there is one', () => {
  const c = fresh(9), top = ['GK', 'DEF', 'DEF', 'MID', 'FWD', 'FWD', 'FWD', 'FWD'].map((r, i) => POOL.filter(k => k.role === r && !c.owned.includes(k.id)).sort((a, b) => b.ovr - a.ovr)[i]);
  top.forEach(k => c.owned.push(k.id)); const before = Cards.overall(c, POOL); Cards.best(c, POOL);
  assert.ok(Cards.overall(c, POOL) > before + 3, before + ' to ' + Cards.overall(c, POOL)); assert.equal(c.xi[0], top[0].id, 'the best keeper');
  const fwd = c.xi.filter((id, k) => role(c, k) === 'FWD'); assert.ok(fwd.every(id => top.some(t => t.id === id)), 'the forwards are the best forwards'); assert.equal(new Set(c.xi).size, 11);
  c.xi.forEach((id, k) => { if (BY[id].role !== role(c, k)) assert.fail(BY[id].name + ' is out of position with men of that position to spare'); });
  const d = fresh(9); d.owned = d.owned.filter(id => BY[id].role !== 'MID' || d.xi.indexOf(id) < 0).concat(POOL.filter(k => k.role === 'FWD').slice(0, 6).map(k => k.id)); Cards.best(d, POOL);
  assert.equal(d.xi.length, 11); assert.equal(new Set(d.xi).size, 11); assert.ok(d.xi.every(id => d.owned.includes(id)), 'short of midfielders, somebody else fills in'); assert.equal(BY[d.xi[0]].role, 'GK');
});

test('a new shape keeps the same eleven men and finds each a place', () => {
  const c = fresh(10), men = c.xi.slice().sort();
  for (const f of Object.keys(Sim.FORMATIONS)) {
    assert.equal(Cards.setFormation(c, f, POOL), true, f); assert.equal(c.formation, f); assert.deepEqual(c.xi.slice().sort(), men, f + ': the same men'); assert.equal(BY[c.xi[0]].role, 'GK');
    const need = {}, have = {}; Sim.FORMATIONS[f].forEach(s => { need[s[0]] = (need[s[0]] || 0) + 1; }); c.xi.forEach(id => { have[BY[id].role] = (have[BY[id].role] || 0) + 1; });
    let fit = 0; c.xi.forEach((id, k) => { if (BY[id].role === role(c, k)) fit++; }); let most = 0; for (const r in need) most += Math.min(need[r], have[r] || 0);
    assert.equal(fit, most, f + ': as many as can be are in their own position');
  }
  assert.equal(Cards.setFormation(c, '9-0-1', POOL), false); assert.ok(Sim.FORMATIONS[c.formation]);
});

test('my squad is a side like any other: eleven men with their own numbers, a bench, colours, and it can play a match', () => {
  const c = fresh(11); c.name = 'Ege FK'; c.short = 'EGE'; c.shirt = 3; c.trim = 9; c.pattern = 'stripes';
  ['FWD', 'FWD', 'MID', 'DEF', 'GK'].forEach((r, i) => c.owned.push(POOL.filter(k => k.role === r && !c.owned.includes(k.id) && k.r && k.r.pac)[i * 3].id));
  const t = Cards.team(c, POOL); assert.equal(t.id, 'mine'); assert.equal(t.name, 'Ege FK'); assert.equal(t.short, 'EGE'); assert.equal(t.formation, c.formation); assert.equal(t.group, 'mine'); assert.equal(t.lg, 'my');
  assert.equal(t.players.length, 11); t.players.forEach((p, k) => { assert.equal(p.name, BY[c.xi[k]].name); assert.equal(p.r.ovr, BY[c.xi[k]].ovr); assert.ok(p.num >= 1 && p.num <= 99); });
  assert.equal(new Set(t.players.concat(t.bench).map(p => p.num)).size, t.players.length + t.bench.length, 'no two men share a number');
  assert.ok(t.bench.length >= 5 && t.bench.length <= 7, 'bench of ' + t.bench.length); assert.equal(t.bench.filter(b => b.pos === 'GK').length, 1); assert.ok(t.bench.every(b => !c.xi.includes(b.id) && ['GK', 'DEF', 'MID', 'FWD'].includes(b.pos) && b.r.ovr > 0));
  assert.equal(t.kit.shirt, Cards.COLORS[3].hex); assert.equal(t.kit.trim, Cards.COLORS[9].hex); assert.equal(t.kit.pattern, 'stripes'); assert.notEqual(t.alt.shirt, t.kit.shirt); assert.ok(/^#[0-9a-f]{6}$/.test(t.gk));
  for (const k of ['att', 'mid', 'def', 'gk']) assert.ok(t.rating[k] >= 50 && t.rating[k] <= 99, k + ' ' + t.rating[k]); assert.ok(Array.isArray(t.cheer) && t.cheer[0].includes('Ege FK'));
  const m = new Sim.Match({ home: t, away: TEAMS[3], human: 0, halfSeconds: 60, seed: 5 }); for (let i = 0; i < 60 * 20; i++) { if (m.state === 'restart' && m.restart.ready) m.input.pass = true; m.step(DT); }
  assert.deepEqual(m.teams[0].players.map(p => p.name), t.players.map(p => p.name)); assert.equal(m.teams[0].bench.length, t.bench.length); assert.ok(m.time > 5, 'the match runs');
  const away = new Sim.Match({ home: TEAMS[3], away: t, human: 1, halfSeconds: 60, seed: 6 }); for (let i = 0; i < 60 * 5; i++) away.step(DT); assert.equal(away.teams[1].data.id, 'mine');
});

test('playing pays: a win more than a draw, a draw more than a defeat, goals on top, more on the harder levels', () => {
  const r = o => Cards.reward(Object.assign({ result: 'win', goals: 0, level: 'normal' }, o));
  assert.ok(r({}) > r({ result: 'draw' }) && r({ result: 'draw' }) > r({ result: 'loss' }) && r({ result: 'loss' }) > 0);
  assert.equal(r({ goals: 2 }) - r({}), 40); assert.equal(r({ goals: 9 }), r({ goals: 5 }), 'five goals count, no more');
  assert.ok(r({ level: 'easy' }) < r({}) && r({ level: 'hard' }) > r({}) && r({ level: 'legend' }) > r({ level: 'hard' })); assert.equal(r({ level: 'nonsense' }), r({}));
  assert.ok(r({}) >= Cards.PACKS[0].cost, 'a win on normal buys a bronze pack: ' + r({})); assert.equal(r({ goals: -3 }), r({}));
  assert.equal(Cards.drillReward(7), 70); assert.equal(Cards.drillReward(0), 0); assert.equal(Cards.drillReward(99), 100);
});

test('a saved club is made safe: cards that no longer exist are dropped and the eleven is mended', () => {
  const c = fresh(12), raw = JSON.parse(JSON.stringify(c)); raw.owned.push('zzz:99', raw.owned[0], 42); raw.xi[4] = 'zzz:99'; raw.xi[6] = raw.xi[5]; raw.coins = -50; raw.name = '<b>  A very long club name indeed </b>'; raw.short = 'toolong'; raw.shirt = 99; raw.pattern = 'tartan'; raw.formation = '1-1-8';
  const t = Cards.tidy(raw, POOL); assert.equal(t.owned.length, 16); assert.equal(new Set(t.owned).size, 16); assert.equal(t.coins, 0); assert.ok(t.name.length <= 16 && !/[<>]/.test(t.name) && t.name.length > 0); assert.ok(/^[A-Z0-9]{2,3}$/.test(t.short), t.short);
  assert.ok(t.shirt >= 0 && t.shirt < Cards.COLORS.length); assert.equal(t.pattern, 'plain'); assert.ok(Sim.FORMATIONS[t.formation]);
  assert.equal(t.xi.length, 11); assert.equal(new Set(t.xi).size, 11); assert.ok(t.xi.every(id => t.owned.includes(id))); assert.equal(BY[t.xi[0]].role, 'GK'); assert.ok(Cards.team(t, POOL));
  assert.equal(Cards.tidy(null, POOL), null); assert.equal(Cards.tidy({ owned: [] }, POOL), null, 'too few cards to field a side is no club at all');
  const badge = JSON.parse(JSON.stringify(c)); badge.crest = 'kite waves'; assert.equal(Cards.tidy(badge, POOL).crest, 'kite waves'); assert.equal(Cards.team(Cards.tidy(badge, POOL), POOL).crest, 'kite waves');
  for (const bad of ['<svg onload=1>', 'kite', 42, 'a b c d e f g h i j k l m n o p']) { badge.crest = bad; assert.equal(Cards.tidy(badge, POOL).crest, '', 'a badge that is not two plain words is dropped: ' + bad); }
  assert.equal(Cards.team(fresh(12), POOL).crest, '', 'a new club takes the badge the game gives it');
  const same = Cards.tidy(JSON.parse(JSON.stringify(c)), POOL); assert.deepEqual(same.xi, c.xi); assert.deepEqual(same.owned, c.owned); assert.equal(same.coins, 1000);
});

test('the club\'s three letters are put in capitals the way the language asks: a Turkish i keeps its dot', () => {
  assert.equal(Cards.cleanShort('bir'), 'BIR'); assert.equal(Cards.cleanShort('bir', '', true), 'BİR'); assert.equal(Cards.cleanShort('ığı', '', true), 'IĞI'); assert.equal(Cards.cleanShort('BİR'), 'BİR', 'and one already written with it is left alone');
  assert.equal(Cards.cleanShort('', 'istanbul gücü', true), 'İST'); assert.equal(Cards.cleanShort('x', 'My Squad'), 'MYS'); assert.equal(Cards.cleanShort('e-f.k!'), 'EFK');
});

test('the cards of a pack are laid out from the worst to the best, so the best is turned over last', () => {
  for (let seed = 1; seed <= 12; seed++) { const c = fresh(1); c.coins = 99999; const got = Cards.open(c, Cards.PACKS[seed % 3].id, POOL, Sim.makeRng(seed * 5)).cards.map(x => x.card.ovr); assert.deepEqual(got, got.slice().sort((a, b) => a - b), 'seed ' + seed + ': ' + got.join(' ')); }
});

test('a kit of one colour twice is given a second colour that can be seen on it', () => {
  const rgb = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16)), far = (a, b) => { const x = rgb(a), y = rgb(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
  for (let k = 0; k < Cards.COLORS.length; k++) { const c = fresh(2); c.shirt = k; c.trim = k; const t = Cards.team(c, POOL); assert.equal(t.kit.shirt, Cards.COLORS[k].hex); assert.ok(far(t.kit.shirt, t.kit.trim) > 150, Cards.COLORS[k].name + ' on ' + Cards.COLORS[k].name + ' became ' + t.kit.trim); assert.ok(far(t.kit.shirt, t.alt.shirt) > 150, 'and the change kit is unlike the first: ' + Cards.COLORS[k].name); }
});

test('a saved club that can no longer field a side is topped up, not thrown away: its coins, name and cards are kept', () => {
  const c = fresh(13), keep = c.owned.filter(id => BY[id].role === 'FWD').slice(0, 3);
  const raw = { name: 'Ege FK', short: 'EGE', coins: 5300, packs: 9, owned: keep.concat(['gone:1', 'gone:2', 'gone:b4']), xi: ['gone:0'].concat(keep), formation: '3-5-2', shirt: 2, trim: 10, pattern: 'hoops', crest: 'kite waves' };
  assert.equal(Cards.tidy(JSON.parse(JSON.stringify(raw)), POOL), null, 'without anything to top it up with, it is no club');
  const t = Cards.tidy(JSON.parse(JSON.stringify(raw)), POOL, Sim.makeRng(4));
  assert.ok(t, 'with a draw of starter cards it is mended'); assert.equal(t.coins, 5300); assert.equal(t.name, 'Ege FK'); assert.equal(t.short, 'EGE'); assert.equal(t.packs, 9); assert.equal(t.formation, '3-5-2'); assert.deepEqual([t.shirt, t.trim, t.pattern, t.crest], [2, 10, 'hoops', 'kite waves']);
  for (const id of keep) assert.ok(t.owned.includes(id), 'a card that still exists is kept'); assert.ok(t.owned.length >= 16 && new Set(t.owned).size === t.owned.length, t.owned.length + ' cards'); assert.ok(t.owned.every(id => BY[id]));
  assert.equal(t.xi.length, 11); assert.equal(new Set(t.xi).size, 11); assert.equal(BY[t.xi[0]].role, 'GK'); assert.ok(Cards.team(t, POOL));
  const fine = Cards.tidy(JSON.parse(JSON.stringify(c)), POOL, Sim.makeRng(4)); assert.deepEqual(fine.owned, c.owned, 'a club that is whole is given nothing it did not have');
  assert.equal(Cards.tidy(null, POOL, Sim.makeRng(4)), null); assert.equal(Cards.tidy({ name: 'x' }, POOL, Sim.makeRng(4)), null, 'something that never was a club is still nothing');
});

test('a squad saved before December\'s bench changes keeps its men: a card follows the player, and one who is no longer a card is paid for', () => {
  const older = seed => { const c = fresh(seed); delete c.v; return c; };      // a club saved before the change carries no version
  /* the man each of these places on a bench held before: the card must still be him */
  const was = { 'atl:b3': 'Kang-in', 'atl:b4': 'Cardoso', 'atl:b5': 'Hjulmand', 'atl:b6': 'Lookman', 'mil:b4': 'Pulisic', 'mil:b5': 'Jashari', 'mil:b6': 'Hutchinson', 'tot:b6': 'Sarr', 'avl:b0': 'Martínez',
    'new:b4': 'Woltemade', 'new:b5': 'Wissa', 'new:b6': 'Elanga', 'oma:b2': 'Meïté', 'oma:b3': 'Timber', 'oma:b4': 'Kondogbia', 'oma:b5': 'Gomes', 'oma:b6': 'Maupay', 'mon:b2': 'Salisu', 'mon:b3': 'Minamino', 'mon:b4': 'Fati', 'mon:b5': 'Balogun', 'mon:b6': 'Biereth' };
  for (const id of Object.keys(was)) {
    const start = older(3), before = start.owned.length; start.owned.push(id);
    const c = Cards.tidy(JSON.parse(JSON.stringify(start)), POOL);
    assert.equal(c.owned.length, before + 1, id); assert.equal(BY[c.owned[before]].name, was[id], id + ' is now ' + c.owned[before]);
    assert.equal(c.coins, start.coins); assert.equal(c.v, 2);
  }
  for (const gone of ['oma:b1', 'mon:b1']) {      // Balerdi and Kehrer left for clubs where they are not cards
    const start = older(3), before = start.owned.length; start.owned.push(gone);
    const c = Cards.tidy(JSON.parse(JSON.stringify(start)), POOL);
    assert.equal(c.owned.length, before, gone); assert.equal(c.coins, start.coins + 150, gone + ' is paid for');
  }
  // he was held twice under two ids (the eleven's and the bench's): one card and the price of the other
  const two = older(3), n = two.owned.length; two.owned.push('mil:10', 'mil:b4');
  const c2 = Cards.tidy(JSON.parse(JSON.stringify(two)), POOL);
  assert.equal(c2.owned.length, n + 1); assert.equal(c2.coins, two.coins + 150);
  // the eleven follows too
  const xi = older(3); xi.owned.push('mon:b5'); const k = Sim.FORMATIONS[xi.formation].findIndex(f => f[0] === 'FWD'); xi.xi[k] = 'mon:b5';
  const c3 = Cards.tidy(JSON.parse(JSON.stringify(xi)), POOL);
  assert.equal(BY[c3.xi[k]].name, 'Balogun');
  // and it happens once: a club saved since is left alone
  const again = Cards.tidy(JSON.parse(JSON.stringify(c3)), POOL);
  assert.deepEqual(again.owned, c3.owned); assert.equal(again.coins, c3.coins);
  const now = fresh(4); assert.equal(now.v, 2); now.owned.push('oma:b1');
  assert.equal(BY[Cards.tidy(JSON.parse(JSON.stringify(now)), POOL).owned.pop()].name, 'Meïté', 'a new club\'s ids mean what they say now');
});
