/* Floodlight Cup: the WebGL half of the 3D picture. render3d.js works out the cameras and the bodies; this file paints them,
   with the pitch, the stands and the lights. It is a Renderer like the classic one and can stand in for it anywhere. */
(function (root) {
'use strict';
var S = root.Sim, G = root.Scene3D, Base = root.Renderer;
if (!S || !G || !Base || typeof document === 'undefined') return;
var C = S.C, HX = C.HX, HY = C.HY, GH = C.GOAL_HALF, GZ = C.GOAL_H;
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
var f3 = function (n) { return n.toFixed(3); }, cols = {};
function rgb(h) {      // '#rrggbb' or '#rgb' to three numbers from 0 to 1; anything else comes out grey
  var c = cols[h]; if (c) return c;
  var x = String(h || ''), m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(x) || /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(x);
  c = m ? [1, 2, 3].map(function (i) { return parseInt(m[i].length < 2 ? m[i] + m[i] : m[i], 16) / 255; }) : [0.5, 0.5, 0.5];
  return (cols[h] = c);
}
var DIMS = 'const float HX=' + f3(HX) + ',HY=' + f3(HY) + ',BOXX=' + f3(C.BOX_X) + ',BOXY=' + f3(C.BOX_HY) + ',SIXX=' + f3(C.SIX_X) + ',SIXY=' + f3(GH + 5.5) + ',PEN=' + f3(C.PEN) + ',CIR=' + f3(C.CIRCLE) + ';\n';
var SEATW = 0.64, ROWS1 = 11, ROWS2 = 12, WAIST = 0.9, HEADROOM = 1.18;      // in the stands a place is 64 cm wide; eleven rows below and twelve above; a person is drawn from the waist up, with room over his head to jump into
var FIG = 1.12, BALL_R = 0.125;      // figures are drawn a little larger than life, as the classic picture draws them, so they read from the stand
var SHADOW_LIGHTS = [[-(HX + 16), HY + 22, 60], [HX + 16, HY + 22, 60], [-(HX + 16), -(HY + 22), 60], [HX + 16, -(HY + 22), 60]];

/* ------------------------------------------------------------------ shaders */
var VS_GROUND = '#version 300 es\nlayout(location=0) in vec2 aP; uniform mat4 uVP; out vec2 vP; void main(){ vP = aP; gl_Position = uVP * vec4(aP, 0., 1.); }';
var FS_GROUND = '#version 300 es\nprecision highp float;\n' + DIMS + [
  'in vec2 vP; out vec4 o; uniform vec4 uMark; uniform vec4 uMark2;',
  'float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }',
  'float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }',
  'float cov(float d, float aa){ aa = clamp(aa, 1e-4, 4.); float w = max(0.06, aa * 0.55); return (1. - smoothstep(w - aa * 0.6, w + aa * 0.6, d)) * min(1., 0.11 / aa + 0.28); }',
  'float ring(vec2 p, vec2 c, float r, vec2 dx, vec2 dy){ vec2 v = p - c; float l = length(v); vec2 n = v / max(l, 1e-4); return cov(abs(l - r), abs(dot(n, dx)) + abs(dot(n, dy))); }',
  'void main(){',
  '  vec2 p = vP, q = abs(p); float px = max(length(fwidth(p)) * 0.75, 1e-4);',
  '  float outD = max(q.x - HX, q.y - HY), band = step(0.5, fract((p.x + HX) / 10.5)), mowY = step(0.5, fract((p.y + HY) / 10.462));',
  '  float n = noise(p * 2.6) * 0.5 + noise(p * 0.33 + 7.) * 0.5, fine = (noise(p * vec2(31., 47.)) * 0.6 + noise(p * vec2(90., 140.)) * 0.4 * clamp(0.012 / px, 0., 1.)) * clamp(0.06 / px, 0., 1.);',
  // grass: mown in bands both ways, mottled, a little worn in the goalmouths and the centre circle
  '  vec3 col = mix(vec3(0.125, 0.455, 0.225), vec3(0.16, 0.525, 0.265), band) * (1. + 0.06 * (mowY - 0.5)) * (0.9 + 0.2 * n) * (0.9 + 0.2 * fine);',
  '  vec2 gm = (q - vec2(HX - 3., 0.)) / vec2(3.4, 4.8); float wear = exp(-dot(gm, gm)) + 0.7 * exp(-dot(p, p) / 5.8);',
  '  col = mix(col, vec3(0.36, 0.33, 0.17), 0.17 * wear * (0.5 + n));',
  '  col = mix(col, vec3(0.105, 0.385, 0.195) * (0.9 + 0.2 * n), smoothstep(0., 0.3, outD));',
  '  col = mix(col, vec3(0.075, 0.085, 0.12) * (0.85 + 0.3 * noise(p * 1.3)), smoothstep(4.7, 5.1, outD));',
  // every line of the pitch. Each is drawn 12 cm wide, or about a pixel wide where that is thinner than a pixel, and for that each
  // needs to know how far one pixel reaches across it: ax across lines that run up the pitch, ay across those that run along it
  '  vec2 sg = vec2(p.x < 0. ? -1. : 1., p.y < 0. ? -1. : 1.), dqx = dFdx(p) * sg, dqy = dFdy(p) * sg; float ax = abs(dqx.x) + abs(dqy.x), ay = abs(dqx.y) + abs(dqy.y), line = 0.;',
  '  if (outD < 1.) {',
  '    line = max(line, cov(length(vec2(q.x - HX, max(q.y - HY, 0.))), ax)); line = max(line, cov(length(vec2(q.y - HY, max(q.x - HX, 0.))), ay));',      // goal lines and touchlines
  '    line = max(line, cov(length(vec2(q.x, max(q.y - HY, 0.))), ax));',      // halfway
  '    line = max(line, cov(length(vec2(q.x - (HX - BOXX), max(q.y - BOXY, 0.))), ax)); line = max(line, cov(length(vec2(q.y - BOXY, max(HX - BOXX - q.x, 0.))), ay) * step(q.x, HX));',
  '    line = max(line, cov(length(vec2(q.x - (HX - SIXX), max(q.y - SIXY, 0.))), ax)); line = max(line, cov(length(vec2(q.y - SIXY, max(HX - SIXX - q.x, 0.))), ay) * step(q.x, HX));',
  '    line = max(line, ring(q, vec2(0.), CIR, dqx, dqy)); line = max(line, ring(q, vec2(0.), 0.06, dqx, dqy));',      // the centre circle and its spot
  '    vec2 ps = vec2(HX - PEN, 0.); line = max(line, ring(q, ps, 0.06, dqx, dqy)); if (q.x < HX - BOXX) line = max(line, ring(q, ps, CIR, dqx, dqy));',      // the penalty spot and the D
  '    if (q.x < HX && q.y < HY) line = max(line, ring(q, vec2(HX, HY), 1., dqx, dqy));',      // corner arcs
  '  }',
  '  col = mix(col, vec3(0.93, 0.95, 0.98), line * 0.9);',
  // the ring at the feet of the player you control
  '  float mark = 1. - smoothstep(0.05, 0.05 + px * 1.5, abs(length(p - uMark.xy) - uMark.z));',
  '  col = mix(col, vec3(1., 0.745, 0.23), mark * uMark.w);',
  '  float mark2 = 1. - smoothstep(0.05, 0.05 + px * 1.5, abs(length(p - uMark2.xy) - uMark2.z));',
  '  col = mix(col, vec3(0.31, 0.847, 1.), mark2 * uMark2.w);',      // the second player's ring
  // the lights pool in the middle and fall away toward the stands
  '  vec2 lp = p / vec2(66., 46.); col *= 0.84 + 0.22 * exp(-dot(lp, lp)); col *= 1. - 0.45 * smoothstep(5.2, 8.6, outD);',
  '  o = vec4(col, 1.);',
  '}'].join('\n');

/* Rounded limbs, many at once. One limb runs from iA to iB (xyz, and its radius in w); iRef says which way its "right" is and how
   flat it is; iCol is its colour and what is painted on it; iCol2 the second colour and a number that goes with the paint. */
var VS_MESH = '#version 300 es\n' + [
  'layout(location=0) in vec4 aV; layout(location=1) in vec4 iA; layout(location=2) in vec4 iB; layout(location=3) in vec4 iRef; layout(location=4) in vec4 iCol; layout(location=5) in vec4 iCol2;',
  'uniform mat4 uVP; uniform vec3 uL; uniform float uShadow;',
  'out vec3 vN; out vec3 vP; out vec4 vCol; out vec4 vCol2; out vec3 vS; out float vA;',
  'void main(){',
  '  vec3 d = iB.xyz - iA.xyz; float len = length(d); vec3 n = len > 1e-5 ? d / len : vec3(0., 0., 1.);',
  '  vec3 X = iRef.xyz - n * dot(iRef.xyz, n); float xl = length(X); X = xl > 1e-4 ? X / xl : normalize(cross(n, vec3(0.31, 0.9, 0.3)));',
  '  vec3 Y = cross(n, X); float r = mix(iA.w, iB.w, aV.w), fl = iRef.w;',
  '  vec3 pos = mix(iA.xyz, iB.xyz, aV.w) + (X * aV.x + Y * aV.y * fl) * r + n * aV.z * r;',
  '  vN = normalize(X * aV.x * fl + Y * aV.y + n * aV.z * fl); vP = pos; vCol = iCol; vCol2 = iCol2; vS = aV.xyz; vA = aV.w;',
  '  if (uShadow > 0.5) { vec3 g = uL + (pos - uL) * (uL.z / max(uL.z - pos.z, 1.)); vA = clamp(1. - pos.z / 2.6, 0.2, 1.); gl_Position = uVP * vec4(g.xy, 0.02, 1.); }',
  '  else gl_Position = uVP * vec4(pos, 1.);',
  '}'].join('\n');
var FS_MESH = '#version 300 es\nprecision highp float;\n' + [
  'in vec3 vN; in vec3 vP; in vec4 vCol; in vec4 vCol2; in vec3 vS; in float vA;',
  'uniform vec3 uEye; uniform sampler2D uNum, uFront; uniform mat3 uBall; uniform vec3 uLight[4]; uniform float uShadow, uDark;',
  'out vec4 o;',
  'void main(){',
  '  if (uShadow > 0.5) { o = vec4(0.01, 0.03, 0.025, uDark * vA); return; }',
  '  vec3 N = normalize(vN), base = vCol.rgb; int pat = int(vCol.a + 0.5);',
  '  float ls = max(length(vS.xy), 1e-4), bx = vS.x / ls, by = vS.y / ls;',
  // the number on a shirt's back is looked up for every pixel, before anything can leave early: a lookup that only some pixels make can come back blurred or sharp at random
  '  float nu = 0.5 + bx * 0.62, nv = (vA - 0.3) / 0.62, cell = max(vCol2.a, 0.), side = floor(cell / 11.), fu = 1. - nu, tv = 1. - clamp(nv, 0., 1.);',      // across and up the shirt; which team
  '  vec4 n4 = texture(uNum, vec2((mod(cell, 11.) + clamp(nu, 0., 1.)) / 11., (side + tv) / 2.));',
  '  vec4 f4 = texture(uFront, vec2((side * 2. + clamp(fu, 0., 1.)) / 4., tv)), b4 = texture(uFront, vec2((side * 2. + 1. + clamp(fu, 0., 1.)) / 4., tv));',
  '  if (pat == 10) { o = vec4(base, 1.); return; }',
  '  vec3 cloth = pat >= 1 && pat <= 4 ? mix(vCol.rgb, vCol2.rgb, 0.5) : vCol.rgb;',
  '  if (pat >= 1 && pat <= 4) {',      // the shirt: stripes, hoops, halves or a sash in the second colour
  '    float t = 0.;',
  '    if (pat == 1) t = step(0.5, fract(atan(vS.y, vS.x) / 6.2832 * 9. + 0.25));',
  '    else if (pat == 2) t = step(0.5, fract(vA * 3. + 0.2));',
  '    else if (pat == 3) t = step(0., bx);',
  '    else t = 1. - step(0.2, abs(bx * 0.7 + (vA - 0.5) * 1.5));',
  '    base = mix(base, vCol2.rgb, t);',
  '  }',
  '  if (pat <= 4 && vCol2.a > -0.5 && nu > 0. && nu < 1. && nv > 0. && nv < 1.) {',      // on a shirt: name and number on the back, sponsor and badge on the front
  '    bool pale = dot(cloth, vec3(0.3, 0.59, 0.11)) > 0.5; vec3 dk = vec3(0.05, 0.07, 0.13), lt = vec3(0.97, 0.98, 1.);',
  '    if (by < -0.3) base = mix(base, mix(pale ? lt : dk, pale ? dk : lt, n4.r), n4.a);',
  '    else if (by > 0.3) { base = mix(base, mix(pale ? lt : dk, pale ? dk : lt, f4.r), f4.a * 0.92); base = mix(base, b4.rgb, b4.a); }',
  '  }',
  '  if (pat == 6 && vA < vCol2.a) base = vCol2.rgb;',      // a sleeve, or the leg of the shorts
  '  if (pat == 7 && vS.z < 0.3 - 0.75 * max(0., -vS.y)) discard;',      // hair: the top and back of the head only
  '  if (pat == 8 && vS.y > 0.2) { vec2 ey = (vec2(abs(vS.x), vS.z) - vec2(0.31, 0.06)) / vec2(0.085, 0.115); base = mix(base, vec3(0.07, 0.06, 0.08), 1. - smoothstep(0.55, 1., dot(ey, ey))); }',      // two eyes, and no more of a face than that
  '  float gloss = 0.;',
  '  if (pat == 9) {',      // the ball: dark patches at the twelve corners of an icosahedron, turning as it rolls
  '    vec3 q = uBall * normalize(vS); float m = abs(dot(q, vec3(0., 0.5257, 0.8507)));',
  '    m = max(m, abs(dot(q, vec3(0., 0.5257, -0.8507)))); m = max(m, abs(dot(q, vec3(0.5257, 0.8507, 0.)))); m = max(m, abs(dot(q, vec3(0.5257, -0.8507, 0.))));',
  '    m = max(m, abs(dot(q, vec3(0.8507, 0., 0.5257)))); m = max(m, abs(dot(q, vec3(-0.8507, 0., 0.5257))));',
  '    base = mix(vec3(0.97, 0.975, 0.99), vec3(0.08, 0.09, 0.14), smoothstep(0.895, 0.915, m)); gloss = 0.5;',
  '  }',
  '  vec3 V = normalize(uEye - vP); float dif = 0., spec = 0.;',
  '  for (int i = 0; i < 4; i++) { vec3 L = normalize(uLight[i] - vP); float nl = max(dot(N, L) * 0.5 + 0.5, 0.); dif += nl * nl; spec += pow(max(dot(N, normalize(L + V)), 0.), 40.); }',
  '  float rim = pow(1. - max(dot(N, V), 0.), 3.);',
  '  vec3 col = base * (0.46 + 0.3 * dif) * mix(0.8, 1., smoothstep(0., 0.55, vP.z)) + rim * vec3(0.55, 0.65, 0.9) * 0.2 + spec * (gloss + 0.05) * 0.25;',
  '  o = vec4(col, 1.);',
  '}'].join('\n');

/* Flat things: stands, walls, boards, nets and lamps. uMode: 0 plain colour, 1 the crowd, 2 a lit board, 3 a see-through picture, 4 a colour that glows, 5 a picture with holes in it. */
var VS_STATIC = '#version 300 es\nlayout(location=0) in vec3 aP; layout(location=1) in vec2 aUV; layout(location=2) in vec3 aC; uniform mat4 uVP; out vec2 vUV; out vec3 vC; void main(){ vUV = aUV; vC = aC; gl_Position = uVP * vec4(aP, 1.); }';
var FS_STATIC = '#version 300 es\nprecision highp float;\n' + [
  'in vec2 vUV; in vec3 vC; out vec4 o; uniform sampler2D uTex; uniform int uMode, uPat; uniform float uT, uBeat, uSing, uCheer, uSad, uTifo, uRoar, uAlpha; uniform vec3 uColA, uColB;',
  'const float FAN_N=' + f3(Base.FAN.N) + ',FAN_P=' + f3(Base.FAN.POSES) + ',FAN_TW=' + f3(Base.FAN.N * Base.FAN.W) + ',FAN_TH=' + f3(Base.FAN.POSES * Base.FAN.H) + ',SEATW=' + f3(SEATW) + ';',
  'float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }',
  'void main(){',
  '  if (uMode == 0) { o = vec4(vC, 1.); return; }',
  '  if (uMode == 4) { o = vec4(vC, uAlpha); return; }',
  '  vec2 uv = vUV;',
  '  if (uMode == 1) {',      // the people, one upright strip to a row: uv.x counts places along it, uv.y is 0 at the waist and 1 at the top of a person's cell (the strip has headroom above that for jumping)
  '    float row = floor(vC.r * 64. + 0.5), seat = floor(uv.x), fx = uv.x - seat, along = (uv.x - mod(row, 2.) * 0.5) * SEATW;',
  '    if (abs(mod(along + 6.5, 13.) - 6.5) < 0.6) discard;',      // the stairways, and the strip that keeps the two ends apart
  '    float h1 = hash(vec2(seat, row)), h2 = hash(vec2(seat * 1.31 + 17.3, row * 1.7 + 5.2));',
  '    if (h1 < 0.035) discard;',      // an empty place
  '    float ph = h1 * 6.2832, pose = 0., hop = 0.;',
  '    bool card = uTifo > 0.12 + h1 * 0.75;',
  '    if (card) pose = 2.;',
  '    else if (uCheer > 0.12 && h2 > 0.1) { pose = h1 > 0.7 ? 2. : 1.; hop = uCheer * (0.05 + 0.1 * max(0., sin(uT * 10.5 + ph))); }',      // their side has scored: arms up, and up and down they go
  '    else if (uSing * (0.7 + h2 * 0.5) > 0.22) { float b = sin(uBeat * 3.14159 + ph * 0.3); pose = h1 > 0.84 ? 3. : (b > 0.15 ? (h2 > 0.5 ? 2. : 1.) : 0.); hop = uSing * 0.09 * max(0., b); }',      // singing: clapping and bouncing nearly together, some with their scarves held up
  '    else if (uSad > 0.25 && h2 > 0.55) pose = 4.;',      // the other end has scored
  '    vec2 c = vec2(fx, uv.y - hop);',
  '    if (c.y < 0.004 || c.y > 0.996) discard;',
  '    if (card && c.x > 0.05 && c.x < 0.95 && c.y > 0.42 && c.y < 0.985) {',      // a coloured card held up before kick-off: together they make the club's pattern across the whole end
  '      float sx = seat + 1000., k = uPat == 1 ? mod(floor(sx / 5.), 2.) : uPat == 2 ? mod(floor(row / 2.), 2.) : uPat == 3 ? mod(floor(sx / 22.), 2.) : uPat == 4 ? mod(floor((sx + row * 2.) / 9.), 2.) : step(0.5, 1. - abs(mod(floor(row / 3.), 4.) - 1.));',
  '      o = vec4(mix(uColA, uColB, k) * (0.84 + 0.16 * hash(vec2(seat, row + 9.))) * vC.g * 1.08, 1.); return;',
  '    }',
  '    vec2 grid = vec2(FAN_N, FAN_P), tuv = (vec2(floor(h2 * FAN_N), pose) + vec2(clamp(c.x, 0.012, 0.988), 1. - c.y)) / grid, dx = dFdx(uv) / grid, dy = dFdy(uv) / grid, tx = vec2(FAN_TW, FAN_TH);',
  '    vec4 t = textureGrad(uTex, tuv, dx, dy);',
  '    float lod = 0.5 * log2(max(dot(dx * tx, dx * tx), dot(dy * tx, dy * tx)) + 1e-8);',
  '    if (t.a < mix(0.5, 0.3, clamp((lod - 1.5) / 2.5, 0., 1.))) discard;',      // far away a person is a few dots: let more of him through, so that a row does not flicker in and out
  '    float fl = step(0.99986 - uRoar * 0.0011, hash(vec2(seat, row) + floor(uT * 13.))) * step(0.5, c.y) * step(c.y, 0.75);',      // now and then a camera flashes
  '    o = vec4(t.rgb / max(t.a, 0.35) * vC.g * (0.84 + 0.22 * h1) + fl * 2.2, 1.); return;',
  '  }',
  '  if (uMode == 2) { uv.x += uT * 0.006; o = vec4(texture(uTex, uv).rgb * 1.3, 1.); return; }',
  '  vec4 t4 = texture(uTex, uv);',
  '  if (uMode == 5) { if (t4.a < 0.4) discard; o = vec4(t4.rgb * vC, 1.); return; }',      // cloth: there or not there
  '  o = vec4(t4.rgb * vC, t4.a * uAlpha);',
  '}'].join('\n');
var VS_GLOW = '#version 300 es\nlayout(location=0) in vec3 aC; layout(location=1) in vec3 aO; uniform mat4 uV, uP; out vec2 vO; void main(){ vec4 v = uV * vec4(aC, 1.); v.xy += aO.xy * aO.z; vO = aO.xy; gl_Position = uP * v; }';
var FS_GLOW = '#version 300 es\nprecision highp float; in vec2 vO; out vec4 o; uniform float uGain; void main(){ float d = dot(vO, vO); float g = exp(-d * 5.5) * 0.5 + exp(-d * 70.) * 1.5; o = vec4(vec3(0.8, 0.87, 1.) * g * uGain, 1.); }';

function compile(gl, vs, fs) {
  var sh = function (type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('shader: ' + gl.getShaderInfoLog(s)); return s; };
  var p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(p));
  var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (var i = 0; i < n; i++) { var name = gl.getActiveUniform(p, i).name.replace(/\[0\]$/, ''); u[name] = gl.getUniformLocation(p, name); }
  return { p: p, u: u };
}
/* A limb to be stretched between two points: rings round a tube with a half ball on each end. */
function capsule(N) {
  var rings = [[-90, 0], [-55, 0], [-25, 0], [0, 0], [0, 1], [25, 1], [55, 1], [90, 1]], v = [], ix = [], i, k;
  for (k = 0; k < rings.length; k++) { var ph = rings[k][0] * Math.PI / 180, rho = Math.cos(ph), c = Math.sin(ph); for (i = 0; i <= N; i++) { var th = i / N * 6.2832; v.push(Math.cos(th) * rho, Math.sin(th) * rho, c, rings[k][1]); } }
  for (k = 0; k < rings.length - 1; k++) for (i = 0; i < N; i++) { var a = k * (N + 1) + i, b = a + N + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  return { v: new Float32Array(v), ix: new Uint16Array(ix) };
}

/* ------------------------------------------------------------------ the ground the match stands in
   Everything that never moves, as flat four-sided pieces sorted by what is painted on them.
   Each stand is two banked tiers of crowd with a wall between them, a back wall and a roof with lamps under its edge. */
var TIER = { f1: 8, b1: 17, f2: 17.5, b2: 27, z0: 1.3, z1: 7.2, z2: 9.9, z3: 16.9, roof0: 22.6, roof1: 25 };      // metres out from the touchline, and up
function stadium() {
  var B = {}, order = ['flat', 'fans0', 'fans1', 'board', 'lamp', 'net'], glow = [], T = TIER;
  var quad = function (name, a, b, c, d, u0, v0, u1, v1, col) {      // a b c d go round; a is (u0, v0), b (u1, v0), c (u1, v1), d (u0, v1)
    var L = B[name] || (B[name] = []), P = [[a, u0, v0], [b, u1, v0], [c, u1, v1], [a, u0, v0], [c, u1, v1], [d, u0, v1]];
    for (var i = 0; i < 6; i++) L.push(P[i][0][0], P[i][0][1], P[i][0][2], P[i][1], P[i][2], col[0], col[1], col[2]);
  };
  var DARK = [0.035, 0.05, 0.1], WALL = [0.045, 0.065, 0.13], ROOF = [0.05, 0.07, 0.14], STEP = [0.06, 0.075, 0.13], AMBER = [0.62, 0.46, 0.14], LAMP = [0.96, 0.97, 1], BANK = [0.03, 0.042, 0.09], RAIL = [0.36, 0.4, 0.52];
  var bank = function (x, y, z, s) { glow.push([x, y, z, s]); };
  /* One stand. at(u, out, z) turns "u metres along it, out metres back from the pitch, z up" into the world; u runs from u0 to u1.
     tex(u) says which end's fans sit there. */
  var stand = function (at, u0, u1, halves, lamps, roofed) {
    var k, a, b, e = 0.03;
    /* The people of one tier: an upright strip for every row, standing on the bank. Each strip carries its row's number and how
       well lit it is; the shader puts a person in every place along it. Odd rows stand half a place along, as seats do. */
    var rows = function (h, f, b, za, zb, n, lit, first) {
      var name = h[2] === 'crowd0' ? 'fans0' : 'fans1', d = (b - f) / n, rise = (zb - za) / n, r;
      for (r = 0; r < n; r++) {
        var out = f + (r + 0.5) * d, z = za + (r + 0.5) * rise + WAIST, st = (r % 2) * 0.5, top = z + HEADROOM * 1.28;
        quad(name, at(h[0], out, z), at(h[1], out, z), at(h[1], out, top), at(h[0], out, top), h[0] / SEATW + st, 0, h[1] / SEATW + st, HEADROOM, [(first + r) / 64, lit * (1 - 0.34 * r / n), 0]);
      }
    };
    halves.forEach(function (h) {
      quad('flat', at(h[0], T.f1, T.z0), at(h[1], T.f1, T.z0), at(h[1], T.b1, T.z1), at(h[0], T.b1, T.z1), 0, 0, 1, 1, BANK);
      quad('flat', at(h[0], T.f2, T.z2), at(h[1], T.f2, T.z2), at(h[1], T.b2, T.z3), at(h[0], T.b2, T.z3), 0, 0, 1, 1, BANK);
      rows(h, T.f1, T.b1, T.z0, T.z1, ROWS1, 1, 0); rows(h, T.f2, T.b2, T.z2, T.z3, ROWS2, 0.8, 32);
    });
    // a wall in front of each tier's first row, with a rail along the top: nobody's legs show
    quad('flat', at(u0, T.f1 + e, T.z0), at(u1, T.f1 + e, T.z0), at(u1, T.f1 + e, T.z0 + 1.12), at(u0, T.f1 + e, T.z0 + 1.12), 0, 0, 1, 1, WALL);
    quad('lamp', at(u0, T.f1, T.z0 + 1.12), at(u1, T.f1, T.z0 + 1.12), at(u1, T.f1, T.z0 + 1.19), at(u0, T.f1, T.z0 + 1.19), 0, 0, 1, 1, RAIL);
    quad('flat', at(u0, T.f2 + e, T.z2), at(u1, T.f2 + e, T.z2), at(u1, T.f2 + e, T.z2 + 1.12), at(u0, T.f2 + e, T.z2 + 1.12), 0, 0, 1, 1, WALL);
    quad('lamp', at(u0, T.f2, T.z2 + 1.12), at(u1, T.f2, T.z2 + 1.12), at(u1, T.f2, T.z2 + 1.19), at(u0, T.f2, T.z2 + 1.19), 0, 0, 1, 1, RAIL);
    for (k = Math.ceil(u0 / 13) * 13; k <= u1; k += 13) {      // stairways up through the seats
      if (Math.abs(k) < 1 && halves.length > 1) continue;
      quad('flat', at(k - 0.45, T.f1, T.z0 + 0.05), at(k + 0.45, T.f1, T.z0 + 0.05), at(k + 0.45, T.b1, T.z1 + 0.05), at(k - 0.45, T.b1, T.z1 + 0.05), 0, 0, 1, 1, STEP);
      quad('flat', at(k - 0.45, T.f2, T.z2 + 0.05), at(k + 0.45, T.f2, T.z2 + 0.05), at(k + 0.45, T.b2, T.z3 + 0.05), at(k - 0.45, T.b2, T.z3 + 0.05), 0, 0, 1, 1, STEP);
    }
    if (halves.length > 1) quad('flat', at(-0.7, T.f1, T.z0 + 0.05), at(0.7, T.f1, T.z0 + 0.05), at(0.7, T.b1, T.z1 + 0.05), at(-0.7, T.b1, T.z1 + 0.05), 0, 0, 1, 1, DARK);      // the empty strip that keeps the two ends apart
    quad('flat', at(u0, T.f1, 0), at(u1, T.f1, 0), at(u1, T.f1, T.z0), at(u0, T.f1, T.z0), 0, 0, 1, 1, DARK);
    quad('lamp', at(u0, T.f1 - e, T.z0 - 0.24), at(u1, T.f1 - e, T.z0 - 0.24), at(u1, T.f1 - e, T.z0), at(u0, T.f1 - e, T.z0), 0, 0, 1, 1, AMBER);
    quad('flat', at(u0, T.b1, T.z1), at(u1, T.b1, T.z1), at(u1, T.f2, T.z2), at(u0, T.f2, T.z2), 0, 0, 1, 1, WALL);
    quad('lamp', at(u0, T.f2 - e, T.z2 - 0.26), at(u1, T.f2 - e, T.z2 - 0.26), at(u1, T.f2 - e, T.z2), at(u0, T.f2 - e, T.z2), 0, 0, 1, 1, AMBER);
    if (!roofed) return;
    quad('flat', at(u0 - 8, T.b2, T.z3), at(u1 + 8, T.b2, T.z3), at(u1 + 8, T.b2 + 4, T.roof1), at(u0 - 8, T.b2 + 4, T.roof1), 0, 0, 1, 1, DARK);
    quad('flat', at(u0 - 8, T.f1 + 3, T.roof0), at(u1 + 8, T.f1 + 3, T.roof0), at(u1 + 8, T.b2 + 4, T.roof1), at(u0 - 8, T.b2 + 4, T.roof1), 0, 0, 1, 1, ROOF);
    for (k = 0; k < lamps.length; k++) {
      a = at(lamps[k] - lamps.w, T.f1 + 3, T.roof0 - 0.9); b = at(lamps[k] + lamps.w, T.f1 + 3, T.roof0);
      quad('lamp', a, at(lamps[k] + lamps.w, T.f1 + 3, T.roof0 - 0.9), b, at(lamps[k] - lamps.w, T.f1 + 3, T.roof0), 0, 0, 1, 1, LAMP);
      var c = at(lamps[k], T.f1 + 2.8, T.roof0 - 0.45); bank(c[0], c[1], c[2], lamps.w * 1.9);
    }
  };
  var sideLamps = [-52, -26, 0, 26, 52], endLamps = [-24, 0, 24]; sideLamps.w = 6; endLamps.w = 5;
  // the far side has a roof and lamps; the near side, where the TV camera sits, is seen only in replays and close-ups
  stand(function (u, out, z) { return [u, HY + out, z]; }, -(HX + 9), HX + 9, [[-(HX + 9), 0, 'crowd0'], [0, HX + 9, 'crowd1']], sideLamps, true);
  stand(function (u, out, z) { return [-u, -(HY + out), z]; }, -(HX + 9), HX + 9, [[-(HX + 9), 0, 'crowd1'], [0, HX + 9, 'crowd0']], sideLamps, false);
  // behind each goal: the home end is on the left
  stand(function (u, out, z) { return [-(HX + 1.5 + out), u, z]; }, -(HY + 27), HY + 27, [[-(HY + 27), HY + 27, 'crowd0']], endLamps, true);
  stand(function (u, out, z) { return [HX + 1.5 + out, -u, z]; }, -(HY + 27), HY + 27, [[-(HY + 27), HY + 27, 'crowd1']], endLamps, true);
  [-1, 1].forEach(function (e) {
    // boards behind the goal, and the net: back, roof and two sides, one square of string to every 15 cm
    var bx = e * (HX + 6.5); quad('board', [bx, e * HY, 0], [bx, -e * HY, 0], [bx, -e * HY, 0.95], [bx, e * HY, 0.95], 0, 1, 1.68, 0, [1, 1, 1]);
    var gx = e * HX, nx = e * (HX + 2), k = 1 / 0.6, W = [1, 1, 1];
    quad('net', [nx, -GH, 0], [nx, GH, 0], [nx, GH, GZ], [nx, -GH, GZ], 0, 0, 2 * GH * k, GZ * k, W);
    quad('net', [gx, -GH, GZ], [gx, GH, GZ], [nx, GH, GZ], [nx, -GH, GZ], 0, 0, 2 * GH * k, 2 * k, W);
    quad('net', [gx, -GH, 0], [nx, -GH, 0], [nx, -GH, GZ], [gx, -GH, GZ], 0, 0, 2 * k, GZ * k, W);
    quad('net', [gx, GH, 0], [nx, GH, 0], [nx, GH, GZ], [gx, GH, GZ], 0, 0, 2 * k, GZ * k, W);
  });
  // boards along the far touchline (lit) and the near one (seen from behind)
  quad('board', [-(HX + 4), HY + 4.6, 0], [HX + 4, HY + 4.6, 0], [HX + 4, HY + 4.6, 0.95], [-(HX + 4), HY + 4.6, 0.95], 0, 1, 2.8, 0, [1, 1, 1]);
  quad('flat', [-(HX + 4), -(HY + 4.6), 0], [HX + 4, -(HY + 4.6), 0], [HX + 4, -(HY + 4.6), 0.95], [-(HX + 4), -(HY + 4.6), 0.95], 0, 0, 1, 1, [0.03, 0.04, 0.08]);
  // the two benches on the far touchline, each under a shelter: a back, a roof that leans out over the seats, two ends, and the seat itself
  [-1, 1].forEach(function (sg) {
    var x0 = sg * 13 - 4.7, x1 = sg * 13 + 4.7, yb = HY + 4.32, yf = HY + 2.95, GLASS = [0.085, 0.11, 0.19], TOP = [0.12, 0.15, 0.25], SEATC = [0.17, 0.21, 0.34];
    quad('flat', [x0, yb, 0], [x1, yb, 0], [x1, yb, 2.15], [x0, yb, 2.15], 0, 0, 1, 1, GLASS);
    quad('flat', [x0, yb, 2.15], [x1, yb, 2.15], [x1, yf, 2.32], [x0, yf, 2.32], 0, 0, 1, 1, TOP);
    quad('lamp', [x0, yf, 2.32], [x1, yf, 2.32], [x1, yf, 2.39], [x0, yf, 2.39], 0, 0, 1, 1, [0.7, 0.75, 0.86]);
    [x0, x1].forEach(function (x) { quad('flat', [x, yf + 0.35, 0], [x, yb, 0], [x, yb, 2.15], [x, yf + 0.35, 2.28], 0, 0, 1, 1, GLASS); });
    quad('flat', [x0 + 0.25, HY + 3.5, 0.5], [x1 - 0.25, HY + 3.5, 0.5], [x1 - 0.25, HY + 4.1, 0.5], [x0 + 0.25, HY + 4.1, 0.5], 0, 0, 1, 1, SEATC);
    quad('flat', [x0 + 0.25, HY + 3.5, 0], [x1 - 0.25, HY + 3.5, 0], [x1 - 0.25, HY + 3.5, 0.5], [x0 + 0.25, HY + 3.5, 0.5], 0, 0, 1, 1, [0.1, 0.125, 0.21]);
  });
  // corner flags, and a floodlight mast with its lamps in each corner
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) {
    var x = c[0] * HX, y = c[1] * HY; quad('lamp', [x, y, 1.5], [x - c[0] * 0.42, y - c[1] * 0.1, 1.34], [x, y, 1.16], [x, y, 1.16], 0, 0, 1, 1, [1, 0.745, 0.23]);
    var L = G.LIGHTS[(c[1] > 0 ? 0 : 2) + (c[0] > 0 ? 1 : 0)], n = Math.sqrt(L[0] * L[0] + L[1] * L[1]), rx = -L[1] / n * 4.5, ry = L[0] / n * 4.5;
    quad('lamp', [L[0] - rx, L[1] - ry, L[2] - 2.6], [L[0] + rx, L[1] + ry, L[2] - 2.6], [L[0] + rx, L[1] + ry, L[2] + 2.6], [L[0] - rx, L[1] - ry, L[2] + 2.6], 0, 0, 1, 1, LAMP);
    bank(L[0] * 0.995, L[1] * 0.995, L[2], 30);
  });
  var data = [], batches = [];
  order.forEach(function (name) { var L = B[name] || []; batches.push({ name: name, first: data.length / 8, count: L.length / 8 }); for (var i = 0; i < L.length; i++) data.push(L[i]); });
  return { data: new Float32Array(data), batches: batches, glow: glow };
}
var CLOTH_N = 24;      // strips a banner is cut into, so that it can ripple
var MAXI = 2200;      // limbs, posts, poles and flags drawn in one go: the players and officials, and the people round the pitch
/* Where fans wave flags: the classic picture's places in the far stand, and some more behind each goal. base is the foot of the pole,
   along the way the stand runs. */
