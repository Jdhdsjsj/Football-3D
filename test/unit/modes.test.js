// The extra modes: a player of my own, and the free-kick challenge.
const { test } = require('node:test'); const assert = require('node:assert/strict');
const { Sim, TEAMS, start, put, give, run, DT } = require('./pitch.js');
const Modes = require('../../src/modes.js');
const fen = TEAMS.find(t => t.id === 'fen');

test('a new player of my own: sixty in everything, thirty points to hand out, an overall that depends on where he plays', () => {
  const me = Modes.newPlayer(); assert.deepEqual(me.a, { pac: 60, sho: 60, pas: 60, dri: 60, def: 60, phy: 60 }); assert.equal(me.pts, 30); assert.equal(me.pos, 'FWD'); assert.equal(me.foot, 'R'); assert.deepEqual([me.skin, me.hair, me.boots], [0, 0, 0]);
  assert.equal(Modes.overall(me), 60);
  me.a.sho = 90; const asForward = Modes.overall(me); me.pos = 'DEF'; const asDefender = Modes.overall(me); assert.ok(asForward > asDefender + 4, 'shooting counts for a forward, not for a defender: ' + asForward + ' against ' + asDefender);
});

test('points are spent one at a time, never past 95 or below what he has earned his way to; a point taken back is a point to spend', () => {
  const me = Modes.newPlayer();
  assert.ok(Modes.spend(me, 'pac', 1)); assert.equal(me.a.pac, 61); assert.equal(me.pts, 29);
  for (let k = 0; k < 40; k++) Modes.spend(me, 'pac', 1); assert.equal(me.a.pac, 90, 'thirty points raise it by thirty'); assert.equal(me.pts, 0); assert.equal(Modes.spend(me, 'sho', 1), false, 'nothing left');
  assert.ok(Modes.spend(me, 'pac', -1)); assert.equal(me.pts, 1); for (let k = 0; k < 60; k++) Modes.spend(me, 'pac', -1); assert.equal(me.a.pac, 60, 'not below where he started'); assert.equal(me.pts, 30);
  me.pts = 99; for (let k = 0; k < 60; k++) Modes.spend(me, 'dri', 1); assert.equal(me.a.dri, 95);
  assert.equal(Modes.spend(me, 'nonsense', 1), false);
});

test('he is tidied when loaded: a name cut to fourteen letters, a number from 1 to 99, nothing out of range', () => {
  const me = Modes.tidy({ on: true, name: '  <b>Mehmet Ege Yıldız Junior</b> ', num: 250, pos: 'GK', foot: 'X', skin: 77, hair: -3, boots: 'x', a: { pac: 300, sho: -5, pas: 'x' }, pts: -4, base: { pac: 10 }, team: 'fen', swap: 42 });
  assert.ok(me.name.length <= 14 && !/[<>]/.test(me.name)); assert.equal(me.num, 99); assert.equal(me.pos, 'FWD'); assert.equal(me.foot, 'R'); assert.deepEqual([me.skin, me.hair, me.boots], [5, 0, 0], 'six skin tones, seven hair colours, five pairs of boots');
  assert.deepEqual([me.a.pac, me.a.sho, me.a.pas, me.pts], [95, 40, 60, 0]); assert.equal(me.swap, 10);
  assert.equal(Modes.tidy(null), null);
});

