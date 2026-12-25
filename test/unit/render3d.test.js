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

test('a player can be given his own hair and boots; everybody else keeps the ones the game gives him', () => {
  need();
  const kit = { shirt: '#ff0000', trim: '#ffffff', shorts: '#0000ff', socks: '#00ff00', pattern: 'plain', sleeve: '#ff0000', gk: '#ffff00' };
  const col = (o, kind) => G.parts(G.skeleton(man(o)), man(o), kit, 5).find(q => q.kind === kind).col;
  assert.equal(col({ hair: 4, boots: 3 }, 'hair'), G.HAIR[4]); assert.equal(col({ hair: 4, boots: 3 }, 'boot'), G.BOOT_PICK[3]);
  assert.equal(col({ hair: 4, boots: 3, id: 9 }, 'hair'), G.HAIR[4], 'whatever his place in the side');
  assert.equal(col({ hair: -1, boots: -1 }, 'hair'), col({}, 'hair')); assert.equal(col({ hair: -1, boots: -1 }, 'boot'), col({}, 'boot'));
  assert.equal(G.SKIN.length, 6); assert.equal(G.HAIR.length, 7); assert.equal(G.BOOT_PICK.length, 5); assert.equal(new Set(G.BOOT_PICK).size, 5, 'five different pairs');
});

