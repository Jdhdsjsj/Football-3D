// Every real player has his own rating, and it shows in how he plays.
const { test } = require('node:test'); const assert = require('node:assert/strict');
const { Sim, TEAMS, DT, put, give, run } = require('./pitch.js');
const team = id => TEAMS.find(t => t.id === id), who = (id, name) => { const t = team(id), i = t.players.findIndex(p => p.name === name); assert.ok(i >= 0, name + ' is not in ' + id); return [t, i]; };
const rated = (id, name) => { const [t, i] = who(id, name); return t.players[i].r; };
const match = (a, b, o) => { const m = new Sim.Match(Object.assign({ home: team(a), away: team(b), human: 0, halfSeconds: 180, seed: 5 }, o)); let n = 0; while (m.state !== 'play' && n++ < 900) { if (m.state === 'restart' && m.restart.ready) m.input.pass = true; m.step(DT); } return m; };
const inMatch = (m, side, name) => m.teams[side].players.find(p => p.name === name);

test('all 86 real teams have a rating for each of their eleven players', () => {
  let est = 0, n = 0;
  for (const t of TEAMS) { if (t.group === 'club') { assert.ok(t.players.every(p => !p.r), t.id + ' is invented and has none'); continue; }
    for (const p of t.players) { n++; assert.ok(p.r, t.id + ' ' + p.name + ' has no rating'); assert.ok(p.r.ovr >= 50 && p.r.ovr <= 95, p.name + ' ' + p.r.ovr); if (p.r.est) est++; else for (const k of ['pac', 'sho', 'pas', 'dri', 'def', 'phy']) assert.ok(p.r[k] >= 15 && p.r[k] <= 99, p.name + ' ' + k + ' ' + p.r[k]); } }
  assert.equal(n, 946); assert.ok(est > 0 && est <= 50, est + ' are estimates');
});
test('the numbers are the looked-up ones', () => {
  assert.deepEqual(rated('rma', 'Mbappé'), { ovr: 91, pac: 96, sho: 91, pas: 80, dri: 92, def: 29, phy: 76 }); assert.equal(rated('bay', 'Kane').sho, 94); assert.equal(rated('bay', 'Kane').pac, 62);
  assert.equal(rated('mun', 'Maguire').pac, 35); assert.equal(rated('fen', 'Ederson').ovr, 82); assert.equal(rated('gal', 'Osimhen').ovr, 85); assert.equal(rated('tur', 'Çalhanoğlu').pas, 85); assert.equal(rated('tra', 'Salah').ovr, 87);
  assert.equal(rated('usa', 'Freese').est, true); assert.equal(rated('eng', 'Quansah').ovr, 77); assert.equal(rated('lev', 'Quansah').pac, 80);
  assert.deepEqual(rated('mia', 'Messi'), { ovr: 89, pac: 76, sho: 87, pas: 89, dri: 90, def: 33, phy: 63 }); assert.equal(rated('arg', 'Messi').ovr, 89); assert.equal(rated('nas', 'Ronaldo').sho, 88); assert.equal(rated('nor', 'Haaland').ovr, 91);
  assert.equal(rated('kon', 'Masuaku').ovr, 75); assert.equal(rated('cor', 'Söyüncü').def, 73); assert.equal(rated('sam', 'Bayo').est, true); assert.equal(rated('tot', 'Tonali').ovr, 85); assert.equal(rated('pto', 'Diogo Costa').ovr, 86); assert.equal(rated('fra', 'Mbappé').ovr, 91, 'the same player has the same rating for club and country');
});
test('a team is as strong as the men in it: the ratings shown for a real side are the averages of its players', () => {
  const t = team('rma'), form = Sim.FORMATIONS[t.formation], avg = role => { const a = t.players.filter((p, i) => form[i][0] === role).map(p => p.r.ovr); return Math.round(a.reduce((x, y) => x + y, 0) / a.length); };
  assert.equal(t.rating.gk, 90); assert.equal(t.rating.def, avg('DEF')); assert.equal(t.rating.mid, avg('MID')); assert.equal(t.rating.att, avg('FWD')); assert.ok(team('tra').rating.def < team('par').rating.def - 5);
});
test('on the pitch a quick man is quicker, a finisher finishes, a defender tackles and a great keeper keeps', () => {
  const m = match('rma', 'bay'), mb = inMatch(m, 0, 'Mbappé'), kane = inMatch(m, 1, 'Kane'), tah = inMatch(m, 1, 'Tah'), co = inMatch(m, 0, 'Courtois');
  assert.ok(mb.pace > kane.pace + 0.45, 'Mbappé ' + mb.pace.toFixed(2) + ' v Kane ' + kane.pace.toFixed(2)); assert.ok(kane.shot > mb.shot && kane.shot > tah.shot + 0.5); assert.ok(tah.tackle > kane.tackle + 0.35 && tah.tackle > mb.tackle + 0.5);
  assert.ok(mb.ctl > tah.ctl + 0.25); assert.equal(mb.ovr, 91); assert.equal(kane.ovr, 90);
  const m2 = match('jpn', 'usa'), su = inMatch(m2, 0, 'Suzuki'); assert.ok(co.gk > su.gk + 0.25, co.gk + ' v ' + su.gk);
});
test('two matches with the same sides give a player the same ability: there is no luck in a rated player', () => { const a = inMatch(match('rma', 'bay', { seed: 1 }), 0, 'Vinícius'), b = inMatch(match('rma', 'bay', { seed: 99 }), 0, 'Vinícius'); assert.equal(a.pace, b.pace); assert.equal(a.shot, b.shot); assert.equal(a.pass, b.pass); });
test('a player whose rating had to be estimated plays to that overall for his position', () => {
  const m = match('mun', 'fra'), q = inMatch(m, 0, 'Yoro'), g = inMatch(m, 1, 'Saliba'); assert.equal(q.ovr, 81); assert.ok(q.tackle > 0.6 && q.tackle < g.tackle, q.tackle + ' v ' + g.tackle); assert.ok(q.shot < 0.5 && q.pace > 7 && q.pace < 8.3);
});
test('invented clubs are as they were: every player at his team\'s level, and free to try any skill move', () => {
  const m = new Sim.Match({ home: TEAMS[0], away: TEAMS[1], human: 0, halfSeconds: 180, seed: 3 }), p = m.teams[0].players[9]; assert.equal(p.stars, 5); assert.equal(p.ovr, TEAMS[0].rating.att);
});
test('skill moves need the feet for them: stars follow dribbling', () => {
  const m = match('bar', 'mun'), yamal = inMatch(m, 0, 'Yamal'), cubarsi = inMatch(m, 0, 'Cubarsí'), mag = inMatch(m, 1, 'Maguire'); assert.equal(yamal.stars, 5); assert.equal(mag.stars, 2); assert.equal(inMatch(m, 0, 'Joan García').stars, 1); assert.equal(cubarsi.stars, 3);
  assert.equal(m.skillType(yamal, 'flick'), 'flick'); assert.equal(m.skillType(yamal, 'spin'), 'spin'); assert.equal(m.skillType(mag, 'spin'), 'side', 'a roulette is beyond him: he side-steps'); assert.equal(m.skillType(mag, 'flick'), 'knock'); assert.equal(m.skillType(cubarsi, 'spin'), 'spin'); assert.equal(m.skillType(cubarsi, 'flick'), 'knock');
  assert.equal(m.skillType(mag, 'step'), 'step'); assert.equal(m.skillType(mag, 'fake'), 'fake');
});
test('asking a two-star player for a roulette gets a side-step', () => {
  const m = match('mun', 'bar'), mag = inMatch(m, 0, 'Maguire'); for (const p of m.players) if (p !== mag) put(p, p.team ? 40 : -40, p.idx * 5 - 25); put(mag, 0, 0); give(m, mag); mag.skillCd = 0;
  assert.equal(m._startSkill(mag, 'spin', 1), true); assert.equal(mag.skill.type, 'side');
});
test('a strong player tires more slowly', () => {
  const left = name => { const m = match('dor', 'mci'), p = m.players.find(q => q.name === name); for (const q of m.players) if (q !== p) put(q, q.team ? 45 : -45, q.idx * 5 - 25); put(p, -30, 0); give(m, p); m.setCtrl(m.teams[p.team], p); p.stamina = 1; return p; };
  const run10 = (m, p) => { const t = m.teams[p.team]; };
  const tired = (teamA, teamB, name, side) => { const m = match(teamA, teamB, { human: side }), p = m.teams[side].players.find(q => q.name === name), d = m.teams[side].dir; for (const q of m.players) if (q !== p) put(q, q.team === side ? -45 * d : 45 * d, q.idx * 5 - 25); put(p, -30 * d, 0); give(m, p); p.stamina = 1; run(m, 6, () => { m.input.mx = d; m.input.sprint = true; m.input.sprintAmt = 1; if (Math.abs(p.x) > 40) p.x = -30 * d; }); return p.stamina; };
  const strong = tired('dor', 'mci', 'Nmecha', 0), slight = tired('mci', 'dor', 'Foden', 0); assert.ok(strong > slight + 0.05, 'Nmecha ' + strong.toFixed(2) + ' v Foden ' + slight.toFixed(2));
});