test('put in a side, he takes the place I chose with his own name, number, foot and ratings, and plays like them', () => {
  const me = Modes.newPlayer(); Object.assign(me, { on: true, name: 'Ege', num: 77, pos: 'FWD', foot: 'L', team: 'fen', swap: 9 }); me.a = { pac: 93, sho: 90, pas: 70, dri: 88, def: 40, phy: 70 };
  const side = Modes.withPlayer(fen, me); assert.notEqual(side, fen); assert.equal(fen.players[9].name !== 'Ege', true, 'the club itself is not changed');
  assert.equal(side.players[9].name, 'Ege'); assert.equal(side.players[9].num, 77); assert.equal(side.players[9].r.ovr, Modes.overall(me)); assert.equal(side.players[9].r.sho, 90);
  assert.equal(side.players.filter(p => p.num === 77).length, 1, 'nobody else keeps his number');
  const taken = fen.players[3].num, twin = Modes.withPlayer(fen, Object.assign({}, me, { num: taken })); assert.equal(twin.players[9].num, taken); assert.equal(twin.players.filter(p => p.num === taken).length, 1, 'a number somebody already wears becomes his alone'); assert.equal(new Set(twin.players.map(p => p.num)).size, 11, 'and the man who wore it gets the one that came free');
  const m = new Sim.Match({ home: side, away: TEAMS[1], human: 0, seed: 2 }), p = m.teams[0].players[9];
  assert.equal(p.name, 'Ege'); assert.equal(p.foot, 'L'); assert.equal(p.ovr, Modes.overall(me)); assert.ok(p.shot > 0.9 && p.pace > m.teams[0].players[3].pace, 'his shooting and pace are his own');
  assert.equal(Modes.withPlayer(TEAMS[1], me), TEAMS[1], 'another club is left alone'); me.on = false; assert.equal(Modes.withPlayer(fen, me), fen, 'and so is his own while he is not in the side');
});

test('a player whose overall is all that is known plays like one of that overall: never with missing numbers', () => {
  const side = Object.assign({}, fen, { players: fen.players.map((p, i) => i === 9 ? { name: 'Onlyovr', num: 9, look: 1, r: { ovr: 80 } } : p) });
  const m = new Sim.Match({ home: side, away: TEAMS[1], human: 0, seed: 2 }), p = m.teams[0].players[9];
  for (const k of ['pace', 'shot', 'pass', 'tackle', 'ctl', 'phy']) assert.ok(typeof p[k] === 'number' && p[k] === p[k] && p[k] > 0, k + ' is ' + p[k]);
  assert.equal(p.ovr, 80);
});

test('he looks the way I made him, home or away, and the man who comes on for him looks like himself', () => {
  const me = Modes.newPlayer(); Object.assign(me, { on: true, name: 'Ege', team: 'fen', swap: 9, skin: 4, hair: 5, boots: 2 });
  const side = Modes.withPlayer(fen, me); assert.deepEqual([side.players[9].look, side.players[9].hair, side.players[9].boots], [4, 5, 2]);
  for (const home of [true, false]) {
    const m = start(home ? { home: side, away: TEAMS[1], human: 0 } : { home: TEAMS[1], away: side, human: 1 }), t = m.teams[home ? 0 : 1], p = t.players[9];
    assert.deepEqual([p.name, p.look, p.hair, p.boots], ['Ege', 4, 5, 2]); assert.deepEqual([t.players[3].hair, t.players[3].boots], [-1, -1], 'everybody else is as the game drew him');
    if (!home) continue;
    const on = t.bench.find(b => b.role !== 'GK'); assert.equal(m.sub(0, p, on), true); m.startRestart('throwin', 0, 10, 34); run(m, 1.5);
    assert.equal(p.name, on.name); assert.deepEqual([p.hair, p.boots], [-1, -1], 'the substitute does not wear his hair and boots');
  }
});

test('what a match was for him: the goals and assists that were his, even if he went off afterwards', () => {
  const me = Modes.newPlayer(); Object.assign(me, { on: true, name: 'Ege', team: 'fen', swap: 9 });
  const m = start({ home: Modes.withPlayer(fen, me), away: TEAMS[1], human: 0 }), t = m.teams[0], p = t.players[9], mate = t.players[10];
  const goal = (scorer, from) => { m.state = 'play'; m.ball.lastTouch = scorer; m.ball.shooter = scorer; m.ball.shotTime = m.time; scorer.from = from || null; scorer.fromT = m.time; m._scoreGoal(t.dir); };
  goal(p, mate); goal(p, null); goal(mate, p); goal(mate, t.players[8]);
  let got = Modes.played(m, 0, me); assert.deepEqual([got.goals, got.assists, got.man === p], [2, 1, true]);
  m.state = 'play'; const on = t.bench.find(b => b.role !== 'GK'); assert.equal(m.sub(0, p, on), true); m.startRestart('throwin', 0, 10, 34); run(m, 1.5); assert.equal(p.name, on.name);
  goal(p, mate);      // the man who came on scores: not his
  got = Modes.played(m, 0, me); assert.deepEqual([got.goals, got.assists, got.man], [2, 1, null], 'what he did before going off still counts, and he is no longer on the pitch');
  assert.equal(Modes.played(m, 1, me), null, 'he was never in the other side'); me.on = false; assert.equal(Modes.played(start(), 0, me), null);
});

