// More of the laws: sendings-off, extra time, advantage, injuries, substitutions, and who played best.
const { test } = require('node:test'); const assert = require('node:assert/strict');
const { Sim, TEAMS, start, put, give, run, DT } = require('./pitch.js');
const C = Sim.C;
/* play on until the match is in open play again, taking whatever restart is waiting */
function on(m, max = 1500) { let n = 0; while (m.state !== 'play' && n++ < max) { if (m.state === 'restart' && m.restart.ready) m.input.pass = true; if (m.state === 'break') m.resume(); m.step(DT); } return m.state; }
function placed(m) { let n = 0; while (m.state === 'restart' && !m.restart.placed && n++ < 300) m.step(DT); }
const types = m => m.events.map(e => e.type);
const far = (m, team) => { for (const p of m.teams[team].out) put(p, -30 * m.teams[team].dir, -20 + p.idx * 4); };

test('a second yellow card is a red: he goes off, and his side plays on with ten', () => {
  const m = start(), q = m.teams[1].players[5], c = m.teams[0].players[9]; put(q, 0, 5); put(c, 0.5, 5);
  m._foul(q, c, true); assert.equal(q.yellow, 1); assert.ok(!q.off); on(m); m.events.length = 0;
  put(q, 0, 5); put(c, 0.5, 5); m._foul(q, c, true);
  const red = m.events.find(e => e.type === 'red'); assert.ok(red, 'a red card is announced: ' + types(m)); assert.equal(red.name, q.name); assert.equal(red.second, true); assert.equal(red.team, 1);
  assert.equal(m.officials[0].sign, 'red', 'the referee shows it');
  placed(m); assert.equal(q.off, true); assert.equal(m.teams[1].players.length, 10); assert.ok(!m.teams[1].out.includes(q) && !m.teams[1].players.includes(q));
  assert.equal(m.players.length, 22, 'he keeps his place in the list of everyone, so numbers still line up'); assert.equal(m.teams[1].stats.reds, 1);
  on(m); let bad = '';
  run(m, 40, () => { if (m.ball.owner === q) bad = 'he had the ball'; if (m.teams[1].ctrl === q) bad = 'he was controlled'; if (Math.abs(q.y) < C.HY + 5) bad = 'he was on the pitch at ' + q.y; if (m.state === 'break') m.resume(); });
  assert.equal(bad, ''); assert.equal(m.teams[0].players.length, 11);
});

test('bringing down a man who is clean through is a straight red; with a defender covering it is only a yellow', () => {
  for (const cover of [false, true]) {
    const m = start(), q = m.teams[1].players[5], c = m.teams[0].players[9], d = m.teams[0].dir; for (const p of m.teams[1].out) put(p, 5 * d, -20 + p.idx * 4); put(c, 26 * d, 2); give(m, c); put(q, 25 * d, 2.3);
    if (cover) put(m.teams[1].players[3], 36 * d, 3);
    m._foul(q, c, true); const red = m.events.find(e => e.type === 'red');
    if (cover) { assert.ok(!red, 'covered: no red'); assert.equal(q.yellow, 1); }
    else { assert.ok(red && red.second === false, 'a straight red: ' + types(m)); placed(m); assert.equal(q.off, true); }
  }
});

test('a goalkeeper is booked at most once and stays on; and no side is ever reduced below eight', () => {
  const m = start(), gk = m.teams[1].players[0], c = m.teams[0].players[9];
  for (let i = 0; i < 3; i++) { put(c, 0.5, 5); put(gk, 0, 5); m._foul(gk, c, true); placed(m); on(m); }
  assert.equal(gk.yellow, 1); assert.ok(!gk.off); assert.equal(m.teams[1].players.length, 11);
  for (const q of m.teams[1].out.slice(0, 5)) { for (let i = 0; i < 2 && !q.off; i++) { put(c, 0.5, 5); put(q, 0, 5); m._foul(q, c, true); placed(m); on(m); } }
  assert.equal(m.teams[1].players.length, 8, 'three were sent off and then no more');
});

