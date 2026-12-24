// Penalties and direct free kicks: aimed from behind the ball. In these, the stick is read as seen from behind the ball:
// mx > 0 is to the right, my > 0 is up (penalty) or higher (free kick).
const { test } = require('node:test'); const assert = require('node:assert/strict');
const { Sim, TEAMS, start, put, run, DT } = require('./pitch.js');
const rate = (n, f) => { let k = 0; for (let s = 0; s < n; s++) if (f(s * 31 + 7)) k++; return k / n; };
const sd = a => { const mu = a.reduce((x, y) => x + y, 0) / a.length; return Math.sqrt(a.reduce((x, y) => x + (y - mu) * (y - mu), 0) / a.length); };
/* A set piece for `team`, ready to be taken. x is metres up the pitch towards the goal that team attacks. */
function piece(type, x, y, o = {}) {
  const team = o.team || 0, m = start(Object.assign({ seed: 3 }, o)); if (o.rng !== undefined) m.rng = Sim.makeRng(o.rng); const d = m.teams[team].dir;
  m.startRestart(type, team, x * d, y); let n = 0; while (!(m.state === 'restart' && m.restart.ready) && n++ < 900) m.step(DT); assert.equal(m.state, 'restart'); return m;
}
/* Step the match, calling fn(before) after each step with where the ball was; stop when fn returns false. */
function watch(m, sec, fn) { for (let i = 0; i < Math.round(sec * 60); i++) { const b = m.ball, pre = { x: b.x, y: b.y, z: b.z }; m.events.length = 0; m.step(DT); if (fn(pre) === false) return; } }
/* Where the ball crossed a goal line during the last step, or nothing. */
function crossing(m, pre) { const b = m.ball; if (Math.abs(pre.x) >= 52.5 || Math.abs(b.x) < 52.5) return null; const u = (52.5 - Math.abs(pre.x)) / (Math.abs(b.x) - Math.abs(pre.x)); return { y: pre.y + (b.y - pre.y) * u, z: pre.z + (b.z - pre.z) * u }; }
const hold = (m, sec, mx = 0, my = 0, extra) => run(m, sec, () => { m.input.mx = mx; m.input.my = my; if (extra) Object.assign(m.input, extra); });
/* Take a penalty: move the aim to (lat, z), wait for the ring to be at `ring` (0 small .. 1 big), then hold for `power`. Returns how it ended. */
function penalty(seed, lat, z, power, ring, o = {}) {
  const m = piece('penalty', 41.5, 0, Object.assign({ rng: seed }, o)), pen = m.pen(), gk = pen.gk; let n = 0;
  while ((Math.abs(pen.lat - lat) > 0.06 || Math.abs(pen.z - z) > 0.06) && n++ < 600) { m.input.mx = Math.sign(lat - pen.lat) * (Math.abs(lat - pen.lat) > 0.06); m.input.my = Math.sign(z - pen.z) * (Math.abs(z - pen.z) > 0.06); m.step(DT); }
  m.input.mx = m.input.my = 0; n = 0; while (Math.abs(pen.ring - ring) > 0.06 && n++ < 400) m.step(DT);
  m.input.shootDown = true; run(m, power * 0.85); m.input.shootUp = true; let cross = null, out = null, dive = 0; const y0 = gk.y;
  watch(m, 2.5, pre => { cross = cross || crossing(m, pre); if (gk.state === 'dive') dive = Math.sign(gk.y - y0) || dive;
    if (m.state === 'goal') out = 'goal'; else if (m.events.some(e => e.type === 'save') || m.ball.owner === gk) out = 'saved'; else if (m.state !== 'play') out = 'miss'; return !out; });
  return { out: out || 'other', cross, dive, pen, m };
}

