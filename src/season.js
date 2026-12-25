/* Floodlight Cup: competitions that last longer than one match. A league season (everybody plays everybody, a table, top scorers) and a
   group-stage cup (eight groups of four, then a last sixteen played to a finish). Nothing here draws or plays football: it keeps the
   fixtures and the results, and asks for a result whenever a match is not the player's own. Everything is plain data, so a competition
   can be saved and picked up again. Teams are named by their id. */
(function (root) {
'use strict';

/* Fixtures by the circle method: one side stays put, the rest turn round it. Each round is a list of [home, away]. */
function roundRobin(n, legs) {
  var m = n % 2 ? n + 1 : n, rounds = [], r, k, a, b, x;
  for (r = 0; r < m - 1; r++) {
    var round = [];
    a = m - 1; b = r; round.push(r % 2 ? [a, b] : [b, a]);
    for (k = 1; k < m / 2; k++) { a = (r + k) % (m - 1); b = (r - k + m - 1) % (m - 1); round.push(k % 2 ? [a, b] : [b, a]); }
    rounds.push(round.filter(function (f) { return f[0] < n && f[1] < n; }));
  }
  if (legs === 2) for (r = 0, x = rounds.length; r < x; r++) rounds.push(rounds[r].map(function (f) { return [f[1], f[0]]; }));
  return rounds;
}

/* played: [{ a, b, s: [goals a, goals b] }]. Order: points, goal difference, goals scored, then the order the sides were listed in. */
function table(n, played) {
  var rows = [], i;
  for (i = 0; i < n; i++) rows.push({ i: i, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 });
  played.forEach(function (g) {
    var A = rows[g.a], B = rows[g.b], x = g.s[0], y = g.s[1];
    A.p++; B.p++; A.gf += x; A.ga += y; B.gf += y; B.ga += x;
    if (x > y) { A.w++; B.l++; A.pts += 3; } else if (y > x) { B.w++; A.l++; B.pts += 3; } else { A.d++; B.d++; A.pts++; B.pts++; }
  });
  return rows.sort(function (q, r) { return r.pts - q.pts || (r.gf - r.ga) - (q.gf - q.ga) || r.gf - q.gf || q.i - r.i; });
}

function mix(a, rng) { for (var q = a.length - 1; q > 0; q--) { var j = Math.floor(rng() * (q + 1)), x = a[q]; a[q] = a[j]; a[j] = x; } return a; }
function blank(rounds) { return rounds.map(function (r) { return r.map(function () { return null; }); }); }

function newLeague(o) {
  var ids = o.rng ? mix(o.ids.slice(), o.rng) : o.ids.slice(), rounds = roundRobin(ids.length, o.legs === 1 ? 1 : 2);
  return { kind: 'league', name: o.name, ids: ids, me: o.me, legs: o.legs === 1 ? 1 : 2, round: 0, rounds: rounds, res: blank(rounds), goals: {}, done: false, champion: null };
}

/* ids: thirty-two sides, the best first. Four pots of eight; every group takes one side from each pot. */
function newTour(o) {
  var rng = o.rng, pots = [0, 1, 2, 3].map(function (k) { return mix(o.ids.slice(k * 8, k * 8 + 8), rng); }), legs = o.legs === 2 ? 2 : 1, groups = [], g;
  for (g = 0; g < 8; g++) { var rounds = roundRobin(4, legs); groups.push({ ids: pots.map(function (p) { return p[g]; }), rounds: rounds, res: blank(rounds) }); }
  return { kind: 'tour', name: o.name, ids: o.ids.slice(), me: o.me, legs: legs, stage: 'groups', round: 0, groups: groups, ko: null, koRound: 0, out: false, champion: null, goals: {} };
}

var KO = ['Round of 16', 'Quarter-finals', 'Semi-finals', 'Final'];
function myGroup(c) { for (var g = 0; g < c.groups.length; g++) if (c.groups[g].ids.indexOf(c.me) >= 0) return g; return -1; }
function flat(ids, rounds, res) { var out = []; rounds.forEach(function (r, ri) { r.forEach(function (f, k) { if (res[ri][k]) out.push({ a: f[0], b: f[1], s: res[ri][k] }); }); }); return out; }

/* The table of a league, or of one group of a cup, with each row carrying its side's id. */
function standing(c, gi) {
  var src = c.kind === 'league' ? c : c.groups[gi];
  return table(src.ids.length, flat(src.ids, src.rounds, src.res)).map(function (r) { r.id = src.ids[r.i]; return r; });
}

/* My next match: { home, away, knockout, stage }, or null when there is none (finished, or I am out). */
function next(c) {
  var k, f, me;
  if (c.kind === 'league') {
    if (c.done) return null; me = c.ids.indexOf(c.me); f = c.rounds[c.round];
    for (k = 0; k < f.length; k++) if (f[k][0] === me || f[k][1] === me) return { home: c.ids[f[k][0]], away: c.ids[f[k][1]], knockout: false, stage: 'Matchday ' + (c.round + 1) + ' of ' + c.rounds.length };
    return null;
  }
  if (c.out || c.stage === 'done') return null;
  if (c.stage === 'groups') {
    var g = c.groups[myGroup(c)]; me = g.ids.indexOf(c.me); f = g.rounds[c.round];
    for (k = 0; k < f.length; k++) if (f[k][0] === me || f[k][1] === me) return { home: g.ids[f[k][0]], away: g.ids[f[k][1]], knockout: false, stage: 'Group ' + 'ABCDEFGH'.charAt(myGroup(c)) + ', matchday ' + (c.round + 1) + ' of ' + g.rounds.length };
    return null;
  }
  f = c.ko[c.koRound];
  for (k = 0; k < f.length; k++) if (f[k].w === null && (f[k].a === c.me || f[k].b === c.me)) return { home: f[k].a, away: f[k].b, knockout: true, stage: KO[c.koRound] };
  return null;
}

function credit(c, goals) { (goals || []).forEach(function (g) { if (!g || !g.name) return; var key = g.id + '|' + g.name; c.goals[key] = (c.goals[key] || 0) + 1; }); }

function seedKo(c) {
  var W = [], R = [], g, tie = function (a, b) { return { a: a, b: b, s: null, pens: null, w: null }; }, first = [], second = [];
  for (g = 0; g < 8; g++) { var rows = standing(c, g); W.push(rows[0].id); R.push(rows[1].id); }
  for (g = 0; g < 8; g += 2) { first.push(tie(W[g], R[g + 1])); second.push(tie(W[g + 1], R[g])); }      // a winner and his runner-up go into opposite halves
  c.ko = [first.concat(second), [], [], []];
  [4, 2, 1].forEach(function (n, k) { for (var q = 0; q < n; q++) c.ko[k + 1].push(tie(null, null)); });
  c.koRound = 0; c.stage = 'ko'; c.out = W.indexOf(c.me) < 0 && R.indexOf(c.me) < 0;
}

/* Play the current round. mine: the result of my own match as it was played, { score: [home, away], pens: [home, away] | null,
   goals: [{ id, name }] }, or null to have it simulated like the others. sim(homeId, awayId, knockout, rng) gives the same shape back. */
function play(c, mine, sim, rng) {
  var one = function (home, away, knockout) { return mine && (home === c.me || away === c.me) ? mine : sim(home, away, knockout, rng); }, r;
  if (c.kind === 'league') {
    if (c.done) return;
    c.rounds[c.round].forEach(function (f, k) { r = one(c.ids[f[0]], c.ids[f[1]], false); c.res[c.round][k] = [r.score[0], r.score[1]]; credit(c, r.goals); });
    if (++c.round >= c.rounds.length) { c.done = true; c.champion = standing(c)[0].id; }
    return;
  }
  if (c.stage === 'groups') {
    c.groups.forEach(function (g) { g.rounds[c.round].forEach(function (f, k) { r = one(g.ids[f[0]], g.ids[f[1]], false); g.res[c.round][k] = [r.score[0], r.score[1]]; credit(c, r.goals); }); });
    if (++c.round >= c.groups[0].rounds.length) seedKo(c);
    return;
  }
  if (c.stage !== 'ko') return;
  var ties = c.ko[c.koRound];
  ties.forEach(function (t) {
    r = one(t.a, t.b, true); t.s = [r.score[0], r.score[1]]; t.pens = t.s[0] === t.s[1] && r.pens ? [r.pens[0], r.pens[1]] : null; credit(c, r.goals);
    t.w = t.s[0] > t.s[1] ? t.a : t.s[1] > t.s[0] ? t.b : (t.pens && t.pens[1] > t.pens[0] ? t.b : t.a);
    if ((t.a === c.me || t.b === c.me) && t.w !== c.me) c.out = true;
  });
  if (c.koRound < 3) { ties.forEach(function (t, i) { var nx = c.ko[c.koRound + 1][i >> 1]; if (i % 2 === 0) nx.a = t.w; else nx.b = t.w; }); c.koRound++; }
  else { c.champion = ties[0].w; c.stage = 'done'; }
}

/* Everything that is left, simulated: for seeing how a cup ends once I am out of it. */
function finish(c, sim, rng) { var guard = 0; while (!(c.kind === 'league' ? c.done : c.stage === 'done') && guard++ < 200) play(c, null, sim, rng); }

function scorers(c, n) {
  var out = Object.keys(c.goals).map(function (k) { var cut = k.indexOf('|'); return { id: k.slice(0, cut), name: k.slice(cut + 1), goals: c.goals[k] }; });
  out.sort(function (a, b) { return b.goals - a.goals || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0); });
  return out.slice(0, n);
}

/* A result for a match nobody plays. o.team(id) gives the side, o.quick(a, b, rng) the score (and penalties when level); the goals are
   shared out among the outfield players, forwards first and better players more often. */
function simWith(o) {
  var W = { GK: 0, DEF: 0.5, MID: 1.6, FWD: 4 };
  function share(t, n, rng) {
    var form = o.formations[t.formation] || [], w = t.players.map(function (p, k) { var role = form[k] ? form[k][0] : 'MID', v = ((p.r ? p.r.ovr : 70) - 40) / 40; return k === 0 ? 0 : (W[role] === undefined ? 1 : W[role]) * v * v; }), sum = 0, out = [], i, x;
    for (i = 0; i < w.length; i++) sum += w[i];
    while (out.length < n && sum > 0) { x = rng() * sum; for (i = 0; i < w.length; i++) { x -= w[i]; if (x < 0) break; } out.push({ id: t.id, name: t.players[Math.min(i, w.length - 1)].name }); }
    return out;
  }
  return function (homeId, awayId, knockout, rng) {
    var a = o.team(homeId), b = o.team(awayId), r = o.quick(a, b, rng), level = r.score[0] === r.score[1];
    return { score: [r.score[0], r.score[1]], pens: knockout && level ? r.pens : null, goals: share(a, r.score[0], rng).concat(share(b, r.score[1], rng)) };
  };
}

var api = { roundRobin: roundRobin, table: table, newLeague: newLeague, newTour: newTour, next: next, play: play, finish: finish, standing: standing, scorers: scorers, simWith: simWith, myGroup: myGroup, KO: KO };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.Season = api;
})(typeof window !== 'undefined' ? window : globalThis);
