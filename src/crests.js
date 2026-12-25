/* Floodlight Cup: a badge for every team, drawn for this game.
   A badge is a shape, a pattern in the team's two colours and sometimes one plain mark in a third. There are no letters and no
   pictures in them, and none is modelled on a real club's or federation's crest: real teams are in this game by name only.
   Every piece is one SVG path in a 100 by 100 box, so the same badge can be written as SVG or painted on a canvas. */
(function (root) {
'use strict';

var SHAPES = {
  shield: 'M10 6H90V50C90 76 70 90 50 97C30 90 10 76 10 50Z',
  round: 'M50 4A46 46 0 1 1 49.9 4Z',
  hex: 'M50 3L91 26V74L50 97L9 74V26Z',
  diamond: 'M50 2L95 50L50 98L5 50Z',
  arch: 'M12 96V42C12 18 28 4 50 4C72 4 88 18 88 42V96Z',
  square: 'M18 8H82Q92 8 92 18V82Q92 92 82 92H18Q8 92 8 82V18Q8 8 18 8Z',
  oval: 'M50 3C74 3 88 24 88 50C88 76 74 97 50 97C26 97 12 76 12 50C12 24 26 3 50 3Z',
  notch: 'M10 6H32L50 15L68 6H90V52C90 76 70 90 50 97C30 90 10 76 10 52Z',
  pennon: 'M12 6H88V64L50 97L12 64Z',
  kite: 'M50 3C64 10 78 13 90 13C90 52 74 82 50 98C26 82 10 52 10 13C22 13 36 10 50 3Z'
};
function rays() {      // a fan of five wedges from the foot of the badge
  var out = [], r = 150, cx = 50, cy = 98;
  for (var k = 1; k < 10; k += 2) { var a = Math.PI * k / 10, b = Math.PI * (k + 1) / 10; out.push('M' + cx + ' ' + cy + 'L' + Math.round(cx - r * Math.cos(a)) + ' ' + Math.round(cy - r * Math.sin(a)) + 'L' + Math.round(cx - r * Math.cos(b)) + ' ' + Math.round(cy - r * Math.sin(b)) + 'Z'); }
  return out.join(' ');
}
var PATTERNS = {
  pales: 'M20 0H32V100H20Z M44 0H56V100H44Z M68 0H80V100H68Z',
  bars: 'M0 22H100V34H0Z M0 44H100V56H0Z M0 66H100V78H0Z',
  bend: 'M-6 20L20 -6L106 80L80 106Z',
  perpale: 'M50 0H100V100H50Z',
  perfess: 'M0 50H100V100H0Z',
  chevron: 'M0 76L50 36L100 76V96L50 56L0 96Z',
  saltire: 'M0 14L14 0L100 86L86 100Z M86 0L100 14L14 100L0 86Z',
  cross: 'M41 0H59V100H41Z M0 38H100V56H0Z',
  quarter: 'M0 0H50V50H0Z M50 50H100V100H50Z',
  chief: 'M0 0H100V34H0Z',
  pile: 'M12 0H88L50 74Z',
  flank: 'M0 0H26V100H0Z M74 0H100V100H74Z',
  waves: 'M0 54Q12 44 25 54Q38 64 50 54Q62 44 75 54Q88 64 100 54V65Q88 75 75 65Q62 55 50 65Q38 75 25 65Q12 55 0 65Z M0 76Q12 66 25 76Q38 86 50 76Q62 66 75 76Q88 86 100 76V87Q88 97 75 87Q62 77 50 87Q38 97 25 87Q12 77 0 87Z',
  rays: rays(),
  checks: 'M0 0H25V25H0Z M50 0H75V25H50Z M25 25H50V50H25Z M75 25H100V50H75Z M0 50H25V75H0Z M50 50H75V75H50Z M25 75H50V100H25Z M75 75H100V100H75Z'
};
var MARKS = {
  disc: 'M50 35A15 15 0 1 1 49.9 35Z',
  ring: 'M50 31A19 19 0 1 1 49.9 31Z M50 40A10 10 0 1 0 50.1 40Z',
  lozenge: 'M50 29L67 50L50 71L33 50Z',
  tri: 'M50 32L69 66H31Z',
  bar: 'M31 44H69V56H31Z'
};
var MARK_DY = { chief: 14, waves: -20, chevron: -22 };      // where the mark sits, so that it stays clear of the pattern

/* Which shape and pattern each team wears: "shape pattern" and, for some, a mark. No two teams share a shape and a pattern. */
var SPEC = {
  gal: 'shield perpale', mci: 'shield pile', tot: 'shield cross', int: 'shield pales', ata: 'shield perfess ring', dor: 'shield chevron', eyp: 'shield saltire', hil: 'shield chief disc', red: 'shield flank lozenge', gsm: 'shield waves disc',
  bes: 'round chevron', ala: 'round bars', ars: 'round chief lozenge', mun: 'round pales', 'new': 'round bend', bar: 'round pile', rom: 'round quarter', spo: 'round perpale ring', hbc: 'round waves', sol: 'round rays',
  fen: 'hex chevron', riz: 'hex perfess lozenge', cor: 'hex cross', liv: 'hex bend', avl: 'hex quarter', mil: 'hex bars', cro: 'hex chief disc', nas: 'hex perpale', ngr: 'hex flank disc',
  tra: 'diamond perfess', koc: 'diamond pales', gfk: 'diamond chief', che: 'diamond saltire', ath: 'diamond chevron', juv: 'diamond perpale', par: 'diamond bars', aja: 'diamond pile', sui: 'diamond bend', usa: 'diamond quarter',
  goz: 'arch quarter', amd: 'arch bars', nap: 'arch chevron', rbl: 'arch pile', pto: 'arch perpale lozenge', bpw: 'arch flank tri',
  ibf: 'square pile', gen: 'square quarter', bet: 'square bend', bay: 'square chevron', ben: 'square perfess lozenge', psv: 'square pales', mia: 'square saltire', irv: 'square chief bar',
  kon: 'oval bend', atl: 'oval saltire', vil: 'oval pile', mon: 'oval chevron', bra: 'oval perfess disc', fra: 'oval chief lozenge', nor: 'oval pales', swe: 'oval flank disc', uru: 'oval waves', kor: 'oval checks',
  kas: 'notch chief ring', esp: 'notch bend', mar: 'notch pile', bel: 'notch pales', ita: 'notch chevron', sen: 'notch perfess tri', aut: 'notch saltire', pol: 'notch quarter', col: 'notch flank lozenge', alg: 'notch waves',
  erz: 'pennon bend', rma: 'pennon chief disc', eng: 'pennon saltire', por: 'pennon perpale ring', ned: 'pennon bars', tur: 'pennon chevron', den: 'pennon pile', sco: 'pennon flank ring', ecu: 'pennon rays', can: 'pennon quarter',
  sam: 'kite bars', lev: 'kite pales', cel: 'kite quarter', arg: 'kite chevron', ger: 'kite chief tri', jpn: 'kite bend', mex: 'kite flank disc', civ: 'kite waves', nga: 'kite checks', kes: 'kite pile', oma: 'kite cross'
};

function rgb(h) { return [parseInt(h.substr(1, 2), 16), parseInt(h.substr(3, 2), 16), parseInt(h.substr(5, 2), 16)]; }
function dist(a, b) { var x = rgb(a), y = rgb(b); return Math.sqrt((x[0] - y[0]) * (x[0] - y[0]) + (x[1] - y[1]) * (x[1] - y[1]) + (x[2] - y[2]) * (x[2] - y[2])); }
function lum(h) { var c = rgb(h); return (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / 255; }
function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
var LIGHT = '#f5f7fb', DARK = '#16171c', GOLD = '#f6c21a';

/* What a team's badge is made of: its shape, pattern and mark, and the three colours. */
function spec(team) {
  var own = typeof team.crest === 'string' ? team.crest.split(' ') : [], p = own.length === 2 && SHAPES[own[0]] && PATTERNS[own[1]] ? own : (SPEC[team.id] || '').split(' '), k = team.kit || {}, c1 = k.shirt || '#2a6fdb', c2 = k.trim || LIGHT;      // a side may ask for a shape and a pattern of its own
  if (!SHAPES[p[0]] || !PATTERNS[p[1]]) { var h = hash(String(team.id || team.name || '')), S = Object.keys(SHAPES), P = Object.keys(PATTERNS); p = [S[h % S.length], P[(h >>> 8) % P.length], '']; }
  if (dist(c1, c2) < 90) c2 = k.shorts && dist(c1, k.shorts) >= 90 ? k.shorts : lum(c1) > 0.5 ? DARK : LIGHT;
  var c3 = LIGHT, best = -1, cand = [LIGHT, DARK, GOLD];
  for (var i = 0; i < cand.length; i++) { var d = Math.min(dist(cand[i], c1), dist(cand[i], c2)); if (d > best) { best = d; c3 = cand[i]; } }
  return { shape: p[0], pattern: p[1], mark: MARKS[p[2]] ? p[2] : '', c1: c1, c2: c2, c3: c3 };
}
/* The pieces inside the outline, back to front: each one path, one colour, and how far down it is moved. */
function layers(team) {
  var s = spec(team), out = [{ d: 'M0 0H100V100H0Z', fill: s.c1, dy: 0 }, { d: PATTERNS[s.pattern], fill: s.c2, dy: 0 }];
  if (s.mark) out.push({ d: MARKS[s.mark], fill: s.c3, dy: MARK_DY[s.pattern] || 0 });
  return out;
}
var uid = 0;
function svg(team, cls) {
  var s = spec(team), L = layers(team), id = 'crest' + (uid++), shape = SHAPES[s.shape], body = '';
  for (var i = 0; i < L.length; i++) body += '<path d="' + L[i].d + '" fill="' + L[i].fill + '"' + (L[i].dy ? ' transform="translate(0 ' + L[i].dy + ')"' : '') + '/>';
  return '<svg class="' + (cls || 'crest') + '" viewBox="0 0 100 100" aria-hidden="true"><defs><clipPath id="' + id + '"><path d="' + shape + '"/></clipPath></defs>' +
    '<g clip-path="url(#' + id + ')">' + body + '</g>' +
    '<path d="' + shape + '" fill="none" stroke="#0a1024" stroke-opacity="0.6" stroke-width="8" stroke-linejoin="round"/><path d="' + shape + '" fill="none" stroke="#f1f4ff" stroke-width="4.5" stroke-linejoin="round"/></svg>';
}
/* The same badge on a canvas, size pixels square with its top left corner at (x, y). */
var paths = {};
function path(d) { return paths[d] || (paths[d] = new Path2D(d)); }
function draw(ctx, team, x, y, size) {
  if (typeof Path2D === 'undefined') return;
  var s = spec(team), L = layers(team), shape = path(SHAPES[s.shape]);
  ctx.save(); ctx.translate(x, y); ctx.scale(size / 100, size / 100);
  ctx.save(); ctx.clip(shape);
  for (var i = 0; i < L.length; i++) { ctx.save(); if (L[i].dy) ctx.translate(0, L[i].dy); ctx.fillStyle = L[i].fill; ctx.fill(path(L[i].d)); ctx.restore(); }
  ctx.restore();
  ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(10,16,36,0.6)'; ctx.lineWidth = 8; ctx.stroke(shape); ctx.strokeStyle = '#f1f4ff'; ctx.lineWidth = 4.5; ctx.stroke(shape);
  ctx.restore();
}

var api = { SHAPES: SHAPES, PATTERNS: PATTERNS, MARKS: MARKS, spec: spec, layers: layers, svg: svg, draw: draw };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.Crests = api;
})(typeof window !== 'undefined' ? window : globalThis);
