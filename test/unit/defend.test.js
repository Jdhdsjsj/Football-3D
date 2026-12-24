// How closely the computer marks, by level.
const { test } = require('node:test'); const assert = require('node:assert/strict');
const { Sim, start, put, give, run } = require('./pitch.js');
/* our striker stands free 15 m from their goal while a team-mate holds the ball wide: how near does a marker come? */
function gap(difficulty) {
  let sum = 0; for (let s = 0; s < 6; s++) { const m = start({ difficulty, seed: 3 + s }), us = m.teams[0], me = us.players[6], st = us.players[9]; put(me, 22, -20); give(m, me); m.teams[1].out.forEach((o, i) => put(o, 30 + (i % 3) * 5, -18 + i * 4)); put(st, 37, 6);
    run(m, 2.5, () => { put(me, 22, -20); me.stun = 0; me.safe = 1; put(st, 37, 6); m.input.mx = m.input.my = 0; }); sum += Math.min(...m.teams[1].out.map(o => Math.hypot(o.x - 37, o.y - 6))); } return sum / 6;
}
test('the harder the level, the closer a free striker is marked', () => {
  const e = gap('easy'), n = gap('normal'), h = gap('hard'); assert.ok(h < n && n < e, [e, n, h].map(x => x.toFixed(1)).join(' > ')); assert.ok(h < 1.9, 'hard leaves him ' + h.toFixed(1) + ' m');
});
