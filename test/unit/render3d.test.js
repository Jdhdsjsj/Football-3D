// The 3D picture: the camera, and the body each player is given from what the match says he is doing.
const { test } = require('node:test'); const assert = require('node:assert/strict');
const Sim = require('../../src/sim.js'); globalThis.Sim = Sim; globalThis.Teams = require('../../src/teams.js');
require('../../src/render.js');
let G; try { G = require('../../src/render3d.js'); } catch (e) { G = null; }
const need = () => assert.ok(G && G.skeleton, 'src/render3d.js does not exist yet');
const man = o => Object.assign({ id: 3, x: 0, y: 0, face: 0, vx: 0, vy: 0, anim: 0, state: 'run', stateT: 0, act: null, actT: 0, kickT: 0, charging: false, charge: 0, skill: null, diveDir: 1, role: 'MID', look: 2 }, o);
const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, (msg || '') + ' ' + a + ' is not within ' + tol + ' of ' + b);

test('the camera puts what it looks at in the middle of the screen, and nearer things lower and bigger', () => {
  need();
  const s = G.tvShot(10, 5, 1, 16 / 9), vp = G.viewProj(s, 16 / 9), W = 1280, H = 720;
  const c = G.project(vp, W, H, s.tgt[0], s.tgt[1], s.tgt[2]); near(c[0], W / 2, 0.5); near(c[1], H / 2, 0.5);
  const far = G.project(vp, W, H, 10, 34, 0), mid = G.project(vp, W, H, 10, 0, 0), nearSide = G.project(vp, W, H, 10, -34, 0);
  assert.ok(far[1] < mid[1] && mid[1] < nearSide[1], 'the far touchline is higher on the screen than the near one');
  assert.ok(far[2] < mid[2] && mid[2] < nearSide[2], 'and things are bigger the nearer they are: ' + [far[2], mid[2], nearSide[2]]);
  assert.ok(far[1] > H * 0.1 && far[1] < H * 0.3, 'the far touchline sits under the stands, a little way down the screen: ' + far[1]);
  assert.ok(nearSide[1] > H * 0.9 && nearSide[1] < H * 1.2, 'and the near one at the bottom edge, or just off it: ' + nearSide[1]);
  const low = G.tvShot(10, -30, 1, 16 / 9), lv = G.viewProj(low, 16 / 9), nl = G.project(lv, W, H, 10, -34, 0); assert.ok(nl[1] < H * 0.9, 'when play is by the near touchline, the line is well on the screen: ' + nl[1]);
  const head = G.project(vp, W, H, 10, 0, 1.8); assert.ok(head[1] < mid[1], 'up in the world is up on the screen');
  assert.ok(G.project(vp, W, H, 10, -200, 0)[2] <= 0, 'a point behind the camera is reported as such');
});

test('the TV camera sits high on the near side, follows the ball along the pitch and shows about sixty metres of it', () => {
  need();
  const a = G.tvShot(0, 0, 1, 16 / 9), b = G.tvShot(40, 0, 1, 16 / 9);
  assert.ok(a.eye[1] < -55 && a.eye[2] > 18 && a.eye[2] < 32, 'eye ' + a.eye);
  assert.ok(b.eye[0] > 20 && b.tgt[0] > 30, 'it moves with the ball: ' + b.eye[0]);
  const vp = G.viewProj(a, 16 / 9), l = G.project(vp, 1280, 720, -30, 0, 0), r = G.project(vp, 1280, 720, 30, 0, 0);
  assert.ok(l[0] > -60 && l[0] < 200 && r[0] > 1080 && r[0] < 1340, 'thirty metres either side of the ball reach about the edges of a wide screen: ' + [l[0], r[0]]);
  const z = G.tvShot(0, 0, 2, 16 / 9); assert.ok(z.fov < a.fov * 0.62, 'zooming in narrows the view');
  const tall = G.tvShot(0, 0, 1, 9 / 19); assert.ok(tall.fov < 1.0, 'a tall phone screen does not get a fish-eye view: ' + tall.fov);
});

