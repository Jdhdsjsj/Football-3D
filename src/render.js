/* Floodlight Cup: drawing. A shift-lens TV camera on a 2D canvas: the camera looks straight across the pitch
   from the near stand, so every point scales by f / depth and nothing needs a 3D library. */
(function (root) {
'use strict';
var S = root.Sim, C = S.C, HX = C.HX, HY = C.HY, GH = C.GOAL_HALF, GZ = C.GOAL_H;

var NONE = {};
var TV_Z = 26;      // how high the TV camera sits, in metres
var SKIN = ['#f3cfae', '#e6b48a', '#cf9567', '#a9744a', '#7d5233', '#573823'];
var HAIR = ['#17120f', '#34231a', '#5f3d22', '#a97c42', '#d8bd77', '#7d828c', '#0d0d0f'];
var BOOTS = ['#0d0f16', '#0d0f16', '#f2f4fb', '#0d0f16', '#ffbe3b', '#ff5a4d', '#0d0f16', '#49d0a0', '#f2f4fb'];
var BOOT_PICK = ['#0d0f16', '#f2f4fb', '#ffbe3b', '#ff5a4d', '#49d0a0'];      // the boots a player of my own can be given
/* A player's hair and boots: his own if he was given some, otherwise the ones that fall to his place in the side. */
function hairOf(p) { return HAIR[(p.hair >= 0 ? p.hair : (p.look || 0) * 7 + (p.id || 0)) % HAIR.length]; }
function bootsOf(p) { return p.boots >= 0 ? BOOT_PICK[p.boots % BOOT_PICK.length] : BOOTS[((p.look || 0) + (p.id || 0)) % BOOTS.length]; }
var P2 = '#4fd8ff';      // the second player's marker, when two people play
var SPONSORS = ['FLOODLIGHT CUP', 'KICKOFF COLA', 'TURF & CO', 'ELEVEN ENERGY', 'HALF-TIME PIES', 'CORNER FLAG AIR', 'NIGHT LEAGUE', 'TOUCHLINE BANK'];
var BOARD_COL = ['#ffbe3b', '#e8eefc', '#ff5a4d', '#49d0a0', '#e8eefc', '#6fb7ff', '#ffbe3b', '#e8eefc'];

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function shade(hex, k) {
  var r = parseInt(hex.substr(1, 2), 16), g = parseInt(hex.substr(3, 2), 16), b = parseInt(hex.substr(5, 2), 16);
  if (k < 0) { r *= 1 + k; g *= 1 + k; b *= 1 + k; } else { r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; }
  return 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
}
function lum(hex) { return (parseInt(hex.substr(1, 2), 16) * 0.3 + parseInt(hex.substr(3, 2), 16) * 0.59 + parseInt(hex.substr(5, 2), 16) * 0.11) / 255; }

/* Names above heads. Each label is { x: middle, y: bottom edge, w, h, pri }. The important ones go down first; a label that
   would cover another moves up a line, or two, and if there is still no room it is left out for now. */
var Labels = {
  place: function (list, W, H) {
    var done = [], order = list.slice().sort(function (a, b) { return b.pri - a.pri; });
    order.forEach(function (l) {
      l.show = false; l.dy = 0;
      if (l.x + l.w / 2 < 0 || l.x - l.w / 2 > W || l.y - l.h < 0 || l.y > H + l.h) return;
      for (var step = 0; step < 3 && !l.show; step++) {
        var dy = -step * l.h * 1.04, free = true;
        for (var i = 0; i < done.length && free; i++) { var o = done[i]; if (Math.abs(l.x - o.x) < (l.w + o.w) / 2 && l.y + dy - l.h < o.y + o.dy && o.y + o.dy - o.h < l.y + dy) free = false; }
        if (free) { l.show = true; l.dy = dy; done.push(l); }
      }
    });
  }
};

/* ---------------------------------------------------------------- the people in the stands
   Sixteen different supporters, each drawn in five poses, on one sheet: a cell is FAN.W by FAN.H pixels and shows one of them from
   the waist up (0.64 m by 1.28 m, so a hundred pixels to the metre), with room above the head for arms and scarves.
   Poses: 0 standing, 1 arms up, 2 clapping overhead, 3 a scarf held up, 4 hands on the head. Columns are people, rows are poses.
   The 3D stands put one of these in every seat and move each on its own; the classic picture is painted from them. */
var FAN = { W: 64, H: 128, N: 16, POSES: 5 }, JACKETS = ['#1d2440', '#2a2f3a', '#3a3f52', '#4b3b34', '#26402f', '#59607a', '#d9dde8', '#6a2f37'];
/* Who each of the sixteen is: decided once from the dice, so that both ends have the same mix of people in their own colours. */
function fanLooks(rng) {
  var out = [], i;
  for (i = 0; i < FAN.N; i++) {
    var top = rng(), hair = rng(), child = i === 5 || i === 12;
    out.push({ skin: SKIN[Math.floor(rng() * SKIN.length)], hair: HAIR[Math.floor(rng() * HAIR.length)], style: hair < 0.36 ? 'short' : hair < 0.5 ? 'bald' : hair < 0.7 ? 'long' : hair < 0.84 ? 'cap' : 'beanie',
      top: top < 0.46 ? 'shirt' : top < 0.6 ? 'trim' : top < 0.86 ? 'jacket' : 'hoodie', jacket: JACKETS[Math.floor(rng() * JACKETS.length)], scarf: rng() < 0.4, sleeves: rng() < 0.55,
      wide: (child ? 0.8 : 0.92 + rng() * 0.2), tall: child ? 17 : Math.round((rng() - 0.5) * 9) });
  }
  return out;
}
/* One supporter in one pose, in a cell whose top left corner is the origin. kit: his club's shirt, trim and pattern. */
function drawFan(g, L, pose, kit) {
  var cx = FAN.W / 2, sh = 74 + L.tall, sw = 21 * L.wide, ww = 17.5 * L.wide, hy = sh - 17 * (L.tall > 12 ? 0.9 : 1), hr = L.tall > 12 ? 8.4 : 9.6, EDGE = 'rgba(6,9,22,0.6)', s, k;
  var shirt = kit.shirt, trim = kit.trim, team = L.top === 'shirt' || L.top === 'trim', body = L.top === 'shirt' ? shirt : L.top === 'trim' ? trim : L.top === 'jacket' ? L.jacket : '#8d93a6';
  var sleeve = team && !L.sleeves ? null : (L.top === 'shirt' ? kit.sleeve || shirt : body);      // null: short sleeves, the arm is bare below them
  var torso = function () { g.beginPath(); g.moveTo(cx - sw, sh + 5); g.quadraticCurveTo(cx - sw, sh - 3, cx - sw + 7, sh - 4); g.lineTo(cx + sw - 7, sh - 4); g.quadraticCurveTo(cx + sw, sh - 3, cx + sw, sh + 5); g.lineTo(cx + ww, FAN.H); g.lineTo(cx - ww, FAN.H); g.closePath(); };
  /* an arm: shoulder, elbow, hand; the sleeve to the elbow (or all the way), then skin, then the hand */
  var arm = function (side, ex, ey, hx, hy2) {
    var x0 = cx + side * (sw - 3), y0 = sh + 2, X1 = cx + side * ex, X2 = cx + side * hx;
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = EDGE; g.lineWidth = 10.5; g.beginPath(); g.moveTo(x0, y0); g.lineTo(X1, ey); g.lineTo(X2, hy2); g.stroke();
    g.strokeStyle = sleeve || L.skin; g.lineWidth = 8; g.beginPath(); g.moveTo(x0, y0); g.lineTo(X1, ey); g.lineTo(X2, hy2); g.stroke();
    if (!sleeve) { g.strokeStyle = body === shirt ? kit.sleeve || shirt : body; g.lineWidth = 8.6; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + (X1 - x0) * 0.62, y0 + (ey - y0) * 0.62); g.stroke(); }
    g.fillStyle = EDGE; g.beginPath(); g.arc(X2, hy2, 5.6, 0, 6.2832); g.fill(); g.fillStyle = L.skin; g.beginPath(); g.arc(X2, hy2, 4.4, 0, 6.2832); g.fill();
  };
  var up = pose === 1 || pose === 2 || pose === 3;
  var reach = Math.min(sw + 6, 25);
  if (up) for (s = -1; s <= 1; s += 2) { if (pose === 1) arm(s, Math.min(sw + 5, 25), sh - 20, reach, sh - 47); else if (pose === 2) arm(s, sw + 2, sh - 24, 4.5, sh - 52); else arm(s, sw + 1, sh - 22, Math.min(sw + 3, 25), sh - 49); }      // raised arms go behind the head
  if (pose === 4) for (s = -1; s <= 1; s += 2) arm(s, Math.min(sw + 8, 26), sh - 15, 7, hy - hr * 0.95);      // hands on his head: the arms pass behind it
  if (L.style === 'long') { g.fillStyle = EDGE; g.beginPath(); g.ellipse(cx, hy + 6, hr + 4.2, hr + 10, 0, 0, 6.2832); g.fill(); g.fillStyle = L.hair; g.beginPath(); g.ellipse(cx, hy + 6, hr + 3, hr + 8.8, 0, 0, 6.2832); g.fill(); }      // long hair falls behind the shoulders
  // the body
  g.fillStyle = EDGE; g.save(); g.translate(0, 0); torso(); g.lineWidth = 3; g.strokeStyle = EDGE; g.stroke(); g.restore();
  g.save(); torso(); g.clip(); g.fillStyle = body; g.fillRect(0, 0, FAN.W, FAN.H);
  if (L.top === 'shirt') {      // the club's own shirt, as the game draws it for the players
    g.fillStyle = trim;
    if (kit.pattern === 'stripes') for (k = -3; k <= 3; k += 2) g.fillRect(cx + k * 6.2 - 3.1, 0, 6.2, FAN.H);
    else if (kit.pattern === 'hoops') for (k = 0; k < 5; k += 2) g.fillRect(0, sh + 4 + k * 9, FAN.W, 9);
    else if (kit.pattern === 'halves') g.fillRect(cx, 0, FAN.W, FAN.H);
    else if (kit.pattern === 'sash') { g.beginPath(); g.moveTo(cx - sw - 2, sh - 4); g.lineTo(cx - sw + 13, sh - 4); g.lineTo(cx + ww + 3, FAN.H); g.lineTo(cx + ww - 14, FAN.H); g.closePath(); g.fill(); }
    g.strokeStyle = trim; g.lineWidth = 2.4; g.beginPath(); g.arc(cx, sh - 6, 7.5, 0.25, Math.PI - 0.25); g.stroke();      // the collar
  } else if (L.top === 'jacket') { g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(cx, sh - 4); g.lineTo(cx, FAN.H); g.stroke(); g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.moveTo(cx - 8, sh - 4); g.lineTo(cx, sh + 9); g.lineTo(cx + 8, sh - 4); g.closePath(); g.fill(); }
  else if (L.top === 'hoodie') { g.fillStyle = 'rgba(0,0,0,0.18)'; g.beginPath(); g.ellipse(cx, sh - 2, 13, 7, 0, 0, 6.2832); g.fill(); g.fillRect(cx - 9, sh + 26, 18, 12); }
  g.restore();
  if (pose === 0) for (s = -1; s <= 1; s += 2) arm(s, sw + 1, sh + 24, sw - 1, sh + 45);      // arms by his sides
  // neck and head
  g.fillStyle = EDGE; g.fillRect(cx - 5.2, sh - 9, 10.4, 8); g.fillStyle = L.skin; g.fillRect(cx - 4, sh - 10, 8, 9);
  g.fillStyle = EDGE; g.beginPath(); g.ellipse(cx, hy, hr + 1.3, hr * 1.14 + 1.3, 0, 0, 6.2832); g.fill();
  g.fillStyle = L.skin; g.beginPath(); g.ellipse(cx, hy, hr, hr * 1.14, 0, 0, 6.2832); g.fill();
  g.fillStyle = 'rgba(20,12,10,0.78)'; g.fillRect(cx - 4.6, hy - 0.5, 2.2, 2.4); g.fillRect(cx + 2.4, hy - 0.5, 2.2, 2.4);      // eyes
  g.strokeStyle = 'rgba(60,20,20,0.7)'; g.lineWidth = 1.3; g.beginPath(); if (up) g.ellipse(cx, hy + 5.6, 2.6, 2.1, 0, 0, 6.2832); else if (pose === 4) g.arc(cx, hy + 7.6, 2.6, Math.PI * 1.15, Math.PI * 1.85); else { g.moveTo(cx - 2.6, hy + 5.4); g.lineTo(cx + 2.6, hy + 5.4); }
  if (up) { g.fillStyle = 'rgba(60,20,20,0.75)'; g.fill(); } else g.stroke();      // singing, mouths are open
  // hair or a hat
  if (L.style === 'short' || L.style === 'long') { g.fillStyle = L.hair; g.beginPath(); g.ellipse(cx, hy - 2.2, hr + 0.6, hr * 1.02, 0, Math.PI * 1.02, Math.PI * 1.98); g.quadraticCurveTo(cx, hy - hr * 0.42, cx - hr - 0.6, hy - 2.2); g.fill(); }
  else if (L.style === 'cap') { g.fillStyle = team ? trim : shirt; g.beginPath(); g.ellipse(cx, hy - 3.4, hr + 0.9, hr * 0.98, 0, Math.PI, Math.PI * 2); g.fill(); g.fillRect(cx - hr - 2.5, hy - 4.6, 2 * hr + 5, 2.6); g.fillStyle = team ? shirt : trim; g.fillRect(cx - 2, hy - hr - 3.6, 4, 3); }
  else if (L.style === 'beanie') { g.fillStyle = shirt; g.beginPath(); g.ellipse(cx, hy - 3, hr + 1.2, hr * 1.12, 0, Math.PI, Math.PI * 2); g.fill(); g.fillStyle = trim; g.fillRect(cx - hr - 1.2, hy - 6.2, 2 * hr + 2.4, 3.4); g.beginPath(); g.arc(cx, hy - hr * 1.12 - 3.6, 3, 0, 6.2832); g.fill(); }
  if (pose === 4) for (s = -1; s <= 1; s += 2) { g.fillStyle = EDGE; g.beginPath(); g.arc(cx + s * 6.5, hy - hr * 0.98, 5.4, 0, 6.2832); g.fill(); g.fillStyle = L.skin; g.beginPath(); g.arc(cx + s * 6.5, hy - hr * 0.98, 4.2, 0, 6.2832); g.fill(); }      // and the hands lie on top
  // a scarf round the neck, in the club's two colours
  if (L.scarf && pose !== 3) {
    for (k = 0; k < 5; k++) { g.fillStyle = k % 2 ? trim : shirt; g.fillRect(cx - 10 + k * 4, sh - 7, 4, 5.4); }
    for (k = 0; k < 5; k++) { g.fillStyle = k % 2 ? shirt : trim; g.fillRect(cx + 3.5, sh - 2 + k * 4.4, 5.6, 4.4); }
    g.strokeStyle = EDGE; g.lineWidth = 0.9; g.strokeRect(cx - 10, sh - 7, 20, 5.4); g.strokeRect(cx + 3.5, sh - 2, 5.6, 22);
  }
  if (pose === 3) {      // the scarf held out over his head: it fills the width of his place, so that a row of them is one long band
    var y0 = sh - 56, n = 8, w = FAN.W / n;
    g.fillStyle = EDGE; g.fillRect(0, y0 - 1.2, FAN.W, 12.4);
    for (k = 0; k < n; k++) { g.fillStyle = k % 2 ? trim : shirt; g.fillRect(k * w, y0, w, 10); }
    g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(0, y0, FAN.W, 2.4);
    for (s = -1; s <= 1; s += 2) { g.fillStyle = EDGE; g.beginPath(); g.arc(cx + s * Math.min(sw + 3, 25), sh - 50, 5.6, 0, 6.2832); g.fill(); g.fillStyle = L.skin; g.beginPath(); g.arc(cx + s * Math.min(sw + 3, 25), sh - 50, 4.4, 0, 6.2832); g.fill(); }
  }
  // the floodlights come from above: lighter at the top, darker towards the waist
  g.save(); g.globalCompositeOperation = 'source-atop'; var sheen = g.createLinearGradient(0, 0, 0, FAN.H); sheen.addColorStop(0, 'rgba(255,255,255,0.10)'); sheen.addColorStop(0.5, 'rgba(255,255,255,0)'); sheen.addColorStop(1, 'rgba(0,0,12,0.34)'); g.fillStyle = sheen; g.fillRect(0, 0, FAN.W, FAN.H); g.restore();
}
/* The whole sheet for one club: who by column, what he is doing by row. doc: where to make the canvas (a page). */
function fansSheet(kit, seed, doc) {
  var cv = (doc || document).createElement('canvas'), g = cv.getContext('2d'), looks = fanLooks(S.makeRng(seed || 31)), v, p;
  cv.width = FAN.W * FAN.N; cv.height = FAN.H * FAN.POSES;
  for (p = 0; p < FAN.POSES; p++) for (v = 0; v < FAN.N; v++) {
    g.save(); g.translate(v * FAN.W, p * FAN.H); g.beginPath(); g.rect(0, 0, FAN.W, FAN.H); g.clip();      // nobody reaches into his neighbour's cell
    var one = (doc || document).createElement('canvas'), og = one.getContext('2d'); one.width = FAN.W; one.height = FAN.H; drawFan(og, looks[v], p, kit); g.drawImage(one, 0, 0);
    g.restore();
  }
  return cv;
}

class Renderer {
  constructor(canvas, opt) {
    this.cv = canvas; this.ctx = canvas.getContext('2d', { alpha: !!(opt && opt.overlay) }); this.is3d = false;
    this.cam = { x: 0, y: -66, z: TV_Z, f: 1000, hz: 0, fx: 0, fy: 0, zoom: 1 };
    this.W = 0; this.H = 0; this.dpr = 1; this.t = 0; this.flash = 0; this.shake = 0; this.roar = 0; this.cutNext = true;
    this.kits = null; this.list = []; this.font = 'sans-serif'; this.nameFont = 'sans-serif';
    this.tags = {}; this.tagA = []; this.tagY = []; this.labels = []; this.pops = []; this.paper = []; this.trail = []; this.trailKind = null; this.aim = null; this.cutNow = true; this.calm = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); for (var i = 0; i < 22; i++) { this.tagA.push(0); this.tagY.push(0); }
    this.board = document.createElement('canvas');
    this.vig = null;
    // each end has its own fans: 0 is the home end (left), 1 the away end (right)
    this.fanKits = [{ shirt: '#3b4468', trim: '#56607f', pattern: 'plain' }, { shirt: '#3b4468', trim: '#56607f', pattern: 'plain' }]; this.fans = [fansSheet(this.fanKits[0], 31), fansSheet(this.fanKits[1], 31)]; this.tifo = 0;
    this.crowds = [this._texCrowd(this.fans[0], 77), this._texCrowd(this.fans[1], 78)];
    this.banners = [null, null]; this.words = null; this.sing = [0, 0]; this.beat = 0; this.roarSide = -1; this.flags = this._flagSpots();
    this._texBoard();
    this.resize();
  }

  resize() {
    var w = this.cv.clientWidth || 1280, h = this.cv.clientHeight || 720;
    var dpr = Math.min(root.devicePixelRatio || 1, 2);
    while (w * dpr * h * dpr > 2600000 && dpr > 1) dpr -= 0.25;
    this.dpr = dpr; this.W = this.cv.width = Math.round(w * dpr); this.H = this.cv.height = Math.round(h * dpr);
    this._texVignette();
  }

  /* words: what each end has written on its banner, already in capitals */
  setMatch(m, words) {
    var k = this.kits = root.Teams.kitsFor(m.teams[0].data, m.teams[1].data);
    this.fanKits = [m.teams[0].data.kit || k[0], m.teams[1].data.kit || k[1]];      // the people in the stands wear their club's own colours, whatever shirt the team has had to change into
    this.fans = [fansSheet(this.fanKits[0], 31), fansSheet(this.fanKits[1], 31)]; this.tifo = 1;      // and the home end holds up its cards until the match is under way
    this.crowds = [this._texCrowd(this.fans[0], 77), this._texCrowd(this.fans[1], 78)];
    this.words = words || null; this._texBanners();
    this.sing = [0, 0]; this.beat = 0; this.roarSide = -1;
    this.cutNext = true; this.flash = 0; this.shake = 0; this.roar = 0; this.tags = {}; this.pops = []; this.paper = []; this.trail = [];
  }
  setFont(f, names) { this.font = f; if (names) this.nameFont = names; this.tags = {}; this._texBoard(); this._texBanners(); }
  cut() { this.cutNext = true; }
  renamed() { this.tags = {}; }      // a substitute has come on: the name tags are made again

  /* A name painted once at the size it is needed. kind: 0 anyone, 1 the player you control, 2 a scorer celebrating. */
  _tag(p, kind) {
    var key = p.name + '|' + kind + '|' + this.dpr, c = this.tags[key]; if (c) return c;
    var cv = c = this.tags[key] = document.createElement('canvas'), g = cv.getContext('2d'), px = Math.round([12, 14.5, 21][kind] * this.dpr), f = (kind ? 700 : 600) + ' ' + px + 'px ' + this.nameFont;
    g.font = f; cv.width = Math.ceil(g.measureText(p.name).width + px * 0.7); cv.height = Math.ceil(px * 1.24);
    g.font = f; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.strokeStyle = 'rgba(6,10,24,0.92)'; g.lineWidth = px * 0.3; g.fillStyle = kind ? '#ffd27a' : '#f4f6ff';
    g.strokeText(p.name, cv.width / 2, px * 0.96); g.fillText(p.name, cv.width / 2, px * 0.96); return cv;
  }

  /* Top of the power bar: above the player's arrow, and above his name when names are on. */
  _barY(p, names) { return this.at(p.x, p.y, 2.15)[1] - (names === 'off' ? 24 : 41) * this.dpr; }

  /* Names above heads. show: 'all', 'mine' or 'off'. The man you control, the ball carrier and whoever a pass is aimed at always get theirs first. */
  _names(m, o, dt) {
    var show = o.names || 'all', list = [], b = m.ball, dpr = this.dpr, ctx = this.ctx, star = m.state === 'goal' && m.party ? m.party.star : null, i, p, l, sel = o.ctrl || null, sel2 = o.ctrl2 || null, now = this.cutNow;
    if (show !== 'off') for (i = 0; i < 22; i++) {
      p = m.players[i]; if (p.off) continue; if (p.state === 'dive' || (show === 'mine' && !(m.teams[p.team] && m.teams[p.team].isHuman) && p !== star) || (star && p !== star && m.stateT > 0.5)) continue;
      if (m.state === 'shootout' && p !== m.so.taker && p !== m.so.gk) continue;
      if (this.bv && !this.is3d && p.y < this.cam.y + 2) continue;      // behind the camera
      var low = p.state === 'down' || p.state === 'slide', top = this.at(p.x, p.y, low ? 1.05 : 1.98 + (p.act === 'cheer' || p.act === 'pump' ? 0.5 : p.act === 'flip' ? 0.9 : 0)), u = top[2]; if (u <= 0) continue;
      var mineNow = p === sel || p === sel2, kind = p === star ? 2 : mineNow ? 1 : 0, cv = this._tag(p, kind), y = top[1] - 2 * dpr;
      if (mineNow && !star) y -= Math.max(5 * dpr, 0.3 * u) * 1.1 + 6 * dpr;      // clear of the arrow
      var d = Math.sqrt((p.x - b.x) * (p.x - b.x) + (p.y - b.y) * (p.y - b.y));
      list.push({ p: p, cv: cv, x: top[0], y: y, w: cv.width - 4 * dpr, h: cv.height - 2 * dpr, pri: (mineNow || p === star ? 1000 : p === b.owner ? 500 : p === b.passTarget || p === o.hint ? 400 : 0) + (p.team === m.human ? 12 : 0) + (this.tagA[i] > 0.5 ? 4 : 0) - d * 0.3 });
    }
    // nothing may cover the power bar
    for (i = 0; i < 2; i++) { var who = i ? sel2 : sel; if (who && who.charging && m.state !== 'goal') { var sb = this.at(who.x, who.y, 2.15); list.push({ p: null, x: sb[0], y: this._barY(who, show) + 9 * dpr, w: Math.max(44 * dpr, 1.5 * sb[2]) + 6 * dpr, h: 12 * dpr, pri: 3000 }); } }
    Labels.place(list, this.W, this.H); this.labels = list = list.filter(function (l) { return l.p; });
    var seen = {}, k = now ? 1 : 1 - Math.exp(-dt * 14);
    for (i = list.length - 1; i >= 0; i--) {
      l = list[i]; var id = l.p.id; seen[id] = true;
      this.tagA[id] += ((l.show ? 1 : 0) - this.tagA[id]) * k; this.tagY[id] += (l.dy - this.tagY[id]) * k;
      if (this.tagA[id] < 0.04) continue;
      ctx.globalAlpha = this.tagA[id] * (l.pri >= 400 ? 1 : 0.88); ctx.drawImage(l.cv, Math.round(l.x - l.cv.width / 2), Math.round(l.y + this.tagY[id] - l.cv.height));
    }
    for (i = 0; i < 22; i++) if (!seen[i]) { this.tagA[i] = 0; this.tagY[i] = 0; }
    ctx.globalAlpha = 1;
  }

  /* Paper in the scorers' colours, falling for as long as the celebration lasts. */
  _paper(m, dt) {
    var q = m.state === 'goal' && m.stateT > 0.5 ? m.party : null, L = this.paper, W = this.W, H = this.H, ctx = this.ctx, i, p;
    if (!q || this.calm) { L.length = 0; return; }
    if (!L.length) { var k = this.kits[q.team], c = [k.shirt, k.trim, '#f4f6ff', k.shirt]; for (i = 0; i < 80; i++) L.push({ x: Math.random() * W, y: -Math.random() * H * 1.1, vx: (Math.random() - 0.5) * 0.06, vy: 0.16 + Math.random() * 0.16, r: Math.random() * 6.3, w: (4 + Math.random() * 5) * this.dpr, c: c[i % 4] }); }
    for (i = 0; i < L.length; i++) {
      p = L[i]; p.y += p.vy * H * dt; p.x += (p.vx + Math.sin(p.r) * 0.02) * W * dt; p.r += dt * 5; if (p.y > H) { p.y = -8; p.x = Math.random() * W; }
      if (p.y < 0) continue; ctx.fillStyle = p.c; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r * 0.6); ctx.fillRect(-p.w / 2, -p.w * 0.28 * Math.abs(Math.cos(p.r)), p.w, p.w * 0.56 * Math.abs(Math.cos(p.r)) + 1); ctx.restore();
    }
  }

  /* Where an assisted shot is heading, while the power builds. */
  _aim(a, second) {      // second: the other player's marker, in his colour; it is not the one the first player's hints go by
    if (!second) this.aim = a || null; if (!a) return; var col = second ? P2 : '#ffbe3b';
    var ctx = this.ctx, q = this.at(a.x, a.y, a.z), X = q[0], Y = q[1], u = q[2], r = Math.max(6 * this.dpr, 0.34 * u) * (1 + 0.12 * Math.sin(this.t * 14));
    ctx.lineWidth = 4 * this.dpr; ctx.strokeStyle = 'rgba(6,10,24,0.75)'; ctx.beginPath(); ctx.ellipse(X, Y, r * 0.8, r, 0, 0, 6.2832); ctx.stroke();
    ctx.lineWidth = 2 * this.dpr; ctx.strokeStyle = col; ctx.stroke(); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(X, Y, 2.2 * this.dpr, 0, 6.2832); ctx.fill();
  }

  /* The name of a skill move, rising from the player who has just done it. */
  pop(text, p) { this.pops.push({ text: text, p: p, t: 0 }); if (this.pops.length > 3) this.pops.shift(); }
  _pops(dt) {
    var ctx = this.ctx, dpr = this.dpr, self = this;
    this.pops = this.pops.filter(function (q) { q.t += dt; return q.t < 1.1; });
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round'; ctx.font = '900 ' + Math.round(19 * dpr) + 'px ' + this.font;
    this.pops.forEach(function (q) {
      var g0 = self.at(q.p.x, q.p.y, 0), X = g0[0], Y = g0[1] + 22 * dpr - Math.min(1, q.t * 5) * 4 * dpr; ctx.globalAlpha = Math.min(1, (1.1 - q.t) * 4);
      ctx.strokeStyle = 'rgba(6,10,24,0.9)'; ctx.lineWidth = 5 * dpr; ctx.strokeText(q.text.toUpperCase(), X, Y); ctx.fillStyle = '#ffbe3b'; ctx.fillText(q.text.toUpperCase(), X, Y);
    });
    ctx.globalAlpha = 1;
  }
  goal(side) { this.flash = 1; this.shake = 1; this.roar = 1; this.roarSide = side === undefined ? -1 : side; }

  /* ---------------------------------------------------------------- textures */
  /* The classic picture's crowd: eighteen rows of supporters from one end's sheet, painted once. Each stands in front of the row
     behind, so only heads and shoulders show further back; a few have their arms or their scarves up. It wraps from side to side. */
  _texCrowd(sheet, seed) {
    var K = 2, cv = document.createElement('canvas'), w = cv.width = 1024 * K, h = cv.height = 256 * K, g = cv.getContext('2d');
    var rng = S.makeRng(seed), rows = 18, rh = h / rows, fw = 10 * K, fh = fw * 2, r, x;
    g.fillStyle = '#0b1022'; g.fillRect(0, 0, w, h);
    for (r = 0; r < rows; r++) for (x = (r % 2) * fw / 2 - fw; x < w; x += fw) {
      if (rng() < 0.05) continue;
      var v = Math.floor(rng() * FAN.N), k = rng(), pose = k < 0.07 ? 1 : k < 0.11 ? 3 : 0, y = (r + 1) * rh - fh * 0.8;
      g.drawImage(sheet, v * FAN.W, pose * FAN.H, FAN.W, FAN.H, x, y, fw, fh);
      if (x + fw > w) g.drawImage(sheet, v * FAN.W, pose * FAN.H, FAN.W, FAN.H, x - w, y, fw, fh);      // the man on the seam is on both sides of it
    }
    var veil = g.createLinearGradient(0, 0, 0, h); veil.addColorStop(0, 'rgba(6,9,22,0.5)'); veil.addColorStop(1, 'rgba(6,9,22,0)'); g.fillStyle = veil; g.fillRect(0, 0, w, h);      // the rows at the back are further from the lights
    return cv;
  }

  /* The fans' cheer painted on a long cloth, in their own colours. */
  _texBanners() {
    this.banners = [null, null];
    if (!this.words || !this.kits) return;
    for (var i = 0; i < 2; i++) {
      var text = this.words[i], k = this.kits[i]; if (!text) continue;
      var cv = document.createElement('canvas'), g = cv.getContext('2d'), h = 60, font = '900 40px ' + this.font;
      g.font = font; var tw = Math.ceil(g.measureText(text).width), w = clamp(tw + 56, 260, 1100);
      cv.width = w; cv.height = h; g.font = font;
      var paper = k.shirt, inks = [k.trim, '#ffffff', '#0a1024'], ink = inks[0], c;
      for (var j = 0; j < 3; j++) { ink = inks[j]; c = Math.abs(lum(ink) - lum(paper)); if (c > (j ? 0.4 : 0.34)) break; }
      g.fillStyle = paper; g.fillRect(0, 0, w, h);
      g.fillStyle = ink; g.globalAlpha = 0.9; g.fillRect(0, 4, w, 3); g.fillRect(0, h - 7, w, 3); g.globalAlpha = 1;
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 3, w - 30);
      g.fillStyle = 'rgba(0,0,0,0.10)'; for (var f = 0; f < w; f += 46) g.fillRect(f, 0, 14, h);   // folds
      this.banners[i] = cv;
    }
  }

  _flagSpots() {
    var rng = S.makeRng(4242), out = [];
    for (var i = 0; i < 2; i++) for (var n = 0; n < 9; n++) out.push({ side: i, x: (i ? 1 : -1) * (5 + rng() * 48), z: 1.6 + rng() * 3.2, p: rng() * 6.28, c: n % 2, s: 0.85 + rng() * 0.4 });
    return out;
  }

  _texBoard() {
    var cv = this.board, w = cv.width = 2048, h = cv.height = 48, g = cv.getContext('2d'), n = SPONSORS.length, seg = w / n;
    g.fillStyle = '#070b18'; g.fillRect(0, 0, w, h);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 30px ' + this.font;
    for (var i = 0; i < n; i++) {
      g.fillStyle = i % 2 ? '#0c1226' : '#0a0f20'; g.fillRect(i * seg, 0, seg, h);
      g.fillStyle = BOARD_COL[i]; g.fillText(SPONSORS[i], i * seg + seg / 2, h / 2 + 2, seg - 24);
    }
    g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(0, 0, w, 2);
  }

  _texVignette() {
    var cv = document.createElement('canvas'); cv.width = 256; cv.height = 144;
    var g = cv.getContext('2d'), gr = g.createRadialGradient(128, 80, 50, 128, 72, 170);
    gr.addColorStop(0, 'rgba(4,8,20,0)'); gr.addColorStop(1, 'rgba(4,8,20,0.6)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 144);
    this.vig = cv;
  }

  /* ---------------------------------------------------------------- projection */
  px(x, y) { return this.W * 0.5 + (x - this.cam.x) * this.cam.f / (y - this.cam.y); }
  py(y, z) { return this.cam.hz + (this.cam.z - z) * this.cam.f / (y - this.cam.y); }
  ps(y) { return this.cam.f / (y - this.cam.y); }
  /* Where a point of the world is on the screen: [x, y, pixels to a metre there]. Everything drawn over the pitch goes through this,
     so that the same names, arrows and bars work for the 3D camera too. */
  at(x, y, z) { return [this.px(x, y), this.py(y, z), this.ps(y)]; }

  _camera(m, dt, o) {
    var c = this.cam, b = m.ball, W = this.W, H = this.H;
    var fx = b.x + clamp(b.vx * 0.3, -5, 5), fy = b.y, zoom = 1;
    if (m.state === 'restart' && m.restart && m.restart.placed) {
      var rt = m.restart.type; fx = b.x;
      if (rt === 'penalty') zoom = 1.15;
      else if (rt === 'corner') { fx = (b.x > 0 ? 1 : -1) * (HX - 13); fy = b.y * 0.42; }
      else if (rt === 'goalkick') fx = b.x * 0.8;
    }
    if (m.state === 'shootout') { fx = m.so.end * (HX - 12); fy = 0; zoom = 1.3; }
    if (m.state === 'goal') { zoom = 1.12; var hero = m.party && m.party.star; if (hero && m.stateT > 0.55) { fx = hero.x + clamp(hero.vx * 0.25, -2, 2); fy = hero.y + 2.4; zoom = 1.95; } }      // close in, with the fans behind him
    if (o && o.lock && !o.lock.off && m.state === 'play' && root.Scene3D) { var lf = root.Scene3D.lockFocus(fx, fy, o.lock.x, o.lock.y); fx = lf.x; fy = lf.y; zoom *= lf.zoom; }      // one player only: keep him in the picture
    if (o && o.zoom) zoom *= o.zoom;      // replays come in closer
    this.cutNow = this.cutNext;
    if (this.cutNext) { c.fx = fx; c.fy = fy; c.zoom = zoom; this.cutNext = false; }
    else {
      var k = 1 - Math.exp(-dt * 4.2);
      c.fx += (fx - c.fx) * k; c.fy += (fy - c.fy) * k; c.zoom += (zoom - c.zoom) * (1 - Math.exp(-dt * 2.2));
    }
    c.f = Math.min(W * 1.13, H * 2.12) * c.zoom;
    c.z = TV_Z;      // the view from behind the ball moves the camera down; this puts it back
    c.y = -66 + c.fy * 0.3;
    var D = c.fy - c.y, visHalf = W * 0.5 * D / c.f, lim = Math.max(0, HX + 11 - visHalf);
    c.x = clamp(c.fx, -lim, lim);
    c.hz = H * (0.56 - 0.15 * c.fy / HY) - c.z * c.f / D;
    if (this.shake > 0.01) { c.hz += Math.sin(this.t * 70) * this.shake * 5 * this.dpr; c.x += Math.cos(this.t * 55) * this.shake * 0.25; }
  }

  /* ---------------------------------------------------------------- scene */
  draw(m, dt, o) {
    var ctx = this.ctx, W = this.W, H = this.H; o = o || {};
    this.t += dt; this.spinBox = null;
    this.flash = Math.max(0, this.flash - dt * 1.6); this.shake = Math.max(0, this.shake - dt * 1.4); this.roar = Math.max(0, this.roar - dt * 0.28);
    if (this.tifo > 0 && (m.state === 'play' || m.time > 1.5)) this.tifo = Math.max(0, this.tifo - dt / 3.2);      // the cards come down once the ball is rolling
    var bh = m.behind || null;
    if (!!bh !== !!this.bv) { this.cutNext = true; this.trail.length = 0; }
    if (bh) { this._drawBehind(m, dt, o, bh); return; }
    this.bv = null;
    this._camera(m, dt, o);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#070b18'; ctx.fillRect(0, 0, W, H);
    this._farStand();
    this._ground();
    this._pitch();
    this._endStand(1); this._endStand(-1);
    this._boards();
    var ball = m.ball;      // remember where a finesse or power shot has been
    if (ball.kind && !ball.owner && m.state === 'play') { if (dt > 0) { this.trail.push([ball.x, ball.y, ball.z]); if (this.trail.length > 16) this.trail.shift(); } this.trailKind = ball.kind; }
    else if (this.trail.length && dt > 0) this.trail.splice(0, 2);
    this._shadows(m);
    this._sprites(m, o);
    this._paper(m, dt); this._aim(o.aim); if (o.aim2) this._aim(o.aim2, true); this._names(m, o, dt); this._pops(dt);
    if (this.calm) this.shake = 0;
    if (this.vig) { ctx.globalAlpha = 1; ctx.drawImage(this.vig, 0, 0, W, H); }
    if (this.flash > 0) { ctx.fillStyle = 'rgba(255,244,214,' + (this.flash * 0.22).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); }
    if (o.hud && o.radar !== false) this._hud(m, o); else this.radarBox = null;
  }

  /* What the people of one end are doing: sing (0 to 1, how loudly they are singing), cheer (their side has just scored), sad (the
     other side has), tifo (the cards the home end holds up before kick-off: 1 all up, 0 all down). Nothing moves for a player who
     has asked for less motion. */
  mood(side) {
    if (this.calm) return { sing: 0, cheer: 0, sad: 0, tifo: 0 };
    var mine = this.roarSide < 0 || this.roarSide === side;
    return { sing: this.sing[side], cheer: mine ? this.roar : 0, sad: mine ? 0 : this.roar, tifo: side === 0 ? this.tifo : 0 };
  }
  /* How hard one end is jumping, 0 to 1. */
  _jump(side) { return Math.min(1, this.sing[side] * 0.85 + (this.roarSide < 0 || this.roarSide === side ? this.roar : 0)); }

  /* One tier of seats: rows row0 .. row0 + rows of the crowd picture. When an end sings, its rows bounce with the drum. */
  _tier(y, z0, z1, bright, row0, rows) {
    var ctx = this.ctx, s = this.ps(y), tileM = 64, tw = tileM * s, TW = this.crowds[0].width, sh = this.crowds[0].height / 18;
    var top = this.py(y, z1), bot = this.py(y, z0), rh = (bot - top) / rows;
    if (bot < 0 || top > this.H) return;
    for (var xm = -128; xm < 128; xm += tileM) {
      var X = this.px(xm, y), side = xm < 0 ? 0 : 1, amp = this._jump(side) * rh * 0.6, tex = this.crowds[side];
      if (X > this.W || X + tw < 0) continue;
      if (amp < 0.5) { ctx.drawImage(tex, 0, row0 * sh, TW, rows * sh, X, top, tw + 1, bot - top); continue; }
      for (var r = 0; r < rows; r++) {
        var off = Math.abs(Math.sin(Math.PI * this.beat + r * 0.5)) * amp, take = Math.min(1.6, 18 - row0 - r);
        ctx.drawImage(tex, 0, (row0 + r) * sh, TW, take * sh, X, top + r * rh - off, tw + 1, take * rh);
      }
    }
    if (bright < 1) { ctx.fillStyle = 'rgba(5,8,20,' + (1 - bright).toFixed(2) + ')'; ctx.fillRect(0, top - rh, this.W, bot - top + rh); }
    ctx.fillStyle = '#0b1124'; ctx.fillRect(this.px(-0.7, y), top, 1.4 * s, bot - top);   // the aisle between the two ends
  }

  _banner(i) {
    var cv = this.banners[i]; if (!cv) return;
    var ctx = this.ctx, y = 43.9, s = this.ps(y), hot = this._jump(i), hM = 2.7, wM = Math.min(46, hM * cv.width / cv.height), x0 = (i ? 1 : -1) * 28 - wM / 2, n = Math.ceil(cv.width / 9), sw = cv.width / n, dw = wM / n;
    var top = this.py(y, 7.9), h = hM * s;
    if (this.px(x0 + wM, y) < 0 || this.px(x0, y) > this.W || top + h < 0) return;
    ctx.globalAlpha = 0.86 + 0.14 * Math.min(1, hot * 2);
    for (var j = 0; j < n; j++) {
      var lift = Math.sin(this.t * (1.6 + hot * 5) - j / n * 8.5) * (0.07 + hot * 0.24) * s - (hot > 0.05 ? Math.abs(Math.sin(Math.PI * this.beat)) * hot * 0.3 * s : 0);
      ctx.drawImage(cv, j * sw, 0, sw, cv.height, this.px(x0 + j * dw, y), top + lift, dw * s + 1, h);
    }
    ctx.globalAlpha = 1;
  }

  /* Flags come out when an end is singing or has just scored. */
  _waveFlags() {
    var ctx = this.ctx, y = 43.8, s = this.ps(y);
    for (var i = 0; i < this.flags.length; i++) {
      var f = this.flags[i], hot = this._jump(f.side); if (hot < 0.08) continue;
      var k = this.kits[f.side], X = this.px(f.x, y), up = Math.min(1, hot * 1.6), Y = this.py(y, f.z), lean = Math.sin(this.t * 3.1 + f.p) * 0.5, L = 2.9 * s * f.s * up;
      if (X < -4 * s || X > this.W + 4 * s) continue;
      var tx = X + lean * L * 0.6, ty = Y - L, w = 2.1 * s * f.s * up, h = 1.35 * s * f.s * up, dir = Math.cos(this.t * 3.1 + f.p) > 0 ? 1 : -1;
      ctx.strokeStyle = 'rgba(225,230,245,0.8)'; ctx.lineWidth = Math.max(1, 0.06 * s); ctx.beginPath(); ctx.moveTo(X, Y); ctx.lineTo(tx, ty); ctx.stroke();
      for (var b = 0; b < 2; b++) {
        ctx.fillStyle = b === f.c ? k.shirt : k.trim; ctx.beginPath();
        for (var e = 0; e <= 6; e++) { var u = e / 6, wx = tx + dir * w * u, wy = ty + b * h * 0.5 + Math.sin(this.t * 9 + f.p - u * 4) * h * 0.13 * u; if (e) ctx.lineTo(wx, wy); else ctx.moveTo(wx, wy); }
        for (e = 6; e >= 0; e--) { u = e / 6; ctx.lineTo(tx + dir * w * u, ty + (b + 1) * h * 0.5 + Math.sin(this.t * 9 + f.p - u * 4) * h * 0.13 * u); }
        ctx.closePath(); ctx.fill();
      }
    }
  }

  _farStand() {
    var ctx = this.ctx, W = this.W;
    // sky above the roof, then roof, then three tiers stepping back
    var roofTop = this.py(64, 30), roofBot = this.py(64, 21);
    if (roofBot > 0) {
      var sky = ctx.createLinearGradient(0, 0, 0, Math.max(1, roofTop));
      sky.addColorStop(0, '#050814'); sky.addColorStop(1, '#101a3a');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, Math.max(0, roofTop));
      ctx.fillStyle = '#0a0f22'; ctx.fillRect(0, roofTop, W, roofBot - roofTop);
      // floodlight banks on the roof edge
      for (var i = -2; i <= 2; i++) {
        var lx = this.px(i * 42, 64), ly = this.py(64, 28.5), ls = this.ps(64);
        if (lx < -200 || lx > W + 200) continue;
        var gl = ctx.createRadialGradient(lx, ly, 0, lx, ly, 26 * ls);
        gl.addColorStop(0, 'rgba(235,242,255,0.55)'); gl.addColorStop(0.25, 'rgba(190,210,255,0.16)'); gl.addColorStop(1, 'rgba(190,210,255,0)');
        ctx.fillStyle = gl; ctx.fillRect(lx - 26 * ls, ly - 26 * ls, 52 * ls, 52 * ls);
        ctx.fillStyle = '#f4f8ff'; ctx.fillRect(lx - 5 * ls, ly - 1.1 * ls, 10 * ls, 2.2 * ls);
      }
    }
    this._tier(58, 14, 21, 0.62, 0, 7);
    this._tier(51, 7.5, 14.4, 0.8, 6, 7);
    this._tier(44, 1.2, 7.8, 1, 10, 7);
    // LED ribbons on the tier fronts
    ctx.fillStyle = 'rgba(255,190,59,0.55)';
    var r1 = this.py(51, 7.5), r2 = this.py(58, 14), th = Math.max(1, this.ps(51) * 0.28);
    ctx.fillRect(0, r1 - th, W, th); ctx.fillRect(0, r2 - th, W, th);
    if (this.kits) { this._waveFlags(); this._banner(0); this._banner(1); }
    ctx.fillStyle = '#0b1124'; var wt = this.py(44, 1.2), wb = this.py(44, 0); ctx.fillRect(0, wt, W, wb - wt + 1);
    if (!this.calm) {      // cameras going off in the crowd, more of them when there is something to see
      var top = this.py(58, 21), n = 1 + Math.round(this.roar * 10), k, fy, fx2, fr;
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      for (k = 0; k < n; k++) { if (Math.random() > 0.35 + this.roar * 0.5) continue; fx2 = Math.random() * W; fy = top + Math.random() * (wt - top); fr = (1 + Math.random() * 1.6) * this.dpr; ctx.beginPath(); ctx.moveTo(fx2 - fr * 2, fy); ctx.lineTo(fx2, fy - fr * 0.6); ctx.lineTo(fx2 + fr * 2, fy); ctx.lineTo(fx2, fy + fr * 0.6); ctx.closePath(); ctx.moveTo(fx2, fy - fr * 2); ctx.lineTo(fx2 + fr * 0.6, fy); ctx.lineTo(fx2, fy + fr * 2); ctx.lineTo(fx2 - fr * 0.6, fy); ctx.closePath(); ctx.fill(); }
    }
  }

  _ground() {
    var ctx = this.ctx, W = this.W, H = this.H, top = this.py(44, 0);
    var g = ctx.createLinearGradient(0, top, 0, H);
    g.addColorStop(0, '#173f2b'); g.addColorStop(1, '#0f2c1e');
    ctx.fillStyle = g; ctx.fillRect(0, top, W, H - top + 1);
  }

  _quad(x0, y0, x1, y1) {
    var ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(this.px(x0, y1), this.py(y1, 0)); ctx.lineTo(this.px(x1, y1), this.py(y1, 0));
    ctx.lineTo(this.px(x1, y0), this.py(y0, 0)); ctx.lineTo(this.px(x0, y0), this.py(y0, 0));
    ctx.closePath();
  }

  _line(pts, closed) {
    var ctx = this.ctx;
    ctx.beginPath();
    for (var i = 0; i < pts.length; i += 2) { var X = this.px(pts[i], pts[i + 1]), Y = this.py(pts[i + 1], 0); if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); }
    if (closed) ctx.closePath();
    ctx.stroke();
  }

  _arc(cx, cy, r, a0, a1) {
    var pts = [], n = 28;
    for (var i = 0; i <= n; i++) { var a = a0 + (a1 - a0) * i / n; pts.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
    this._line(pts, false);
  }

  _pitch() {
    var ctx = this.ctx, i;
    // apron, then mown stripes
    ctx.fillStyle = '#1d6a39'; this._quad(-HX - 4, -HY - 4, HX + 4, HY + 4); ctx.fill();
    for (i = 0; i < 20; i++) {
      var x0 = -HX + i * 5.25;
      if (this.px(x0 + 5.25, -HY) < 0 && this.px(x0 + 5.25, HY) < 0) continue;
      if (this.px(x0, -HY) > this.W && this.px(x0, HY) > this.W) continue;
      ctx.fillStyle = i % 2 ? '#2b8a48' : '#257d40';
      this._quad(x0, -HY, x0 + 5.25, HY); ctx.fill();
    }
    // mown the other way too, so the stripes cross
    for (i = 0; i < 13; i += 2) { var yb = -HY + i * 5.231; ctx.fillStyle = 'rgba(255,255,235,0.04)'; this._quad(-HX, yb, HX, Math.min(HY, yb + 5.231)); ctx.fill(); }
    // worn grass in the goalmouths and the centre circle
    var self = this, patch = function (x, y, rx, ry, col) { var s0 = self.ps(y), Kp = self.cam.z / (y - self.cam.y); ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(self.px(x, y), self.py(y, 0), rx * s0, Math.max(1, ry * s0 * Kp), 0, 0, 6.2832); ctx.fill(); };
    patch(-HX + 3, 0, 3.2, 4.6, 'rgba(96,84,40,0.10)'); patch(HX - 3, 0, 3.2, 4.6, 'rgba(96,84,40,0.10)'); patch(-HX + 2, 0, 1.6, 3, 'rgba(96,84,40,0.08)'); patch(HX - 2, 0, 1.6, 3, 'rgba(96,84,40,0.08)'); patch(0, 0, 2.2, 2.2, 'rgba(96,84,40,0.06)');
    // light falls off toward the far side
    var gt = this.py(HY, 0), gb = this.py(-HY, 0), g = ctx.createLinearGradient(0, gt, 0, gb);
    g.addColorStop(0, 'rgba(6,14,30,0.30)'); g.addColorStop(0.5, 'rgba(6,14,30,0.02)'); g.addColorStop(1, 'rgba(255,255,230,0.05)');
    ctx.fillStyle = g; this._quad(-HX - 4, -HY - 4, HX + 4, HY + 4); ctx.fill();
    // markings
    ctx.strokeStyle = 'rgba(244,248,255,0.86)'; ctx.lineJoin = 'round'; ctx.lineCap = 'butt';
    ctx.lineWidth = Math.max(1.3 * this.dpr, this.ps(0) * 0.11);
    this._line([-HX, -HY, HX, -HY, HX, HY, -HX, HY], true);
    this._line([0, -HY, 0, HY]);
    this._arc(0, 0, C.CIRCLE, 0, 6.2832);
    for (var e = -1; e <= 1; e += 2) {
      var gx = e * HX;
      this._line([gx, -C.BOX_HY, gx - e * C.BOX_X, -C.BOX_HY, gx - e * C.BOX_X, C.BOX_HY, gx, C.BOX_HY]);
      this._line([gx, -9.16, gx - e * C.SIX_X, -9.16, gx - e * C.SIX_X, 9.16, gx, 9.16]);
      var a = Math.acos((C.BOX_X - C.PEN) / C.CIRCLE), mid = e > 0 ? Math.PI : 0;
      this._arc(gx - e * C.PEN, 0, C.CIRCLE, mid - a, mid + a);
      this._arc(gx, -HY, 1, e > 0 ? Math.PI / 2 : 0, e > 0 ? Math.PI : Math.PI / 2);
      this._arc(gx, HY, 1, e > 0 ? Math.PI : -Math.PI / 2, e > 0 ? Math.PI * 1.5 : 0);
      this._dot(gx - e * C.PEN, 0);
    }
    this._dot(0, 0);
    // the shadow each goal throws: the net on the grass behind the line, the posts and bar in front of it
    for (e = -1; e <= 1; e += 2) {
      var x0 = e * HX, x1 = e * (HX + 2.1);
      ctx.fillStyle = 'rgba(3,10,8,0.16)'; this._quad(Math.min(x0, x1), -GH - 0.3, Math.max(x0, x1), GH + 0.3); ctx.fill();
      ctx.strokeStyle = 'rgba(3,10,8,0.16)'; ctx.lineWidth = Math.max(1.5, this.ps(0) * 0.14); ctx.lineCap = 'round';
      this._line([x0 - e * 1.5, -GH + 0.9, x0 - e * 1.5, GH - 0.9]);      // the crossbar, thrown forward by the lights behind the goal
      this._line([x0, -GH, x0 - e * 1.5, -GH + 0.9]); this._line([x0, GH, x0 - e * 1.5, GH - 0.9]);
    }
  }

  _dot(x, y) {
    var ctx = this.ctx, s = this.ps(y), K = this.cam.z / (y - this.cam.y);
    ctx.fillStyle = 'rgba(244,248,255,0.9)'; ctx.beginPath();
    ctx.ellipse(this.px(x, y), this.py(y, 0), Math.max(1.5, s * 0.22), Math.max(1, s * 0.22 * K), 0, 0, 6.2832); ctx.fill();
  }

  /* A stand behind each goal, drawn as vertical slices so it converges with the pitch. */
  _endStand(e) {
    var ctx = this.ctx, X = e * (HX + 14), n = 34, y0 = -44, y1 = 44, dy = (y1 - y0) / n;
    var near = this.px(X, y0), far = this.px(X, y1);
    if ((near < 0 && far < 0) || (near > this.W && far > this.W)) return;
    var self = this, Pt = function (y, z) { return [self.px(X, y), self.py(y, z)]; };
    var a0 = Pt(y0, 0), a1 = Pt(y1, 0), a2 = Pt(y1, 19), a3 = Pt(y0, 19);
    ctx.save(); ctx.beginPath(); ctx.moveTo(a0[0], a0[1]); ctx.lineTo(a1[0], a1[1]); ctx.lineTo(a2[0], a2[1]); ctx.lineTo(a3[0], a3[1]); ctx.closePath(); ctx.clip();
    ctx.fillStyle = '#0b1124'; ctx.fillRect(Math.min(near, far) - 2, 0, Math.abs(far - near) + 4, this.H);
    for (var i = 0; i < n; i++) {
      var ya = y0 + i * dy, yb = ya + dy, ym = ya + dy / 2;
      var xa = this.px(X, ya), xb = this.px(X, yb), l = Math.min(xa, xb), w = Math.abs(xb - xa) + 0.8;
      if (l > this.W || l + w < 0) continue;
      var top = this.py(ym, 19) - 2, bot = this.py(ym, 1.2);
      var ct = this.crowds[e < 0 ? 0 : 1], ck = ct.width / 1024; ctx.drawImage(ct, ((i * 30) % 1000) * ck, 0, 24 * ck, ct.height, l, top, w, bot - top);
      ctx.fillStyle = 'rgba(5,8,20,0.28)'; ctx.fillRect(l, top, w, bot - top);
    }
    ctx.restore();
    // wall along the foot of the stand
    var w0 = Pt(y0, 1.2), w1 = Pt(y1, 1.2);
    ctx.fillStyle = '#0b1124'; ctx.beginPath(); ctx.moveTo(a0[0], a0[1]); ctx.lineTo(a1[0], a1[1]); ctx.lineTo(w1[0], w1[1]); ctx.lineTo(w0[0], w0[1]); ctx.closePath(); ctx.fill();
    // board along the goal line
    var bx = e * (HX + 5.5);
    ctx.fillStyle = '#080d1c'; ctx.beginPath();
    ctx.moveTo(this.px(bx, -34), this.py(-34, 0)); ctx.lineTo(this.px(bx, 34), this.py(34, 0));
    ctx.lineTo(this.px(bx, 34), this.py(34, 1)); ctx.lineTo(this.px(bx, -34), this.py(-34, 1)); ctx.closePath(); ctx.fill();
    for (var k = 0; k < 6; k++) {
      var s0 = -34 + k * 11.4 + 1.5, s1 = s0 + 8.4;
      ctx.fillStyle = BOARD_COL[(k + (e > 0 ? 0 : 3)) % BOARD_COL.length]; ctx.globalAlpha = 0.85; ctx.beginPath();
      ctx.moveTo(this.px(bx, s0), this.py(s0, 0.3)); ctx.lineTo(this.px(bx, s1), this.py(s1, 0.3));
      ctx.lineTo(this.px(bx, s1), this.py(s1, 0.72)); ctx.lineTo(this.px(bx, s0), this.py(s0, 0.72)); ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  _boards() {
    var ctx = this.ctx, y = HY + 5, s = this.ps(y), top = this.py(y, 1.05), bot = this.py(y, 0), tileM = 150, tw = tileM * s;
    var scroll = (this.t * 2.2) % tileM;
    for (var xm = -300 + scroll; xm < 300; xm += tileM) {
      var X = this.px(xm, y);
      if (X > this.W || X + tw < 0) continue;
      ctx.drawImage(this.board, X, top, tw + 1, bot - top);
    }
    // hide the board beyond the stadium corners
    var l = this.px(-HX - 14, y), r = this.px(HX + 14, y);
    ctx.fillStyle = '#0b1124';
    if (l > 0) ctx.fillRect(0, top - 1, l, bot - top + 2);
    if (r < this.W) ctx.fillRect(r, top - 1, this.W - r, bot - top + 2);
  }

  /* Four floodlight masts throw four shadows from every player. */
  _shadows(m) {
    var ctx = this.ctx, c = this.cam, i, q, W2 = this.W * 0.5;
    var all = m.officials ? m.players.concat(m.officials) : m.players;
    for (i = 0; i < all.length; i++) {
      var p = all[i], D = p.y - c.y; if (D < 1.5 || p.off) continue;      // behind the camera, or sent off
      var u = c.f / D, X = W2 + (p.x - c.x) * u, Y = c.hz + c.z * u, K = c.z / D;
      if (X < -60 || X > this.W + 60) continue;
      var low = p.state === 'down' || p.state === 'slide' || p.state === 'dive', up = p.act === 'flip' ? 0.5 : p.act === 'pump' || p.act === 'cheer' ? 0.2 : 0, h = low ? 0.5 : 1.75, fade = 1 - up;
      for (q = 0; q < 4; q++) {
        var ex = (q & 1 ? 1 : -1) * 0.78 * h * 0.56 * u, ey = (q & 2 ? 1 : -1) * 0.62 * h * 0.56 * u * K, a = Math.atan2(ey, ex), L = Math.sqrt(ex * ex + ey * ey), wide = Math.max(1, (low ? 0.3 : 0.14) * u * (0.45 + K));
        ctx.fillStyle = 'rgba(3,10,8,' + (0.12 * fade).toFixed(3) + ')'; ctx.beginPath(); ctx.ellipse(X + ex * (0.5 + up), Y + ey * (0.5 + up), L * 0.5, wide, a, 0, 6.2832); ctx.fill();
        if (u > 15) { ctx.fillStyle = 'rgba(3,10,8,' + (0.09 * fade).toFixed(3) + ')'; ctx.beginPath(); ctx.ellipse(X + ex * (0.24 + up), Y + ey * (0.24 + up), L * 0.26, wide * 1.15, a, 0, 6.2832); ctx.fill(); }      // darkest near the feet
      }
      // the ground he is standing on
      var r = (low ? 0.62 : 0.25) * u * (1 - up * 0.6);
      ctx.fillStyle = 'rgba(3,10,8,' + (0.3 * fade).toFixed(3) + ')'; ctx.beginPath(); ctx.ellipse(X, Y + 0.015 * u, r, Math.max(1, r * K * 0.9), 0, 0, 6.2832); ctx.fill();
    }
    var b = m.ball, Db = b.y - c.y; if (Db < 1.2) return;
    var ub = c.f / Db, Xb = W2 + (b.x - c.x) * ub, Yb = c.hz + c.z * ub, Kb = c.z / Db, rb = Math.max(2 * this.dpr, 0.13 * ub), z = Math.min(b.z, 12), soft = 1 / (1 + z * 0.35);
    for (q = 0; q < 4; q++) {      // the higher the ball, the further its four shadows part
      var bx = (q & 1 ? 1 : -1) * 0.78 * (0.12 + z * 0.55) * ub, by = (q & 2 ? 1 : -1) * 0.62 * (0.12 + z * 0.55) * ub * Kb;
      ctx.fillStyle = 'rgba(3,10,8,' + (0.16 * soft).toFixed(3) + ')'; ctx.beginPath(); ctx.ellipse(Xb + bx, Yb + by, rb * 1.05, Math.max(1, rb * 0.5), 0, 0, 6.2832); ctx.fill();
    }
    ctx.fillStyle = 'rgba(3,10,8,' + (0.4 * soft * soft).toFixed(3) + ')'; ctx.beginPath(); ctx.ellipse(Xb, Yb, rb * 1.05, Math.max(1, rb * 0.5), 0, 0, 6.2832); ctx.fill();
  }

  _sprites(m, o) {
    var L = this.list, i; L.length = 0;
    for (i = 0; i < 22; i++) if (!m.players[i].off) L.push({ y: m.players[i].y, k: 0, r: m.players[i] });
    for (i = 0; m.officials && i < m.officials.length; i++) L.push({ y: m.officials[i].y, k: 0, r: m.officials[i] });      // the referee and his assistants
    L.push({ y: m.ball.y - 0.02, k: 1, r: m.ball });
    for (var e = -1; e <= 1; e += 2) {
      L.push({ y: GH, k: 2, r: e }); L.push({ y: 0.01, k: 3, r: e }); L.push({ y: -GH, k: 4, r: e });
      L.push({ y: HY, k: 5, r: e }); L.push({ y: -HY, k: 5, r: e });
    }
    L.sort(function (a, b) { return b.y - a.y; });
    var ctrl = o.ctrl || null, ctrl2 = o.ctrl2 || null;
    for (i = 0; i < L.length; i++) {
      var d = L[i];
      if (d.k === 0) this._player(d.r, m, d.r === ctrl || d.r === ctrl2, o);
      else if (d.k === 1) this._ball(d.r, m);
      else if (d.k === 5) this._flag(d.r * HX, d.y);
      else this._goal(d.r, d.k);
    }
    if (o.hint && o.hint !== ctrl) this._chevron(o.hint, 'rgba(255,255,255,0.85)', 0.75);
    if (ctrl && m.state !== 'goal') this._marker(ctrl, m, o);
    if (ctrl2 && m.state !== 'goal') this._marker(ctrl2, m, o, P2);
  }

  _flag(x, y) {
    var ctx = this.ctx, X = this.px(x, y), u = this.ps(y), Y = this.py(y, 0);
    if (X < -20 || X > this.W + 20) return;
    ctx.strokeStyle = '#e9edf7'; ctx.lineWidth = Math.max(1, u * 0.05); ctx.beginPath(); ctx.moveTo(X, Y); ctx.lineTo(X, Y - 1.5 * u); ctx.stroke();
    ctx.fillStyle = '#ffbe3b'; ctx.beginPath(); ctx.moveTo(X, Y - 1.5 * u); ctx.lineTo(X + 0.45 * u, Y - 1.33 * u); ctx.lineTo(X, Y - 1.15 * u); ctx.closePath(); ctx.fill();
  }

  _goal(e, part) {
    var ctx = this.ctx, gx = e * HX, bx = e * (HX + 2.0), i;
    var l = Math.min(this.px(gx, -GH), this.px(bx, -GH)), r = Math.max(this.px(gx, -GH), this.px(bx, -GH));
    if (r < -40 || l > this.W + 40) return;
    var net = 'rgba(235,240,255,0.30)', post = '#f6f8ff';
    var self = this;
    var P = function (x, y, z) { return [self.px(x, y), self.py(y, z)]; };
    var seg = function (a, b) { ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); };
    ctx.lineCap = 'round';
    if (part === 2 || part === 4) {
      var y = part === 2 ? GH : -GH, u = this.ps(y);
      ctx.strokeStyle = net; ctx.lineWidth = Math.max(0.8, this.dpr * 0.8); ctx.beginPath();
      for (i = 0; i <= 6; i++) { var xx = gx + (bx - gx) * i / 6; seg(P(xx, y, 0), P(xx, y, GZ)); }
      for (i = 1; i <= 7; i++) { var zz = GZ * i / 7; seg(P(gx, y, zz), P(bx, y, zz)); }
      ctx.stroke();
      ctx.strokeStyle = post; ctx.lineWidth = Math.max(2, u * 0.13); ctx.beginPath(); seg(P(gx, y, 0), P(gx, y, GZ)); ctx.stroke();
      ctx.strokeStyle = 'rgba(200,208,228,0.8)'; ctx.lineWidth = Math.max(1, u * 0.06); ctx.beginPath(); seg(P(bx, y, 0), P(bx, y, GZ)); seg(P(gx, y, GZ), P(bx, y, GZ)); ctx.stroke();
    } else {
      ctx.strokeStyle = net; ctx.lineWidth = Math.max(0.8, this.dpr * 0.8); ctx.beginPath();
      for (i = 0; i <= 10; i++) { var yy = -GH + 2 * GH * i / 10; seg(P(bx, yy, 0), P(bx, yy, GZ)); seg(P(gx, yy, GZ), P(bx, yy, GZ)); }
      for (i = 1; i <= 6; i++) { var z2 = GZ * i / 7; seg(P(bx, -GH, z2), P(bx, GH, z2)); }
      for (i = 1; i <= 5; i++) { var x2 = gx + (bx - gx) * i / 6; seg(P(x2, -GH, GZ), P(x2, GH, GZ)); }
      ctx.stroke();
      ctx.strokeStyle = post; ctx.lineWidth = Math.max(2, this.ps(0) * 0.13); ctx.beginPath(); seg(P(gx, -GH, GZ), P(gx, GH, GZ)); ctx.stroke();
    }
  }

  _ball(b) {
    var ctx = this.ctx, c = this.cam, D = b.y - c.y, u = c.f / D, X = this.W * 0.5 + (b.x - c.x) * u, Yg = c.hz + c.z * u;
    var r = Math.max(2.3 * this.dpr, 0.135 * u), Y = Yg - b.z * u - r, T = this.trail, i;
    if (T.length > 2) {      // the path of a finesse or power shot: amber and curved, or white and thick
      var hot = this.trailKind === 'power'; ctx.lineCap = 'round';
      for (i = 1; i < T.length; i++) {
        var k = i / T.length; ctx.strokeStyle = (hot ? 'rgba(255,255,255,' : 'rgba(255,198,84,') + (k * (hot ? 0.75 : 0.65)).toFixed(2) + ')'; ctx.lineWidth = r * (hot ? 2.1 : 1.2) * (0.3 + 0.7 * k);
        ctx.beginPath(); ctx.moveTo(this.px(T[i - 1][0], T[i - 1][1]), this.py(T[i - 1][1], T[i - 1][2]) - r); ctx.lineTo(this.px(T[i][0], T[i][1]), this.py(T[i][1], T[i][2]) - r); ctx.stroke();
      }
    }
    var sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
    if (sp > 17 && !b.owner) {
      var tx = -b.vx / sp * u * 0.9, ty = (b.vy / sp * (c.z / D) + b.vz * 0.02) * u * 0.9;
      ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = r * 1.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(X, Y); ctx.lineTo(X + tx, Y + ty); ctx.stroke();
    }
    ctx.fillStyle = '#fbfcff'; ctx.beginPath(); ctx.arc(X, Y, r, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = 'rgba(10,14,30,0.75)'; ctx.lineWidth = Math.max(1, r * 0.22); ctx.stroke();
    if (r > 3.2) { ctx.fillStyle = 'rgba(10,14,30,0.2)'; ctx.beginPath(); ctx.arc(X, Y, r * 0.95, 0.35, Math.PI - 0.35); ctx.arc(X, Y - r * 0.55, r * 1.05, Math.PI - 0.95, 0.95, true); ctx.fill(); }
    var a = (b.x + b.y) * 2.2;
    ctx.fillStyle = '#1a2036';
    ctx.beginPath(); ctx.arc(X + Math.cos(a) * r * 0.45, Y + Math.sin(a) * r * 0.45, r * 0.3, 0, 6.2832); ctx.fill();
    ctx.beginPath(); ctx.arc(X - Math.cos(a) * r * 0.5, Y - Math.sin(a) * r * 0.4, r * 0.22, 0, 6.2832); ctx.fill();
    if (r > 3.2) { ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.arc(X - r * 0.32, Y - r * 0.4, r * 0.16, 0, 6.2832); ctx.fill(); }
  }

  _player(p, m, isCtrl, o) {
    var ctx = this.ctx, c = this.cam, D = p.y - c.y, u = c.f / D;
    var X = this.W * 0.5 + (p.x - c.x) * u, Y = c.hz + c.z * u;
    if (X < -50 || X > this.W + 50 || Y < -20 || Y > this.H + 2.2 * u) return;
    var K = c.z / D, kit = this.kits[p.team], team = m.teams[p.team];
    var shirt = p.role === 'GK' ? kit.gk : kit.shirt, shorts = p.role === 'GK' ? '#15161c' : kit.shorts, socks = p.role === 'GK' ? kit.gk : kit.socks;
    var sleeve = p.role === 'GK' ? shirt : kit.sleeve || shirt, skin = SKIN[p.look % SKIN.length], hair = hairOf(p);
    var fx = Math.cos(p.face), fy = Math.sin(p.face);
    var out = 'rgba(8,12,26,0.9)';
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    if (p.state === 'down' || p.state === 'slide' || p.state === 'dive') {
      // lying figure along the facing direction
      var dir = p.state === 'dive' ? (fx >= 0 ? 1 : -1) : (fx >= 0 ? 1 : -1);
      var lift = p.state === 'dive' ? 0.55 * u * Math.min(1, p.stateT * 3) : 0;
      var by = Y - 0.22 * u - lift, len = 1.25 * u;
      var ax = X - dir * len * 0.5, bx2 = X + dir * len * 0.5;
      if (p.state === 'dive') { ax = X; bx2 = X; by -= 0; }
      ctx.strokeStyle = out; ctx.lineWidth = 0.4 * u; ctx.beginPath(); ctx.moveTo(ax, by); ctx.lineTo(bx2, by - (p.state === 'dive' ? 0 : 0.05 * u)); ctx.stroke();
      if (p.state === 'dive') {
        // keeper stretched across the goal: seen end-on, so draw a short stretched body
        var dd = p.diveDir || 1, sy2 = -dd * 0.55 * u * K;
        ctx.strokeStyle = socks; ctx.lineWidth = 0.2 * u; ctx.beginPath(); ctx.moveTo(X - 0.1 * u, by + 0.2 * u); ctx.lineTo(X + 0.05 * u, by - sy2 * 0.2 + 0.3 * u); ctx.stroke();
        ctx.strokeStyle = shirt; ctx.lineWidth = 0.38 * u; ctx.beginPath(); ctx.moveTo(X, by); ctx.lineTo(X + 0.12 * u, by + sy2 - 0.25 * u); ctx.stroke();
        ctx.strokeStyle = shirt; ctx.lineWidth = 0.14 * u; ctx.beginPath(); ctx.moveTo(X + 0.12 * u, by + sy2 - 0.3 * u); ctx.lineTo(X + 0.2 * u, by + sy2 * 1.6 - 0.75 * u); ctx.stroke();
        ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(X + 0.14 * u, by + sy2 * 1.15 - 0.45 * u, 0.13 * u, 0, 6.2832); ctx.fill();
        return;
      }
      ctx.strokeStyle = socks; ctx.lineWidth = 0.17 * u; ctx.beginPath(); ctx.moveTo(X + dir * 0.1 * u, by); ctx.lineTo(X + dir * len * 0.62, by + 0.02 * u); ctx.stroke();
      ctx.strokeStyle = shorts; ctx.lineWidth = 0.3 * u; ctx.beginPath(); ctx.moveTo(X - dir * 0.05 * u, by); ctx.lineTo(X + dir * 0.12 * u, by); ctx.stroke();
      ctx.strokeStyle = shirt; ctx.lineWidth = 0.34 * u; ctx.beginPath(); ctx.moveTo(X - dir * 0.12 * u, by - 0.03 * u); ctx.lineTo(X - dir * 0.5 * u, by - 0.1 * u); ctx.stroke();
      ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(X - dir * 0.68 * u, by - 0.16 * u, 0.13 * u, 0, 6.2832); ctx.fill();
      return;
    }

    var pose = this._pose(p), turned = false;
    if (pose.lift) Y -= pose.lift * u;
    if (pose.roll) { turned = true; ctx.save(); ctx.translate(X, Y - 0.85 * u); ctx.rotate(pose.roll); ctx.translate(-X, -(Y - 0.85 * u)); }
    var v = Math.sqrt(p.vx * p.vx + p.vy * p.vy), run = pose.still ? 0 : Math.min(1, v / 5.5);
    var sw = Math.sin(p.anim) * run, cw = Math.cos(p.anim);
    var stepX = fx * 0.36 * u, stepY = -fy * 0.36 * u * K;
    var hipY = Y - (pose.hip || 0.84) * u, sep = 0.085 * u * (0.35 + 0.65 * Math.abs(fy));
    var tw = (0.34 + 0.13 * Math.abs(fy)) * u, lean = fx * run * 0.07 * u + (pose.lean || 0) * u, tTop = hipY - 0.66 * u;
    var legW = Math.max(1.6, 0.15 * u);

    // legs: far leg first
    for (var s = -1; s <= 1; s += 2) {
      var ph = sw * s, lf = Math.max(0, -cw * s) * 0.16 * u * run;
      var fX = X + stepX * ph + s * sep, fY = Y + stepY * ph - lf;
      var hX = X + s * sep * 0.7, kX, kY, L = pose.legs && pose.legs[s < 0 ? 0 : 1];
      if (L) {      // placed by hand: how far forward, up and to the side of the body this foot is
        fX = X + s * sep + (fx * L[0] - fy * (L[2] || 0)) * u; fY = Y - (fy * L[0] + fx * (L[2] || 0)) * u * K - L[1] * u;
      }
      kX = (hX + fX) / 2 + fx * 0.07 * u * run; kY = (hipY + fY) / 2 - 0.02 * u;
      if (pose.knees) { kX = hX + fx * 0.2 * u + s * 0.05 * u; kY = Y - 0.1 * u - fy * 0.2 * u * K; }
      else if (L && L[3]) { kX += fx * L[3] * u; kY -= L[3] * 0.4 * u; }
      ctx.strokeStyle = out; ctx.lineWidth = legW + 2; ctx.beginPath(); ctx.moveTo(hX, hipY); ctx.lineTo(kX, kY); ctx.lineTo(fX, fY); ctx.stroke();
      ctx.strokeStyle = skin; ctx.lineWidth = legW; ctx.beginPath(); ctx.moveTo(hX, hipY); ctx.lineTo(kX, kY); ctx.stroke();
      ctx.strokeStyle = socks; ctx.beginPath(); ctx.moveTo(kX, kY); ctx.lineTo(fX, fY - 0.04 * u); ctx.stroke();
      ctx.strokeStyle = bootsOf(p); ctx.lineWidth = legW * 1.05; ctx.beginPath(); ctx.moveTo(fX, fY - 0.03 * u); ctx.lineTo(fX + fx * 0.09 * u, fY - 0.02 * u); ctx.stroke();
    }
    // arms behind/in front
    var shY = tTop + 0.12 * u, armW = Math.max(1.3, 0.11 * u);
    for (s = -1; s <= 1; s += 2) {
      var aph = -sw * s, sX = X + lean + s * tw * 0.52, hX2 = sX + stepX * aph * 0.75 + s * 0.03 * u, hY2 = shY + 0.5 * u - Math.abs(aph) * 0.12 * u;
      var A = pose.arms && pose.arms[s < 0 ? 0 : 1]; if (A) { hX2 = sX + A[0] * u; hY2 = shY - A[1] * u; }      // hand, from the shoulder: right and up
      if (p.role === 'GK' && m.ball.owner === p && m.ball.held) { hX2 = X + lean + fx * 0.2 * u + s * 0.1 * u; hY2 = shY + 0.3 * u; }
      ctx.strokeStyle = out; ctx.lineWidth = armW + 2; ctx.beginPath(); ctx.moveTo(sX, shY); ctx.lineTo(hX2, hY2); ctx.stroke();
      ctx.strokeStyle = sleeve; ctx.lineWidth = armW; ctx.beginPath(); ctx.moveTo(sX, shY); ctx.lineTo((sX + hX2) / 2, (shY + hY2) / 2); ctx.stroke();
      ctx.strokeStyle = skin; ctx.beginPath(); ctx.moveTo((sX + hX2) / 2, (shY + hY2) / 2); ctx.lineTo(hX2, hY2); ctx.stroke();
      if (s > 0 && p.team === 2) this._held(p, hX2, hY2, u);
    }
    // shorts and shirt
    ctx.fillStyle = out; ctx.fillRect(X - tw * 0.5 - 1, hipY - 0.16 * u - 1, tw + 2, 0.34 * u + 2);
    ctx.fillStyle = shorts; ctx.fillRect(X - tw * 0.5, hipY - 0.16 * u, tw, 0.34 * u);
    ctx.beginPath();
    ctx.moveTo(X - tw * 0.5, hipY - 0.1 * u); ctx.lineTo(X + tw * 0.5, hipY - 0.1 * u);
    ctx.lineTo(X + tw * 0.56 + lean, tTop + 0.04 * u); ctx.quadraticCurveTo(X + lean, tTop - 0.06 * u, X - tw * 0.56 + lean, tTop + 0.04 * u);
    ctx.closePath();
    ctx.fillStyle = shirt; ctx.fill();
    if (p.role !== 'GK' && kit.pattern !== 'plain') {
      ctx.save(); ctx.clip(); ctx.fillStyle = kit.trim;
      var th = (hipY - 0.1 * u) - tTop;
      if (kit.pattern === 'stripes') { ctx.fillRect(X - tw * 0.34 + lean * 0.5, tTop - u, tw * 0.17, u * 2); ctx.fillRect(X + tw * 0.17 + lean * 0.5, tTop - u, tw * 0.17, u * 2); ctx.fillRect(X - tw * 0.085 + lean * 0.5, tTop - u, tw * 0.17, u * 2); }
      else if (kit.pattern === 'hoops') { ctx.fillRect(X - tw, tTop + th * 0.2, tw * 2, th * 0.2); ctx.fillRect(X - tw, tTop + th * 0.6, tw * 2, th * 0.2); }
      else if (kit.pattern === 'halves') { ctx.fillRect(X + lean * 0.5, tTop - u, tw, u * 2); }
      else if (kit.pattern === 'sash') { ctx.beginPath(); ctx.moveTo(X - tw * 0.7 + lean, tTop); ctx.lineTo(X - tw * 0.3 + lean, tTop); ctx.lineTo(X + tw * 0.7, hipY); ctx.lineTo(X + tw * 0.3, hipY); ctx.closePath(); ctx.fill(); }
      ctx.restore();
    }
    ctx.strokeStyle = out; ctx.lineWidth = 1; ctx.stroke();
    if (u > 13) {      // near enough to see: the lit side and the shaded side of the body, and the trim at the neck
      var side = fx >= 0 ? 1 : -1;
      ctx.save(); ctx.clip();
      ctx.fillStyle = 'rgba(4,8,20,0.16)'; ctx.fillRect(X + lean - side * tw * 0.62, tTop - 0.1 * u, tw * 0.42, u);
      ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fillRect(X + lean + side * tw * 0.22, tTop - 0.1 * u, tw * 0.3, u);
      ctx.fillStyle = 'rgba(4,8,20,0.12)'; ctx.fillRect(X - tw, hipY - 0.2 * u, tw * 2, 0.12 * u);      // where the shirt tucks in
      ctx.restore();
      ctx.strokeStyle = p.role === 'GK' ? '#15161c' : kit.trim; ctx.lineWidth = Math.max(1, 0.05 * u); ctx.beginPath(); ctx.arc(X + lean, tTop + 0.015 * u, tw * 0.2, fy > 0.35 ? 0.25 : 0.1, Math.PI - (fy > 0.35 ? 0.25 : 0.1)); ctx.stroke();
      ctx.fillStyle = 'rgba(4,8,20,0.2)'; ctx.fillRect(X - tw * 0.5, hipY + 0.1 * u, tw, 0.08 * u);      // the hem of the shorts in shadow
      if (fy > 0.35 && u > 30 && p.num) {      // his back is to us: the number
        var dark = lum(shirt) > 0.55; ctx.font = '800 ' + Math.round(0.34 * u) + 'px ' + this.font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = dark ? 'rgba(10,14,30,0.92)' : 'rgba(250,252,255,0.94)'; ctx.fillText(String(p.num), X + lean * 0.8, tTop + 0.33 * u);
      }
    }
    // head
    var hx = X + lean * 1.35 + fx * 0.03 * u, hy = tTop - (0.12 + (pose.head || 0)) * u, hr = Math.max(1.8, 0.135 * u);
    ctx.fillStyle = out; ctx.beginPath(); ctx.arc(hx, hy, hr + 1, 0, 6.2832); ctx.fill();
    ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(hx, hy, hr, 0, 6.2832); ctx.fill();
    ctx.fillStyle = hair; ctx.beginPath();
    if (fy > 0.35) ctx.arc(hx, hy, hr, 0, 6.2832);            // facing away from the camera: back of the head
    else ctx.arc(hx - fx * hr * 0.25, hy - hr * 0.18, hr * 0.98, Math.PI * 1.02, Math.PI * 1.98);
    ctx.fill();
    if (fy < -0.25 && u > 42) {      // facing us and close: eyes, and the shade under the chin
      ctx.fillStyle = 'rgba(10,14,30,0.85)'; ctx.beginPath(); ctx.arc(hx - hr * 0.34 + fx * hr * 0.2, hy + hr * 0.08, hr * 0.1, 0, 6.2832); ctx.arc(hx + hr * 0.34 + fx * hr * 0.2, hy + hr * 0.08, hr * 0.1, 0, 6.2832); ctx.fill();
      ctx.fillStyle = 'rgba(4,8,20,0.18)'; ctx.beginPath(); ctx.arc(hx, hy, hr, 0.25, Math.PI - 0.25); ctx.fill();
    }
    if (turned) ctx.restore();
  }

  /* What the body is doing besides running. lift: metres off the ground; hip: hip height; roll: turned over; legs: each foot as
     [forward, up, sideways, knee]; arms: each hand from its shoulder as [right, up]; lean, head: small shifts. */
  /* What an official has in his hand: the referee a card while he shows one, an assistant his flag, up to signal and down otherwise. */
  _held(p, x, y, u) {
    var ctx = this.ctx, out = 'rgba(8,12,26,0.9)';
    if (p.sign === 'card' || p.sign === 'red') { var w = Math.max(3, 0.13 * u), h = Math.max(4, 0.19 * u); ctx.fillStyle = out; ctx.fillRect(x - w / 2 - 1, y - h - 1, w + 2, h + 2); ctx.fillStyle = p.sign === 'red' ? '#e5342b' : '#ffd21f'; ctx.fillRect(x - w / 2, y - h, w, h); }
    if (p.role !== 'AR') return;
    var up = p.sign === 'flag', L = 0.6 * u, tx = x + (up ? 0 : 0.2 * u), ty = y + (up ? -L : L * 0.75), fw = Math.max(4, 0.3 * u), fh = Math.max(3, 0.24 * u);
    ctx.strokeStyle = '#e9edf7'; ctx.lineWidth = Math.max(1, 0.03 * u); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(tx, ty); ctx.stroke();
    if (up) { ctx.fillStyle = out; ctx.fillRect(tx - 1, ty - 1, fw + 2, fh + 2); ctx.fillStyle = '#e5342b'; ctx.fillRect(tx, ty, fw / 2, fh); ctx.fillStyle = '#ffd21f'; ctx.fillRect(tx + fw / 2, ty, fw / 2, fh); }
    else { ctx.strokeStyle = '#ffd21f'; ctx.lineWidth = Math.max(2, 0.1 * u); ctx.beginPath(); ctx.moveTo(x + (tx - x) * 0.5, y + (ty - y) * 0.5); ctx.lineTo(tx, ty); ctx.stroke(); }
  }

  _pose(p) {
    var t = p.actT, k, a, fx = Math.cos(p.face), side = fx >= 0 ? 1 : -1;
    if (p.sign === 'card' || p.sign === 'red' || p.sign === 'flag') return { still: p.sign !== 'flag', arms: [null, [0.1, 0.56]] };      // an official: card or flag straight up
    if (p.sign === 'adv') return { arms: [[0.42 * ((p.ux || 0) >= 0 ? 1 : -1), 0.16], [0.5 * ((p.ux || 0) >= 0 ? 1 : -1), 0.12]] };      // advantage: both arms swept forward
    if (p.sign === 'point') return { arms: (p.ux || 0) >= 0 ? [null, [0.56, 0.1]] : [[-0.56, 0.1], null] };      // an arm held out the way the free kick goes
    if (p.act === 'knees') { a = 0.03 * Math.sin(t * 20); return { hip: 0.5, lean: -0.12 * side * Math.abs(fx), knees: true, still: true, legs: [[-0.34, 0.05], [-0.34, 0.05]], arms: [[-0.5, 0.34 + a], [0.5, 0.34 - a]], head: 0.02 }; }
    if (p.act === 'pump') { k = Math.abs(Math.sin(t * 5.6)); return { lift: 0.42 * k, still: true, legs: [[-0.12 * k, 0.12 * k], [0.16 * k, 0.24 * k, 0, 0.14 * k]], arms: side > 0 ? [[-0.24, -0.3], [0.1, 0.56]] : [[-0.1, 0.56], [0.24, -0.3]] }; }
    if (p.act === 'flip') { k = Math.min(1, t / 0.95); a = 4 * k * (1 - k); return { lift: 1.05 * a, roll: -side * 6.283185307 * k * k * (3 - 2 * k), still: true, legs: [[0.16 * a, 0.42 * a], [0.24 * a, 0.42 * a]], arms: [[-0.26, 0.3 + 0.2 * a], [0.26, 0.3 + 0.2 * a]] }; }
    if (p.act === 'plane') { a = 0.24 * Math.sin(t * 3.4); return { lean: a * 0.55, arms: [[-0.62, a], [0.62, -a]] }; }
    if (p.act === 'cheer') { k = Math.abs(Math.sin(t * 6 + p.id)); return { lift: 0.16 * k, arms: [[-0.17, 0.5 + 0.08 * k], [0.17, 0.5 + 0.08 * k]] }; }
    if (p.act === 'sad') return { head: -0.05, arms: [[0.1, 0.2], [-0.1, 0.2]] };
    if (p.kickT > 0) {      // striking the ball and following through
      k = 1 - p.kickT / 0.3; a = Math.sin(Math.min(1, k * 1.15) * Math.PI); return { lean: -0.06 * fx * a, legs: [null, [0.18 + 0.52 * a, 0.42 * a, 0, 0.1]], arms: [[-0.4, -0.12 + 0.2 * a], [0.4, -0.2]] };
    }
    if (p.charging) { k = Math.min(1, 0.4 + p.charge * 1.4); return { legs: [null, [-0.42 * k, 0.3 * k, 0, 0.12]], arms: [[-0.38, -0.05], [0.36, -0.15]] }; }
    if (p.skill) {
      k = Math.min(1, p.skill.t / p.skill.dur); a = Math.sin(Math.PI * k); var s = p.skill.side, out = [[-0.42, -0.1 + 0.06 * a], [0.42, -0.1 + 0.06 * a]];
      if (p.skill.type === 'step') { var u = (k * 2) % 1, w = Math.sin(u * Math.PI), leg = [0.42 * w + 0.1, 0.2 * w, 0.36 * Math.cos(u * Math.PI) * (k < 0.5 ? 1 : -1), 0.08]; return { arms: out, lean: 0.05 * Math.sin(k * 6.28), legs: k < 0.5 ? [null, leg] : [leg, null] }; }
      if (p.skill.type === 'side') return { arms: out, lean: (p.vx > 0 ? 1 : -1) * 0.12 * a, legs: [[0.05, 0.02, s * 0.32 * a], [0.12, 0.1 * a, -s * 0.24 * a]] };
      if (p.skill.type === 'back') return { arms: out, legs: [null, [0.45 - 0.7 * k, 0.16 * a, 0, 0.08]] };
      if (p.skill.type === 'spin') return { arms: out, legs: [null, [0.36 * a, 0.18 * a, 0, 0.08]] };
      if (p.skill.type === 'flick') { a = Math.sin(Math.min(1, k * 2.2) * Math.PI); return { arms: out, legs: [null, [-0.3 * a, 0.62 * a, 0, 0]] }; }
      if (p.skill.type === 'wind') { a = Math.min(1, k * 1.6); return { lean: -0.1 * fx * a, legs: [[0.14 * a, 0, 0, 0], [-0.62 * a, 0.46 * a, 0, 0.14]], arms: [[-0.46, 0.1 * a], [0.4, -0.2]] }; }      // planted foot, big backswing
      if (p.skill.type === 'fake') return { arms: out, legs: [null, [-0.5 * a, 0.36 * a, 0, 0.1]] };
    }
    return NONE;
  }

  _chevron(p, col, size) {
    var ctx = this.ctx, q = this.at(p.x, p.y, 2.15), u = q[2], X = q[0], Y = q[1] - 3 * this.dpr;
    var s = Math.max(5 * this.dpr, 0.3 * u) * size, bob = Math.sin(this.t * 6) * 1.5 * this.dpr;
    ctx.fillStyle = 'rgba(8,12,26,0.7)'; ctx.beginPath(); ctx.moveTo(X - s - 1.5, Y - s * 1.1 + bob - 1.5); ctx.lineTo(X + s + 1.5, Y - s * 1.1 + bob - 1.5); ctx.lineTo(X, Y + bob + 2.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(X - s, Y - s * 1.1 + bob); ctx.lineTo(X + s, Y - s * 1.1 + bob); ctx.lineTo(X, Y + bob); ctx.closePath(); ctx.fill();
  }

  /* One player only: when the man I play is out of the picture, an arrow at the edge of the screen points to where he is.
     Says whether it drew one. */
  _edge(p) {
    var q = this.at(p.x, p.y, 1.2), W = this.W, H = this.H, dpr = this.dpr, pad = 26 * dpr, top = 70 * dpr, ctx = this.ctx, r = 11 * dpr;
    if (!(q[2] > 0) || (q[0] >= pad && q[0] <= W - pad && q[1] >= top && q[1] <= H - pad)) return false;
    var x = clamp(q[0], pad, W - pad), y = clamp(q[1], top, H - pad), ang = Math.atan2(q[1] - y, q[0] - x);
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.fillStyle = 'rgba(8,13,30,0.86)'; ctx.beginPath(); ctx.arc(0, 0, r * 1.3, 0, 6.2832); ctx.fill();
    ctx.fillStyle = '#ffbe3b'; ctx.beginPath(); ctx.moveTo(r * 2.1, 0); ctx.lineTo(r * 1.05, -r * 0.85); ctx.lineTo(r * 1.05, r * 0.85); ctx.closePath(); ctx.fill();
    ctx.rotate(-ang); ctx.font = '800 ' + Math.round(12 * dpr) + 'px ' + this.nameFont; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(p.num), 0, dpr);
    ctx.restore(); this.edgeAt = [x, y]; return true;
  }

  _marker(p, m, o, col) {      // col: the second player's colour; the first player's amber if left out
    col = col || '#ffbe3b'; var ctx = this.ctx, c = this.cam, g0 = this.at(p.x, p.y, 0), u = g0[2], X = g0[0], Y = g0[1], dpr = this.dpr;
    this.edgeAt = null; if (o && o.lock === p && m.state === 'play') this._edge(p);
    if (!this.is3d) {      // the ring at his feet (the 3D pitch paints its own)
      ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.6 * dpr, 0.07 * u);
      ctx.beginPath(); ctx.ellipse(X, Y, 0.62 * u, 0.62 * u * c.z / (p.y - c.y), 0, 0, 6.2832); ctx.stroke();
    }
    this._chevron(p, col, 1);
    // aim arrow on set pieces
    var r = m.restart, so = m.state === 'shootout' ? m.so : null;
    if (m.state === 'restart' && r && r.ready && r.taker === p && r.type !== 'kickoff' && !r.pen) {
      var ax = Math.cos(p.face), ay = Math.sin(p.face), b = m.ball;
      ctx.strokeStyle = 'rgba(255,190,59,0.85)'; ctx.lineWidth = Math.max(2 * dpr, 0.12 * u); ctx.setLineDash([6 * dpr, 6 * dpr]);
      var l0 = this.at(b.x + ax * 1.2, b.y + ay * 1.2, 0), l1 = this.at(b.x + ax * 7, b.y + ay * 7, 0); ctx.beginPath(); ctx.moveTo(l0[0], l0[1]); ctx.lineTo(l1[0], l1[1]); ctx.stroke();
      ctx.setLineDash([]);
    }
    if (p.charging || (so && so.taker === p && p.charging)) {
      if (this.is3d) X = this.at(p.x, p.y, 2.15)[0];
      var w = Math.max(44 * dpr, 1.5 * u), h = 6 * dpr, bx = X - w / 2, by = this._barY(p, o.names || 'all');
      ctx.fillStyle = 'rgba(8,12,26,0.8)'; ctx.fillRect(bx - 2, by - 2, w + 4, h + 4);
      // the bar takes the colour of the shot being loaded, and says which it is
      var kind = p.shotKind, tint = kind === 'power' ? '#ff5a4d' : kind === 'finesse' ? '#6fe0b0' : p.charge > 0.9 && !m.assist ? '#ff5a4d' : '#ffbe3b';
      ctx.fillStyle = tint; ctx.fillRect(bx, by, w * p.charge, h);
      if (kind) { ctx.font = '700 ' + Math.round(10.5 * dpr) + 'px ' + this.nameFont; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round'; ctx.lineWidth = 3 * dpr; ctx.strokeStyle = 'rgba(6,10,24,0.9)'; var word = kind === 'power' ? 'POWER' : 'FINESSE'; ctx.strokeText(word, X, by - 5 * dpr); ctx.fillText(word, X, by - 5 * dpr); }
      ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(bx + w * 0.9, by - 2, 1.5 * dpr, h + 4);
    }
  }

  /* ---------------------------------------------------------------- the view from behind the ball: penalties and free kicks */
  /* Everything is turned so that the kick goes straight into the screen: X is metres to the right of the ball and Y metres beyond it.
     The players and the ball are drawn by the same code as the TV view, from turned copies of themselves. */
  _turn(x, y) { var v = this.bv, dx = x - v.x, dy = y - v.y; return [dx * v.rx + dy * v.ry, dx * v.ux + dy * v.uy]; }
  _P(x, y, z) { var q = this._turn(x, y), c = this.cam, u = c.f / Math.max(0.6, q[1] - c.y); return [this.W * 0.5 + (q[0] - c.x) * u, c.hz + (c.z - z) * u, u, q[1]]; }

  /* A shape on the grass, given in pitch metres; whatever lies behind the camera is cut off. Leaves a path ready to fill. */
  _polyV(pts) {
    var ctx = this.ctx, c = this.cam, near = c.y + 1.2, n = pts.length / 2, V = [], out = [], i;
    for (i = 0; i < n; i++) V.push(this._turn(pts[2 * i], pts[2 * i + 1]));
    for (i = 0; i < n; i++) {
      var a = V[i], b = V[(i + 1) % n], ain = a[1] >= near, bin = b[1] >= near;
      if (ain) out.push(a);
      if (ain !== bin) { var k = (near - a[1]) / (b[1] - a[1]); out.push([a[0] + (b[0] - a[0]) * k, near]); }
    }
    if (out.length < 3) return false;
    ctx.beginPath();
    for (i = 0; i < out.length; i++) { var u = c.f / (out[i][1] - c.y), X = this.W * 0.5 + (out[i][0] - c.x) * u, Y = c.hz + c.z * u; if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); }
    ctx.closePath(); return true;
  }
  /* A painted line on the grass, in pitch metres. */
  _lineV(pts, closed) {
    var ctx = this.ctx, c = this.cam, near = c.y + 1.2, n = pts.length / 2, m = closed ? n : n - 1, W2 = this.W * 0.5, i;
    ctx.beginPath();
    for (i = 0; i < m; i++) {
      var a = this._turn(pts[2 * i], pts[2 * i + 1]), j = (i + 1) % n, b = this._turn(pts[2 * j], pts[2 * j + 1]);
      if (a[1] < near && b[1] < near) continue;
      if (a[1] < near) { var k = (near - a[1]) / (b[1] - a[1]); a = [a[0] + (b[0] - a[0]) * k, near]; } else if (b[1] < near) { var k2 = (near - b[1]) / (a[1] - b[1]); b = [b[0] + (a[0] - b[0]) * k2, near]; }
      var ua = c.f / (a[1] - c.y), ub = c.f / (b[1] - c.y);
      ctx.moveTo(W2 + (a[0] - c.x) * ua, c.hz + c.z * ua); ctx.lineTo(W2 + (b[0] - c.x) * ub, c.hz + c.z * ub);
    }
    ctx.stroke();
  }
  _arcV(cx, cy, r, a0, a1) { var pts = [], n = 30; for (var i = 0; i <= n; i++) { var a = a0 + (a1 - a0) * i / n; pts.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } this._lineV(pts, false); }

  /* A stand along one side of the ground, from (x0, y0) to (x1, y1), drawn in upright slices so that it narrows with distance. */
  _standV(x0, y0, x1, y1, n, tex, dark) {
    var ctx = this.ctx, c = this.cam, i;
    for (i = 0; i < n; i++) {
      var ka = i / n, kb = (i + 1) / n, A = this._turn(x0 + (x1 - x0) * ka, y0 + (y1 - y0) * ka), B = this._turn(x0 + (x1 - x0) * kb, y0 + (y1 - y0) * kb);
      if (A[1] < c.y + 3 || B[1] < c.y + 3) continue;
      var ua = c.f / (A[1] - c.y), ub = c.f / (B[1] - c.y), xa = this.W * 0.5 + (A[0] - c.x) * ua, xb = this.W * 0.5 + (B[0] - c.x) * ub, l = Math.min(xa, xb), w = Math.abs(xb - xa) + 1;
      if (l > this.W || l + w < 0) continue;
      var um = (ua + ub) / 2, top = c.hz + (c.z - 21) * um, mid = c.hz + (c.z - 1.3) * um, bot = c.hz + c.z * um;
      ctx.fillStyle = '#0a0f22'; ctx.fillRect(l, top - 9 * um, w, 9 * um + 1);      // the roof
      ctx.drawImage(tex, ((i * 37) % 1000) * tex.width / 1024, 0, 24 * tex.width / 1024, tex.height, l, top, w, mid - top);
      ctx.fillStyle = 'rgba(5,8,20,' + dark + ')'; ctx.fillRect(l, top, w, mid - top);
      ctx.fillStyle = 'rgba(255,190,59,0.5)'; ctx.fillRect(l, c.hz + (c.z - 10.6) * um, w, Math.max(1, 0.28 * um));      // light ribbon on the tier front
      ctx.fillStyle = '#0b1124'; ctx.fillRect(l, mid, w, bot - mid + 1);
    }
  }

  _groundBehind(g) {
    var ctx = this.ctx, C2 = C, i, e, H = this.H, W = this.W, c = this.cam;
    // night sky, then the stands round the ground
    var sky = ctx.createLinearGradient(0, 0, 0, Math.max(1, c.hz)); sky.addColorStop(0, '#050814'); sky.addColorStop(1, '#101a3a');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, Math.max(0, c.hz) + 1);
    ctx.fillStyle = '#173f2b'; ctx.fillRect(0, Math.max(0, c.hz), W, H);
    var far = g > 0 ? 1 : 0;
    this._standV(g * (HX + 14), -52, g * (HX + 14), 52, 44, this.crowds[far], 0.2);
    this._standV(-HX - 14, HY + 12, HX + 14, HY + 12, 44, this.crowds[0], 0.34);
    this._standV(-HX - 14, -HY - 12, HX + 14, -HY - 12, 44, this.crowds[1], 0.34);
    // floodlights over the far corners
    for (e = -1; e <= 1; e += 2) {
      var L = this._P(g * (HX + 14), e * 46, 30), rr = 20 * L[2];
      if (L[3] < c.y + 5) continue;
      var gl = ctx.createRadialGradient(L[0], L[1], 0, L[0], L[1], rr); gl.addColorStop(0, 'rgba(235,242,255,0.6)'); gl.addColorStop(0.25, 'rgba(190,210,255,0.16)'); gl.addColorStop(1, 'rgba(190,210,255,0)');
      ctx.fillStyle = gl; ctx.fillRect(L[0] - rr, L[1] - rr, rr * 2, rr * 2); ctx.fillStyle = '#f4f8ff'; ctx.fillRect(L[0] - 4 * L[2], L[1] - 0.9 * L[2], 8 * L[2], 1.8 * L[2]);
    }
    // apron, mown stripes, and the light falling off towards the stand
    ctx.fillStyle = '#1d6a39'; if (this._polyV([-HX - 4, -HY - 4, HX + 4, -HY - 4, HX + 4, HY + 4, -HX - 4, HY + 4])) ctx.fill();
    for (i = 0; i < 20; i++) { var x0 = -HX + i * 5.25; ctx.fillStyle = i % 2 ? '#2b8a48' : '#257d40'; if (this._polyV([x0, -HY, x0 + 5.25, -HY, x0 + 5.25, HY, x0, HY])) ctx.fill(); }
    for (i = 0; i < 13; i += 2) { var yb = -HY + i * 5.23; ctx.fillStyle = 'rgba(255,255,235,0.035)'; if (this._polyV([-HX, yb, HX, yb, HX, yb + 5.23, -HX, yb + 5.23])) ctx.fill(); }
    var sh = ctx.createLinearGradient(0, c.hz, 0, H); sh.addColorStop(0, 'rgba(6,14,30,0.34)'); sh.addColorStop(0.45, 'rgba(6,14,30,0.03)'); sh.addColorStop(1, 'rgba(255,255,230,0.05)');
    ctx.fillStyle = sh; ctx.fillRect(0, Math.max(0, c.hz), W, H);
    // markings
    ctx.strokeStyle = 'rgba(244,248,255,0.88)'; ctx.lineJoin = 'round'; ctx.lineCap = 'butt'; ctx.lineWidth = Math.max(1.4 * this.dpr, c.f / (this.bv.dist + 8) * 0.12);
    this._lineV([-HX, -HY, HX, -HY, HX, HY, -HX, HY], true); this._lineV([0, -HY, 0, HY]); this._arcV(0, 0, C2.CIRCLE, 0, 6.2832);
    for (e = -1; e <= 1; e += 2) {
      var gx = e * HX, a = Math.acos((C2.BOX_X - C2.PEN) / C2.CIRCLE), mid2 = e > 0 ? Math.PI : 0;
      this._lineV([gx, -C2.BOX_HY, gx - e * C2.BOX_X, -C2.BOX_HY, gx - e * C2.BOX_X, C2.BOX_HY, gx, C2.BOX_HY]);
      this._lineV([gx, -9.16, gx - e * C2.SIX_X, -9.16, gx - e * C2.SIX_X, 9.16, gx, 9.16]);
      this._arcV(gx - e * C2.PEN, 0, C2.CIRCLE, mid2 - a, mid2 + a);
      this._arcV(gx - e * C2.PEN, 0, 0.16, 0, 6.2832);
    }
    // boards behind the goal line
    var bx = g * (HX + 5.5), q = [this._P(bx, -34, 0), this._P(bx, 34, 0), this._P(bx, 34, 1), this._P(bx, -34, 1)];
    ctx.fillStyle = '#080d1c'; ctx.beginPath(); ctx.moveTo(q[0][0], q[0][1]); for (i = 1; i < 4; i++) ctx.lineTo(q[i][0], q[i][1]); ctx.closePath(); ctx.fill();
    for (i = 0; i < 6; i++) {
      var s0 = -34 + i * 11.4 + 1.5, s1 = s0 + 8.4, p0 = this._P(bx, s0, 0.3), p1 = this._P(bx, s1, 0.3), p2 = this._P(bx, s1, 0.74), p3 = this._P(bx, s0, 0.74);
      ctx.fillStyle = BOARD_COL[(i + (g > 0 ? 0 : 3)) % BOARD_COL.length]; ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.lineTo(p3[0], p3[1]); ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /* The goal seen from the front. part 0: the net, drawn before anyone; part 1: posts and bar, drawn over whoever is behind the line. */
  _goalBehind(g, part) {
    var ctx = this.ctx, gx = g * HX, bx = g * (HX + 2.0), self = this, i;
    var seg = function (x0, y0, z0, x1, y1, z1) { var a = self._P(x0, y0, z0), b = self._P(x1, y1, z1); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); };
    ctx.lineCap = 'round';
    if (!part) {
      ctx.strokeStyle = 'rgba(235,240,255,0.26)'; ctx.lineWidth = Math.max(0.8, this.dpr * 0.8); ctx.beginPath();
      for (i = 0; i <= 12; i++) { var y = -GH + 2 * GH * i / 12; seg(bx, y, 0, bx, y, GZ * 0.92); seg(gx, y, GZ, bx, y, GZ * 0.92); }
      for (i = 1; i <= 6; i++) { var z = GZ * 0.92 * i / 6; seg(bx, -GH, z, bx, GH, z); seg(gx, -GH, z * 1.087, bx, -GH, z); seg(gx, GH, z * 1.087, bx, GH, z); }
      for (i = 1; i <= 3; i++) { var x = gx + (bx - gx) * i / 4; seg(x, -GH, 0, x, -GH, GZ - 0.2 * i / 4); seg(x, GH, 0, x, GH, GZ - 0.2 * i / 4); seg(x, -GH, GZ - 0.2 * i / 4, x, GH, GZ - 0.2 * i / 4); }
      ctx.stroke();
      ctx.strokeStyle = 'rgba(200,208,228,0.7)'; ctx.lineWidth = Math.max(1, this._P(bx, 0, 0)[2] * 0.05); ctx.beginPath(); seg(bx, -GH, 0, bx, -GH, GZ * 0.92); seg(bx, GH, 0, bx, GH, GZ * 0.92); seg(bx, -GH, 0, bx, GH, 0); ctx.stroke();
      return;
    }
    var u = this._P(gx, 0, 0)[2];
    ctx.strokeStyle = 'rgba(8,12,26,0.55)'; ctx.lineWidth = Math.max(3, u * 0.19); ctx.beginPath(); seg(gx, -GH, 0, gx, -GH, GZ); seg(gx, -GH, GZ, gx, GH, GZ); seg(gx, GH, GZ, gx, GH, 0); ctx.stroke();
    ctx.strokeStyle = '#f6f8ff'; ctx.lineWidth = Math.max(2, u * 0.13); ctx.stroke();
  }

  /* A keeper at full stretch, seen from in front: he flies sideways across the goal. */
  _diver(p, m) {
    var ctx = this.ctx, c = this.cam, u = c.f / (p.y - c.y), X = this.W * 0.5 + (p.x - c.x) * u, Yg = c.hz + c.z * u, kit = this.kits[p.team];
    var dir = p.vx >= 0 ? 1 : -1, k = Math.min(1, Math.abs(p.vx) / 3 + 0.35), up = (0.5 + 0.35 * k) * u, Y = Yg - up, skin = SKIN[p.look % SKIN.length];
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(8,12,26,0.9)'; ctx.lineWidth = 0.44 * u; ctx.beginPath(); ctx.moveTo(X - dir * 0.75 * u, Y + 0.3 * u); ctx.lineTo(X + dir * 0.55 * u, Y - 0.12 * u); ctx.stroke();
    ctx.strokeStyle = kit.gk; ctx.lineWidth = 0.17 * u; ctx.beginPath(); ctx.moveTo(X - dir * 0.2 * u, Y + 0.12 * u); ctx.lineTo(X - dir * 0.85 * u, Y + 0.34 * u); ctx.moveTo(X - dir * 0.2 * u, Y + 0.16 * u); ctx.lineTo(X - dir * 0.7 * u, Y + 0.52 * u); ctx.stroke();
    ctx.strokeStyle = '#15161c'; ctx.lineWidth = 0.3 * u; ctx.beginPath(); ctx.moveTo(X - dir * 0.26 * u, Y + 0.14 * u); ctx.lineTo(X - dir * 0.06 * u, Y + 0.07 * u); ctx.stroke();
    ctx.strokeStyle = kit.gk; ctx.lineWidth = 0.36 * u; ctx.beginPath(); ctx.moveTo(X - dir * 0.04 * u, Y + 0.06 * u); ctx.lineTo(X + dir * 0.42 * u, Y - 0.08 * u); ctx.stroke();
    ctx.lineWidth = 0.13 * u; ctx.beginPath(); ctx.moveTo(X + dir * 0.4 * u, Y - 0.14 * u); ctx.lineTo(X + dir * 1.02 * u, Y - 0.3 * u); ctx.moveTo(X + dir * 0.4 * u, Y - 0.02 * u); ctx.lineTo(X + dir * 1.0 * u, Y - 0.12 * u); ctx.stroke();
    ctx.fillStyle = '#f2f4fb'; ctx.beginPath(); ctx.arc(X + dir * 1.06 * u, Y - 0.31 * u, 0.09 * u, 0, 6.2832); ctx.arc(X + dir * 1.04 * u, Y - 0.12 * u, 0.09 * u, 0, 6.2832); ctx.fill();
    ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(X + dir * 0.6 * u, Y - 0.2 * u, 0.13 * u, 0, 6.2832); ctx.fill();
    ctx.fillStyle = hairOf(p); ctx.beginPath(); ctx.arc(X + dir * 0.6 * u, Y - 0.24 * u, 0.13 * u, Math.PI, 6.2832); ctx.fill();
  }

  /* Turned copies of the players, the ball and whatever points at them. */
  _turned(m) {
    var v = this.bv, P = this.bvP || (this.bvP = []), i, t;
    for (i = 0; i < 22; i++) {
      var p = m.players[i], q = P[i]; if (!q || Object.getPrototypeOf(q) !== p) q = P[i] = Object.create(p);
      t = this._turn(p.x, p.y); q.x = t[0]; q.y = t[1]; q.vx = p.vx * v.rx + p.vy * v.ry; q.vy = p.vx * v.ux + p.vy * v.uy;
      var cx = Math.cos(p.face), sy = Math.sin(p.face); q.face = Math.atan2(cx * v.ux + sy * v.uy, cx * v.rx + sy * v.ry);
    }
    var O = this.bvO || (this.bvO = []), n = m.officials ? m.officials.length : 0; O.length = n;
    for (i = 0; i < n; i++) {
      p = m.officials[i]; q = O[i]; if (!q || Object.getPrototypeOf(q) !== p) q = O[i] = Object.create(p);
      t = this._turn(p.x, p.y); q.x = t[0]; q.y = t[1]; q.vx = p.vx * v.rx + p.vy * v.ry; q.vy = p.vx * v.ux + p.vy * v.uy;
      cx = Math.cos(p.face); sy = Math.sin(p.face); q.face = Math.atan2(cx * v.ux + sy * v.uy, cx * v.rx + sy * v.ry);
      var px0 = p.ux || 0, py0 = p.uy || 0; q.ux = px0 * v.rx + py0 * v.ry; q.uy = px0 * v.ux + py0 * v.uy;
    }
    var b = m.ball, B = Object.create(b), mv = Object.create(m), pick = function (x) { return x ? P[x.id] : x; };
    t = this._turn(b.x, b.y); B.x = t[0]; B.y = t[1]; B.vx = b.vx * v.rx + b.vy * v.ry; B.vy = b.vx * v.ux + b.vy * v.uy; B.owner = pick(b.owner); B.passTarget = pick(b.passTarget);
    mv.players = P; mv.ball = B; mv.officials = O;
    if (m.restart) { mv.restart = Object.create(m.restart); mv.restart.taker = pick(m.restart.taker); }
    if (m.so) { mv.so = Object.create(m.so); mv.so.taker = pick(m.so.taker); mv.so.gk = pick(m.so.gk); }
    if (m.party) { mv.party = Object.create(m.party); mv.party.star = pick(m.party.star); }
    return mv;
  }

  _drawBehind(m, dt, o, bh) {
    var ctx = this.ctx, W = this.W, H = this.H, c = this.cam, g = bh.ux >= 0 ? 1 : -1, gx = g * HX, i;
    var dist = Math.sqrt((gx - bh.x) * (gx - bh.x) + bh.y * bh.y), back = bh.type === 'penalty' ? 11 : 12.5;
    this.bv = { x: bh.x, y: bh.y, ux: bh.ux, uy: bh.uy, rx: bh.uy, ry: -bh.ux, dist: dist };
    c.x = 0; c.y = -back; c.z = 4.2; c.f = Math.min(W, H * 1.78) * (1 + 0.008 * (dist - 11)); c.hz = H * 0.78 - c.z * c.f / back;
    if (this.shake > 0.01 && !this.calm) c.hz += Math.sin(this.t * 70) * this.shake * 4 * this.dpr;
    this.cutNow = this.cutNext; this.cutNext = false;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this._groundBehind(g);
    var mv = this._turned(m), P = mv.players, ball = mv.ball, ctrl = o.ctrl ? P[o.ctrl.id] : null, oo = Object.create(o); oo.ctrl = ctrl; oo.hint = null;
    if (m.ball.kind && !m.ball.owner && m.state !== 'restart') { if (dt > 0) { this.trail.push([ball.x, ball.y, ball.z]); if (this.trail.length > 16) this.trail.shift(); } this.trailKind = m.ball.kind; }
    else if (this.trail.length && dt > 0) this.trail.splice(0, 2);
    this._shadows(mv);
    this._goalBehind(g, 0);
    var L = this.list, line = this._turn(gx, 0)[1]; L.length = 0;
    for (i = 0; i < 22; i++) if (P[i].y > c.y + 1.5 && !P[i].off) L.push({ y: P[i].y, k: 0, r: P[i] });
    for (i = 0; i < mv.officials.length; i++) if (mv.officials[i].y > c.y + 1.5) L.push({ y: mv.officials[i].y, k: 0, r: mv.officials[i] });
    L.push({ y: ball.y - 0.02, k: 1, r: ball }); L.push({ y: line + 0.05, k: 2, r: null });
    L.sort(function (a, b2) { return b2.y - a.y; });
    for (i = 0; i < L.length; i++) {
      var d = L[i];
      if (d.k === 2) this._goalBehind(g, 1);
      else if (d.k === 1) this._ball(d.r, mv);
      else if (d.r.state === 'dive') this._diver(d.r, mv);
      else this._player(d.r, mv, d.r === ctrl, oo);
    }
    this._setPiece(m, mv, o, g);
    if (ctrl && m.state !== 'goal' && ctrl.y > c.y + 1.5) this._marker(ctrl, mv, oo);
    this._names(mv, oo, dt);
    var keep = this.pops; this.pops = keep.map(function (q) { return { text: q.text, p: P[q.p.id] || q.p, t: q.t, src: q }; }); this._pops(dt); this.pops = this.pops.map(function (q) { q.src.t = q.t; return q.src; });
    if (this.calm) this.shake = 0;
    if (this.vig) { ctx.globalAlpha = 1; ctx.drawImage(this.vig, 0, 0, W, H); }
    if (this.flash > 0) { ctx.fillStyle = 'rgba(255,244,214,' + (this.flash * 0.22).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); }
  }

  /* What the taker aims with: the ring and target of a penalty, the dotted flight and spin of a free kick. */
  _setPiece(m, mv, o, g) {
    var ctx = this.ctx, dpr = this.dpr, pen = m.pen ? m.pen() : null, path = m.fkPath ? m.fkPath() : null, i, q;
    if (pen && pen.human) {
      var b = this._P(m.ball.x, m.ball.y, 0.11), br = Math.max(2.3 * dpr, 0.135 * b[2]), rr = br * (1.7 + 4.2 * pen.ring);
      var col = pen.ring < 0.2 ? '#6fe0b0' : pen.ring < 0.55 ? '#ffbe3b' : '#ff5a4d';
      ctx.lineWidth = 2 * dpr; ctx.strokeStyle = 'rgba(244,248,255,0.5)'; ctx.beginPath(); ctx.arc(b[0], b[1], br * 1.7, 0, 6.2832); ctx.stroke();
      ctx.lineWidth = 5 * dpr; ctx.strokeStyle = 'rgba(6,10,24,0.6)'; ctx.beginPath(); ctx.arc(b[0], b[1], rr, 0, 6.2832); ctx.stroke();
      ctx.lineWidth = 3 * dpr; ctx.strokeStyle = col; ctx.stroke();
      var a = this._P(g * HX, -g * pen.lat, pen.z), r = Math.max(7 * dpr, 0.3 * a[2]);
      ctx.lineWidth = 4.5 * dpr; ctx.strokeStyle = 'rgba(6,10,24,0.75)'; ctx.beginPath(); ctx.arc(a[0], a[1], r, 0, 6.2832); ctx.moveTo(a[0] - r * 1.5, a[1]); ctx.lineTo(a[0] - r * 0.5, a[1]); ctx.moveTo(a[0] + r * 0.5, a[1]); ctx.lineTo(a[0] + r * 1.5, a[1]); ctx.moveTo(a[0], a[1] - r * 1.5); ctx.lineTo(a[0], a[1] - r * 0.5); ctx.moveTo(a[0], a[1] + r * 0.5); ctx.lineTo(a[0], a[1] + r * 1.5); ctx.stroke();
      ctx.lineWidth = 2.2 * dpr; ctx.strokeStyle = '#ffbe3b'; ctx.stroke(); ctx.fillStyle = '#ffbe3b'; ctx.beginPath(); ctx.arc(a[0], a[1], 2.4 * dpr, 0, 6.2832); ctx.fill();
    }
    if (path && path.length > 1) {
      for (i = 0; i < path.length; i++) {
        q = this._P(path[i].x, path[i].y, path[i].z); var last = i === path.length - 1, rad = Math.max(1.8 * dpr, 0.075 * q[2]) * (last ? 2.1 : 1);
        ctx.fillStyle = 'rgba(6,10,24,0.55)'; ctx.beginPath(); ctx.arc(q[0], q[1], rad + 1.2 * dpr, 0, 6.2832); ctx.fill();
        ctx.fillStyle = last ? '#ffbe3b' : 'rgba(255,255,255,' + (0.95 - 0.45 * i / path.length).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(q[0], q[1], rad, 0, 6.2832); ctx.fill();
      }
      // how the ball is being struck: the dot moves off-centre with bend and dip
      var fk = m.restart.fk, at = o.spinAt, cx = at ? at[0] * dpr : this.W - 74 * dpr, cy = at ? at[1] * dpr : this.H * 0.56, R = 26 * dpr;      // o.spinAt: where a touch screen has put the pad that turns it
      this.spinBox = [cx - R - 9 * dpr, cy - R - 9 * dpr, 2 * R + 18 * dpr, 2 * R + 37 * dpr];      // the dial and its label, for whatever must keep clear of them
      ctx.fillStyle = 'rgba(8,12,26,0.78)'; ctx.beginPath(); ctx.arc(cx, cy, R + 9 * dpr, 0, 6.2832); ctx.fill();
      ctx.fillStyle = '#fbfcff'; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.2832); ctx.fill();
      ctx.strokeStyle = 'rgba(26,32,54,0.35)'; ctx.lineWidth = 1.2 * dpr; ctx.beginPath(); ctx.moveTo(cx - R, cy); ctx.lineTo(cx + R, cy); ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy + R); ctx.stroke();
      ctx.fillStyle = '#ff5a4d'; ctx.beginPath(); ctx.arc(cx + fk.sx * R * 0.68, cy - fk.sy * R * 0.68, 6 * dpr, 0, 6.2832); ctx.fill();
      ctx.font = '700 ' + Math.round(11 * dpr) + 'px ' + this.nameFont; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = 'rgba(8,12,26,0.78)'; ctx.fillRect(cx - 24 * dpr, cy + R + 12 * dpr, 48 * dpr, 16 * dpr); ctx.fillStyle = '#e8eefc'; ctx.fillText('SPIN', cx, cy + R + 24 * dpr);
    }
  }

  /* Radar: the whole pitch from above. */
  _hud(m, o) {
    var ctx = this.ctx, dpr = this.dpr, W = this.W, H = this.H;
    var w = clamp(W * 0.17, 120 * dpr, 210 * dpr), h = w * 0.62, x0 = (W - w) / 2, y0 = H - h - 12 * dpr;
    if (H < 420 * dpr) { w *= 0.8; h *= 0.8; x0 = (W - w) / 2; y0 = H - h - 6 * dpr; }
    if (H > W) { x0 = W - w - 14 * dpr; y0 = 70 * dpr; }   // portrait: the stands leave room up top
    this.radarBox = [x0 - 4 * dpr, y0 - 4 * dpr, w + 8 * dpr, h + 8 * dpr];      // where it is, for whatever must keep clear of it
    ctx.fillStyle = 'rgba(8,13,30,0.84)'; ctx.fillRect(x0 - 4 * dpr, y0 - 4 * dpr, w + 8 * dpr, h + 8 * dpr);
    ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = dpr;
    ctx.strokeRect(x0, y0, w, h); ctx.beginPath(); ctx.moveTo(x0 + w / 2, y0); ctx.lineTo(x0 + w / 2, y0 + h); ctx.stroke();
    ctx.beginPath(); ctx.arc(x0 + w / 2, y0 + h / 2, h * 0.14, 0, 6.2832); ctx.stroke();
    var bw = w * C.BOX_X / (2 * HX), bh = h * C.BOX_HY / HY;
    ctx.strokeRect(x0, y0 + (h - bh) / 2, bw, bh); ctx.strokeRect(x0 + w - bw, y0 + (h - bh) / 2, bw, bh);
    var mx = function (x) { return x0 + (x + HX) / (2 * HX) * w; }, my = function (y) { return y0 + (HY - y) / (2 * HY) * h; };
    for (var i = 0; i < 22; i++) {
      var p = m.players[i], kit = this.kits[p.team], col = p.role === 'GK' ? kit.gk : kit.shirt; if (p.off) continue;
      var mark = p === o.ctrl ? '#ffbe3b' : p === o.ctrl2 ? P2 : null, r = (mark ? 4.2 : 3) * dpr;
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(mx(p.x), my(p.y), r, 0, 6.2832); ctx.fill();
      ctx.strokeStyle = mark || (lum(col) < 0.35 ? 'rgba(255,255,255,0.75)' : 'rgba(8,12,26,0.8)');
      ctx.lineWidth = (mark ? 1.8 : 1) * dpr; ctx.stroke();
    }
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(mx(m.ball.x), my(m.ball.y), 2.3 * dpr, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = '#0a0f22'; ctx.lineWidth = dpr; ctx.stroke();
  }
}

Renderer.FAN = FAN; Renderer.fansSheet = fansSheet; Renderer.fanLooks = fanLooks; Renderer.P2 = P2; Renderer.SKIN = SKIN; Renderer.HAIR = HAIR; Renderer.BOOT_PICK = BOOT_PICK; Renderer.SPONSORS = SPONSORS;      // the made-up names on the boards; the 3D shirts carry them too
root.Renderer = Renderer; root.Labels = Labels;
if (typeof module !== 'undefined' && module.exports) module.exports = { Renderer: Renderer, Labels: Labels };
})(typeof window !== 'undefined' ? window : globalThis);
