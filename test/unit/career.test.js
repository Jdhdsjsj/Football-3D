// Manager career: a club over many seasons. Squads, ageing, transfers, the board, and the seasons themselves.
const { test } = require('node:test'); const assert = require('node:assert/strict');
const { Sim, TEAMS } = require('./pitch.js');
const Season = require('../../src/season.js'), People = require('../../src/people.js'), Career = require('../../src/career.js');
const W = Career.world(TEAMS, People, Sim.FORMATIONS);
const rng = seed => Sim.makeRng(seed || 1);
const start = (id, seed) => Career.start(W, id || 'fen', rng(seed));
const P = (c, pid) => Career.player(W, c, pid);
const LINES = ['GK', 'DEF', 'MID', 'FWD'];
const sim = c => Season.simWith({ team: id => Career.team(W, c, id), quick: Sim.quickSim, formations: Sim.FORMATIONS });
/* play my next match as a simulated one */
const round = (c, r, mine) => Career.advance(W, c, mine || null, sim(c), r);
const season = (c, seed) => { const r = rng(seed || 5); let n = 0; while (c.phase !== 'end' && n++ < 200) round(c, r); return c; };

test('the world: every real club with its whole squad, each man with an age, a position, a country and an overall', () => {
  assert.equal(W.clubs.length, 54);
  const ids = new Set();
  for (const club of W.clubs) {
    const list = W.byClub[club.id]; assert.ok(list.length >= 18 && list.length <= 40, club.id + ' has ' + list.length);
    for (const pid of list) {
      const p = W.players[pid]; assert.ok(!ids.has(pid), pid); ids.add(pid);
      assert.equal(p.club, club.id); assert.ok(p.name, pid); assert.ok(LINES.includes(p.line), pid + ' ' + p.line); assert.equal(People.LINE[p.pos], p.line, pid);
      assert.ok(p.age >= 15 && p.age <= 45, pid + ' age ' + p.age); assert.ok(p.ovr >= 40 && p.ovr <= 99 && Number.isInteger(p.ovr), pid + ' ' + p.ovr);
    }
    assert.ok(list.filter(pid => W.players[pid].line === 'GK').length >= 2, club.id + ' keepers');
  }
  assert.ok(ids.size > 1400, ids.size + ' players');
  assert.equal(W.players['fen:0'].name, 'Ederson'); assert.equal(W.players['fen:0'].age, 33); assert.equal(W.players['fen:0'].nat, 'BRA');
});

test('a man outside the eleven and the bench has a guessed overall: below the weakest starter in his line, and it says so', () => {
  let n = 0;
  for (const club of W.clubs) {
    const list = W.byClub[club.id].map(pid => W.players[pid]), low = {};
    for (const p of list.filter(q => /^\w+:\d+$/.test(q.id))) low[p.line] = Math.min(low[p.line] || 99, p.ovr);
    for (const p of list.filter(q => /:r\d+$/.test(q.id))) { n++; assert.ok(p.est, p.id); assert.ok(p.ovr < low[p.line], p.id + ' ' + p.ovr + ' v ' + low[p.line]); assert.ok(p.ovr >= 45, p.id + ' ' + p.ovr); }
    const lowAll = {}; for (const p of list.filter(q => !/:r\d+$/.test(q.id))) lowAll[p.line] = Math.min(lowAll[p.line] || 99, p.ovr);
    for (const p of list.filter(q => /:r\d+$/.test(q.id) && q.age >= 22)) assert.ok(p.ovr >= lowAll[p.line] - 4, p.id + ': a grown man is just below the weakest of the eighteen in his line, however many there are of him (' + p.ovr + ' v ' + lowAll[p.line] + ')');
  }
  assert.ok(n > 400);
});

test('what a player is worth: more for the better, much more at the top, less with age, and a keeper a little less', () => {
  const v = Career.value;
  assert.ok(v(90, 26, 'FWD') > 90 && v(90, 26, 'FWD') < 160, String(v(90, 26, 'FWD')));
  assert.ok(v(80, 26, 'MID') > 18 && v(80, 26, 'MID') < 40, String(v(80, 26, 'MID')));
  assert.ok(v(70, 26, 'DEF') > 3 && v(70, 26, 'DEF') < 9, String(v(70, 26, 'DEF')));
  assert.ok(v(60, 26, 'DEF') >= 0.5 && v(60, 26, 'DEF') < 2.5);
  for (let o = 50; o < 95; o++) assert.ok(v(o + 1, 26, 'MID') >= v(o, 26, 'MID'), 'at ' + o);
  assert.ok(v(82, 21, 'MID') > v(82, 27, 'MID')); assert.ok(v(82, 27, 'MID') > v(82, 31, 'MID')); assert.ok(v(82, 31, 'MID') > v(82, 35, 'MID'));
  assert.ok(v(82, 27, 'GK') < v(82, 27, 'MID'));
  assert.equal(v(82, 27, 'MID'), Math.round(v(82, 27, 'MID') * 10) / 10, 'to a tenth of a million');
  assert.ok(v(45, 38, 'GK') >= 0.1, 'never nothing');
});

test('a new career: my club, its money, the first season\'s league, the board\'s goal, and the summer window open', () => {
  const c = start('fen');
  assert.equal(c.club, 'fen'); assert.equal(c.year, 0); assert.equal(c.phase, 'pre'); assert.equal(c.window, 'summer');
  assert.ok(c.money > 15 && c.money < 70, 'Fenerbahçe start with ' + c.money);
  assert.ok(start('rma').money > c.money * 2, 'a giant has more'); assert.ok(start('erz').money < c.money / 3 && start('erz').money >= 1, 'a small club has less: ' + start('erz').money);
  assert.equal(c.league.kind, 'league'); assert.equal(c.league.ids.length, 18); assert.equal(c.league.me, 'fen'); assert.equal(c.league.rounds.length, 34);
  assert.ok(['title', 'top4', 'half', 'safe'].includes(c.board.goal)); assert.equal(c.board.conf, 60);
  assert.equal(start('gal').board.goal, 'title'); assert.equal(start('erz').board.goal, 'safe');
  assert.deepEqual(JSON.parse(JSON.stringify(c)), c, 'plain data: it can be saved');
  assert.equal(Career.start(W, 'hbc', rng()), null, 'an invented club has no squad list'); assert.equal(Career.start(W, 'tur', rng()), null); assert.equal(Career.start(W, 'nobody', rng()), null);
});

test('a club in a small league plays its season in the Continental League, as elsewhere in the game', () => {
  const c = start('bay'); assert.equal(c.league.name, 'Continental League'); assert.equal(c.league.ids.length, 16); assert.ok(c.league.ids.includes('psv') && c.league.ids.includes('cel'));
  const e = start('ars'); assert.equal(e.league.name, 'Premier League'); assert.equal(e.league.ids.length, 8);
});

test('my eleven to begin with is the club\'s own: eleven men in the club\'s shape, seven on the bench, the rest in reserve', () => {
  const c = start('fen'), t = TEAMS.find(x => x.id === 'fen');
  assert.equal(c.squad.formation, t.formation);
  assert.deepEqual(c.squad.xi.map(pid => P(c, pid).name), t.players.map(p => p.name));
  assert.deepEqual(c.squad.bench.map(pid => P(c, pid).name), t.bench.map(p => p.name));
  const all = Career.squad(W, c, 'fen'); assert.ok(all.length > 20); assert.equal(new Set(all).size, all.length);
  for (const pid of c.squad.xi.concat(c.squad.bench)) assert.ok(all.includes(pid));
});

test('a player as he is now: his club, age, overall, what he may become and what he is worth', () => {
  const c = start('fen'), p = P(c, 'fen:0');
  assert.equal(p.club, 'fen'); assert.equal(p.age, 33); assert.equal(p.ovr, W.players['fen:0'].ovr); assert.equal(p.pot, p.ovr, 'at 33 he is what he will be');
  assert.equal(p.value, Career.value(p.ovr, 33, 'GK')); assert.equal(p.num, 31);
  const young = W.byClub.fen.map(pid => P(c, pid)).filter(q => q.age <= 20);
  assert.ok(young.length); for (const q of young) { assert.ok(q.pot >= q.ovr + 4 && q.pot <= 95, q.name + ' ' + q.ovr + ' to ' + q.pot); }
  assert.equal(P(c, 'nobody:1'), null);
});

test('any club as a side for the match engine: eleven men in its shape, a keeper in goal, numbers of their own, a bench, strengths from the men', () => {
  const c = start('fen');
  for (const club of W.clubs) {
    const t = Career.team(W, c, club.id), form = Sim.FORMATIONS[t.formation];
    assert.equal(t.id, club.id); assert.equal(t.players.length, 11); assert.ok(t.bench.length >= 5 && t.bench.length <= 7, club.id + ' bench ' + t.bench.length);
    assert.equal(t.bench[0].pos, 'GK', club.id);
    const nums = t.players.concat(t.bench).map(p => p.num); assert.equal(new Set(nums).size, nums.length, club.id + ' ' + nums.join(' '));
    for (const p of t.players.concat(t.bench)) { assert.ok(p.name && p.num >= 1 && p.num <= 99 && p.r && p.r.ovr >= 40, club.id + ' ' + JSON.stringify(p)); assert.ok(p.pid, 'each man carries his id'); }
    for (const k of ['att', 'mid', 'def', 'gk']) assert.ok(t.rating[k] >= 45 && t.rating[k] <= 99, club.id + ' ' + k + ' ' + t.rating[k]);
    assert.ok(t.kit && t.alt && t.name && t.short, club.id);
    assert.equal(W.players[t.players[0].pid].line, 'GK', club.id + ' keeper');
    assert.equal(form.length, 11);
  }
  const base = TEAMS.find(x => x.id === 'gal'), g = Career.team(W, c, 'gal');
  assert.deepEqual(g.players.map(p => p.name), base.players.map(p => p.name), 'before anything has changed a club fields its usual eleven');
  assert.deepEqual(g.rating, base.rating);
});