test('for a penalty or a free kick the camera stands behind the ball and looks at the goal', () => {
  need();
  const s = G.behindShot({ type: 'penalty', x: 41.5, y: 0, ux: 1, uy: 0 }, 16 / 9);
  assert.ok(s.eye[0] < 41.5 - 5 && s.eye[0] > 41.5 - 16 && Math.abs(s.eye[1]) < 0.01 && s.eye[2] > 1.5 && s.eye[2] < 6, 'eye ' + s.eye);
  const vp = G.viewProj(s, 16 / 9), W = 1280, H = 720, lp = G.project(vp, W, H, 52.5, 3.66, 0), rp = G.project(vp, W, H, 52.5, -3.66, 0), bar = G.project(vp, W, H, 52.5, 0, 2.44), ball = G.project(vp, W, H, 41.5, 0, 0.11);
  assert.ok(lp[0] > 0 && lp[0] < W && rp[0] > 0 && rp[0] < W && bar[1] > 0, 'the whole goal is in the picture');
  assert.ok(lp[0] < rp[0], 'the far-side post (+y) is on the left when attacking the right-hand goal: ' + [lp[0], rp[0]]);
  assert.ok(ball[1] > bar[1] && ball[1] < H, 'the ball is below the goal and on the screen');
  const f = G.behindShot({ type: 'freekick', x: -30, y: 12, ux: -0.88, uy: -0.47 }, 16 / 9), fv = G.viewProj(f, 16 / 9), g = G.project(fv, W, H, -52.5, 0, 1.2);
  assert.ok(g[2] > 0 && g[0] > W * 0.2 && g[0] < W * 0.8, 'a free kick from out wide still has the goal ahead of it: ' + g);
});

test('a limb reaches for its target with both bones their own length, bending the way it is told', () => {
  need();
  const k = G.ik([0, 0, 0.9], [0.3, 0, 0.2], 0.44, 0.42, [1, 0, 0]);
  near(len([0, 0, 0.9], k[0]), 0.44, 1e-6); near(len(k[0], k[1]), 0.42, 1e-6); near(len(k[1], [0.3, 0, 0.2]), 0, 1e-6);
  assert.ok(k[0][0] > 0.15, 'the knee is in front: ' + k[0]);
  const far = G.ik([0, 0, 0.9], [3, 0, 0.9], 0.44, 0.42, [0, 0, 1]); near(len([0, 0, 0.9], far[1]), 0.86, 0.01, 'a target out of reach is pulled in');
});

test('standing still: feet on the grass, head about one metre eighty up, shoulders over hips', () => {
  need();
  const j = G.skeleton(man({ x: 7, y: -3 })).j;
  for (const f of ['footL', 'footR']) { near(j[f][2], 0.07, 0.03, f); near(Math.hypot(j[f][0] - 7, j[f][1] + 3), 0.1, 0.06, f + ' beside the body'); }
  assert.ok(j.head[2] > 1.6 && j.head[2] < 1.78, 'head ' + j.head[2]); assert.ok(j.chest[2] > j.pelvis[2] + 0.4);
  near(len(j.hipL, j.kneeL), 0.44, 1e-6); near(len(j.kneeL, j.footL), 0.42, 1e-6); near(len(j.shL, j.elL), 0.28, 1e-6); near(len(j.elL, j.handL), 0.26, 1e-6);
  assert.ok(j.handL[2] < j.shL[2] - 0.3, 'arms hang');
  // facing +x, the right hand is on the -y side
  assert.ok(j.handR[1] < -3 - 0.1 && j.handL[1] > -3 + 0.1, 'right and left are the right way round: ' + [j.handR[1], j.handL[1]]);
});