test('his skill stars come from his dribbling, and the page says the same as the pitch', () => {
  for (const [dri, stars] of [[60, 2], [75, 2], [76, 3], [82, 3], [83, 4], [87, 4], [88, 5], [95, 5]]) {
    const me = Modes.newPlayer(); Object.assign(me, { on: true, team: 'fen', swap: 9 }); me.a.dri = dri; assert.equal(Modes.stars(me), stars, 'dribbling ' + dri);
    const m = new Sim.Match({ home: Modes.withPlayer(fen, me), away: TEAMS[1], human: 0, seed: 2 }); assert.equal(m.teams[0].players[9].stars, stars, 'on the pitch with dribbling ' + dri);
  }
});

test('a match earns him points: one for playing, one a goal, one an assist, one for man of the match, five at most', () => {
  const me = Modes.newPlayer(); me.pts = 0;
  assert.equal(Modes.earn(me, { goals: 0, assists: 0, motm: false }), 1); assert.equal(Modes.earn(me, { goals: 2, assists: 1, motm: true }), 5); assert.equal(Modes.earn(me, { goals: 9, assists: 9, motm: true }), 5);
  assert.equal(me.pts, 11); assert.equal(me.played, 3); assert.equal(me.goals, 11);
});

test('the free-kick challenge: ten kicks from the edge of the area, one after another, and a count of those scored', () => {
  const m = new Sim.Match({ home: fen, away: TEAMS.find(t => t.id === 'gal'), human: 0, halfSeconds: 3600, seed: 4 }), d = new Modes.FreeKicks(m, { kicks: 10, rng: Sim.makeRng(4) }); d.start();
  assert.equal(d.kick, 1); assert.equal(m.state, 'restart'); assert.equal(m.restart.type, 'freekick'); assert.equal(m.restart.team, 0);
  const dir = m.teams[0].dir, dist = Math.hypot(52.5 * dir - m.restart.x, m.restart.y); assert.ok(dist > 17 && dist < 30 && m.restart.x * dir > 20, 'from ' + dist.toFixed(1) + ' m');
  const spots = new Set(); let guard = 0, shots = 0;
  while (!d.done && guard++ < 60 * 400) {
    if (m.state === 'restart' && m.restart.ready && m.restart.type === 'freekick') { spots.add(Math.round(m.restart.x) + ',' + Math.round(m.restart.y)); m.input.shootDown = true; m.step(DT); for (let k = 0; k < 25; k++) m.step(DT); m.input.shootUp = true; shots++; }
    m.step(DT); for (const e of m.events) d.note(e); m.events.length = 0; d.tick(DT);
  }
  assert.ok(d.done, 'it comes to an end: kick ' + d.kick + ' after ' + shots + ' shots'); assert.equal(d.results.length, 10); assert.ok(spots.size >= 6, 'from different places: ' + spots.size);
  assert.equal(d.scored, d.results.filter(r => r === 'goal').length); assert.ok(d.scored >= 0 && d.scored <= 10); assert.equal(d.scored, m.teams[0].score, 'the scoreboard counts them');
  assert.ok(m.teams[1].score === 0, 'the other side never gets to play');
});