test('a penalty is aimed freely with the stick, as seen from behind the ball', () => {
  for (const human of [0, 1]) { const m = piece('penalty', 41.5, 0, { human, team: human }), pen = m.pen(), g = m.teams[human].dir; assert.ok(pen && pen.human, 'no penalty to aim');
    hold(m, 0.5, 1, 0); assert.ok(pen.lat > 1.5, 'right did not move the aim right: ' + pen.lat); const z = pen.z; hold(m, 0.4, 0, 1); assert.ok(pen.z > z + 0.6); hold(m, 2, -1, 0); assert.ok(pen.lat < -3.66, 'you can aim wide of the post');
    const r = penalty(5, 3.2, 1, 0.5, 0, { human, team: human }); assert.ok(r.cross && r.cross.y * -g > 2.6, 'aimed right of centre but it went to ' + (r.cross && r.cross.y)); }
});
test('the ring round the ball pulses, and pressing while it is small makes the kick accurate', () => {
  const m = piece('penalty', 41.5, 0), pen = m.pen(); let lo = 9, hi = -9; run(m, 2.5, () => { lo = Math.min(lo, pen.ring); hi = Math.max(hi, pen.ring); }); assert.ok(lo < 0.05 && hi > 0.95, lo + ' to ' + hi);
  const spread = ring => { const a = []; for (let s = 0; s < 70; s++) { const r = penalty(s * 13 + 1, 1.5, 1.2, 0.5, ring); if (r.cross) a.push(r.cross.y); } return sd(a); }; const good = spread(0), bad = spread(1); assert.ok(good < 0.2, 'spread when timed well: ' + good); assert.ok(bad > good * 2.5, bad + ' v ' + good);
});
test('too much power sends a penalty high', () => { const over = p => rate(80, s => { const r = penalty(s, 1, 1.7, p, 0); return !!r.cross && r.cross.z > 2.44; }); assert.equal(over(0.5), 0); assert.ok(over(1) > 0.4, 'over the bar at full power: ' + over(1)); });
test('the keeper has to guess: he goes the right way about half the time', () => { let right = 0, n = 0; for (let s = 0; s < 240; s++) { const r = penalty(s, s % 2 ? 2.4 : -2.4, 0.8, 0.55, 0.3); n++; if (r.dive && Math.sign(r.dive) === Math.sign(s % 2 ? -2.4 : 2.4)) right++; } assert.ok(right / n > 0.3 && right / n < 0.62, 'went the right way ' + (right / n)); });
test('a penalty tucked just inside the post beats him even when he guesses right, one down the middle of his reach does not', () => {
  const corner = rate(160, s => penalty(s, 3.1, 0.7, 0.6, 0).out === 'goal'), tame = rate(160, s => penalty(s, 1.4, 0.9, 0.35, 0.5).out === 'goal'); assert.ok(corner >= 0.9, 'corner ' + corner); assert.ok(tame > 0.3 && tame < 0.75, 'tame ' + tame);
});
test('badly timed kicks at the corner often miss the goal altogether', () => { const miss = rate(160, s => penalty(s, 3.3, 1.9, 0.7, 1).out === 'miss'); assert.ok(miss > 0.2, 'missed ' + miss); });
/* The computer takes one against you. stick: what you hold; returns which way your keeper went as seen from behind the ball, and how it ended. */
function defend(seed, stick, o = {}) {
  const m = piece('penalty', 41.5, 0, Object.assign({ team: 1, rng: seed }, o)), pen = m.pen(), gk = pen.gk, g = pen.g, lat0 = -g * gk.y; assert.ok(pen.defend && !pen.human); let out = null;
  const mx = stick === 'right' ? 1 : stick === 'left' ? -1 : stick === 'read' ? Math.sign(-g * pen.aiY) : 0;
  let struck = false; m.input.mx = mx;
  watch(m, 6, () => { struck = struck || m.state !== 'restart'; if (m.state === 'goal') out = 'goal'; else if (m.events.some(e => e.type === 'save') || m.ball.owner === gk) out = 'saved'; else if (struck && m.state === 'restart') out = 'miss'; return !out; });
  return { out, went: -g * gk.y - lat0, m };
}
test('when you defend a penalty, holding a direction dives that way', () => { assert.ok(defend(3, 'right').went > 0.8); assert.ok(defend(3, 'left').went < -0.8); });
test('with assist off and no direction held he stays in the middle; with assist on he guesses for you', () => {
  assert.ok(Math.abs(defend(4, null, { assist: false }).went) < 0.6); const moved = rate(40, s => Math.abs(defend(s, null).went) > 0.8); assert.ok(moved > 0.5, 'dived in ' + moved);
});
test('diving the right way saves a fair share of them, the wrong way almost none', () => {
  const right = rate(120, s => defend(s, 'read').out === 'saved'), wrong = rate(120, s => { const m = defend(s, null, { assist: false }); return m.out === 'saved'; }); assert.ok(right > 0.3 && right < 0.85, 'saved ' + right + ' going the right way'); assert.ok(right > wrong + 0.2, right + ' v ' + wrong);
});
test('a shootout uses the same penalties, and moves on after each kick', () => {
  const m = start({ knockout: true, seed: 2 }); m._startShootout(); let n = 0; while (!(m.so.turn === 0 && m.so.phase === 'aim' && m.so.t > 1.1) && n++ < 3000) m.step(DT); const pen = m.pen(); assert.ok(pen && pen.human);
  hold(m, 0.6, -1, 0); assert.ok(pen.lat < -2); m.input.shootDown = true; run(m, 0.45); m.input.shootUp = true; m.step(DT); assert.equal(m.so.phase, 'flight'); run(m, 4, () => { if (m.so.turn === 1) return false; return undefined; }); assert.equal(m.so.taken[0], 1); assert.ok(m.pen() && m.pen().defend, 'now it is your turn in goal');
});

