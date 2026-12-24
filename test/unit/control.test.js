// What the match engine does with the new controller actions.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Sim = require('../../src/sim.js'); globalThis.Sim = Sim;
const { TEAMS } = require('../../src/teams.js');
const DT = 1 / 60;

function start() {
  const m = new Sim.Match({ home: TEAMS[0], away: TEAMS[1], human: 0, halfSeconds: 180, seed: 3 });
  let n = 0;
  while (m.state !== 'play' && n++ < 900) { if (m.state === 'restart' && m.restart.ready) m.input.pass = true; m.step(DT); }
  assert.equal(m.state, 'play');
  for (const p of m.players) { p.x = (p.team ? 38 : -38) + p.idx % 4; p.y = -30 + p.idx * 6; p.vx = p.vy = 0; p.state = 'run'; p.stun = p.kickCd = p.tackleCd = 0; p.stamina = 1; }
  return m;
}
function put(p, x, y) { p.x = x; p.y = y; p.vx = p.vy = 0; }
function give(m, p) {
  const b = m.ball, d = m.teams[p.team].dir;
  Object.assign(b, { owner: p, held: false, x: p.x + 0.6 * d, y: p.y, z: 0, vx: 0, vy: 0, vz: 0, lastTeam: p.team, lastTouch: p, passTarget: null, offside: [], shot: false });
  p.face = d > 0 ? 0 : Math.PI;
  if (m.teams[p.team].isHuman) m.setCtrl(m.teams[p.team], p);
}
function highest(m, sec) { let z = 0; for (let i = 0; i < sec * 60; i++) { m.step(DT); z = Math.max(z, m.ball.z); } return z; }

test('a lob goes over heads to the team-mate you aim at', () => {
  const m = start(), us = m.teams[0], me = us.players[6], mate = us.players[9];
  put(me, -5, 0); put(mate, 22, 6); give(m, me);
  m.input.mx = 1; m.input.my = 0.2; m.input.lob = true; m.step(DT);
  assert.equal(m.ball.passTarget, mate);
  assert.ok(highest(m, 1) > 2.5, 'stayed low');
});

test('a normal pass to the same team-mate stays on the ground', () => {
  const m = start(), us = m.teams[0], me = us.players[6], mate = us.players[9];
  put(me, -5, 0); put(mate, 22, 6); give(m, me);
  m.input.mx = 1; m.input.my = 0.2; m.input.pass = true; m.step(DT);
  assert.equal(m.ball.passTarget, mate);
  assert.ok(highest(m, 1) < 0.5);
});

test('switch changes player when the other side has the ball, and pass alone does not', () => {
  const m = start(), us = m.teams[0], them = m.teams[1].players[9];
  put(them, 0, 0); give(m, them); m.setCtrl(us, us.players[9]); put(us.players[9], -20, 25); put(us.players[6], -6, 1);
  m.input.pass = true; m.step(DT); assert.equal(us.ctrl, us.players[9]);
  m.input.switchP = true; m.step(DT); assert.equal(us.ctrl, us.players[6]);
});

test('slide is its own action without the ball, and through ball does not trigger it', () => {
  const m = start(), us = m.teams[0], them = m.teams[1].players[9], me = us.players[6];
  put(them, 0, 0); give(m, them); put(me, -6, 0); m.setCtrl(us, me);
  m.input.mx = 1; m.input.through = true; m.step(DT); assert.notEqual(me.state, 'slide');
  m.input.slide = true; m.step(DT); assert.equal(me.state, 'slide');
});

test('flicking the right stick picks the team-mate in that direction', () => {
  const m = start(), us = m.teams[0], them = m.teams[1].players[9], me = us.players[6];
  put(them, 5, 0); give(m, them); put(me, -5, 0); put(us.players[7], -5, 14); put(us.players[8], -5, -9); m.setCtrl(us, me);
  m.input.flick = [0, 1]; m.step(DT); assert.equal(us.ctrl, us.players[7]);
  assert.equal(m.input.flick, null, 'a flick must only count once');
});

