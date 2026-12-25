/* Floodlight Cup: the same match drawn in real 3D with WebGL 2, and nothing but the browser.
   The pitch is painted by a shader (grass, mowing and every line worked out per pixel), the stands are raked tiers of the
   crowd picture, and each player is a jointed figure of rounded limbs posed from what the match says he is doing. Four
   floodlights light him and throw four shadows. Names, arrows and the radar are still drawn in 2D on a clear canvas on top,
   by the same code as the classic picture: this class only tells that code where things are on the screen.
   The first half of this file is plain arithmetic (cameras, limbs, poses) so that it can be tested without a browser. */
(function (root) {
'use strict';
var S = root.Sim, C = S.C, HX = C.HX, HY = C.HY, GH = C.GOAL_HALF, GZ = C.GOAL_H;
var Base = root.Renderer;
var SKIN = ['#f3cfae', '#e6b48a', '#cf9567', '#a9744a', '#7d5233', '#573823'];
var HAIR = ['#17120f', '#34231a', '#5f3d22', '#a97c42', '#d8bd77', '#7d828c', '#0d0d0f'];
var BOOTS = ['#0d0f16', '#0d0f16', '#f2f4fb', '#0d0f16', '#ffbe3b', '#ff5a4d', '#0d0f16', '#49d0a0', '#f2f4fb'];
var BOOT_PICK = ['#0d0f16', '#f2f4fb', '#ffbe3b', '#ff5a4d', '#49d0a0'];      // the boots a player of my own can be given
/* A player's hair and boots: his own if he was given some, otherwise the ones that fall to his place in the side. */
function hairOf(p) { return HAIR[(p.hair >= 0 ? p.hair : (p.look || 0) * 7 + (p.id || 0)) % HAIR.length]; }
function bootsOf(p) { return p.boots >= 0 ? BOOT_PICK[p.boots % BOOT_PICK.length] : BOOTS[((p.look || 0) + (p.id || 0)) % BOOTS.length]; }
var LIGHTS = [[-(HX + 26), HY + 27, 40], [HX + 26, HY + 27, 40], [-(HX + 26), -(HY + 27), 40], [HX + 26, -(HY + 27), 40]];
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function hyp(x, y, z) { return Math.sqrt(x * x + y * y + (z || 0) * (z || 0)); }

/* ------------------------------------------------------------------ cameras
   4 by 4 matrices in the order WebGL wants them. The world has x along the pitch, y across it and z up. */
function persp(fovy, aspect, near, far) { var f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far); return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]; }
function look(e, t) {
  var zx = e[0] - t[0], zy = e[1] - t[1], zz = e[2] - t[2], l = 1 / hyp(zx, zy, zz); zx *= l; zy *= l; zz *= l;
  var xx = -zy, xy = zx, xl = 1 / (hyp(xx, xy) || 1); xx *= xl; xy *= xl;      // right = up x back, with up straight up
  var yx = -zz * xy, yy = zz * xx, yz = zx * xy - zy * xx;
  return [xx, yx, zx, 0, xy, yy, zy, 0, 0, yz, zz, 0, -(xx * e[0] + xy * e[1]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1];
}
function mul(a, b) {
  var o = new Float32Array(16);
  for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
}
/* A shot is where the camera stands (eye), what it looks at (tgt) and how wide it sees (fov, up and down, in radians). */
function viewProj(s, aspect) { var p = persp(s.fov, aspect, 1, 460), v = look(s.eye, s.tgt), m = mul(p, v); m.k = p[5]; m.view = v; m.proj = p; return m; }
/* Where a point lands on a W by H screen: [x, y, pixels to a metre there]. The third number is 0 for a point behind the camera. */
function project(vp, W, H, x, y, z) {
  var w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15]; if (w < 0.3) return [-1e5, -1e5, 0];
  return [((vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / w * 0.5 + 0.5) * W, (0.5 - (vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / w * 0.5) * H, H * 0.5 * vp.k / w];
}
/* One player only: what the camera follows. It stays with the ball but leans towards the man I play, and stands back as the two
   move apart, so that I can see where I am for as long as that is possible. (bx, by) the ball, (px, py) my man. */
function lockFocus(bx, by, px, py) {
  var dx = px - bx, dy = py - by, d = Math.sqrt(dx * dx + dy * dy);
  return { x: bx + clamp(dx * 0.42, -13, 13), y: by + clamp(dy * 0.3, -6, 6), zoom: 1 - clamp((d - 14) / 130, 0, 0.2) };
}
/* The TV camera: high in the near stand, sliding along with play and turning a little toward it. (fx, fy) is what it follows. */
function tvShot(fx, fy, zoom, aspect) {
  var th = 0.44 / zoom, tv = Math.min(th / aspect, 0.42 / Math.sqrt(zoom)), tx = clamp(fx, -(HX - 10), HX - 10);
  return { eye: [tx * 0.82, -(HY + 32) + fy * 0.3, 26], tgt: [tx, fy * 0.55 - 6, 0], fov: 2 * Math.atan(tv) };
}
/* Behind the ball for a penalty or a free kick, on the line from the middle of the goal through the ball. */
function behindShot(bh, aspect) {
  var g = bh.ux >= 0 ? 1 : -1, gx = g * HX, dx = bh.x - gx, dy = bh.y, l = hyp(dx, dy) || 1, pen = bh.type === 'penalty', back = pen ? 9.5 : 11;
  return { eye: [bh.x + dx / l * back, bh.y + dy / l * back, pen ? 3 : 3.6], tgt: [gx, bh.y * 0.12, 1.3], fov: 2 * Math.atan(Math.max(0.36, 0.26 / aspect)) };
}
/* A replay is watched from the touchline, low and close. */
function replayShot(bx, by, aspect) {
  var tx = clamp(bx, -(HX - 4), HX - 4);
  return { eye: [tx * 0.8 + (bx > 0 ? -9 : 9), -(HY + 11), 4.6], tgt: [tx, by * 0.8, 1.1], fov: 2 * Math.atan(Math.min(0.3 / aspect * 1.6, 0.34)) };
}
/* A scorer celebrating: low and close on the near side of him, set a little toward the middle so the end he scored at is behind him. */
function heroShot(h, aspect) {
  var side = h.x > 0 ? -1 : 1, vx = h.vx || 0, vy = h.vy || 0;
  return { eye: [h.x + side * 3.2 + vx * 0.12, h.y - 11 + vy * 0.12, 2.4], tgt: [h.x + vx * 0.12, h.y + vy * 0.12, 1.15], fov: 2 * Math.atan(Math.min(0.36 / aspect, 0.26)) };
}

/* ------------------------------------------------------------------ bodies */
var B = { hip: 0.9, thigh: 0.44, shin: 0.42, ankle: 0.07, spine: 0.54, sh: 0.19, hipW: 0.095, upper: 0.28, fore: 0.26, neck: 0.1, headR: 0.115 };
/* The middle joint of a limb from a to c with bones l1 and l2 long, bent toward pole. Gives [joint, end]: the end is c itself,
   or c pulled in along the same line when it is out of reach. */
function ik(a, c, l1, l2, pole) {
  var dx = c[0] - a[0], dy = c[1] - a[1], dz = c[2] - a[2], d = hyp(dx, dy, dz) || 1e-6, max = (l1 + l2) * 0.999, min = Math.abs(l1 - l2) + 0.02, r = clamp(d, min, max);
  var ux = dx / d, uy = dy / d, uz = dz / d, along = (l1 * l1 - l2 * l2 + r * r) / (2 * r), h = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  var pd = pole[0] * ux + pole[1] * uy + pole[2] * uz, px = pole[0] - ux * pd, py = pole[1] - uy * pd, pz = pole[2] - uz * pd, pl = hyp(px, py, pz);
  if (pl < 1e-5) { px = -uy; py = ux; pz = 0; pl = hyp(px, py) || 1; if (pl === 1 && !px && !py) px = 1; }
  px /= pl; py /= pl; pz /= pl;
  return [[a[0] + ux * along + px * h, a[1] + uy * along + py * h, a[2] + uz * along + pz * h], [a[0] + ux * r, a[1] + uy * r, a[2] + uz * r]];
}
/* What the body is doing besides running, in the player's own terms: f metres forward, r to his right, u up.
   legs: each foot from where it would stand; arms: each hand from its shoulder; pitch: how far the chest leans forward;
   sway: sideways; flip: turned over backwards by this angle; lift: off the ground. */
function pose3(p) {
  var q = { lift: 0, hip: B.hip, pitch: 0, sway: 0, flip: 0, still: false, kneel: false, legs: [null, null], arms: [null, null], nod: 0 }, t = p.actT || 0, k, a, s, u, w, out;
  if (p.sign === 'card' || p.sign === 'red') { q.still = true; q.arms = [null, [0.04, 0.03, 0.53]]; }      // a referee: the card straight up in his right hand
  else if (p.sign === 'adv') { var ax = Math.cos(p.face), ay = Math.sin(p.face), af = (p.ux || 0) * ax + (p.uy || 0) * ay, ar = (p.ux || 0) * ay - (p.uy || 0) * ax; q.arms = [[0.48 * af + 0.1 * ar, 0.48 * ar - 0.1 * af - 0.1, 0.06], [0.48 * af - 0.1 * ar, 0.48 * ar + 0.1 * af + 0.1, 0.06]]; }      // advantage: both arms out along the way play is going
  else if (p.sign === 'flag') q.arms = [null, [0.03, 0.02, 0.53]];      // an assistant: the flag straight up
  else if (p.sign === 'point') {      // an arm held out level toward (ux, uy), with whichever arm is on that side
    var fx = Math.cos(p.face), fy = Math.sin(p.face), pf = (p.ux || 0) * fx + (p.uy || 0) * fy, pr = (p.ux || 0) * fy - (p.uy || 0) * fx;
    q.arms[pr >= 0 ? 1 : 0] = [0.5 * pf, 0.5 * pr, 0.03];
  }
  else if (p.act === 'knees') { a = 0.03 * Math.sin(t * 20); q.hip = 0.451; q.kneel = true; q.still = true; q.pitch = -0.14; q.arms = [[0.05, -0.48, 0.3 + a], [0.05, 0.48, 0.3 - a]]; }
  else if (p.act === 'pump') { k = Math.abs(Math.sin(t * 5.6)); q.lift = 0.42 * k; q.still = true; q.legs = [[-0.12 * k, 0, 0.12 * k], [0.16 * k, 0, 0.24 * k]]; q.arms = [[0.05, -0.2, -0.3], [0.12, 0.1, 0.5]]; }
  else if (p.act === 'flip') { k = Math.min(1, t / 0.95); a = 4 * k * (1 - k); q.lift = 1.05 * a; q.flip = 6.2832 * k * k * (3 - 2 * k); q.still = true; q.legs = [[0.16 * a, 0, 0.36 * a], [0.24 * a, 0, 0.36 * a]]; q.arms = [[0.1, -0.24, 0.26 + 0.2 * a], [0.1, 0.24, 0.26 + 0.2 * a]]; }
  else if (p.act === 'plane') { a = 0.24 * Math.sin(t * 3.4); q.sway = a * 0.4; q.arms = [[0, -0.52, a * 0.5], [0, 0.52, -a * 0.5]]; }
  else if (p.act === 'cheer') { k = Math.abs(Math.sin(t * 6 + (p.id || 0))); q.lift = 0.16 * k; q.arms = [[0.05, -0.15, 0.48 + 0.04 * k], [0.05, 0.15, 0.48 + 0.04 * k]]; }
  else if (p.act === 'sad') { q.nod = 0.06; q.arms = [[0.16, 0.1, 0.2], [0.16, -0.1, 0.2]]; }
  else if (p.act === 'sit') { q.hip = 0.5; q.still = true; q.legs = [[0.4, 0, 0], [0.4, 0, 0]]; q.arms = [[0.3, 0.04, -0.45], [0.3, -0.04, -0.45]]; }      // on a bench: thighs out in front, hands on his knees
  else if (p.act === 'snap') { q.hip = 0.451; q.kneel = true; q.still = true; q.pitch = 0.1; q.arms = [[0.18, 0.14, 0.2], [0.18, -0.14, 0.2]]; }      // a photographer: down on his knees, the camera at his eye
  else if (p.act === 'fold') { q.still = true; q.arms = [[0.17, 0.26, -0.22], [0.19, -0.26, -0.25]]; }      // arms folded across the chest
  else if (p.act === 'wait') { q.still = true; q.arms = [[-0.14, 0.14, -0.44], [-0.14, -0.14, -0.44]]; }      // hands behind his back
  else if (p.kickT > 0) { k = 1 - p.kickT / 0.3; a = Math.sin(Math.min(1, k * 1.15) * Math.PI); q.pitch = -0.07 * a; q.legs = [null, [0.18 + 0.52 * a, 0, 0.42 * a]]; q.arms = [[0, -0.4, -0.12 + 0.2 * a], [-0.05, 0.38, -0.2]]; }
  else if (p.charging) { k = Math.min(1, 0.4 + (p.charge || 0) * 1.4); q.legs = [null, [-0.42 * k, 0, 0.3 * k]]; q.arms = [[0.08, -0.36, -0.08], [-0.05, 0.34, -0.16]]; }
  else if (p.skill) {
    k = Math.min(1, p.skill.t / p.skill.dur); a = Math.sin(Math.PI * k); s = p.skill.side || 1; out = [[0.05, -0.4, -0.12 + 0.06 * a], [0.05, 0.4, -0.12 + 0.06 * a]]; q.arms = out;
    if (p.skill.type === 'step') { u = (k * 2) % 1; w = Math.sin(u * Math.PI); var leg = [0.42 * w + 0.1, -0.36 * Math.cos(u * Math.PI) * (k < 0.5 ? 1 : -1), 0.2 * w]; q.sway = 0.05 * Math.sin(k * 6.28); q.legs = k < 0.5 ? [null, leg] : [leg, null]; }
    else if (p.skill.type === 'side') { q.sway = -s * 0.1 * a; q.legs = [[0.05, -s * 0.32 * a, 0.02], [0.12, s * 0.24 * a, 0.1 * a]]; }
    else if (p.skill.type === 'back') q.legs = [null, [0.45 - 0.7 * k, 0, 0.16 * a]];
    else if (p.skill.type === 'spin') q.legs = [null, [0.36 * a, 0, 0.18 * a]];
    else if (p.skill.type === 'flick') { a = Math.sin(Math.min(1, k * 2.2) * Math.PI); q.legs = [null, [-0.3 * a, 0, 0.56 * a]]; }
    else if (p.skill.type === 'wind') { a = Math.min(1, k * 1.6); q.pitch = -0.1 * a; q.legs = [[0.14 * a, 0, 0], [-0.6 * a, 0, 0.44 * a]]; q.arms = [[0.05, -0.44, 0.1 * a], [-0.05, 0.38, -0.2]]; }
    else if (p.skill.type === 'fake') q.legs = [null, [-0.5 * a, 0, 0.36 * a]];
  }
  return q;
}
/* Every joint of a player, in the world. held: he is a keeper with the ball in his hands. */
function skeleton(p, held) {
  var fx = Math.cos(p.face), fy = Math.sin(p.face), F = [fx, fy, 0], R = [fy, -fx, 0], j = {}, L = {}, s, i, n, sd, lift = 0;
  var W = function (v) { return [p.x + F[0] * v[0] + R[0] * v[1], p.y + F[1] * v[0] + R[1] * v[1], v[2] + lift]; };      // his own terms to the world
  var limb = function (a, c, l1, l2, pole, mid, end) { var r = ik(a, c, l1, l2, pole); L[mid] = r[0]; L[end] = r[1]; };
  var toe = [0.17, 0, -0.035];
  if (p.state === 'dive') {      // stretched across the goal: the body is built straight in the world, toward the side he dives
    var dd = p.diveDir < 0 ? -1 : 1, T = Math.min(1, (p.stateT || 0) * 3), D = [0, dd, 0], A = [0, dd * 0.972, 0.233], Wd = [-(A[1] * F[2] - A[2] * F[1]), -(A[2] * F[0] - A[0] * F[2]), -(A[0] * F[1] - A[1] * F[0])];
    var wl = hyp(Wd[0], Wd[1], Wd[2]) || 1; Wd = [Wd[0] / wl, Wd[1] / wl, Wd[2] / wl];
    var at = function (base, d, u, f) { return [base[0] + D[0] * d + F[0] * (f || 0), base[1] + D[1] * d + F[1] * (f || 0), base[2] + u]; };
    var pel = [p.x, p.y + dd * 0.25 * T, 0.55 + 0.33 * T], ch = at(pel, 0.5, 0.12, 0.05);
    j.pelvis = pel; j.chest = ch; j.neck = at(ch, 0.1, 0.02); j.head = at(ch, 0.2, 0.04);
    for (s = -1; s <= 1; s += 2) {
      sd = s < 0 ? 'L' : 'R'; var hp = [pel[0] + Wd[0] * s * B.hipW, pel[1] + Wd[1] * s * B.hipW, pel[2] + Wd[2] * s * B.hipW], sh = [ch[0] + Wd[0] * s * B.sh, ch[1] + Wd[1] * s * B.sh, ch[2] + Wd[2] * s * B.sh];
      var ft = s < 0 ? at(pel, -0.72, -0.2) : at(pel, -0.6, -0.4, 0.1), hd = at(sh, 0.5, 0.1 + s * 0.04, 0.06), r1 = ik(hp, ft, B.thigh, B.shin, [F[0], F[1], 0.3]), r2 = ik(sh, hd, B.upper, B.fore, [-F[0], -F[1], 0.4]);
      j['hip' + sd] = hp; j['knee' + sd] = r1[0]; j['foot' + sd] = r1[1]; j['toe' + sd] = at(r1[1], -0.15, -0.04); j['sh' + sd] = sh; j['el' + sd] = r2[0]; j['hand' + sd] = r2[1];
    }
    return { j: j, F: F, R: R, up: A };
  }
  if (p.state === 'down' || p.state === 'slide') {      // on the grass: feet toward where he was going
    var sl = p.state === 'slide';
    L.pelvis = [0, 0, sl ? 0.22 : 0.14]; L.chest = sl ? [-0.33, 0, 0.64] : [-0.52, 0, 0.18]; L.neck = sl ? [-0.37, 0, 0.73] : [-0.62, 0, 0.19]; L.head = sl ? [-0.41, 0, 0.84] : [-0.72, 0, 0.2];
    for (s = -1; s <= 1; s += 2) {
      sd = s < 0 ? 'L' : 'R'; L['hip' + sd] = [0, s * B.hipW, L.pelvis[2]]; L['sh' + sd] = [L.chest[0], s * B.sh, L.chest[2] - 0.03];
      var foot = sl ? (s > 0 ? [0.84, 0.1, 0.09] : [0.52, -0.16, 0.07]) : [0.8, s * 0.16, 0.08];
      limb(L['hip' + sd], foot, B.thigh, B.shin, [0.2, 0, 1], 'knee' + sd, 'foot' + sd); L['toe' + sd] = [L['foot' + sd][0] + 0.05, L['foot' + sd][1], L['foot' + sd][2] + 0.14];
      var hand = sl ? (s > 0 ? [L.chest[0] - 0.15, 0.48, 0.24] : [L.chest[0] + 0.22, -0.42, 0.62]) : [L.chest[0] + 0.04, s * 0.62, 0.07];
      limb(L['sh' + sd], hand, B.upper, B.fore, [-0.6, s * 0.3, 0.8], 'el' + sd, 'hand' + sd);
    }
    for (n in L) j[n] = W(L[n]);
    return { j: j, F: F, R: R, up: [-F[0] * 0.9, -F[1] * 0.9, 0.4] };
  }
  var q = pose3(p), v = hyp(p.vx || 0, p.vy || 0), run = q.still ? 0 : Math.min(1, v / 5.5), ph = p.anim || 0;
  var hipU = q.hip - 0.035 * run + 0.02 * run * Math.cos(2 * ph), lean = q.pitch + 0.11 * run;
  L.pelvis = [0, 0, hipU + 0.03]; L.chest = [lean, q.sway, hipU + B.spine]; L.neck = [lean * 1.12, q.sway * 1.1, hipU + B.spine + B.neck]; L.head = [lean * 1.2 + 0.02, q.sway * 1.15, hipU + B.spine + B.neck + B.headR - 0.02 - q.nod];
  for (s = -1; s <= 1; s += 2) {
    i = s < 0 ? 0 : 1; sd = s < 0 ? 'L' : 'R';
    var hip = [0, s * B.hipW, hipU], sw = Math.sin(ph) * s * run, lg = q.legs[i], f2;
    if (q.kneel) { L['hip' + sd] = hip; L['knee' + sd] = [0.22, s * 0.11, 0.07]; L['foot' + sd] = [-0.2, s * 0.11, 0.07]; L['toe' + sd] = [-0.36, s * 0.11, 0.04]; }
    else {
      f2 = lg ? [lg[0], s * B.hipW + lg[1], B.ankle + lg[2]] : [0.42 * sw, s * B.hipW, B.ankle + Math.max(0, Math.cos(ph) * s) * 0.26 * run];
      L['hip' + sd] = hip; limb(hip, f2, B.thigh, B.shin, [1, 0, 0.15], 'knee' + sd, 'foot' + sd);
      var ff = L['foot' + sd]; L['toe' + sd] = [ff[0] + toe[0], ff[1], Math.max(0.03, ff[2] + toe[2] - (ff[2] > 0.2 ? 0.05 : 0))];
    }
    var sh = [L.chest[0], q.sway + s * B.sh, L.chest[2] - 0.03], ar = q.arms[i], hand;
    if (held) hand = [sh[0] + 0.3, s * 0.11, sh[2] - 0.2];
    else if (ar) hand = [sh[0] + ar[0], sh[1] + ar[1], sh[2] + ar[2]];
    else hand = [sh[0] + 0.04 - 0.3 * sw + 0.1 * run, sh[1] + s * 0.05, sh[2] - 0.5 + (0.1 + 0.12 * run) * Math.abs(sw) + 0.08 * run];
    L['sh' + sd] = sh; limb(sh, hand, B.upper, B.fore, [-1, s * 0.5, -0.25], 'el' + sd, 'hand' + sd);
  }
  if (q.flip) { var cf = Math.cos(q.flip), sf = Math.sin(q.flip); for (n in L) { var du = L[n][2] - 0.95, f0 = L[n][0]; L[n] = [f0 * cf - du * sf, L[n][1], 0.95 + f0 * sf + du * cf]; } }
  lift = q.lift;
  for (n in L) j[n] = W(L[n]);
  var up = [j.chest[0] - j.pelvis[0], j.chest[1] - j.pelvis[1], j.chest[2] - j.pelvis[2]];
  return { j: j, F: F, R: R, up: up };
}
var PATTERN = { plain: 0, stripes: 1, hoops: 2, halves: 3, sash: 4 };
function apart(a, b) { var d = 0, i; for (i = 1; i < 6; i += 2) { var x = parseInt(a.substr(i, 2), 16) - parseInt(b.substr(i, 2), 16); d += x * x; } return Math.sqrt(d); }
/* The colour a kit is trimmed in on a garment of colour base: the first of the candidates that stands out from it, else near-black or near-white. */
function trimFor(base, cands) {
  for (var i = 0; i < cands.length; i++) if (cands[i] && apart(cands[i], base) > 90) return cands[i];
  return apart(base, '#15161c') > 200 ? '#15161c' : '#f1f3f8';
}
/* The shapes that make up one player: each a rounded limb from a to b, r0 thick at a and r1 at b. kind says what it is;
   pattern and num are for the shirt; col2 with split: the limb is col2 for that share of its length from a (a sleeve, the leg of the shorts). */
function parts(sk, p, kit, cell) {
  var j = sk.j, gk = p.role === 'GK', shirt = gk ? kit.gk : kit.shirt, shorts = gk ? '#15161c' : kit.shorts, socks = gk ? kit.gk : kit.socks, sleeve = gk ? shirt : kit.sleeve || shirt;
  var skin = SKIN[(p.look || 0) % SKIN.length], hair = hairOf(p), boots = p.team === 2 ? '#15161c' : bootsOf(p), out = [], s, sd;
  var edge = gk ? trimFor(shirt, []) : trimFor(shirt, [kit.trim, kit.shorts]), sockEdge = gk ? trimFor(socks, []) : trimFor(socks, [kit.trim, kit.shorts, kit.shirt]);      // collar and cuffs; sock tops
  var add = function (kind, a, b, r0, r1, col, o) { var q = { kind: kind, a: a, b: b, r0: r0, r1: r1, col: col, col2: col, pattern: 0, num: -1, split: 0, flat: 1, ref: sk.R }; if (o) for (var k in o) q[k] = o[k]; out.push(q); };
  var mid = function (a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
  add('shorts', mid(j.pelvis, j.chest, -0.22), mid(j.pelvis, j.chest, 0.16), 0.15, 0.145, shorts, { flat: 0.68 });
  add('torso', mid(j.pelvis, j.chest, 0.12), mid(j.pelvis, j.chest, 0.93), 0.138, 0.168, shirt, { flat: 0.62, col2: gk ? shirt : kit.trim, pattern: gk ? 0 : PATTERN[kit.pattern] || 0, num: cell });
  add('neck', j.chest, j.neck, 0.052, 0.05, skin);
  add('collar', mid(j.chest, j.neck, 0.05), mid(j.chest, j.neck, 0.5), 0.07, 0.061, edge, { flat: 0.9 });
  add('head', j.head, j.head, B.headR, B.headR, skin, { pattern: 8 });
  add('hair', [j.head[0] - sk.F[0] * 0.012, j.head[1] - sk.F[1] * 0.012, j.head[2] + 0.014], [j.head[0] - sk.F[0] * 0.012 + sk.up[0] * 0.002, j.head[1] - sk.F[1] * 0.012 + sk.up[1] * 0.002, j.head[2] + 0.014 + sk.up[2] * 0.002], 0.119, 0.119, hair, { pattern: 7 });
  for (s = -1; s <= 1; s += 2) {
    sd = s < 0 ? 'L' : 'R';
    add('thigh', j['hip' + sd], j['knee' + sd], 0.082, 0.058, skin, { col2: shorts, split: 0.46, pattern: 6 });
    add('shin', j['knee' + sd], j['foot' + sd], 0.056, 0.043, socks);
    add('socktop', mid(j['knee' + sd], j['foot' + sd], 0.08), mid(j['knee' + sd], j['foot' + sd], 0.2), 0.0585, 0.057, sockEdge);
    add('boot', j['foot' + sd], j['toe' + sd], 0.05, 0.04, boots);
    add('upper', j['sh' + sd], j['el' + sd], 0.05, 0.041, skin, { col2: sleeve, split: gk ? 1.1 : 0.66, pattern: 6 });
    if (gk) add('cuff', mid(j['el' + sd], j['hand' + sd], 0.66), mid(j['el' + sd], j['hand' + sd], 0.8), 0.039, 0.038, edge);      // a keeper's sleeves are long: the cuff is at the wrist
    else add('cuff', mid(j['sh' + sd], j['el' + sd], 0.56), mid(j['sh' + sd], j['el' + sd], 0.68), 0.0485, 0.0475, edge);
    add('fore', j['el' + sd], j['hand' + sd], 0.038, 0.031, gk ? sleeve : skin);
    add('hand', j['hand' + sd], j['hand' + sd], gk ? 0.052 : 0.038, gk ? 0.052 : 0.038, gk ? '#f2f4fb' : skin);
  }
  if (p.team === 2) {      // an official: what he has in his right hand
    var h = j.handR, F = sk.F, R = sk.R, along = function (a, v, d) { return [a[0] + v[0] * d, a[1] + v[1] * d, a[2] + v[2] * d]; };
    if (p.sign === 'card' || p.sign === 'red') add('card', [h[0], h[1], h[2] + 0.02], [h[0], h[1], h[2] + 0.15], 0.05, 0.05, p.sign === 'red' ? '#e5342b' : '#ffd21f', { pattern: 10, flat: 0.12 });
    if (p.role === 'AR') {      // a flag on a short pole: up when he signals, otherwise pointing at the grass ahead of him with the cloth lying along it
      var up = p.sign === 'flag', dir = up ? [0, 0, 1] : [F[0] * 0.45, F[1] * 0.45, -0.893], c0 = along(h, dir, up ? 0.47 : 0.3);
      add('pole', h, along(h, dir, 0.6), 0.014, 0.012, '#e9edf7');
      add('cloth', c0, up ? along(c0, R, 0.3) : along(h, dir, 0.56), up ? 0.12 : 0.06, up ? 0.12 : 0.06, '#ffd21f', { col2: '#e5342b', split: 0.5, pattern: 6, flat: up ? 0.1 : 0.5, ref: [0, 0, 1] });
    }
  }
  return out;
}

/* The same body from a dozen shapes instead of twenty-two, for the people round the pitch: they are small in the picture and there
   are many of them. kit.long: long sleeves and trousers (a coach's suit, a steward's jacket). p.cam: he holds a camera. */
function partsLite(sk, p, kit) {
  var j = sk.j, skin = SKIN[(p.look || 0) % SKIN.length], hair = hairOf(p), long = !!kit.long, sleeve = kit.sleeve || kit.shirt, out = [], s, sd;
  var add = function (kind, a, b, r0, r1, col, o) { var q = { kind: kind, a: a, b: b, r0: r0, r1: r1, col: col, col2: col, pattern: 0, num: -1, split: 0, flat: 1, ref: sk.R }; if (o) for (var k in o) q[k] = o[k]; out.push(q); };
  var mid = function (a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
  add('shorts', mid(j.pelvis, j.chest, -0.22), mid(j.pelvis, j.chest, 0.16), 0.15, 0.145, kit.shorts, { flat: 0.68 });
  add('torso', mid(j.pelvis, j.chest, 0.12), mid(j.pelvis, j.chest, 0.97), 0.138, 0.168, kit.shirt, { flat: 0.62, col2: kit.trim, pattern: PATTERN[kit.pattern] || 0 });
  add('head', j.head, j.head, B.headR, B.headR, skin, { pattern: 8 });
  add('hair', [j.head[0] - sk.F[0] * 0.012, j.head[1] - sk.F[1] * 0.012, j.head[2] + 0.014], [j.head[0] - sk.F[0] * 0.012 + sk.up[0] * 0.002, j.head[1] - sk.F[1] * 0.012 + sk.up[1] * 0.002, j.head[2] + 0.014 + sk.up[2] * 0.002], 0.119, 0.119, hair, { pattern: 7 });
  for (s = -1; s <= 1; s += 2) {
    sd = s < 0 ? 'L' : 'R';
    if (long) { add('thigh', j['hip' + sd], j['knee' + sd], 0.082, 0.06, kit.shorts, { split: 1.1 }); add('shin', j['knee' + sd], j['foot' + sd], 0.058, 0.05, kit.shorts); add('upper', j['sh' + sd], j['el' + sd], 0.052, 0.044, sleeve, { split: 1.1 }); add('fore', j['el' + sd], j['hand' + sd], 0.042, 0.036, sleeve); }
    else { add('thigh', j['hip' + sd], j['knee' + sd], 0.082, 0.058, skin, { col2: kit.shorts, split: 0.46, pattern: 6 }); add('shin', j['knee' + sd], j['foot' + sd], 0.056, 0.046, kit.socks); add('upper', j['sh' + sd], j['el' + sd], 0.05, 0.041, skin, { col2: sleeve, split: 0.66, pattern: 6 }); add('fore', j['el' + sd], j['hand' + sd], 0.038, 0.034, skin); }
  }
  if (p.cam) { var h = mid(j.handL, j.handR, 0.5); add('camera', h, [h[0] + sk.F[0] * 0.22, h[1] + sk.F[1] * 0.22, h[2] - 0.01], 0.07, 0.055, '#10131c'); }
  return out;
}
/* Who stands, sits and kneels round the pitch, and where: the two benches on the far touchline (the home side's on the left) with a
   coach in front of each, the fourth official between them, photographers behind the goal lines, stewards with their backs to the
   match, a ball crew, and two men of each side warming up. side: 0 or 1 for a team's own people, -1 for the rest. The same every
   time: who they are does not depend on the match. */
function cast() {
  var out = [], n = 0, e, k, s, add = function (kind, side, x, y, face, o) { var c = { kind: kind, side: side, x: x, y: y, face: face, look: (n * 5 + 2) % 6, id: 40 + n, scale: 1 }; n++; if (o) for (var key in o) c[key] = o[key]; out.push(c); return c; };
  var IN = -Math.PI / 2;      // facing the pitch from the far touchline
  for (s = 0; s < 2; s++) {
    var sign = s ? 1 : -1, mid = sign * 13;
    for (k = 0; k < 7; k++) add('sub', s, mid + (k - 3) * 1.15, HY + 3.7, IN);
    add('coach', s, sign * 11.5, HY + 2.35, IN);
    add('warm', s, sign * 21, HY + 2.6, 0, { phase: s ? 0.25 : 0 }); add('warm', s, sign * 21, HY + 3.0, 0, { phase: s ? 0.75 : 0.5 });
  }
  add('fourth', -1, 0, HY + 2.6, IN);
  for (e = -1; e <= 1; e += 2) for (s = -1; s <= 1; s += 2) for (k = 0; k < 4; k++) add('photo', -1, e * (HX + 3.3 + (k % 2) * 0.55), s * (10.5 + k * 5.2), (e > 0 ? Math.PI : 0) + s * e * 0.25);
  for (k = 0; k < 8; k++) add('steward', -1, -49 + k * 14, HY + 7.2, Math.PI / 2);
  for (e = -1; e <= 1; e += 2) for (k = 0; k < 4; k++) add('steward', -1, e * (HX + 8.6), -27 + k * 18, e > 0 ? 0 : Math.PI);
  [-47, -33, 33, 47].forEach(function (x) { add('crew', -1, x, HY + 3.75, IN, { scale: 0.84 }); });
  for (e = -1; e <= 1; e += 2) add('crew', -1, e * (HX + 2.3), 30.5, e > 0 ? Math.PI : 0, { scale: 0.84 });
  return out;
}
var KIT_OF = { sub: 'bib', warm: 'bib', coach: 'coach', fourth: 'ref', photo: 'press', steward: 'steward', crew: 'crew' }, ACT_OF = { sub: 'sit', photo: 'snap', steward: 'wait', crew: 'wait', fourth: 'wait' };
/* What each of them is doing at time t (seconds). now.goal: the side that has just scored (-1: nobody), now.t: how long ago.
   Gives, for each, { c: who, p: a figure the skeleton can pose, kit: which clothes ('bib0', 'coach1', 'steward', ...) }. */
function sideline(people, t, now) {
  var goal = now && now.goal >= 0 && !(now.t > 6) ? now.goal : -1;
  return people.map(function (c) {
    var p = { id: c.id, x: c.x, y: c.y, face: c.face, vx: 0, vy: 0, anim: 0, state: 'run', stateT: 0, act: ACT_OF[c.kind] || null, actT: t, kickT: 0, charging: false, charge: 0, skill: null, diveDir: 1, role: 'MID', look: c.look, team: c.side < 0 ? 3 : c.side, idx: 0, cam: c.kind === 'photo' };
    var mine = c.side >= 0 && goal === c.side, theirs = c.side >= 0 && goal >= 0 && goal !== c.side;
    if (c.kind === 'coach') { p.x = c.x + 1.2 * Math.sin(t * 0.21 + c.side * 2); p.act = mine ? 'cheer' : theirs ? 'sad' : Math.sin(t * 0.11 + c.side) > 0 ? 'fold' : null; }
    else if (c.kind === 'warm') {
      if (mine) p.act = 'cheer';
      else {      // up and down his stretch of the touchline, between his bench and the corner
        var span = 25, u = t * 2.6 / span + c.phase, k = u - Math.floor(u / 2) * 2, back = k > 1, sign = c.side ? 1 : -1, along = back ? 2 - k : k;
        p.x = c.x + sign * along * span; p.vx = sign * (back ? -2.6 : 2.6); p.face = p.vx > 0 ? 0 : Math.PI; p.anim = t * 2.6 * 2.5;
      }
    }
    else if (c.kind === 'sub' && mine) p.act = 'cheer';
    return { c: c, p: p, kit: KIT_OF[c.kind] + (c.side >= 0 ? c.side : '') };
  });
}
var api = { persp: persp, look: look, mul: mul, viewProj: viewProj, project: project, tvShot: tvShot, lockFocus: lockFocus, cast: cast, sideline: sideline, partsLite: partsLite, behindShot: behindShot, replayShot: replayShot, heroShot: heroShot, ik: ik, pose3: pose3, skeleton: skeleton, parts: parts, SKIN: SKIN, HAIR: HAIR, BOOT_PICK: BOOT_PICK, BODY: B, LIGHTS: LIGHTS };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.Scene3D = api;
})(typeof window !== 'undefined' ? window : globalThis);
