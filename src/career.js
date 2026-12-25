/* Floodlight Cup: manager career. One real club over as many seasons as you like: its whole squad (the eleven, the bench and the
   rest, from people.js), who plays, buying and selling in two windows a season, players who grow and grow old, an academy, a board
   that wants something of you, and other clubs that will offer you a job or take one away.
   Nothing here draws or plays football. A career is plain data (it is saved as it is); everything else is worked out from it and
   from the world, which is the game's own teams and people and never changes. Money is in millions of euros, to a tenth.
   Players are named by an id: "fen:3" is the fourth man of Fenerbahçe's eleven, "fen:b2" the third on its bench, "fen:r5" the sixth
   of the rest, "m12" an invented player (an academy boy, or the youngster who takes a retired man's place at another club). */
(function (root) {
'use strict';

var LINE = { GK: 'GK', LB: 'DEF', RB: 'DEF', CB: 'DEF', DF: 'DEF', DM: 'MID', CM: 'MID', AM: 'MID', LW: 'FWD', RW: 'FWD', FW: 'FWD', CF: 'FWD' };
var MAX_SQUAD = 30, MIN_SQUAD = 16;
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return (h ^ (h >>> 15)) >>> 0; }
function tenth(v) { return Math.round(v * 10) / 10; }
function mean(a) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i]; return a.length ? s / a.length : 0; }

/* Where a place in a shape is on the pitch, as a position: y below nought is the right-hand side. */
function slotPos(f) {
  var role = f[0], x = f[1], y = f[2];
  if (role === 'GK') return 'GK';
  if (role === 'DEF') return Math.abs(y) > 0.5 ? (y < 0 ? 'RB' : 'LB') : 'CB';
  if (role === 'MID') return x < -0.2 ? 'DM' : x > 0.02 ? 'AM' : 'CM';
  return Math.abs(y) > 0.5 ? (y < 0 ? 'RW' : 'LW') : 'CF';
}

/* What a player is worth. It doubles about every five points of overall; the young cost more and the old much less. */
var AGE_F = [[21, 1.25], [23, 1.15], [27, 1], [28, 0.92], [29, 0.82], [30, 0.7], [31, 0.58], [32, 0.46], [33, 0.36], [34, 0.27], [35, 0.2]];
function value(ovr, age, line) {
  var f = 0.14, i; for (i = 0; i < AGE_F.length; i++) if (age <= AGE_F[i][0]) { f = AGE_F[i][1]; break; }
  return Math.max(0.1, tenth(120 * Math.pow(1.16, ovr - 90) * f * (line === 'GK' ? 0.8 : 1)));
}

/* ------------------------------------------------------------------ the world: what is true before any career begins */
function world(teams, people, formations) {
  var W = { clubs: [], players: {}, byClub: {}, team: {}, formations: formations, level: {} };
  teams.forEach(function (t) {
    var s = t.group === 'real' ? people.of(t.id) : null, form = formations[t.formation]; if (!s || !form) return;
    var list = [], low = {}, lowXI = {};
    var add = function (id, p, who, line, r, est) {
      var q = { id: id, club: t.id, name: p.name, num: p.num || 0, look: p.look === undefined ? hash(id) % 20 : p.look, pos: who.pos, line: line, age: who.age, nat: who.nat, ovr: r.ovr, r: r.pac === undefined ? null : r, est: !!est };
      if (who.est) q.ageEst = true;
      W.players[id] = q; list.push(id); if (!low[line] || q.ovr < low[line]) low[line] = q.ovr; return q;
    };
    t.players.forEach(function (p, k) { var r = p.r || { ovr: t.rating[form[k][0] === 'GK' ? 'gk' : form[k][0] === 'DEF' ? 'def' : form[k][0] === 'MID' ? 'mid' : 'att'], est: true }; add(t.id + ':' + k, p, s.xi[k], form[k][0], r, r.est); });
    for (var k in low) lowXI[k] = low[k];
    t.bench.forEach(function (p, k) { add(t.id + ':b' + k, p, s.bench[k], p.pos, p.r || { ovr: (low[p.pos] || 70) - 1, est: true }, !p.r || p.r.est); });
    /* the rest: nobody looked their ratings up, so each is put a little below the weakest man of his line, and lower still while he is young */
    var lowAll = {}; for (k in low) lowAll[k] = low[k];
    s.rest.forEach(function (p, k) {
      var id = t.id + ':r' + k, line = LINE[p.pos], top = (lowXI[line] || 70) - 1, base = (lowAll[line] || 70) - 2 - Math.max(0, 22 - p.age) * 1.5 - hash(id) % 3;
      add(id, p, p, line, { ovr: clamp(Math.round(base), 45, top) }, true);
    });
    W.byClub[t.id] = list; W.team[t.id] = t; W.clubs.push({ id: t.id, name: t.name, short: t.short, lg: t.lg });
    W.level[t.id] = Math.round(mean(t.players.map(function (p, i) { return W.players[t.id + ':' + i].ovr; })) * 10) / 10;
  });
  return W;
}

/* ------------------------------------------------------------------ a player over the years
   What he may become is fixed the day the career starts (by his age, with a little luck that is his own); each summer he moves
   towards it while he is young, holds through his best years, and then goes back. A keeper lasts about three years longer. */
function potential(b) {
  var h = hash(b.id + '/pot'), a = b.age, up = a <= 20 ? 4 + h % 7 : a <= 21 ? 3 + h % 5 : a <= 23 ? 1 + h % 4 : a <= 25 ? h % 3 : a <= 27 ? h % 2 : 0;
  return clamp(b.ovr + up, b.ovr, Math.max(b.ovr, 94));
}
function summer(ovr, age, pot, gk, h) {
  var a = gk ? age - 3 : age;
  if (a < 24) return ovr < pot ? Math.min(pot, ovr + Math.max(1, Math.round((pot - ovr) * (0.3 + (h % 20) / 100)))) : ovr;
  if (a < 30) return ovr < pot ? ovr + 1 : ovr;
  if (a < 32) return ovr - h % 2;
  if (a < 34) return ovr - 1 - h % 2;
  if (a < 36) return ovr - 2 - h % 2;
  return ovr - 3 - h % 2;
}
function memo(c) {
  if (!c.__m || c.__m.rev !== c.rev) {
    var m = { rev: c.rev, made: {}, list: (c.made || []).map(dec), squads: null, line: {}, team: {}, man: {} };
    m.list.forEach(function (p) { m.made[p.id] = p; });
    Object.defineProperty(c, '__m', { value: m, enumerable: false, writable: true, configurable: true });
  }
  return c.__m;
}
/* An invented player is kept in the save as one line of text: id|club|position|age|country|overall|potential|the year he came|looks|name. */
function enc(p) { return [p.id, p.club, p.pos, p.age, p.nat, p.ovr, p.pot, p.year0, p.look, p.name].join('|'); }
function dec(s) { var f = String(s).split('|'); return { id: f[0], club: f[1], pos: f[2], line: LINE[f[2]] || 'MID', age: +f[3], nat: f[4], ovr: +f[5], pot: +f[6], year0: +f[7], look: +f[8], name: f.slice(9).join('|'), num: 0 }; }
function touch(c) { c.rev = ((c.rev | 0) + 1) % 1e9; }
function baseOf(W, c, pid) { return W.players.hasOwnProperty(pid) ? W.players[pid] : memo(c).made[pid] || (pid === 'me' && isPro(c) ? c.me : null); }
/* A player's career (c.kind 'pro'): c.me is { name, line, ovr, num, age0 }, the one man I play. His club picks its own side and does
   its own business; I am always in its eleven unless I am banned or hurt. */
var ME_POS = { DEF: 'CB', MID: 'CM', FWD: 'CF' };
function isPro(c) { return !!c && c.kind === 'pro' && !!c.me; }

/* A player as he is this season: { id, name, num, pos, line, age, nat, ovr, pot, value, club, est, look, made }. */
function player(W, c, pid) {
  var m = memo(c); if (m.man[pid]) return m.man[pid];
  if (pid === 'me') {      // a player's career: the man I am. He is as good as I have made him, whatever his age.
    if (!isPro(c)) return null; var me = c.me, mine = me.age0 + c.year;
    return (m.man.me = { id: 'me', name: me.name, num: me.num, pos: ME_POS[me.line], line: me.line, age: mine, nat: '', ovr: me.ovr, pot: Math.max(me.ovr, 95), value: value(me.ovr, mine, me.line), club: c.club, est: false, look: 0, made: false, me: true, base: { ovr: me.ovr } });
  }
  var b = baseOf(W, c, pid); if (!b) return null;
  var years = c.year - (b.year0 || 0), pot = b.pot || potential(b), ovr = b.ovr, y;
  for (y = 0; y < years; y++) ovr = summer(ovr, b.age + y, pot, b.line === 'GK', hash(pid + '/' + ((b.year0 || 0) + y)));
  ovr = clamp(ovr + ((c.boost && c.boost[pid]) | 0), 40, 99);
  var age = b.age + years, club = c.moved.hasOwnProperty(pid) ? c.moved[pid] : b.club;
  return (m.man[pid] = { id: pid, name: b.name, num: b.num, pos: b.pos, line: b.line, age: age, nat: b.nat, ovr: ovr, pot: Math.max(pot, ovr), value: value(ovr, age, b.line), club: club, est: !!b.est, look: b.look, made: pid.indexOf(':') < 0, base: b });
}