test('a career side plays a real match in the engine', () => {
  const c = start('fen'), m = new Sim.Match({ home: Career.team(W, c, 'fen'), away: Career.team(W, c, 'gal'), human: -1, halfSeconds: 20, seed: 9 });
  for (let i = 0; i < 60 * 30; i++) m.step(1 / 60);
  for (const p of m.players) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y), p.name);
});

test('picking my eleven: a man goes in a place, two men swap, a keeper keeps goal and nobody else does, and a stranger cannot play', () => {
  const c = start('fen'), xi0 = c.squad.xi.slice(), reserve = Career.squad(W, c, 'fen').find(pid => !c.squad.xi.includes(pid) && !c.squad.bench.includes(pid) && P(c, pid).line !== 'GK');
  assert.ok(Career.setSlot(W, c, 5, reserve)); assert.equal(c.squad.xi[5], reserve); assert.ok(!c.squad.xi.includes(xi0[5]), 'the man he replaced is out of the eleven');
  assert.ok(Career.setSlot(W, c, 3, c.squad.xi[4])); assert.equal(c.squad.xi[3], xi0[4]); assert.equal(c.squad.xi[4], xi0[3], 'two men of the eleven swap');
  const benchMan = c.squad.bench.find(pid => P(c, pid).line !== 'GK');
  assert.ok(Career.setSlot(W, c, 7, benchMan)); assert.ok(!c.squad.bench.includes(benchMan), 'a man who starts is not also on the bench');
  assert.equal(Career.setSlot(W, c, 0, benchMan), false, 'an outfield player in goal'); const gk2 = Career.squad(W, c, 'fen').find(pid => P(c, pid).line === 'GK' && pid !== c.squad.xi[0]);
  assert.equal(Career.setSlot(W, c, 4, gk2), false, 'a keeper outfield'); assert.ok(Career.setSlot(W, c, 0, gk2)); assert.equal(c.squad.xi[0], gk2);
  assert.equal(Career.setSlot(W, c, 4, 'gal:3'), false); assert.equal(Career.setSlot(W, c, 11, reserve), false); assert.equal(Career.setSlot(W, c, 4, 'nobody'), false);
  assert.equal(new Set(c.squad.xi).size, 11);
  const t = Career.team(W, c, 'fen'); assert.deepEqual(t.players.map(p => p.pid), c.squad.xi, 'the side that takes the pitch is the one I picked');
  assert.equal(t.bench.length, 7); assert.equal(t.bench[0].pos, 'GK');
});

test('the best eleven: the strongest man for every place, and a new shape keeps the same men where it can', () => {
  const c = start('fen');
  Career.best(W, c);
  const lineOf = k => Sim.FORMATIONS[c.squad.formation][k][0], all = Career.squad(W, c, 'fen').map(pid => P(c, pid));
  for (let k = 0; k < 11; k++) assert.equal(P(c, c.squad.xi[k]).line, lineOf(k));
  for (const line of LINES) {
    const inXI = c.squad.xi.map(pid => P(c, pid)).filter(p => p.line === line), out = all.filter(p => p.line === line && !c.squad.xi.includes(p.id));
    for (const o of out) assert.ok(Math.min(...inXI.map(p => p.ovr)) >= o.ovr, line + ': ' + o.name + ' ' + o.ovr + ' is left out');
  }
  const before = new Set(c.squad.xi);
  assert.ok(Career.setFormation(W, c, '4-4-2')); assert.equal(c.squad.formation, '4-4-2');
  assert.ok(c.squad.xi.filter(pid => before.has(pid)).length >= 9, 'most of the same men');
  assert.equal(P(c, c.squad.xi[0]).line, 'GK'); assert.equal(new Set(c.squad.xi).size, 11);
  assert.equal(Career.setFormation(W, c, '9-9-9'), false);
  assert.equal(Career.team(W, c, 'fen').formation, '4-4-2');
});

test('the bench is mine to choose too: seven at most, nobody from the eleven, and always a keeper among them', () => {
  const c = start('fen'), spare = Career.squad(W, c, 'fen').filter(pid => !c.squad.xi.includes(pid) && !c.squad.bench.includes(pid) && P(c, pid).line !== 'GK');
  const off = c.squad.bench.find(pid => P(c, pid).line !== 'GK');
  assert.ok(Career.setBench(W, c, off, false)); assert.ok(!c.squad.bench.includes(off)); assert.equal(c.squad.bench.length, 6);
  assert.ok(Career.setBench(W, c, spare[0], true)); assert.ok(c.squad.bench.includes(spare[0])); assert.equal(c.squad.bench.length, 7);
  assert.equal(Career.setBench(W, c, spare[1], true), false, 'the bench is full');
  assert.equal(Career.setBench(W, c, c.squad.xi[3], true), false, 'he is in the eleven');
  const t = Career.team(W, c, 'fen'); assert.ok(t.bench.some(b => b.pid === spare[0])); assert.equal(t.bench[0].pos, 'GK');
  const gk = c.squad.bench.find(pid => P(c, pid).line === 'GK'); Career.setBench(W, c, gk, false);
  assert.equal(Career.team(W, c, 'fen').bench[0].pos, 'GK', 'a keeper is put on the bench even if I forget one');
});

test('a man who cannot play (suspended or hurt) is left out, the best man of his line stands in, and he is back when his matches are served', () => {
  const c = start('fen'), star = c.squad.xi[10];
  c.out[star] = 2; Career.touch(c);
  let t = Career.team(W, c, 'fen'); assert.ok(!t.players.concat(t.bench).some(p => p.pid === star), 'not in the eighteen');
  assert.equal(W.players[t.players[10].pid].line, 'FWD'); assert.equal(t.players.length, 11);
  assert.deepEqual(Career.unavailable(W, c), [{ id: star, matches: 2, why: 'out' }]);
  assert.equal(c.squad.xi[10], star, 'my own choice is remembered');
  c.out[star] = 0; Career.touch(c); t = Career.team(W, c, 'fen'); assert.equal(t.players[10].pid, star);
});

test('the market: every man at the other clubs, what his club asks for him, and whether he would come to mine', () => {
  const c = start('fen'), all = Career.market(W, c, { limit: 5000 });
  assert.ok(all.length > 1300, all.length + ' players'); assert.ok(!all.some(x => x.club === 'fen'), 'not my own men');
  for (let i = 1; i < all.length; i++) assert.ok(all[i - 1].ovr >= all[i].ovr, 'best first');
  const osi = all.find(x => x.id === 'gal:10'); assert.equal(osi.name, 'Osimhen'); assert.ok(osi.price >= osi.value * 1.3, 'a starter costs a good deal more than he is worth on paper: ' + osi.price + ' v ' + osi.value);
  const fringe = all.find(x => /^gal:r/.test(x.id)); assert.ok(fringe.price <= fringe.value * 1.15 + 0.05, 'a man who never plays costs about what he is worth: ' + fringe.price + ' v ' + fringe.value);
  for (const x of all) { assert.ok(x.price >= 0.1 && x.price === Math.round(x.price * 10) / 10, x.id + ' ' + x.price); assert.equal(typeof x.keen, 'boolean'); assert.ok(x.price >= x.value * 0.85 && x.price <= x.value * 1.8, x.id + ' ' + x.price + ' v ' + x.value); }
  assert.equal(Career.market(W, c, {}).length, 60, 'sixty at a time unless asked');
  const defs = Career.market(W, c, { line: 'DEF', limit: 40 }); assert.equal(defs.length, 40); assert.ok(defs.every(x => x.line === 'DEF'));
  const cheap = Career.market(W, c, { maxPrice: 5, limit: 30 }); assert.ok(cheap.length === 30 && cheap.every(x => x.price <= 5));
  const young = Career.market(W, c, { maxAge: 21, sort: 'pot', limit: 30 }); assert.ok(young.every(x => x.age <= 21)); for (let i = 1; i < young.length; i++) assert.ok(young[i - 1].pot >= young[i].pot);
  const gals = Career.market(W, c, { club: 'gal', limit: 99 }); assert.ok(gals.length > 20 && gals.every(x => x.club === 'gal'));
  // a world star will not come to a small club; a man who never plays for a big one would
  const small = start('erz'), m2 = Career.market(W, small, { limit: 5000 });
  assert.equal(m2.find(x => x.id === 'rma:9').keen, false); assert.equal(Career.canBuy(W, small, 'rma:9'), 'keen');
  const L = Career.level(W, small, 'erz'), starts = x => Career.lineup(W, small, x.club).xi.includes(x.id), band = m2.filter(x => x.ovr > L + 5 && x.ovr <= L + 8);
  assert.ok(band.some(starts) && band.some(x => !starts(x)));
  for (const x of band) assert.equal(x.keen, !starts(x), x.id + ': a man a little too good for me comes only if he does not start where he is');
  for (const x of m2) { if (x.ovr <= L + 5) assert.ok(x.keen, x.id); if (x.ovr > L + 8) assert.ok(!x.keen, x.id); }
});