/* ---------------------------------------------------------------- free kicks */
const wallOf = m => m.restart.wall || [];
test('a wall lines up nine metres away, between the ball and the goal: four men from close in, three from further out', () => {
  for (const [x, y, n] of [[34, 4, 4], [27, -8, 3]]) { const m = piece('freekick', x, y), r = m.restart, w = wallOf(m); assert.equal(w.length, n); assert.ok(r.fk, 'not treated as a direct free kick');
    for (const p of w) { const dist = Math.hypot(p.x - r.x, p.y - r.y); assert.ok(dist > 8.9 && dist < 9.8, 'wall man at ' + dist.toFixed(1)); assert.equal(p.team, 1); const cross = Math.abs((p.x - r.x) * (0 - r.y) - (p.y - r.y) * (52.5 - r.x)) / Math.hypot(52.5 - r.x, r.y); assert.ok(cross < 1.6, 'off the line by ' + cross.toFixed(1)); } }
});
test('free kicks in your own half, and corners, are taken as before', () => { assert.equal(piece('freekick', -20, 5).restart.fk, undefined); assert.equal(piece('corner', 52.5, 34).restart.fk, undefined); assert.equal(piece('freekick', -20, 5).fkPath(), null); });
/* Take a direct free kick. o: turn (seconds of right, negative for left), lift (seconds of up), sx, sy (seconds of spin), power, kind, clear: take the wall and keeper away. */
function freeKick(seed, o = {}) {
  const m = piece('freekick', o.x === undefined ? 30 : o.x, o.y === undefined ? 3 : o.y, { rng: seed, human: o.human || 0, team: o.human || 0 }), r = m.restart, tk = r.taker, wall = wallOf(m).slice(), gk = m.teams[1 - tk.team].players[0];
  if (o.turn) hold(m, Math.abs(o.turn), Math.sign(o.turn), 0); if (o.lift) hold(m, Math.abs(o.lift), 0, Math.sign(o.lift)); if (o.sx) hold(m, Math.abs(o.sx), 0, 0, { spinX: Math.sign(o.sx) }); if (o.sy) hold(m, Math.abs(o.sy), 0, 0, { spinY: Math.sign(o.sy) });
  m.input.spinX = m.input.spinY = 0; m.input.mx = m.input.my = 0; if (o.clear) { for (const p of m.players) if (p !== tk) put(p, -40 * m.teams[tk.team].dir, p.idx * 3 - 15); }
  m.input.finesse = o.kind === 'finesse'; m.input.power = o.kind === 'power'; m.input.shootDown = true; run(m, (o.power === undefined ? 0.55 : o.power) * 1.15); const path = m.fkPath(); m.input.shootUp = true;
  const g = m.teams[tk.team].dir, pts = []; let cross = null, out = null, blocked = false, wallZ = null, kind = null, curl = 0;
  const away = () => { if (o.clear) for (const p of m.players) if (p !== tk) put(p, -40 * g, p.idx * 3 - 15); };
  watch(m, 3, pre => { const b = m.ball, pd = Math.hypot(pre.x - r.x, pre.y - r.y), nd = Math.hypot(b.x - r.x, b.y - r.y); away(); if (kind === null && !b.owner && m.state === 'play') { kind = b.kind || 'normal'; curl = b.curl; }
    if (wallZ === null && pd < 9.3 && nd >= 9.3) wallZ = b.z; if (!cross) pts.push([b.x, b.y, b.z]); if (m.events.some(e => e.type === 'block') || (b.owner && wall.includes(b.owner)) || (wall.includes(b.lastTouch) && nd < 12)) blocked = true;
    const c = crossing(m, pre); if (c && !cross) cross = { y: c.y, z: c.z, lat: -g * c.y }; if (m.state === 'goal') out = 'goal'; else if (m.events.some(e => e.type === 'save') || b.owner === gk) out = 'saved'; else if (blocked) out = 'wall'; else if (m.state !== 'play') out = 'miss'; return !(out && (cross || out !== 'goal')); });
  return { out: out || 'other', cross, blocked, wallZ, path, pts, kind, curl, m };
}
test('left and right turn the aim, as seen from behind the ball, whichever way you are playing', () => {
  for (const human of [0, 1]) { const a = freeKick(3, { clear: true, human }), b = freeKick(3, { clear: true, human, turn: 0.3 }), c = freeKick(3, { clear: true, human, turn: -0.3 }); assert.ok(b.cross.lat > a.cross.lat + 1.5, 'right: ' + b.cross.lat + ' v ' + a.cross.lat); assert.ok(c.cross.lat < a.cross.lat - 1.5); }
});
test('hit low and hard it strikes the wall; lifted, it clears the wall', () => {
  const low = rate(40, s => freeKick(s, { lift: -1, power: 0.8 }).out === 'wall'); assert.ok(low > 0.9, 'hit the wall ' + low); const up = freeKick(4, { lift: 0.8, power: 0.5 }); assert.ok(up.wallZ > 2.4 && !up.blocked, 'at the wall it was ' + up.wallZ + ' m up');
});
test('side spin bends it and top spin makes it dip', () => {
  const o = { clear: true, lift: 0.5, power: 0.6 }, plain = freeKick(3, o), right = freeKick(3, Object.assign({ sx: 0.6 }, o)), left = freeKick(3, Object.assign({ sx: -0.6 }, o)), top = freeKick(3, Object.assign({ sy: 0.6 }, o));
  assert.ok(right.cross.lat > plain.cross.lat + 1.2, 'right spin: ' + right.cross.lat + ' v ' + plain.cross.lat); assert.ok(left.cross.lat < plain.cross.lat - 1.2); assert.ok(top.cross === null || top.cross.z < plain.cross.z - 0.5, 'top spin did not bring it down');
});
test('a finesse free kick curls in by itself, and a power one is a hard straight knuckler', () => {
  const f = freeKick(3, { clear: true, turn: 0.25, kind: 'finesse', lift: 0.5 }), p = freeKick(3, { clear: true, kind: 'power', lift: 0.3 }), n = freeKick(3, { clear: true, lift: 0.3 }); assert.equal(f.kind, 'finesse'); assert.ok(f.curl !== 0); assert.equal(p.kind, 'power'); assert.equal(p.curl, 0);
  const v = r => Math.hypot(r.pts[2][0] - r.pts[1][0], r.pts[2][1] - r.pts[1][1]) * 60; assert.ok(v(p) > v(n) + 3 && v(f) < v(n));
});
test('the dotted preview is the real flight', () => {
  const r = freeKick(1, { clear: true, turn: 0.2, lift: 0.6, sx: -0.4, power: 0.55 }); assert.ok(r.path && r.path.length >= 8, 'no preview'); let worst = 0;
  for (const q of r.path) { let near = 9; for (const p of r.pts) near = Math.min(near, Math.hypot(p[0] - q.x, p[1] - q.y, p[2] - q.z)); worst = Math.max(worst, near); } assert.ok(worst < 0.8, 'preview is off by up to ' + worst.toFixed(2) + ' m');
  const short = piece('freekick', 30, 3, { assist: false }); assert.ok(short.fkPath().length < r.path.length * 0.7, 'with assist off the preview should stop early');
});
test('you can still pass a free kick short', () => { const m = piece('freekick', 30, 3); m.input.pass = true; m.step(DT); assert.equal(m.state, 'play'); assert.ok(m.ball.passTarget, 'no pass was played'); });
test('the computer gets its free kicks past the wall more often than not, and scores a few', () => {
  let wall = 0, goal = 0, on = 0; const N = 120;
  for (let s = 0; s < N; s++) { const m = piece('freekick', 30, s % 2 ? 5 : -4, { team: 1, rng: s * 17 + 3 }), ws = wallOf(m).slice(), gk = m.teams[0].players[0]; let out = null, struck = false; watch(m, 7, () => { struck = struck || m.state !== 'restart'; if (m.state === 'goal') out = 'goal'; else if (m.events.some(e => e.type === 'save') || m.ball.owner === gk) out = 'saved'; else if (m.events.some(e => e.type === 'block') || ws.includes(m.ball.owner)) out = 'wall'; else if (struck && m.state === 'restart') out = 'miss'; return !out; }); if (out === 'wall') wall++; if (out === 'goal') goal++; if (out === 'goal' || out === 'saved') on++; }
  assert.ok(wall / N < 0.4, 'into the wall ' + wall / N); assert.ok(on / N > 0.4, 'on target ' + on / N); assert.ok(goal / N > 0.02 && goal / N < 0.4, 'scored ' + goal / N);
});
test('a dive you ask for is always a full one, even when the kick turns out to be down the middle', () => {
  let short = 0, n = 0; for (let s = 0; s < 200; s++) { const m = piece('penalty', 41.5, 0, { team: 1, rng: s * 7 + 1 }), pen = m.pen(); if (Math.abs(pen.aiLat) > 0.9) continue; n++; const gk = pen.gk, y0 = gk.y; m.input.mx = 1; let struck = false; watch(m, 6, () => { struck = struck || m.state !== 'restart'; return !(struck && gk.state !== 'dive' && Math.abs(gk.y - y0) > 0.05) && !(struck && m.time > 0 && gk.state === 'down'); }); if (Math.abs(gk.y - y0) < 0.8) short++; }
  assert.ok(n >= 8, 'only ' + n + ' kicks down the middle to test with'); assert.equal(short, 0, short + ' of ' + n + ' dives stopped short');
});