test('with men sent off the match still runs to the end, kick-offs, set pieces and all', () => {
  const m = new Sim.Match({ home: TEAMS[36], away: TEAMS[39], halfSeconds: 60, seed: 5 }); on(m);
  const c = m.teams[0].players[9]; for (const q of [m.teams[1].players[4], m.teams[1].players[7]]) { put(c, 0.5, 5); put(q, 0, 5); q.yellow = 1; m._foul(q, c, true); placed(m); on(m); }
  assert.equal(m.teams[1].players.length, 9); let n = 0;
  while (m.state !== 'full' && n++ < 60 * 200) { if (m.state === 'restart' && m.restart.ready) m.input.pass = true; if (m.state === 'break') m.resume(); m.step(DT); m.events.length = 0; for (const p of m.players) assert.ok(isFinite(p.x) && isFinite(p.y), 'a player went nowhere'); }
  assert.equal(m.state, 'full'); assert.ok(m.teams[1].players.every(p => !p.off));
});

test('a side that is men short can still be given a free kick, and can still defend a corner', () => {
  const m = start(), t = m.teams[0], opp = m.teams[1], d = t.dir;
  m._sendOff(t.players[5]); m._sendOff(t.players[6]); assert.equal(t.out.length, 8); assert.equal(opp.out.length, 10);
  const fk = { type: 'freekick', team: 0, x: 10 * d, y: 4 }; m._placeRestart(fk);      // the side with fewer men takes it
  assert.ok(fk.taker && fk.taker.team === 0); for (const p of opp.out) assert.ok(Math.hypot(p.x - fk.x, p.y - fk.y) >= 9.2, 'the other side stands back');
  for (const p of m.players) assert.ok(isFinite(p.x) && isFinite(p.y));
  m._sendOff(t.players[7]); assert.equal(t.out.length, 7);
  const ck = { type: 'corner', team: 1, x: -52.5 * d, y: 34 }; m._placeRestart(ck);      // three men short, and the others have a corner
  assert.ok(ck.taker && ck.taker.team === 1); for (const p of m.players) assert.ok(isFinite(p.x) && isFinite(p.y));
});

test('however many are sent off, and from whichever side, a match is played to its end', () => {
  for (let seed = 1; seed <= 8; seed++) {
    const m = new Sim.Match({ home: TEAMS[30 + seed], away: TEAMS[50 + seed], halfSeconds: 45, knockout: seed % 2 === 0, seed }); on(m);
    const off = [[3, 0], [0, 3], [2, 1], [1, 3], [3, 3], [1, 0], [3, 2], [0, 1]][seed - 1];
    for (let ti = 0; ti < 2; ti++) for (let k = 0; k < off[ti]; k++) m._sendOff(m.teams[ti].players[3 + k]);
    let n = 0; while (m.state !== 'full' && n++ < 60 * 600) { if (m.state === 'break') m.resume(); m.step(DT); m.events.length = 0; }
    assert.equal(m.state, 'full', 'seed ' + seed + ' stopped in ' + m.state); for (const p of m.players) assert.ok(isFinite(p.x) && isFinite(p.y));
  }
});

test('a drawn cup tie goes to extra time, two short halves, and to penalties only if still level', () => {
  const m = new Sim.Match({ home: TEAMS[36], away: TEAMS[39], halfSeconds: 30, seed: 5, knockout: true }), seen = []; let n = 0, kinds = [];
  const fix = () => { m.teams[0].score = m.teams[1].score = 1; };
  while (m.state !== 'full' && m.state !== 'shootout' && n++ < 60 * 400) {
    if (m.state === 'restart' && m.restart.ready) m.input.pass = true;
    if (m.state === 'break') { kinds.push(m.breakKind); fix(); m.resume(); }
    fix(); m.step(DT); if (seen[seen.length - 1] !== m.half) seen.push(m.half); m.events.length = 0;
  }
  assert.deepEqual(seen, [1, 2, 3, 4], 'four periods were played'); assert.deepEqual(kinds, ['half', 'extra', 'extra2', 'pens']); assert.equal(m.state, 'shootout');
  assert.equal(m.etSeconds, 10, 'each half of extra time is a third of a normal half');
  // the clock: 90 at the start of extra time, 105 at its half-time, 120 at the end
  const k = new Sim.Match({ home: TEAMS[36], away: TEAMS[39], halfSeconds: 30, seed: 5, knockout: true }); k.half = 3; k.clock = 0; assert.equal(k.clockText(), '90:00'); assert.equal(k.minute(), 91);
  k.clock = 10; assert.equal(k.clockText(), '105:00'); k.half = 4; k.clock = 5; assert.equal(k.clockText(), '112:30'); assert.equal(k.minute(), 113);
});