test('a body becomes shapes to draw: shirt, shorts, socks, boots, skin and hair, with the shirt carrying its pattern and number', () => {
  need();
  const kit = { shirt: '#ff0000', trim: '#ffffff', shorts: '#0000ff', socks: '#00ff00', pattern: 'stripes', sleeve: '#ff0000', gk: '#ffff00' };
  const parts = G.parts(G.skeleton(man({})), man({}), kit, 5);
  assert.ok(parts.length >= 20 && parts.length <= 26, parts.length + ' parts');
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

const ref = o => man(Object.assign({ id: 100, team: 2, role: 'REF', sign: null, signT: 0, ux: 0, uy: 0 }, o));
const REFKIT = { shirt: '#17191f', trim: '#f4ee3c', shorts: '#15161c', socks: '#15161c', pattern: 'plain', sleeve: '#17191f', gk: '#17191f' };
test('a referee showing a card holds it straight up over his head, and it is yellow', () => {
  need(); const p = ref({ sign: 'card', signT: 2, ux: 1, uy: 0 }), sk = G.skeleton(p, false), parts = G.parts(sk, p, REFKIT, -1), card = parts.find(q => q.kind === 'card');
  assert.ok(sk.j.handR[2] > sk.j.head[2] + 0.15, 'his right hand is above his head: ' + sk.j.handR[2].toFixed(2) + ' v ' + sk.j.head[2].toFixed(2));
  assert.ok(card, 'there is a card among the shapes: ' + parts.map(q => q.kind).join()); assert.ok(Math.min(card.a[2], card.b[2]) > sk.j.head[2], 'above the head');
  assert.ok(len(card.a, sk.j.handR) < 0.1, 'it is in his hand'); assert.equal(card.col.toLowerCase(), '#ffd21f'); assert.equal(card.pattern, 10, 'it is drawn at full brightness');
  assert.ok(!G.parts(G.skeleton(ref({}), false), ref({}), REFKIT, -1).some(q => q.kind === 'card'), 'no card when he is not showing one');
  assert.equal(parts.find(q => q.kind === 'torso').num, -1, 'officials wear no number');
});
test('a referee pointing holds an arm out level in that direction, whichever way he is facing', () => {
  need();
  for (const [face, ux, uy] of [[0, 1, 0], [0, 0, 1], [Math.PI / 2, -1, 0], [2.2, 0.6, -0.8], [-1, -0.7, -0.7]]) {
    const p = ref({ face, sign: 'point', signT: 1, ux, uy }), sk = G.skeleton(p, false), hands = [sk.j.handL, sk.j.handR], shs = [sk.j.shL, sk.j.shR];
    const reach = hands.map((h, i) => (h[0] - shs[i][0]) * ux + (h[1] - shs[i][1]) * uy), best = Math.max(reach[0], reach[1]), i = reach[0] > reach[1] ? 0 : 1;
    assert.ok(best > 0.4, 'one hand is well out that way: ' + reach.map(r => r.toFixed(2)) + ' facing ' + face);
    assert.ok(Math.abs(hands[i][2] - shs[i][2]) < 0.2, 'and about level with the shoulder: ' + (hands[i][2] - shs[i][2]).toFixed(2));
  }
});
test('an assistant carries a flag: by his side as he runs, straight up when he signals', () => {
  need(); const ar = o => ref(Object.assign({ id: 101, role: 'AR', face: Math.PI / 2 }, o));
  const down = ar({}), skD = G.skeleton(down, false), pD = G.parts(skD, down, REFKIT, -1), up = ar({ sign: 'flag', signT: 2 }), skU = G.skeleton(up, false), pU = G.parts(skU, up, REFKIT, -1);
  const cloth = L => L.find(q => q.kind === 'cloth'), pole = L => L.find(q => q.kind === 'pole');
  assert.ok(cloth(pD) && pole(pD) && cloth(pU) && pole(pU), 'both have a pole and a cloth: ' + pD.map(q => q.kind).join());
  assert.ok(Math.max(cloth(pD).a[2], cloth(pD).b[2]) < skD.j.shR[2], 'lowered, the cloth is below his shoulder: ' + cloth(pD).a[2].toFixed(2));
  assert.ok(Math.min(cloth(pU).a[2], cloth(pU).b[2]) > skU.j.head[2] + 0.2, 'raised, it is well above his head: ' + cloth(pU).a[2].toFixed(2));
  assert.ok(skU.j.handR[2] > skU.j.head[2], 'and so is his hand'); assert.ok(len(pole(pU).a, skU.j.handR) < 0.1, 'the pole starts in his hand');
  assert.ok(!G.parts(G.skeleton(ref({}), false), ref({}), REFKIT, -1).some(q => q.kind === 'cloth'), 'the referee has no flag');
  assert.ok(!G.parts(G.skeleton(man({}), false), man({ team: 0 }), REFKIT, 5).some(q => q.kind === 'cloth' || q.kind === 'card'), 'and nor has a player');
});

test('a kit is trimmed: a collar, a cuff on each sleeve and a turn-over on each sock, in a colour that stands out', () => {
  need(); const dist = (a, b) => { const x = [1, 3, 5].map(i => parseInt(a.substr(i, 2), 16)), y = [1, 3, 5].map(i => parseInt(b.substr(i, 2), 16)); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
  const kits = [{ shirt: '#ff0000', trim: '#ffffff', shorts: '#0000ff', socks: '#ff0000', pattern: 'plain', sleeve: '#ff0000', gk: '#ffff00' },
    { shirt: '#f5f7fb', trim: '#f5f7fb', shorts: '#f5f7fb', socks: '#f5f7fb', pattern: 'plain', sleeve: '#f5f7fb', gk: '#20232c' },      // all white: the trim has to be found elsewhere
    { shirt: '#121318', trim: '#f5f7fb', shorts: '#121318', socks: '#121318', pattern: 'stripes', sleeve: '#121318', gk: '#ff7a1a' }];
  for (const kit of kits) for (const role of ['MID', 'GK']) {
    const p = man({ role }), sk = G.skeleton(p), parts = G.parts(sk, p, kit, 5), shirt = role === 'GK' ? kit.gk : kit.shirt, socks = role === 'GK' ? kit.gk : kit.socks;
    const collar = parts.filter(q => q.kind === 'collar'), cuffs = parts.filter(q => q.kind === 'cuff'), tops = parts.filter(q => q.kind === 'socktop');
    assert.equal(collar.length, 1, 'one collar'); assert.equal(cuffs.length, 2, 'two cuffs'); assert.equal(tops.length, 2, 'two sock tops');
    assert.ok(dist(collar[0].col, shirt) > 80 && dist(cuffs[0].col, shirt) > 80, 'collar and cuffs stand out from the shirt: ' + collar[0].col + ' on ' + shirt);
    assert.ok(dist(tops[0].col, socks) > 80, 'the sock tops stand out from the socks: ' + tops[0].col + ' on ' + socks);
    assert.ok(Math.abs(collar[0].a[2] - sk.j.chest[2]) < 0.12 && collar[0].a[2] < sk.j.head[2], 'the collar sits at the base of the neck');
    for (const c of cuffs) {      // short sleeves end above the elbow; a keeper's long ones at the wrist
      if (role === 'GK') assert.ok(c.a[2] < sk.j.elL[2] + 0.02 && c.a[2] > sk.j.handL[2] - 0.05, 'a keeper\'s cuff is at the wrist: ' + c.a[2].toFixed(2));
      else assert.ok(c.a[2] < sk.j.shL[2] + 0.02 && c.a[2] > sk.j.elL[2] - 0.05, 'a cuff is on the upper arm: ' + c.a[2].toFixed(2));
    }
    for (const t of tops) assert.ok(t.a[2] < sk.j.kneeL[2] + 0.02 && t.b[2] > sk.j.footL[2] + 0.15, 'a sock top is just under the knee: ' + t.a[2].toFixed(2));
  }
});

test('one player only: the camera leans from the ball towards the man I play and stands back, so that both stay in the picture', () => {
  need();
  const on = G.lockFocus(10, 5, 10, 5); near(on.x, 10, 1e-9); near(on.y, 5, 1e-9); assert.equal(on.zoom, 1, 'with the ball at his feet it is the usual picture');
  const near10 = G.lockFocus(0, 0, 10, 0); assert.equal(near10.zoom, 1, 'and close to it nothing stands back');
  const f = G.lockFocus(0, 0, 40, 0); assert.ok(f.x > 8 && f.x <= 13, 'it leans his way, but stays nearer the ball: ' + f.x); assert.ok(f.zoom < 0.95 && f.zoom >= 0.8, String(f.zoom));
  const far = G.lockFocus(-40, 0, 45, 30); assert.ok(far.x <= -27, 'the ball is never left behind: ' + far.x); assert.ok(far.zoom >= 0.8, 'nor does the picture shrink for ever'); assert.ok(Math.abs(far.y) <= 6);
  const A = 16 / 9, onScreen = q => q[0] > 20 && q[0] < 1260 && q[1] > 0 && q[1] < 720;
  for (const [bx, px] of [[0, 40], [-20, 20], [10, -30], [30, -8], [-5, 40]]) {      // forty metres and more apart along the pitch, both are on a 16:9 screen
    const g = G.lockFocus(bx, 0, px, 0), vp = G.viewProj(G.tvShot(g.x, g.y, g.zoom, A), A);
    assert.ok(onScreen(G.project(vp, 1280, 720, bx, 0, 0)), 'the ball at ' + bx); assert.ok(onScreen(G.project(vp, 1280, 720, px, 0, 1)), 'the man at ' + px + ' with the ball at ' + bx);
  }
  const usual = G.viewProj(G.tvShot(0, 0, 1, A), A); assert.ok(G.project(usual, 1280, 720, 40, 0, 1)[0] > 1280, 'which the usual picture would not manage');
});

/* ---------------------------------------------------------------- the people round the pitch who are not playing */
const C3 = Sim.C, HX3 = C3.HX, HY3 = C3.HY;
const kindsOf = cast => cast.reduce((o, c) => { o[c.kind] = (o[c.kind] || 0) + 1; return o; }, {});
test('round the pitch: two benches of seven with a coach each, a fourth official, photographers behind the goals, stewards, a ball crew and men warming up', () => {
  need(); const cast = G.cast();
  assert.deepEqual(kindsOf(cast), { sub: 14, coach: 2, fourth: 1, photo: 16, steward: 16, crew: 6, warm: 4 });
  assert.deepEqual(G.cast().map(c => [c.kind, c.x, c.y, c.face, c.look]), cast.map(c => [c.kind, c.x, c.y, c.face, c.look]), 'the same people in the same places every time');
  for (const c of cast) {
    assert.ok(Math.abs(c.x) > HX3 + 1.8 || Math.abs(c.y) > HY3 + 1.8, c.kind + ' stands on the pitch or on the line: ' + c.x + ', ' + c.y);
    assert.ok(Math.abs(c.x) < HX3 + 9.4 && Math.abs(c.y) < HY3 + 7.9, c.kind + ' stands in a stand: ' + c.x + ', ' + c.y);
    if (Math.abs(c.x) > HX3) assert.ok(Math.abs(c.y) > C3.GOAL_HALF + 3 || Math.abs(c.x) > HX3 + 8, c.kind + ' is behind the net: ' + c.y);
    assert.ok(c.side === 0 || c.side === 1 || c.side === -1); assert.ok(Number.isInteger(c.look) && c.look >= 0);
  }
  for (const side of [0, 1]) {      // each bench is its own team's, in its own half of the far touchline: the home side's on the left
    const subs = cast.filter(c => c.kind === 'sub' && c.side === side), coach = cast.find(c => c.kind === 'coach' && c.side === side), sign = side ? 1 : -1;
    assert.equal(subs.length, 7); for (const s of subs) { assert.ok(s.x * sign > 8 && s.x * sign < 19, 'in the dugout: ' + s.x); assert.ok(s.y > HY3 + 3 && s.y < HY3 + 4.4); near(Math.sin(s.face), -1, 0.01, 'he faces the pitch'); }
    assert.equal(new Set(subs.map(s => Math.round(s.x * 10))).size, 7, 'each on a seat of his own');
    assert.ok(coach.y < subs[0].y - 1 && coach.y > HY3 + 2, 'the coach stands in front of his bench, clear of the assistant referee\'s line'); assert.ok(coach.x * sign > 8 && coach.x * sign < 19);
  }
  for (const s of cast.filter(c => c.kind === 'steward')) { const out = Math.abs(s.x) > HX3 + 5 ? [Math.sign(s.x), 0] : [0, Math.sign(s.y)]; assert.ok(Math.cos(s.face) * out[0] + Math.sin(s.face) * out[1] > 0.9, 'a steward watches the stand, not the match'); }
  for (const p of cast.filter(c => c.kind === 'photo')) { assert.ok(Math.abs(p.x) > HX3 + 2.5, 'photographers sit behind the goal lines'); assert.ok(Math.cos(p.face) * -Math.sign(p.x) > 0.5, 'and point their cameras at the pitch'); }
  const far = cast.filter(c => c.y > HY3 + 1.8 && Math.abs(c.x) <= HX3 + 1.8); for (const c of far) assert.ok(c.y >= HY3 + 2.2, 'the far assistant runs along ' + (HY3 + 1) + ': ' + c.kind + ' is in his way at ' + c.y);
});

test('what each of them is doing: sitting, kneeling with a camera, standing with folded arms; and a goal gets one bench on its feet', () => {
  need(); const cast = G.cast(), quiet = G.sideline(cast, 12, { goal: -1 }), byKind = (l, k, side) => l.filter(f => f.c.kind === k && (side === undefined || f.c.side === side));
  assert.equal(quiet.length, cast.length); for (const f of quiet) { assert.ok(f.p && typeof f.p.x === 'number' && typeof f.p.face === 'number' && typeof f.kit === 'string', f.c.kind); assert.equal(f.p.state, 'run'); }
  assert.ok(byKind(quiet, 'sub').every(f => f.p.act === 'sit')); assert.ok(byKind(quiet, 'photo').every(f => f.p.act === 'snap')); assert.ok(byKind(quiet, 'steward').every(f => f.p.act === 'wait')); assert.ok(byKind(quiet, 'coach').every(f => f.p.act === 'fold' || f.p.act === null));
  assert.deepEqual([...new Set(quiet.map(f => f.kit))].sort(), ['bib0', 'bib1', 'coach0', 'coach1', 'crew', 'press', 'ref', 'steward']);
  const goal = G.sideline(cast, 12, { goal: 0, t: 1.2 });
  assert.ok(byKind(goal, 'sub', 0).every(f => f.p.act === 'cheer'), 'the scorers\' bench is up'); assert.ok(byKind(goal, 'coach', 0).every(f => f.p.act === 'cheer')); assert.ok(byKind(goal, 'warm', 0).every(f => f.p.act === 'cheer'));
  assert.ok(byKind(goal, 'sub', 1).every(f => f.p.act === 'sit'), 'the other bench stays where it is'); assert.ok(byKind(goal, 'coach', 1).every(f => f.p.act === 'sad')); assert.ok(byKind(goal, 'steward').every(f => f.p.act === 'wait'), 'a steward does not turn round');
  // the men warming up jog up and down their own stretch of the touchline and never come on
  const at = t => byKind(G.sideline(cast, t, { goal: -1 }), 'warm').map(f => [f.p.x, f.p.y, f.p.face, f.p.anim]);
  const a = at(20), b = at(21); let moved = 0;
  for (let i = 0; i < a.length; i++) { const d = Math.hypot(b[i][0] - a[i][0], b[i][1] - a[i][1]); assert.ok(d < 3.6, 'nobody sprints: ' + d); if (d > 1) moved++; assert.notEqual(a[i][3], b[i][3], 'his legs go round'); }
  assert.ok(moved >= 3, 'they are on the move: ' + moved);
  for (let t = 0; t < 120; t += 0.7) for (const w of at(t)) { assert.ok(Math.abs(w[1]) >= HY3 + 2.2 && Math.abs(w[1]) < HY3 + 4.3, 'in his lane: ' + w[1]); assert.ok(Math.abs(w[0]) > 19 && Math.abs(w[0]) < HX3 - 2, 'between the bench and the corner: ' + w[0]); }
});

test('a seated man is folded at the hips and knees, a photographer is down on his knees with his hands at his face', () => {
  need(); const up = G.skeleton(man({}), false).j, sat = G.skeleton(man({ act: 'sit' }), false).j, snap = G.skeleton(man({ act: 'snap' }), false).j;
  near(sat.pelvis[2], 0.52, 0.06, 'on a seat'); assert.ok(sat.head[2] < up.head[2] - 0.3, 'so his head is lower'); assert.ok(sat.kneeL[0] > sat.hipL[0] + 0.28 && Math.abs(sat.kneeL[2] - sat.hipL[2]) < 0.2, 'thighs out in front'); assert.ok(sat.footL[2] < 0.15 && sat.footR[2] < 0.15, 'feet on the ground');
  near(len(sat.hipL, sat.kneeL), 0.44, 0.02); near(len(sat.kneeL, sat.footL), 0.42, 0.02); assert.ok(sat.handL[2] < sat.shL[2] - 0.3, 'hands on his knees');
  assert.ok(snap.pelvis[2] < 0.6, 'down low'); assert.ok(Math.abs(snap.handL[2] - snap.head[2]) < 0.16 && snap.handL[0] > snap.head[0] + 0.05, 'hands up in front of his face'); assert.ok(len(snap.handL, snap.handR) < 0.3, 'and together');
  const fold = G.skeleton(man({ act: 'fold' }), false).j; assert.ok(fold.handL[1] * fold.handR[1] < 0 && Math.abs(fold.handL[2] - fold.shL[2]) < 0.35 && fold.handL[0] > 0.1, 'folded arms cross in front of the chest');
});

test('a figure for the touchline is drawn from a dozen shapes, with long sleeves and trousers where his clothes are long', () => {
  need(); const m0 = man({ act: 'fold' }), sk = G.skeleton(m0, false), suit = { shirt: '#1c2233', trim: '#1c2233', shorts: '#1c2233', socks: '#1c2233', pattern: 'plain', long: true }, bib = { shirt: '#c8f03c', trim: '#c8f03c', shorts: '#16284f', socks: '#f4cf1f', pattern: 'plain' };
  const lite = G.partsLite(sk, m0, suit), full = G.parts(sk, m0, bib, -1);
  assert.ok(lite.length <= 13 && lite.length >= 10, String(lite.length)); assert.ok(lite.length < full.length - 6);
  for (const kind of ['torso', 'head', 'hair', 'thigh', 'shin', 'upper', 'fore']) assert.ok(lite.some(q => q.kind === kind), kind);
  const skin = lite.find(q => q.kind === 'head').col; for (const q of lite.filter(q => ['thigh', 'shin', 'upper', 'fore'].includes(q.kind))) assert.ok(q.col2 !== skin && (q.split >= 1 || q.col !== skin), 'a man in a suit shows no bare arm or leg: ' + q.kind);
  const short = G.partsLite(sk, m0, bib); assert.ok(short.some(q => q.kind === 'thigh' && q.col === skin && q.split < 1), 'in shorts the knees are bare'); assert.ok(short.every(q => q.num === -1), 'nobody on the touchline has a number');
  const cam = G.partsLite(G.skeleton(man({ act: 'snap' }), false), Object.assign(man({ act: 'snap' }), { cam: true }), suit); assert.ok(cam.some(q => q.kind === 'camera'), 'a photographer has his camera');
});