/* Who is at a club now: its own men who have not left, the men who have come, and the invented ones it has. */
function squads(W, c) {
  var m = memo(c); if (m.squads) return m.squads;
  var out = {}, id, pid, to;
  for (id in W.byClub) out[id] = W.byClub[id].filter(function (p) { return !c.moved.hasOwnProperty(p); });
  for (pid in c.moved) { to = c.moved[pid]; if (out[to]) out[to].push(pid); }
  m.list.forEach(function (p) { if (!c.moved.hasOwnProperty(p.id) && out[p.club]) out[p.club].push(p.id); });
  if (isPro(c) && out[c.club]) out[c.club].push('me');
  return (m.squads = out);
}
function squad(W, c, id) { return (squads(W, c)[id] || []).slice(); }
function better(a, b) { return b.ovr - a.ovr || a.age - b.age || (a.id < b.id ? -1 : 1); }

/* ------------------------------------------------------------------ who plays
   My own club plays whom I pick. Another club keeps its usual eleven while those men are there; a place that falls empty goes to the
   best man of that line, and from the second season a man three points better than the one in his place takes it from him. */
function pickFor(W, c, id, keep, formation, challenge, skip) {
  var form = W.formations[formation], men = squad(W, c, id).map(function (pid) { return player(W, c, pid); }).filter(function (p) { return !skip || !skip[p.id]; }).sort(better), used = {}, xi = [], k, i, p;
  /* the best man left for a place: of its own line if sameLine; among equals, the one whose position it is */
  var bestFor = function (k, sameLine) {
    var want = slotPos(form[k]), role = form[k][0], best = null, bs = -1;
    for (i = 0; i < men.length; i++) {
      p = men[i]; if (used[p.id] || (p.line === 'GK') !== (k === 0) || (sameLine && p.line !== role)) continue;
      var s = p.ovr * 100 + (p.line === role ? 50 : 0) + (p.pos === want ? 1 : 0);
      if (s > bs) { bs = s; best = p; }
    }
    return best;
  };
  for (k = 0; k < 11; k++) { p = keep && keep[k] ? player(W, c, keep[k]) : null; if (p && p.club === id && !used[p.id] && (!skip || !skip[p.id]) && (p.line === 'GK') === (k === 0)) { xi[k] = p; used[p.id] = 1; } else xi[k] = null; }
  if (challenge) for (k = 0; k < 11; k++) { if (!xi[k]) continue; p = bestFor(k, true); if (p && p.ovr >= xi[k].ovr + 3) { delete used[xi[k].id]; xi[k] = p; used[p.id] = 1; } }
  /* the empty places, a line at a time: the best men of the line first, then each to the place that is his where there is one */
  ['GK', 'DEF', 'MID', 'FWD'].forEach(function (role) {
    var slots = [], chosen = [], j;
    for (k = 0; k < 11; k++) if (!xi[k] && form[k][0] === role) slots.push(k);
    for (i = 0; i < men.length && chosen.length < slots.length; i++) if (!used[men[i].id] && men[i].line === role) { chosen.push(men[i]); used[men[i].id] = 1; }
    slots.forEach(function (k) { for (j = 0; j < chosen.length; j++) if (chosen[j] && chosen[j].pos === slotPos(form[k])) { xi[k] = chosen[j]; chosen[j] = null; return; } });
    slots.forEach(function (k) { if (xi[k]) return; for (j = 0; j < chosen.length; j++) if (chosen[j]) { xi[k] = chosen[j]; chosen[j] = null; return; } });
  });
  for (k = 0; k < 11; k++) if (!xi[k]) { p = bestFor(k, false); if (!p && k === 0) for (i = 0; i < men.length; i++) if (!used[men[i].id]) { p = men[i]; break; } if (p) { xi[k] = p; used[p.id] = 1; } }
  return { xi: xi, used: used, men: men };
}
function benchFor(men, used, keep) {
  var out = [], i, p, by = {};
  men.forEach(function (q) { by[q.id] = q; });
  (keep || []).forEach(function (pid) { p = by[pid]; if (p && !used[pid] && out.length < 7) { out.push(p); used[pid] = 1; } });
  if (!out.some(function (q) { return q.line === 'GK'; })) for (i = 0; i < men.length; i++) if (!used[men[i].id] && men[i].line === 'GK') { if (out.length >= 7) delete used[out.pop().id]; out.unshift(men[i]); used[men[i].id] = 1; break; }
  for (i = 0; i < men.length && out.length < 7; i++) if (!used[men[i].id] && men[i].line !== 'GK') { out.push(men[i]); used[men[i].id] = 1; }
  var order = { GK: 0, DEF: 1, MID: 2, FWD: 3 };
  return out.sort(function (a, b) { return order[a.line] - order[b.line] || better(a, b); });
}
function untouched(W, c, id) { var list = W.byClub[id], now = squads(W, c)[id]; if (!now || now.length !== list.length) return false; for (var i = 0; i < list.length; i++) if (now.indexOf(list[i]) < 0) return false; return true; }

/* { formation, xi: [pid], bench: [pid] } for any club. Men who cannot play (c.out) are left out of my side; nobody tracks that for the others. */
function lineup(W, c, id) {
  var m = memo(c); if (m.line[id]) return m.line[id];
  var t = W.team[id]; if (!t) return null;
  var pro = isPro(c) && id === c.club, mine = id === c.club && !pro, formation = mine ? c.squad.formation : t.formation, base = W.byClub[id], keepXI, keepBench, r, bench, skip = null;
  if (mine) { keepXI = c.squad.xi; keepBench = c.squad.bench; skip = notFit(c); }
  else { keepXI = base.slice(0, 11); keepBench = c.year === 0 ? base.slice(11, 11 + t.bench.length) : null; if (pro) { skip = notFit(c); skip.me = 1; } }
  r = pickFor(W, c, id, keepXI, formation, !mine && c.year > 0, skip);
  if (skip && !r.xi.every(Boolean)) r = pickFor(W, c, id, keepXI, formation, false, pro ? { me: 1 } : null);      // too many are out to make eleven: better a tired or carded man than nobody
  if (pro && !(c.out.me > 0)) keepBench = seatMe(W, c, r, formation, keepBench);
  bench = benchFor(r.men, r.used, keepBench);
  return (m.line[id] = { formation: formation, xi: r.xi.map(function (p) { return p ? p.id : null; }), bench: bench.map(function (p) { return p.id; }) });
}

/* A player's career: I take the place of the weakest man of my line, and he sits down instead (the weakest outfield man of the
   bench makes room for him). Gives back who the bench should be. */
function seatMe(W, c, r, formation, keepBench) {
  var form = W.formations[formation], me = player(W, c, 'me'), k, at = -1, gone, worst = -1;
  for (k = 1; k < 11; k++) if (form[k][0] === me.line && r.xi[k] && (at < 0 || r.xi[k].ovr < r.xi[at].ovr)) at = k;
  if (at < 0) for (k = 1; k < 11; k++) if (r.xi[k] && (at < 0 || r.xi[k].ovr < r.xi[at].ovr)) at = k;
  if (at < 0) return keepBench;
  gone = r.xi[at]; delete r.used[gone.id]; r.xi[at] = me; r.used.me = 1;
  if (!keepBench) return [gone.id];
  keepBench = [gone.id].concat(keepBench);
  if (keepBench.length > 7) { for (k = 1; k < keepBench.length; k++) { var q = player(W, c, keepBench[k]); if (q && q.line !== 'GK' && (worst < 0 || q.ovr < player(W, c, keepBench[worst]).ovr)) worst = k; } keepBench.splice(worst < 0 ? keepBench.length - 1 : worst, 1); }
  return keepBench;
}
/* Where I am in my club's eleven, or -1 while I am out. */
function meSlot(W, c) { if (!isPro(c)) return -1; var lu = lineup(W, c, c.club); return lu ? lu.xi.indexOf('me') : -1; }