function flagSpots(far) {
  var T = TIER, rng = S.makeRng(977), out = [], i, n, back = function (z) { return T.f1 + (z - T.z0) / (T.z1 - T.z0) * (T.b1 - T.f1); };
  for (i = 0; i < far.length; i++) out.push({ side: far[i].side, base: [far[i].x, HY + back(far[i].z), far[i].z + 0.3], along: [1, 0], p: far[i].p, c: far[i].c, s: far[i].s });
  for (i = 0; i < 2; i++) for (n = 0; n < 7; n++) { var z = 1.8 + rng() * 4.4, u = -26 + rng() * 52; out.push({ side: i, base: [(i ? 1 : -1) * (HX + 1.5 + back(z)), u, z + 0.3], along: [0, i ? -1 : 1], p: rng() * 6.28, c: n % 2, s: 0.85 + rng() * 0.4 }); }
  return out;
}

class Renderer3D extends Base {
  constructor(overlay, glCanvas) {
    super(overlay, { overlay: true });
    this.is3d = true; this.glcv = glCanvas; this.lost = false;
    var gl = this.gl = glCanvas.getContext('webgl2', { antialias: true, alpha: false, stencil: true, depth: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL 2 is not available');
    var self = this; glCanvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); self.lost = true; });
    glCanvas.addEventListener('webglcontextrestored', function () { try { self._init(); self.fresh = true; self.lost = false; } catch (e) {} });      // everything on the card is gone: make it again
    this.shotKind = ''; this.eye = [0, -(HY + 36), 26]; this.tgt = [0, -7, 0]; this.fov = 0.53; this.vp = null; this.ballQ = [0, 0, 0, 1]; this.fresh = true; this.frames = 0; this.frameMs = 0; this.close = 0; this.star = null; this.spy = null; this.clothOn = [false, false]; this.grow = 1; this.growX = 0; this.growY = 0; this.ballR = BALL_R;
    this.idata = new Float32Array(MAXI * 20); this.icount = 0; this.liteFrom = 0; this.spots = flagSpots(this.flags); this.cast = G.cast(); this.sideKits = null; this.sideSeen = 0;
    this._init(); this.resize();
  }

  _init() {
    var gl = this.gl, cap = capsule(10), st = stadium(), i;
    this.pg = { ground: compile(gl, VS_GROUND, FS_GROUND), mesh: compile(gl, VS_MESH, FS_MESH), stat: compile(gl, VS_STATIC, FS_STATIC), glow: compile(gl, VS_GLOW, FS_GLOW) };
    var buf = function (target, data, usage) { var b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, usage || gl.STATIC_DRAW); return b; };
    // the ground: one big sheet
    this.vaoGround = gl.createVertexArray(); gl.bindVertexArray(this.vaoGround);
    buf(gl.ARRAY_BUFFER, new Float32Array([-(HX + 10), -(HY + 8.5), HX + 10, -(HY + 8.5), -(HX + 10), HY + 8.5, HX + 10, HY + 8.5])); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    // limbs
    this.vaoMesh = gl.createVertexArray(); gl.bindVertexArray(this.vaoMesh);
    buf(gl.ARRAY_BUFFER, cap.v); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    buf(gl.ELEMENT_ARRAY_BUFFER, cap.ix); this.capN = cap.ix.length;
    this.ibuf = buf(gl.ARRAY_BUFFER, this.idata, gl.DYNAMIC_DRAW);
    for (i = 0; i < 5; i++) { gl.enableVertexAttribArray(1 + i); gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, 80, i * 16); gl.vertexAttribDivisor(1 + i, 1); }
    // the same limb from fewer corners, for the people round the pitch: they are small in the picture and there are many of them
    var lo = capsule(6); this.vaoLite = gl.createVertexArray(); gl.bindVertexArray(this.vaoLite);
    buf(gl.ARRAY_BUFFER, lo.v); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    buf(gl.ELEMENT_ARRAY_BUFFER, lo.ix); this.capLoN = lo.ix.length; gl.bindBuffer(gl.ARRAY_BUFFER, this.ibuf);
    for (i = 0; i < 5; i++) { gl.enableVertexAttribArray(1 + i); gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, 80, i * 16); gl.vertexAttribDivisor(1 + i, 1); }
    // the stadium
    var stat = function (data) { var v = gl.createVertexArray(); gl.bindVertexArray(v); var b = buf(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 32, 12); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 32, 20); return { vao: v, buf: b }; };
    this.vaoStatic = stat(st.data).vao; this.batches = st.batches;
    this.clothData = new Float32Array(2 * CLOTH_N * 6 * 8); this.cloth = stat(this.clothData);      // the two banners: they ripple, and their size depends on the words
    // lamps' glare: a square that always faces the camera
    var gv = [], O = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
    st.glow.forEach(function (g) { for (var k = 0; k < 6; k++) gv.push(g[0], g[1], g[2], O[k][0], O[k][1], g[3]); });
    this.vaoGlow = gl.createVertexArray(); gl.bindVertexArray(this.vaoGlow); buf(gl.ARRAY_BUFFER, new Float32Array(gv));
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12); this.glowN = gv.length / 6;
    gl.bindVertexArray(null);
    this.tex = {}; this.aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    // string for the nets
    var nc = document.createElement('canvas'), ng = nc.getContext('2d'); nc.width = nc.height = 128; ng.strokeStyle = 'rgba(240,244,255,0.95)'; ng.lineWidth = 3.2;
    for (i = 0; i <= 4; i++) { ng.beginPath(); ng.moveTo(i * 32, 0); ng.lineTo(i * 32, 128); ng.moveTo(0, i * 32); ng.lineTo(128, i * 32); ng.stroke(); }
    this._tex('net', nc);
  }
  _tex(name, canvas) {
    var gl = this.gl, t = this.tex[name] || (this.tex[name] = gl.createTexture());
    gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (name === 'net') gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  }
  /* Pictures made by the classic renderer are reused here: the crowd, the boards and the banners. The numbers are new. */
  _pictures(m) {
    var gl = this.gl, i, k;
    this._tex('fans0', this.fans[0]); this._tex('fans1', this.fans[1]); this._tex('board', this.board);
    // the back of every shirt: the name over the number. Drawn white with a black edge; the shader turns that into ink and its border
    var CW = 128, CH = 160, nc = document.createElement('canvas'), g = nc.getContext('2d'), SP = Base.SPONSORS || [], all = root.Teams ? root.Teams.TEAMS : [], t, word;
    nc.width = 11 * CW; nc.height = 2 * CH; g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle';
    var ink = function (text, x, y, max, px, edge) { g.font = '900 ' + px + 'px ' + (this.font || 'sans-serif'); g.lineWidth = edge; g.strokeText(text, x, y, max); g.fillText(text, x, y, max); }.bind(this);
    if (m) for (i = 0; i < m.players.length; i++) { var p = m.players[i], nx = (p.idx + 0.5) * CW, ny = p.team * CH; ink(String(p.name || ''), nx, ny + 24, CW - 14, 25, 6); ink(String(p.num || ''), nx, ny + 100, CW - 16, 92, 11); }
    this._tex('num', nc);
    // the front: for each side, the made-up sponsor across the chest (drawn the same way as the numbers) and, beside it, the club's badge in colour over the heart
    var fc = document.createElement('canvas'); fc.width = 4 * 256; fc.height = 256; g = fc.getContext('2d'); g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (m) for (t = 0; t < 2; t++) {
      var data = m.teams[t].data, at = Math.max(0, all.indexOf(data)); word = SP.length > 1 ? SP[1 + at % (SP.length - 1)] : '';
      var cut = word.length > 10 ? word.lastIndexOf(' ', Math.ceil(word.length * 0.62)) : -1;      // a long name goes on two lines, as sponsors' names do
      if (cut > 0) { ink(word.slice(0, cut), t * 512 + 128, 118, 200, 46, 8); ink(word.slice(cut + 1), t * 512 + 128, 164, 200, 46, 8); } else ink(word, t * 512 + 128, 136, 200, 54, 8);
      if (root.Crests && data) root.Crests.draw(g, data, t * 512 + 256 + 146, 26, 66);
    }
    this._tex('front', fc);
    /* What the people round the pitch wear: each side's substitutes a bib that neither team's shirt can be taken for, the coaches
       dark suits, stewards bright jackets with a silver band, photographers grey, the ball crew purple. */
    var kk = this.kits, BIBS = ['#c8f03c', '#ff8a3c', '#58c8ff', '#ff6fb5'], far = function (a, b) { var d = 0, j; for (j = 1; j < 6; j += 2) { var x = parseInt(a.substr(j, 2), 16) - parseInt(b.substr(j, 2), 16); d += x * x; } return Math.sqrt(d); };
    var bibFor = function (not) { for (var j = 0; j < BIBS.length; j++) if (BIBS[j] !== not && far(BIBS[j], kk[0].shirt) > 120 && far(BIBS[j], kk[1].shirt) > 120) return BIBS[j]; return BIBS[0] === not ? BIBS[1] : BIBS[0]; };
    var b0 = bibFor(''), b1 = bibFor(b0), plain = function (shirt, legs, more) { var o = { shirt: shirt, trim: shirt, shorts: legs, socks: legs, pattern: 'plain', sleeve: shirt }; for (var key in more || {}) o[key] = more[key]; return o; };
    this.sideKits = { bib0: plain(b0, kk[0].shorts, { socks: kk[0].socks, sleeve: kk[0].sleeve || kk[0].shirt }), bib1: plain(b1, kk[1].shorts, { socks: kk[1].socks, sleeve: kk[1].sleeve || kk[1].shirt }),
      coach0: plain('#1b2030', '#1b2030', { long: true }), coach1: plain('#3a3f4c', '#22252e', { long: true }), ref: plain((kk[2] || kk[0]).shirt, (kk[2] || kk[0]).shorts, { socks: (kk[2] || kk[0]).socks }),
      press: plain('#8d96ab', '#23283a', { long: true }), steward: plain('#e6f52a', '#14161d', { long: true, trim: '#c3c9d2', pattern: 'hoops' }), crew: plain('#7b5cff', '#14161d', { socks: '#f1f3f8' }) };
    this.clothOn = [false, false];      // a banner for each end's cheer hangs on the far stand, on the wall between the tiers
    for (k = 0; k < 2; k++) { var cv = this.banners && this.banners[k]; if (cv) { this._tex('cloth' + k, cv); this.clothOn[k] = cv.width / cv.height; } }
    this.fresh = false;
  }
  /* The banners ripple all the time, and lift and bounce when their end sings. */
  _cloth() {
    var gl = this.gl, v = this.clothData, T = TIER, n = 0, k, j, c, e, hM = 2.3, slope = (T.f2 - T.b1) / (T.z2 - T.z1), CORNER = [0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1];      // (along, up) of the six corners of a strip's two triangles
    for (k = 0; k < 2; k++) {
      var asp = this.clothOn[k]; if (!asp) { n += CLOTH_N * 48; continue; }
      var hot = this.calm ? 0 : this._jump(k), w = Math.min(42, hM * asp), x0 = (k ? 1 : -1) * 28 - w / 2, hop = hot > 0.05 ? Math.abs(Math.sin(Math.PI * this.beat)) * hot * 0.3 : 0, sp = this.t * (1.6 + hot * 5), amp = this.calm ? 0 : 0.06 + hot * 0.22;
      for (j = 0; j < CLOTH_N; j++) for (c = 0; c < 6; c++) {
        var u = (j + CORNER[c * 2]) / CLOTH_N, up = CORNER[c * 2 + 1], z = T.z1 + 0.2 + Math.sin(sp - u * 8.5) * amp + hop + up * hM;
        v[n++] = x0 + u * w; v[n++] = HY + T.b1 - 0.07 + (z - T.z1) * slope; v[n++] = z; v[n++] = u; v[n++] = 1 - up; for (e = 0; e < 3; e++) v[n++] = 1;
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.cloth.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, v);
  }
  resize() {
    super.resize();
    if (this.glcv) { this.glcv.width = this.W; this.glcv.height = this.H; }
  }
  setMatch(m, words) { super.setMatch(m, words); this.fresh = true; this.shotKind = ''; this.close = 0; this.star = null; this.ballQ = [0, 0, 0, 1]; }
  setFont(f, names) { super.setFont(f, names); this.fresh = true; }
  renamed() { super.renamed(); this.fresh = true; }      // a substitute: his name and number go on the shirt

  /* Where things are on the screen, for everything drawn in 2D on top. */
  at(x, y, z) { return this.vp ? G.project(this.vp, this.W, this.H, x, y, z) : [-1e5, -1e5, 0]; }
  _P(x, y, z) { return this.at(x, y, z); }
  px(x, y) { return this.at(x, y, 0)[0]; }
  py(y, z) { return this.at(this.cam.fx || 0, y, z)[1]; }
  ps(y) { return this.at(this.cam.fx || 0, y, 0)[2]; }

  /* Choose the shot: the TV camera following play, behind the ball for a set piece, the touchline for a replay, close in on a scorer. */
  _shot(m, dt, o) {
    var c = this.cam, b = m.ball, aspect = this.W / this.H, bh = m.behind || null, s, kind = 'tv', i;
    var hero = !bh && m.state === 'goal' && m.party && m.stateT > 0.55 ? m.party.star : null;
    if (this.spy) { s = this.spy; kind = 'spy'; }
    else if (bh) { s = G.behindShot(bh, aspect); kind = 'behind'; }
    else if (o.zoom && o.zoom > 1.2) { s = G.replayShot(b.x, b.y, aspect); kind = 'replay'; }
    else {
      var fx = b.x + clamp(b.vx * 0.3, -5, 5), fy = b.y, zoom = 1;
      if (m.state === 'restart' && m.restart && m.restart.placed) {
        var rt = m.restart.type; fx = b.x;
        if (rt === 'penalty') zoom = 1.15; else if (rt === 'corner') { fx = (b.x > 0 ? 1 : -1) * (HX - 13); fy = b.y * 0.42; } else if (rt === 'goalkick') fx = b.x * 0.8;
      }
      if (m.state === 'shootout') { fx = m.so.end * (HX - 12); fy = 0; zoom = 1.3; }
      if (m.state === 'goal') zoom = 1.12;
      if (o.lock && !o.lock.off && m.state === 'play') { var lf = G.lockFocus(fx, fy, o.lock.x, o.lock.y); fx = lf.x; fy = lf.y; zoom *= lf.zoom; }      // one player only: keep him in the picture
      if (this.cutNext || this.shotKind !== 'tv') { c.fx = fx; c.fy = fy; c.zoom = zoom; }
      else { var k = 1 - Math.exp(-dt * 4.2); c.fx += (fx - c.fx) * k; c.fy += (fy - c.fy) * k; c.zoom += (zoom - c.zoom) * (1 - Math.exp(-dt * 2.2)); }
      s = G.tvShot(c.fx, c.fy, c.zoom, aspect);
    }
    var cut = this.cutNext || kind !== this.shotKind;
    // the scorer's close-up: the camera travels down to him, follows him exactly while he celebrates, and cuts back when play goes on
    if (kind !== 'tv' || (!hero && this.close > 0)) { if (this.close > 0) cut = true; this.close = 0; }
    else if (hero) { this.close = cut ? 1 : Math.min(1, this.close + dt / 0.9); this.star = hero; }
    if (this.close > 0) {
      var hs = G.heroShot(this.star, aspect), e = this.close * this.close * (3 - 2 * this.close), mixv = function (a, z) { return [a[0] + (z[0] - a[0]) * e, a[1] + (z[1] - a[1]) * e, a[2] + (z[2] - a[2]) * e]; };
      s = { eye: mixv(s.eye, hs.eye), tgt: mixv(s.tgt, hs.tgt), fov: s.fov + (hs.fov - s.fov) * e };
    }
    this.cutNow = cut; this.cutNext = false; this.shotKind = kind;
    this.eye = s.eye.slice(); this.tgt = s.tgt.slice(); this.fov = s.fov;
    var tg = this.tgt.slice();
    if (this.shake > 0.01 && !this.calm) { tg[0] += Math.cos(this.t * 55) * this.shake * 0.3; tg[2] += Math.sin(this.t * 70) * this.shake * 0.35; }
    this.vp = G.viewProj({ eye: this.eye, tgt: tg, fov: this.fov }, aspect);
    c.x = this.eye[0]; c.y = this.eye[1]; c.z = this.eye[2];
  }

  _inst(a, b, r0, r1, ref, flat, col, pat, col2, extra) {
    if (this.icount >= MAXI) return;
    var d = this.idata, k = this.icount++ * 20, c = rgb(col), c2 = rgb(col2 || col), sc = this.grow, ox = this.growX, oy = this.growY;      // grow: the limb is scaled about a point on the ground
    d[k] = ox + (a[0] - ox) * sc; d[k + 1] = oy + (a[1] - oy) * sc; d[k + 2] = a[2] * sc; d[k + 3] = r0 * sc; d[k + 4] = ox + (b[0] - ox) * sc; d[k + 5] = oy + (b[1] - oy) * sc; d[k + 6] = b[2] * sc; d[k + 7] = r1 * sc;
    d[k + 8] = ref[0]; d[k + 9] = ref[1]; d[k + 10] = ref[2]; d[k + 11] = flat; d[k + 12] = c[0]; d[k + 13] = c[1]; d[k + 14] = c[2]; d[k + 15] = pat;
    d[k + 16] = c2[0]; d[k + 17] = c2[1]; d[k + 18] = c2[2]; d[k + 19] = extra;
  }
  /* Every limb of every player, the ball, the goal frames and the poles, written out for one draw. */
  _fill(m, dt) {
    var b = m.ball, X = [1, 0, 0], i, k, e, s, P = m.players;
    this.icount = 0; this.grow = FIG;
    for (i = 0; i < P.length; i++) {
      var p = P[i]; if (p.off) continue;      // sent off
      var sk = G.skeleton(p, p.role === 'GK' && b.owner === p && b.held), L = G.parts(sk, p, this.kits[p.team], p.team * 11 + p.idx);
      this.growX = p.x; this.growY = p.y;      // each figure is enlarged about the spot he stands on
      for (k = 0; k < L.length; k++) { var q = L[k]; this._inst(q.a, q.b, q.r0, q.r1, q.ref, q.flat, q.col, q.pattern, q.col2, q.pattern === 6 ? q.split : q.num); }
    }
    var O = m.officials || [], rk = this.kits[2] || this.kits[0];      // the referee and his assistants are built like players, in their own colour and with no number
    for (i = 0; i < O.length; i++) {
      p = O[i]; L = G.parts(G.skeleton(p, false), p, rk, -1); this.growX = p.x; this.growY = p.y;
      for (k = 0; k < L.length; k++) { q = L[k]; this._inst(q.a, q.b, q.r0, q.r1, q.ref, q.flat, q.col, q.pattern, q.col2, q.pattern === 6 ? q.split : q.num); }
    }
    this.grow = 1; this.growX = this.growY = 0;
    var sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
    if (dt > 0 && sp > 0.05) {      // roll the ball about the axis across its path
      var ang = sp * dt / BALL_R, sn = Math.sin(ang / 2), dq = [-b.vy / sp * sn, b.vx / sp * sn, 0, Math.cos(ang / 2)], a = this.ballQ;
      var nq = [dq[3] * a[0] + dq[0] * a[3] + dq[1] * a[2] - dq[2] * a[1], dq[3] * a[1] - dq[0] * a[2] + dq[1] * a[3] + dq[2] * a[0], dq[3] * a[2] + dq[0] * a[1] - dq[1] * a[0] + dq[2] * a[3], dq[3] * a[3] - dq[0] * a[0] - dq[1] * a[1] - dq[2] * a[2]];
      var nl = Math.sqrt(nq[0] * nq[0] + nq[1] * nq[1] + nq[2] * nq[2] + nq[3] * nq[3]) || 1; this.ballQ = [nq[0] / nl, nq[1] / nl, nq[2] / nl, nq[3] / nl];
    }
    var bs = this.at(b.x, b.y, b.z + BALL_R)[2], br = this.ballR = bs > 0 ? clamp(2.3 * this.dpr / bs, BALL_R, BALL_R * 2.2) : BALL_R;      // far away, or on a small screen, it is drawn a little larger so that it can still be seen
    var bc = [b.x, b.y, b.z + br]; this._inst(bc, bc, br, br, X, 1, '#ffffff', 9, '#ffffff', -1);
    for (e = -1; e <= 1; e += 2) {      // goal frames
      var gx = e * HX, nx = e * (HX + 2), W = '#f4f6ff', Gy = '#c4cbe0';
      for (s = -1; s <= 1; s += 2) {
        this._inst([gx, s * GH, 0], [gx, s * GH, GZ], 0.06, 0.06, X, 1, W, 0, W, -1);
        this._inst([nx, s * GH, 0], [nx, s * GH, GZ], 0.035, 0.035, X, 1, Gy, 0, Gy, -1); this._inst([gx, s * GH, GZ], [nx, s * GH, GZ], 0.035, 0.035, [0, 1, 0], 1, Gy, 0, Gy, -1);
      }
      this._inst([gx, -GH, GZ], [gx, GH, GZ], 0.06, 0.06, X, 1, W, 0, W, -1); this._inst([nx, -GH, GZ], [nx, GH, GZ], 0.03, 0.03, X, 1, Gy, 0, Gy, -1);
    }
    for (e = -1; e <= 1; e += 2) for (s = -1; s <= 1; s += 2) this._inst([e * HX, s * HY, 0], [e * HX, s * HY, 1.5], 0.025, 0.02, X, 1, '#e9edf7', 0, '#e9edf7', -1);
    this.shadowN = this.icount;
    for (i = 0; i < 4; i++) { var Lp = G.LIGHTS[i]; this._inst([Lp[0], Lp[1], 0], [Lp[0], Lp[1], Lp[2] - 2], 0.7, 0.45, X, 1, '#141b33', 0, '#141b33', -1); }
    // flags come out when an end is singing or has just scored: a pole, and two bands of cloth in the club's colours trailing behind it
    for (i = 0; i < this.spots.length && !this.calm; i++) {
      var f = this.spots[i], hot = this._jump(f.side); if (hot < 0.08) continue;
      var kit = this.kits[f.side], up = Math.min(1, hot * 1.6), sw = this.t * 3.1 + f.p, lean = Math.sin(sw) * 0.5, Lh = 2.9 * f.s * up, dir = Math.cos(sw) > 0 ? -1 : 1;
      var top = [f.base[0] + f.along[0] * lean * Lh * 0.6, f.base[1] + f.along[1] * lean * Lh * 0.6, f.base[2] + Lh], w = 2.1 * f.s * up, h = 1.35 * f.s * up, wave = Math.sin(this.t * 9 + f.p) * h * 0.13;
      this._inst(f.base, top, 0.035, 0.03, X, 1, '#e1e6f5', 10, '#e1e6f5', -1);
      for (k = 0; k < 2; k++) {
        var z0 = top[2] - h * (0.25 + 0.5 * k), a0 = [top[0] + f.along[0] * dir * h * 0.25, top[1] + f.along[1] * dir * h * 0.25, z0], a1 = [top[0] + f.along[0] * dir * w, top[1] + f.along[1] * dir * w, z0 + wave];
        this._inst(a0, a1, h * 0.25, h * 0.25, [0, 0, 1], 0.08, k === f.c ? kit.shirt : kit.trim, 10, kit.shirt, -1);
      }
    }
    /* The people round the pitch, each from a dozen simple limbs: only those in the picture are worked out. They come last, and
       are drawn from a lighter shape than the players. */
    this.liteFrom = this.icount; this.sideSeen = 0;
    if (this.sideKits && this.vp) {
      var cast = G.sideline(this.cast, this.t, { goal: m.state === 'goal' && m.party ? m.party.team : -1, t: m.stateT || 0 }), W = this.W, H = this.H;
      for (i = 0; i < cast.length; i++) {
        var fg = cast[i], sp = fg.p, on = this.at(sp.x, sp.y, 1);
        if (!(on[2] > 0) || on[0] < -90 || on[0] > W + 90 || on[1] < -140 || on[1] > H + 90) continue;
        L = G.partsLite(G.skeleton(sp, false), sp, this.sideKits[fg.kit]); this.grow = FIG * fg.c.scale; this.growX = sp.x; this.growY = sp.y; this.sideSeen++;
        for (k = 0; k < L.length; k++) { q = L[k]; this._inst(q.a, q.b, q.r0, q.r1, q.ref, q.flat, q.col, q.pattern, q.col2, q.pattern === 6 ? q.split : q.num); }
      }
      this.grow = 1; this.growX = this.growY = 0;
    }
  }

  _world(m, dt, o) {
    var gl = this.gl, pg = this.pg, vp = this.vp, i, bt, u, self = this;
    if (this.fresh || !this.tex.fans0) this._pictures(m);
    this._fill(m, dt);
    gl.viewport(0, 0, this.W, this.H); gl.clearColor(0.016, 0.024, 0.055, 1); gl.clearStencil(0); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.disable(gl.STENCIL_TEST);
    // the stadium first, so that the grass, which costs the most to work out, is skipped wherever a stand covers it
    u = pg.stat.u; gl.useProgram(pg.stat.p); gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform1f(u.uT, this.t); gl.uniform1f(u.uRoar, this.calm ? 0 : this.roar); gl.uniform1i(u.uTex, 0); gl.uniform1f(u.uAlpha, 1); gl.activeTexture(gl.TEXTURE0);
    gl.bindVertexArray(this.vaoStatic);
    var MODE = { flat: 0, fans0: 1, fans1: 1, board: 2, lamp: 4, net: 3 }, draw = function (name) { for (var k = 0; k < self.batches.length; k++) { bt = self.batches[k]; if (bt.name === name && bt.count) { gl.uniform1i(u.uMode, MODE[name]); gl.drawArrays(gl.TRIANGLES, bt.first, bt.count); } } };
    draw('flat');
    gl.uniform1f(u.uBeat, this.beat);
    for (i = 0; i < 2; i++) {      // the people of each end: what they are doing depends on whether they are singing, celebrating or have just been scored against
      var mood = this.mood(i), fk = this.fanKits[i], ca = rgb(fk.shirt), cb = rgb(fk.trim);
      gl.bindTexture(gl.TEXTURE_2D, this.tex['fans' + i]); gl.uniform1f(u.uSing, mood.sing); gl.uniform1f(u.uCheer, mood.cheer); gl.uniform1f(u.uSad, mood.sad); gl.uniform1f(u.uTifo, mood.tifo);
      gl.uniform3f(u.uColA, ca[0], ca[1], ca[2]); gl.uniform3f(u.uColB, cb[0], cb[1], cb[2]); gl.uniform1i(u.uPat, Math.max(0, ['plain', 'stripes', 'hoops', 'halves', 'sash'].indexOf(fk.pattern)));
      draw('fans' + i);
    }
    gl.bindTexture(gl.TEXTURE_2D, this.tex.board); draw('board'); draw('lamp');
    this._cloth(); gl.bindVertexArray(this.cloth.vao); gl.uniform1i(u.uMode, 5);
    for (i = 0; i < 2; i++) if (this.clothOn[i]) { gl.bindTexture(gl.TEXTURE_2D, this.tex['cloth' + i]); gl.drawArrays(gl.TRIANGLES, i * CLOTH_N * 6, CLOTH_N * 6); }
    // the ground, between the stands
    u = pg.ground.u; gl.useProgram(pg.ground.p); gl.uniformMatrix4fv(u.uVP, false, vp);
    var ctrl = o.ctrl && m.state !== 'goal' && !m.behind ? o.ctrl : null; gl.uniform4f(u.uMark, ctrl ? ctrl.x : 0, ctrl ? ctrl.y : 0, 0.62, ctrl ? 0.95 : 0);
    var ctrl2 = o.ctrl2 && m.state !== 'goal' && !m.behind ? o.ctrl2 : null; gl.uniform4f(u.uMark2, ctrl2 ? ctrl2.x : 0, ctrl2 ? ctrl2.y : 0, 0.62, ctrl2 ? 0.95 : 0);
    gl.bindVertexArray(this.vaoGround); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    // players, ball, posts: first their shadows from four lights, each darkening a spot of grass once, then themselves
    u = pg.mesh.u; gl.useProgram(pg.mesh.p); gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform3fv(u.uEye, this.eye);
    var q = this.ballQ, x = q[0], y = q[1], z = q[2], w = q[3];
    gl.uniformMatrix3fv(u.uBall, false, [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]);
    var Lf = []; for (i = 0; i < 4; i++) Lf.push(G.LIGHTS[i][0], G.LIGHTS[i][1], G.LIGHTS[i][2]); gl.uniform3fv(u.uLight, Lf);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tex.num); gl.uniform1i(u.uNum, 1); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.tex.front); gl.uniform1i(u.uFront, 2); gl.activeTexture(gl.TEXTURE0);
    gl.bindVertexArray(this.vaoMesh); gl.bindBuffer(gl.ARRAY_BUFFER, this.ibuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.idata, 0, this.icount * 20);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.enable(gl.STENCIL_TEST); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE); gl.uniform1f(u.uShadow, 1);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -4);      // shadows lie on the grass: nudge them toward the camera so they never flicker into it
    for (i = 0; i < 5; i++) {      // the fifth is straight overhead: the dark patch right under a body
      gl.stencilFunc(gl.NOTEQUAL, i + 1, 0xff); gl.uniform3fv(u.uL, i < 4 ? SHADOW_LIGHTS[i] : [this.tgt[0], this.tgt[1], 900]); gl.uniform1f(u.uDark, i < 4 ? 0.2 : 0.3);
      gl.drawElementsInstanced(gl.TRIANGLES, this.capN, gl.UNSIGNED_SHORT, 0, this.shadowN);
    }
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.STENCIL_TEST); gl.disable(gl.BLEND); gl.depthMask(true); gl.uniform1f(u.uShadow, 0);
    gl.drawElementsInstanced(gl.TRIANGLES, this.capN, gl.UNSIGNED_SHORT, 0, this.liteFrom);
    if (this.icount > this.liteFrom) {      // the people round the pitch: the same instances from where the players' end, drawn with the lighter limb
      gl.bindVertexArray(this.vaoLite); gl.bindBuffer(gl.ARRAY_BUFFER, this.ibuf);
      for (i = 0; i < 5; i++) gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, 80, this.liteFrom * 80 + i * 16);
      gl.drawElementsInstanced(gl.TRIANGLES, this.capLoN, gl.UNSIGNED_SHORT, 0, this.icount - this.liteFrom);
    }
    // see-through things last: the nets, then the glare of the lamps
    u = pg.stat.u; gl.useProgram(pg.stat.p); gl.bindVertexArray(this.vaoStatic); gl.enable(gl.BLEND); gl.depthMask(false);
    gl.bindTexture(gl.TEXTURE_2D, this.tex.net); gl.uniform1f(u.uAlpha, 0.62); draw('net'); gl.uniform1f(u.uAlpha, 1);
    u = pg.glow.u; gl.useProgram(pg.glow.p); gl.blendFunc(gl.ONE, gl.ONE); gl.uniformMatrix4fv(u.uV, false, vp.view); gl.uniformMatrix4fv(u.uP, false, vp.proj); gl.uniform1f(u.uGain, 0.8 + 0.05 * Math.sin(this.t * 3));
    gl.bindVertexArray(this.vaoGlow); gl.drawArrays(gl.TRIANGLES, 0, this.glowN);
    gl.disable(gl.BLEND); gl.depthMask(true); gl.bindVertexArray(null);
  }

  /* The streak behind a finesse or power shot, and a short blur behind any ball that is really travelling. */
  _streak(m) {
    var T = this.trail, ctx = this.ctx, b = m.ball, i, r0 = this.ballR || BALL_R, sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy); ctx.lineCap = 'round';
    if (T.length > 2) {
      var hot = this.trailKind === 'power';
      for (i = 1; i < T.length; i++) {
        var a = this.at(T[i - 1][0], T[i - 1][1], T[i - 1][2] + r0), c = this.at(T[i][0], T[i][1], T[i][2] + r0), k = i / T.length; if (a[2] <= 0 || c[2] <= 0) continue;
        ctx.strokeStyle = (hot ? 'rgba(255,255,255,' : 'rgba(255,198,84,') + (k * (hot ? 0.75 : 0.65)).toFixed(2) + ')'; ctx.lineWidth = Math.max(2.3 * this.dpr, r0 * c[2]) * (hot ? 2.1 : 1.2) * (0.3 + 0.7 * k);
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); ctx.stroke();
      }
    }
    if (sp > 17 && !b.owner) {
      var p0 = this.at(b.x, b.y, b.z + r0), p1 = this.at(b.x - b.vx / sp * 0.9, b.y - b.vy / sp * 0.9, Math.max(0, b.z + r0 - b.vz * 0.018));
      if (p0[2] > 0 && p1[2] > 0) { ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = r0 * p0[2] * 1.5; ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke(); }
    }
  }

  draw(m, dt, o) {
    var ctx = this.ctx, W = this.W, H = this.H, t0 = performance.now(); o = o || {};
    this.t += dt; this.spinBox = null; this.flash = Math.max(0, this.flash - dt * 1.6); this.shake = Math.max(0, this.shake - dt * 1.4); this.roar = Math.max(0, this.roar - dt * 0.28);
    if (this.tifo > 0 && (m.state === 'play' || m.time > 1.5)) this.tifo = Math.max(0, this.tifo - dt / 3.2);      // the cards come down once the ball is rolling
    var bh = m.behind || null, ball = m.ball;
    if (!!bh !== !!this.bv) { this.cutNext = true; this.trail.length = 0; }
    this.bv = bh ? { x: bh.x, y: bh.y, ux: bh.ux, uy: bh.uy, rx: bh.uy, ry: -bh.ux } : null;
    this._shot(m, dt, o);
    if (ball.kind && !ball.owner && (m.state === 'play' || (bh && m.state !== 'restart'))) { if (dt > 0) { this.trail.push([ball.x, ball.y, ball.z]); if (this.trail.length > 16) this.trail.shift(); } this.trailKind = ball.kind; }
    else if (this.trail.length && dt > 0) this.trail.splice(0, 2);
    if (!this.lost) this._world(m, dt, o);
    // on top, in 2D: the same names, arrows, bars and radar as the classic picture
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H);
    this._streak(m);
    if (bh) this._setPiece(m, m, o, bh.ux >= 0 ? 1 : -1);
    var ctrl = o.ctrl || null;
    if (o.hint && o.hint !== ctrl && !bh) this._chevron(o.hint, 'rgba(255,255,255,0.85)', 0.75);
    if (ctrl && m.state !== 'goal') this._marker(ctrl, m, o);
    if (o.ctrl2 && m.state !== 'goal' && !bh) this._marker(o.ctrl2, m, o, Renderer.P2);
    this._paper(m, dt); this._aim(o.aim); if (o.aim2) this._aim(o.aim2, true); this._names(m, o, dt); this._pops(dt);
    if (this.calm) this.shake = 0;
    if (this.vig) { ctx.globalAlpha = 0.7; ctx.drawImage(this.vig, 0, 0, W, H); ctx.globalAlpha = 1; }
    if (this.flash > 0) { ctx.fillStyle = 'rgba(255,244,214,' + (this.flash * 0.22).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); }
    if (o.hud && !bh && o.radar !== false) this._hud(m, o); else this.radarBox = null;
    this.frames++; this.frameMs += (performance.now() - t0 - this.frameMs) * 0.1;
  }
}

root.Renderer3D = Renderer3D;
})(typeof window !== 'undefined' ? window : globalThis);
