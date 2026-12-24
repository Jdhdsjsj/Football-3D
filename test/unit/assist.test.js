// Assisted passing and shooting, and tackling.
const { test } = require('node:test'); const assert = require('node:assert/strict');
const { Sim, start, put, give, run, DT } = require('./pitch.js');
const seeds = (n, f) => { let k = 0; for (let s = 0; s < n; s++) if (f(s * 31 + 7)) k++; return k / n; };
function passTry(seed, assist, act = 'pass') {
  const m = start({ assist, seed: 3 }); m.rng = Sim.makeRng(seed); const r = Sim.makeRng(seed + 1), us = m.teams[0], me = us.players[6], mate = us.players[9], a = (r() - 0.5) * 1.6, d = 9 + r() * 20;
  put(me, -12, 0); give(m, me); put(mate, -12 + Math.cos(a) * d, Math.sin(a) * d, (r() - 0.3) * 8, (r() - 0.5) * 7); mate.role = 'MID'; for (const o of m.teams[1].players) put(o, 48, -30 + o.idx * 5);
  const aim = a + (r() - 0.5) * 0.7; m.input.mx = Math.cos(aim); m.input.my = Math.sin(aim); m.input[act] = true; m.step(DT); const vx = mate.vx, vy = mate.vy; let ok = false;
  run(m, 3.5, i => { m.input.mx = 0; m.input.my = 0; if (m.ball.owner) { ok = m.ball.owner === mate; return false; } if (m.state !== 'play') return false; }); return ok;
}
test('an assisted pass finds the man you roughly aimed at', () => { const r = seeds(120, s => passTry(s, true)); assert.ok(r >= 0.95, (r * 100).toFixed(0) + '% arrived'); });
test('it picks the free man over the marked one standing in line', () => {
  const m = start(), us = m.teams[0], me = us.players[6], marked = us.players[9], free = us.players[10]; put(me, 0, 0); give(m, me); put(marked, 16, 0); put(free, 15, 6); put(m.teams[1].players[2], 9, 0.2); put(m.teams[1].players[3], 15.2, 0.3); m.input.mx = 1; m.input.pass = true; m.step(DT); assert.equal(m.ball.passTarget, free);
});
test('but it never overrules a clear aim', () => {
  const m = start(), us = m.teams[0], me = us.players[6], up = us.players[9], ahead = us.players[10]; put(me, 0, 0); give(m, me); put(up, 1, 14); put(ahead, 14, 1); put(m.teams[1].players[2], 1.5, 12); m.input.my = 1; m.input.pass = true; m.step(DT); assert.equal(m.ball.passTarget, up);
});
/* A runner moving through the gap between two defenders who stand level with him. `wall` is a midfielder in the way along the ground. */
function throughTry(s, assist, wall) {
  const m = start({ assist }); m.rng = Sim.makeRng(s); const q = Sim.makeRng(s + 3), us = m.teams[0], them = m.teams[1].players, me = us.players[6], runner = us.players[9];
  put(me, 0, 0); give(m, me); put(runner, 13.5, 4 + q() * 5, 5, 0); put(them[2], 15, -3); put(them[3], 15, 16); put(them[0], 50, 0); if (wall) put(them[6], 7, 2.6);
  m.input.mx = 1; m.input.my = 0.4; m.input.through = true; m.step(DT); const chip = m.ball.vz > 3; let ok = false;
  run(m, 4, () => { m.input.mx = m.input.my = 0; if (m.ball.owner) { ok = m.ball.owner === runner; return false; } if (m.state !== 'play') return false; }); return { ok, chip };
}
test('a through ball is weighted so that the runner gets there first', () => { const r = seeds(100, s => throughTry(s, true).ok); assert.ok(r >= 0.9, (r * 100).toFixed(0) + '% reached the runner'); });
test('against a packed defence, help completes about twice as many through balls', () => {
  // passer with three men in front of him, a line of four behind them, and a runner on their shoulder
  const go = (s, assist) => {
    const m = start({ assist }); m.rng = Sim.makeRng(s); const q = Sim.makeRng(s + 3), us = m.teams[0], them = m.teams[1].players, me = us.players[6], runner = us.players[9], x0 = -10 + q() * 25, y0 = (q() - 0.5) * 30, line = x0 + 12 + q() * 14, ry = y0 + (q() - 0.5) * 24, rx = Math.max(x0 + 8, line - 1 - q() * 5);
    put(me, x0, y0); give(m, me); put(runner, rx, ry, 3 + q() * 3, (q() - 0.5) * 3); let y = -20 + q() * 6; for (let i = 1; i <= 4; i++) { put(them[i], line + (q() - 0.5) * 2, y); y += 9 + q() * 5; }
    for (let i = 5; i <= 7; i++) put(them[i], x0 + 5 + q() * 6, y0 - 14 + (i - 5) * 13 + q() * 4); for (let i = 8; i < 11; i++) put(them[i], x0 - 6 - q() * 10, (q() - 0.5) * 40); put(them[0], 47, 0);
    const a = Math.atan2(ry - y0, rx - x0) + (q() - 0.5) * 0.3; m.input.mx = Math.cos(a); m.input.my = Math.sin(a); m.input.through = true; m.step(DT); let ours = false; run(m, 5, () => { m.input.mx = m.input.my = 0; if (m.ball.owner) { ours = m.ball.owner.team === 0; return false; } if (m.state !== 'play') return false; }); return ours;
  };
  const r = seeds(150, s => go(s, true)), plain = seeds(150, s => go(s, false)); assert.ok(r >= 0.45 && r >= plain * 1.8, r.toFixed(2) + ' v ' + plain.toFixed(2));
});
test('with a man in the way along the ground, it is chipped over him', () => {
  const chip = seeds(60, s => throughTry(s, true, true).chip), r = seeds(60, s => throughTry(s, true, true).ok); assert.ok(chip > 0.8, 'chipped ' + chip); assert.ok(r >= 0.6, (r * 100).toFixed(0) + '% reached the runner');
});
test('it does not pick a man who is standing offside', () => {
  const m = start(), us = m.teams[0], me = us.players[6], off = us.players[9], on = us.players[10]; for (const o of m.teams[1].players) if (o.idx) put(o, 20, -30 + o.idx * 5); put(me, 5, 0); give(m, me); put(off, 24, 0); put(on, 17, 5); m.input.mx = 1; m.input.pass = true; m.step(DT); assert.equal(m.ball.passTarget, on);
});
function shot(seed, assist, charge, my = 0) {
  const m = start({ assist }); m.rng = Sim.makeRng(seed); const me = m.teams[0].players[9]; put(me, 37, 3); give(m, me); for (const o of m.teams[1].players) put(o, 10, -30 + o.idx * 5); put(m.teams[1].players[0], 10, 20); m._humanShoot(me, 1, my, charge); const vy = m.ball.vy; let z = 9, y = 99;
  run(m, 2, () => { if (m.ball.x > 52 && y === 99) { y = m.ball.y; z = m.ball.z; } if (m.state !== 'play') return false; }); return { goal: m.teams[0].score === 1, y, z, vy };
}
test('a full-power assisted shot stays under the bar', () => { const on = seeds(120, s => shot(s, true, 1).goal), off = seeds(120, s => shot(s, false, 1).goal); assert.ok(on >= 0.9, 'assisted ' + on); assert.ok(off < 0.5, 'unassisted ' + off); });
test('a quick tap is still a proper shot', () => { assert.ok(seeds(60, s => shot(s, true, 0.05).goal) >= 0.95); });
test('up or down picks that corner, and no direction goes away from the keeper', () => {
  assert.ok(shot(5, true, 0.5, 1).y > 1.2); assert.ok(shot(5, true, 0.5, -1).y < -1.2);
  for (const gy of [2, -2]) { const m = start(), me = m.teams[0].players[9]; put(me, 37, 0); give(m, me); put(m.teams[1].players[0], 51, gy); m._humanShoot(me, 1, 0, 0.5); assert.ok(m.ball.vy * gy < 0, 'went towards the keeper'); }
});
function tackle(seed, from, act = 'shootDown', dist = 2.3) {
  const m = start(); m.rng = Sim.makeRng(seed); const us = m.teams[0], me = us.players[2], c = m.teams[1].players[9]; put(c, 0, 0, -4, 0); give(m, c); put(me, Math.cos(from) * dist, Math.sin(from) * dist); me.face = from + 1.6; m.setCtrl(us, me); m.input[act] = true; let won = false, near = 9, hit = -1;
  run(m, 0.7, i => { c.aiT = 9; m.input.mx = 0; m.input.my = 0; near = Math.min(near, Math.hypot(me.x - m.ball.x, me.y - m.ball.y)); if (m.ball.owner === me) { won = true; if (hit < 0) hit = i; } if (m.state !== 'play') return false; });
  return { won, near, keeps: m.ball.owner === me, foul: us.stats.fouls > 0, stun: me.stun };
}
test('a standing tackle steps in to the ball even when you are looking elsewhere', () => { assert.ok(seeds(80, s => tackle(s, Math.PI * 0.8).near < 1.3) > 0.95); });
test('from the front or side it usually wins the ball and keeps it', () => { const w = seeds(200, s => tackle(s, Math.PI * (0.7 + (s % 7) * 0.1)).keeps), f = seeds(200, s => tackle(s, Math.PI * (0.7 + (s % 7) * 0.1)).foul); assert.ok(w >= 0.62, 'won ' + w); assert.ok(f <= 0.05, 'fouls ' + f); });
test('from behind it is a gamble', () => { const front = seeds(200, s => tackle(s, Math.PI).won), back = seeds(200, s => tackle(s, 0).won), f = seeds(200, s => tackle(s, 0).foul); assert.ok(back < front - 0.12, back + ' v ' + front); assert.ok(f > 0.02 && f < 0.3, 'fouls ' + f); });
test('a slide tackle goes for where the ball will be', () => {
  // the carrier runs across you, two to three metres away, and you point roughly at him
  const go = (s, assist) => { const m = start({ assist }); m.rng = Sim.makeRng(s); const r = Sim.makeRng(s + 9), us = m.teams[0], me = us.players[2], c = m.teams[1].players[9]; put(c, 2.6, 1.8 + r() * 1.2, -6, 0); give(m, c); m.ball.vx = -6; put(me, 0, 0); m.setCtrl(us, me); m.input.slide = true; m.input.mx = 0.6; m.input.my = 0.8; let got = false; run(m, 0.7, () => { c.aiT = 9; if (m.ball.owner !== c && us.stats.fouls === 0) got = true; if (m.state !== 'play') return false; }); return { got, foul: us.stats.fouls > 0 }; };
  const w = seeds(120, s => go(s, true).got), plain = seeds(120, s => go(s, false).got), f = seeds(120, s => go(s, true).foul); assert.ok(w >= 0.75, 'won ' + w); assert.ok(w > plain + 0.2, 'no better than without help: ' + plain); assert.ok(f <= 0.15, 'fouls ' + f);
});
test('winning the ball gives you a moment before you can be tackled yourself', () => { const m = start(), us = m.teams[0], me = us.players[6], q = m.teams[1].players[2]; put(me, 0, 0); give(m, m.teams[1].players[9]); m.ball.owner = null; m._gain(me); put(q, 0.9, 0); let lost = false; run(m, 0.3, () => { put(q, me.x + 0.8, me.y); if (m.ball.owner !== me) lost = true; }); assert.ok(!lost); });
test('a slide that wins the ball takes it away: the man you tackled does not get it straight back', () => {
  let hits = 0, back = 0;
  for (let s = 0; s < 80; s++) {
    const m = start(); m.rng = Sim.makeRng(s * 7 + 1); const us = m.teams[0], me = us.players[2], c = m.teams[1].players[9]; put(c, 2.2, 0, -4, 0); give(m, c); put(me, 0, 0.2, 9, 0); m.setCtrl(us, me); m.input.slide = true; m.input.mx = 1; let hit = -1;
    run(m, 0.6, i => { c.aiT = 9; if (hit < 0 && m.events.some(e => e.type === 'tackle')) { hit = i; hits++; } if (hit >= 0 && i - hit < 20 && m.ball.owner === c) { back++; return false; } if (m.state !== 'play') return false; });
  }
  assert.ok(hits > 60, 'only ' + hits + ' slides hit'); assert.equal(back, 0, back + ' of ' + hits + ' went straight back');
});
test('with nobody in front of you, a pass finds the man at your side instead of rolling into empty space', () => {
  const m = start(), us = m.teams[0], me = us.players[6], side = us.players[9]; put(me, 0, 0); give(m, me); put(side, 1.5, 12); m.input.mx = 1; m.input.pass = true; m.step(DT); assert.equal(m.ball.passTarget, side);
  const n = start({ assist: false }), a = n.teams[0].players[6]; put(a, 0, 0); give(n, a); put(n.teams[0].players[9], 1.5, 12); n.input.mx = 1; n.input.pass = true; n.step(DT); assert.equal(n.ball.passTarget, null, 'without help it goes exactly where you point');
});
test('it avoids a lane that a defender is about to run into', () => {
  const m = start(), us = m.teams[0], me = us.players[6], a = us.players[9], b = us.players[10], d = m.teams[1].players[2]; put(me, 0, 0); give(m, me); put(a, 20, 2); put(b, 17, -9); put(d, 12, 5); m.input.mx = 1; m.input.pass = true; m.step(DT); assert.equal(m.ball.passTarget, b);
});
test('even a player who only ever aims straight ahead completes most of his passes', () => {
  const src = require('fs').readFileSync(__dirname + '/../human.test.js', 'utf8'), { bot } = new Function('Sim', src.slice(src.indexOf('const hyp'), src.indexOf('let bad = 0;')) + '\nreturn { bot };')(Sim), { TEAMS } = require('./pitch.js'); let ok = 0, all = 0;
  for (let k = 0; k < 5; k++) { const m = new Sim.Match({ home: TEAMS[k * 5 + 8], away: TEAMS[k * 5 + 11], human: 0, halfSeconds: 150, difficulty: 'normal', seed: 4000 + k * 7 }), drv = bot(0, false); let n = 0; while (m.state !== 'full' && n++ < 60 * 1500) { drv(m, n); m.input.switchP = m.input.pass; m.input.slide = m.input.through; m.step(DT); if (m.state === 'break') m.resume(); m.events.length = 0; } ok += m.teams[0].stats.passOk; all += m.teams[0].stats.passes; }
  assert.ok(ok / all > 0.52, (ok / all * 100).toFixed(0) + '% of ' + all);
});
/* A pass to a man 16 m away; `again` presses the button a second time after so many seconds, `stick` is where the stick points when the ball arrives. */
function twice(again, stick, assist = true) {
  const m = start({ assist }), us = m.teams[0], me = us.players[6], mate = us.players[9]; put(me, -10, 0); give(m, me); put(mate, 6, 0); put(us.players[10], 10, 14); put(us.players[7], 4, -16); m.input.mx = 1; m.input.pass = true; m.step(DT); let kicks = 0, got = false, last = null;
  for (let i = 1; i < 110; i++) { m.input.mx = m.input.my = 0; if (stick) { m.input.mx = stick[0]; m.input.my = stick[1]; } if (again && i === Math.round(again * 60)) { m.input.mx = 1; m.input.my = 0; m.input.pass = true; } m.events.length = 0; m.step(DT); if (m.ball.owner === mate) got = true; if (m.events.some(e => e.type === 'kick')) { kicks++; last = m.ball.passTarget; } if (m.state !== 'play') break; }
  return { kicks, got, last, us };
}
test('a double tap on pass does not make the receiver give the ball straight away again', () => { for (const t of [0.08, 0.17, 0.24]) { const r = twice(t); assert.equal(r.kicks, 0, 'second tap after ' + t + ' s was played as another pass'); assert.ok(r.got); } });
test('but pressing it while the ball is on its way is a first-time pass', () => { const r = twice(0.45); assert.equal(r.kicks, 1); });
test('which goes where the stick points when the ball arrives, not where it pointed when you pressed', () => { const r = twice(0.4, [0.2, 1]); assert.equal(r.kicks, 1); assert.equal(r.last, r.us.players[10], 'went to ' + (r.last && r.last.idx)); });
test('a slide from behind is a risk: often a foul, while one from the front or side is clean', () => {
  const go = (s, from) => { const m = start(); m.rng = Sim.makeRng(s); const r = Sim.makeRng(s + 5), us = m.teams[0], me = us.players[2], c = m.teams[1].players[9]; put(c, 0, 0, -5, 0); give(m, c); m.ball.vx = -5; const a = from + (r() - 0.5) * 0.5, d = 1.5 + r() * 0.8; put(me, Math.cos(a) * d, Math.sin(a) * d, -6, 0); m.setCtrl(us, me); m.input.slide = true; m.input.mx = -Math.cos(a); m.input.my = -Math.sin(a); let won = false; run(m, 0.7, () => { c.aiT = 9; if (m.ball.owner !== c && !us.stats.fouls) won = true; if (m.state !== 'play') return false; }); return { won, foul: us.stats.fouls > 0 }; };
  const back = seeds(200, s => go(s, 0).foul), front = seeds(200, s => go(s, Math.PI).foul), side = seeds(200, s => go(s, 1.7).foul), w = seeds(200, s => go(s, Math.PI).won); assert.ok(back > 0.25, 'fouls from behind ' + back); assert.ok(front < 0.08 && side < 0.15, 'front ' + front + ', side ' + side); assert.ok(w > 0.85, 'won from the front ' + w);
});
