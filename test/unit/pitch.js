// Shared set-up for engine tests: a match in open play with everyone parked out of the way.
const Sim = require('../../src/sim.js'); globalThis.Sim = Sim;
const { TEAMS } = require('../../src/teams.js');
const assert = require('node:assert/strict');
const DT = 1 / 60;
function start(o = {}) {
  const m = new Sim.Match(Object.assign({ home: TEAMS[0], away: TEAMS[1], human: 0, halfSeconds: 180, seed: 3 }, o));
  let n = 0; while (m.state !== 'play' && n++ < 900) { if (m.state === 'restart' && m.restart.ready) m.input.pass = true; m.step(DT); }
  assert.equal(m.state, 'play'); park(m); return m;
}
function park(m) { for (const p of m.players) { p.x = (p.team ? 38 : -38) + p.idx % 4; p.y = -30 + p.idx * 6; p.vx = p.vy = 0; p.state = 'run'; p.stun = p.kickCd = p.tackleCd = 0; p.stamina = 1; p.skill = null; p.skillCd = 0; p.safe = 0; } }
function put(p, x, y, vx = 0, vy = 0) { p.x = x; p.y = y; p.vx = vx; p.vy = vy; if (vx || vy) p.face = Math.atan2(vy, vx); }
function give(m, p) {
  const b = m.ball, d = m.teams[p.team].dir; if (!p.vx && !p.vy) p.face = d > 0 ? 0 : Math.PI;
  Object.assign(b, { owner: p, held: false, x: p.x + 0.6 * Math.cos(p.face), y: p.y + 0.6 * Math.sin(p.face), z: 0, vx: 0, vy: 0, vz: 0, lastTeam: p.team, lastTouch: p, passTarget: null, offside: [], shot: false, wasPass: false });
  if (m.teams[p.team].isHuman) m.setCtrl(m.teams[p.team], p); p.aiT = 9;
}
function run(m, sec, each) { for (let i = 0; i < Math.round(sec * 60); i++) { if (each && each(i) === false) return false; m.step(DT); } return true; }
/* One shot by a number 9 from x metres up the pitch (towards the goal he attacks) and y across it. kind: null, 'finesse' or 'power'.
   o: charge 0..1, my: stick up or down, keeper: false to take him away, side: 1 to play as the team attacking left, late: press the button late. */
function shoot(seed, kind, o = {}) {
  const side = o.side || 0, m = start({ assist: o.assist !== false, human: side }); m.rng = Sim.makeRng(seed);
  const t = m.teams[side], d = t.dir, me = t.players[9], foe = m.teams[1 - side], gk = foe.players[0], x = o.x === undefined ? 34 : o.x, y = o.y === undefined ? 8 : o.y;
  put(me, x * d, y); me.face = d > 0 ? 0 : Math.PI; give(m, me); for (const q of foe.out) put(q, -20 * d, -30 + q.idx * 5); for (const q of t.out) if (q !== me) put(q, -25 * d, -30 + q.idx * 5);
  if (o.keeper === false) put(gk, -40 * d, 30); else put(gk, 51.5 * d, y * 0.08);
  const hold = Math.round((o.charge === undefined ? 0.5 : o.charge) * 0.85 * 60), pts = []; let left = -1, speed = 0, out = null, k = null, curl = 0, cross = null;
  m.input.finesse = kind === 'finesse' && !o.late; m.input.power = kind === 'power' && !o.late; m.input.mx = o.run ? d : 0; m.input.my = o.my || 0; m.input.shootDown = true;      // he stands still to shoot unless o.run
  for (let i = 0; i < 420 && !out; i++) {
    if (o.keeper === false) put(gk, -40 * d, 30);
    m.input.mx = o.run ? d : 0; m.input.my = o.my || 0; if (o.late && i === 3) { m.input.finesse = kind === 'finesse'; m.input.power = kind === 'power'; } if (i === hold) m.input.shootUp = true; if (o.each) o.each(m, me, i - hold);
    const was = m.ball.owner, px = m.ball.x; m.events.length = 0; m.step(DT); const b = m.ball;
    if (was === me && !b.owner && left < 0) { left = (i - hold) / 60; speed = Math.hypot(b.vx, b.vy); k = b.kind; curl = b.curl; }
    if (left >= 0 && !b.owner && Math.abs(b.x) < 52.5) pts.push([b.x, b.y]);
    if (left >= 0 && !cross && Math.abs(px) < 52.5 && Math.abs(b.x) >= 52.5) cross = { y: b.y, z: b.z };
    if (m.state === 'goal') out = 'goal'; else if (m.events.some(e => e.type === 'save') || b.owner === gk) out = 'saved'; else if (m.state !== 'play') out = 'wide'; else if (i - hold > 220) out = left < 0 ? 'none' : 'other';
  }
  // how far the ball ended from where it was first heading, measured at the goal line
  let bend = 0; if (pts.length > 6 && cross) { const [a, c] = [pts[0], pts[2]], slope = (c[1] - a[1]) / (c[0] - a[0]); bend = cross.y - (a[1] + slope * (52.5 * d - a[0])); }
  return { out, left, speed, kind: k, curl, cross, bend, m, me };
}
module.exports = { Sim, TEAMS, DT, start, park, put, give, run, shoot };