test('buying: the money goes, the man comes, and his old club plays on without him', () => {
  const c = start('fen'), target = Career.market(W, c, { club: 'tra', limit: 99 }).find(x => x.keen && x.price < c.money && /^tra:\d+$/.test(x.id)), n = Career.squad(W, c, 'fen').length, money = c.money;
  assert.ok(target, 'somebody in Trabzonspor\'s eleven that Fenerbahçe can afford');
  assert.equal(Career.canBuy(W, c, target.id), '');
  assert.equal(Career.buy(W, c, target.id), true);
  assert.equal(c.money, Math.round((money - target.price) * 10) / 10); assert.equal(P(c, target.id).club, 'fen');
  assert.equal(Career.squad(W, c, 'fen').length, n + 1); assert.ok(!Career.squad(W, c, 'tra').includes(target.id));
  const tra = Career.team(W, c, 'tra'); assert.equal(tra.players.length, 11); assert.ok(!tra.players.concat(tra.bench).some(p => p.pid === target.id), 'Trabzonspor field somebody else');
  assert.ok(!Career.market(W, c, { limit: 5000 }).some(x => x.id === target.id), 'he is no longer for sale');
  assert.ok(c.news.length && /Trabzonspor/.test(c.news[0].text) && c.news[0].text.includes(target.name), c.news[0] && c.news[0].text);
  assert.ok(Career.setSlot(W, c, Sim.FORMATIONS[c.squad.formation].findIndex((f, k) => k > 0 && f[0] === target.line), target.id), 'and he can play for me');
  assert.deepEqual(JSON.parse(JSON.stringify(c)), c);
});

test('no deal: too dear, the window shut, a full squad, a man who will not come, a club that cannot spare him', () => {
  const c = start('fen'), list = Career.market(W, c, { limit: 5000 }), dear = list.find(x => x.keen && x.price > c.money), ok = list.find(x => x.keen && x.price < 3), before = JSON.stringify(c);
  assert.equal(Career.canBuy(W, c, dear.id), 'money'); assert.equal(Career.buy(W, c, dear.id), false);
  assert.equal(Career.canBuy(W, c, 'fen:3'), 'mine'); assert.equal(Career.canBuy(W, c, 'nobody:1'), 'nobody');
  c.window = null; assert.equal(Career.canBuy(W, c, ok.id), 'closed'); assert.equal(Career.buy(W, c, ok.id), false); c.window = 'summer';
  assert.equal(JSON.stringify(c), before, 'nothing changed');
  // fill the squad to thirty with the cheapest men there are
  c.money = 500; let guard = 0;
  while (Career.squad(W, c, 'fen').length < Career.MAX_SQUAD && guard++ < 40) { const x = Career.market(W, c, { sort: 'price', limit: 5000 }).reverse().find(y => Career.canBuy(W, c, y.id) === ''); assert.ok(x); assert.ok(Career.buy(W, c, x.id)); }
  assert.equal(Career.squad(W, c, 'fen').length, 30);
  const one = Career.market(W, c, { limit: 5000 }).find(x => x.keen && x.price < c.money); assert.equal(Career.canBuy(W, c, one.id), 'full');
  // a club is never left without enough men: its keepers
  const c2 = start('fen'); c2.money = 500; const gks = Career.squad(W, c2, 'eyp').filter(pid => P(c2, pid).line === 'GK'); let bought = 0;
  for (const g of gks) if (Career.buy(W, c2, g)) bought++;
  assert.ok(Career.squad(W, c2, 'eyp').filter(pid => P(c2, pid).line === 'GK').length >= 2, 'they keep two keepers'); assert.ok(bought < gks.length);
  assert.equal(Career.canBuy(W, c2, Career.squad(W, c2, 'eyp').find(pid => P(c2, pid).line === 'GK')), 'club');
});

test('selling: a club of his standing makes an offer; taking it brings the money and he goes there', () => {
  const c = start('fen'), pid = c.squad.bench.find(p => P(c, p).line === 'MID'), b = Career.bid(W, c, pid), man = P(c, pid), money = c.money;
  assert.ok(b && b.club !== 'fen' && W.team[b.club], JSON.stringify(b)); assert.ok(b.amount >= man.value * 0.8 && b.amount <= man.value * 1.2, b.amount + ' for a man worth ' + man.value);
  assert.deepEqual(Career.bid(W, c, pid), b, 'the same offer until the window shuts');
  assert.ok(Math.abs(W.level[b.club] - man.ovr) <= 9, 'a club of about his standing: ' + b.club + ' ' + W.level[b.club] + ' for ' + man.ovr);
  assert.equal(Career.sell(W, c, pid), true);
  assert.equal(c.money, Math.round((money + b.amount) * 10) / 10); assert.equal(P(c, pid).club, b.club); assert.ok(Career.squad(W, c, b.club).includes(pid));
  assert.ok(!c.squad.bench.includes(pid) && !c.squad.xi.includes(pid));
  assert.ok(c.news[0].text.includes(man.name));
  assert.equal(Career.bid(W, c, pid), null, 'he is not mine to sell now'); assert.equal(Career.sell(W, c, pid), false);
  // a starter can go too: the eleven is mended
  const star = c.squad.xi[8]; assert.ok(Career.sell(W, c, star)); const t = Career.team(W, c, 'fen'); assert.equal(t.players.length, 11); assert.ok(!t.players.some(p => p.pid === star));
  assert.equal(c.squad.xi.length, 11); assert.ok(!c.squad.xi.includes(star), 'my eleven no longer names him');
});

test('I cannot sell my way below sixteen men or below two keepers, nor deal outside a window; a man nobody wants can be let go', () => {
  const c = start('fen'); c.window = null; assert.equal(Career.sell(W, c, c.squad.bench[3]), false); assert.equal(Career.release(W, c, c.squad.bench[3]), false); c.window = 'winter';
  const gks = Career.squad(W, c, 'fen').filter(pid => P(c, pid).line === 'GK'); assert.ok(gks.length >= 3);
  for (const g of gks.slice(2)) assert.ok(Career.sell(W, c, g) || Career.release(W, c, g));
  assert.equal(Career.sell(W, c, gks[0]), false, 'two keepers stay'); assert.equal(Career.release(W, c, gks[0]), false);
  let guard = 0; while (Career.squad(W, c, 'fen').length > Career.MIN_SQUAD && guard++ < 40) { const p = Career.squad(W, c, 'fen').find(pid => P(c, pid).line !== 'GK'); assert.ok(Career.release(W, c, p)); assert.equal(P(c, p).club, 'free'); }
  assert.equal(Career.squad(W, c, 'fen').length, 16);
  const last = Career.squad(W, c, 'fen').find(pid => P(c, pid).line !== 'GK'); assert.equal(Career.sell(W, c, last), false); assert.equal(Career.release(W, c, last), false);
  assert.equal(Career.team(W, c, 'fen').players.length, 11, 'sixteen men still make a side');
  // the men I let go are free agents: anybody may sign them for nothing
  const free = Career.market(W, c, { free: true, limit: 99 }); assert.ok(free.length >= 10 && free.every(x => x.club === 'free' && x.price === 0));
  const back = free.find(x => x.keen); const money = c.money; assert.ok(Career.buy(W, c, back.id)); assert.equal(c.money, money); assert.equal(P(c, back.id).club, 'fen');
});

test('the season: league matchdays in order, the Continental Cup in between for a club that is in it, and what comes next is always my own match', () => {
  const c = start('fen'), nx = Career.next(W, c);
  assert.equal(nx.kind, 'league'); assert.ok(nx.home === 'fen' || nx.away === 'fen'); assert.match(nx.stage, /Matchday 1 of 34/); assert.equal(nx.knockout, false);
  assert.ok(c.cup, 'Fenerbahçe are among the thirty-two strongest, so they are in the cup'); assert.equal(c.cup.ids.length, 32); assert.ok(c.cup.ids.includes('fen'));
  assert.equal(c.cal.filter(x => x === 'L').length, 34); assert.equal(c.cal.filter(x => x === 'C').length, 7); assert.equal(c.cal[0], 'L'); assert.equal(c.cal[c.cal.length - 1], 'L');
  assert.equal(start('eyp').cup, null, 'the weakest side in the league is not'); assert.equal(start('eyp').cal.length, 34);
  const r = rng(11), kinds = []; let n = 0;
  while (c.phase !== 'end' && n++ < 60) { const x = Career.next(W, c); assert.ok(x.home === 'fen' || x.away === 'fen', 'my match'); kinds.push(x.kind); const res = round(c, r); assert.deepEqual([res.home, res.away], [x.home, x.away]); assert.equal(res.score.length, 2); }
  assert.equal(kinds.filter(k => k === 'league').length, 34); assert.ok(kinds.filter(k => k === 'cup').length >= 3, 'three group matches at least');
  assert.ok(c.league.done); assert.equal(c.cup.stage, 'done', 'the cup is played to its end whether I am still in it or not'); assert.equal(Career.next(W, c), null);
  assert.equal(c.phase, 'end'); assert.equal(c.window, null);
});

test('the summer window shuts with the first match, and a winter one opens at the half-way point for one matchday', () => {
  const c = start('eyp'), r = rng(4); assert.equal(c.window, 'summer');
  round(c, r); assert.equal(c.window, null); assert.equal(c.phase, 'season');
  for (let i = 1; i < 17; i++) { round(c, r); if (i < 16) assert.equal(c.window, null, 'after matchday ' + (i + 1)); }
  assert.equal(c.league.round, 17); assert.equal(c.window, 'winter', 'after seventeen of thirty-four'); assert.ok(/window/i.test(c.news[0].text));
  round(c, r); assert.equal(c.window, null);
});

