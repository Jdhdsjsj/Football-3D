// Skill moves: what each one does to the player, the ball and the defender.
const { test } = require('node:test'); const assert = require('node:assert/strict');
const { Sim, TEAMS, DT, start, put, give, run } = require('./pitch.js');
function me(m, vx = 5) { const p = m.teams[0].players[9]; put(p, 0, 0, vx, 0); give(m, p); return p; }
const flick = (m, p, d, slow) => { m.input.mx = Math.cos(p.face) * 0.6; m.input.my = Math.sin(p.face) * 0.6; m.input.slow = !!slow; m.input.flick = d; m.step(DT); m.input.flick = null; };

test('the right stick picks the move from its direction', () => {
  for (const [d, slow, want] of [[[1, 0], 0, 'knock'], [[0, 1], 0, 'side'], [[0, -1], 0, 'side'], [[-1, 0], 0, 'back'], [[1, 0], 1, 'flick'], [[0, 1], 1, 'spin']]) {
    const m = start(), p = me(m); flick(m, p, d, slow); assert.ok(p.skill, want + ' did not start'); assert.equal(p.skill.type, want);
  }
});
test('directions are read from where the player is facing, not from the screen', () => {
  const m = start(), p = m.teams[0].players[9]; put(p, 0, 0, 0, 5); give(m, p); flick(m, p, [0, 1]); assert.equal(p.skill.type, 'knock');
});
test('the skill button alone is a step-over, at a sprint it knocks the ball on, sideways it side-steps', () => {
  const go = o => { const m = start(), p = me(m); Object.assign(m.input, o, { skill: true }); m.step(DT); return p.skill && p.skill.type; };
  assert.equal(go({ mx: 0.6, my: 0 }), 'step'); assert.equal(go({ mx: 1, my: 0, sprint: true, sprintAmt: 1 }), 'knock'); assert.equal(go({ mx: 0, my: 1 }), 'side'); assert.equal(go({ mx: -1, my: 0 }), 'back');
});
test('a side-step moves you across with the ball still at your feet', () => {
  const m = start(), p = me(m); flick(m, p, [0, 1]); run(m, 0.36, () => { m.input.mx = 0.6; m.input.my = 0; });
  assert.ok(p.y > 1.1, 'moved ' + p.y.toFixed(2)); assert.equal(m.ball.owner, p); assert.ok(Math.hypot(m.ball.x - p.x, m.ball.y - p.y) < 1.3);
});
test('a drag-back turns you round with the ball', () => {
  const m = start(), p = me(m); flick(m, p, [-1, 0]); run(m, 0.5, () => { m.input.mx = -1; m.input.my = 0; });
  assert.ok(p.vx < -2, 'still going ' + p.vx.toFixed(1)); assert.equal(m.ball.owner, p); assert.ok(Math.cos(p.face) < -0.8);
});
test('a roulette spins the player a full turn and keeps the ball', () => {
  const m = start(), p = me(m); let turned = 0, was = p.face; flick(m, p, [0, 1], true);
  run(m, 0.7, () => { let d = p.face - was; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; turned += d; was = p.face; m.input.mx = 0.6; m.input.my = 0; });
  assert.ok(Math.abs(turned) > 5.4, 'turned only ' + turned.toFixed(1)); assert.equal(m.ball.owner, p);
});
test('a rainbow flick goes over a defender\'s head and comes down for the same player', () => {
  const m = start(), p = me(m), q = m.teams[1].players[2]; put(q, 3, 0); let top = 0, back = false; flick(m, p, [1, 0], true); assert.equal(m.ball.owner, null);
  run(m, 2.6, () => { put(q, 3, 0); q.stun = 9; top = Math.max(top, m.ball.z); m.input.mx = 1; m.input.my = 0; m.input.sprint = true; if (m.ball.owner === p) { back = true; return false; } });
  assert.ok(top > 2.4, 'only reached ' + top.toFixed(1)); assert.ok(back, 'never got it back');
});
test('knock and run pushes the ball ahead and the same player catches it', () => {
  const m = start(), p = me(m, 7); flick(m, p, [1, 0]); assert.equal(m.ball.owner, null); let gap = 0, back = false;
  run(m, 2.5, () => { gap = Math.max(gap, m.ball.x - p.x); m.input.mx = 1; m.input.my = 0; m.input.sprint = true; if (m.ball.owner === p) { back = true; return false; } });
  assert.ok(gap > 2, 'gap ' + gap.toFixed(1)); assert.ok(back);
});
test('pressing pass while the shot is charging fakes it', () => {
  const m = start(), p = me(m); m.input.shootDown = true; m.input.mx = 1; m.step(DT); run(m, 0.1, () => { m.input.mx = 1; }); assert.ok(p.charging);
  m.input.pass = true; m.input.mx = 0; m.input.my = 1; m.step(DT); assert.equal(m.ball.owner, p); assert.equal(p.charging, false); assert.equal(p.skill.type, 'fake'); assert.equal(m.teams[0].stats.passes, 1, 'only the kick-off pass');
  m.input.shootUp = true; run(m, 0.3); assert.equal(m.teams[0].stats.shots, 0, 'the shot must not come out afterwards');
});
test('a defender who goes in during a skill is usually beaten, and left standing', () => {
  const lost = skill => { let n = 0, stun = 0; for (let s = 0; s < 400; s++) { const m = start(), p = me(m), q = m.teams[1].players[2]; m.rng = Sim.makeRng(s * 17 + 5); if (skill) { flick(m, p, [0, 1], true); run(m, 0.12); } put(q, p.x + 0.9, p.y); q.state = 'run'; m._tackleAttempt(q, p, m.teams[1], 0, 0.9); if (m.ball.owner !== p) n++; else if (q.stun > 0.3) stun++; } return [n, stun]; };
  const [plain] = lost(false), [skilled, stunned] = lost(true); assert.ok(skilled < plain * 0.5, skilled + ' v ' + plain); assert.ok(stunned > 200, 'only ' + stunned + ' were left behind');
});
test('skills cost energy and cannot be strung together without a pause', () => {
  const m = start(), p = me(m); flick(m, p, [0, 1]); assert.ok(p.stamina < 0.97); run(m, 0.36); flick(m, p, [0, -1]); assert.equal(p.skill, null, 'no pause was needed'); run(m, 0.6); flick(m, p, [0, -1]); assert.equal(p.skill.type, 'side');
});
test('the right stick still switches player when the other side has the ball', () => {
  const m = start(), us = m.teams[0], them = m.teams[1].players[9]; put(them, 5, 0); give(m, them); put(us.players[6], -5, 0); put(us.players[7], -5, 14); m.setCtrl(us, us.players[6]); m.input.flick = [0, 1]; m.step(DT); assert.equal(us.ctrl, us.players[7]); assert.equal(us.players[6].skill, null);
});
test('the computer uses skill moves now and then, but never its goalkeeper', () => {
  let n = 0, gk = 0; for (let k = 0; k < 6; k++) { const m = new Sim.Match({ home: TEAMS[24 + k], away: TEAMS[31 + k], halfSeconds: 120, seed: 50 + k }); let s = 0; while (m.state !== 'full' && s++ < 60 * 900) { m.step(DT); if (m.state === 'break') m.resume(); for (const e of m.events) if (e.type === 'skill') { n++; if (e.gk) gk++; } m.events.length = 0; } }
  assert.ok(n >= 6 && n <= 160, n + ' in six matches'); assert.equal(gk, 0);
});
