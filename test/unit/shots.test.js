// Finesse shots and power shots.
const { test } = require('node:test'); const assert = require('node:assert/strict');
const { Sim, TEAMS, start, put, give, run, shoot, DT } = require('./pitch.js');
const rate = (n, f) => { let k = 0; for (let s = 0; s < n; s++) if (f(s * 31 + 7)) k++; return k / n; };
const sd = a => { const mu = a.reduce((x, y) => x + y, 0) / a.length; return Math.sqrt(a.reduce((x, y) => x + (y - mu) * (y - mu), 0) / a.length); };

test('a finesse shot starts outside the post and curls in, whichever way you are playing', () => {
  for (const side of [0, 1]) for (const my of [1, -1]) { const r = shoot(5, 'finesse', { my, side, keeper: false, y: 2 * my * -1 }); assert.equal(r.kind, 'finesse'); assert.ok(r.cross, 'never reached the goal'); assert.ok(Math.abs(r.cross.y) < 3.66 && r.cross.y * my > 1.8, 'crossed at ' + r.cross.y.toFixed(2)); assert.ok(r.bend * my < -1.1, 'bent ' + r.bend.toFixed(2) + ' m'); assert.equal(r.out, 'goal'); }
});
test('finesse is slower than a normal shot and power is much faster', () => {
  const n = shoot(3, null).speed, f = shoot(3, 'finesse').speed, p = shoot(3, 'power').speed; assert.ok(f < n * 0.92, f.toFixed(1) + ' v ' + n.toFixed(1)); assert.ok(p > n * 1.25, p.toFixed(1) + ' v ' + n.toFixed(1));
});
test('a finesse shot lands much closer to where it was aimed', () => {
  const ys = kind => { const a = []; for (let s = 0; s < 80; s++) { const r = shoot(s * 13 + 1, kind, { keeper: false, my: 1 }); if (r.cross) a.push(r.cross.y); } return a; };
  const f = sd(ys('finesse')), n = sd(ys(null)), p = sd(ys('power')); assert.ok(f < n * 0.85, f.toFixed(2) + ' v ' + n.toFixed(2)); assert.ok(p > n * 1.4, p.toFixed(2) + ' v ' + n.toFixed(2));
});
test('from the edge of the box at an angle, finesse beats the keeper more often than a normal shot', () => {
  const at = { x: 36, y: 8, charge: 0.7 }, f = rate(160, s => shoot(s, 'finesse', at).out === 'goal'), n = rate(160, s => shoot(s, null, at).out === 'goal'); assert.ok(f >= 0.5 && f <= 0.9, 'finesse ' + f); assert.ok(f >= n + 0.15, f + ' v ' + n);
});
test('but from far out a finesse shot is easy to save, and with a defender on you it loses its accuracy', () => {
  const far = rate(120, s => shoot(s, 'finesse', { x: 22, y: 3, charge: 0.8 }).out === 'goal'); assert.ok(far < 0.15, 'scored ' + far);
  const ys = press => { const a = []; for (let s = 0; s < 80; s++) { const r = shoot(s * 13 + 1, 'finesse', { keeper: false, my: 1, each: (m, me) => { me.pressure = press ? 1 : 9; } }); if (r.cross) a.push(r.cross.y); } return sd(a); }; assert.ok(ys(true) > ys(false) * 1.8, ys(true) + ' v ' + ys(false));
});
test('a power shot needs a wind-up', () => { const r = shoot(4, 'power'); assert.equal(r.kind, 'power'); assert.ok(r.left >= 0.3 && r.left <= 0.6, 'left his foot after ' + r.left.toFixed(2) + ' s'); assert.ok(shoot(4, null).left < 0.05); });
test('losing the ball during the wind-up stops the shot', () => {
  const m = start(), me = m.teams[0].players[9], q = m.teams[1].players[3]; put(me, 34, 5); give(m, me); m.input.power = true; m.input.shootDown = true; run(m, 0.4); m.input.shootUp = true; m.step(DT);
  assert.equal(me.skill && me.skill.type, 'wind'); run(m, 0.12); assert.equal(m.ball.owner, me, 'he should still be winding up'); put(q, me.x + 0.8, me.y); m.ball.owner = null; m._gain(q); m.step(DT); m.step(DT);
  assert.equal(me.skill, null); assert.equal(m.teams[0].stats.shots, 0, 'the shot still came out'); assert.notEqual(m.ball.kind, 'power');
});
test('a power shot often misses, but from long range it scores far more than a normal shot', () => {
  const at = { x: 22.5, y: 3, charge: 0.6 }, on = k => rate(200, s => { const o = shoot(s, k, at).out; return o === 'goal' || o === 'saved'; }), goals = k => rate(200, s => shoot(s, k, at).out === 'goal');
  const pOn = on('power'), nOn = on(null), pG = goals('power'), nG = goals(null); assert.ok(nOn > 0.92, 'normal on target ' + nOn); assert.ok(pOn < 0.86 && pOn > 0.5, 'power on target ' + pOn); assert.ok(pG >= nG + 0.08 && pG >= 0.15 && pG <= 0.35, pG + ' v ' + nG);
});
test('inside the box a power shot is the worst of the three', () => { const at = { x: 44, y: 2, charge: 0.5 }, g = k => rate(150, s => shoot(s, k, at).out === 'goal'); assert.ok(g('power') < g(null) - 0.15, g('power') + ' v ' + g(null)); });
test('the finesse or power button counts whenever it is pressed while the shot is charging', () => {
  assert.equal(shoot(2, 'finesse', { late: true }).kind, 'finesse'); assert.equal(shoot(2, 'power', { late: true }).kind, 'power');
  const m = start(), me = m.teams[0].players[9]; put(me, 34, 5); give(m, me); m.input.finesse = m.input.power = true; m.input.shootDown = true; m.step(DT); assert.equal(me.shotKind, 'power', 'both held should mean power');
});
test('the marker sits nearer the post for finesse and further in for power', () => {
  const m = start(), me = m.teams[0].players[9]; put(me, 34, 0); give(m, me); const y = k => m.shotAim(me, 1, 0.5, k).y; assert.ok(y('finesse') > y(null) + 0.15 && y(null) > y('power') + 0.5, [y('finesse'), y(null), y('power')].join());
});
test('a header cannot be curled or blasted', () => { const m = start(), me = m.teams[0].players[9]; put(me, 40, 2); m.ball.owner = null; Object.assign(m.ball, { x: 40.3, y: 2, z: 1.6, vx: 0, vy: 0, vz: 0 }); m._humanShoot(me, 1, 0, 0.5, 'finesse'); assert.equal(m.ball.kind, null); assert.equal(m.ball.curl, 0); });
test('with assist off the three shots still differ', () => {
  const n = shoot(9, null, { assist: false, my: 1 }), f = shoot(9, 'finesse', { assist: false, my: 1 }), p = shoot(9, 'power', { assist: false, my: 1 }); assert.ok(f.curl !== 0 && Math.abs(f.bend) > 0.8, 'no curl'); assert.ok(f.speed < n.speed && p.speed > n.speed * 1.15); assert.ok(p.left > 0.3);
});
test('a ball stops curling once somebody controls it', () => { const r = shoot(5, 'finesse', { keeper: false }), m = r.m; m.ball.curl = 0.2; m.ball.kind = 'finesse'; m.ball.owner = null; m._gain(r.me); assert.equal(m.ball.curl, 0); assert.equal(m.ball.kind, null); });
test('a power penalty is struck at once, without a wind-up', () => {
  const m = start(); m.startRestart('penalty', 0, 41.5, 0); let n = 0; while (!(m.state === 'restart' && m.restart.ready) && n++ < 900) m.step(DT); m.input.power = true; m.input.shootDown = true; run(m, 0.4); m.input.shootUp = true; m.step(DT);
  assert.equal(m.ball.kind, 'power'); assert.ok(Math.hypot(m.ball.vx, m.ball.vy) > 30);
});
test('a power kick in a shootout does not hold the shootout up', () => {
  const m = start({ knockout: true }); m._startShootout(); let n = 0; while (!(m.so.turn === 0 && m.so.phase === 'aim' && m.so.t > 1.1) && n++ < 3000) m.step(DT); m.input.power = true; m.input.shootDown = true; run(m, 0.4); m.input.shootUp = true; m.step(DT); assert.equal(m.so.phase, 'flight'); assert.equal(m.ball.kind, 'power'); m.input.power = false; run(m, 4, () => { if (m.so.turn === 1) return false; }); assert.equal(m.so.taken[0], 1);
});
test('the computer takes finesse and power shots now and then', () => {
  const n = { finesse: 0, power: 0, shots: 0 }; for (let k = 0; k < 10; k++) { const m = new Sim.Match({ home: TEAMS[24 + k], away: TEAMS[32 + k], halfSeconds: 150, seed: 70 + k }); let s = 0; while (m.state !== 'full' && s++ < 60 * 900) { m.step(DT); if (m.state === 'break') m.resume(); for (const e of m.events) if (e.type === 'kick' && e.shot) { n.shots++; if (e.kind) n[e.kind]++; } m.events.length = 0; } }
  assert.ok(n.finesse >= 3 && n.power >= 3, JSON.stringify(n)); assert.ok(n.finesse + n.power < n.shots * 0.45, JSON.stringify(n));
});