test('my own match as it was played goes into the records: who played, who scored and made goals, cards, and the men who must now sit out', () => {
  const c = start('eyp'), nx = Career.next(W, c), home = nx.home === 'eyp', xi = c.squad.xi, st = pid => c.stats[pid] || [0, 0, 0, 0, 0];
  const mine = { score: home ? [2, 1] : [1, 2], pens: null, goals: [{ id: 'eyp', name: P(c, xi[10]).name, pid: xi[10], assist: xi[8] }, { id: 'eyp', name: P(c, xi[9]).name, pid: xi[9] }, { id: home ? nx.away : nx.home, name: 'Somebody' }],
    played: xi.concat([c.squad.bench[2]]), cards: [{ pid: xi[4], red: false }, { pid: xi[5], red: true }], hurt: [{ pid: xi[6], matches: 3 }] };
  const conf = c.board.conf, res = round(c, rng(2), mine);
  assert.deepEqual(res.score, mine.score);
  assert.deepEqual(st(xi[10]).slice(0, 3), [1, 1, 0]); assert.deepEqual(st(xi[8]).slice(0, 3), [1, 0, 1]); assert.deepEqual(st(c.squad.bench[2]).slice(0, 3), [1, 0, 0]); assert.equal(st(c.squad.bench[3])[0], 0, 'he did not come on');
  assert.equal(st(xi[4])[3], 1); assert.equal(st(xi[5])[4], 1);
  assert.deepEqual(Career.unavailable(W, c).sort((a, b) => a.matches - b.matches), [{ id: xi[5], matches: 1, why: 'ban' }, { id: xi[6], matches: 3, why: 'hurt' }]);
  assert.ok(c.board.conf > conf, 'a win pleases the board');
  const t = Career.team(W, c, 'eyp'); assert.ok(!t.players.concat(t.bench).some(p => p.pid === xi[5] || p.pid === xi[6]), 'neither is in the next eighteen');
  const row = Season.standing(c.league).find(x => x.id === 'eyp'); assert.equal(row.pts, 3); assert.equal(row.gf, 2);
  // the next match is served by both; after it the red card is done with, the injury has two to go
  round(c, rng(3)); assert.deepEqual(Career.unavailable(W, c), [{ id: xi[6], matches: 2, why: 'hurt' }]);
  round(c, rng(3)); round(c, rng(3)); assert.deepEqual(Career.unavailable(W, c), []);
  assert.ok(Season.scorers(c.league, 50).some(s => s.name === P(c, xi[10]).name && s.id === 'eyp'), 'my scorer is among the league\'s');
});

test('five yellow cards over the season cost a match', () => {
  const c = start('eyp'), who = c.squad.xi[3], r = rng(8);
  for (let i = 0; i < 4; i++) { const nx = Career.next(W, c); round(c, r, { score: [0, 0], pens: null, goals: [], played: c.squad.xi.slice(), cards: [{ pid: who, red: false }], hurt: [] }); assert.deepEqual(Career.unavailable(W, c), [], 'after ' + (i + 1)); }
  round(c, r, { score: [0, 0], pens: null, goals: [], played: c.squad.xi.slice(), cards: [{ pid: who, red: false }], hurt: [] });
  assert.deepEqual(Career.unavailable(W, c), [{ id: who, matches: 1, why: 'ban' }]); assert.equal(c.stats[who][3], 5);
});

test('a match I have simulated still fills the records: eleven appearances, my goals to my own men', () => {
  const c = start('gal'), r = rng(21); let goals = 0;
  for (let i = 0; i < 6; i++) { const nx = Career.next(W, c), res = round(c, r); goals += res.score[nx.home === 'gal' ? 0 : 1]; }
  const apps = Object.keys(c.stats).reduce((s, pid) => s + c.stats[pid][0], 0), scored = Object.keys(c.stats).reduce((s, pid) => s + c.stats[pid][1], 0);
  assert.equal(apps, 66); assert.equal(scored, goals); assert.ok(goals > 3, 'Galatasaray score');
  const credited = {}; for (const comp of [c.league, c.cup]) for (const k of Object.keys(comp.goals)) if (k.startsWith('gal|')) credited[k.slice(4)] = (credited[k.slice(4)] || 0) + comp.goals[k];      // five league matches and a cup tie
  const mineBy = {}; for (const pid of Object.keys(c.stats)) if (c.stats[pid][1]) mineBy[P(c, pid).name] = c.stats[pid][1];
  assert.deepEqual(mineBy, credited, 'each goal is in the record of the man the league gives it to');
  assert.ok(Object.keys(mineBy).length >= 2, 'more than one man scores over six matches');
  for (const pid of Object.keys(c.stats)) assert.equal(P(c, pid).club, 'gal');
});

test('the board watches: beating a stronger side lifts it most, losing to a weaker one hurts most, and it never leaves nought to a hundred', () => {
  const play = (id, win, lose) => { const c = start(id), nx = Career.next(W, c), home = nx.home === id, s = win ? (home ? [3, 0] : [0, 3]) : lose ? (home ? [0, 3] : [3, 0]) : [1, 1], conf = c.board.conf;
    round(c, rng(1), { score: s, pens: null, goals: [], played: c.squad.xi.slice(), cards: [], hurt: [] }); return { d: c.board.conf - conf, opp: home ? nx.away : nx.home }; };
  const strong = play('gal', true), weak = play('eyp', true), sLoss = play('gal', false, true), wLoss = play('eyp', false, true);
  assert.ok(strong.d > 0 && weak.d >= strong.d); assert.ok(sLoss.d < 0 && wLoss.d < 0 && sLoss.d <= wLoss.d);
  const c = start('eyp'); c.board.conf = 99; for (let i = 0; i < 5; i++) { const nx = Career.next(W, c); round(c, rng(i), { score: nx.home === 'eyp' ? [5, 0] : [0, 5], pens: null, goals: [], played: c.squad.xi.slice(), cards: [], hurt: [] }); }
  assert.equal(c.board.conf, 100);
});

test('the season ends: my place, the prize money, whether the board got what it asked for, and the cup I reached', () => {
  const c = start('fen'), r = rng(5); let money = 0, n = 0;
  while (c.phase !== 'end' && n++ < 200) { money = c.money; round(c, r); }
  const res = c.result, table = Season.standing(c.league);
  assert.equal(res.n, 18); assert.equal(table[res.pos - 1].id, 'fen'); assert.equal(res.pts, table[res.pos - 1].pts); assert.equal(res.champion, table[0].id);
  assert.equal(res.goal, c.board.goal); assert.equal(res.place, Career.goalPlace(res.goal, 18)); assert.equal(res.met, res.pos <= res.place);
  assert.ok(Career.CUP_STAGES.includes(res.cup), res.cup); assert.ok(res.prize > 0); assert.equal(c.money, Math.round((money + res.prize) * 10) / 10, 'the prize is paid');
  assert.equal(typeof res.sacked, 'boolean'); assert.ok(Array.isArray(res.offers)); assert.ok(res.scorer && res.scorer.goals > 5, JSON.stringify(res.scorer));
  assert.equal(start('eyp').cup, null); const e = season(start('eyp'), 3); assert.equal(e.result.cup, null, 'no cup, no cup run');
  assert.deepEqual(JSON.parse(JSON.stringify(c)), c);
});

test('prize money: the higher I finish the more, a title most of all, and a rich club\'s season is worth more than a poor one\'s', () => {
  const big = start('gal'), small = start('eyp');
  for (let pos = 1; pos < 18; pos++) assert.ok(Career.prize(W, big, pos, 18, null) > Career.prize(W, big, pos + 1, 18, null), 'place ' + pos);
  assert.ok(Career.prize(W, big, 18, 18, null) > 0); assert.ok(Career.prize(W, big, 1, 18, null) > 1.2 * big.money && Career.prize(W, big, 1, 18, null) < 2 * big.money);
  assert.ok(Career.prize(W, big, 9, 18, null) > 3 * Career.prize(W, small, 9, 18, null));
  assert.ok(Career.prize(W, big, 5, 18, 'Winner') > Career.prize(W, big, 5, 18, 'Final')); assert.ok(Career.prize(W, big, 5, 18, 'Final') > Career.prize(W, big, 5, 18, 'Group stage'));
  assert.equal(Career.prize(W, big, 5, 18, 'Group stage'), Career.prize(W, big, 5, 18, null));
});

test('the board\'s verdict: happier when its goal is met, happier still when it is beaten; unhappy otherwise, and the bottom three of a full league is the sack', () => {
  const v = Career.verdict;
  assert.ok(v('safe', 18, 10, 50, false).conf > 50); assert.equal(v('safe', 18, 10, 50, false).sacked, false);
  assert.ok(v('half', 18, 3, 50, false).conf > v('half', 18, 9, 50, false).conf, 'far above the goal');
  assert.ok(v('title', 18, 2, 60, false).conf < 60); assert.equal(v('title', 18, 2, 60, false).sacked, false);
  assert.ok(v('title', 18, 6, 60, false).conf < v('title', 18, 2, 60, false).conf, 'the further below, the worse');
  assert.equal(v('half', 18, 16, 90, false).sacked, true, 'sixteenth of eighteen'); assert.equal(v('safe', 18, 15, 40, false).sacked, false);
  assert.equal(v('safe', 16, 14, 60, true).sacked, false, 'a mixed league has no bottom three to fall through'); assert.equal(v('title', 16, 14, 25, true).sacked, true, 'but patience runs out');
  assert.equal(v('title', 8, 8, 60, false).sacked, false, 'nor has a league of eight');
  for (const pos of [1, 9, 18]) { const x = v('half', 18, pos, 97, false).conf; assert.ok(x >= 0 && x <= 100); }
});

test('a title is a trophy, and so is the cup', () => {
  let c = null;
  for (let seed = 1; seed < 40 && !c; seed++) { const x = season(start('par'), seed); if (x.result.pos === 1) c = x; }
  assert.ok(c, 'Paris win the league in one of forty tries'); assert.deepEqual(c.trophies.filter(t => t.name === c.league.name), [{ year: 0, name: c.league.name }]);
  assert.equal(c.result.met, true);
  if (c.result.cup === 'Winner') assert.ok(c.trophies.some(t => t.name === 'Continental Cup'));
});