test('whatever the kicks are like, the challenge ends after ten and its count is the scoreboard\'s', () => {
  for (let seed = 1; seed <= 8; seed++) {
    const rng = Sim.makeRng(seed * 31), m = new Sim.Match({ home: seed % 2 ? fen : TEAMS[seed], away: seed % 2 ? TEAMS[seed + 3] : fen, human: seed % 3 === 0 ? 1 : 0, halfSeconds: 3600, seed, difficulty: ['easy', 'normal', 'hard'][seed % 3] }), me = m.human, d = new Modes.FreeKicks(m, { kicks: 10, rng: Sim.makeRng(seed) }); d.start();
    let guard = 0;
    while (!d.done && guard++ < 60 * 500) {
      if (m.state === 'restart' && m.restart.ready && m.restart.type === 'freekick' && m.restart.fk) {
        const fk = m.restart.fk, inp = m.inputs[me]; fk.aim = (rng() - 0.5) * 0.4; fk.lift = 0.1 + rng() * 0.35; fk.sx = rng() < 0.5 ? 0 : rng() * 2 - 1; inp.finesse = rng() < 0.3; inp.power = !inp.finesse && rng() < 0.3;
        inp.shootDown = true; m.step(DT); inp.shootDown = false; for (let k = 0, n = 10 + Math.floor(rng() * 55); k < n; k++) m.step(DT); inp.shootUp = true; m.step(DT); inp.shootUp = false; inp.finesse = inp.power = false;
      }
      m.step(DT); for (const e of m.events) d.note(e); m.events.length = 0; d.tick(DT);
    }
    assert.ok(d.done, 'seed ' + seed + ': it ends (kick ' + d.kick + ')'); assert.equal(d.results.length, 10);
    assert.equal(d.scored, m.teams[me].score, 'seed ' + seed + ': ' + d.results.join(' ')); assert.equal(m.teams[1 - me].score, 0, 'seed ' + seed + ': the other side never scores');
    assert.equal(m.teams[0].players.length + m.teams[1].players.length, 22, 'nobody is sent off in practice');
  }
});

test('a kick is over when it is scored, saved, gone out of play, or nothing has come of it for a few seconds', () => {
  const m = new Sim.Match({ home: fen, away: TEAMS.find(t => t.id === 'gal'), human: 0, halfSeconds: 3600, seed: 9 }), d = new Modes.FreeKicks(m, { kicks: 3, rng: Sim.makeRng(1) }); d.start();
  const wait = () => { let n = 0; while (!(m.state === 'restart' && m.restart.ready) && n++ < 600) { m.step(DT); m.events.length = 0; d.tick(DT); } };
  wait(); assert.equal(d.kick, 1); let n = 0; while (d.kick === 1 && n++ < 60 * 30) { m.step(DT); for (const e of m.events) d.note(e); m.events.length = 0; d.tick(DT); }
  assert.equal(d.kick, 2, 'left untaken for a while, the kick is lost and the next is set'); assert.equal(d.results[0], 'miss');
  wait(); m.input.shootDown = true; m.step(DT); for (let k = 0; k < 20; k++) m.step(DT); m.input.shootUp = true;
  n = 0; while (!d.live && n++ < 300) { m.step(DT); m.events.length = 0; d.tick(DT); } assert.ok(d.live, 'once it is struck the kick is on');
  d.note({ type: 'save' }); d.tick(DT); assert.equal(d.results[1], 'saved', 'the keeper saving it ends it');
});

test('the other side getting hold of the ball ends the kick as a miss; a goal for them is no goal of mine', () => {
  const mk = () => { const m = new Sim.Match({ home: fen, away: TEAMS.find(t => t.id === 'gal'), human: 0, halfSeconds: 3600, seed: 9 }), d = new Modes.FreeKicks(m, { kicks: 3, rng: Sim.makeRng(1) }); d.start();
    let n = 0; while (!(m.state === 'restart' && m.restart.ready) && n++ < 600) { m.step(DT); m.events.length = 0; d.tick(DT); }
    m.input.shootDown = true; m.step(DT); for (let k = 0; k < 20; k++) m.step(DT); m.input.shootUp = true; n = 0; while (!d.live && n++ < 300) { m.step(DT); m.events.length = 0; d.tick(DT); } assert.ok(d.live); return [m, d]; };
  let [m, d] = mk(); const foe = m.teams[1].players[4]; let t = 0;      // a defender has it at his feet: no need to wait out the five seconds
  while (!d.results.length && t < 3) { m.state = 'play'; m.ball.owner = foe; d.tick(DT); t += DT; }
  assert.deepEqual(d.results, ['miss']); assert.ok(t > 0.3 && t < 1, 'after ' + t.toFixed(2) + ' s'); assert.equal(d.scored, 0);
  [m, d] = mk(); d.note({ type: 'goal', team: 1 }); d.tick(DT); assert.deepEqual(d.results, ['miss'], 'their goal'); assert.equal(d.scored, 0);
  [m, d] = mk(); d.note({ type: 'goal', team: 0 }); d.tick(DT); assert.deepEqual(d.results, ['goal']); assert.equal(d.scored, 1);
});