/* A club as the match engine and the menus want it: the game's own team with today's men in it. */
function ratings(p) {
  var b = p.base, d = p.ovr - b.ovr, r = { ovr: p.ovr };
  if (p.me) return r;
  if (!b.r) { r.est = true; return r; }
  ['pac', 'sho', 'pas', 'dri', 'def', 'phy'].forEach(function (k) { r[k] = clamp(b.r[k] + d, 20, 99); });
  if (b.est) r.est = true;
  return r;
}
function team(W, c, id) {
  var m = memo(c); if (m.team[id]) return m.team[id];
  var t = W.team[id], lu = lineup(W, c, id); if (!t || !lu) return null;
  var out = {}, k, used = {}, form = W.formations[lu.formation], sum = {}, cnt = {}, free = 12;
  for (k in t) out[k] = t[k];
  var men = lu.xi.concat(lu.bench).map(function (pid) { return player(W, c, pid); });
  men.forEach(function (p) { if (p.me) used[p.num] = p.id; });      // my own number is mine
  men.forEach(function (p) { if (p.num >= 1 && p.num <= 99 && !used[p.num]) used[p.num] = p.id; });      // a man keeps his own number if nobody ahead of him has it
  var numOf = function (p) { if (used[p.num] === p.id) return p.num; while (used[free]) free++; used[free] = p.id; return free; };
  out.formation = lu.formation;
  out.players = men.slice(0, 11).map(function (p, i) { var role = form[i][0]; sum[role] = (sum[role] || 0) + p.ovr; cnt[role] = (cnt[role] || 0) + 1; return { pid: p.id, name: p.name, num: numOf(p), look: p.look, r: ratings(p) }; });
  out.bench = men.slice(11).map(function (p) { return { pid: p.id, name: p.name, num: numOf(p), pos: p.line, look: p.look, r: ratings(p) }; });
  out.rating = { att: Math.round(sum.FWD / cnt.FWD), mid: Math.round(sum.MID / cnt.MID), def: Math.round(sum.DEF / cnt.DEF), gk: sum.GK };
  return (m.team[id] = out);
}
/* ------------------------------------------------------------------ my own selection */
function notFit(c) { var skip = {}, pid; for (pid in c.out) if (c.out[pid] > 0) skip[pid] = 1; return skip; }
/* Put one of my men in a place of the eleven. If he is in the eleven already the two swap; from the bench, the man he replaces takes his seat. */
function setSlot(W, c, k, pid) {
  var s = c.squad, p = player(W, c, pid), j, was;
  if (!(k >= 0 && k < 11) || k !== Math.floor(k) || !p || p.club !== c.club || (p.line === 'GK') !== (k === 0)) return false;
  was = s.xi[k]; j = s.xi.indexOf(pid);
  if (j === k) return true;
  if (j >= 0) { var other = player(W, c, was); if (other && (other.line === 'GK') !== (j === 0)) return false; s.xi[j] = was; }
  else { j = s.bench.indexOf(pid); if (j >= 0) { if (was) s.bench[j] = was; else s.bench.splice(j, 1); } }
  s.xi[k] = pid; touch(c); return true;
}
function setBench(W, c, pid, on) {
  var s = c.squad, p = player(W, c, pid), j = s.bench.indexOf(pid);
  if (!on) { if (j < 0) return false; s.bench.splice(j, 1); touch(c); return true; }
  if (!p || p.club !== c.club || j >= 0 || s.xi.indexOf(pid) >= 0 || s.bench.length >= 7) return false;
  s.bench.push(pid); touch(c); return true;
}
/* The strongest side I can put out today, and the best of the rest on the bench. */
function best(W, c) {
  var skip = notFit(c), r = pickFor(W, c, c.club, null, c.squad.formation, false, skip);
  c.squad.xi = r.xi.map(function (p) { return p.id; }); c.squad.bench = benchFor(r.men, r.used, null).map(function (p) { return p.id; }); touch(c);
}
/* A new shape: the same eleven men, each in a place of his own line where there is one. */
function setFormation(W, c, f) {
  var form = W.formations[f], s = c.squad, men, xi = [], k, i;
  if (!form) return false;
  men = s.xi.map(function (pid) { return player(W, c, pid); });
  for (k = 0; k < 11; k++) { xi[k] = null; for (i = 0; i < men.length; i++) if (men[i] && men[i].line === form[k][0] && (men[i].pos === slotPos(form[k]) || !men.some(function (q) { return q && q !== men[i] && q.line === form[k][0] && q.pos === slotPos(form[k]); }))) { xi[k] = men[i].id; men[i] = null; break; } }
  for (k = 1; k < 11; k++) if (!xi[k]) for (i = 0; i < men.length; i++) if (men[i] && men[i].line !== 'GK') { xi[k] = men[i].id; men[i] = null; break; }
  if (!xi[0]) for (i = 0; i < men.length; i++) if (men[i]) { xi[0] = men[i].id; men[i] = null; break; }
  s.formation = f; s.xi = xi; touch(c); return true;
}
/* The men of mine who must sit a match out: [{ id, matches, why }]. why: 'ban' (cards), 'hurt', or just 'out'. */
function unavailable(W, c) {
  return squad(W, c, c.club).filter(function (pid) { return c.out[pid] > 0; }).map(function (pid) { return { id: pid, matches: c.out[pid], why: (c.why && c.why[pid]) || 'out' }; });
}

/* ------------------------------------------------------------------ buying and selling
   Two windows a season: the summer one before the first match and a winter one at the half-way point. */
function news(c, text) { c.news.unshift({ y: c.year, text: text }); if (c.news.length > 30) c.news.length = 30; }
function money(v) { return '\u20ac' + (v >= 10 ? Math.round(v) : tenth(v)) + 'M'; }
function clubName(W, id) { return id === 'free' ? 'free agents' : W.team[id] ? W.team[id].name : id; }
/* 2: he is in his club's eleven, 1: on its bench, 0: neither. */
function standing(W, c, p) { if (!W.team[p.club]) return 0; var lu = lineup(W, c, p.club); return lu.xi.indexOf(p.id) >= 0 ? 2 : lu.bench.indexOf(p.id) >= 0 ? 1 : 0; }
/* What his club asks: more than he is worth on paper if he starts for them, about that if he does not. A free agent costs nothing. */
function price(W, c, pid) {
  var p = player(W, c, pid); if (!p || p.club === 'free') return 0;
  return Math.max(0.1, tenth(p.value * [0.95, 1.15, 1.35][standing(W, c, p)] * (1 + (hash(pid + '/ask/' + c.year) % 21) / 100)));
}
/* Would he come? Not if he is much better than my side; a man who does not start where he is will step down a little further. */
function keen(W, c, p) { var L = level(W, c, c.club); return p.club === 'free' ? p.ovr <= L + 12 : p.ovr <= L + (standing(W, c, p) === 2 ? 5 : 8); }
function count(W, c, id, line) { return squad(W, c, id).filter(function (pid) { return !line || player(W, c, pid).line === line; }).length; }
/* '' if I can sign him now; otherwise why not: nobody, mine, closed, full, keen (he will not come), club (they cannot spare him), money. */
function canBuy(W, c, pid) {
  var p = player(W, c, pid);
  if (!p || p.club === 'gone') return 'nobody';
  if (p.club === c.club) return 'mine';
  if (!c.window) return 'closed';
  if (count(W, c, c.club) >= MAX_SQUAD) return 'full';
  if (!keen(W, c, p)) return 'keen';
  if (W.team[p.club] && (count(W, c, p.club) <= 14 || (p.line === 'GK' && count(W, c, p.club, 'GK') <= 2))) return 'club';
  return price(W, c, pid) > c.money + 1e-9 ? 'money' : '';
}
function buy(W, c, pid) {
  if (canBuy(W, c, pid) !== '') return false;
  var p = player(W, c, pid), cost = price(W, c, pid);
  c.money = tenth(c.money - cost); c.moved[pid] = c.club;
  news(c, p.club === 'free' ? 'Signed ' + p.name + ', who was without a club.' : 'Signed ' + p.name + ' from ' + clubName(W, p.club) + ' for ' + money(cost) + '.');
  touch(c); return true;
}
/* The men for sale, the best first: [{ ...player, price, keen }]. o: line, club, free, maxPrice, maxAge, sort ('ovr', 'pot', 'price', 'age'), limit (60). */
function market(W, c, o) {
  o = o || {}; var out = [], add = function (pid) {
    var p = player(W, c, pid), k, x; if (!p || p.club === c.club || p.club === 'gone') return;
    if ((o.free && p.club !== 'free') || (o.club && p.club !== o.club) || (o.line && p.line !== o.line) || (o.maxAge && p.age > o.maxAge)) return;
    x = {}; for (k in p) if (k !== 'base') x[k] = p[k]; x.price = price(W, c, pid);
    if (o.maxPrice !== undefined && o.maxPrice !== null && x.price > o.maxPrice) return;
    x.keen = keen(W, c, p); out.push(x);
  }, pid;
  for (pid in W.players) add(pid);
  memo(c).list.forEach(function (m) { add(m.id); });
  var by = o.sort === 'pot' ? function (a, b) { return b.pot - a.pot || better(a, b); } : o.sort === 'price' ? function (a, b) { return a.price - b.price || better(a, b); } : o.sort === 'age' ? function (a, b) { return a.age - b.age || better(a, b); } : better;
  return out.sort(by).slice(0, o.limit || 60);
}
/* My eleven and bench after a man has gone: his place goes to the best man of his line. */
function mend(W, c) {
  var r = pickFor(W, c, c.club, c.squad.xi, c.squad.formation, false, null), mine = {};
  squad(W, c, c.club).forEach(function (pid) { mine[pid] = 1; });
  c.squad.xi = r.xi.map(function (p) { return p.id; });
  c.squad.bench = c.squad.bench.filter(function (pid) { return mine[pid] && c.squad.xi.indexOf(pid) < 0; });
}
/* '' if I can sell him now (or, with free, let him go for nothing); otherwise why not: nobody, closed, few (the squad is at its smallest), keeper, bid (no club wants him). */
function canSell(W, c, pid, free) {
  var p = player(W, c, pid);
  if (!p || p.club !== c.club) return 'nobody';
  if (!c.window) return 'closed';
  if (count(W, c, c.club) <= MIN_SQUAD) return 'few';
  if (p.line === 'GK' && count(W, c, c.club, 'GK') <= 2) return 'keeper';
  return free || bid(W, c, pid) ? '' : 'bid';
}
function canLetGo(W, c, p) { return !!p && canSell(W, c, p.id, true) === ''; }
/* The offer on the table for one of my men: { club, amount }, the same all window long; null if nobody wants him. */
function bid(W, c, pid) {
  var p = player(W, c, pid); if (!p || p.club !== c.club || !c.window) return null;
  var h = hash(pid + '/bid/' + c.year + '/' + c.window), who = W.clubs.filter(function (x) { var L = level(W, c, x.id); return x.id !== c.club && L >= p.ovr - 7 && L <= p.ovr + 4; });
  if (!who.length) return null;
  return { club: who[h % who.length].id, amount: Math.max(0.1, tenth(p.value * (0.85 + ((h >>> 8) % 31) / 100))) };
}
function leave(W, c, pid, to) { c.moved[pid] = to; delete c.out[pid]; touch(c); mend(W, c); touch(c); }
function sell(W, c, pid) {
  var p = player(W, c, pid), b = bid(W, c, pid); if (!b || !canLetGo(W, c, p)) return false;
  c.money = tenth(c.money + b.amount); leave(W, c, pid, b.club);
  news(c, 'Sold ' + p.name + ' to ' + clubName(W, b.club) + ' for ' + money(b.amount) + '.'); return true;
}
function release(W, c, pid) {
  var p = player(W, c, pid); if (!canLetGo(W, c, p)) return false;
  leave(W, c, pid, 'free'); news(c, 'Let ' + p.name + ' go.'); return true;
}

