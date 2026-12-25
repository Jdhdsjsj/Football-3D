// Deeper play: the weaker foot, driven passes, shielding the ball, and timing a header or a volley.
const { test } = require('node:test'); const assert = require('node:assert/strict');
const { Sim, TEAMS, start, put, give, run, DT } = require('./pitch.js');
const types = m => m.events.map(e => e.type);
const sd = a => { const mu = a.reduce((s, v) => s + v, 0) / a.length; return Math.sqrt(a.reduce((s, v) => s + (v - mu) * (v - mu), 0) / a.length); };

test('every player has a stronger foot and a weak-foot rating; well-known left-footers and left-backs are left-footed', () => {
  for (const t of TEAMS.slice(0, 40)) { const m = new Sim.Match({ home: t, away: TEAMS[1], seed: 1 }); for (const p of m.teams[0].players) { assert.ok(p.foot === 'L' || p.foot === 'R', p.name); assert.ok(p.wf >= 2 && p.wf <= 5 && p.wf === Math.floor(p.wf), p.name + ' ' + p.wf); } }
  assert.equal(Sim.footOf('Messi', 'FWD', 0), 'L'); assert.equal(Sim.footOf('Salah', 'FWD', -0.8), 'L'); assert.equal(Sim.footOf('Robertson', 'DEF', 0.8), 'L');
  assert.equal(Sim.footOf('Kane', 'FWD', 0), 'R'); assert.equal(Sim.footOf('Nobody Inparticular', 'MID', 0.9), 'R', 'a midfielder on the left is not assumed left-footed');
  assert.equal(Sim.footOf('Nobody Inparticular', 'DEF', 0.8), 'L', 'a left-back is'); assert.equal(Sim.footOf('Nobody Inparticular', 'DEF', -0.8), 'R');
  assert.equal(Sim.footOf('Sané', 'DEF', 0), 'R', 'a name on the forwards\' list means nothing for a defender');
});

test('which foot a kick is struck with: across the body is the natural one', () => {
  const m = start(), p = m.teams[0].players[9]; p.face = 0; p.foot = 'R'; p.wf = 2;
  assert.equal(m._weak(p, 0.6), 0, 'a right-footer swinging to his left uses his right'); assert.equal(m._weak(p, 0), 0, 'straight on, too');
  assert.ok(Math.abs(m._weak(p, -0.6) - 0.75) < 1e-9, 'to his right it is the left foot: two-star weak foot');
  p.foot = 'L'; assert.equal(m._weak(p, -0.6), 0); assert.ok(m._weak(p, 0.6) > 0.7);
  p.wf = 5; assert.equal(m._weak(p, 0.6), 0, 'a five-star weak foot is no weaker');
});

test('a shot on the weaker foot is slower and less accurate; passes stray more', () => {
  const shot = (foot, seed) => { const m = start({ seed }), t = m.teams[0], d = t.dir, c = t.players[9]; m.rng = Sim.makeRng(seed); c.foot = foot; c.wf = 2; put(c, 30 * d, 12); c.face = d > 0 ? 0 : Math.PI; give(m, c); for (const q of m.teams[1].out) put(q, -30 * d, 20); c.pressure = 99;
    m._humanShoot(c, 0, 0, 0.5, null); return { v: Math.hypot(m.ball.vx, m.ball.vy), ang: Math.atan2(m.ball.vy, m.ball.vx) }; };
  // from y = +12 the goal is to his right as he faces it (for the side attacking right): the left foot's side
  const d = start().teams[0].dir, weakFoot = d > 0 ? 'R' : 'L', strongFoot = d > 0 ? 'L' : 'R';
  const weak = [], strong = []; for (let s = 1; s <= 60; s++) { weak.push(shot(weakFoot, s)); strong.push(shot(strongFoot, s)); }
  const mv = a => a.reduce((x, y) => x + y.v, 0) / a.length;
  assert.ok(mv(weak) < mv(strong) * 0.95, 'slower: ' + mv(weak).toFixed(1) + ' against ' + mv(strong).toFixed(1));
  assert.ok(sd(weak.map(x => x.ang)) > sd(strong.map(x => x.ang)) * 1.3, 'wilder: ' + sd(weak.map(x => x.ang)).toFixed(4) + ' against ' + sd(strong.map(x => x.ang)).toFixed(4));
  const pass = (foot, seed) => { const m = start({ seed }), t = m.teams[0], dd = t.dir, c = t.players[8], mate = t.players[9]; m.rng = Sim.makeRng(seed); c.foot = foot; c.wf = 2; put(c, 0, 0); c.face = dd > 0 ? 0 : Math.PI; put(mate, 10 * dd, -14); give(m, c); m.passTo(c, mate, 'pass', 1); return Math.atan2(m.ball.vy, m.ball.vx); };
  const pw = [], ps = []; for (let s = 1; s <= 80; s++) { pw.push(pass(weakFoot, s)); ps.push(pass(strongFoot, s)); }
  assert.ok(sd(pw) > sd(ps) * 1.25, 'passes: ' + sd(pw).toFixed(4) + ' against ' + sd(ps).toFixed(4));
});