test('a ball that goes in off the keeper, or is put in on the rebound, is a goal all the same', () => {
  const m = new Sim.Match({ home: fen, away: TEAMS.find(t => t.id === 'gal'), human: 0, halfSeconds: 3600, seed: 9 }), d = new Modes.FreeKicks(m, { kicks: 3, rng: Sim.makeRng(1) }); d.start();
  let n = 0; while (!(m.state === 'restart' && m.restart.ready) && n++ < 600) { m.step(DT); m.events.length = 0; d.tick(DT); }
  m.input.shootDown = true; m.step(DT); for (let k = 0; k < 20; k++) m.step(DT); m.input.shootUp = true; n = 0; while (!d.live && n++ < 300) { m.step(DT); m.events.length = 0; d.tick(DT); }
  d.note({ type: 'save' }); d.tick(DT); assert.deepEqual(d.results, ['saved']); assert.equal(d.scored, 0);
  d.tick(DT); d.note({ type: 'goal', team: 0 }); d.tick(DT); assert.deepEqual(d.results, ['goal'], 'the save is forgotten'); assert.equal(d.scored, 1); assert.equal(d.kick, 1, 'and it is still the same kick');
  d.tick(DT); d.tick(DT); assert.deepEqual(d.results, ['goal']); assert.equal(d.scored, 1, 'counted once');
});

test('a mark out of ten for a match: six for turning up, more for goals, assists and work, less for cards and defeat; never below three or above ten', () => {
  const r = Modes.rating, quiet = { goals: 0, assists: 0, shots: 0, passes: 0, tackles: 0, result: 'draw' };
  assert.equal(r(quiet), 6.0);
  assert.ok(r({ ...quiet, goals: 1 }) >= 7.0 && r({ ...quiet, goals: 1 }) <= 7.5); assert.ok(r({ ...quiet, goals: 2 }) > r({ ...quiet, goals: 1 })); assert.ok(r({ ...quiet, goals: 3 }) >= 8.8);
  assert.ok(r({ ...quiet, assists: 1 }) > 6.4 && r({ ...quiet, assists: 1 }) < r({ ...quiet, goals: 1 }));
  assert.ok(r({ ...quiet, passes: 20 }) > 6.3); assert.equal(r({ ...quiet, passes: 500 }), r({ ...quiet, passes: 60 }), 'passing counts only so far');
  assert.ok(r({ ...quiet, tackles: 3 }) > 6.4); assert.ok(r({ ...quiet, shots: 3 }) > 6.0);
  assert.ok(r({ ...quiet, result: 'win' }) > 6.0 && r({ ...quiet, result: 'loss' }) < 6.0);
  assert.ok(r({ ...quiet, yellow: true }) < 6.0); assert.ok(r({ ...quiet, red: true }) <= 4.5);
  assert.equal(r({ goals: 9, assists: 9, shots: 30, passes: 90, tackles: 20, result: 'win' }), 10); assert.equal(r({ ...quiet, red: true, result: 'loss', yellow: true }) >= 3, true);
  for (const x of [r(quiet), r({ ...quiet, goals: 1, passes: 13 }), r({ ...quiet, tackles: 2, result: 'loss' })]) assert.equal(x, Math.round(x * 10) / 10, 'to one decimal');
  assert.equal(r(null), 6.0); assert.equal(r({ goals: 'x' }), 6.0);
});

test('my player as a man on a team sheet: the same man withPlayer puts in, with anything else asked for on top', () => {
  const me = Object.assign(Modes.newPlayer(), { on: true, team: 'fen', swap: 9, name: 'Ege', num: 7, skin: 2, hair: 3, boots: 1, foot: 'L' }); me.a.sho = 80;
  assert.deepEqual(Modes.asMan(me), Modes.withPlayer(fen, me).players[9]);
  const m = Modes.asMan(me, { pid: 'me', num: 23 }); assert.equal(m.pid, 'me'); assert.equal(m.num, 23); assert.equal(m.name, 'Ege'); assert.equal(m.mine, true); assert.equal(m.foot, 'L'); assert.deepEqual([m.look, m.hair, m.boots], [2, 3, 1]);
  assert.equal(m.r.sho, 80); assert.equal(m.r.ovr, Modes.overall(me)); assert.equal(me.pid, undefined, 'the player himself is not changed');
});