function level(W, c, id) { var lu = lineup(W, c, id); return Math.round(mean(lu.xi.map(function (pid) { return player(W, c, pid).ovr; })) * 10) / 10; }

/* ------------------------------------------------------------------ the league a club plays in, and what the board wants */
function leagueOf(W, c, id) {
  var lg = W.team[id].lg, by = function (a, b) { return level(W, c, b) - level(W, c, a) || (W.team[a].name < W.team[b].name ? -1 : 1); };
  var own = W.clubs.filter(function (x) { return x.lg === lg; }).map(function (x) { return x.id; });
  if (own.length >= 6) return { name: LEAGUE_NAMES[lg] || 'League', ids: own.sort(by), mixed: false };
  var count = {}; W.clubs.forEach(function (x) { count[x.lg] = (count[x.lg] || 0) + 1; });
  return { name: 'Continental League', ids: W.clubs.filter(function (x) { return count[x.lg] < 6; }).map(function (x) { return x.id; }).sort(by), mixed: true };
}
var LEAGUE_NAMES = { tr: 'Süper Lig', en: 'Premier League', es: 'La Liga', it: 'Serie A', de: 'Bundesliga', fr: 'Ligue 1', pt: 'Liga Portugal', nl: 'Eredivisie', row: 'Rest of the world' };
var GOALS = ['title', 'top4', 'half', 'safe'];
/* The place the board asks for. n: sides in the league. */
function goalPlace(goal, n) { return goal === 'title' ? 1 : goal === 'top4' ? (n >= 12 ? 4 : 2) : goal === 'half' ? Math.ceil(n / 2) : (n >= 12 ? n - 3 : n - 1); }
function goalFor(rank, n) { return rank <= (n >= 12 ? 2 : 1) ? 'title' : rank <= Math.max(2, Math.ceil(n * 0.25)) ? 'top4' : rank <= Math.ceil(n * 0.6) ? 'half' : 'safe'; }

/* ------------------------------------------------------------------ the season
   The league, and for a club that has earned it the Continental Cup (thirty-two sides: groups, then a last sixteen), its seven
   rounds spread through the league season. c.cal is the order of play: 'L' a league matchday, 'C' a cup round. */
var CUP_AT = [0.12, 0.24, 0.36, 0.55, 0.68, 0.8, 0.92], CUP_STAGES = ['Group stage', 'Round of 16', 'Quarter-final', 'Semi-final', 'Final', 'Winner'];
function byLevel(W, c) { return W.clubs.map(function (x) { return x.id; }).sort(function (a, b) { return level(W, c, b) - level(W, c, a) || (W.team[a].name < W.team[b].name ? -1 : 1); }); }
function newCup(W, c, rng, earned) {
  var all = byLevel(W, c), ids = all.slice(0, 32);
  if (earned === undefined) earned = ids.indexOf(c.club) >= 0;      // the first season: the thirty-two strongest clubs
  if (!earned) { c.cup = null; return; }
  if (ids.indexOf(c.club) < 0) { ids = all.filter(function (id) { return id !== c.club; }).slice(0, 31).concat([c.club]).sort(function (a, b) { return all.indexOf(a) - all.indexOf(b); }); }
  c.cup = root.Season.newTour({ ids: ids, me: c.club, legs: 1, name: 'Continental Cup', rng: rng });
}
function calendar(c) {
  var R = c.league.rounds.length, n = CUP_AT.length, at = CUP_AT.map(function (f) { return Math.max(1, Math.floor(R * f)); }), cal = [], i, k = 0;
  for (i = 1; i < n; i++) if (at[i] <= at[i - 1]) at[i] = at[i - 1] + 1;
  for (i = n - 1; i >= 0; i--) at[i] = Math.min(at[i], R - 1 - (n - 1 - i));
  for (i = 0; i < R; i++) { cal.push('L'); while (c.cup && k < n && at[k] === i + 1) { cal.push('C'); k++; } }
  c.cal = cal; c.at = 0;
}
/* My next match: { kind: 'league' | 'cup', home, away, knockout, stage }, or null when the season is over. */
function next(W, c) {
  if (c.phase === 'end' || c.at >= c.cal.length) return null;
  var cup = c.cal[c.at] === 'C', nx = root.Season.next(cup ? c.cup : c.league);
  return nx ? { kind: cup ? 'cup' : 'league', home: nx.home, away: nx.away, knockout: nx.knockout, stage: nx.stage } : null;
}
function stat(c, pid) { return c.stats[pid] || (c.stats[pid] = [0, 0, 0, 0, 0, 0]); }      // appearances, goals, assists, yellow cards, red cards, man of the match
function sitOut(c, pid, n, why) { if (!(c.out[pid] >= n)) c.out[pid] = n; if (!c.why) c.why = {}; c.why[pid] = why; }
/* A match of mine that nobody played: who would have done what. */
function invent(W, c, res, side, rng) {
  var xi = lineup(W, c, c.club).xi, names = {}, out = { score: res.score, pens: res.pens, goals: [], played: xi.slice(), cards: [], hurt: [] };
  xi.forEach(function (pid) { var n = player(W, c, pid).name; if (!names[n]) names[n] = pid; });
  (res.goals || []).forEach(function (g) {
    if (g.id !== c.club) { out.goals.push(g); return; }
    var pid = names[g.name] || xi[10], mates = xi.filter(function (q, k) { return k > 0 && q !== pid; });
    out.goals.push({ id: g.id, name: g.name, pid: pid, assist: rng() < 0.6 ? mates[Math.floor(rng() * mates.length)] : null });
  });
  xi.forEach(function (pid) { var x = rng(); if (x < 0.008) out.cards.push({ pid: pid, red: true }); else if (x < 0.118) out.cards.push({ pid: pid, red: false }); else if (x > 0.985) out.hurt.push({ pid: pid, matches: 1 + Math.floor(rng() * 4) }); });
  if (isPro(c) && xi.indexOf('me') >= 0) {      // my mark for a match I did not play myself: by what I am said to have done, and a little luck
    var home = side === 0, gf = res.score[home ? 0 : 1], ga = res.score[home ? 1 : 0], g = 0, a = 0, v;
    out.goals.forEach(function (x) { if (x.id !== c.club) return; if (x.pid === 'me') g++; else if (x.assist === 'me') a++; });
    v = 6.1 + (g ? 1.2 + (g - 1) * 0.9 : 0) + a * 0.7 + (gf > ga ? 0.3 : gf < ga ? -0.3 : 0) + (rng() - 0.5) * 1.4;
    out.cards.forEach(function (k) { if (k.pid === 'me') v -= k.red ? 1.5 : 0.3; });
    out.rating = tenth(clamp(v, 4, 9.8));
  }
  return out;
}
/* My season so far, in a player's career: { apps, goals, assists, yellows, reds, motm, rating } (the mark is the average of my matches). */
function mySeason(W, c) {
  var st = (isPro(c) && c.stats.me) || [0, 0, 0, 0, 0, 0], r = (c && c.rate) || [0, 0];
  return { apps: st[0], goals: st[1], assists: st[2], yellows: st[3], reds: st[4], motm: st[5], rating: r[1] > 0 ? tenth(r[0] / r[1]) : 0 };
}
/* How many matches a man hurt in a match I played will miss: one to three. In a player's career my own knocks are short ones
   (nobody wants to sit out a month of their own career): half of them cost no match at all, the rest one or two. */