test('holding keeper-out brings the goalkeeper off his line', () => {
  const run = rush => {
    const m = start(), us = m.teams[0], gk = us.players[0], them = m.teams[1].players[9];
    put(them, -36, 4); give(m, them); them.aiT = 9; put(gk, -51, 0); m.setCtrl(us, us.players[9]);
    for (let i = 0; i < 40; i++) { m.input.rush = rush; put(them, -36, 4); m.ball.x = -36.6; m.ball.y = 4; them.aiT = 9; m.step(DT); if (m.ball.owner !== them) break; }
    return gk.x;
  };
  assert.ok(run(true) > run(false) + 1.2, 'keeper did not come further out');
});

function topSpeed(set) {
  const m = start(), us = m.teams[0], me = us.players[6];
  put(me, -30, 0); give(m, me);
  for (let i = 0; i < 90; i++) { m.input.mx = 1; m.input.my = 0; Object.assign(m.input, set); m.step(DT); }
  assert.equal(m.ball.owner, me);
  return Math.hypot(me.vx, me.vy);
}

test('R2 is analogue: half pressure is faster than a jog and slower than a full sprint', () => {
  const jog = topSpeed({ sprint: false }), half = topSpeed({ sprint: true, sprintAmt: 0.5 }), full = topSpeed({ sprint: true, sprintAmt: 1 });
  assert.ok(half > jog + 0.4 && full > half + 0.4, [jog, half, full].map(v => v.toFixed(2)).join(' < '));
});

test('a sprint without a pressure value, as from the keyboard, is a full sprint', () => {
  assert.ok(Math.abs(topSpeed({ sprint: true, sprintAmt: undefined }) - topSpeed({ sprint: true, sprintAmt: 1 })) < 0.05);
});

test('close control is slower and makes the ball harder to win', () => {
  assert.ok(topSpeed({ sprint: false, slow: true }) < topSpeed({ sprint: false }) - 1);
  const wins = slow => {
    let w = 0;
    for (let s = 0; s < 400; s++) {
      const m = start(); m.rng = Sim.makeRng(s + 1);
      const me = m.teams[0].players[6], q = m.teams[1].players[2]; put(me, 0, 0); give(m, me); put(q, 0.9, 0); me.shield = slow;
      m._tackleAttempt(q, me, m.teams[1], 0, 0.9); if (m.ball.owner !== me) w++;
    }
    return w;
  };
  assert.ok(wins(true) < wins(false) * 0.85, wins(true) + ' v ' + wins(false));
});

test('jockeying keeps you facing the ball while you move sideways', () => {
  const m = start(), us = m.teams[0], them = m.teams[1].players[9], me = us.players[6];
  put(them, 8, 0); give(m, them); put(me, 0, 0); m.setCtrl(us, me); me.face = 0;
  for (let i = 0; i < 25; i++) { put(them, 8, 0); them.aiT = 9; m.ball.x = 7.4; m.ball.y = 0; m.input.mx = 0; m.input.my = 1; m.input.slow = true; m.step(DT); }
  assert.ok(me.y > 0.6, 'did not move');
  const want = Math.atan2(m.ball.y - me.y, m.ball.x - me.x), off = Math.abs(Math.atan2(Math.sin(me.face - want), Math.cos(me.face - want)));
  assert.ok(off < 0.4, 'looking away from the ball by ' + off.toFixed(2));
});

test('kick events say when the ball left the human player\'s own foot', () => {
  const m = start(), us = m.teams[0], me = us.players[6];
  put(me, -5, 0); put(us.players[9], 15, 0); give(m, me); m.events.length = 0;
  m.input.mx = 1; m.input.pass = true; m.step(DT);
  assert.equal(m.events.find(e => e.type === 'kick').mine, true);
  const them = m.teams[1].players[9]; put(them, 20, 20); give(m, them); m.events.length = 0;
  m.kick(them, -10, 0, 0, { type: 'pass' });
  assert.equal(m.events.find(e => e.type === 'kick').mine, false);
});