test('a goal in extra time settles it; and a league match that is level just ends', () => {
  const m = new Sim.Match({ home: TEAMS[36], away: TEAMS[39], halfSeconds: 30, seed: 5, knockout: true }); let n = 0;
  while (m.state !== 'full' && m.state !== 'shootout' && n++ < 60 * 400) { if (m.state === 'restart' && m.restart.ready) m.input.pass = true; if (m.state === 'break') { if (m.breakKind === 'extra2') m.teams[0].score++; m.resume(); } if (m.half < 3) m.teams[0].score = m.teams[1].score = 0; m.step(DT); m.events.length = 0; }
  assert.equal(m.state, 'full'); assert.equal(m.winner, 0); assert.equal(m.half, 4);
  const l = new Sim.Match({ home: TEAMS[36], away: TEAMS[39], halfSeconds: 30, seed: 5 }); n = 0;
  while (l.state !== 'full' && n++ < 60 * 400) { if (l.state === 'restart' && l.restart.ready) l.input.pass = true; if (l.state === 'break') l.resume(); l.teams[0].score = l.teams[1].score = 0; l.step(DT); l.events.length = 0; }
  assert.equal(l.state, 'full'); assert.equal(l.half, 2); assert.equal(l.winner, -1);
});

test('advantage: an ordinary foul is waved on when a team-mate is free to carry on, and whistled when nobody is', () => {
  for (const free of [true, false]) {
    const m = start(), q = m.teams[1].players[5], c = m.teams[0].players[8], mate = m.teams[0].players[9], d = m.teams[0].dir; far(m, 1); far(m, 0);
    put(c, 5 * d, 0); give(m, c); put(q, 4.4 * d, 0.2); if (free) put(mate, 10 * d, 3);
    m._foul(q, c, false);
    if (free) { assert.equal(m.state, 'play', 'play goes on'); assert.ok(types(m).includes('advantage'), types(m).join()); assert.equal(m.officials[0].sign, 'adv'); assert.equal(m.teams[1].stats.fouls, 1, 'the foul is still counted'); }
    else { assert.equal(m.state, 'restart'); assert.equal(m.restart.type, 'freekick'); assert.ok(!types(m).includes('advantage')); }
  }
  const m = start(), q = m.teams[1].players[5], c = m.teams[0].players[8], d = m.teams[0].dir; far(m, 1); far(m, 0); put(c, 5 * d, 0); give(m, c); put(q, 4.4 * d, 0.2); put(m.teams[0].players[9], 10 * d, 3);
  m._foul(q, c, true); assert.equal(m.state, 'restart', 'a foul worth a card always stops play');
});

test('a bad foul can leave a man hurt: slower until he is taken off', () => {
  const m = start(), q = m.teams[1].players[5], c = m.teams[0].players[9], pace = c.pace; m.rngX = () => 0;
  put(c, 0.5, 5); put(q, 0, 5); m._foul(q, c, true); assert.equal(c.hurt, true); assert.ok(c.pace < pace * 0.95, 'he is slower: ' + c.pace + ' from ' + pace);
  assert.ok(m.events.some(e => e.type === 'injury' && e.name === c.name));
  const m2 = start(), q2 = m2.teams[1].players[5], c2 = m2.teams[0].players[9]; m2.rngX = () => 0.99; m2._foul(q2, c2, true); assert.ok(!c2.hurt, 'most fouls hurt nobody');
});