test('running: the feet take turns in front, the one swinging forward is off the ground, and the arms swing against the legs', () => {
  need();
  const at = a => G.skeleton(man({ vx: 7, anim: a })).j, fwd = (j, k) => j[k][0];
  const a = at(Math.PI / 2), b = at(-Math.PI / 2), c = at(0);
  assert.ok(fwd(a, 'footR') > 0.2 && fwd(a, 'footL') < -0.2, 'right foot forward at one end of the stride: ' + [fwd(a, 'footR'), fwd(a, 'footL')]);
  assert.ok(fwd(b, 'footL') > 0.2 && fwd(b, 'footR') < -0.2, 'left foot forward at the other');
  assert.ok(fwd(a, 'handL') > fwd(a, 'handR') + 0.15, 'the left hand goes forward with the right foot');
  assert.ok(Math.max(c.footL[2], c.footR[2]) > 0.2 && Math.min(c.footL[2], c.footR[2]) < 0.1, 'mid-stride one foot is lifted and the other is planted: ' + [c.footL[2], c.footR[2]]);
  assert.ok(a.chest[0] > a.pelvis[0] + 0.04, 'he leans into the run');
  const still = G.skeleton(man({ vx: 0, anim: Math.PI / 2 })).j; near(still.footR[0], 0, 0.02, 'no stride when standing');
});

test('a player facing another way has his whole body turned with him', () => {
  need();
  const j = G.skeleton(man({ face: Math.PI / 2, vy: 7, anim: Math.PI / 2 })).j;
  assert.ok(j.footR[1] > 0.2 && Math.abs(j.footR[0]) < 0.2, 'the stride goes along +y: ' + j.footR);
  assert.ok(j.handR[0] > 0.1, 'and his right hand is toward +x');
});

test('striking the ball: the right foot swings through in front and up, then comes back', () => {
  need();
  const mid = G.skeleton(man({ kickT: 0.15 })).j, done = G.skeleton(man({ kickT: 0.01 })).j;
  assert.ok(mid.footR[0] > 0.45 && mid.footR[2] > 0.3, 'mid-kick ' + mid.footR); assert.ok(mid.footL[2] < 0.1, 'standing leg planted');
  assert.ok(done.footR[0] < mid.footR[0], 'follow-through ends');
  const load = G.skeleton(man({ charging: true, charge: 0.6 })).j; assert.ok(load.footR[0] < -0.25 && load.footR[2] > 0.2, 'drawing the leg back while the shot charges: ' + load.footR);
});

test('on the ground after a tackle, and sliding in, the whole body is low', () => {
  need();
  for (const st of ['down', 'slide']) { const j = G.skeleton(man({ state: st, stateT: 0.3 })).j; for (const k in j) assert.ok(j[k][2] < 0.95 && j[k][2] > -0.02, st + ' ' + k + ' ' + j[k][2]); }
  const sl = G.skeleton(man({ state: 'slide', stateT: 0.3 })).j; assert.ok(Math.max(sl.footL[0], sl.footR[0]) > 0.6, 'a slide goes in feet first: ' + [sl.footL[0], sl.footR[0]]);
  const dn = G.skeleton(man({ state: 'down', stateT: 0.5 })).j; assert.ok(dn.head[2] < 0.45, 'flat out: head ' + dn.head[2]);
});

test('a diving keeper is stretched out sideways, hands leading the way he dives', () => {
  need();
  const up = G.skeleton(man({ role: 'GK', state: 'dive', stateT: 0.4, diveDir: 1 })).j, dn = G.skeleton(man({ role: 'GK', state: 'dive', stateT: 0.4, diveDir: -1 })).j;
  assert.ok(up.handL[1] > 1.0 && up.handR[1] > 1.0 && up.footL[1] < 0.2, 'hands far to +y, feet trailing: ' + [up.handL[1], up.footL[1]]);
  assert.ok(dn.handL[1] < -1.0 && dn.handR[1] < -1.0, 'and to -y the other way');
  assert.ok(up.head[2] > 0.5 && up.head[2] < 1.6 && up.pelvis[2] > 0.4, 'off the ground: ' + up.pelvis[2]);
  assert.ok(Math.abs(up.head[1] - up.pelvis[1]) > Math.abs(up.head[2] - up.pelvis[2]), 'more across than up');
});