function layOff(pid, rng) { return pid === 'me' ? (rng() < 0.5 ? 0 : 1 + Math.floor(rng() * 2)) : 1 + Math.floor(rng() * 3); }
/* Write my match into the records. mine: { score, goals: [{ id, pid, assist }], played: [pid], cards: [{ pid, red }], hurt: [{ pid, matches }], motm: pid }. */
function record(W, c, mine, nx) {
  var pid, served = {}, home = nx.home === c.club, gf = mine.score[home ? 0 : 1], ga = mine.score[home ? 1 : 0], opp = home ? nx.away : nx.home, mineAt = function (q) { var p = q && player(W, c, q); return !!p && p.club === c.club; };
  for (pid in c.out) if (c.out[pid] > 0) served[pid] = 1;      // whoever was out before this match has now sat one out
  c.played = (c.played | 0) + 1;
  (mine.played || []).forEach(function (q) { if (mineAt(q)) stat(c, q)[0]++; });
  (mine.goals || []).forEach(function (g) { if (g.id !== c.club) return; if (mineAt(g.pid)) stat(c, g.pid)[1]++; if (mineAt(g.assist) && g.assist !== g.pid) stat(c, g.assist)[2]++; });
  (mine.cards || []).forEach(function (k) {
    if (!mineAt(k.pid)) return; var st = stat(c, k.pid);
    if (k.red) { st[4]++; sitOut(c, k.pid, 1, 'ban'); } else if (++st[3] % 5 === 0) sitOut(c, k.pid, 1, 'ban');
  });
  (mine.hurt || []).forEach(function (h) { if (mineAt(h.pid) && h.matches > 0) sitOut(c, h.pid, Math.min(h.pid === 'me' ? 3 : 12, Math.round(h.matches)), 'hurt'); });
  if (isPro(c) && (mine.played || []).indexOf('me') >= 0 && typeof mine.rating === 'number' && mine.rating === mine.rating) { if (!c.rate) c.rate = [0, 0]; c.rate[0] = tenth(c.rate[0] + clamp(mine.rating, 1, 10)); c.rate[1]++; }
  if (mineAt(mine.motm)) stat(c, mine.motm)[5]++;
  for (pid in served) { c.out[pid]--; if (c.out[pid] <= 0) { delete c.out[pid]; if (c.why) delete c.why[pid]; } }
  if (nx.kind === 'league') {      // the board: more for beating a stronger side, less patience for losing to a weaker one
    var d = level(W, c, c.club) - level(W, c, opp), dc = gf > ga ? (d < -2 ? 4 : 3) : gf < ga ? (d > 3 ? -5 : d < -3 ? -2 : -3) : (d > 3 ? -2 : d < -3 ? 1 : 0);
    c.board.conf = clamp(c.board.conf + dc, 0, 100);
  } else if (nx.knockout && (gf > ga || (mine.pens && mine.pens[home ? 0 : 1] > mine.pens[home ? 1 : 0]))) c.board.conf = clamp(c.board.conf + 2, 0, 100);
}
/* Play what is next. mine: my own match as it was played (see record; it needs score and, in a knockout that ended level, pens),
   or null to have it worked out like everybody else's. sim(home, away, knockout, rng) gives a result for any other match.
   Returns my match: { kind, home, away, score, pens, stage }. */
function advance(W, c, mine, sim, rng) {
  var nx = next(W, c), S = root.Season, cup, res, half;
  if (!nx) return null;
  cup = nx.kind === 'cup';
  if (!mine) mine = invent(W, c, sim(nx.home, nx.away, nx.knockout, rng), nx.home === c.club ? 0 : 1, rng);
  if (nx.knockout && mine.score[0] === mine.score[1] && !mine.pens) mine.pens = rng() < 0.5 ? [4, 3] : [3, 4];
  S.play(cup ? c.cup : c.league, { score: mine.score, pens: mine.pens || null, goals: (mine.goals || []).map(function (g) { return { id: g.id, name: g.name }; }) }, sim, rng);
  record(W, c, mine, nx);
  res = { kind: nx.kind, home: nx.home, away: nx.away, score: [mine.score[0], mine.score[1]], pens: mine.pens || null, stage: nx.stage };
  c.window = null; c.phase = 'season'; c.at++;
  while (c.at < c.cal.length && c.cal[c.at] === 'C' && !S.next(c.cup)) { S.play(c.cup, null, sim, rng); c.at++; }      // cup rounds I am not in are played without me
  half = c.league.rounds.length / 2;
  if (!cup && c.league.round === half && !isPro(c)) { c.window = 'winter'; news(c, 'The winter transfer window is open until your next match.'); }
  touch(c);
  if (c.at >= c.cal.length) endSeason(W, c, rng);
  return res;
}
/* ------------------------------------------------------------------ the end of a season, and the summer after it */
var CUP_PAY = { 'Winner': 0.6, 'Final': 0.35, 'Semi-final': 0.2, 'Quarter-final': 0.1, 'Round of 16': 0.05 };
function budget(W, id) { return tenth(1.2 * value(Math.round(W.level[id]), 26, 'MID')); }
/* What a season pays: by the club's standing, from half of what it began with for coming last to nearly one and a half times for the title; a cup run on top. */
function prize(W, c, pos, n, cup) { var b = budget(W, c.club); return tenth(b * (0.5 + 0.9 * (n - pos) / Math.max(1, n - 1)) + b * (CUP_PAY[cup] || 0)); }
/* The board at the season's end. In a full league of its own (sixteen sides or more) the bottom three is the sack whatever was asked. */
function verdict(goal, n, pos, conf, mixed) {
  var gp = goalPlace(goal, n), met = pos <= gp;
  conf = clamp(conf + (met ? (pos <= gp - 3 || (pos === 1 && goal !== 'title') ? 25 : 15) : pos === gp + 1 ? -6 : -(10 + 5 * Math.min(6, pos - gp))), 0, 100);      // one place short is a near miss
  return { conf: conf, met: met, sacked: (!mixed && n >= 16 && pos > n - 3) || (!met && conf <= 15) };
}
/* Who would have me. Out of work: three smaller clubs. In work: one or two bigger ones, if my name is good enough for them. */
function offers(W, c, sacked, rng) {
  var L = level(W, c, c.club), all = byLevel(W, c).filter(function (id) { return id !== c.club; }), out = [], pool, i;
  if (sacked) {
    pool = all.filter(function (id) { return level(W, c, id) < L; }).slice(0, 8);
    if (pool.length < 3) pool = all.slice(-6);
    while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
    return out;
  }
  var cap = 52 + c.rep * 0.36;
  pool = all.filter(function (id) { var l = level(W, c, id); return l > L + 1 && l <= cap; }).slice(-5);
  for (i = rng() < 0.4 ? 2 : 1; i > 0 && pool.length; i--) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  return out;
}
/* My whole career in numbers: { seasons, apps, goals, assists, trophies }. */
function myTotals(W, c) {
  if (!isPro(c)) return null;
  var s = mySeason(W, c), t = { seasons: c.history.length + 1, apps: s.apps, goals: s.goals, assists: s.assists, trophies: c.trophies.length };
  c.history.forEach(function (h) { if (h.me) { t.apps += h.me[0]; t.goals += h.me[1]; t.assists += h.me[2]; } });
  return t;
}
/* A player's career: the clubs that would sign me. About my own level: a little above it after a good season, below it (and never
   a bigger club than mine) after a poor one. One to three of them. */