test('substitutions: named for the next stoppage, like for like, five at most, and the new man is fresh', () => {
  const m = start(), t = m.teams[0], out = t.players[9]; assert.ok(t.bench && t.bench.length >= 5, 'the side has a bench: ' + (t.bench && t.bench.length));
  const who = t.bench.find(b => b.role !== 'GK'), old = out.name; out.stamina = 0.2; out.yellow = 1; out.hurt = true;
  assert.equal(m.sub(0, out, who), true); assert.equal(out.name, old, 'nothing changes until play stops');
  m.startRestart('throwin', 0, 10, C.HY); placed(m);
  assert.equal(out.name, who.name); assert.equal(out.num, who.num); assert.equal(out.stamina, 1); assert.equal(out.yellow, 0); assert.equal(out.hurt, false); assert.equal(t.subsLeft, 4); assert.equal(who.used, true);
  assert.ok(m.events.some(e => e.type === 'sub' && e.on === who.name && e.off === old && e.team === 0));
  assert.equal(m.sub(0, t.players[8], who), false, 'a man cannot come on twice'); assert.equal(m.sub(0, t.players[0], t.bench.find(b => b.role !== 'GK' && !b.used)), false, 'an outfield player cannot go in goal');
  const gk = t.bench.find(b => b.role === 'GK'); if (gk) assert.equal(m.sub(0, t.players[0], gk), true, 'keeper for keeper is fine');
  let ok = 0; for (const b of t.bench) if (!b.used && b.role !== 'GK' && m.sub(0, t.players[1 + ok], b)) ok++;
  assert.ok(ok <= 3, 'no more than five in all: ' + ok + ' more were accepted'); on(m); m.startRestart('throwin', 0, 10, C.HY); placed(m); assert.equal(t.subsLeft, 0);
});

test('the computer takes off a man who is hurt, at the next stoppage', () => {
  const m = start({ human: 0 }), t = m.teams[1], p = t.players[6], name = p.name; p.hurt = true; p.pace *= 0.86;
  m.startRestart('throwin', 0, 10, C.HY); placed(m); assert.notEqual(p.name, name, 'he has been replaced'); assert.equal(p.hurt, false); assert.equal(t.subsLeft, 4);
});

test('goals, assists, tackles and saves are counted for each player, and the best of them is man of the match', () => {
  const m = start(), t = m.teams[0], a = t.players[8], s = t.players[9], d = t.dir; far(m, 1); put(a, 30 * d, 6); put(s, 40 * d, 0); give(m, a);
  m.passTo(a, s, 'pass', 0.6, { noOffside: true }); let n = 0; while (m.ball.owner !== s && n++ < 240) m.step(DT); assert.equal(m.ball.owner, s, 'the pass arrived');
  m.teams[1].players[0].y = 20; Object.assign(m.ball, { owner: null, held: false, x: 49 * d, y: 0.3, z: 0.3, vx: 25 * d, vy: 0, vz: 0, lastTouch: s, lastTeam: 0, shot: true, shooter: s, shotTime: m.time, offside: [], passTarget: null });
  n = 0; while (m.state !== 'goal' && n++ < 120) m.step(DT); assert.equal(m.state, 'goal');
  assert.equal(s.st.goals, 1); assert.equal(a.st.assists, 1, 'the man who passed to the scorer gets the assist'); assert.equal(m.goals[m.goals.length - 1].assist, a.name);
  const best = m.motm(); assert.equal(best, s, 'the scorer is man of the match: ' + (best && best.name));
});

test('Legend is a level above Hard', () => {
  const D = Sim.DIFF; assert.ok(D && D.legend, 'there is a legend level'); const h = D.hard, l = D.legend;
  assert.ok(l.speed > h.speed && l.think < h.think && l.passNoise < h.passNoise && l.shotNoise < h.shotNoise && l.tackle > h.tackle && l.mark > h.mark && l.gkErr < h.gkErr && l.pen > h.pen);
  const m = new Sim.Match({ home: TEAMS[36], away: TEAMS[39], human: 0, difficulty: 'legend', seed: 3 }); assert.equal(m.teams[1].diff, D.legend);
});