test('celebrations: arms up for a cheer, a full turn in the air for a flip, down on the knees for a slide', () => {
  need();
  const ch = G.skeleton(man({ act: 'cheer', actT: 0.3 })).j; assert.ok(ch.handL[2] > ch.head[2] && ch.handR[2] > ch.head[2], 'hands above the head');
  const f0 = G.skeleton(man({ act: 'flip', actT: 0.45 })).j; assert.ok(f0.head[2] < f0.pelvis[2] && f0.pelvis[2] > 1.2, 'upside down at the top of the flip: head ' + f0.head[2] + ' hips ' + f0.pelvis[2]);
  const f1 = G.skeleton(man({ act: 'flip', actT: 0.95 })).j; assert.ok(f1.head[2] > f1.pelvis[2] + 0.5 && Math.min(f1.footL[2], f1.footR[2]) < 0.25, 'and back on his feet');
  const kn = G.skeleton(man({ act: 'knees', actT: 0.2 })).j; assert.ok(kn.kneeL[2] < 0.15 && kn.kneeR[2] < 0.15 && kn.pelvis[2] < 0.65, 'on his knees: ' + [kn.kneeL[2], kn.pelvis[2]]);
  const pl = G.skeleton(man({ act: 'plane', actT: 0.2, vx: 5 })).j; assert.ok(Math.abs(pl.handL[1] - pl.handR[1]) > 1.3, 'aeroplane arms out wide');
});

test('a body becomes shapes to draw: shirt, shorts, socks, boots, skin and hair, with the shirt carrying its pattern and number', () => {
  need();
  const kit = { shirt: '#ff0000', trim: '#ffffff', shorts: '#0000ff', socks: '#00ff00', pattern: 'stripes', sleeve: '#ff0000', gk: '#ffff00' };
  const parts = G.parts(G.skeleton(man({})), man({}), kit, 5);
  assert.ok(parts.length >= 15 && parts.length <= 20, parts.length + ' parts');
  const torso = parts.find(q => q.kind === 'torso'); assert.equal(torso.col, '#ff0000'); assert.equal(torso.col2, '#ffffff'); assert.equal(torso.pattern, 1); assert.equal(torso.num, 5);
  assert.ok(parts.some(q => q.col === '#0000ff') && parts.some(q => q.col === '#00ff00'), 'shorts and socks are in their own colours');
  for (const q of parts) { assert.ok(q.a.length === 3 && q.b.length === 3 && q.r0 > 0.02 && q.r0 < 0.25 && q.r1 > 0.02 && q.r1 < 0.25, q.kind); assert.ok(/^#[0-9a-f]{6}$/i.test(q.col), q.kind + ' ' + q.col); }
  const gk = G.parts(G.skeleton(man({ role: 'GK' })), man({ role: 'GK' }), kit, 0).find(q => q.kind === 'torso'); assert.equal(gk.col, '#ffff00'); assert.equal(gk.pattern, 0, 'a keeper wears a plain shirt');
});

test('the close-up of a scorer keeps him in the middle of the picture, feet to head, wherever he runs', () => {
  need();
  for (const aspect of [16 / 9, 9 / 19]) for (const h of [{ x: 44, y: 2, vx: 0, vy: 0 }, { x: -30, y: -28, vx: -7, vy: 0 }, { x: 10, y: 30, vx: 5, vy: 5 }]) {
    const s = G.heroShot(h, aspect), vp = G.viewProj(s, aspect), W = 1000, H = W / aspect;
    const feet = G.project(vp, W, H, h.x, h.y, 0), head = G.project(vp, W, H, h.x, h.y, 2);
    assert.ok(feet[0] > W * 0.2 && feet[0] < W * 0.8, 'he is near the middle across: ' + feet[0] / W);
    assert.ok(head[1] > H * 0.08 && feet[1] < H * 0.92 && head[1] < feet[1], 'and all of him is on the screen: ' + [head[1] / H, feet[1] / H]);
    assert.ok(feet[1] - head[1] > H * 0.16, 'big enough to watch him celebrate: ' + (feet[1] - head[1]) / H);
    assert.ok(s.eye[2] > 1 && s.eye[2] < 5 && s.eye[1] < h.y - 6, 'the camera is low, on the near side of him: ' + s.eye);
  }
});
