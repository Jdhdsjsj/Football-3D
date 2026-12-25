/* Floodlight Cup: the extra modes. A player of my own (made up by me, put into a side in place of somebody, getting better as he
   plays) and the free-kick challenge. Rules and sums only: nothing here draws. */
(function (root) {
'use strict';

var KEYS = ['pac', 'sho', 'pas', 'dri', 'def', 'phy'], LOW = 40, START = 60, TOP = 95, SKINS = 6, HAIRS = 7, BOOTS = 5;      // how many skin tones, hair colours and pairs of boots the drawing code has
var NAMES = { pac: 'Pace', sho: 'Shooting', pas: 'Passing', dri: 'Dribbling', def: 'Defending', phy: 'Physical' };
/* What counts for how much, by where he plays. Each row adds up to one. */
var WEIGHTS = { FWD: { sho: 0.30, pac: 0.22, dri: 0.22, pas: 0.10, phy: 0.12, def: 0.04 }, MID: { pas: 0.28, dri: 0.22, sho: 0.14, pac: 0.12, def: 0.12, phy: 0.12 }, DEF: { def: 0.38, phy: 0.22, pac: 0.16, pas: 0.12, dri: 0.08, sho: 0.04 } };
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function whole(v, a, b, or) { return typeof v === 'number' && v === v ? clamp(Math.round(v), a, b) : or; }

function newPlayer() {
  var a = {}; KEYS.forEach(function (k) { a[k] = START; });
  return { on: false, name: 'My Player', num: 10, pos: 'FWD', foot: 'R', skin: 0, hair: 0, boots: 0, a: a, pts: 30, team: '', swap: 9, played: 0, goals: 0, assists: 0 };
}
function overall(me) { var w = WEIGHTS[me.pos] || WEIGHTS.FWD, s = 0; KEYS.forEach(function (k) { s += me.a[k] * w[k]; }); return Math.round(s); }
/* How many stars of skill moves he has: by his dribbling, the same way the match engine counts them for any rated player. */
function stars(me) { var d = me.a.dri; return d >= 88 ? 5 : d >= 83 ? 4 : d >= 76 ? 3 : 2; }
/* One point into an attribute, or one back out of it. Never above 95, and nothing comes back out below the 60 he began with. */
function spend(me, key, by) {
  if (KEYS.indexOf(key) < 0) return false;
  if (by > 0) { if (me.pts < 1 || me.a[key] >= TOP) return false; me.a[key]++; me.pts--; return true; }
  if (me.a[key] <= START) return false; me.a[key]--; me.pts++; return true;
}
/* A saved player made safe to use: anything missing or out of range is put right. Nothing at all stays nothing. */
function tidy(o) {
  if (!o || typeof o !== 'object') return null;
  var me = newPlayer(), name = String(o.name === undefined ? '' : o.name).replace(/<[^>]*>/g, ' ').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 14).trim();
  me.on = !!o.on; me.name = name || 'My Player'; me.num = whole(o.num, 1, 99, 10); me.pos = WEIGHTS[o.pos] ? o.pos : 'FWD'; me.foot = o.foot === 'L' ? 'L' : 'R';
  me.skin = whole(o.skin, 0, SKINS - 1, 0); me.hair = whole(o.hair, 0, HAIRS - 1, 0); me.boots = whole(o.boots, 0, BOOTS - 1, 0);
  KEYS.forEach(function (k) { me.a[k] = whole(o.a && o.a[k], LOW, TOP, START); });
  me.pts = whole(o.pts, 0, 9999, 0); me.team = typeof o.team === 'string' ? o.team.slice(0, 12) : ''; me.swap = whole(o.swap, 1, 10, 9);
  me.played = whole(o.played, 0, 99999, 0); me.goals = whole(o.goals, 0, 99999, 0); me.assists = whole(o.assists, 0, 99999, 0);
  return me;
}
/* The side with my player in it: a copy, with him in the place I chose. Any other side, or mine while he is left out, comes back as it is. */
function withPlayer(team, me) {
  if (!me || !me.on || !team || me.team !== team.id) return team;
  var out = {}, k, slot = clamp(me.swap, 1, team.players.length - 1); for (k in team) out[k] = team[k];
  out.players = team.players.map(function (p) { var q = {}; for (var j in p) q[j] = p[j]; return q; });
  var gone = out.players[slot];
  out.players.forEach(function (p, i) { if (i !== slot && p.num === me.num) p.num = gone.num; });      // whoever had his number takes the one that has come free
  out.players[slot] = asMan(me);
  return out;
}
/* My player as one of a side's men: his name, number, looks, better foot and what he can do. more: anything else the sheet should say about him. */
function asMan(me, more) {
  var p = { name: me.name, num: me.num, look: me.skin, hair: me.hair, boots: me.boots, foot: me.foot, mine: true, r: { ovr: overall(me), pac: me.a.pac, sho: me.a.sho, pas: me.a.pas, dri: me.a.dri, def: me.a.def, phy: me.a.phy } }, k;
  for (k in more || {}) p[k] = more[k];
  return p;
}
/* What a match was for him: the goals and assists that were his own (those of a man who came on for him are not), and the man himself
   if he is still on the pitch. Nothing if he was not in that side. */
function played(match, side, me) {
  var t = match && match.teams[side], k = -1; if (!t || !me || !me.on) return null;
  t.data.players.forEach(function (q, i) { if (q.mine) k = i; }); if (k < 0) return null;
  var p = match.players[side * 11 + k], g = 0, a = 0;
  match.goals.forEach(function (x) { if (x.og) return; if (x.scorer === p && x.name === me.name) g++; if (x.assistBy === p && x.assist === me.name) a++; });
  return { goals: g, assists: a, man: p.name === me.name && !p.off ? p : null };
}
/* What a match is worth to him: a point for playing, one a goal, one an assist, one for being the best man on the pitch; five at most. */
function earn(me, s) {
  var g = Math.max(0, s.goals | 0), a = Math.max(0, s.assists | 0), n = Math.min(5, 1 + g + a + (s.motm ? 1 : 0));
  me.pts += n; me.played++; me.goals += g; me.assists += a; return n;
}

/* A mark out of ten for one man's match. s: goals, assists, shots, passes (that reached a team-mate), tackles, result ('win', 'draw',
   'loss'), yellow, red. Six is an ordinary afternoon. */
function rating(s) {
  s = s || {}; var n = function (v) { return typeof v === 'number' && v > 0 ? v : 0; }, g = n(s.goals), v = 6;
  v += g > 0 ? 1.2 + (g - 1) * 0.9 : 0; v += n(s.assists) * 0.7 + Math.min(0.9, n(s.passes) * 0.02) + Math.min(1, n(s.tackles) * 0.2) + Math.min(0.4, n(s.shots) * 0.1);
  v += s.result === 'win' ? 0.3 : s.result === 'loss' ? -0.3 : 0; if (s.yellow) v -= 0.3; if (s.red) v -= 1.5;
  return Math.round(clamp(v, 3, 10) * 10) / 10;
}

/* The free-kick challenge. A number of free kicks to the side I play, one after another, from spots around the edge of the area.
   The match engine does the football; this sets each kick, decides when it is over, and keeps the count.
   Call note(e) with every event of the match and tick(dt) after every step. */
var SPOTS = [[18, 0], [19, 4], [19, -4], [20, 8], [20, -8], [21, 0], [22, 5], [22, -5], [21, 12], [21, -12], [24, 2], [24, -2]];      // metres out from the goal line, metres across
function FreeKicks(match, o) {
  this.m = match; this.n = (o && o.kicks) || 10; this.rng = (o && o.rng) || Math.random; this.kick = 0; this.results = []; this.scored = 0; this.done = false;
  this.order = SPOTS.map(function (s, i) { return i; }); for (var q = this.order.length - 1; q > 0; q--) { var j = Math.floor(this.rng() * (q + 1)), x = this.order[q]; this.order[q] = this.order[j]; this.order[j] = x; }
  this.wait = 0; this.live = false; this.t = 0; this.idle = 0; this.saved = false; this.goalFor = -1;
}
FreeKicks.prototype = {
  start: function () { this.next(); },
  next: function () {
    if (this.results.length >= this.n) { this.done = true; return; }
    var m = this.m, me = m.human >= 0 ? m.human : 0, s = SPOTS[this.order[this.results.length % this.order.length]];
    this.kick = this.results.length + 1; this.live = false; this.t = 0; this.idle = 0; this.saved = false; this.goalFor = -1;
    m.startRestart('freekick', me, (52.5 - s[0]) * m.teams[me].dir, s[1], true);
  },
  note: function (e) { if (e.type === 'save') this.saved = true; else if (e.type === 'goal') this.goalFor = e.team; },
  end: function (res) { this.results.push(res); if (res === 'goal') this.scored++; this.wait = res === 'goal' ? 2.4 : 1.4; },
  tick: function (dt) {
    var m = this.m, me = m.human >= 0 ? m.human : 0, b = m.ball;
    if (this.done) return;
    if (this.wait > 0) {
      if (this.goalFor === me && this.results[this.results.length - 1] !== 'goal') { this.results[this.results.length - 1] = 'goal'; this.scored++; this.wait = 2.4; }      // in off the keeper, or put in on the rebound: a goal all the same
      this.wait -= dt; if (this.wait <= 0) this.next(); return;
    }
    if (this.goalFor >= 0) { this.end(this.goalFor === me ? 'goal' : 'miss'); return; }
    if (!this.live) {      // the ball is down and waiting for me
      if (m.state === 'restart') { this.idle += dt; if (this.idle > 12) this.end('miss'); }      // nobody took it
      else if (m.state === 'play') { this.live = true; this.t = 0; }
      return;
    }
    this.t += dt;
    if (this.saved) this.end('saved');
    else if (m.state !== 'play' || this.t > 5 || (b.owner && b.owner.team !== me && this.t > 0.4)) this.end('miss');      // out of play, cleared, or nothing came of it
  }
};

var api = { KEYS: KEYS, NAMES: NAMES, TOP: TOP, START: START, newPlayer: newPlayer, overall: overall, stars: stars, spend: spend, tidy: tidy, withPlayer: withPlayer, asMan: asMan, played: played, earn: earn, rating: rating, SKINS: SKINS, HAIRS: HAIRS, BOOTS: BOOTS, FreeKicks: FreeKicks, SPOTS: SPOTS };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.Modes = api;
})(typeof window !== 'undefined' ? window : globalThis);