function proOffers(W, c, rng) {
  if (!isPro(c)) return [];
  var me = player(W, c, 'me'), L = level(W, c, c.club), s = mySeason(W, c), form = s.apps >= 5 ? s.rating : 6.5, good = form >= 7, poor = form < 6.2;
  var target = poor ? Math.min(me.ovr - 4, L - 2) : me.ovr + (good ? 2 : -1), all = [], pool, out = [], n, i;
  W.clubs.forEach(function (x) { var l = level(W, c, x.id); if (x.id !== c.club && (!poor || l <= L)) all.push({ id: x.id, l: l, d: Math.abs(l - target) }); });
  all.sort(function (a, b) { return a.d - b.d || (a.id < b.id ? -1 : 1); });
  pool = all.filter(function (x) { return x.d <= 6; }).slice(0, 6); if (!pool.length) pool = all.slice(0, 2);
  n = 1 + (rng() < 0.6 ? 1 : 0) + (good && rng() < 0.5 ? 1 : 0);
  var bigger = pool.filter(function (x) { return x.l > L; });
  if (good && bigger.length) { i = Math.floor(rng() * bigger.length); out.push(bigger[i].id); pool.splice(pool.indexOf(bigger[i]), 1); }      // a good season always brings a step up, if there is one within reach
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0].id);
  return out;
}
function cupRun(c) {
  if (!c.cup) return null;
  if (c.cup.champion === c.club) return 'Winner';
  var reached = 0, k; if (c.cup.ko) for (k = 0; k < c.cup.ko.length; k++) if (c.cup.ko[k].some(function (t) { return t.a === c.club || t.b === c.club; })) reached = k + 1;
  return CUP_STAGES[reached];
}
function seasonName(year) { var y = 2026 + year; return y + '-' + ('0' + ((y + 1) % 100)).slice(-2); }
function ordinal(n) { var v = n % 100; return n + (v > 10 && v < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'); }
function endSeason(W, c, rng) {
  var S = root.Season, table = S.standing(c.league), n = table.length, pos = 1, k, cup = cupRun(c), v, top = S.scorers(c.league, 1)[0] || null, best = null, bs = 0, pid;
  for (k = 0; k < n; k++) if (table[k].id === c.club) pos = k + 1;
  v = verdict(c.board.goal, n, pos, c.board.conf, c.mixed);
  for (pid in c.stats) { var st = c.stats[pid], sc = st[1] + st[2] * 0.7 + st[5] * 1.5 + st[0] * 0.02; if (sc > bs && player(W, c, pid)) { bs = sc; best = pid; } }
  c.result = { pos: pos, n: n, pts: table[pos - 1].pts, champion: c.league.champion, goal: c.board.goal, place: goalPlace(c.board.goal, n), met: v.met, prize: prize(W, c, pos, n, cup), cup: cup, sacked: v.sacked, offers: [], scorer: top, best: best };
  c.money = tenth(c.money + c.result.prize); c.board.conf = v.conf;
  if (pos === 1) c.trophies.push({ year: c.year, name: c.league.name });
  if (cup === 'Winner') c.trophies.push({ year: c.year, name: 'Continental Cup' });
  c.rep = clamp(c.rep + (pos === 1 ? 8 : 0) + (v.met ? (pos <= c.result.place - 3 ? 5 : 3) : pos === c.result.place + 1 ? -1 : -5) + (cup === 'Winner' ? 6 : cup === 'Final' ? 3 : 0) - (v.sacked ? 6 : 0), 5, 99);
  c.phase = 'end'; c.window = null; touch(c);
  if (isPro(c)) {      // a player answers to nobody's board: his own numbers, who wants him, and whether he has played his last season
    var mine = mySeason(W, c);
    c.money = 0; c.result.prize = 0; c.result.sacked = false; c.result.me = mine; c.result.retire = player(W, c, 'me').age >= 38; c.result.offers = c.result.retire ? [] : proOffers(W, c, rng);
    news(c, seasonName(c.year) + ': ' + (pos === 1 ? 'champions of the ' + c.league.name : ordinal(pos) + ' in the ' + c.league.name) + (cup === 'Winner' ? ', and winners of the Continental Cup' : '') + '. You played ' + mine.apps + (mine.apps === 1 ? ' match: ' : ' matches: ') + mine.goals + (mine.goals === 1 ? ' goal, ' : ' goals, ') + mine.assists + (mine.assists === 1 ? ' assist' : ' assists') + (mine.rating ? ', average mark ' + mine.rating.toFixed(1) : '') + '.' + (c.result.retire ? ' It was your last season.' : ''));
    return;
  }
  c.result.offers = offers(W, c, v.sacked, rng);
  news(c, seasonName(c.year) + ': ' + (pos === 1 ? 'champions of the ' + c.league.name : ordinal(pos) + ' in the ' + c.league.name) + (cup === 'Winner' ? ', and winners of the Continental Cup' : '') + '. ' + (v.sacked ? 'The board has let you go.' : v.met ? 'The board is pleased.' : 'The board wanted more.'));
}

/* Invented players: the boys my academy sends up, and the youngster who takes a retired man's place elsewhere. Their names are
   common surnames with an initial; nobody real is meant. */
var NAMES = {
  TUR: 'Aksoy Bulut Doğan Erdem Kaplan Korkmaz Özer Polat Tekin Uçar Yavuz Keskin Ateş Bozkurt Kurt Tuna Altun Çiftçi Sezer Toprak',
  ENG: 'Ashworth Barlow Carver Dunne Ellison Fenwick Garside Holt Irwin Kettle Lowry Marsh Norwood Oakes Penrose Quigley Radford Stott Thorne Whitlock',
  ESP: 'Aguirre Beltrán Calvo Domingo Esteban Fuentes Gallego Herrero Iglesias Lozano Marín Navas Ortega Pascual Quintana Robles Soler Trujillo Vidal Zamora',
  ITA: 'Amato Bellini Caruso Fabbri Galli Leone Marchetti Neri Orlando Pagano Rinaldi Sartori Testa Valentini Vitale Barone Coppola Ferraro Gatto Bassi',
  GER: 'Albrecht Bauer Dietrich Engel Fuchs Graf Hahn Jung Keller Lang Maurer Neumann Otto Pohl Roth Seidel Thiel Ulrich Vogt Ziegler',
  FRA: 'Aubert Blanchard Colin Dumas Fabre Garnier Hubert Jacob Leclerc Marchand Noël Perrin Renard Roussel Tessier Vasseur Barbier Carpentier Dupuis Gaillard',
  POR: 'Almeida Barros Correia Duarte Esteves Faria Guerra Henriques Lopes Macedo Nogueira Pacheco Queirós Rocha Sequeira Teixeira Valente Xavier Brito Matias',
  NED: 'Bakker Bos Dekker Evers Groen Hoekstra Jansen Kok Maas Peeters Postma Smit Timmer Veenstra Visser Vos Willems Zijlstra Mulder Kuipers',
  KSA: 'Al Qahtani,Al Shehri,Al Mutairi,Al Zahrani,Al Otaibi,Al Harthi,Al Malki,Al Subaie,Al Juhani,Al Bishi,Al Ruwaili,Al Enezi',
  USA: 'Bennett Carter Dawson Ellis Foster Grant Hayes Jensen Lawson Mercer Nolan Parker Reyes Sutton Tate Vaughn Walsh Yates Brooks Harlan',
  SCO: 'Baird Cairns Drummond Ferrier Gilchrist Hendry Innes Kerr Lennox MacKay Nairn Ogilvie Paterson Rennie Sinclair Tulloch Urquhart Wardlaw Buchan Geddes'
};
var LIKE = { BRA: 'POR', ARG: 'ESP' }, HOME = { tr: 'TUR', en: 'ENG', es: 'ESP', it: 'ITA', de: 'GER', fr: 'FRA', pt: 'POR', nl: 'NED' }, HOME_CLUB = { cel: 'SCO', hil: 'KSA', nas: 'KSA', mia: 'USA' };
var ABROAD = ['BRA', 'ARG', 'FRA', 'ESP', 'POR', 'GER', 'NED'], POS_OF = { GK: ['GK'], DEF: ['CB', 'CB', 'LB', 'RB'], MID: ['CM', 'CM', 'DM', 'AM'], FWD: ['CF', 'CF', 'LW', 'RW'] }, INITIALS = 'ABCDEFGHIJKLMNOPRSTUVY';
function homeOf(W, id) { return HOME_CLUB[id] || HOME[W.team[id].lg] || 'ENG'; }
function invented(W, c, club, line, nat, age, ovr, pot) {
  var id = 'm' + (c.next++), h = hash(id + '/' + c.seed), list = NAMES[LIKE[nat] || nat] || NAMES.ENG, names = list.indexOf(',') >= 0 ? list.split(',') : list.split(' '), taken = {}, name, i = 0;
  squad(W, c, club).forEach(function (pid) { taken[player(W, c, pid).name] = 1; });
  do { name = INITIALS.charAt((h + i * 7) % INITIALS.length) + '. ' + names[((h >>> 5) + i) % names.length]; i++; } while (taken[name] && i < 60);
  var p = { id: id, club: club, name: name, num: 0, look: h % 20, pos: POS_OF[line][(h >>> 9) % POS_OF[line].length], line: line, age: age, nat: nat, ovr: ovr, pot: pot, year0: c.year };
  c.made.push(enc(p)); touch(c); return p;
}
function retireAge(b) { return (b.line === 'GK' ? 37 : 35) + hash(b.id + '/ret') % 4; }
function everyone(W, c) { return Object.keys(W.players).concat(memo(c).list.map(function (m) { return m.id; })); }
/* Other clubs' business: a bigger club takes the best man it can find, at a smaller one, for the weakest place in its eleven. */
function deals(W, c, rng) {
  var pro = isPro(c), buyers = byLevel(W, c).filter(function (id) { return pro || id !== c.club; }).slice(0, 20), done = [], i;
  for (i = 0; i < 16; i++) {
    var b = buyers[Math.floor(rng() * buyers.length)], lu = lineup(W, c, b), L = level(W, c, b), weak = null, form = W.formations[lu.formation], k, best = null;
    for (k = 1; k < 11; k++) { var q = player(W, c, lu.xi[k]); if (!weak || q.ovr < weak.ovr) weak = { ovr: q.ovr, line: form[k][0] }; }
    W.clubs.forEach(function (x) {
      if (x.id === b || (x.id === c.club && !pro) || level(W, c, x.id) > L - 1 || count(W, c, x.id) <= 18) return;
      squad(W, c, x.id).forEach(function (pid) { var p = player(W, c, pid); if (pid !== 'me' && p.line === weak.line && p.ovr >= weak.ovr + 2 && p.ovr <= L + 4 && p.age <= 30 && (!best || better(p, best) < 0)) best = p; });
    });
    if (best) { done.push({ id: best.id, name: best.name, from: best.club, to: b, ovr: best.ovr }); c.moved[best.id] = b; touch(c); }
  }
  return done;
}
/* Start the next season. to: the club whose offer I take (one of c.result.offers); without it I stay, which a sacked manager cannot. */
function newSeason(W, c, rng, to) {
  var res = c.result, pid, p, gone = [], lost = [], i;
  var pro = isPro(c);
  if (c.phase !== 'end' || !res || (pro && res.retire)) return false;
  if (to !== undefined && to !== null) { if (res.offers.indexOf(to) < 0) return false; } else if (res.sacked) return false;
  c.history.push({ year: c.year, club: c.club, league: c.league.name, pos: res.pos, n: res.n, pts: res.pts, champion: res.champion, cup: res.cup, goal: res.goal, met: res.met, sacked: res.sacked });
  if (pro) { var hm = mySeason(W, c); c.history[c.history.length - 1].me = [hm.apps, hm.goals, hm.assists, hm.rating, player(W, c, 'me').ovr]; }
  if (c.history.length > 60) c.history.shift();
  var moves = deals(W, c, rng);
  /* a young man who played half my matches comes on a point faster */
  if (!pro) for (pid in c.stats) { p = player(W, c, pid); if (p && p.club === c.club && p.age <= 23 && p.ovr < p.pot && c.stats[pid][0] * 2 >= (c.played || 0) && (c.boost[pid] | 0) < 6) c.boost[pid] = (c.boost[pid] | 0) + 1; }
  touch(c);
  everyone(W, c).forEach(function (id) { p = player(W, c, id); if (p.club !== 'gone' && p.age >= retireAge(p.base)) { if (p.club === c.club && !pro) gone.push(p.name); else if (W.team[p.club]) lost.push({ club: p.club, line: p.line }); c.moved[id] = 'gone'; } });
  c.made = c.made.filter(function (m) { var id = m.slice(0, m.indexOf('|')); if (c.moved[id] !== 'gone') return true; delete c.moved[id]; delete c.boost[id]; return false; });      // an invented player who has retired is forgotten
  c.year++; touch(c);
  if (to) {      // a new job: that club's men as they would line up without me, its money, and a board with an open mind
    var lu = lineup(W, c, to); c.club = to; c.squad = { formation: lu.formation, xi: lu.xi.slice(), bench: lu.bench.slice() }; c.money = pro ? 0 : budget(W, to); c.board.conf = 60; touch(c);
    news(c, pro ? 'You have signed for ' + clubName(W, to) + '.' : 'You are the new manager of ' + clubName(W, to) + '.');
  }
  /* every other club: a youngster for each man who retired, and more if a line has run short */
  lost.forEach(function (x) { if (pro || x.club !== c.club) regen(W, c, x.club, x.line); });
  W.clubs.forEach(function (x) {
    if (x.id === c.club && !pro) return; var need = { GK: 2, DEF: 6, MID: 6, FWD: 4 }, line, guard = 0;
    for (line in need) while (count(W, c, x.id, line) < need[line] && guard++ < 12) regen(W, c, x.id, line);
    while (count(W, c, x.id) < 20 && guard++ < 24) regen(W, c, x.id, ['DEF', 'MID', 'FWD'][guard % 3]);
  });
  /* my academy: two boys a summer */
  var L = level(W, c, c.club), boys = [];
  if (!pro) for (i = 0; i < 2; i++) { var x = rng(), line = x < 0.1 ? 'GK' : x < 0.4 ? 'DEF' : x < 0.75 ? 'MID' : 'FWD', ovr = clamp(Math.round(L - 22 + rng() * 10), 46, 68), luck = rng(); boys.push(invented(W, c, c.club, line, homeOf(W, c.club), 16 + Math.floor(rng() * 3), ovr, Math.min(92, ovr + 8 + Math.floor(luck * luck * 18)))); }      // most will make a squad player; now and then one is a star
  if (moves.length) { moves.sort(function (a, b) { return b.ovr - a.ovr; }); news(c, 'Elsewhere: ' + moves.slice(0, 3).map(function (m) { return m.name + ' joined ' + clubName(W, m.to) + ' from ' + clubName(W, m.from); }).join('; ') + '.'); }
  if (gone.length) news(c, 'Retired: ' + gone.join(', ') + '.');
  if (boys.length) news(c, 'From the academy: ' + boys.map(function (b) { return b.name + ' (' + b.age + ', ' + b.pos + ')'; }).join(' and ') + '.');
  c.stats = {}; c.out = {}; c.why = {}; c.played = 0; c.result = null; c.phase = 'pre'; c.window = pro ? null : 'summer'; if (pro) c.rate = [0, 0];
  mend(W, c); touch(c);
  var conf = c.board.conf; newLeague(W, c, rng); c.board.conf = conf;
  newCup(W, c, rng, to ? undefined : (res.pos <= (res.n >= 12 ? 4 : 2) || res.cup === 'Winner')); calendar(c); touch(c);
  news(c, seasonName(c.year) + ' begins. ' + (pro ? clubName(W, c.club) + ' are aiming for ' : 'The board wants ') + GOAL_TEXT[c.board.goal](c.league.ids.length) + '.');
  return true;
}
function regen(W, c, club, line) {
  var L = level(W, c, club), h = hash(club + '/' + c.next + '/' + c.seed), ovr = clamp(Math.round(L - 15 + h % 8), 45, 78), home = homeOf(W, club);
  return invented(W, c, club, line, (h >>> 4) % 4 === 0 ? ABROAD[(h >>> 7) % ABROAD.length] : home, 17 + (h >>> 11) % 3, ovr, Math.min(93, ovr + 6 + (h >>> 14) % 11));
}
/* The same in three words or so, for a list. */
var GOAL_SHORT = { title: function () { return 'the title'; }, top4: function (n) { return n >= 12 ? 'top four' : 'top two'; }, half: function () { return 'top half'; }, safe: function (n) { return n >= 12 ? 'not the bottom three' : 'not last'; } };
var GOAL_TEXT = {
  title: function () { return 'the title'; }, top4: function (n) { return n >= 12 ? 'a place in the top four' : 'a place in the top two'; },
  half: function () { return 'a place in the top half'; }, safe: function (n) { return n >= 12 ? 'a finish clear of the bottom three' : 'anything but last place'; }
};

/* ------------------------------------------------------------------ a career begins */
function newLeague(W, c, rng) {
  var lg = leagueOf(W, c, c.club);
  c.league = root.Season.newLeague({ ids: lg.ids, me: c.club, legs: 2, name: lg.name, rng: rng }); c.mixed = lg.mixed;
  c.board = { goal: goalFor(lg.ids.indexOf(c.club) + 1, lg.ids.length), conf: c.board ? c.board.conf : 60 };
}
/* My player as the career keeps him: a name, a line (never the goal), an overall, a number, and the age he started at. */
function cleanName(v) { return String(v === undefined || v === null ? '' : v).replace(/<[^>]*>/g, ' ').replace(/[\u0000-\u001f<>|]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 14).trim(); }
function meFrom(o, old) {
  if (!o || typeof o !== 'object') return null;
  var num = function (v) { return typeof v === 'number' && v === v && isFinite(v); }, name = typeof o.name === 'string' ? cleanName(o.name) : '', line = ME_POS[o.line] ? o.line : old ? old.line : null;
  if (!name) name = old ? old.name : ''; if (!name || !line) return null;
  return { name: name, line: line, ovr: num(o.ovr) ? clamp(Math.round(o.ovr), 40, 99) : old ? old.ovr : 60, num: num(o.num) && o.num >= 1 && o.num <= 99 ? Math.round(o.num) : old ? old.num : 10, age0: num(o.age0) && o.age0 >= 15 && o.age0 <= 45 ? Math.round(o.age0) : old ? old.age0 : 17 };
}
/* My player has changed (he got better, took another number, moved to another line): the squad's man follows. */
function setMe(W, c, o) {
  if (!isPro(c)) return false; var me = meFrom(o, c.me); if (!me) return false;
  me.age0 = c.me.age0; c.me = me; touch(c); return true;
}
/* o.pro: { name, line, ovr, num } starts a player's career at this club instead of a manager's. */
function start(W, id, rng, o) {
  if (!W.team.hasOwnProperty(id)) return null;
  var pro = o && o.pro ? meFrom(o.pro, null) : null; if (o && o.pro && (!pro || !ME_POS[o.pro.line])) return null;
  var t = W.team[id], c = { v: 1, rev: 0, seed: Math.floor(rng() * 1e9), year: 0, club: id, money: 0, moved: {}, made: [], next: 1, boost: {}, out: {}, cards: {}, stats: {}, squad: null, league: null, cup: null, board: null, rep: 0,
    news: [], history: [], trophies: [], phase: 'pre', window: 'summer', result: null, cal: [], at: 0, why: {}, played: 0, mixed: false };
  c.squad = { formation: t.formation, xi: W.byClub[id].slice(0, 11), bench: W.byClub[id].slice(11, 11 + t.bench.length) };
  c.money = budget(W, id);
  c.rep = clamp(Math.round(W.level[id]) - 25, 30, 70);
  if (pro) { c.kind = 'pro'; c.me = pro; c.rate = [0, 0]; c.window = null; c.money = 0; }
  newLeague(W, c, rng); c.board.conf = 60; newCup(W, c, rng); calendar(c);
  return c;
}

/* ------------------------------------------------------------------ a saved career, made safe to use
   Whatever was stored comes back as a career that works, or as null. What can be mended is (a stranger in the eleven, a number out
   of range, rubbish in a list); a career whose club, league or calendar cannot be trusted is refused. */
function tidy(W, o) {
  var num = function (v) { return typeof v === 'number' && v === v && isFinite(v); }, int = function (v, a, b, or) { return num(v) ? clamp(Math.round(v), a, b) : or; };
  var known = function (id) { return typeof id === 'string' && W.team.hasOwnProperty(id); }, obj = function (v) { return !!v && typeof v === 'object' && !Array.isArray(v); }, c = o, pid, k, L;
  if (!obj(c) || c.v !== 1 || !known(c.club) || !num(c.year) || c.year < 0 || c.year > 500 || c.year !== Math.floor(c.year)) return null;
  if (['pre', 'season', 'end'].indexOf(c.phase) < 0 || !obj(c.moved) || !obj(c.squad) || !Array.isArray(c.squad.xi) || !Array.isArray(c.squad.bench)) return null;
  if (c.kind === 'pro') {      // a player's career needs its player
    var me = obj(c.me) && typeof c.me.name === 'string' && ME_POS[c.me.line] ? meFrom(c.me, null) : null; if (!me) return null;
    c.me = me; c.rate = Array.isArray(c.rate) && c.rate.length === 2 && num(c.rate[0]) && num(c.rate[1]) && c.rate[0] >= 0 && c.rate[1] >= 0 ? [tenth(c.rate[0]), Math.round(c.rate[1])] : [0, 0];
    delete c.moved.me;
  } else { delete c.kind; delete c.me; delete c.rate; }
  L = c.league; if (!obj(L) || L.kind !== 'league' || !Array.isArray(L.ids) || !L.ids.every(known) || L.me !== c.club || !Array.isArray(L.rounds) || !Array.isArray(L.res) || !num(L.round) || !obj(L.goals)) return null;
  if (!Array.isArray(c.cal) || !c.cal.length || !c.cal.every(function (x) { return x === 'L' || x === 'C'; })) return null;
  if (c.cup !== null) { L = c.cup; if (!obj(L) || L.kind !== 'tour' || !Array.isArray(L.ids) || !L.ids.every(known) || L.me !== c.club || !Array.isArray(L.groups) || L.groups.length !== 8 || !obj(L.goals)) return null; }
  else if (c.cal.indexOf('C') >= 0) return null;
  /* where the season stands is known from the league itself: the next league matchday, or a cup round that comes just before it */
  var nextL = 0, prevL = -1, seenL = 0;
  for (nextL = 0; nextL < c.cal.length; nextL++) if (c.cal[nextL] === 'L') { if (seenL === c.league.round) break; seenL++; prevL = nextL; }
  if (c.phase === 'end') { var r = c.result; if (!obj(r) || !num(r.pos) || !num(r.n) || !Array.isArray(r.offers) || !r.offers.every(known) || typeof r.sacked !== 'boolean') return null; c.at = c.cal.length; }
  else { c.result = null; if (nextL >= c.cal.length) return null; if (!num(c.at) || c.at !== Math.floor(c.at) || c.at <= prevL || c.at > nextL) c.at = nextL; }
  c.made = (Array.isArray(c.made) ? c.made : []).filter(function (s) { if (typeof s !== 'string') return false; var f = s.split('|'); return f.length >= 10 && /^m\d+$/.test(f[0]) && known(f[1]) && !!LINE[f[2]] && [3, 5, 6, 7, 8].every(function (i) { return /^\d+$/.test(f[i]); }) && f[9].length > 0; });
  var rev = int(c.rev, 0, 1e9, 0); c.rev = rev;
  for (pid in c.moved) { var to = c.moved[pid]; if (!(known(to) || to === 'free' || to === 'gone') || !baseOf(W, c, pid)) delete c.moved[pid]; }
  c.money = num(c.money) ? clamp(tenth(c.money), 0, 99999) : budget(W, c.club);
  c.board = obj(c.board) && GOALS.indexOf(c.board.goal) >= 0 ? { goal: c.board.goal, conf: int(c.board.conf, 0, 100, 60) } : { goal: 'half', conf: 60 };
  c.rep = int(c.rep, 5, 99, 40); c.seed = int(c.seed, 0, 1e9, 1); c.played = int(c.played, 0, 999, 0); c.mixed = !!c.mixed;
  var top = 0; c.made.forEach(function (s) { top = Math.max(top, +s.slice(1, s.indexOf('|'))); }); c.next = Math.max(int(c.next, 1, 1e9, 1), top + 1);
  touch(c);
  var mine = {}; squad(W, c, c.club).forEach(function (p) { mine[p] = 1; });
  var clean = function (src, test, fix) { var out = {}; if (obj(src)) for (k in src) if (baseOf(W, c, k) && test(src[k])) out[k] = fix ? fix(src[k]) : src[k]; return out; };
  c.boost = clean(c.boost, num, function (v) { return clamp(Math.round(v), 0, 6); });
  c.out = clean(c.out, function (v) { return num(v) && v >= 1; }, function (v) { return clamp(Math.round(v), 1, 12); }); for (k in c.out) if (!mine[k]) delete c.out[k];
  c.why = clean(c.why, function (v) { return v === 'ban' || v === 'hurt'; }); for (k in c.why) if (!c.out[k]) delete c.why[k];
  c.stats = clean(c.stats, function (v) { return Array.isArray(v) && v.length === 6 && v.every(num); });
  c.news = (Array.isArray(c.news) ? c.news : []).filter(function (n) { return obj(n) && num(n.y) && typeof n.text === 'string'; }).slice(0, 30);
  c.history = (Array.isArray(c.history) ? c.history : []).filter(function (h) { return obj(h) && num(h.year) && known(h.club) && num(h.pos) && num(h.n); }).slice(-60);
  c.trophies = (Array.isArray(c.trophies) ? c.trophies : []).filter(function (t) { return obj(t) && num(t.year) && typeof t.name === 'string'; }).slice(-200);
  c.window = c.kind !== 'pro' && (c.window === 'summer' || c.window === 'winter') ? c.window : null;
  if (c.kind === 'pro') { c.money = 0; c.history.forEach(function (h) { if (!(Array.isArray(h.me) && h.me.length === 5 && h.me.every(num))) delete h.me; }); if (c.phase === 'end') { c.result.sacked = false; c.result.retire = !!c.result.retire; c.result.me = mySeason(W, c); } }
  if (!W.formations[c.squad.formation]) c.squad.formation = W.team[c.club].formation;
  var seen = {}; c.squad.xi = c.squad.xi.slice(0, 11).map(function (p) { if (typeof p !== 'string' || !mine[p] || seen[p]) return null; seen[p] = 1; return p; }); while (c.squad.xi.length < 11) c.squad.xi.push(null);
  c.squad.bench = c.squad.bench.filter(function (p) { if (typeof p !== 'string' || !mine[p] || seen[p]) return false; seen[p] = 1; return true; }).slice(0, 7);
  mend(W, c); touch(c);
  if (c.__m) delete c.__m; c.rev = rev;      // nothing worked out along the way is kept, and a good career comes back exactly as it was saved
  return c.squad.xi.every(Boolean) ? c : null;
}

var api = { world: world, value: value, start: start, player: player, squad: squad, lineup: lineup, team: team, level: level, touch: touch, tidy: tidy, next: next, advance: advance, newSeason: newSeason, prize: prize, verdict: verdict, offers: offers, seasonName: seasonName, GOAL_TEXT: GOAL_TEXT, GOAL_SHORT: GOAL_SHORT, budget: budget, CUP_STAGES: CUP_STAGES, market: market, price: price, canBuy: canBuy, buy: buy, bid: bid, canSell: canSell, sell: sell, release: release, money: money, setSlot: setSlot, setBench: setBench, setFormation: setFormation, best: best, unavailable: unavailable, leagueOf: leagueOf, goalPlace: goalPlace, GOALS: GOALS, LINE: LINE, MAX_SQUAD: MAX_SQUAD, MIN_SQUAD: MIN_SQUAD, slotPos: slotPos, meSlot: meSlot, setMe: setMe, mySeason: mySeason, myTotals: myTotals, layOff: layOff, proOffers: proOffers, isPro: isPro };
if (typeof module !== 'undefined' && module.exports) { module.exports = api; if (!root.Season) root.Season = require('./season.js'); }
root.Career = api;
})(typeof window !== 'undefined' ? window : globalThis);
