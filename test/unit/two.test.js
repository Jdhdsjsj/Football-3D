// Two people at one computer: each side is played by its own controller, and the computer plays for neither.
const { test } = require('node:test'); const assert = require('node:assert/strict');
const { Sim, TEAMS, start, put, give, run, DT } = require('./pitch.js');
const two = (o = {}) => start(Object.assign({ two: true }, o));

test('with two players both sides are in human hands, each with its own controls', () => {
  const m = two();
  assert.equal(m.two, true); assert.ok(m.teams[0].isHuman && m.teams[1].isHuman);
  assert.equal(m.inputs.length, 2); assert.notEqual(m.inputs[0], m.inputs[1]); assert.equal(m.input, m.inputs[0], 'the first player is the one the old single input belongs to');
  run(m, 0.2); assert.ok(m.teams[0].ctrl && m.teams[1].ctrl); assert.equal(m.teams[1].ctrl.team, 1);
  assert.equal(m.teams[0].diff, m.teams[1].diff, 'team-mates on both sides are the helpers a human side gets');
  const one = start(); assert.equal(one.two, false); assert.ok(one.teams[0].isHuman && !one.teams[1].isHuman); assert.equal(one.input, one.inputs[0]);
  const away = start({ human: 1 }); assert.equal(away.input, away.inputs[1], 'alone on the away side, the single input is that side\'s');
});

test('each stick moves its own man and nobody else\'s', () => {
  const m = two(), a = m.teams[0].players[8], b = m.teams[1].players[8];
  put(a, -10, 0); put(b, 10, 0); put(m.ball, 0, 30); m.ball.owner = null;
  run(m, 0.6, () => { m.inputs[0].mx = 0; m.inputs[0].my = -1; m.inputs[1].mx = 0; m.inputs[1].my = 1; m.teams[0].ctrl = a; m.teams[1].ctrl = b; m.teams[0].autoSwitchT = m.teams[1].autoSwitchT = 0; });
  assert.ok(a.y < -1.5, 'the first player ran down the pitch: ' + a.y.toFixed(2)); assert.ok(b.y > 1.5, 'the second player ran up it: ' + b.y.toFixed(2));
  assert.ok(Math.abs(a.x + 10) < 1 && Math.abs(b.x - 10) < 1, 'and neither was pulled sideways');
});

test('the second player passes with his own button, and it is let go after the step', () => {
  const m = two(), p = m.teams[1].players[8], mate = m.teams[1].players[9];
  put(p, 10, 0); put(mate, 2, 0); give(m, p); assert.equal(m.teams[1].ctrl, p);
  m.inputs[1].pass = true; m.step(DT); assert.equal(m.inputs[1].pass, false, 'a press lasts one step');
  run(m, 0.5); assert.notEqual(m.ball.owner, p, 'the ball has left him'); assert.equal(m.ball.lastTeam, 1);
  const q = two(), r = q.teams[1].players[8]; put(r, 10, 0); put(q.teams[1].players[9], 2, 0); give(q, r);
  q.inputs[0].pass = true; q.step(DT); run(q, 0.3); assert.equal(q.ball.owner, r, 'the other player\'s button does nothing for him');
});

test('the computer leaves a human side\'s man on the ball alone', () => {
  const m = two(), p = m.teams[1].players[8]; put(p, 10, 0); give(m, p); p.aiT = 0;
  run(m, 2.0); assert.equal(m.ball.owner, p, 'he still has it'); assert.ok(Math.hypot(p.x - 10, p.y) < 1.2, 'and has not run off with it: ' + p.x.toFixed(2) + ' ' + p.y.toFixed(2));
  const s = start(), q = s.teams[1].players[8]; put(q, 10, 0); give(s, q); q.aiT = 0;
  run(s, 2.0); assert.ok(s.ball.owner !== q || Math.hypot(q.x - 10, q.y) > 1.2, 'alone against the computer, its man does something with the ball');
});

test('when one side wins the ball the other side\'s control goes to the man nearest it, on that side only', () => {
  const m = two(), a = m.teams[0].players[9], far = m.teams[1].players[2], near = m.teams[1].players[6];
  put(a, 0, 0); put(far, 30, 20); put(near, 3, 1); m.setCtrl(m.teams[1], far); m.ball.lastTeam = 1;
  give(m, a); m.ball.lastTeam = 1; m._take ? null : null;
  m.teams[1].autoSwitchT = 0.14; run(m, 0.4);
  assert.equal(m.teams[1].ctrl, near, 'the second player now has the man by the ball'); assert.equal(m.teams[0].ctrl, a, 'the first player keeps his');
});

test('each keeper is sent out by his own side\'s button', () => {
  const m = two(), t = m.teams[1], gk = t.players[0], line = -t.dir * 51.5, spot = -t.dir * 30;
  const go = mine => { put(gk, line, 0); run(m, 1.0, () => { m.inputs[1].rush = mine; m.inputs[0].rush = !mine; put(m.ball, spot, 0); m.ball.owner = null; m.ball.vx = m.ball.vy = 0; m.ball.z = 0; }); return Math.abs(gk.x - line); };
  const out = go(true), stayed = go(false);
  assert.ok(out > 4, 'the second player\'s keeper came off his line when he asked: ' + out.toFixed(2));
  assert.ok(stayed < out - 2, 'and not when the first player pressed the same button: ' + stayed.toFixed(2));
});

test('at a penalty between two players the keeper dives the way his own stick says, whatever the taker is doing with his', () => {
  const m = two({ knockout: true }), gk = m.teams[1].players[0], pen = { gk, g: 1 }; m.assist = false;      // with no help, a keeper who picks no side stays where he is
  m.inputs[0].mx = 1; m.inputs[1].mx = 0; gk.state = 'run'; m._penDive(pen, 2.5, 0.4); assert.notEqual(gk.state, 'dive', 'the taker\'s stick does not move him');
  m.inputs[0].mx = 1; m.inputs[1].mx = -1; m._penDive(pen, 2.5, 0.4); assert.equal(gk.state, 'dive'); const left = gk.diveDir;
  m.inputs[0].mx = -1; m.inputs[1].mx = 1; gk.state = 'run'; m._penDive(pen, 2.5, 0.4); assert.equal(gk.state, 'dive'); assert.equal(gk.diveDir, -left, 'the other way when he pushes the other way');
});
