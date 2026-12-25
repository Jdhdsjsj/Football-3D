/* Floodlight Cup: my squad. The players of the clubs in the game as cards; packs of five bought with coins that are won by playing
   (there is no other way to get coins, and nothing here costs money); an eleven of my own picked from the cards I hold, which then
   plays as a side like any other. Rules and sums only: nothing here draws. */
(function (root) {
'use strict';

var TIERS = [{ id: 'bronze', name: 'Bronze', min: 0, dup: 25 }, { id: 'silver', name: 'Silver', min: 70, dup: 60 }, { id: 'gold', name: 'Gold', min: 78, dup: 150 }, { id: 'elite', name: 'Elite', min: 85, dup: 400 }];
/* odds: the chance in a hundred that a card is bronze, silver, gold, elite. sure: one card of the five is at least this tier. */
var PACKS = [
  { id: 'bronze', name: 'Bronze pack', cost: 300, n: 5, odds: [70, 26, 4, 0], sure: 0 },
  { id: 'silver', name: 'Silver pack', cost: 800, n: 5, odds: [22, 52, 24, 2], sure: 1 },
  { id: 'gold', name: 'Gold pack', cost: 2000, n: 5, odds: [0, 35, 52, 13], sure: 2 }
];
var COLORS = [{ name: 'Red', hex: '#d0222e' }, { name: 'Maroon', hex: '#7a1730' }, { name: 'Orange', hex: '#f07d1a' }, { name: 'Yellow', hex: '#f4cf1f' }, { name: 'Green', hex: '#0f7a43' }, { name: 'Sky blue', hex: '#6ec1ee' },
  { name: 'Blue', hex: '#1b3f9c' }, { name: 'Navy', hex: '#16284f' }, { name: 'Purple', hex: '#6a2da8' }, { name: 'White', hex: '#f4f6fb' }, { name: 'Black', hex: '#1b1c22' }, { name: 'Pink', hex: '#f04fa0' }];
var PATTERNS = ['plain', 'stripes', 'hoops', 'halves', 'sash'], LINES = ['GK', 'DEF', 'MID', 'FWD'], START = '4-3-3';
var PAY = { win: 300, draw: 150, loss: 75 }, LEVEL = { easy: 0.8, normal: 1, hard: 1.25, legend: 1.5 };

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function whole(v, a, b, or) { return typeof v === 'number' && v === v ? clamp(Math.round(v), a, b) : or; }
function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function forms() { return (root.Sim && root.Sim.FORMATIONS) || {}; }
function tier(ovr) { return ovr >= 85 ? 3 : ovr >= 78 ? 2 : ovr >= 70 ? 1 : 0; }
function better(a, b) { return b.ovr - a.ovr || (a.id < b.id ? -1 : 1); }
function lum(hex) { return (parseInt(hex.substr(1, 2), 16) * 0.299 + parseInt(hex.substr(3, 2), 16) * 0.587 + parseInt(hex.substr(5, 2), 16) * 0.114) / 255; }

/* Every card there is: the eleven and the bench of each club (countries are left out: their men are mostly here already with
   their clubs). A player whose ratings were looked up keeps them; one whose overall alone is known has just that; an invented
   player is about as good as his club is in his line. */
function pool(teams, formations) {
  var out = [];
  teams.forEach(function (t) {
    if (t.group === 'nation' || t.group === 'mine') return;
    var f = formations[t.formation] || [], R = t.rating || {};
    var add = function (p, role, key, bench) {
      var line = role === 'GK' ? R.gk : role === 'DEF' ? R.def : role === 'MID' ? R.mid : R.att, r = p.r, guess = !r || !r.ovr || !!r.est;
      if (!r || !r.ovr) r = { ovr: clamp(Math.round((line || 70) + (bench ? -4 : 0) + hash(t.id + '/' + p.name) % (bench ? 5 : 7) - (bench ? 2 : 3)), 40, 99), est: true };
      else if (r.pac === undefined) r = { ovr: r.ovr, est: true };      // for the match engine: his overall is all there is to go on
      out.push({ id: t.id + ':' + key, name: p.name, role: role, ovr: r.ovr, r: r, guess: guess, club: t.short, clubId: t.id, num: p.num, look: p.look || 0 });
    };
    t.players.forEach(function (p, k) { add(p, f[k] ? f[k][0] : 'MID', String(k), false); });
    (t.bench || []).forEach(function (b, k) { add(b, LINES.indexOf(b.pos) >= 0 ? b.pos : 'MID', 'b' + k, true); });
  });
  return out;
}
function index(list) { if (!list.__by) { var by = {}; list.forEach(function (c) { by[c.id] = c; }); Object.defineProperty(list, '__by', { value: by }); } return list.__by; }
function tiersOf(list) { if (!list.__tiers) { var t = [[], [], [], []]; list.forEach(function (c) { t[tier(c.ovr)].push(c); }); Object.defineProperty(list, '__tiers', { value: t }); } return list.__tiers; }
function mine(club, list) { var by = index(list); return club.owned.map(function (id) { return by[id]; }).filter(Boolean).sort(better); }

/* The eleven mended or made: every place whose card is good keeps it; each empty place takes the best man of its own position that
   is left, and failing that the best of the rest. A keeper keeps goal and nobody else does. False if I do not hold enough cards. */
function fill(club, list, keep) {
  var by = index(list), form = forms()[club.formation], own = mine(club, list), used = {}, xi = [], k, i, c;
  if (!form) return false;
  for (k = 0; k < 11; k++) { c = keep && club.xi ? by[club.xi[k]] : null; if (c && club.owned.indexOf(c.id) >= 0 && !used[c.id] && (c.role === 'GK') === (k === 0)) { xi[k] = c.id; used[c.id] = 1; } else xi[k] = null; }
  for (var pass = 0; pass < 2; pass++) for (k = 0; k < 11; k++) {
    if (xi[k]) continue;
    for (i = 0; i < own.length; i++) { c = own[i]; if (used[c.id] || (c.role === 'GK') !== (k === 0) || (pass === 0 && c.role !== form[k][0])) continue; xi[k] = c.id; used[c.id] = 1; break; }
  }
  for (k = 0; k < 11; k++) if (!xi[k]) return false;
  club.xi = xi; return true;
}
function best(club, list) { return fill(club, list, false); }
function overall(club, list) { var by = index(list), s = 0, n = 0; (club.xi || []).forEach(function (id) { if (by[id]) { s += by[id].ovr; n++; } }); return n ? Math.round(s / n) : 0; }

/* A club to start with: a thousand coins and sixteen modest cards (two keepers, five defenders, five midfielders, four forwards). */
function newClub(list, rng) {
  var club = { v: 2, name: 'My Squad', short: 'MYS', coins: 1000, owned: [], xi: [], formation: START, shirt: 6, trim: 9, pattern: 'plain', crest: '', packs: 0 }, need = { GK: 2, DEF: 5, MID: 5, FWD: 4 };
  LINES.forEach(function (role) {
    var lo = 63, hi = 71, from; do { from = list.filter(function (c) { return c.role === role && c.ovr >= lo && c.ovr <= hi; }); lo--; hi++; } while (from.length < need[role] + 2 && lo > 59);
    for (var n = 0; n < need[role] && from.length; n++) club.owned.push(from.splice(Math.floor(rng() * from.length), 1)[0].id);
  });
  best(club, list); return club;
}

function pack(id) { for (var i = 0; i < PACKS.length; i++) if (PACKS[i].id === id) return PACKS[i]; return null; }
function canOpen(club, id) { var p = pack(id); return !!p && club.coins >= p.cost; }
/* Open a pack: its price is taken, five different cards come out. One I do not have joins the club; one I have already comes back
   as coins. Nothing happens, and null comes back, if I cannot pay. */
function open(club, id, list, rng) {
  var p = pack(id); if (!p || club.coins < p.cost) return null;
  var T = tiersOf(list), used = {}, got = [], i;
  var pickTier = function (odds) { var sum = 0, t; for (t = 0; t < 4; t++) sum += T[t].length ? odds[t] : 0; var x = rng() * sum; for (t = 0; t < 4; t++) { if (!T[t].length) continue; x -= odds[t]; if (x < 0) return t; } return 3; };
  var pickCard = function (t) { var L = T[t], i = Math.min(L.length - 1, Math.floor(rng() * L.length)), n = 0; while (used[L[(i + n) % L.length].id] && n < L.length) n++; var c = L[(i + n) % L.length]; used[c.id] = 1; return c; };      // one already out: the next along
  for (i = 0; i < p.n; i++) got.push(pickCard(pickTier(p.odds)));
  if (!got.some(function (c) { return tier(c.ovr) >= p.sure; })) got[p.n - 1] = pickCard(pickTier(p.odds.map(function (w, t) { return t >= p.sure ? w : 0; })));
  club.coins -= p.cost; club.packs = (club.packs || 0) + 1;
  got.sort(function (a, b) { return a.ovr - b.ovr || (a.id < b.id ? -1 : 1); });      // the best card is turned over last
  return { pack: p, cards: got.map(function (c) { var isNew = club.owned.indexOf(c.id) < 0, coins = isNew ? 0 : TIERS[tier(c.ovr)].dup; if (isNew) club.owned.push(c.id); else club.coins += coins; return { card: c, isNew: isNew, coins: coins }; }) };
}

/* Put a card I hold in place k of the eleven. A man already in the eleven changes places with whoever is there. */
function setSlot(club, k, id, list) {
  var c = index(list)[id]; if (!c || k !== Math.floor(k) || k < 0 || k > 10 || club.owned.indexOf(id) < 0 || (c.role === 'GK') !== (k === 0)) return false;
  var at = club.xi.indexOf(id); if (at === k) return true;
  if (at >= 0) club.xi[at] = club.xi[k];
  club.xi[k] = id; return true;
}
/* Another shape: the same eleven men, each in his own position where the shape has room, the rest wherever is left. */
function setFormation(club, f, list) {
  var form = forms()[f], by = index(list); if (!form) return false;
  var men = club.xi.slice(1).map(function (id) { return by[id]; }).sort(better), xi = [club.xi[0]], used = {}, k, i;
  for (var pass = 0; pass < 2; pass++) for (k = 1; k < 11; k++) {
    if (xi[k]) continue;
    for (i = 0; i < men.length; i++) { if (used[men[i].id] || (pass === 0 && men[i].role !== form[k][0])) continue; xi[k] = men[i].id; used[men[i].id] = 1; break; }
  }
  club.formation = f; club.xi = xi; return true;
}

/* My squad as a side the game can play: the eleven, a bench of the best of the rest (a keeper and six others), colours, a rating
   for each line. Null if the eleven is not whole. */
function team(club, list) {
  var by = index(list), form = forms()[club.formation], men = (club.xi || []).map(function (id) { return by[id]; });
  if (!form || men.length !== 11 || men.some(function (c) { return !c; })) return null;
  var taken = {}, num = function (c) { var n = c.num >= 1 && c.num <= 99 && !taken[c.num] ? c.num : 0; if (!n) { n = c.role === 'GK' ? 1 : 2; while (taken[n]) n++; } taken[n] = 1; return n; };
  var players = men.map(function (c) { return { name: c.name, num: num(c), look: c.look, r: c.r, card: c.id }; });
  var rest = mine(club, list).filter(function (c) { return club.xi.indexOf(c.id) < 0; }), gk = rest.filter(function (c) { return c.role === 'GK'; }).slice(0, 1), others = rest.filter(function (c) { return c.role !== 'GK'; }).slice(0, 6);
  var bench = gk.concat(others).map(function (c) { return { id: c.id, name: c.name, num: num(c), pos: c.role, look: c.look, r: { ovr: c.ovr, est: !!c.guess } }; });
  var sum = {}, cnt = {}; men.forEach(function (c, k) { var role = form[k][0]; sum[role] = (sum[role] || 0) + c.ovr; cnt[role] = (cnt[role] || 0) + 1; });
  var line = function (role) { return cnt[role] ? Math.round(sum[role] / cnt[role]) : overall(club, list); };
  var shirt = COLORS[clamp(club.shirt | 0, 0, COLORS.length - 1)].hex, trim = COLORS[clamp(club.trim | 0, 0, COLORS.length - 1)].hex, light = '#f4f6fb', dark = '#1b1c22';
  if (trim === shirt) trim = lum(shirt) > 0.55 ? dark : light;
  var away = lum(shirt) > 0.55 ? dark : light, pattern = PATTERNS.indexOf(club.pattern) >= 0 ? club.pattern : 'plain';
  return { id: 'mine', name: club.name, short: club.short, lg: 'my', group: 'mine', formation: club.formation, crest: club.crest || '', cheer: [club.name + '! ' + club.name + '!'],
    kit: { shirt: shirt, trim: trim, shorts: pattern === 'plain' ? trim : shirt, socks: shirt, pattern: pattern, sleeve: shirt },
    alt: { shirt: away, trim: shirt, shorts: away, socks: away, pattern: 'plain', sleeve: away }, gk: '#3ee08a',
    players: players, bench: bench, rating: { att: line('FWD'), mid: line('MID'), def: line('DEF'), gk: men[0].ovr } };
}

/* What a match pays: by the result, twenty a goal up to five goals, and more on the harder levels. */
function reward(o) {
  var base = PAY[o.result] || PAY.loss, goals = clamp(o.goals | 0, 0, 5), f = LEVEL[o.level] || 1;
  return Math.round((base * f + goals * 20) / 5) * 5;
}
function drillReward(scored) { return 10 * clamp(scored | 0, 0, 10); }

function cleanName(v) { return String(v === undefined || v === null ? '' : v).replace(/<[^>]*>/g, ' ').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 16).trim(); }
/* Up to three capitals for the scoreboard. tr: put into capitals the Turkish way (i becomes İ, ı becomes I). */
function cleanShort(v, name, tr) {
  var up = function (x) { x = String(x || ''); return (tr ? x.toLocaleUpperCase('tr') : x.toUpperCase()).replace(/[^A-Z0-9ÇĞİÖŞÜ]/g, '').slice(0, 3); }, s = up(v);
  if (s.length < 2) s = up(name); return s.length < 2 ? 'MYS' : s;
}
/* December 2026: seven benches changed when the squad lists were read (two men were listed twice, five had left their clubs). A card
   saved before that names a place on a bench, so this says where each of those men is now; null: he is no longer a card, and his
   owner is paid for him. A club carries v: 2 once it has been through this. */
var GONE_PAY = 150, MOVED = { 'atl:b3': 'atl:9', 'atl:b4': 'atl:b3', 'atl:b5': 'atl:b4', 'atl:b6': 'atl:b5', 'mil:b4': 'mil:10', 'mil:b5': 'mil:b4', 'mil:b6': 'mil:b5', 'tot:b6': 'juv:b2', 'avl:b0': 'che:0',
  'new:b4': 'juv:b5', 'new:b5': 'new:b4', 'new:b6': 'new:b5', 'oma:b1': null, 'oma:b2': 'oma:b1', 'oma:b3': 'oma:b2', 'oma:b4': 'oma:b3', 'oma:b5': 'oma:b4', 'oma:b6': 'oma:b5',
  'mon:b1': null, 'mon:b2': 'mon:b1', 'mon:b3': 'mon:b2', 'mon:b4': 'mon:b3', 'mon:b5': 'mon:b4', 'mon:b6': 'mon:b5' };
/* A saved club made safe to use. Cards that no longer exist are dropped, the eleven is mended, numbers are put back in range.
   Nothing at all is no club. Too few cards to field a side is no club either, unless rng is given: then the club is topped up with
   a draw of starter cards and keeps its coins, its name and the cards that are still good. */
function tidy(o, list, rng) {
  if (!o || typeof o !== 'object' || !Array.isArray(o.owned)) return null;
  var by = index(list), seen = {}, club = { owned: [] }, old = !(o.v >= 2), paid = 0, now = function (id) { return old && typeof id === 'string' && MOVED.hasOwnProperty(id) ? MOVED[id] : id; };
  o.owned.forEach(function (id) {
    var to = now(id);
    if (to !== id && (to === null || seen[to])) { paid += GONE_PAY; return; }      // he is no longer a card, or I now hold him twice
    if (typeof to === 'string' && by[to] && !seen[to]) { seen[to] = 1; club.owned.push(to); }
  });
  club.name = cleanName(o.name) || 'My Squad'; club.short = cleanShort(o.short, club.name); club.coins = whole(o.coins, 0, 99999999, 0); club.packs = whole(o.packs, 0, 9999999, 0);
  club.formation = forms()[o.formation] ? o.formation : START; club.shirt = whole(o.shirt, 0, COLORS.length - 1, 6); club.trim = whole(o.trim, 0, COLORS.length - 1, 9); club.pattern = PATTERNS.indexOf(o.pattern) >= 0 ? o.pattern : 'plain';
  club.crest = typeof o.crest === 'string' && /^[a-z]{2,12} [a-z]{2,12}$/.test(o.crest) ? o.crest : '';      // a shape and a pattern for the badge, by name; the drawing code decides whether it knows them
  club.xi = Array.isArray(o.xi) ? o.xi.slice(0, 11).map(now) : []; club.v = 2;
  if (paid) club.coins = clamp(club.coins + paid, 0, 99999999);
  if (fill(club, list, true)) return club;
  if (!rng) return null;
  newClub(list, rng).owned.forEach(function (id) { if (!seen[id]) { seen[id] = 1; club.owned.push(id); } });
  return fill(club, list, true) ? club : null;
}

var api = { TIERS: TIERS, PACKS: PACKS, COLORS: COLORS, PATTERNS: PATTERNS, tier: tier, pool: pool, index: index, newClub: newClub, tidy: tidy, open: open, canOpen: canOpen, pack: pack, setSlot: setSlot, setFormation: setFormation,
  best: best, overall: overall, mine: mine, team: team, reward: reward, drillReward: drillReward, cleanName: cleanName, cleanShort: cleanShort };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.Cards = api;
})(typeof window !== 'undefined' ? window : globalThis);