test('a new season: everybody is a year older, the young have grown, the old have faded, and the table starts again', () => {
  const c = season(start('fen'), 7), money = c.money, res = c.result;
  assert.equal(Career.newSeason(W, c, rng(1)), true);
  assert.equal(c.year, 1); assert.equal(c.phase, 'pre'); assert.equal(c.window, 'summer'); assert.equal(c.result, null); assert.equal(c.club, 'fen');
  assert.equal(c.league.round, 0); assert.equal(c.league.done, false); assert.equal(c.at, 0); assert.deepEqual(c.stats, {}); assert.deepEqual(c.out, {});
  assert.equal(c.history.length, 1); assert.deepEqual([c.history[0].year, c.history[0].club, c.history[0].pos, c.history[0].n], [0, 'fen', res.pos, 18]);
  assert.equal(c.money, money, 'the money carries over');
  assert.equal(P(c, 'gal:10').age, 28); assert.equal(P(c, 'fen:0').age, 34);
  let up = 0, down = 0, young = 0, old = 0;
  for (const pid of Object.keys(W.players)) {
    const b = W.players[pid], p = P(c, pid); if (p.club === 'gone') continue;
    if (b.age <= 20) { young++; if (p.ovr > b.ovr) up++; assert.ok(p.ovr >= b.ovr && p.ovr <= p.pot, pid); }
    if (b.age >= 34 && b.line !== 'GK') { old++; if (p.ovr < b.ovr) down++; assert.ok(p.ovr <= b.ovr, pid); }
    if (b.age >= 25 && b.age <= 28) assert.ok(Math.abs(p.ovr - b.ovr) <= 1, pid + ' in his best years');
  }
  assert.ok(young > 50 && up > young * 0.8, up + ' of ' + young + ' youngsters improved'); assert.ok(old > 20 && down > old * 0.5, down + ' of ' + old + ' old men faded');
  assert.equal(Career.next(W, c).stage.slice(0, 11), 'Matchday 1 '); assert.deepEqual(JSON.parse(JSON.stringify(c)), c);
});

test('old men retire, a youngster takes each one\'s place at his club, and my academy sends two boys up every summer', () => {
  const c = season(start('mil'), 7), modric = W.byClub.mil.find(pid => W.players[pid].name === 'Modrić'), before = Career.squad(W, c, 'mil').length;
  assert.equal(W.players[modric].age, 41); assert.ok(Career.newSeason(W, c, rng(1)));
  assert.equal(P(c, modric).club, 'gone'); assert.ok(!Career.squad(W, c, 'mil').includes(modric)); assert.ok(!Career.market(W, c, { limit: 9999 }).some(x => x.id === modric));
  assert.ok(!c.squad.xi.includes(modric) && c.squad.xi.length === 11 && c.squad.xi.every(Boolean), 'my eleven is mended');
  assert.ok(c.news.some(n => /retire/i.test(n.text) && n.text.includes('Modrić')), c.news.map(n => n.text).join(' | '));
  for (const pid of Object.keys(W.players)) { const b = W.players[pid]; if (b.age >= (b.line === 'GK' ? 40 : 38)) assert.equal(P(c, pid).club, 'gone', pid + ' at ' + (b.age + 1)); if (b.age <= 33) assert.notEqual(P(c, pid).club, 'gone', pid); }
  const boys = Career.squad(W, c, 'mil').map(pid => P(c, pid)).filter(p => p.made);      // (an invented player's id has no club in it: 'm12', not 'mil:12')
  assert.ok(boys.every(b => !b.id.includes(':')) && Career.squad(W, c, 'mil').filter(pid => pid.includes(':')).every(pid => !P(c, pid).made));
  assert.equal(boys.length, 2); for (const b of boys) { assert.ok(b.age >= 16 && b.age <= 18, b.age); assert.ok(b.pot >= b.ovr + 8, b.ovr + ' to ' + b.pot); assert.ok(b.ovr >= 45 && b.ovr <= 72); assert.ok(b.name && b.name.length <= 14, b.name); assert.equal(b.nat, 'ITA'); assert.ok(b.made); }
  assert.ok(c.news.some(n => /academy/i.test(n.text)));
  for (const club of W.clubs) {
    const sq = Career.squad(W, c, club.id).map(pid => P(c, pid)), t = Career.team(W, c, club.id);
    assert.ok(sq.length >= 18, club.id + ' has ' + sq.length); assert.ok(sq.filter(p => p.line === 'GK').length >= 2, club.id); assert.equal(t.players.length, 11); assert.ok(t.players.every(p => p && p.name), club.id);
    assert.equal(new Set(sq.map(p => p.name.toLocaleLowerCase('tr'))).size >= sq.length - 1, true, club.id + ': no crowd of namesakes');
  }
});

test('playing brings a young man on: a boy who plays half my matches is a point better for it next year than his twin who sat and watched', () => {
  const run = plays => { const c = start('eyp'), kid = Career.squad(W, c, 'eyp').map(pid => P(c, pid)).filter(p => p.age <= 21 && p.pot > p.ovr + 3 && p.line !== 'GK').sort((a, b) => a.age - b.age)[0], r = rng(3);
    assert.ok(kid, 'a youngster at Eyüpspor'); const k = Sim.FORMATIONS[c.squad.formation].findIndex((f, i) => i > 0 && f[0] === kid.line);
    if (plays) assert.ok(Career.setSlot(W, c, k, kid.id)); else { if (c.squad.xi.includes(kid.id)) Career.setSlot(W, c, c.squad.xi.indexOf(kid.id), Career.squad(W, c, 'eyp').find(pid => !c.squad.xi.includes(pid) && P(c, pid).line !== 'GK')); Career.setBench(W, c, kid.id, false); }
    while (c.phase !== 'end') { const nx = Career.next(W, c); round(c, r, { score: [1, 1], pens: null, goals: [], played: c.squad.xi.slice(), cards: [], hurt: [] }); }
    Career.newSeason(W, c, rng(1), c.result.sacked ? c.result.offers[0] : undefined); return P(c, kid.id).ovr; };
  assert.equal(run(true), run(false) + 1);
});

test('sacked: I must take one of the jobs on offer, and I start there with that club\'s money and its men', () => {
  const c = start('eyp'), r = rng(2);
  while (c.phase !== 'end') { const nx = Career.next(W, c); round(c, r, { score: nx.home === 'eyp' ? [0, 4] : [4, 0], pens: null, goals: [], played: c.squad.xi.slice(), cards: [], hurt: [] }); }
  assert.equal(c.result.pos, 18); assert.equal(c.result.sacked, true); assert.equal(c.result.offers.length, 3); assert.ok(!c.result.offers.includes('eyp'));
  assert.equal(Career.newSeason(W, c, rng(1)), false, 'I cannot stay'); assert.equal(Career.newSeason(W, c, rng(1), 'rma'), false, 'nor go where I was not asked'); assert.equal(c.year, 0);
  const to = c.result.offers[0], rep = c.rep;
  assert.equal(Career.newSeason(W, c, rng(1), to), true); assert.equal(c.club, to); assert.equal(c.year, 1); assert.equal(c.board.conf, 60);
  assert.equal(c.money, Career.start(W, to, rng(1)).money); assert.ok(c.squad.xi.every(pid => P(c, pid).club === to)); assert.equal(c.squad.xi.length, 11); assert.equal(c.league.me, to);
  assert.ok(c.rep <= rep, 'a sacking does a name no good'); assert.equal(c.history[0].sacked, true);
  assert.ok(Career.next(W, c).home === to || Career.next(W, c).away === to);
});

test('job offers: a manager with a name is asked by bigger clubs, one without is not; out of work, smaller clubs ask', () => {
  const c = start('cor'), L = Career.level(W, c, 'cor');
  c.rep = 95; let o = Career.offers(W, c, false, rng(3)); assert.ok(o.length >= 1 && o.length <= 2, String(o)); for (const id of o) assert.ok(Career.level(W, c, id) > L, id + ' is bigger');
  c.rep = 30; assert.deepEqual(Career.offers(W, c, false, rng(3)), []);
  o = Career.offers(W, c, true, rng(3)); assert.equal(o.length, 3); assert.equal(new Set(o).size, 3); assert.ok(!o.includes('cor'));
  for (const id of o) assert.ok(Career.level(W, c, id) < L, id + ' is smaller');
  const top = start('par'); top.rep = 99; assert.deepEqual(Career.offers(W, top, false, rng(1)), [], 'nobody is bigger than the biggest');
  const low = start('eyp'); low.rep = 5; assert.equal(Career.offers(W, low, true, rng(1)).length, 3, 'even from the bottom there is somewhere to go');
});

test('other clubs deal among themselves in the summer: the bigger buy from the smaller, never from me without my say', () => {
  const c = start('fen'), mine0 = new Set(Career.squad(W, c, 'fen')); let deals = 0;
  for (let y = 0; y < 3; y++) {
    season(c, 30 + y); const before = JSON.parse(JSON.stringify(c.moved)), lv = {}; for (const club of W.clubs) lv[club.id] = Career.level(W, c, club.id);
    assert.ok(Career.newSeason(W, c, rng(y + 1), c.result.sacked ? c.result.offers[0] : undefined));
    for (const pid of Object.keys(c.moved)) { const to = c.moved[pid]; if (before[pid] === to || to === 'gone' || to === 'free' || !pid.includes(':')) continue; deals++; const from = before[pid] || W.players[pid].club; assert.ok(lv[to] >= lv[from] - 0.01, pid + ' went from ' + from + ' up to ' + to); assert.notEqual(from, c.club); }
    if (c.club !== 'fen') break;
  }
  assert.ok(deals >= 3, deals + ' deals');
  if (c.club === 'fen') for (const pid of mine0) { const p = P(c, pid); assert.ok(p.club === 'fen' || p.club === 'gone', p.name + ' left without my say: ' + p.club); }
});