test('a driven pass: the finesse button and pass together send it hard along the ground', () => {
  const go = driven => { const m = start(), t = m.teams[0], d = t.dir, c = t.players[8], mate = t.players[9]; put(c, 0, 0); put(mate, 22 * d, 3); give(m, c); m.events.length = 0;
    m.input.mx = d; m.input.my = 0; m.input.finesse = driven; m.input.pass = true; m.step(DT); return { v: Math.hypot(m.ball.vx, m.ball.vy), vz: m.ball.vz, target: m.ball.passTarget, driven: !!m.ball.driven, mate, m }; };
  const hard = go(true), soft = go(false);
  assert.equal(hard.target, hard.mate); assert.equal(soft.target, soft.mate); assert.ok(hard.driven && !soft.driven);
  assert.ok(hard.v > soft.v * 1.25, 'faster: ' + hard.v.toFixed(1) + ' against ' + soft.v.toFixed(1)); assert.ok(Math.abs(hard.vz) < 0.5, 'and flat');
  const key = (() => { const m = start(), t = m.teams[0], d = t.dir, c = t.players[8], mate = t.players[9]; put(c, 0, 0); put(mate, 22 * d, 3); give(m, c); m.input.mx = d; m.input.driven = true; m.step(DT); return m; })();
  assert.ok(key.ball.driven && key.input.driven === false, 'it has a key of its own as well, and a press lasts one step');
  const fake = (() => { const m = start(), t = m.teams[0], d = t.dir, c = t.players[8]; put(c, 0, 0); put(t.players[9], 22 * d, 3); give(m, c); c.charging = true; c.charge = 0.3; m.input.mx = d; m.input.finesse = true; m.input.pass = true; m.step(DT); return c; })();
  assert.ok(fake.skill && fake.skill.type === 'fake', 'while a shot is charging, pass is still the fake shot');
  const far = (() => { const m = start(), t = m.teams[0], d = t.dir, c = t.players[8], mate = t.players[9]; put(c, -20 * d, 0); put(mate, 20 * d, 3); give(m, c); m.input.mx = d; m.input.finesse = true; m.input.pass = true; m.step(DT); return m.ball; })();
  assert.ok(Math.abs(far.vz) < 0.5 && far.driven, 'even over forty metres it stays on the ground');
});

test('a driven pass asks more of the first touch: a clumsy receiver lets it run away from him more often', () => {
  const kept = ctl => { let n = 0; for (let s = 1; s <= 120; s++) { const m = start({ seed: s }), t = m.teams[0], d = t.dir, c = t.players[8], mate = t.players[9]; m.rng = Sim.makeRng(s); mate.ctl = ctl; put(c, 0, 0); put(mate, 16 * d, 0); for (const q of m.teams[1].out) put(q, 30 * d, 25); give(m, c);      // the other side stand goal-side of him, well out of the way
    m.passTo(c, mate, 'driven', 0.1); let got = false; run(m, 1.4, () => { m.input.mx = m.input.my = 0; if (m.ball.owner === mate) got = true; if (m.events.some(e => e.type === 'heavy')) return false; }); if (got && !m.events.some(e => e.type === 'heavy')) n++; } return n; };
  const good = kept(0.95), poor = kept(0.3);
  assert.ok(good > 95, 'a fine first touch kills it nearly every time: ' + good + ' of 120'); assert.ok(poor < good - 25, 'a poor one does not: ' + poor + ' of 120');
});

