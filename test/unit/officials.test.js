// The referee and his two assistants: they follow the match and signal, and never touch it.
const { test } = require('node:test'); const assert = require('node:assert/strict');
const { Sim, TEAMS, start, put, give, run, DT } = require('./pitch.js');
const C = Sim.C, hyp = Math.hypot;
const fresh = (o) => new Sim.Match(Object.assign({ home: TEAMS[36], away: TEAMS[39], halfSeconds: 180, seed: 11 }, o));
function play(m, sec, each) { for (let i = 0; i < Math.round(sec * 60); i++) { m.step(DT); m.events.length = 0; if (m.state === 'break') m.resume(); if (each) each(i); } }
const has = (m) => assert.ok(m.officials && m.officials.length === 3, 'the match has no officials yet');

test('a match has a referee and two assistants, dressed apart from the players', () => {
  const m = fresh(); has(m); const [ref, a, b] = m.officials;
  assert.equal(ref.role, 'REF'); assert.equal(a.role, 'AR'); assert.equal(b.role, 'AR');
  for (const o of m.officials) { assert.equal(o.team, 2, 'officials are their own side'); assert.ok(isFinite(o.x) && isFinite(o.y) && isFinite(o.face)); assert.equal(typeof o.anim, 'number'); assert.equal(o.state, 'run'); }
  assert.ok(Math.abs(ref.x) < 15 && Math.abs(ref.y) < 15, 'the referee starts near the middle: ' + [ref.x, ref.y]);
  assert.ok(a.y < -C.HY && b.y > C.HY, 'one assistant on each touchline: ' + [a.y, b.y]);
});

test('they change nothing: the same match plays out to the same score and positions with or without them', () => {
  const m1 = fresh(), m2 = fresh(); has(m1); m2._officials = function () {};      // the second match has officials who never move
  play(m1, 70); play(m2, 70);
  assert.equal(m1.time, m2.time); assert.deepEqual([m1.teams[0].score, m1.teams[1].score], [m2.teams[0].score, m2.teams[1].score]);
  assert.deepEqual([m1.ball.x, m1.ball.y, m1.ball.z], [m2.ball.x, m2.ball.y, m2.ball.z]);
  for (let i = 0; i < 22; i++) assert.deepEqual([m1.players[i].x, m1.players[i].y], [m2.players[i].x, m2.players[i].y], 'player ' + i);
  assert.deepEqual(m1.teams.map(t => t.stats), m2.teams.map(t => t.stats));
});

test('the referee keeps up with play, stays on the pitch and out from under the ball', () => {
  const m = fresh(); has(m); const ref = m.officials[0], d = []; let top = 0;
  play(m, 90, () => { if (m.state !== 'play') return; d.push(hyp(ref.x - m.ball.x, ref.y - m.ball.y)); top = Math.max(top, hyp(ref.vx, ref.vy)); assert.ok(Math.abs(ref.x) <= C.HX && Math.abs(ref.y) <= C.HY, 'he left the pitch: ' + [ref.x, ref.y]); });
  assert.ok(d.length > 1500, 'open play was sampled: ' + d.length);
  const mean = d.reduce((a, b) => a + b, 0) / d.length, close = d.filter(x => x < 3).length / d.length, far = d.filter(x => x > 30).length / d.length;
  assert.ok(mean > 7 && mean < 20, 'on average he is ' + mean.toFixed(1) + ' m from the ball');
  assert.ok(close < 0.04, 'he is within three metres of the ball ' + (close * 100).toFixed(1) + '% of the time');
  assert.ok(far < 0.1, 'he is more than thirty metres away ' + (far * 100).toFixed(1) + '% of the time');
  assert.ok(top > 3 && top < 8.5, 'he runs, at a human pace: ' + top.toFixed(1) + ' m/s');
});

test('each assistant keeps to his touchline and his half, level with the last outfield defender or the ball', () => {
  const m = fresh(); has(m); const [, near, far] = m.officials; let ok = 0, n = 0;
  play(m, 80, (i) => {
    assert.ok(Math.abs(near.y + C.HY + 1) < 0.01 && Math.abs(far.y - C.HY - 1) < 0.01, 'off the line: ' + [near.y, far.y]);
    assert.ok(near.x >= -0.01 && near.x <= C.HX + 0.01 && far.x <= 0.01 && far.x >= -C.HX - 0.01, 'out of his half: ' + [near.x, far.x]);
    if (m.state !== 'play' || i % 30) return;
    // the right half is defended by the team whose goal is at +x
    const dfn = m.teams.find(t => t.dir < 0), xs = dfn.players.map(p => p.x).sort((a, b) => b - a), line = Math.min(C.HX, Math.max(0, xs[1], m.ball.x));
    n++; if (Math.abs(near.x - line) < 4) ok++;
  });
  assert.ok(n > 40 && ok / n > 0.6, 'the near assistant was level ' + ok + ' times of ' + n);
});