test('ten seasons on, the world still stands: every club fields a side, nobody is out of range, and the save stays small', () => {
  const c = start('gal'); let club = 'gal';
  for (let y = 0; y < 10; y++) {
    season(c, 100 + y); assert.ok(c.result, 'season ' + y);
    assert.ok(Career.newSeason(W, c, rng(200 + y), c.result.sacked ? c.result.offers[0] : undefined), 'into season ' + (y + 1));
    Career.best(W, c);
  }
  assert.equal(c.year, 10); assert.equal(c.history.length, 10);
  let total = 0, made = 0;
  for (const cl of W.clubs) {
    const sq = Career.squad(W, c, cl.id).map(pid => P(c, pid)), t = Career.team(W, c, cl.id); total += sq.length;
    assert.ok(sq.length >= 18 && sq.length <= 45, cl.id + ' has ' + sq.length); assert.equal(t.players.length, 11); assert.ok(t.bench.length >= 5);
    for (const p of sq) { assert.ok(p.ovr >= 40 && p.ovr <= 99, p.id + ' ' + p.ovr); assert.ok(p.age >= 15 && p.age <= 43, p.id + ' is ' + p.age); if (p.made) made++; }
    for (const k of ['att', 'mid', 'def', 'gk']) assert.ok(t.rating[k] >= 50 && t.rating[k] <= 99, cl.id + ' ' + k + ' ' + t.rating[k]);
    assert.ok(Career.level(W, c, cl.id) > W.level[cl.id] - 9, cl.id + ' has not collapsed: ' + Career.level(W, c, cl.id) + ' from ' + W.level[cl.id]);
  }
  assert.ok(total > 1000 && total < 2200, total + ' players'); assert.ok(made > 150, made + ' invented players by now');
  assert.ok(JSON.stringify(c).length < 80000, JSON.stringify(c).length + ' bytes');
  assert.ok(c.made.length > 150 && c.made.every(x => typeof x === 'string' && x.length < 64), 'an invented player is one short line of text in the save');
  const m = new Sim.Match({ home: Career.team(W, c, c.club), away: Career.team(W, c, 'rma'), human: -1, halfSeconds: 15, seed: 4 }); for (let i = 0; i < 60 * 20; i++) m.step(1 / 60);
});

test('a saved career is made safe to use: a good one comes back as it was, a broken one is mended where it can be and refused where it cannot', () => {
  const c = start('fen'); Career.buy(W, c, Career.market(W, c, { limit: 999 }).find(x => Career.canBuy(W, c, x.id) === '').id); round(c, rng(3));
  const copy = JSON.parse(JSON.stringify(c));
  assert.deepEqual(JSON.parse(JSON.stringify(Career.tidy(W, JSON.parse(JSON.stringify(c))))), copy);
  const after = season(start('gal'), 4); Career.newSeason(W, after, rng(2)); round(after, rng(5));
  assert.deepEqual(JSON.parse(JSON.stringify(Career.tidy(W, JSON.parse(JSON.stringify(after))))), JSON.parse(JSON.stringify(after)), 'a second season with invented players in it');
  for (const bad of [null, undefined, 7, 'career', [], {}, { v: 1 }, Object.assign({}, copy, { v: 9 }), Object.assign({}, copy, { club: 'nobody' }), Object.assign({}, copy, { club: 'nobody', league: Object.assign({}, copy.league, { me: 'nobody' }), cup: null, cal: copy.cal.filter(x => x === 'L') }), Object.assign({}, copy, { year: -1 }), Object.assign({}, copy, { phase: 'lunch' }), Object.assign({}, copy, { league: null }),
    Object.assign({}, copy, { league: Object.assign({}, copy.league, { ids: copy.league.ids.slice(0, 17).concat(['nobody']) }) }), Object.assign({}, copy, { moved: 5 }), Object.assign({}, copy, { squad: null }), Object.assign({}, copy, { cal: 'LLL' })])
    assert.equal(Career.tidy(W, bad === null || typeof bad !== 'object' ? bad : JSON.parse(JSON.stringify(bad))), null, String(JSON.stringify(bad)).slice(0, 60));
  const m = JSON.parse(JSON.stringify(copy)); m.squad.xi[4] = 'gal:3'; m.squad.xi[5] = 'nobody'; m.squad.bench.push('rma:1', 'x', 'y', 'z'); m.money = 'lots'; m.board.conf = 900; m.rep = -4; m.moved['fen:r1'] = 12; m.moved.ghost = 'gal'; m.made.push(42, 'rubbish'); m.out['fen:3'] = 'ages'; m.at = 99999; m.news = 'none'; m.stats = { 'fen:2': 'x', 'fen:3': [1, 2, 3, 4, 5, 6] };
  const t = Career.tidy(W, m);
  assert.ok(t); assert.equal(t.squad.xi.length, 11); assert.ok(t.squad.xi.every(pid => P(t, pid) && P(t, pid).club === 'fen')); assert.equal(new Set(t.squad.xi).size, 11); assert.ok(t.squad.bench.length <= 7 && t.squad.bench.every(pid => P(t, pid).club === 'fen'));
  assert.equal(t.money, Career.budget(W, 'fen')); assert.equal(t.board.conf, 100); assert.equal(t.rep, 5); assert.ok(!('ghost' in t.moved) && !('fen:r1' in t.moved)); assert.deepEqual(t.made, []); assert.deepEqual(t.out, {}); assert.ok(t.at <= t.cal.length); assert.deepEqual(t.news, []);
  assert.deepEqual(t.stats, { 'fen:3': [1, 2, 3, 4, 5, 6] });
  assert.ok(Career.next(W, t) || t.phase === 'end'); assert.equal(Career.team(W, t, 'fen').players.length, 11);
});

test('why a man cannot be sold or let go, in a word: the window is shut, the squad is at its smallest, he is one of my last two keepers, or nobody has bid', () => {
  const c = start('fen'), bench = c.squad.bench[3], gks = Career.squad(W, c, 'fen').filter(pid => P(c, pid).line === 'GK');
  assert.equal(Career.canSell(W, c, bench), ''); assert.equal(Career.canSell(W, c, 'gal:3'), 'nobody'); assert.equal(Career.canSell(W, c, 'x'), 'nobody');
  c.window = null; assert.equal(Career.canSell(W, c, bench), 'closed'); c.window = 'summer';
  for (const g of gks.slice(2)) Career.release(W, c, g); assert.equal(Career.canSell(W, c, gks[0]), 'keeper');
  // a boy from the academy is too raw for any club to bid for
  const e = season(start('eyp'), 2); Career.newSeason(W, e, rng(1), e.result.sacked ? e.result.offers[0] : undefined);
  const boy = Career.squad(W, e, e.club).map(pid => P(e, pid)).filter(p => p.made).sort((a, b) => a.ovr - b.ovr)[0]; assert.ok(boy && boy.ovr < 56, 'a raw boy: ' + (boy && boy.ovr));
  assert.equal(Career.bid(W, e, boy.id), null); assert.equal(Career.canSell(W, e, boy.id), 'bid'); assert.equal(Career.canSell(W, e, boy.id, true), '', 'but he can be let go');
  while (Career.squad(W, c, 'fen').length > 16) Career.release(W, c, Career.squad(W, c, 'fen').find(pid => P(c, pid).line !== 'GK'));
  assert.equal(Career.canSell(W, c, Career.squad(W, c, 'fen').find(pid => P(c, pid).line !== 'GK')), 'few');
});

test('shirt numbers stay one of a kind when men arrive: a newcomer whose number is taken, and a boy who has none, are given free ones', () => {
  const c = start('fen'); c.money = 900;
  const taken = new Set(Career.team(W, c, 'fen').players.concat(Career.team(W, c, 'fen').bench).map(p => p.num));
  const clash = Career.market(W, c, { limit: 5000 }).filter(x => taken.has(P(c, x.id).num) && x.line !== 'GK' && Career.canBuy(W, c, x.id) === '').slice(0, 3);
  assert.equal(clash.length, 3); for (const x of clash) { assert.ok(Career.buy(W, c, x.id)); assert.ok(Career.setSlot(W, c, Sim.FORMATIONS[c.squad.formation].findIndex((f, k) => k > 0 && f[0] === x.line && !clash.some(y => y.id === c.squad.xi[k])), x.id)); }
  let t = Career.team(W, c, 'fen'), nums = t.players.concat(t.bench).map(p => p.num);
  assert.equal(new Set(nums).size, nums.length, nums.join(' ')); assert.ok(nums.every(n => n >= 1 && n <= 99)); for (const x of clash) assert.ok(t.players.some(p => p.pid === x.id));
  season(c, 3); Career.newSeason(W, c, rng(2), c.result.sacked ? c.result.offers[0] : undefined);
  if (c.club === 'fen') { const boy = Career.squad(W, c, 'fen').find(pid => P(c, pid).made && P(c, pid).line !== 'GK'); assert.ok(Career.setSlot(W, c, Sim.FORMATIONS[c.squad.formation].findIndex((f, k) => k > 0 && f[0] === P(c, boy).line), boy)); }
  t = Career.team(W, c, c.club); nums = t.players.concat(t.bench).map(p => p.num); assert.equal(new Set(nums).size, nums.length, nums.join(' ')); assert.ok(nums.every(n => n >= 1 && n <= 99), nums.join(' '));
});

