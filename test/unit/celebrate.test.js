// After a goal.
const { test } = require('node:test'); const assert = require('node:assert/strict');
const { start, put, run, DT } = require('./pitch.js');
/* side 0 is the human's team; og: put in by the other side */
function goal(side = 0, og = false) {
  const m = start(), t = m.teams[side], p = (og ? m.teams[1 - side] : t).players[og ? 2 : 9], b = m.ball; put(p, 45 * t.dir, 2); m.teams[1 - side].players[0].y = 3.4;
  Object.assign(b, { owner: null, x: 50 * t.dir, y: 0, z: 0.2, vx: 22 * t.dir, vy: 0, vz: 0, lastTouch: p, lastTeam: p.team, shot: !og, shooter: og ? null : p, shotTime: m.time, offside: [] });
  let n = 0; while (m.state !== 'goal' && n++ < 60) m.step(DT); assert.equal(m.state, 'goal'); return { m, p, t };
}
test('each button is a different celebration', () => {
  for (const [k, want] of [['pass', 'knees'], ['shootDown', 'pump'], ['through', 'flip'], ['lob', 'plane']]) { const { m, p } = goal(); run(m, 0.8); m.input[k] = true; m.step(DT); assert.equal(p.act, want); }
});
test('you run the scorer wherever you like', () => {
  const { m, p } = goal(), x = p.x; run(m, 1.2, () => { m.input.mx = -1; m.input.my = 0; }); assert.ok(p.x < x - 4, 'moved ' + (p.x - x).toFixed(1));
});
test('left alone, he runs off and celebrates by himself', () => {
  const { m, p } = goal(), seen = new Set(), x = p.x, y = p.y; let far = 0; run(m, 5.5, () => { if (p.act) seen.add(p.act); far = Math.max(far, Math.hypot(p.x - x, p.y - y)); }); assert.ok(seen.size > 0, 'he just stood there'); assert.ok(far > 6);
});
test('the computer\'s scorers celebrate too', () => { const { m, p } = goal(1); let seen = false; run(m, 5, () => { if (p.act) seen = true; }); assert.ok(seen); });
test('team-mates come to join him and the other side does not celebrate', () => {
  const { m, p, t } = goal(); for (const q of t.out) if (q !== p) put(q, 30 * t.dir, q.y / 2); run(m, 4); const near = t.out.filter(q => q !== p && Math.hypot(q.x - p.x, q.y - p.y) < 8).length; assert.ok(near >= 3, near + ' came');
  assert.ok(t.out.some(q => q !== p && q.act === 'cheer')); assert.ok(m.teams[1].players.every(q => !q.act || q.act === 'sad'));
});
test('nobody celebrates his own goal, the attackers do it for him', () => { const { m, p, t } = goal(0, true); let bad = false, good = false; run(m, 4.5, () => { if (p.act && p.act !== 'sad') bad = true; if (t.players.some(q => q.act && q.act !== 'sad')) good = true; }); assert.ok(!bad); assert.ok(good); });
test('it can be cut short, but not before the goal has sunk in', () => {
  const { m } = goal(); m.input.skip = true; m.step(DT); assert.equal(m.state, 'goal'); run(m, 1.1); m.input.skip = true; m.step(DT); assert.equal(m.state, 'restart');
});
test('it ends on its own and everyone gets on with the game', () => { const { m } = goal(); let t = 0; while (m.state === 'goal' && t < 20) { m.step(DT); t += DT; } assert.ok(t > 4 && t < 10, t.toFixed(1)); run(m, 0.2); assert.ok(m.players.every(p => !p.act)); assert.equal(m.restart.type, 'kickoff'); });
test('left alone, he heads for the fans on the far side, and does more than one thing when he gets there', () => {
  const { m, p } = goal(), seen = []; run(m, 7.8, () => { if (p.act && seen[seen.length - 1] !== p.act) seen.push(p.act); }); assert.ok(p.y > 20, 'he stopped at y ' + p.y.toFixed(0)); assert.ok(seen.length >= 2, seen.join());
});
test('your choice replaces whatever he has started by himself, straight away', () => {
  const { m, p } = goal(); let n = 0; while (!p.act && n++ < 400) m.step(DT); assert.ok(p.act, 'he never started'); const own = p.act, want = own === 'flip' ? ['pass', 'knees'] : ['through', 'flip']; m.step(DT); m.input[want[0]] = true; m.step(DT); assert.equal(p.act, want[1]);
});
test('but mashing the buttons does not cut your own celebration to pieces', () => { const { m, p } = goal(); run(m, 0.8); m.input.through = true; m.step(DT); m.step(DT); m.input.pass = true; m.step(DT); assert.equal(p.act, 'flip'); });