test('an ordinary pass is as it was', () => {
  const m = start(), t = m.teams[0], d = t.dir, c = t.players[8], mate = t.players[9]; put(c, 0, 0); c.face = d > 0 ? 0 : Math.PI; put(mate, 22 * d, 0); give(m, c); c.wf = 5;
  m.input.mx = d; m.input.pass = true; m.step(DT);
  const dist = Math.hypot(mate.x + mate.vx * 0 - 0.6 * d, 0), v = Math.hypot(m.ball.vx, m.ball.vy);
  assert.ok(v > 14 * 1.1 - 0.01 && v < 27 * 1.1 + 0.01 && !m.ball.driven, 'speed ' + v.toFixed(2));
});

test('shielding: with close control held, a challenge from behind mostly fails and the tackler is held off; from the front it helps less', () => {
  const won = (shield, fromBehind) => { let n = 0; for (let s = 1; s <= 300; s++) { const m = start({ seed: s }), c = m.teams[0].players[9], q = m.teams[1].players[4]; m.rng = Sim.makeRng(s); put(c, 0, 0); c.face = 0; give(m, c); c.shield = shield; c.ctl = 0.6; q.tackle = 0.6; c.phy = 0.75;
    put(q, fromBehind ? -0.8 : 0.8, 0); m.events.length = 0; m._tackleAttempt(q, c, m.teams[1], 0, 0.8); if (m.events.some(e => e.type === 'tackle')) n++; } return n; };      // clean tackles only: a foul wins nothing
  const openBack = won(false, true), shieldBack = won(true, true), openFront = won(false, false), shieldFront = won(true, false);
  assert.ok(openBack > 30 && shieldBack < openBack * 0.45, 'from behind: ' + shieldBack + ' won against ' + openBack + ' unshielded');
  assert.ok(shieldFront < openFront && shieldFront / openFront > shieldBack / openBack + 0.2, 'from the front it helps less: ' + shieldFront + ' against ' + openFront);
  const m = start({ seed: 7 }), c = m.teams[0].players[9], q = m.teams[1].players[4]; m.rng = () => 0.99; put(c, 0, 0); c.face = 0; give(m, c); c.shield = true; put(q, -0.8, 0); m._tackleAttempt(q, c, m.teams[1], 0, 0.8);
  assert.equal(m.ball.owner, c); assert.ok(q.stun >= 0.35, 'he bounces off'); assert.ok(types(m).includes('shield'));
});

test('a header met at the right moment is firmer and truer; pressed far too early it is a poor one', () => {
  const head = (early, seed, z) => { const m = start({ seed }), t = m.teams[0], d = t.dir, c = t.players[9]; m.rng = Sim.makeRng(seed); put(c, 42 * d, 2); c.face = d > 0 ? 0 : Math.PI; for (const q of m.teams[1].out) put(q, -30 * d, 25); m.setCtrl(t, c);
    Object.assign(m.ball, { owner: null, held: false, x: c.x, y: c.y + 0.3, z: z, vx: 0, vy: -1, vz: 0, lastTeam: 0, lastTouch: t.players[7], passTarget: c, shot: false, offside: [] });
    c.buffer = { type: 'shoot', ux: 0, uy: 0, t: m.time - early, charge: 0.6, kind: null }; m.events.length = 0; m._control ? m._control() : null; run(m, 0.1, () => { if (m.ball.lastTouch === c) return false; });
    return { v: Math.hypot(m.ball.vx, m.ball.vy), ang: Math.atan2(m.ball.vy, m.ball.vx), timed: m.events.find(e => e.type === 'timed'), by: m.ball.lastTouch === c }; };
  const sweet = [], late = []; for (let s = 1; s <= 40; s++) { sweet.push(head(0.15, s, 1.7)); late.push(head(0.65, s, 1.7)); }
  assert.ok(sweet.every(x => x.by) && late.every(x => x.by), 'he gets his head to it either way');
  assert.ok(sweet.every(x => x.timed && x.timed.kind === 'header' && x.timed.mine), 'a well-timed header is called one'); assert.ok(late.every(x => !x.timed));
  const mv = a => a.reduce((x, y) => x + y.v, 0) / a.length; assert.ok(mv(sweet) > mv(late) * 1.25, 'firmer: ' + mv(sweet).toFixed(1) + ' against ' + mv(late).toFixed(1));
  assert.ok(sd(sweet.map(x => x.ang)) < sd(late.map(x => x.ang)) * 0.7, 'truer');
  const vol = head(0.15, 3, 0.7); assert.ok(vol.timed && vol.timed.kind === 'volley', 'at knee height it is a volley');
  const ground = head(0.15, 3, 0); assert.ok(!ground.timed, 'a first-time shot along the ground is just a shot');
});