test('with too many men out to make eleven, the least bad thing happens: the men who are out play after all, so there is always a side', () => {
  const c = start('fen'); c.window = 'summer';
  while (Career.squad(W, c, 'fen').length > 16) Career.release(W, c, Career.squad(W, c, 'fen').find(pid => P(c, pid).line !== 'GK' && !c.squad.xi.includes(pid)) || Career.squad(W, c, 'fen').find(pid => P(c, pid).line !== 'GK'));
  const men = Career.squad(W, c, 'fen'); for (const pid of men.filter(pid => P(c, pid).line !== 'GK').slice(0, 7)) c.out[pid] = 2; Career.touch(c);
  const t = Career.team(W, c, 'fen'); assert.equal(t.players.length, 11); assert.ok(t.players.every(p => p && p.pid && p.name)); assert.equal(new Set(t.players.map(p => p.pid)).size, 11);
  assert.equal(W.players[t.players[0].pid].line, 'GK');
  // both keepers out: somebody still goes in goal
  const d = start('fen'); for (const pid of Career.squad(W, d, 'fen').filter(pid => P(d, pid).line === 'GK')) d.out[pid] = 1; Career.touch(d);
  const u = Career.team(W, d, 'fen'); assert.equal(u.players.length, 11); assert.ok(u.players.every(p => p && p.pid));
});

/* ---------------------------------------------------------------- a player's career: one man, not a manager */
const pro = (id, seed, me) => Career.start(W, id || 'fen', rng(seed), { pro: Object.assign({ name: 'Ege', line: 'FWD', ovr: 62, num: 7 }, me) });
const played = (c, o) => Object.assign({ score: [1, 1], pens: null, goals: [], played: Career.lineup(W, c, c.club).xi.slice(), cards: [], hurt: [] }, o);

test('a player career: I am one man of the squad, in the eleven in a place of my own line, and the club runs itself', () => {
  const c = pro('fen'), me = P(c, 'me');
  assert.equal(c.kind, 'pro'); assert.equal(c.window, null, 'a player does no transfer dealing'); assert.equal(c.money, 0);
  assert.deepEqual([me.name, me.club, me.line, me.ovr, me.age, me.num], ['Ege', 'fen', 'FWD', 62, 17, 7]);
  assert.ok(Career.squad(W, c, 'fen').includes('me')); assert.ok(!Career.squad(W, c, 'gal').includes('me'));
  const lu = Career.lineup(W, c, 'fen'), k = lu.xi.indexOf('me'), form = Sim.FORMATIONS[lu.formation];
  assert.ok(k >= 1); assert.equal(form[k][0], 'FWD'); assert.equal(Career.meSlot(W, c), k); assert.equal(new Set(lu.xi).size, 11); assert.ok(!lu.bench.includes('me'));
  const base = Career.lineup(W, start('fen'), 'fen'), gone = base.xi[k], fw = base.xi.filter((pid, i) => form[i][0] === 'FWD').map(pid => P(c, pid).ovr);
  assert.ok(!lu.xi.includes(gone)); assert.equal(P(c, gone).ovr, Math.min(...fw), 'I take the place of the weakest man of my line'); assert.ok(lu.bench.includes(gone), 'who sits on the bench instead');
  assert.equal(lu.bench.length, 7); assert.equal(P(c, lu.bench[0]).line, 'GK');
  const t = Career.team(W, c, 'fen'), nums = t.players.concat(t.bench).map(p => p.num);
  assert.equal(t.players[k].pid, 'me'); assert.equal(t.players[k].name, 'Ege'); assert.equal(t.players[k].num, 7, 'I keep my own number'); assert.equal(new Set(nums).size, nums.length, nums.join(' ')); assert.equal(t.players[k].r.ovr, 62);
  assert.deepEqual(Career.team(W, c, 'gal').players.map(p => p.name), TEAMS.find(x => x.id === 'gal').players.map(p => p.name), 'other clubs are as ever');
  assert.deepEqual(JSON.parse(JSON.stringify(c)), c);
  assert.equal(Career.start(W, 'fen', rng(1), { pro: { name: 'Ege', line: 'GK', ovr: 60, num: 1 } }), null, 'my player is never a keeper'); assert.equal(Career.start(W, 'hbc', rng(1), { pro: { name: 'Ege', line: 'FWD', ovr: 60, num: 9 } }), null);
  for (const line of ['DEF', 'MID']) { const d = pro('gal', 2, { line }), s = Career.meSlot(W, d); assert.ok(s >= 1); assert.equal(Sim.FORMATIONS[Career.lineup(W, d, 'gal').formation][s][0], line); }
  let notLast = 0;
  for (const club of W.clubs) {      // on the bench the weakest outfield man makes room, wherever he sat
    const d = pro(club.id, 3), was = Career.lineup(W, start(club.id), club.id).bench, now = Career.lineup(W, d, club.id).bench, out = was.filter(pid => !now.includes(pid)); if (W.team[club.id].bench.length < 7) continue;      // a bench that was a man short simply fills up
    assert.equal(out.length, 1, club.id); assert.equal(P(d, out[0]).ovr, Math.min(...was.filter(pid => P(d, pid).line !== 'GK').map(pid => P(d, pid).ovr)), club.id); if (out[0] !== was[was.length - 1]) notLast++;
  }
  assert.ok(notLast > 5, 'and he is not simply the last name on the list: ' + notLast);
  const keeper = W.players['fen:0'].num, e = pro('fen', 1, { num: keeper }), te = Career.team(W, e, 'fen'), all = te.players.concat(te.bench).map(q => q.num);
  assert.equal(te.players[Career.meSlot(W, e)].num, keeper, 'my number is mine even if the keeper wore it'); assert.notEqual(te.players[0].num, keeper); assert.equal(new Set(all).size, all.length);
});

test('as I get better, so does the man in the squad; his name and number follow mine', () => {
  const c = pro('fen'), v0 = P(c, 'me').value;
  Career.setMe(W, c, { ovr: 78, name: 'Ege Y', num: 9, line: 'MID' });
  const me = P(c, 'me'); assert.deepEqual([me.ovr, me.name, me.num, me.line], [78, 'Ege Y', 9, 'MID']); assert.ok(me.value > v0 * 5);
  const k = Career.meSlot(W, c); assert.equal(Sim.FORMATIONS[Career.lineup(W, c, 'fen').formation][k][0], 'MID'); assert.equal(Career.team(W, c, 'fen').players[k].name, 'Ege Y');
  Career.setMe(W, c, { ovr: 500, line: 'GK', num: -3, name: '' }); assert.equal(P(c, 'me').ovr, 99); assert.equal(P(c, 'me').line, 'MID', 'never a keeper'); assert.equal(P(c, 'me').num, 9); assert.equal(P(c, 'me').name, 'Ege Y');
  assert.ok(Career.setMe(W, c, { ovr: 80, age0: 30 })); assert.equal(P(c, 'me').age, 17, 'my age is the career\'s to count'); assert.equal(P(c, 'me').ovr, 80);
  assert.equal(Career.setMe(W, start('fen'), { ovr: 70 }), false, 'a manager has no player of his own');
});

test('my matches go into my record, each with a mark out of ten; a match I only watched gets a mark too', () => {
  const c = pro('fen'), nx = Career.next(W, c), home = nx.home === 'fen';
  round(c, rng(2), played(c, { score: home ? [2, 0] : [0, 2], goals: [{ id: 'fen', name: 'Ege', pid: 'me' }, { id: 'fen', name: 'X', pid: Career.lineup(W, c, 'fen').xi[8], assist: 'me' }], rating: 8.4 }));
  assert.deepEqual(c.stats.me.slice(0, 3), [1, 1, 1]); assert.deepEqual(Career.mySeason(W, c), { apps: 1, goals: 1, assists: 1, yellows: 0, reds: 0, motm: 0, rating: 8.4 });
  round(c, rng(3)); const s = Career.mySeason(W, c); assert.equal(s.apps, 2); assert.ok(s.rating >= 5 && s.rating <= 9.5 && s.rating === Math.round(s.rating * 10) / 10, String(s.rating)); assert.equal(c.rate[1], 2);
  assert.equal(c.window, null); for (let i = 0; i < 20; i++) round(c, rng(4 + i)); assert.equal(c.window, null, 'no winter window either');
  const mark = score => { const d = pro('fen'), stub = () => ({ score: score, pens: null, goals: [] }); Career.advance(W, d, null, stub, rng(7)); return [d.rate[0], Career.next(W, pro('fen')).home === 'fen']; };
  const [homeWin, atHome] = mark([3, 0]), [awayWin] = mark([0, 3]);
  assert.equal(Math.round((homeWin - awayWin) * 10), atHome ? 6 : -6, 'a win is worth more than a defeat whichever end I play at: ' + homeWin + ' v ' + awayWin);
});

test('suspended or hurt I miss the match: there is no place for me in the side, and I am back when it is served', () => {
  const c = pro('fen'), k = Career.meSlot(W, c);
  round(c, rng(2), played(c, { cards: [{ pid: 'me', red: true }], rating: 4.1 }));
  assert.deepEqual(Career.unavailable(W, c), [{ id: 'me', matches: 1, why: 'ban' }]); assert.equal(Career.meSlot(W, c), -1); const t = Career.team(W, c, 'fen'); assert.equal(t.players.length, 11); assert.ok(!t.players.concat(t.bench).some(p => p.pid === 'me'));
  round(c, rng(3), played(c, { rating: 7 })); assert.equal(c.stats.me[0], 1, 'the match I missed is not an appearance'); assert.deepEqual(c.rate, [4.1, 1], 'nor does it have a mark'); assert.ok(Career.meSlot(W, c) >= 1, 'and then I am back');
  const w = pro('fen'); round(w, rng(2), played(w, { cards: [{ pid: 'me', red: true }], rating: 4.1 })); round(w, rng(3)); assert.equal(w.stats.me[0], 1); assert.deepEqual(w.rate, [4.1, 1], 'the same when the match is worked out by the game');
  const d = pro('gal'); round(d, rng(2), played(d, { hurt: [{ pid: 'me', matches: 9 }], rating: 6.2 })); assert.deepEqual(Career.unavailable(W, d), [{ id: 'me', matches: 3, why: 'hurt' }], 'a long lay-off is cut short: three matches at most for me');
  const e = pro('gal'), mate = Career.lineup(W, e, 'gal').xi[4]; round(e, rng(2), played(e, { cards: [{ pid: mate, red: true }], rating: 6 }));
  assert.ok(!Career.lineup(W, e, 'gal').xi.includes(mate), 'a team-mate who is sent off misses the next match too'); assert.equal(Career.lineup(W, e, 'gal').xi.filter(Boolean).length, 11); assert.ok(Career.meSlot(W, e) >= 1);
});