test('a foul by a slide tackle is a yellow card, and the referee holds it up', () => {
  const m = start(), ref = m.officials[0], q = m.teams[1].players[5], c = m.teams[0].players[9]; put(q, 10, 5); put(c, 10.5, 5);
  m._foul(q, c, true); assert.equal(q.yellow, 1);
  assert.equal(ref.sign, 'card', 'the sign is ' + ref.sign); assert.ok(ref.signT > 1.5, 'for a couple of seconds: ' + ref.signT);
  run(m, 3.2); assert.notEqual(ref.sign, 'card', 'and then puts it away');
});

test('an ordinary foul gets the whistle and an arm pointing the way the free kick goes', () => {
  const m = start(), ref = m.officials[0], q = m.teams[1].players[5], c = m.teams[0].players[9]; put(q, -10, 5); put(c, -10.5, 5);
  m._foul(q, c, false); assert.equal(ref.sign, 'point'); assert.ok(ref.signT > 0.8);
  assert.ok(ref.ux * m.teams[0].dir > 0.9, 'he points toward the goal the fouled side attacks: ' + [ref.ux, ref.uy]);
  run(m, 0.5); assert.ok(hyp(ref.x - c.x, ref.y - c.y) < 16, 'and he comes over to the spot: ' + hyp(ref.x - c.x, ref.y - c.y).toFixed(1));
});

test('offside raises the flag of the assistant in that half, and only his', () => {
  const m = start(), [, near, far] = m.officials, p = m.teams[0].players[9]; put(p, 30, -4);
  m._offside(p); assert.equal(near.sign, 'flag'); assert.notEqual(far.sign, 'flag'); assert.ok(near.signT > 1);
  const m2 = start(), q = m2.teams[1].players[9]; put(q, -30, 4); m2._offside(q); assert.equal(m2.officials[2].sign, 'flag'); assert.notEqual(m2.officials[1].sign, 'flag');
  run(m, 3.5); assert.notEqual(near.sign, 'flag', 'the flag comes down again');
});

test('when a goal is scored the referee points to the centre spot', () => {
  const m = start(), ref = m.officials[0], t = m.teams[0], q = t.players[9], b = m.ball; put(q, 44 * t.dir, 2); m.teams[1].players[0].y = 3.4; ref.x = 30 * t.dir; ref.y = 12;
  Object.assign(b, { owner: null, held: false, x: 49 * t.dir, y: 0.3, z: 0.3, vx: 25 * t.dir, vy: 0, vz: 0, lastTouch: q, lastTeam: 0, shot: true, shooter: q, shotTime: m.time, offside: [], passTarget: null });
  let n = 0; while (m.state !== 'goal' && n++ < 120) m.step(DT); assert.equal(m.state, 'goal');
  assert.equal(ref.sign, 'point'); const to = [0 - ref.x, 0 - ref.y], l = hyp(to[0], to[1]);
  assert.ok((ref.ux * to[0] + ref.uy * to[1]) / l > 0.95, 'his arm points at the middle: ' + [ref.ux, ref.uy]);
});

test('for a set piece the officials are in place when the picture cuts to it', () => {
  const m = start(), ref = m.officials[0]; ref.x = -40; ref.y = -25;
  m.startRestart('corner', 0, C.HX - 0.3, C.HY - 0.3); let n = 0; while (!(m.restart && m.restart.placed) && n++ < 200) m.step(DT);
  assert.ok(m.restart.placed); const d = hyp(ref.x - m.ball.x, ref.y - m.ball.y);
  assert.ok(d > 8 && d < 30 && ref.x > 20, 'the referee has come across for the corner: ' + [ref.x.toFixed(1), ref.y.toFixed(1)]);
  assert.ok(m.officials[1].x > C.HX - 3, 'and the near assistant is on the goal line: ' + m.officials[1].x);
});

test('the officials never use the match dice', () => {
  const m = fresh(); has(m); play(m, 5); let calls = 0; const real = m.rng; m.rng = function () { calls++; return real(); };
  for (let i = 0; i < 600; i++) m._officials(DT); assert.equal(calls, 0);
});