test('a season as a player: nobody sacks me, my own numbers are summed up, and clubs of about my level ask for me', () => {
  const c = season(pro('fen', 5), 9), res = c.result;
  assert.equal(res.sacked, false); assert.equal(res.retire, false); assert.deepEqual(Object.keys(res.me).sort(), ['apps', 'assists', 'goals', 'motm', 'rating', 'reds', 'yellows']); assert.ok(res.me.apps >= 25, 'I played most of the season: ' + res.me.apps);
  assert.ok(res.offers.length >= 1 && res.offers.length <= 3 && !res.offers.includes('fen')); for (const id of res.offers) assert.ok(Math.abs(Career.level(W, c, id) - 62) <= 9, id + ' ' + Career.level(W, c, id));
  assert.ok(Career.newSeason(W, c, rng(1))); assert.equal(c.year, 1); assert.equal(c.club, 'fen'); assert.equal(P(c, 'me').age, 18); assert.equal(P(c, 'me').ovr, 62, 'I only get better by my own doing');
  assert.ok(Career.meSlot(W, c) >= 1); assert.ok(!c.news.some(n => /academy/i.test(n.text)), 'the academy is the manager\'s business'); assert.deepEqual(c.stats, {}); assert.deepEqual(c.rate, [0, 0]); assert.equal(c.window, null);
  season(c, 10); const to = c.result.offers[0]; assert.ok(to); assert.ok(Career.newSeason(W, c, rng(2), to)); assert.equal(c.club, to); assert.equal(P(c, 'me').club, to);
  assert.ok(Career.squad(W, c, to).includes('me') && !Career.squad(W, c, 'fen').includes('me')); assert.ok(Career.meSlot(W, c) >= 1); assert.equal(c.league.me, to); assert.ok(c.news.some(n => n.text.includes(W.team[to].name)));
  assert.equal(Career.team(W, c, 'fen').players.length, 11); assert.deepEqual(JSON.parse(JSON.stringify(c)), c); assert.ok(!c.news.some(n => /manager/i.test(n.text)), 'I signed as a player');
  const s = pro('eyp', 2); s.board.goal = 'title'; s.board.conf = 0; season(s, 3); assert.equal(s.result.met, false); assert.equal(s.result.sacked, false, 'an unhappy board is the manager\'s trouble, not mine'); assert.ok(Career.newSeason(W, s, rng(1)), 'so I can stay');
});

test('a good player is asked for by bigger clubs, a poor season brings only smaller ones', () => {
  const c = pro('kon', 3, { ovr: 78 }); c.rate = [7.6 * 30, 30]; c.stats.me = [30, 14, 6, 2, 0, 3];
  const L = Career.level(W, c, 'kon'), good = Career.proOffers(W, c, rng(4)); assert.ok(good.length >= 1 && good.some(id => Career.level(W, c, id) > L), String(good));
  c.rate = [5.6 * 30, 30]; const poor = Career.proOffers(W, c, rng(4)); for (const id of poor) assert.ok(Career.level(W, c, id) <= L, id + ' is bigger');
  assert.deepEqual(Career.proOffers(W, start('fen'), rng(1)), [], 'a manager is not a player');
  const low = pro('eyp', 3, { ovr: 90 }), Ll = Career.level(W, low, 'eyp'); low.rate = [5.5 * 20, 20]; low.stats.me = [20, 1, 0, 0, 0, 0];
  const mid = pro('ath', 3, { ovr: 77 }), Lm = Career.level(W, mid, 'ath'); mid.rate = [7.5 * 20, 20]; mid.stats.me = [20, 9, 5, 0, 0, 2];
  const own = pro('par', 3, { ovr: 86 }); own.rate = [7.5 * 20, 20]; own.stats.me = [20, 4, 2, 0, 0, 0];      // the club nearest to what I am worth is my own
  let smaller = 0;
  for (let seed = 1; seed <= 12; seed++) {
    for (const id of Career.proOffers(W, low, rng(seed))) assert.ok(Career.level(W, low, id) <= Ll, 'after a poor season ' + id + ' is a bigger club than mine');
    const up = Career.proOffers(W, mid, rng(seed)); assert.ok(up.some(id => Career.level(W, mid, id) > Lm), 'a good season always brings a step up: ' + up); if (up.some(id => Career.level(W, mid, id) < Lm)) smaller++;
    const o = Career.proOffers(W, own, rng(seed)); assert.ok(o.length >= 1 && o.length <= 3, String(o)); assert.equal(new Set(o).size, o.length); assert.ok(!o.includes('par'), 'my own club does not bid for me');
    assert.ok(up.length <= 3);
  }
  assert.ok(smaller > 0, 'clubs below mine ask as well');
  const star = pro('kon', 2, { ovr: 88 }); for (let y = 0; y < 3; y++) { season(star, 20 + y); assert.ok(Career.newSeason(W, star, rng(y + 1))); assert.ok(!('me' in star.moved), 'nobody buys me behind my back'); assert.equal(P(star, 'me').club, 'kon'); }
});

test('the game never moves me, sells me or retires me behind my back; at thirty-eight I stop', () => {
  const c = pro('tot', 4, { ovr: 80 });
  for (let y = 0; y < 4; y++) { season(c, 40 + y); assert.ok(Career.newSeason(W, c, rng(y + 1))); assert.equal(P(c, 'me').club, 'tot'); assert.ok(!('me' in c.moved)); assert.ok(Career.meSlot(W, c) >= 1); }
  assert.ok(Object.keys(c.moved).some(pid => c.moved[pid] === 'tot'), 'my club buys like any other in four summers');
  assert.ok(!c.news.some(n => /manager|board|window/i.test(n.text)), 'none of the news is a manager\'s: ' + c.news.map(n => n.text).filter(t => /manager|board|window/i.test(t))[0]);
  const old = pro('fen', 2); old.me.age0 = 38; Career.touch(old); season(old, 3); assert.equal(old.result.retire, true); assert.equal(Career.newSeason(W, old, rng(1)), false, 'there is no next season'); assert.equal(old.year, 0);
});

test('a saved player career is made safe like any other, and one without its player is refused', () => {
  const c = pro('fen'); round(c, rng(1), played(c, { rating: 7 })); const copy = JSON.parse(JSON.stringify(c));
  assert.deepEqual(JSON.parse(JSON.stringify(Career.tidy(W, JSON.parse(JSON.stringify(c))))), copy);
  for (const bad of [Object.assign({}, copy, { me: null }), Object.assign({}, copy, { me: { name: 'x', line: 'GK', ovr: 60, num: 1, age0: 17 } }), Object.assign({}, copy, { me: { name: 5, line: 'FWD' } })]) assert.equal(Career.tidy(W, JSON.parse(JSON.stringify(bad))), null);
  const m = JSON.parse(JSON.stringify(copy)); m.me.ovr = 400; m.me.num = 0; m.me.age0 = -5; m.rate = 'x'; m.window = 'summer'; m.me.name = '<b>Ege</b> the very very long name';
  const t = Career.tidy(W, m); assert.ok(t); assert.equal(t.me.ovr, 99); assert.equal(t.me.num, 10); assert.equal(t.me.age0, 17); assert.deepEqual(t.rate, [0, 0]); assert.equal(t.window, null); assert.ok(t.me.name.length <= 14 && !/[<>]/.test(t.me.name), t.me.name);
  assert.ok(Career.meSlot(W, t) >= 1);
});

test('my career in numbers: every season I have finished, and the one I am in', () => {
  const c = pro('fen', 5); season(c, 9); const one = c.result.me; assert.equal(Career.myTotals(W, c).seasons, 1); assert.equal(Career.myTotals(W, c).apps, one.apps);
  Career.newSeason(W, c, rng(1)); round(c, rng(2), played(c, { goals: [{ id: 'fen', name: 'Ege', pid: 'me' }], rating: 7.5 }));
  const t = Career.myTotals(W, c);
  assert.deepEqual(t, { seasons: 2, apps: one.apps + 1, goals: one.goals + 1, assists: one.assists, trophies: c.trophies.length });
  assert.deepEqual(c.history[0].me, [one.apps, one.goals, one.assists, one.rating, 62]);
  assert.equal(Career.myTotals(W, start('fen')), null);
});

test('how long a man is out after being hurt in a match I played: one to three matches, but my own knocks are short and half of them cost nothing', () => {
  const r = rng(11), mine = {}, his = {};
  for (let i = 0; i < 400; i++) { const a = Career.layOff('me', r), b = Career.layOff('fen:4', r); mine[a] = (mine[a] || 0) + 1; his[b] = (his[b] || 0) + 1; }
  assert.deepEqual(Object.keys(his).sort(), ['1', '2', '3']); assert.deepEqual(Object.keys(mine).sort(), ['0', '1', '2']);
  assert.ok(mine[0] > 160 && mine[0] < 240, 'about half: ' + mine[0]); assert.ok(mine[1] > 60 && mine[2] > 60);
});
