/* Floodlight Cup: menus, cup bracket, input, TV graphics and the main loop. */
(function () {
'use strict';
var T = Teams.TEAMS;
var $ = function (id) { return document.getElementById(id); };
var KEY = 'floodlight-cup-v1', STEP = 1 / 60;
function idx(id) { for (var i = 0; i < T.length; i++) if (T[i].id === id) return i; return 0; }
function has(id) { for (var i = 0; i < T.length; i++) if (T[i].id === id) return true; return false; }      // idx gives the first side for an id it does not know: ask this first
/* cheers and squads: words and player names the player typed, by team id. */
var st = { v: 2, settings: { difficulty: 'normal', half: 180, offside: true, sound: true, rumble: true, assist: true, names: 'all', replays: true, comm: 'voice', gfx: '3d', team: idx('rma'), opp: idx('fen'), formation: '', legs: 2, swap2: false, tac: { mentality: 0, press: 0, line: 0, width: 0 } }, cheers: {}, squads: {}, takers: {}, me: null, club: null, career: null, pro: null, mineAt: -1, best: { fk: 0, pensW: 0, pensP: 0 }, binds: null, cup: null, league: null, tour: null };
var R = null, snd = new Sound(), match = null, isDemo = true, paused = false, mode = 'cup', acc = 0, last = 0, cur = 'title', helpFrom = 'title', helpTab = 'key';
var EDGES = ['pass', 'driven', 'switchP', 'shootDown', 'shootUp', 'through', 'lob', 'slide', 'skill', 'skip'], IDLE = { mx: 0, my: 0, sprint: false, sprintAmt: 0, slow: false, rush: false };
var binds = Binds.defaults(), keyIx = Binds.index(binds.key);      // which key and button does what; the player can change them
var rec = null, replay = null, skipped = false, capture = null;     // the last seconds of this match; the clip on screen; a key being chosen
var keys = {}, edge = {}, flick = null, dev = 'key';                       // dev: what the player is using, key, pad or touch
var touch = { mx: 0, my: 0, sx: 0, sy: 0, run: false, on: false, kind: null }, pad = IDLE, padWas = null, padGp = null, direct = null, navDir = '', navT = 0, buzzT = 0, buzzP = 0, buzzes = [];
var fans = null, bannerT = 0, lowerT = 0, toastT = 0, fullT = -1, demoT = -1, breakLock = 0, lastOpts = null, cache = {}, lastHint = '', confetti = null, uid = 0;
var SCREENS = ['title', 'teams', 'squad', 'train', 'drill', 'me', 'club', 'career', 'tactics', 'cup', 'comp', 'break', 'pause', 'help', 'subs'];
var ROLE = { GK: 'Goalkeeper', DEF: 'Defence', MID: 'Midfield', FWD: 'Attack' };
var ROUNDS = ['Quarter-finals', 'Semi-finals', 'Final'], ROUND1 = ['quarter-final', 'semi-final', 'final'];


function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function lum(hex) { return (parseInt(hex.substr(1, 2), 16) * 0.3 + parseInt(hex.substr(3, 2), 16) * 0.59 + parseInt(hex.substr(5, 2), 16) * 0.11) / 255; }
function setText(id, v) { if (cache[id] !== v) { cache[id] = v; $(id).textContent = v; } }
/* Places in the list of every team of one kind: real clubs, national teams or invented clubs. */
function groupIdx(g) { var out = []; for (var i = 0; i < T.length; i++) if (T[i].group === g) out.push(i); return out; }
/* A team name as HTML. Names are shown in capitals, and Türkiye needs Turkish capitals (İ, not I). */
function nm(t) { return t.lang ? '<span lang="' + t.lang + '">' + esc(t.name) + '</span>' : esc(t.name); }
function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }
function load(extra) {
  var s = null;
  try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
  if (extra && extra.settings) s = extra;
  st.club = s ? Cards.tidy(s.club, POOL, freshRng()) : null;      // a club that has lost cards (should the game's players ever change) is topped up, never emptied
  clubMade = !st.club; if (clubMade) st.club = Cards.newClub(POOL, freshRng());
  clubSync();      // my squad is one of the sides: it has to be in the list before a saved choice of side is looked up. A club made just now is saved once everything else has been read (see boot)
  if (!s || !s.settings) return;
  var S = st.settings, k;
  for (k in S) if (s.settings[k] !== undefined && typeof s.settings[k] === typeof S[k]) S[k] = s.settings[k];
  var was = s.mineAt, moved = typeof was === 'number' && was >= 0 && was !== st.mineAt, fix = function (i) { return moved && i === was ? st.mineAt : i; };      // a save made when my squad stood elsewhere in the list
  S.team = fix(S.team); S.opp = fix(S.opp);
  if (moved && s.cup && Array.isArray(s.cup.rounds)) { s.cup.me = fix(s.cup.me); s.cup.champion = fix(s.cup.champion); s.cup.rounds.forEach(function (r) { if (Array.isArray(r)) r.forEach(function (t) { if (t) { t.a = fix(t.a); t.b = fix(t.b); t.w = fix(t.w); } }); }); }
  if (!T[S.team]) S.team = idx('rma');      // a save keeps the teams it had: they never change place in the list
  if (!T[S.opp] || S.opp === S.team) S.opp = S.team === idx('fen') ? idx('gal') : idx('fen');
  for (k in s.cheers || {}) if (typeof s.cheers[k] === 'string') st.cheers[k] = s.cheers[k].slice(0, 48);
  st.me = Modes.tidy(s.me); if (st.me && !has(st.me.team)) { st.me.on = false; st.me.team = ''; }
  if (s.best) ['fk', 'pensW', 'pensP'].forEach(function (b) { var v = s.best[b]; if (typeof v === 'number' && v >= 0 && v < 1e6) st.best[b] = Math.floor(v); });
  S.tac = tidyTac(S.tac); for (k in s.takers || {}) if (s.takers[k] && has(k)) st.takers[k] = tidyTakers(s.takers[k]);
  for (k in s.squads || {}) if (Array.isArray(s.squads[k])) st.squads[k] = s.squads[k].slice(0, 11).map(function (n) { return typeof n === 'string' ? n.slice(0, 40) : ''; });
  if (['all', 'mine', 'off'].indexOf(S.names) < 0) S.names = 'all';
  if (S.gfx !== 'classic') S.gfx = '3d';
  if (['voice', 'text', 'off'].indexOf(S.comm) < 0) S.comm = 'voice';
  if (s.cup && s.cup.rounds && s.cup.rounds.length === 3 && T[s.cup.me]) st.cup = s.cup;
  var known = function (id) { return typeof id === 'string' && has(id); };      // a saved season or cup is kept only if every side in it is still in the game
  if (s.league && s.league.kind === 'league' && Array.isArray(s.league.ids) && s.league.ids.every(known) && known(s.league.me) && Array.isArray(s.league.rounds)) st.league = s.league;
  if (s.tour && s.tour.kind === 'tour' && Array.isArray(s.tour.ids) && s.tour.ids.every(known) && known(s.tour.me) && Array.isArray(s.tour.groups) && s.tour.groups.length === 8) st.tour = s.tour;
  if (S.legs !== 1) S.legs = 2;
  if (s.binds) { binds = Binds.merge(s.binds); keyIx = Binds.index(binds.key); st.binds = binds; }
  try { st.pro = s.pro && s.pro.kind === 'pro' ? Career.tidy(world(), s.pro) : null; } catch (e) { st.pro = null; }      // the same for a player's career
  if (s.career && s.career.kind === 'pro') s.career = null;
  try { st.career = s.career ? Career.tidy(world(), s.career) : null; } catch (e) { st.career = null; try { console.error('Floodlight Cup: the saved career could not be read', e); } catch (e2) {} }      // a career that cannot be trusted is left behind; everything else is kept
}
function setBinds(b) { binds = b; keyIx = Binds.index(b.key); st.binds = b; lastHint = null; save(); }
/* A team with the player's own names in it, if they typed any. */
function teamOf(i) { return Modes.withPlayer(Teams.withNames(T[i], st.squads[T[i].id]), st.me); }      // the side as I have named it, with my own player in it if he plays for them
/* What a team's fans sing: its own cheer, or the player's words for it. */
function cheerOf(t) { return Cheers.forTeam(t, st.cheers[t.id]); }
function wordsFor(a, b) { return [a, b].map(function (t) { return cheerOf(t).text.toLocaleUpperCase(t.lang || 'en'); }); }

/* ------------------------------------------------------------------ screens */
function show(name) {
  for (var i = 0; i < SCREENS.length; i++) $('scr-' + SCREENS[i]).hidden = SCREENS[i] !== name;
  cur = name || '';
  if (name) focusFirst($('scr-' + name));
  else if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  if (name !== 'teams') snd.stopPreview();
  showTouch();
}
/* The controller's place in a menu. A framed page may not move the browser's focus until the player has clicked something,
   so the controller keeps its own cursor, and the real focus follows along whenever it is allowed to. */
var cursor = null;
function setCursor(el) {
  if (cursor && cursor !== el) cursor.classList.remove('cur');
  cursor = el; if (!el) return;
  el.classList.add('cur');
  if (document.activeElement === el || (self !== top && navigator.userActivation && !navigator.userActivation.hasBeenActive)) return;
  try { el.focus({ preventScroll: true }); } catch (e) {}
}
/* Put the cursor back on a button after its part of the page was drawn again. Somebody typing in a field keeps the keyboard:
   the mark moves to the button, the focus stays in the field (taking it would end their typing after one letter). */
function restore(el) {
  var a = document.activeElement;
  if (a && a !== el && a.tagName === 'INPUT') { if (cursor && cursor !== el) cursor.classList.remove('cur'); cursor = el; if (el) el.classList.add('cur'); return; }
  setCursor(el);
}
/* The first thing on a screen for the cursor: its main button, or else its first button that can be seen and pressed (a button inside a hidden box is neither). */
function focusFirst(scr) {
  var seen = function (sel) { var l = scr.querySelectorAll(sel), i; for (i = 0; i < l.length; i++) if (l[i].offsetParent !== null) return l[i]; return null; };
  setCursor(seen('.btn.primary:not([hidden])') || seen('button:not([hidden]):not([disabled])'));
}
function showTouch() { $('touch').hidden = !(touch.on && dev === 'touch' && inPlay()); }

function crest(t) { return Crests.svg(t); }
/* Five stars, lit as far as the team is good, by halves. */
var STAR = 'M10 1.6l2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-2.9-5.3 2.9 1.1-6L1.4 7.9l6-.8z';
function starsHtml(n) {
  var h = '';
  for (var i = 0; i < 5; i++) { var lit = n >= i + 1 ? 0 : n >= i + 0.5 ? 50 : 100; h += '<svg viewBox="0 0 20 20" aria-hidden="true"><path class="dim" d="' + STAR + '"/>' + (lit < 100 ? '<path class="lit" d="' + STAR + '" style="clip-path:inset(0 ' + lit + '% 0 0)"/>' : '') + '</svg>'; }
  return h;
}
function setStars(el, n) { el.innerHTML = starsHtml(n); el.setAttribute('role', 'img'); el.setAttribute('aria-label', n + ' stars'); }

function drawKit(cv, k) { var g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height); kitOn(g, k); }
function kitOn(g, k) {
  var body = function () { g.beginPath(); g.moveTo(52, 12); g.quadraticCurveTo(86, 34, 120, 12); g.lineTo(164, 40); g.lineTo(146, 78); g.lineTo(126, 66); g.lineTo(126, 138); g.lineTo(46, 138); g.lineTo(46, 66); g.lineTo(26, 78); g.lineTo(8, 40); g.closePath(); };
  g.save(); body(); g.fillStyle = k.shirt; g.fill(); g.clip(); g.fillStyle = k.trim;
  if (k.pattern === 'stripes') { for (var x = 52; x < 126; x += 22) g.fillRect(x, 0, 11, 200); }
  else if (k.pattern === 'hoops') { g.fillRect(0, 52, 172, 16); g.fillRect(0, 92, 172, 16); }
  else if (k.pattern === 'halves') g.fillRect(86, 0, 86, 200);
  else if (k.pattern === 'sash') { g.beginPath(); g.moveTo(40, 12); g.lineTo(66, 12); g.lineTo(130, 138); g.lineTo(104, 138); g.closePath(); g.fill(); }
  else { g.fillRect(0, 34, 30, 60); g.fillRect(142, 34, 30, 60); }
  g.restore();
  body(); g.lineWidth = 3; g.strokeStyle = 'rgba(241,244,255,0.9)'; g.stroke();
  g.fillStyle = k.shorts; g.beginPath(); g.moveTo(48, 146); g.lineTo(124, 146); g.lineTo(130, 186); g.lineTo(92, 186); g.lineTo(86, 166); g.lineTo(80, 186); g.lineTo(42, 186); g.closePath(); g.fill(); g.stroke();
}
/* A player from the front, for his card: head, hair and boots as chosen, in the kit of his side. The canvas is 172 by 292. */
function drawMan(cv, k, skin, hair, boots) {
  var g = cv.getContext('2d'), line = 'rgba(241,244,255,0.9)', x;
  g.clearRect(0, 0, cv.width, cv.height); g.lineWidth = 3; g.strokeStyle = line;
  for (x = 0; x < 2; x++) {      // hands, then legs: thigh, sock and boot
    g.fillStyle = skin; g.beginPath(); g.arc(x ? 155 : 17, 108, 9, 0, 6.2832); g.fill(); g.stroke();
    g.fillRect(x ? 94 : 52, 232, 26, 16); g.fillStyle = k.socks; g.fillRect(x ? 96 : 54, 246, 22, 30); g.strokeRect(x ? 96 : 54, 246, 22, 30);
    g.fillStyle = boots; g.fillRect(x ? 94 : 46, 274, 32, 14); g.strokeRect(x ? 94 : 46, 274, 32, 14);
  }
  g.fillStyle = skin; g.fillRect(77, 48, 18, 16);      // neck
  g.save(); g.translate(0, 48); kitOn(g, k); g.restore();
  g.fillStyle = skin; g.beginPath(); g.arc(86, 32, 22, 0, 6.2832); g.fill(); g.stroke();
  g.fillStyle = hair; g.beginPath(); g.arc(86, 28, 24, Math.PI, 6.2832); g.closePath(); g.fill(); g.stroke();
}

/* A row of colours to pick one from: the same as chips, but each button is the colour itself. */
function swatches(id, cols, sel, word, on) {
  var el = $(id), at = cursor && el.contains(cursor) ? cursor.id : null; el.innerHTML = '';
  cols.forEach(function (c, i) {
    var b = document.createElement('button'); b.className = 'chip sw'; b.type = 'button'; b.id = id + '-' + i; b.style.background = c; b.title = word + ' ' + (i + 1); b.setAttribute('aria-label', word + ' ' + (i + 1) + ' of ' + cols.length);
    b.setAttribute('aria-pressed', String(i === sel)); b.onclick = function () { snd.ui(); on(i); save(); };
    el.appendChild(b); if (at === b.id) restore(b);
  });
}
/* A row of badges to pick one from: each button is drawn by make(name). */
function badges(id, names, sel, make, word, on) {
  var el = $(id), at = cursor && el.contains(cursor) ? cursor.id : null; el.innerHTML = '';
  names.forEach(function (n, i) {
    var b = document.createElement('button'); b.className = 'chip bd'; b.type = 'button'; b.id = id + '-' + i; b.innerHTML = make(n); b.title = word + ' ' + (i + 1); b.setAttribute('aria-label', word + ' ' + (i + 1) + ' of ' + names.length);
    b.setAttribute('aria-pressed', String(n === sel)); b.onclick = function () { snd.ui(); on(n); save(); };
    el.appendChild(b); if (at === b.id) restore(b);
  });
}
function chips(id, items, curVal, on) {
  var el = $(id), at = cursor && el.contains(cursor) ? cursor.textContent : null; el.innerHTML = '';
  items.forEach(function (it) {
    var b = document.createElement('button'); b.className = 'chip'; b.type = 'button'; b.textContent = it[1];
    b.setAttribute('aria-pressed', String(it[0] === curVal));
    b.onclick = function () { snd.ui(); on(it[0]); if (cur === 'teams') refreshTeams(); save(); };
    el.appendChild(b);
    if (at === it[1]) restore(b);   // the row was redrawn under the player's finger: keep their place
  });
}

/* ------------------------------------------------------------------ picking teams
   Two sides, each with a league and a team in it. Arrows step through them; a click on the league or the team opens the whole list. */
var lastIn = { a: {}, b: {} }, pickFor = null;
function solo() { return mode !== 'quick' && mode !== 'versus'; }      // a cup or a season: only my own team is picked
function sideTeam(side) { return side === 'a' ? st.settings.team : st.settings.opp; }
function setTeam(side, i) {
  var S = st.settings, other = side === 'a' ? S.opp : S.team, mine = sideTeam(side);
  if (!T[i] || i === mine) return;
  if (i === other) { if (side === 'a') S.opp = mine; else S.team = mine; }      // taking the other side's team swaps the two (also when the other side is out of sight: a cup or a season has only mine)
  if (side === 'a') { S.team = i; S.formation = ''; } else S.opp = i;
  if (S.team === i && side !== 'a') S.formation = '';
  lastIn.a[T[S.team].lg] = S.team; lastIn.b[T[S.opp].lg] = S.opp;
  snd.stopPreview(); refreshTeams(); save();
}
function stepTeam(side, d) {
  var me = sideTeam(side), other = side === 'a' ? st.settings.opp : st.settings.team, list = Teams.inLeague(T[me].lg), k = list.indexOf(me), n = list.length;
  do { k = (k + d + n) % n; } while (list[k] === other && n > 1 && !solo());
  setTeam(side, list[k]);
}
function useLeague(side, id) {
  var other = side === 'a' ? st.settings.opp : st.settings.team, list = Teams.inLeague(id).filter(function (i) { return i !== other || solo(); }), was = lastIn[side][id];
  if (!list.length) return false;
  setTeam(side, list.indexOf(was) >= 0 ? was : list[0]); return true;
}
function stepLeague(side, d) {
  var L = Teams.LEAGUES, n = L.length, k = 0, at = T[sideTeam(side)].lg;
  for (var i = 0; i < n; i++) if (L[i].id === at) k = i;
  for (var t = 0; t < n; t++) { k = (k + d + n) % n; if (useLeague(side, L[k].id)) return; }
}
function openPicker(side, what) {
  var el = $('clubs'), me = sideTeam(side); el.innerHTML = ''; pickFor = { side: side, what: what };
  var add = function (html, on, cls, fn) {
    var b = document.createElement('button'); b.className = 'club' + cls; b.type = 'button'; b.innerHTML = html; b.setAttribute('aria-pressed', String(on));
    b.onclick = function () { snd.ui(); closePicker(); fn(); }; el.appendChild(b); return b;
  }, first = null;
  if (what === 'lg') {
    $('pk-title').textContent = side === 'a' ? 'Your league' : 'Their league';
    Teams.LEAGUES.forEach(function (l) { var n = Teams.inLeague(l.id).length, on = T[me].lg === l.id, b = add('<span><b>' + esc(l.name) + '</b></span><small>' + n + (n === 1 ? ' team' : ' teams') + '</small>', on, ' lgrow', function () { useLeague(side, l.id); }); if (on) first = b; });
  } else {
    var lg = T[me].lg; $('pk-title').textContent = Teams.LEAGUES.filter(function (l) { return l.id === lg; })[0].name;
    Teams.inLeague(lg).forEach(function (i) {
      var t = T[i], longest = Math.max.apply(null, t.name.split(' ').map(function (w) { return w.length; }));
      var b = add(crest(t) + '<span><b' + (longest > 9 ? ' class="long"' : '') + '>' + nm(t) + '</b><span class="stars">' + starsHtml(Teams.stars(t)) + '</span></span>', i === me, '', function () { setTeam(side, i); });
      b.setAttribute('data-i', i); if (i === me) first = b;
    });
  }
  $('picker').hidden = false; setCursor(first || el.querySelector('button')); if (first) first.scrollIntoView({ block: 'nearest' });
}
function closePicker() {
  if ($('picker').hidden) return false;
  $('picker').hidden = true; var back = pickFor && $(pickFor.side + '-' + pickFor.what); pickFor = null; if (back) setCursor(back);
  return true;
}

function refreshCheer(typing) {
  var t = T[st.settings.team], own = st.cheers[t.id] !== undefined, box = $('cheer-in');
  if (!typing && document.activeElement !== box) box.value = own ? st.cheers[t.id] : t.cheer[0];
  box.lang = t.lang || 'en'; $('cheer-reset').hidden = !own;
}
function typeCheer() {
  var t = T[st.settings.team], v = $('cheer-in').value.slice(0, 48);
  if (!v.trim() || v.trim() === t.cheer[0]) delete st.cheers[t.id]; else st.cheers[t.id] = v;
  refreshCheer(true); save();
}
function hearCheer() {
  var b = $('cheer-play'); if (snd.previewing) { snd.stopPreview(); return; }
  if (!st.settings.sound) { toast('Sound is off', 'Press M to turn it on'); return; }
  b.textContent = 'Stop'; snd.preview(cheerOf(T[st.settings.team]), function () { b.textContent = 'Hear it'; });
}

function fillSide(x, t, kit, shape) {
  var name = $(x === 'a' ? 'p-name' : 'b-name'), bars = $(x === 'a' ? 'p-bars' : 'b-bars');
  $(x + '-lg').textContent = Teams.LEAGUES.filter(function (l) { return l.id === t.lg; })[0].name;
  name.innerHTML = nm(t); $(x + '-crest').innerHTML = Crests.svg(t); setStars($(x + '-stars'), Teams.stars(t));
  bars.innerHTML = [['ATT', t.rating.att], ['MID', t.rating.mid], ['DEF', t.rating.def]].map(function (b) { return '<div><span>' + b[0] + '</span> <b>' + b[1] + '</b></div>'; }).join('');
  $(x === 'a' ? 'p-form' : 'b-form').textContent = 'Lines up ' + shape;
  drawKit($(x === 'a' ? 'kit' : 'kit-b'), kit);
}
function refreshTeams() {
  var s = st.settings, t = T[s.team], o = T[s.opp], cup = solo(), kits = cup ? [t.kit, o.kit] : Teams.kitsFor(t, o), form = s.formation || t.formation, lg = mode === 'league' ? leagueFor(s.team) : null;
  lastIn.a[t.lg] = s.team; lastIn.b[o.lg] = s.opp;
  $('teams-mode').textContent = mode === 'cup' ? 'The cup: three ties to win it' : mode === 'league' ? 'League season' : mode === 'tour' ? 'Group cup: thirty-two sides' : mode === 'versus' ? 'Two players, one computer' : 'Quick match';
  var note = document.querySelector('#side-cup .label'), words = document.querySelector('#side-cup p'), games = lg ? (lg.ids.length - 1) * (s.legs === 1 ? 1 : 2) : 0;
  if (mode === 'league') { note.textContent = lg ? lg.name : 'League season'; words.textContent = lg ? 'A season of ' + games + ' matchdays between ' + lg.ids.length + ' sides, with a table and a top scorers\' list. You play your own matches; the other results are worked out from how strong the sides are.' + (lg.mixed ? ' ' + t.name + '\'s own league has too few sides in this game, so they play in a league of clubs from the smaller ones.' : '') : 'National teams have no league here. Pick a club for a season, or take a country into the group cup.'; }
  else if (mode === 'tour') { note.textContent = t.group === 'nation' ? 'World Finals' : 'Continental Cup'; words.textContent = 'Eight groups of four. The top two of each group go into a last sixteen that is played to a finish, with extra time and penalties. ' + (t.group === 'nation' ? 'All thirty-two countries in the game take part.' : t.name + ' and the thirty-one strongest other clubs take part.'); }
  else { note.textContent = 'The cup'; words.textContent = 'Eight teams and three ties to win it. Your seven rivals are drawn from the same kind of team as yours: clubs meet clubs, countries meet countries.'; }
  $('teams-title').textContent = cup ? 'Pick your team' : 'Pick the teams';
  fillSide('a', t, kits[0], form); fillSide('b', o, kits[1], o.formation);
  $('side-b').hidden = cup; $('side-cup').hidden = !cup; document.querySelector('#versus .vs').hidden = cup;
  $('b-squad').textContent = t.group === 'mine' ? 'My squad' : 'Player names';
  $('pool-note').textContent = t.group === 'mine' ? 'Your own squad, built from the cards you hold. Change it on the My squad page.' : t.group === 'club' ? 'This club is made up for this game.' : 'Unofficial: plain kits, and badges drawn for this game. Line-ups as of ' + Teams.asOf + (t.group === 'nation' ? ', numbered 1 to 11.' : '.');
  $('pad-note').hidden = !padWas; if (padWas) $('pad-note').textContent = 'Left and right change the row you are on. L1 and R1 change your league. The right stick changes the opponent: sideways for the team, up and down for the league.';
  refreshCheer();
  chips('o-form', Object.keys(Sim.FORMATIONS).map(function (f) { return [f, f]; }), form, function (v) { s.formation = v; });
  chips('o-diff', [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard'], ['legend', 'Legend']], s.difficulty, function (v) { s.difficulty = v; });
  chips('o-half', [[120, '2 min'], [180, '3 min'], [300, '5 min']], s.half, function (v) { s.half = v; });
  chips('o-off', [[true, 'On'], [false, 'Off']], s.offside, function (v) { s.offside = v; });
  chips('o-assist', [[true, 'On'], [false, 'Off']], s.assist, function (v) { s.assist = v; });
  chips('o-gfx', GFX, R === R3 ? '3d' : 'classic', pickGfx);
  var legs = mode === 'league' || mode === 'tour'; $('l-legs').hidden = $('o-legs').hidden = !legs; $('l-legs').textContent = mode === 'tour' ? 'Group games' : 'Fixtures';
  if (legs) chips('o-legs', [[2, 'Home and away'], [1, 'Once each']], s.legs, function (v) { s.legs = v; });
  var vs = mode === 'versus', seats = vs ? seatsNow(devices()) : null; $('l-seats').hidden = $('o-seats').hidden = $('seat-note').hidden = !vs;
  if (vs) {
    var dv = devices(), plain = seatsNow(dv, false), turned = seatsNow(dv, true); $('l-seats').hidden = $('o-seats').hidden = !seats.count;
    if (seats.count) chips('o-seats', [[false, t.short + ': ' + seatWord(plain, 0)], [true, t.short + ': ' + seatWord(turned, 0)]], !!s.swap2, function (v) { s.swap2 = v; });
    $('seat-note').textContent = seatText(seats, t, o);
  }
  $('who-a').textContent = vs ? 'Home \u00b7 ' + seatWord(seats, 0) : 'You'; $('who-b').textContent = vs ? 'Away \u00b7 ' + seatWord(seats, 1) : 'Opponent';
  $('b-start').disabled = (mode === 'league' && !lg) || (vs && !seats.count);
  $('b-start').firstChild.textContent = mode === 'league' ? (compLive('league') ? 'Start a new season' : 'Start the season') : mode === 'tour' ? 'Make the draw' : cup ? 'Make the draw' : vs ? 'Kick off' : 'Kick off v ' + o.short;
}

/* ------------------------------------------------------------------ player names */
function openSquad() {
  var t = T[st.settings.team], own = st.squads[t.id] || [], form = Sim.FORMATIONS[st.settings.formation || t.formation], box = $('sq-rows'); box.innerHTML = '';
  $('sq-title').innerHTML = nm(t); $('b-sq-reset').hidden = false;
  $('sq-note').textContent = (t.group === 'club' ? 'These names are made up.' : 'The usual eleven as of ' + Teams.asOf + ', each with his FC 27 overall and pace, shooting, passing, dribbling, defending and physical (~ is an estimate).') + ' Type over any name, or copy a list of eleven and paste it into the first box.';
  $('sq-rows').classList.toggle('rated', t.group !== 'club'); $('scr-squad').querySelector('.card').classList.toggle('wide', t.group !== 'club');
  t.players.forEach(function (p, i) {
    var row = document.createElement('label'), num = document.createElement('b'), inp = document.createElement('input'), pos = document.createElement('small');
    num.textContent = p.num; pos.textContent = ROLE[form[i][0]]; inp.type = 'text'; inp.maxLength = 40; inp.autocomplete = 'off'; inp.spellcheck = false; inp.placeholder = p.name; inp.value = own[i] || p.name;
    inp.addEventListener('input', keepSquad); inp.addEventListener('focus', function () { inp.select(); });
    inp.addEventListener('paste', function (e) {      // a whole line-up at once fills the boxes from here down
      var names = Teams.parseNames((e.clipboardData && e.clipboardData.getData('text')) || ''), all = box.querySelectorAll('input'); if (names.length < 2) return;
      e.preventDefault(); names.forEach(function (n, k) { if (all[i + k]) all[i + k].value = n; }); keepSquad();
    });
    inp.addEventListener('keydown', function (e) { if (e.key !== 'Enter' || e.isComposing) return; e.preventDefault(); var all = box.querySelectorAll('input'); if (all[i + 1]) all[i + 1].focus(); else closeSquad(); });
    row.appendChild(num); row.appendChild(inp); row.appendChild(pos);
    if (p.r) {      // his own rating: the overall, then the six numbers behind it
      var ov = document.createElement('em'), six = document.createElement('i'), keeper = form[i][0] === 'GK';
      ov.textContent = (p.r.est ? '~' : '') + p.r.ovr; ov.title = 'Overall';
      six.textContent = p.r.est ? '' : [p.r.pac, p.r.sho, p.r.pas, p.r.dri, p.r.def, p.r.phy].join(' '); six.title = keeper ? 'Diving, handling, kicking, reflexes, speed, positioning' : 'Pace, shooting, passing, dribbling, defending, physical';
      row.appendChild(ov); row.appendChild(six);
    }
    box.appendChild(row);
  });
  show('squad'); if (dev === 'key') box.querySelector('input').focus();
}
function keepSquad() {
  var t = T[st.settings.team], own = [].map.call($('sq-rows').querySelectorAll('input'), function (e, i) { var v = e.value.trim(); return v === t.players[i].name ? '' : v; });
  if (own.some(Boolean)) st.squads[t.id] = own; else delete st.squads[t.id]; save();
}
function closeSquad() { refreshTeams(); show('teams'); setCursor($('b-squad')); }

/* ------------------------------------------------------------------ cup */
function newCup() {
  // eight teams: yours plus seven drawn from the same pool
  var me = st.settings.team, rest = groupIdx(T[me].group).filter(function (k) { return k !== me; }), i, j, x;
  if (T[me].group === 'mine') { var mo = Teams.overall(T[me]); rest = groupIdx('real').concat(groupIdx('club')).sort(function (a, b) { return Math.abs(Teams.overall(T[a]) - mo) - Math.abs(Teams.overall(T[b]) - mo) || a - b; }).slice(0, 12); }      // my squad meets the clubs nearest to it in strength
  var mix = function (a) { for (var q = a.length - 1; q > 0; q--) { j = Math.floor(Math.random() * (q + 1)); x = a[q]; a[q] = a[j]; a[j] = x; } return a; };
  var order = mix([me].concat(mix(rest).slice(0, 7)));
  var blank = function () { return { a: -1, b: -1, score: null, pens: null, w: -1 }; };
  st.cup = { me: st.settings.team, round: 0, rounds: [[], [blank(), blank()], [blank()]], out: false, champion: -1 };
  for (i = 0; i < 4; i++) st.cup.rounds[0].push({ a: order[i * 2], b: order[i * 2 + 1], score: null, pens: null, w: -1 });
  save();
}
function myTie() {
  var c = st.cup; if (!c || c.out || c.champion >= 0) return null;
  var rd = c.rounds[c.round];
  for (var i = 0; i < rd.length; i++) if (rd[i].w < 0 && (rd[i].a === c.me || rd[i].b === c.me)) return rd[i];
  return null;
}
/* Settle every undecided tie in the current round, then build the next round. */
function finishRound() {
  var c = st.cup, rd = c.rounds[c.round], rng = Sim.makeRng((Date.now() ^ (Math.random() * 1e9)) >>> 0), stillIn = false;
  rd.forEach(function (t) {
    if (t.w < 0) { var r = Sim.quickSim(T[t.a], T[t.b], rng); t.score = r.score; t.pens = r.pens; t.w = r.winner === 0 ? t.a : t.b; }
    if (t.w === c.me) stillIn = true;
  });
  if (!stillIn) c.out = true;
  if (c.round < 2) { var nx = c.rounds[c.round + 1]; rd.forEach(function (t, i) { if (i % 2 === 0) nx[i >> 1].a = t.w; else nx[i >> 1].b = t.w; }); c.round++; }
  else c.champion = rd[0].w;
}
function sideHtml(tie, idx) {
  if (idx < 0) return '<div class="side tbd"><span></span><span>To be decided</span><em></em></div>';
  var t = T[idx], isA = tie.a === idx, sc = '';
  if (tie.score) { sc = String(tie.score[isA ? 0 : 1]); if (tie.pens) sc += ' (' + tie.pens[isA ? 0 : 1] + ')'; }
  return '<div class="side' + (tie.w >= 0 && tie.w !== idx ? ' lost' : '') + '">' + crest(t) + '<span>' + nm(t) + '</span><em>' + sc + '</em></div>';
}
function showCup() {
  var c = st.cup, me = T[c.me], tie = myTie(), html = '';
  for (var r = 0; r < 3; r++) {
    html += '<div class="round"><span class="label">' + ROUNDS[r] + '</span>';
    c.rounds[r].forEach(function (t) { html += '<div class="tie' + ((t.a === c.me || t.b === c.me) ? ' mine' : '') + '">' + sideHtml(t, t.a) + sideHtml(t, t.b) + '</div>'; });
    html += '</div>';
  }
  $('bracket').innerHTML = html;
  var play = $('b-cup-play').firstChild;
  stopConfetti();
  if (c.champion >= 0) {
    $('cup-stage').textContent = 'Final whistle';
    if (c.champion === c.me) { $('cup-title').textContent = 'Champions'; $('cup-note').textContent = me.name + ' lift the Floodlight Cup. Three ties, three wins.'; startConfetti(); }
    else { $('cup-title').innerHTML = nm(T[c.champion]) + ' win it'; $('cup-note').textContent = 'The cup goes to ' + T[c.champion].name + ' this time. The draw is made again whenever you are ready.'; }
    play.textContent = 'New cup';
  } else if (c.out) {
    $('cup-stage').textContent = 'Out of the cup'; $('cup-title').textContent = 'Knocked out';
    $('cup-note').textContent = me.name + ' are out. You can watch how the rest of the cup turns out, or start again.';
    play.textContent = 'See who wins it';
  } else {
    var opp = T[tie.a === c.me ? tie.b : tie.a];
    $('cup-stage').textContent = ROUNDS[c.round]; $('cup-title').textContent = c.round === 0 ? 'The draw' : c.round === 1 ? 'Last four' : 'The final';
    $('cup-note').textContent = 'Your ' + ROUND1[c.round] + ': ' + me.name + ' v ' + opp.name + '. Level after ninety minutes means extra time, then penalties.';
    play.textContent = 'Kick off v ' + opp.short;
  }
  show('cup');
}
function cupPlay() {
  var c = st.cup;
  if (c.champion >= 0) { mode = 'cup'; refreshTeams(); show('teams'); return; }
  if (c.out) { while (st.cup.champion < 0) finishRound(); save(); showCup(); return; }
  var tie = myTie(); if (!tie) return;
  startMatch({ home: tie.a, away: tie.b, human: tie.a === c.me ? 0 : 1, knockout: true, cup: true });
}

/* ------------------------------------------------------------------ league seasons and the group cup
   Season (season.js) keeps the fixtures and results; this draws them and plays my own matches. */
var compKind = 'league';
var simResult = Season.simWith({ team: function (id) { return teamOf(idx(id)); }, quick: Sim.quickSim, formations: Sim.FORMATIONS });
function freshRng() { return Sim.makeRng((Date.now() ^ (Math.random() * 1e9)) >>> 0); }
function tId(id) { return T[idx(id)]; }
function compOf(kind) { return kind === 'league' ? st.league : st.tour; }
function compOver(c) { return c.kind === 'league' ? c.done : c.stage === 'done'; }
function compLive(kind) { var c = compOf(kind); return !!c && !compOver(c); }
function ord(n) { var v = n % 100; return n + (v > 10 && v < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'); }
/* The league a club plays its season in. One with six sides or more is its own; clubs from the smaller ones share a league. Countries have none. */
function leagueFor(i) {
  var me = T[i], own = Teams.inLeague(me.lg), ids = function (l) { return l.map(function (k) { return T[k].id; }); };
  if (me.group === 'nation') return null;
  if (own.length >= 6) return { name: Teams.LEAGUES.filter(function (l) { return l.id === me.lg; })[0].name, ids: ids(own), mixed: false };
  var small = []; Teams.LEAGUES.forEach(function (l) { var list = Teams.inLeague(l.id); if (l.id !== 'my' && list.length && list.length < 6 && T[list[0]].group !== 'nation') small = small.concat(list); });
  if (me.lg === 'my') { small.sort(function (a, b) { return Teams.overall(T[b]) - Teams.overall(T[a]) || a - b; }); small.pop(); small.push(i); }      // my squad takes the place of the weakest of them, so the number stays even
  return { name: 'Continental League', ids: ids(small), mixed: true };
}
/* The thirty-two sides of a group cup, the best first: every country, or my club and the thirty-one strongest others. */
function tourIds(i) {
  var rate = function (k) { return Teams.overall(T[k]); }, by = function (a, b) { return rate(b) - rate(a) || a - b; };
  var pool = groupIdx(T[i].group === 'nation' ? 'nation' : 'real').filter(function (k) { return k !== i; }).sort(by).slice(0, 31).concat([i]).sort(by);
  return pool.map(function (k) { return T[k].id; });
}
function newComp(kind) {
  var i = st.settings.team, me = T[i], legs = st.settings.legs === 1 ? 1 : 2, lg;
  if (kind === 'league') { lg = leagueFor(i); if (!lg) return; st.league = Season.newLeague({ ids: lg.ids, me: me.id, legs: legs, name: lg.name, rng: freshRng() }); }
  else st.tour = Season.newTour({ ids: tourIds(i), me: me.id, legs: legs, name: me.group === 'nation' ? 'World Finals' : 'Continental Cup', rng: freshRng() });
  save();
}
function rowsHtml(rows, c, o) {
  var h = '<table class="lgt">' + (o.cap ? '<caption>' + esc(o.cap) + '</caption>' : '') + '<thead><tr><th></th><th class="n">Team</th><th>P</th>' + (o.full ? '<th class="x">W</th><th class="x">D</th><th class="x">L</th><th class="x">GF</th><th class="x">GA</th>' : '') + '<th>GD</th><th>Pts</th></tr></thead><tbody>';
  rows.forEach(function (r, k) {
    var t = tId(r.id), gd = r.gf - r.ga;
    h += '<tr class="' + (r.id === c.me ? 'me' : '') + (k < (o.q || 0) ? ' q' : '') + '"><td class="pos">' + (k + 1) + '</td><td class="n"><div>' + crest(t) + '<span>' + nm(t) + '</span></div></td><td>' + r.p + '</td>' +
      (o.full ? '<td class="x">' + r.w + '</td><td class="x">' + r.d + '</td><td class="x">' + r.l + '</td><td class="x">' + r.gf + '</td><td class="x">' + r.ga + '</td>' : '') + '<td>' + (gd > 0 ? '+' : '') + gd + '</td><td class="pts">' + r.pts + '</td></tr>';
  });
  return h + '</tbody></table>';
}
function fxHtml(c, home, away, s) { return '<div class="fx' + (home === c.me || away === c.me ? ' mine' : '') + '"><span>' + nm(tId(home)) + '</span><b>' + (s ? s[0] + ' - ' + s[1] : 'v') + '</b><span>' + nm(tId(away)) + '</span></div>'; }
function boxHtml(label, inner) { return inner ? '<div class="cpbox"><span class="label">' + esc(label) + '</span>' + inner + '</div>' : ''; }
function scorersHtml(c) { return boxHtml('Top scorers', Season.scorers(c, 8).map(function (s) { var t = tId(s.id); return '<div class="scr">' + crest(t) + '<span>' + esc(s.name) + '</span><em>' + esc(t.short) + '</em><b>' + s.goals + '</b></div>'; }).join('')); }
function koSide(tie, id) {
  if (!id) return '<div class="side tbd"><span></span><span>To be decided</span><em></em></div>';
  var t = tId(id), isA = tie.a === id, sc = '';
  if (tie.s) { sc = String(tie.s[isA ? 0 : 1]); if (tie.pens) sc += ' (' + tie.pens[isA ? 0 : 1] + ')'; }
  return '<div class="side' + (tie.w && tie.w !== id ? ' lost' : '') + '">' + crest(t) + '<span>' + nm(t) + '</span><em>' + sc + '</em></div>';
}
function showComp(kind) {
  compKind = kind || compKind;
  var c = compOf(compKind), me = tId(c.me), nx = Season.next(c), over = compOver(c), left = '', right = '', title = '', note = '', stage = c.name, play = 'Play', champ = over ? tId(c.champion) : null, opp, rows, at;
  stopConfetti();
  if (nx) { opp = tId(nx.home === c.me ? nx.away : nx.home); play = 'Kick off v ' + opp.short; stage += ' · ' + nx.stage; }
  if (c.kind === 'league') {
    rows = Season.standing(c); at = 1; rows.forEach(function (r, k) { if (r.id === c.me) at = k + 1; });
    var mine = rows[at - 1], day = '', r = c.round;
    if (!over) day += boxHtml('Matchday ' + (r + 1), c.rounds[r].map(function (f) { return fxHtml(c, c.ids[f[0]], c.ids[f[1]], null); }).join(''));
    if (r > 0) day += boxHtml(over ? 'Last matchday' : 'Matchday ' + r + ' results', c.rounds[r - 1].map(function (f, k) { return fxHtml(c, c.ids[f[0]], c.ids[f[1]], c.res[r - 1][k]); }).join(''));
    left = '<div>' + rowsHtml(rows, c, { full: true, q: 1 }) + '</div>'; right = day + scorersHtml(c);
    if (over) {
      stage += ' · Final table'; play = 'New season';
      if (c.champion === c.me) { title = 'Champions'; note = me.name + ' win the ' + c.name + ' with ' + mine.pts + ' points from ' + mine.p + ' matches.'; }
      else { title = champ.name + ' are champions'; note = me.name + ' finish ' + ord(at) + ' with ' + mine.pts + ' points. The title goes to ' + champ.name + '.'; }
    } else { title = 'The table'; note = (nx.home === c.me ? 'Next at home to ' : 'Next away to ') + opp.name + '. ' + (mine.p ? me.name + ' are ' + ord(at) + ' with ' + mine.pts + (mine.pts === 1 ? ' point.' : ' points.') : 'Nobody has played yet.'); }
  } else {
    var gi = Season.myGroup(c), g = c.groups[gi], letter = 'ABCDEFGH'.charAt(gi), fx = '';
    g.rounds.forEach(function (rd, ri) { fx += '<span class="fxday">Matchday ' + (ri + 1) + '</span>' + rd.map(function (f, k) { return fxHtml(c, g.ids[f[0]], g.ids[f[1]], g.res[ri][k]); }).join(''); });
    if (c.stage === 'groups') {
      left = '<div class="groups">' + c.groups.map(function (x, k) { return rowsHtml(Season.standing(c, k), c, { cap: 'Group ' + 'ABCDEFGH'.charAt(k), q: 2 }); }).join('') + '</div>';
      right = boxHtml('Group ' + letter + ' fixtures', fx) + scorersHtml(c);
      title = 'The groups'; note = (nx.home === c.me ? 'Next at home to ' : 'Next away to ') + opp.name + '. The top two of each group go through.';
    } else {
      left = '<div class="bracket four">' + c.ko.map(function (round, k) { return '<div class="round"><span class="label">' + Season.KO[k] + '</span>' + round.map(function (t) { return '<div class="tie' + (t.a === c.me || t.b === c.me ? ' mine' : '') + '">' + koSide(t, t.a) + koSide(t, t.b) + '</div>'; }).join('') + '</div>'; }).join('') + '</div>';
      right = '<div>' + rowsHtml(Season.standing(c, gi), c, { cap: 'Group ' + letter, q: 2 }) + '</div>' + scorersHtml(c);
      if (over) {
        stage += ' · Final whistle'; play = 'New cup';
        if (c.champion === c.me) { title = 'Champions'; note = me.name + ' win the ' + c.name + '.'; }
        else { title = champ.name + ' win it'; note = 'The ' + c.name + ' goes to ' + champ.name + ' this time.'; }
      } else if (c.out) { stage += ' · Out'; title = 'Knocked out'; play = 'See who wins it'; note = me.name + ' are out' + (c.ko[0].some(function (t) { return t.a === c.me || t.b === c.me; }) ? '.' : ': the top two of the group went through.') + ' You can watch how the rest of the cup turns out, or start again.'; }
      else { title = Season.KO[c.koRound] === 'Final' ? 'The final' : Season.KO[c.koRound]; note = me.name + ' v ' + opp.name + '. One match: level after ninety minutes means extra time, then penalties.'; }
    }
  }
  $('cp-stage').textContent = stage; $('cp-title').textContent = title; $('cp-note').textContent = note;
  $('cp-body').innerHTML = left + '<div class="cpside">' + right + '</div>'; $('cp-body').classList.toggle('wide', c.kind === 'tour' && c.stage !== 'groups');
  $('b-cp-play').firstChild.textContent = play; $('b-cp-sim').hidden = !nx; $('b-cp-new').hidden = over;
  if (over && c.champion === c.me) startConfetti(me);
  show('comp');
}
function compPlay() {
  var c = compOf(compKind), nx;
  if (compOver(c)) { mode = compKind; refreshTeams(); show('teams'); return; }
  nx = Season.next(c);
  if (!nx) { Season.finish(c, simResult, freshRng()); save(); showComp(); return; }      // out of the cup: see how it ends
  startMatch({ home: idx(nx.home), away: idx(nx.away), human: nx.home === c.me ? 0 : 1, knockout: nx.knockout, comp: compKind });
}
/* Have my own match worked out like the others. */
function compSim() { var c = compOf(compKind); if (!Season.next(c)) return; Season.play(c, null, simResult, freshRng()); save(); showComp(); }

function startConfetti(side) {
  var cv = $('confetti'), g = cv.getContext('2d'), parts = [], kit = (side || T[st.cup.me]).kit, cols = ['#ffbe3b', '#f1f4ff', kit.shirt, kit.trim];
  cv.hidden = false; cv.width = cv.clientWidth; cv.height = cv.clientHeight;
  for (var i = 0; i < 150; i++) parts.push({ x: Math.random() * cv.width, y: -Math.random() * cv.height, vx: (Math.random() - 0.5) * 60, vy: 90 + Math.random() * 160, r: Math.random() * 6.3, w: 5 + Math.random() * 7, c: cols[i % cols.length] });
  confetti = { g: g, cv: cv, parts: parts };
}
function stopConfetti() { confetti = null; $('confetti').hidden = true; }
function tickConfetti(dt) {
  var c = confetti, g = c.g; g.clearRect(0, 0, c.cv.width, c.cv.height);
  for (var i = 0; i < c.parts.length; i++) {
    var p = c.parts[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 4;
    if (p.y > c.cv.height + 10) { p.y = -10; p.x = Math.random() * c.cv.width; }
    g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.w / 4, p.w, p.w / 2 * Math.abs(Math.cos(p.r * 1.3)) + 1); g.restore();
  }
}

/* ------------------------------------------------------------------ graphics
   The match is drawn in 3D where the browser has WebGL 2, and by the classic 2D picture otherwise, or when the player prefers it.
   Both renderers are driven the same way, so R is simply whichever is in use. */
var R2 = null, R3 = null, fontNow = null, wordsNow = null, no3d = false, keep3d = false, slowT = 0, warmT = 0, lastAt = 0;
var GFX = [['3d', '3D'], ['classic', 'Classic']];
function wantGfx() { return (window.__gfx || st.settings.gfx) === 'classic' ? 'classic' : '3d'; }
function useGfx(kind) {
  if (kind === '3d' && !R3 && !no3d) { try { R3 = new Renderer3D($('over3d'), $('pitch3d')); } catch (e) { R3 = null; no3d = true; } }
  var on = kind === '3d' && !!R3 && !R3.lost, next = on ? R3 : R2;
  $('pitch3d').hidden = $('over3d').hidden = !on; slowT = warmT = lastAt = 0;
  if (next !== R) { R = next; R.resize(); if (fontNow) R.setFont(fontNow[0], fontNow[1]); if (match) R.setMatch(match, wordsNow); R.cut(); }
  return on ? '3d' : 'classic';
}
/* The player asks for one or the other. If 3D cannot be had, say so and stay with the classic picture. */
function pickGfx(v) {
  var got = useGfx(v); st.settings.gfx = got; keep3d = got === '3d'; save();      // having asked for 3D by hand, the player keeps it however it runs
  if (v === '3d' && got !== '3d') toast('3D is not available here', R3 && R3.lost ? 'The graphics card has taken it away for now, so the classic picture stays' : 'This browser has no WebGL 2, so the classic picture stays');
}
function setFonts(fam, body) { fontNow = [fam, body || (fontNow && fontNow[1])]; R.setFont(fontNow[0], fontNow[1]); }
/* Called every frame. 3D that crawls is worse than 2D that flows: after about four seconds under 22 frames a second the game goes
   back to the classic picture by itself and remembers that. It also steps in at once if the browser takes the 3D context away. */
function watchGfx() {
  if (R !== R3) return;
  if (R3.lost) { useGfx('classic'); toast('3D stopped working', 'The classic picture is back. You can switch again in the pause menu'); return; }
  var now = performance.now(), real = lastAt ? Math.min(0.25, (now - lastAt) / 1000) : 0; lastAt = now;
  if (window.__gfx || keep3d || paused) return;
  if (warmT < 1.5) { warmT += real; return; }      // the first moments are spent loading pictures onto the graphics card
  slowT = Math.max(0, slowT + (real > 0.045 ? real : -real * 0.6));
  if (slowT > 4) { useGfx('classic'); st.settings.gfx = 'classic'; save(); toast('3D was too slow here', 'The classic picture is back. You can switch again in the pause menu'); }
}

/* ------------------------------------------------------------------ matches */
function startDemo() {
  stopSinging(); fans = null; drill = null; drillKick = 0;      // whatever was being played is over: a challenge left half-way does not go on behind the menus
  var pool = groupIdx(Math.random() < 0.6 ? 'real' : 'nation'), ai = Math.floor(Math.random() * pool.length);
  var a = pool[ai], b = pool[(ai + 1 + Math.floor(Math.random() * (pool.length - 1))) % pool.length];
  match = new Sim.Match({ home: teamOf(a), away: teamOf(b), halfSeconds: 300, seed: (Date.now() ^ (Math.random() * 1e9)) >>> 0 });
  isDemo = true; two = false; booth = null; highlights = []; hideComm(); $('lineups').hidden = true; lineT = 0; document.body.classList.remove('two'); $('me2').hidden = true; paused = false; acc = 0; demoT = -1; fullT = -1; rec = null; replay = null; document.body.classList.remove('replaying'); $('replay').hidden = true;
  wordsNow = wordsFor(T[a], T[b]); R.setMatch(match, wordsNow);
  $('demo-teams').innerHTML = nm(T[a]) + ' v ' + nm(T[b]);
  $('hud').hidden = true; $('touch').hidden = true;
  snd.crowd(0.05);
}

function startMatch(o) {
  var s = st.settings;
  var side = function (i) { return o.career ? proSide(careerTeam(T[i].id)) : teamOf(i); };      // in a career a club is the men it has now, not the men it began with
  var opts = { home: side(o.home), away: side(o.away), human: o.human, halfSeconds: s.half, difficulty: s.difficulty, offside: s.offside, assist: s.assist, knockout: !!o.knockout, two: !!o.two, seed: (Date.now() ^ (Math.random() * 1e9)) >>> 0 };
  if (s.formation && !o.career) opts['formation' + o.human] = s.formation;
  if (o.drill === 'fk') opts.halfSeconds = 3600;      // no half-time in the middle of a practice
  if (o.lock) opts.lock = o.lock; else opts['tactics' + o.human] = tidyTac(s.tac);      // one player only: the side's shape and tactics are its manager's
  lastOpts = o; o.kept = false; o.xp = false; o.paid = false; o.mark = null; drill = null; drillKick = 0; two = !!o.two; act2 = [IDLE, IDLE]; edge2 = [{}, {}]; flick2 = [null, null]; padPrev = {}; seatNow = seatsNow(devices()); keySide = seatNow[0].key ? 0 : 1; subSide = o.human;
  document.body.classList.toggle('two', two); $('me2').hidden = !two; cache = {};
  match = new Sim.Match(opts); isDemo = false; paused = false; acc = 0; fullT = -1; demoT = -1; cache = {}; lastHint = null;
  [o.home, o.away].forEach(function (ti, k) { if (match.teams[k].isHuman && !match.teams[k].lock && st.takers[T[ti].id]) match.setTakers(k, st.takers[T[ti].id]); });      // the men I named for set pieces
  booth = o.drill ? null : new Commentary.Booth({ rng: Sim.makeRng(opts.seed ^ 0x5bd1) }); highlights = []; hideComm(); if (!o.drill) { showLineups(); comment({ type: 'start' }); } else { $('lineups').hidden = true; lineT = 0; }
  rec = new Replay.Recorder(match, { seconds: 16 }); replay = null; skipped = false; document.body.classList.remove('replaying'); $('replay').hidden = true;
  keys = {}; edge = {}; flick = null; buzzes = [];
  stopSinging(); var defs = [cheerOf(T[o.home]), cheerOf(T[o.away])];
  wordsNow = wordsFor(T[o.home], T[o.away]); R.setMatch(match, wordsNow);
  var k = R.kits;
  $('s-k0').style.background = k[0].shirt; $('s-k1').style.background = k[1].shirt;
  $('s-b0').innerHTML = Crests.svg(T[o.home]); $('s-b1').innerHTML = Crests.svg(T[o.away]);
  setText('s-n0', match.teams[0].data.short); setText('s-n1', match.teams[1].data.short);
  setText('pn0', match.teams[0].data.short); setText('pn1', match.teams[1].data.short);
  $('pens').hidden = true; $('banner').classList.remove('on'); $('lower').classList.remove('on');
  $('hud').hidden = false; stopConfetti();
  show('');
  snd.init(); snd.crowd(0.25); snd.prepare(defs); fans = newFans(defs);
  banner(nm(match.teams[0].data) + ' v ' + nm(match.teams[1].data), two ? esc(seatText(seatNow, T[o.home], T[o.away])) : (match.teams[o.human].lock ? 'You are ' + match.teams[o.human].lock.name + ', number ' + match.teams[o.human].lock.num + ' for ' + match.teams[o.human].data.short : 'You are ' + match.teams[o.human].data.name) + ', attacking ' + (o.human === 0 ? 'right' : 'left') + ' first', two ? 4.5 : match.teams[o.human].lock ? 4.2 : 3.2, true);
  if (o.drill === 'fk') { drill = new Modes.FreeKicks(match, { kicks: 10, rng: Sim.makeRng(opts.seed ^ 0x77) }); drill.start(); }      // the first step names the kick
  if (o.drill === 'pens') { match.state = 'break'; match.breakKind = 'pens'; match.resume(); $('pens').hidden = false; banner('Penalty shoot-out', 'Hold shoot for power, aim up or down for a corner', 3.5); }
}

function banner(text, sub, dur, isHtml) {
  var b = $('banner'); b.innerHTML = (isHtml ? text : esc(text)) + (sub ? '<small>' + esc(sub) + '</small>' : '');
  b.classList.add('on'); bannerT = dur || 1.9;
}
function lower(tag, name, sub, dur) {
  $('lw-tag').textContent = tag; $('lw-name').textContent = name; $('lw-sub').textContent = sub;
  $('lower').classList.add('on'); lowerT = dur || 3.8; $('hud').style.setProperty('--lowh', $('lower').offsetHeight + 'px');
}

var KIND = { throwin: 'Throw-in', corner: 'Corner', goalkick: 'Goal kick', freekick: 'Free kick', penalty: 'Penalty' };

function drain() {
  var m = match, ev = m.events;
  if (!ev.length) return;
  var list = ev.slice(), said = false; ev.length = 0;      // said: this step has already put up why the whistle went, which the name of the restart must not replace
  for (var i = 0; i < list.length; i++) {
    var e = list[i];
    if (e.type === 'cut') { R.cut(); continue; }
    comment(e); if (drill) drill.note(e);
    if (e.type === 'goal') R.goal(isDemo ? undefined : e.team);
    if (isDemo) {
      if (e.type === 'half' || e.type === 'pens') m.resume();
      else if (e.type === 'full') demoT = 3;
      continue;
    }
    switch (e.type) {
      case 'windup': R.pop('Power shot', e.by); if (e.mine) buzz(0.35, 0.2, 400, 2); break;
      case 'kick':
        snd.kick(e.kind === 'power' ? 1 : e.power);
        if (e.kind === 'finesse') R.pop('Finesse shot', e.by);
        if (e.kind === 'power') { R.shake = Math.max(R.shake, 0.45); if (e.mine) buzz(1, 0.9, 240, 3); }
        else if (e.mine) { if (e.shot) buzz(0.35 + 0.55 * e.power, 0.5, 130, 2); else buzz(0, 0.25 + 0.3 * e.power, 45, 1); }
        break;
      case 'timed': if (e.mine) { R.pop(e.kind === 'header' ? 'Perfect header' : 'Sweet volley', m.teams[e.team].ctrl); snd.kick(0.5); buzz(0.5, 0.3, 90, 2); } break;
      case 'heavy': if (e.mine) R.pop('Heavy touch', m.teams[e.team].ctrl); break;
      case 'shield': if (e.mine) R.pop('Held off', m.teams[e.team].ctrl); break;
      case 'skill': if (e.mine) { R.pop(e.label, m.teams[e.team].ctrl); snd.kick(0.12); buzz(0, 0.35, 50, 1); } break;
      case 'beat': if (e.mine) buzz(0.3, 0.45, 90, 2); break;
      case 'tackle': snd.kick(0.4); if (e.mine) buzz(0.55, 0.3, 110, 2); else if (e.onMe) buzz(0.8, 0.5, 170, 3); break;
      case 'whistle': snd.whistle(e.n); break;
      case 'shot': break;
      case 'save': snd.ooh(); banner('Saved'); break;
      case 'post': snd.post(); snd.ooh(); buzz(0.7, 0.7, 180, 3); banner('Off the woodwork'); break;
      case 'goal':
        if (rec) rec.mark();
        stopSinging(); snd.goal(e.team); $('banner').classList.remove('on'); bannerT = 0;
        fans.queue = { side: e.team, level: 1, rounds: 2, t: 1.7 };
        if (e.team === m.human) buzzes = [[0, 0.9, 0.6, 260], [0.34, 0.7, 0.5, 220], [0.68, 1, 0.8, 420]]; else buzz(0.45, 0, 320, 3);
        lower('Goal', e.og ? e.name + ' (own goal)' : e.name, m.teams[e.team].data.name + ' · ' + e.minute + "'" + '  ' + m.teams[0].score + '-' + m.teams[1].score);
        break;
      case 'restart':
        if (!said && !drill) banner(KIND[e.kind], m.teams[e.team].data.name, e.kind === 'penalty' ? 2.6 : 1.5);      // the free-kick challenge numbers its own kicks
        if ((e.kind === 'corner' || e.kind === 'penalty') && fans.on < 0 && !fans.queue && fans.wait < 14) fans.queue = { side: e.team, level: 0.75, rounds: 1, t: 0.3 };
        break;
      case 'offside': banner('Offside', e.name + ' strayed beyond the last defender', 2.2); said = true; break;
      case 'red': banner('Red card', e.name + (e.second ? ' is off: a second yellow' : ' is sent off'), 3.2); said = true; snd.ooh(); buzz(0.9, 0.6, 300, 3); break;
      case 'advantage': banner('Advantage', 'Play on', 1.4); break;
      case 'injury': if (m.teams[e.team].isHuman) toast(e.name + ' is hurt', 'He is slower now. Pause to make a change'); break;
      case 'sub': toast('Substitution: ' + m.teams[e.team].data.short, e.num + ' ' + e.on + ' comes on for ' + e.off); if (R2) R2.renamed(); if (R3) R3.renamed(); break;
      case 'extra': fullT = 1.2; break;
      case 'foul': if (e.onMe) buzz(0.9, 0.4, 220, 3); if (!e.red) banner(e.pen ? 'Penalty' : 'Foul', e.card ? 'Yellow card: ' + e.name : 'By ' + e.name, e.pen ? 2.6 : 2.2); said = true; break;
      case 'half': fullT = 1.2; break;
      case 'pens': fullT = 1.2; break;
      case 'full': fullT = 1.6; stopSinging(); fans.queue = m.winner >= 0 ? { side: m.winner, level: 1, rounds: 3, t: 0.9 } : null; fans.wait = 999; break;
      case 'pen':
        if (e.result === 'goal') { snd.goal(e.team); if (e.team === m.human) buzz(0.8, 0.6, 300, 3); banner('Scored', e.name); } else { snd.ooh(); banner(e.result === 'saved' ? 'Saved' : 'Missed', e.name); }
        break;
    }
  }
}

/* ------------------------------------------------------------------ the fans
   One end sings at a time: the home end at kick-off, whoever scores, whoever wins a corner, and in between whoever is
   on top. The player can set their own end off at any time. Words, banner and bouncing stand all follow the same clock. */
function newFans(defs) { return { defs: defs, sc: defs.map(Cheers.score), on: -1, t: 0, len: 0, level: 0, drum: 0, wait: 9, queue: { side: 0, level: 0.75, rounds: 1, t: 0.4 } }; }
function startSinging(side, level, rounds) {
  var f = fans, s = $('sung'); stopSinging();
  f.on = side; f.t = 0; f.drum = 0; f.level = level; f.len = f.sc[side].length * rounds; f.queue = null;
  snd.sing(side, 0.28 + 0.5 * level, rounds);
  s.firstElementChild.style.background = R.kits[side].shirt; s.lastElementChild.textContent = '\u266A ' + f.defs[side].text; s.classList.add('on');
}
function stopSinging() {
  $('sung').classList.remove('on'); if (R) R.sing = [0, 0];
  if (!fans || fans.on < 0) return;
  if (snd.ctx) snd.hush(fans.on, 0.35); fans.on = -1; fans.wait = 9 + Math.random() * 10;
}
function cheerNow(side) {      // side: whose fans, when two people play
  var who = side === 0 || side === 1 ? side : two ? keySide : match.human;
  if (!fans || isDemo || (fans.on === who && fans.t < fans.len - 0.8)) return;
  startSinging(who, 0.9, 1); buzz(0.25, 0.4, 120, 1);
}
function tickFans(dt) {
  var f = fans, m = match; if (!f || isDemo) return;
  if (f.queue) {
    f.queue.t -= dt;
    // the first cheer of a match may still be being worked out: give it a moment
    if (f.queue.t <= 0 && (!snd.ctx || snd.ends[f.queue.side] || f.queue.t < -3)) startSinging(f.queue.side, f.queue.level, f.queue.rounds);
  }
  if (f.on >= 0) {
    var sc = f.sc[f.on], beat = 60 / sc.bpm; f.t += dt; R.beat = f.t / beat;
    R.sing[f.on] = f.level * Math.min(1, f.t * 4) * clamp((f.len - f.t) * 2.5, 0, 1);
    var n = sc.drums.length, k = Math.floor(f.drum / n), next = k * sc.length + sc.drums[f.drum % n];
    if (f.t >= next) { f.drum++; if (f.on === m.human && f.level > 0.7) buzz(0.1, 0.2, 45, 0); }   // the drum, faintly, in your hands
    if (f.t >= f.len) stopSinging();
  } else if (!f.queue && (m.state === 'play' || m.state === 'restart')) {
    var b = m.ball, side = m.teams[0].dir * b.x > 0 ? 0 : 1, far = Math.min(1, Math.abs(b.x) / 40);
    f.wait -= dt * (1 + far * 0.8);
    if (f.wait <= 0) startSinging(Math.random() < 0.55 + 0.35 * far ? side : Math.random() < 0.6 ? 0 : 1, 0.45 + 0.25 * far, 1);
  }
}

function showBreak() {
  var m = match, a = m.teams[0], b = m.teams[1], kind = m.state === 'full' ? 'full' : m.breakKind, i;
  var you = m.human >= 0 && !two ? m.teams[m.human] : null;
  $('br-kicker').innerHTML = nm(a.data) + ' v ' + nm(b.data) + (m.pens ? ' · ' + m.pens[0] + '-' + m.pens[1] + ' on penalties' : '');
  var title = kind === 'half' ? 'Half-time' : kind === 'extra' ? 'Level. Extra time' : kind === 'extra2' ? 'Half-time in extra time' : kind === 'pens' ? 'Still level. Penalties' : 'Full-time';
  if (kind === 'full' && you) title = m.winner < 0 ? 'Full-time: a draw' : (m.winner === m.human ? 'Full-time: you win' : 'Full-time: beaten');
  if (kind === 'full' && two) title = m.winner < 0 ? 'Full-time: a draw' : 'Full-time: ' + m.teams[m.winner].data.name + ' win';
  $('br-title').textContent = title;
  $('br-n0').innerHTML = nm(a.data) + Crests.svg(a.data); $('br-n1').innerHTML = Crests.svg(b.data) + nm(b.data);
  $('br-sc').textContent = a.score + ' - ' + b.score;
  var g0 = [], g1 = [];
  m.goals.forEach(function (g) { (g.team === 0 ? g0 : g1).push(esc(g.name) + ' ' + g.minute + "'" + (g.og ? ' (og)' : '')); });
  var sc = '';
  for (i = 0; i < Math.max(g0.length, g1.length); i++) sc += '<div>' + (g0[i] || '') + '</div><div>' + (g1[i] || '') + '</div>';
  $('br-scorers').innerHTML = sc;
  var pa = a.stats.poss + b.stats.poss, p0 = pa > 0 ? Math.round(a.stats.poss / pa * 100) : 50;
  var s = [['Shots', a.stats.shots, b.stats.shots], ['On target', a.stats.onTarget, b.stats.onTarget], ['Possession', p0 + '%', (100 - p0) + '%'], ['Passes', a.stats.passOk, b.stats.passOk], ['Tackles', a.stats.tackles, b.stats.tackles], ['Fouls', a.stats.fouls, b.stats.fouls], ['Corners', a.stats.corners, b.stats.corners], ['Offsides', a.stats.offsides, b.stats.offsides]];
  $('br-stats').innerHTML = s.map(function (r) { return '<b>' + r[1] + '</b><span>' + r[0] + '</span><b>' + r[2] + '</b>'; }).join('');
  var go = $('b-br-go'), alt = $('b-br-alt');
  go.firstChild.textContent = kind === 'half' ? 'Second half' : kind === 'extra' ? 'Play extra time' : kind === 'extra2' ? 'Second half of extra time' : kind === 'pens' ? 'Take the penalties' : (lastOpts && lastOpts.career ? 'Back to the career' : lastOpts && lastOpts.comp === 'league' ? 'Back to the table' : lastOpts && (lastOpts.cup || lastOpts.comp) ? 'Back to the cup' : 'Menu');
  var best = kind === 'full' ? m.motm() : null; $('br-motm').hidden = !best; if (best) $('br-motm').innerHTML = 'Man of the match: <b>' + esc(best.name) + '</b> · ' + esc(m.teams[best.team].data.name) + (best.st.goals ? ' · ' + best.st.goals + (best.st.goals > 1 ? ' goals' : ' goal') : '') + (best.st.assists ? ' · ' + best.st.assists + (best.st.assists > 1 ? ' assists' : ' assist') : '') + (best.st.saves ? ' · ' + best.st.saves + ' saves' : '');
  alt.hidden = !(kind === 'full' && !(lastOpts && (lastOpts.cup || lastOpts.comp || lastOpts.career))); $('b-br-hl').hidden = !(kind === 'full' && highlights.length);
  $('br-xp').hidden = true;
  if (kind === 'full' && lastOpts && lastOpts.drill === 'pens' && !lastOpts.kept) { lastOpts.kept = true; st.best.pensP++; if (m.winner === m.human) st.best.pensW++; save(); }
  if (kind === 'full' && st.me && st.me.on && lastOpts && !lastOpts.drill && !lastOpts.career && !lastOpts.xp) {      // my own player gets better for having played
    var did = Modes.played(m, two ? 0 : m.human, st.me) || (two ? Modes.played(m, 1, st.me) : null);      // with two at the pad he may be in either side
    if (did) { lastOpts.xp = true; var got = Modes.earn(st.me, { goals: did.goals, assists: did.assists, motm: !!did.man && best === did.man }); save(); $('br-xp').hidden = false; $('br-xp').textContent = st.me.name + ' earned ' + got + (got > 1 ? ' points' : ' point') + ' to spend on My player.'; }
  }
  if (kind === 'full' && lastOpts && lastOpts.career && lastOpts.lock && isPro() && st.pro && st.me && !lastOpts.xp) {      // a player's career: my mark for the match, and the points it brings
    var mk = proMark(m); lastOpts.xp = true; lastOpts.mark = mk;
    if (mk) { var got2 = Modes.earn(st.me, { goals: mk.goals, assists: mk.assists, motm: mk.motm }); proSync(); save(); $('br-xp').hidden = false; $('br-xp').textContent = st.me.name + ': ' + mk.rating.toFixed(1) + ' out of 10. ' + got2 + (got2 > 1 ? ' points' : ' point') + ' to spend on My player.'; }
  }
  $('br-coins').hidden = true;
  if (kind === 'full' && lastOpts && !two && !lastOpts.drill && !lastOpts.paid) {      // playing pays, whoever I play as
    lastOpts.paid = true; var won = m.winner < 0 ? 'draw' : m.winner === m.human ? 'win' : 'loss', pay = clubPay(Cards.reward({ result: won, goals: m.teams[m.human].score, level: st.settings.difficulty }));
    $('br-coins').hidden = false; $('br-coins').textContent = '+' + pay + ' coins for My squad (' + coinsText(st.club.coins) + ' now).';
  }
  $('br-earn').hidden = $('br-xp').hidden && $('br-coins').hidden;
  go.disabled = true; breakLock = 0.8;
  if (kind === 'full' && lastOpts && lastOpts.cup) {
    var tie = myTie();
    if (tie) { tie.score = [a.score, b.score]; tie.pens = m.pens; tie.w = m.winner === 0 ? tie.a : tie.b; finishRound(); save(); }
  }
  if (kind === 'full' && lastOpts && lastOpts.comp && !lastOpts.kept) {      // my own match goes into the season or the cup as it was played; the rest of the round is worked out
    var ids = [a.data.id, b.data.id]; lastOpts.kept = true;
    Season.play(compOf(lastOpts.comp), { score: [a.score, b.score], pens: m.pens || null, goals: m.goals.filter(function (g) { return !g.og; }).map(function (g) { return { id: ids[g.team], name: g.name }; }) }, simResult, freshRng()); save();
  }
  if (kind === 'full' && lastOpts && lastOpts.career && !lastOpts.kept && CA()) { lastOpts.kept = true; caRecord(m); }
  $('lower').classList.remove('on'); $('banner').classList.remove('on');
  show('break');
}

function breakGo() {
  var m = match;
  snd.ui();
  if (m.state === 'break') {
    var pens = m.breakKind === 'pens';
    m.resume(); show('');
    if (pens) { $('pens').hidden = false; banner('Penalty shootout', 'Hold shoot for power, aim up or down for a corner', 3.5); }
    if (m.half === 2 && !pens) comment({ type: 'second' });
    if (!pens) banner(m.half === 2 ? 'Second half' : m.half === 3 ? 'Extra time' : 'Extra time: second half', two ? m.teams[0].data.short + ' now attack ' + (m.teams[0].dir > 0 ? 'right' : 'left') : 'You now attack ' + (m.teams[m.human].dir > 0 ? 'right' : 'left'), 2.6);
    return;
  }
  if (lastOpts && lastOpts.career) { startDemo(); openCareer(); }
  else if (lastOpts && lastOpts.comp) { startDemo(); showComp(lastOpts.comp); }
  else if (lastOpts && lastOpts.cup) { startDemo(); showCup(); }
  else { startDemo(); refreshTitle(); show('title'); }
}

function togglePause(why) {
  if (!match || isDemo) return;
  if (cur === 'pause') { paused = false; show(''); keys = {}; return; }
  if (cur !== '' || match.state === 'full') return;
  paused = true; keys = {}; stopSinging(); hush();
  $('pause-note').textContent = (typeof why === 'string' ? why + ' ' : '') + match.teams[0].data.name + ' ' + match.teams[0].score + ' - ' + match.teams[1].score + ' ' + match.teams[1].data.name + ' · ' + match.clockText();
  $('b-subs').hidden = $('b-p-tactics').hidden = !!lockMan(match);      // one player only: the changes and the tactics are the manager's
  pauseOpts(); show('pause');
}
/* Substitutions: pick a man to take off and one from the bench; the change is made at the next stoppage. */
var subPick = { out: null, in: null };
function openSubs() { subPick = { out: null, in: null }; if (!two) subSide = match.human; fillSubs(); show('subs'); }
function fillSubs() {
  var m = match, t = m.teams[subSide], left = t.subsLeft - t.subQueue.length, going = t.subQueue.map(function (q) { return q.out; });
  var row = function (kind, o, i) {
    var gone = kind === 'out' ? going.indexOf(o) >= 0 : (o.used || o.queued), on = subPick[kind] === o;
    var marks = kind === 'out' ? (o.yellow ? '<i class="yc" title="Booked"></i>' : '') + (o.hurt ? '<i class="hurt" title="Hurt">+</i>' : '') : '';
    return '<button type="button" class="subrow' + (on ? ' on' : '') + '" data-kind="' + kind + '" data-i="' + i + '" aria-pressed="' + on + '"' + (gone ? ' disabled' : '') + '><b>' + o.num + '</b><span>' + esc(o.name) + marks + '</span><em>' + (o.role === 'GK' ? 'GK' : o.role) + '</em><em>' + (o.est ? '~' : '') + o.ovr + '</em>' + (kind === 'out' ? '<u style="--v:' + Math.round(o.stamina * 100) + '%"></u>' : '') + '</button>';
  };
  $('sub-side').hidden = !two; if (two) chips('sub-side', [[0, m.teams[0].data.name], [1, m.teams[1].data.name]], subSide, function (v) { subSide = v; subPick = { out: null, in: null }; fillSubs(); });
  $('sub-out').innerHTML = t.players.map(function (p, i) { return row('out', p, i); }).join('');
  $('sub-in').innerHTML = t.bench.length ? t.bench.map(function (b, i) { return row('in', b, i); }).join('') : '<p class="fine">No substitutes are listed for this side yet.</p>';
  $('sub-note').textContent = left > 0 ? left + (left > 1 ? ' changes' : ' change') + ' left. Changes are made the next time play stops.' : 'All five changes have been used.';
  var ok = $('b-sub-ok'), o = subPick.out, n = subPick.in; ok.disabled = !(o && n && left > 0 && (o.role === 'GK') === (n.role === 'GK'));
  ok.firstChild.textContent = o && n ? ((o.role === 'GK') !== (n.role === 'GK') ? 'Keeper for keeper only' : n.name + ' for ' + o.name) : 'Pick one from each list';
  Array.prototype.forEach.call(document.querySelectorAll('#scr-subs .subrow'), function (b) { b.onclick = function () { var t2 = match.teams[subSide], k = b.getAttribute('data-kind'), i = +b.getAttribute('data-i'); subPick[k] = k === 'out' ? t2.players[i] : t2.bench[i]; snd.ui(); fillSubs(); }; });
}
function makeSub() {
  var m = match, o = subPick.out, n = subPick.in; if (!o || !n) return;
  if (m.sub(subSide, o, n)) { snd.ui(); toast(n.name + ' is ready', 'He comes on for ' + o.name + ' the next time play stops'); subPick = { out: null, in: null }; }
  fillSubs();
}
/* ------------------------------------------------------------------ manager career (career.js has the rules)
   One real club over many seasons. The career itself is st.career; the world is the game's teams and people as career.js reads them. */
var WORLD = null, caTab = 'home', caBack = null, caF = { line: '', sort: 'ovr', show: 'all' }, caLg = 'tr', caKind = 'league', caMode = 'man', meBack = 'title', caSeen = '';
/* Two careers can be kept at once: a manager's (st.career) and a player's (st.pro). caMode says which one the career page is showing. */
function CA() { return caMode === 'pro' ? st.pro : st.career; }
function setCA(c) { if (caMode === 'pro') st.pro = c; else st.career = c; }
function isPro() { return caMode === 'pro'; }
/* The player's career plays the man I made on the My player page: what I change about him there is changed in the career's squad. */
function proSync() { if (st.pro && st.me) Career.setMe(world(), st.pro, { name: st.me.name, num: st.me.num, line: st.me.pos, ovr: Modes.overall(st.me) }); }
/* In the career's squad my man is a name and an overall; on the pitch he is the player I made, looks and all. */
function proSide(t) {
  if (!isPro() || !st.pro || !st.me || t.id !== st.pro.club) return t;
  var out = {}, k; for (k in t) out[k] = t[k];
  out.players = t.players.map(function (p) { return p.pid === 'me' ? Modes.asMan(st.me, { pid: 'me', num: p.num }) : p; });
  return out;
}
/* What my man did in a match I played: his goals, assists and the rest, and a mark out of ten. */
function proMark(m) {
  var t = m.teams[m.human], p = t.lock, best = m.motm(); if (!p) return null;
  var cards = m.book.cards.filter(function (k) { return k.team === m.human && k.pid === 'me'; });
  var s = { goals: p.st.goals, assists: p.st.assists, shots: p.st.shots, passes: p.st.passes, tackles: p.st.tackles, result: m.winner < 0 ? 'draw' : m.winner === m.human ? 'win' : 'loss', yellow: cards.some(function (k) { return !k.red; }), red: !!p.off || cards.some(function (k) { return k.red; }), motm: best === p };
  s.rating = Modes.rating(s); return s;
}
var CA_NO = { closed: 'The transfer window is shut.', money: 'You cannot afford him.', full: 'Your squad is full: thirty is the most.', keen: 'He would not come: he is too good for this side as it stands.', club: 'His club cannot spare him.',
  few: 'You cannot go below sixteen players.', keeper: 'You must keep two keepers.', bid: 'No club has made an offer for him.', mine: 'He is yours already.', nobody: 'He is not for sale.' };
function world() { return WORLD || (WORLD = Career.world(Teams.TEAMS, People, Sim.FORMATIONS)); }
function careerTeam(id) { return Career.team(world(), CA(), id); }
var careerSim = Season.simWith({ team: function (id) { return careerTeam(id); }, quick: Sim.quickSim, formations: Sim.FORMATIONS });
function euro(v) { return Career.money(v); }
function caMan(pid) { return Career.player(world(), CA(), pid); }
function pidKey(pid) { return pid.replace(':', '_'); }
function caLine(p) { return p.pos + ' \u00b7 ' + p.age + (p.nat ? ' \u00b7 ' + p.nat : ''); }
function caChanged() { save(); fillCareer(); }
function winNote(c) { var half = c.league.rounds.length / 2; return c.phase !== 'end' && c.league.round < half ? 'The transfer window is shut. It opens again after matchday ' + half + '.' : 'The transfer window is shut until the summer.'; }
/* One player as a row to press: his overall, his name, a line about him and something on the right. */
function caRow(p, o) {
  var b = document.createElement('button'); b.type = 'button'; b.className = 'cardrow ' + TIER[Cards.tier(p.ovr)] + (o.cls ? ' ' + o.cls : ''); if (o.id) b.id = o.id; b.setAttribute('data-pid', p.id);
  b.innerHTML = '<b>' + (p.est ? '~' : '') + p.ovr + '</b><span class="nm">' + esc(p.name) + '</span><small>' + esc(o.small || caLine(p)) + '</small>' + (o.right ? '<i>' + esc(o.right) + '</i>' : '');
  b.onclick = function () { snd.ui(); o.on(p); }; return b;
}
function caFill(id, rows, none) { var el = $(id); el.innerHTML = ''; rows.forEach(function (r) { el.appendChild(r); }); if (!rows.length && none) el.innerHTML = '<p class="fine">' + esc(none) + '</p>'; }
/* A sheet laid over the page: a heading, a line of text, a list of rows and a row of buttons. */
function caSheet(title, info, rows, buttons, back) {
  $('ca-sheet-title').textContent = title; $('ca-sheet-info').textContent = info || ''; caFill('ca-sheet-list', rows || []);
  var row = $('ca-sheet-row'); row.innerHTML = '';
  (buttons || []).forEach(function (b) { var el = document.createElement('button'); el.type = 'button'; el.className = 'btn' + (b.primary ? ' primary' : ''); el.id = b.id; el.innerHTML = '<span></span>'; el.firstChild.textContent = b.text; el.disabled = !!b.off; el.onclick = function () { snd.ui(); b.on(); }; row.appendChild(el); });
  caBack = back || (cursor && cursor.id) || null; $('ca-sheet').hidden = false;
  setCursor(row.querySelector('.btn.primary:not([disabled])') || $('ca-sheet-list').querySelector('button') || row.querySelector('button:not([disabled])') || $('ca-sheet-close'));
}
function closeCaSheet() {
  if ($('ca-sheet').hidden) return false;
  $('ca-sheet').hidden = true; $('ca-sheet-list').innerHTML = ''; $('ca-sheet-row').innerHTML = '';
  var back = caBack && $(caBack); caBack = null; if (back && !back.disabled && back.offsetParent !== null) setCursor(back); else focusFirst($('scr-career')); return true;
}
function openCareer(kind) {
  if (kind === 'pro' || kind === 'man') caMode = kind;
  if (isPro()) { meNow(); proSync(); }
  caTab = CA() ? 'home' : 'new'; caSeen = ''; $('ca-sheet').hidden = true; caBack = null; fillCareer(); show('career'); $('ca-body').scrollTop = 0;      // (a hidden page cannot be scrolled, so once more now that it shows)
}
function fillCareer() {
  var c = CA(), pro = isPro(), at = cursor && cursor.id, W = world(), tabs = ['home', 'squad', 'market', 'table', 'club'];
  if (!c) caTab = 'new'; else if (tabs.indexOf(caTab) < 0 || (pro && caTab === 'market')) caTab = 'home';
  ['new'].concat(tabs).forEach(function (k) { $('ca-' + k).hidden = caTab !== k; });
  if (caSeen !== caMode + caTab) { caSeen = caMode + caTab; $('ca-body').scrollTop = 0; }      // another page starts at its top, wherever the last one was left
  var over = !!c && c.phase === 'end', out = pro && !!c && !over && Career.meSlot(W, c) < 0;      // out: banned or hurt, so the match goes on without me
  $('ca-tabs').hidden = !c; $('b-ca-sim').hidden = !c || over; $('b-ca-tac').hidden = !c || over || pro; $('b-ca-me').hidden = !pro;
  $('b-ca-play').hidden = !c || (over && (c.result.sacked || (pro && c.result.retire))) || out;
  $('b-ca-sim').firstChild.textContent = out ? 'Play it without me' : 'Simulate'; $('b-ca-sim').classList.toggle('primary', out);
  if (!c) { $('ca-tabs').innerHTML = ''; $('ca-crest').innerHTML = ''; $('ca-title').textContent = pro ? 'Player career' : 'Manager career'; $('ca-sub').textContent = pro ? 'One player, one career' : 'A club of your own'; $('ca-money').textContent = ''; fillCaNew(); }
  else {
    var t = T[idx(c.club)], nx = Career.next(W, c);
    $('ca-crest').innerHTML = crest(t); $('ca-title').innerHTML = (pro ? esc(c.me.name) + ' \u00b7 ' : '') + nm(t); $('ca-sub').textContent = Career.seasonName(c.year) + ' \u00b7 ' + c.league.name + (c.year ? ' \u00b7 season ' + (c.year + 1) : ''); $('ca-money').textContent = pro ? 'Overall ' + c.me.ovr : euro(c.money);
    chips('ca-tabs', pro ? [['home', 'Home'], ['squad', 'Team'], ['table', 'Table'], ['club', 'Career']] : [['home', 'Home'], ['squad', 'Squad'], ['market', 'Transfers'], ['table', 'Table'], ['club', 'Club']], caTab, function (v) { caTab = v; fillCareer(); });
    $('b-ca-play').firstChild.textContent = over ? 'Next season' : 'Kick off v ' + T[idx(nx.home === c.club ? nx.away : nx.home)].short;
    if (caTab === 'home') fillCaHome(); else if (caTab === 'squad') fillCaSquad(); else if (caTab === 'market') fillCaMarket(); else if (caTab === 'table') fillCaTable(); else fillCaClub();
  }
  if (at && $(at) && cur === 'career' && !$(at).disabled && $(at).offsetParent !== null) restore($(at));
}
/* No career yet: a league, then a club. Each shows how good it is, what its board would want and what there is to spend. */
function fillCaNew() {
  var W = world(), pro = isPro(), me = pro ? meNow() : null, lgs = Teams.LEAGUES.filter(function (l) { return W.clubs.some(function (x) { return x.lg === l.id; }); });
  if (!lgs.some(function (l) { return l.id === caLg; })) caLg = lgs[0].id;
  $('ca-new-info').textContent = pro ? 'One player, from seventeen to the day he stops. You play only your own man: the manager picks the side and the tactics, and your team-mates play for themselves. Every match brings a mark out of ten and points to make him better; play well and bigger clubs will ask for you.'
    : 'Take charge of a real club for as many seasons as you like. Pick the eleven, buy and sell in the summer and winter windows, bring boys through from the academy, and give the board what it asks for. Players grow, grow old and retire; do well and bigger clubs will ask for you.';
  $('ca-me').hidden = !pro;
  if (pro) $('ca-me-who').textContent = me.num + ' ' + me.name + ' \u00b7 ' + POSN[me.pos] + ' \u00b7 ' + (me.foot === 'L' ? 'left' : 'right') + ' foot \u00b7 overall ' + Modes.overall(me) + (me.pts ? ' \u00b7 ' + me.pts + (me.pts === 1 ? ' point' : ' points') + ' to spend' : '') + '. Press My player to change him, then pick the club he starts at.';
  chips('ca-lg', lgs.map(function (l) { return [l.id, l.name]; }), caLg, function (v) { caLg = v; fillCareer(); });
  var list = W.clubs.filter(function (x) { return x.lg === caLg; }).sort(function (a, b) { return W.level[b.id] - W.level[a.id] || (a.name < b.name ? -1 : 1); });
  var seed = pro ? { pro: { name: me.name, line: me.pos, ovr: Modes.overall(me), num: me.num } } : undefined;
  caFill('ca-clubs', list.map(function (x) {
    var t = T[idx(x.id)], c = Career.start(W, x.id, Sim.makeRng(1), seed), b = document.createElement('button'); b.type = 'button'; b.className = 'cardrow ' + TIER[Cards.tier(Math.round(W.level[x.id]))]; b.id = 'ca-n-' + x.id;
    var aim = Career.GOAL_SHORT[c.board.goal](c.league.ids.length), gone = null;
    if (pro) { var lu = Career.lineup(W, c, x.id); W.byClub[x.id].slice(0, 11).forEach(function (pid) { if (lu.xi.indexOf(pid) < 0) gone = Career.player(W, c, pid); }); }
    b.innerHTML = '<b>' + Math.round(W.level[x.id]) + '</b><span class="nm">' + nm(t) + '</span><small>' + (pro ? (gone ? 'In for ' + esc(gone.name) + ' ' + gone.ovr : 'Aim: ' + esc(aim)) : 'Goal: ' + esc(aim)) + '</small>' + (pro ? '' : '<i>' + euro(c.money) + '</i>');
    b.onclick = function () {
      snd.ui();
      if (pro) caSheet('Sign for ' + t.name + '?', 'You start in the summer of 2026, seventeen years old' + (gone ? ', in the side in place of ' + gone.name : '') + '. ' + t.name + ' are aiming for ' + Career.GOAL_TEXT[c.board.goal](c.league.ids.length) + ' in the ' + c.league.name + '.', [],
        [{ id: 'b-ca-yes', text: 'Start', primary: true, on: function () { setCA(Career.start(W, x.id, freshRng(), seed)); caTab = 'home'; $('ca-sheet').hidden = true; caBack = null; caChanged(); focusFirst($('scr-career')); } }, { id: 'b-ca-no', text: 'Not now', on: closeCaSheet }], b.id);
      else caSheet('Take charge of ' + t.name + '?', 'You start in the summer of 2026 with ' + euro(c.money) + ' to spend and ' + W.byClub[x.id].length + ' players. The board wants ' + Career.GOAL_TEXT[c.board.goal](c.league.ids.length) + ' in the ' + c.league.name + '.', [],
        [{ id: 'b-ca-yes', text: 'Start', primary: true, on: function () { setCA(Career.start(W, x.id, freshRng())); caTab = 'home'; $('ca-sheet').hidden = true; caBack = null; caChanged(); focusFirst($('scr-career')); } }, { id: 'b-ca-no', text: 'Not now', on: closeCaSheet }], b.id);
    };
    return b;
  }));
}
function fillCaHome() {
  var c = CA(), pro = isPro(), W = world(), nx = Career.next(W, c), rows = Season.standing(c.league), at = 1, me = T[idx(c.club)], out = Career.unavailable(W, c), h, r = c.result;
  rows.forEach(function (x, k) { if (x.id === c.club) at = k + 1; }); var mine = rows[at - 1];
  if (c.phase === 'end') {
    var champ = T[idx(r.champion)], bp = r.best ? caMan(r.best) : null, bs = r.best ? c.stats[r.best] : null;
    h = '<span class="label">' + Career.seasonName(c.year) + ' \u00b7 the season is over</span><h3>' + (r.pos === 1 ? 'Champions' : ord(r.pos) + ' of ' + r.n) + '</h3>' +
      '<p>' + (r.pos === 1 ? esc(me.name) + ' win the ' + esc(c.league.name) + ' with ' + r.pts + ' points.' : esc(me.name) + ' finish ' + ord(r.pos) + ' with ' + r.pts + ' points. The title goes to ' + esc(champ.name) + '.') + '</p>' +
      (r.cup ? '<p>Continental Cup: ' + (r.cup === 'Winner' ? (pro ? 'won.' : 'you won it.') : r.cup === 'Final' ? 'beaten in the final.' : 'out at the ' + r.cup.toLowerCase() + '.') + '</p>' : '') + (pro ? '' : '<p>Prize money: ' + euro(r.prize) + '.</p>') +
      (r.scorer ? '<p>League top scorer: ' + esc(r.scorer.name) + ' (' + esc(T[idx(r.scorer.id)].short) + '), ' + r.scorer.goals + ' goals.</p>' : '') +
      (pro ? '<p id="ca-my-season">Your season: ' + proLine(r.me) + '.</p>' + (r.retire ? '<p id="ca-retire">At thirty-eight you have played your last season. ' + proTotals(Career.myTotals(W, c)) + '</p>' : '')
        : bp && bs ? '<p>Your player of the season: ' + esc(bp.name) + ', ' + bs[1] + (bs[1] === 1 ? ' goal' : ' goals') + ' and ' + bs[2] + (bs[2] === 1 ? ' assist' : ' assists') + ' in ' + bs[0] + ' matches.</p>' : '');
  } else {
    var opp = T[idx(nx.home === c.club ? nx.away : nx.home)], home = nx.home === c.club, miss = pro ? out.filter(function (o) { return o.id === 'me'; })[0] : null;
    h = '<span class="label">' + esc(nx.kind === 'cup' ? 'Continental Cup' : c.league.name) + ' \u00b7 ' + esc(nx.stage) + '</span><h3>' + (home ? nm(me) + ' v ' + nm(opp) : nm(opp) + ' v ' + nm(me)) + '</h3>' +
      '<p>' + (home ? 'At home. ' : 'Away. ') + esc(opp.name) + ' are rated ' + Math.round(Career.level(W, c, opp.id)) + ' to your ' + (pro ? 'side\'s ' : '') + Math.round(Career.level(W, c, c.club)) + '.' + (nx.knockout ? ' One match: level after ninety minutes means extra time, then penalties.' : '') + '</p>' +
      '<p>' + (mine.p ? (pro ? esc(me.name) + ' are ' : 'You are ') + ord(at) + ' of ' + rows.length + ' in the league with ' + mine.pts + (mine.pts === 1 ? ' point' : ' points') + ' from ' + mine.p + (mine.p === 1 ? ' match.' : ' matches.') : 'Nobody has played yet.') + '</p>' +
      (miss ? '<p id="ca-out">You are ' + (miss.why === 'ban' ? 'suspended' : 'hurt') + ' and miss ' + (miss.matches > 1 ? 'the next ' + miss.matches + ' matches' : 'this match') + '. It is played without you.</p>' : '');
  }
  $('ca-next').innerHTML = h;
  if (pro) {
    var man = caMan('me'), s = Career.mySeason(W, c), pts = st.me ? st.me.pts : 0;
    $('ca-board').innerHTML = '<span class="label">You</span><p id="ca-me-line">' + esc(man.name) + ', ' + man.age + ' \u00b7 ' + POSN[man.line] + ' \u00b7 overall ' + man.ovr + ' \u00b7 worth ' + euro(man.value) + '</p>' +
      '<div class="meter" role="img" aria-label="Your average mark this season: ' + (s.rating ? s.rating.toFixed(1) : 'none yet') + ' of 10"><u style="--v:' + Math.round(s.rating * 10) + '%"></u></div>' +
      '<p id="ca-me-season">' + (s.apps ? 'This season: ' + proLine(s) + '.' : 'You have not played yet this season.') + '</p>' +
      '<p id="ca-me-pts">' + (pts ? pts + (pts === 1 ? ' point' : ' points') + ' to spend on your player: press My player.' : 'Points for your player come from the matches you play yourself.') + '</p>';
  } else {
    var conf = c.board.conf, mood = conf >= 75 ? 'delighted' : conf >= 55 ? 'content' : conf >= 35 ? 'uneasy' : conf >= 20 ? 'worried' : 'losing patience';
    $('ca-board').innerHTML = '<span class="label">The board</span><p>' + (c.phase === 'end' ? (r.sacked ? 'It wanted ' : r.met ? 'It asked for ' : 'It wanted ') + esc(Career.GOAL_TEXT[r.goal](r.n)) + (r.sacked ? ' and has let you go.' : r.met ? ' and got it.' : ' and did not get it.') : 'Wants ' + esc(Career.GOAL_TEXT[c.board.goal](c.league.ids.length)) + '. It is ' + mood + '.') + '</p>' +
      '<div class="meter" role="img" aria-label="The board\'s confidence in you: ' + conf + ' of 100"><u style="--v:' + conf + '%"></u></div>' +
      '<p id="ca-win-home">' + esc(c.window ? 'The ' + c.window + ' transfer window is open until your ' + (c.phase === 'pre' ? 'first' : 'next') + ' match.' : winNote(c)) + '</p>' +
      (out.length ? '<p id="ca-out">Out: ' + out.map(function (o) { return esc(caMan(o.id).name) + ' (' + (o.why === 'ban' ? 'suspended' : o.why === 'hurt' ? 'hurt' : 'out') + ', ' + o.matches + (o.matches > 1 ? ' matches' : ' match') + ')'; }).join(', ') + '.</p>' : '');
  }
  var ob = $('ca-offers'), offers = c.phase === 'end' ? r.offers : [];
  ob.hidden = !offers.length && !(c.phase === 'end' && r.sacked);
  if (!ob.hidden) {
    ob.innerHTML = '<span class="label">' + (pro ? 'Offers' : r.sacked ? 'A new job' : 'Job offers') + '</span><p>' + (pro ? 'These clubs want to sign you. Take one, or stay at ' + esc(me.name) + ' and press Next season.' : r.sacked ? 'These clubs would have you. Pick one to carry on.' : 'These clubs have asked for you. Take one, or stay and press Next season.') + '</p><div class="calist" id="ca-offer-list"></div>';
    caFill('ca-offer-list', offers.map(function (id) {
      var t = T[idx(id)], b = document.createElement('button'); b.type = 'button'; b.className = 'cardrow ' + TIER[Cards.tier(Math.round(Career.level(W, c, id)))]; b.id = 'ca-o-' + id;
      b.innerHTML = '<b>' + Math.round(Career.level(W, c, id)) + '</b><span class="nm">' + nm(t) + '</span><small>' + esc(Career.leagueOf(W, c, id).name) + '</small>' + (pro ? '' : '<i>' + euro(Career.budget(W, id)) + '</i>');
      b.onclick = function () {
        snd.ui();
        if (pro) caSheet('Sign for ' + t.name + '?', 'You leave ' + me.name + ' and play for ' + t.name + ' from next season, in the ' + Career.leagueOf(W, c, id).name + '.', [], [{ id: 'b-ca-yes', text: 'Sign', primary: true, on: function () { caNewSeason(id); } }, { id: 'b-ca-no', text: 'Not now', on: closeCaSheet }], b.id);
        else caSheet('Take the job at ' + t.name + '?', 'You leave ' + me.name + ' and its money behind, and start next season with ' + t.name + '\'s squad and ' + euro(Career.budget(W, id)) + '.', [],
          [{ id: 'b-ca-yes', text: 'Take the job', primary: true, on: function () { caNewSeason(id); } }, { id: 'b-ca-no', text: 'Not now', on: closeCaSheet }], b.id);
      };
      return b;
    }));
  }
  $('ca-news').innerHTML = '<span class="label">News</span>' + (c.news.length ? c.news.slice(0, 7).map(function (n) { return '<p>' + esc(n.text) + '</p>'; }).join('') : '<p>Nothing yet.</p>');
}
function caStatus(p, lu, out) { var c = CA(), o = out[p.id]; return o ? (o.why === 'ban' ? 'suspended' : o.why === 'hurt' ? 'hurt' : 'out') + ' ' + o.matches : (isPro() ? lu.xi : c.squad.xi).indexOf(p.id) >= 0 ? 'eleven' : lu.bench.indexOf(p.id) >= 0 ? 'bench' : 'reserve'; }
function fillCaSquad() {
  var c = CA(), pro = isPro(), W = world(), lu = Career.lineup(W, c, c.club), form = Sim.FORMATIONS[pro ? lu.formation : c.squad.formation], xi = pro ? lu.xi : c.squad.xi, rows = { FWD: [], MID: [], DEF: [], GK: [] }, out = {}, order = { GK: 0, DEF: 1, MID: 2, FWD: 3 };
  Career.unavailable(W, c).forEach(function (o) { out[o.id] = o; });
  form.forEach(function (f, k) { rows[f[0]].push(k); });
  $('ca-rows').innerHTML = ['FWD', 'MID', 'DEF', 'GK'].map(function (role) {
    return '<div class="line">' + rows[role].sort(function (a, b) { return form[a][2] - form[b][2]; }).map(function (k) {
      var p = caMan(xi[k]), o = out[p.id], stand = o ? caMan(lu.xi[k]) : null, oop = p.line !== role;
      return '<button type="button" class="slot ' + TIER[Cards.tier(p.ovr)] + (p.me ? ' me' : o ? ' outm' : oop ? ' oop' : '') + '" id="ca-s-' + k + '" data-k="' + k + '"><b>' + (p.est ? '~' : '') + p.ovr + '</b><span class="nm">' + esc(p.name) + '</span><small>' +
        esc(p.me ? 'You \u00b7 ' + p.age : o ? (o.why === 'ban' ? 'Suspended: ' : 'Hurt: ') + stand.name + ' plays' : p.pos + ' \u00b7 ' + p.age + (oop ? ' \u00b7 out of position' : '')) + '</small></button>';
    }).join('') + '</div>';
  }).join('');
  [].forEach.call($('ca-rows').querySelectorAll('.slot'), function (b) { b.onclick = function () { snd.ui(); var k = +b.getAttribute('data-k'); if (pro) openCaInfo(caMan(xi[k]), b.id); else openCaSlot(k); }; });
  $('ca-shape').hidden = pro; $('ca-best-row').hidden = pro;
  if (!pro) chips('ca-form', Object.keys(Sim.FORMATIONS).map(function (f) { return [f, f]; }), c.squad.formation, function (f) { Career.setFormation(W, c, f); fillCareer(); });
  caFill('ca-bench', lu.bench.map(function (pid, i) { return caRow(caMan(pid), { id: 'ca-b-' + i, on: function (p) { if (pro) openCaInfo(p, 'ca-b-' + i); else openCaBench(i); } }); }), 'Nobody is left for the bench.');
  var sq = Career.squad(W, c, c.club).map(caMan).sort(function (a, b) { return order[a.line] - order[b.line] || b.ovr - a.ovr || (a.id < b.id ? -1 : 1); });
  $('ca-all-label').textContent = 'Everybody \u00b7 ' + sq.length + ' players';
  caFill('ca-all', sq.map(function (p) {
    var s = c.stats[p.id], st2 = caStatus(p, lu, out);
    return caRow(p, { id: 'ca-p-' + pidKey(p.id), small: (p.me ? 'You \u00b7 ' : '') + caLine(p) + ' \u00b7 ' + st2 + (s && s[0] ? ' \u00b7 ' + s[0] + (s[0] === 1 ? ' match' : ' matches') + (s[1] ? ', ' + s[1] + (s[1] === 1 ? ' goal' : ' goals') : '') : ''), right: euro(p.value), cls: p.me ? 'me' : out[p.id] ? 'outm' : '', on: pro ? function (q) { openCaInfo(q, 'ca-p-' + pidKey(q.id)); } : openCaPlayer });
  }));
  $('ca-squad-note').textContent = pro ? 'The manager picks the side; you are in it unless you are suspended or hurt. Pick a man to read about him. ~ marks an overall that is an estimate.'
    : 'Pick a place in the eleven or on the bench to change who is there; pick a man in the list for everything else about him. ~ marks an overall that is an estimate.';
}
/* A player's career: one of the men I play with, to read about. */
function openCaInfo(p, back) { caSheet(p.name, p.me ? 'This is you. ' + caAbout(p) : caAbout(p), [], [{ id: 'b-ca-no', text: 'Close', primary: true, on: closeCaSheet }], back); }
/* My numbers in a line: "12 matches, 5 goals, 3 assists, average mark 7.1". */
function proLine(s) { return s.apps + (s.apps === 1 ? ' match, ' : ' matches, ') + s.goals + (s.goals === 1 ? ' goal, ' : ' goals, ') + s.assists + (s.assists === 1 ? ' assist' : ' assists') + (s.rating ? ', average mark ' + s.rating.toFixed(1) : ''); }
function proTotals(t) { return (t.seasons === 1 ? 'One season' : t.seasons + ' seasons') + ': ' + t.apps + (t.apps === 1 ? ' match, ' : ' matches, ') + t.goals + (t.goals === 1 ? ' goal, ' : ' goals, ') + t.assists + (t.assists === 1 ? ' assist, ' : ' assists, ') + (t.trophies ? t.trophies + (t.trophies === 1 ? ' trophy.' : ' trophies.') : 'no trophies yet.'); }
/* Who can go in a place of the eleven: keepers for the goal, everybody else for the rest; men of that line first, then the best. */
function openCaSlot(k) {
  var c = CA(), W = world(), role = Sim.FORMATIONS[c.squad.formation][k][0], lu = Career.lineup(W, c, c.club), out = {};
  Career.unavailable(W, c).forEach(function (o) { out[o.id] = o; });
  var list = Career.squad(W, c, c.club).map(caMan).filter(function (p) { return (p.line === 'GK') === (k === 0) && !out[p.id]; }).sort(function (a, b) { return (a.line === role ? 0 : 1) - (b.line === role ? 0 : 1) || b.ovr - a.ovr || (a.id < b.id ? -1 : 1); });
  caSheet('Pick ' + PICK[role], '', list.map(function (p) {
    var here = c.squad.xi[k] === p.id, inXI = c.squad.xi.indexOf(p.id) >= 0;
    return caRow(p, { small: caLine(p) + ' \u00b7 ' + caStatus(p, lu, out), right: here ? 'Here now' : inXI ? 'Swap' : '', on: function () { Career.setSlot(W, c, k, p.id); save(); closeCaSheet(); fillCareer(); } });
  }), [], 'ca-s-' + k);
}
/* A seat on the bench: anybody who is not in the eleven. */
function openCaBench(i) {
  var c = CA(), W = world(), lu = Career.lineup(W, c, c.club), out = {};
  Career.unavailable(W, c).forEach(function (o) { out[o.id] = o; });
  var list = Career.squad(W, c, c.club).map(caMan).filter(function (p) { return lu.xi.indexOf(p.id) < 0 && !out[p.id]; }).sort(function (a, b) { return b.ovr - a.ovr || (a.id < b.id ? -1 : 1); });
  caSheet('Pick a substitute', 'A keeper is always kept on the bench.', list.map(function (p) {
    var at = lu.bench.indexOf(p.id);
    return caRow(p, { small: caLine(p) + ' \u00b7 ' + (at >= 0 ? 'bench' : 'reserve'), right: at === i ? 'Here now' : at >= 0 ? 'Swap' : '', on: function () {
      var seats = lu.bench.slice(); if (at >= 0) seats[at] = seats[i]; seats[i] = p.id;
      c.squad.bench.slice().forEach(function (q) { Career.setBench(W, c, q, false); }); seats.forEach(function (q) { Career.setBench(W, c, q, true); });
      save(); closeCaSheet(); fillCareer();
    } });
  }), [], 'ca-b-' + i);
}
function caAbout(p) { var s = CA().stats[p.id]; return caLine(p).replace(p.nat || '\u0000', People.country(p.nat) || p.nat) + ' \u00b7 overall ' + (p.est ? '~' : '') + p.ovr + (p.pot > p.ovr ? ' (may reach ' + p.pot + ')' : '') + ' \u00b7 worth ' + euro(p.value) + (p.made ? ' \u00b7 an invented player' : '') + '.' + (s && s[0] ? ' This season: ' + s[0] + (s[0] === 1 ? ' match, ' : ' matches, ') + s[1] + (s[1] === 1 ? ' goal, ' : ' goals, ') + s[2] + (s[2] === 1 ? ' assist' : ' assists') + (s[3] ? ', ' + s[3] + (s[3] === 1 ? ' yellow card' : ' yellow cards') : '') + (s[4] ? ', ' + s[4] + (s[4] === 1 ? ' red card' : ' red cards') : '') + '.' : ''); }
/* One of my own men: what there is to know about him, and selling him or letting him go while a window is open. */
function openCaPlayer(p) {
  var c = CA(), W = world(), b = Career.bid(W, c, p.id), why = Career.canSell(W, c, p.id), whyFree = Career.canSell(W, c, p.id, true), back = 'ca-p-' + pidKey(p.id);
  var done = function (head, sub) { save(); $('ca-sheet').hidden = true; caBack = null; fillCareer(); focusFirst($('scr-career')); toast(head, sub); };
  caSheet(p.name, caAbout(p) + ' ' + (why === '' ? '' : why === 'bid' ? CA_NO.bid + ' You can let him go for nothing.' : CA_NO[why]), [], [
    { id: 'b-ca-sell', text: b ? 'Sell to ' + T[idx(b.club)].name + ' for ' + euro(b.amount) : 'Sell', off: why !== '', on: function () { if (Career.sell(W, c, p.id)) done(p.name + ' sold', euro(b.amount) + ' from ' + T[idx(b.club)].name); } },
    { id: 'b-ca-release', text: 'Let him go', off: whyFree !== '', on: function () { if (Career.release(W, c, p.id)) done(p.name + ' has left', 'He is a free agent now'); } },
    { id: 'b-ca-no', text: 'Close', on: closeCaSheet }], back);
}
/* A man at another club, or without one: what he costs and whether I can sign him. */
function openCaTarget(x) {
  var c = CA(), W = world(), why = Career.canBuy(W, c, x.id), p = caMan(x.id), back = 'ca-m-' + pidKey(x.id);
  caSheet(p.name, (p.club === 'free' ? 'Without a club. ' : T[idx(p.club)].name + '. ') + caAbout(p).replace(/ This season:.*$/, '') + (p.club === 'free' ? ' He would cost nothing.' : ' His club asks ' + euro(x.price) + '.') + (why ? ' ' + CA_NO[why] : ''), [], [
    { id: 'b-ca-sign', text: x.price ? 'Sign for ' + euro(x.price) : 'Sign him', primary: true, off: why !== '', on: function () { if (Career.buy(W, c, x.id)) { save(); $('ca-sheet').hidden = true; caBack = null; fillCareer(); focusFirst($('scr-career')); toast(p.name + ' has signed', x.price ? euro(x.price) + ' to ' + T[idx(p.club)].name : 'A free agent'); } } },
    { id: 'b-ca-no', text: 'Close', on: closeCaSheet }], back);
}
function fillCaMarket() {
  var c = CA(), W = world(), n = Career.squad(W, c, c.club).length;
  $('ca-win').textContent = (c.window ? 'The ' + c.window + ' window is open.' : winNote(c) + ' You can look, but not deal.') + ' You have ' + euro(c.money) + ' and ' + n + ' of ' + Career.MAX_SQUAD + ' players. To sell, pick a man on the Squad page.';
  chips('ca-f-line', [['', 'All'], ['GK', 'Keepers'], ['DEF', 'Defenders'], ['MID', 'Midfielders'], ['FWD', 'Forwards']], caF.line, function (v) { caF.line = v; fillCareer(); });
  chips('ca-f-sort', [['ovr', 'Best'], ['pot', 'Most promising'], ['price', 'Cheapest'], ['age', 'Youngest']], caF.sort, function (v) { caF.sort = v; fillCareer(); });
  chips('ca-f-show', [['all', 'Everybody'], ['can', 'I can sign'], ['free', 'Free agents']], caF.show, function (v) { caF.show = v; fillCareer(); });
  var list = Career.market(W, c, { line: caF.line || undefined, sort: caF.sort, free: caF.show === 'free', limit: caF.show === 'can' ? 5000 : 40 });
  if (caF.show === 'can') list = list.filter(function (x) { return Career.canBuy(W, c, x.id) === ''; }).slice(0, 40);
  caFill('ca-list', list.map(function (x) {
    return caRow(x, { id: 'ca-m-' + pidKey(x.id), small: caLine(x) + ' \u00b7 ' + (x.club === 'free' ? 'no club' : T[idx(x.club)].short) + (x.pot > x.ovr ? ' \u00b7 may reach ' + x.pot : ''), right: x.price ? euro(x.price) : 'Free', cls: Career.canBuy(W, c, x.id) === '' ? '' : 'dim', on: openCaTarget });
  }), caF.show === 'can' ? (c.window ? 'Nobody you can sign fits that.' : 'Nobody can be signed while the window is shut.') : 'Nobody fits that.');
}
function fillCaTable() {
  var c = CA(), lg = c.league, cup = c.cup, left = '', right = '', r = lg.round, over = lg.done;
  if (!cup) caKind = 'league';
  chips('ca-t-kind', cup ? [['league', lg.name], ['cup', 'Continental Cup']] : [['league', lg.name]], caKind, function (v) { caKind = v; fillCareer(); });
  if (caKind === 'league') {
    var rows = Season.standing(lg);
    left = '<div>' + rowsHtml(rows, lg, { full: true, q: Career.goalPlace(c.board.goal, rows.length) }) + '</div>';
    if (!over) right += boxHtml('Matchday ' + (r + 1), lg.rounds[r].map(function (f) { return fxHtml(lg, lg.ids[f[0]], lg.ids[f[1]], null); }).join(''));
    if (r > 0) right += boxHtml(over ? 'Last matchday' : 'Matchday ' + r + ' results', lg.rounds[r - 1].map(function (f, k) { return fxHtml(lg, lg.ids[f[0]], lg.ids[f[1]], lg.res[r - 1][k]); }).join(''));
    right += scorersHtml(lg);
  } else if (cup.stage === 'groups') {
    var gi = Season.myGroup(cup), g = cup.groups[gi], fx = '';
    g.rounds.forEach(function (rd, ri) { fx += '<span class="fxday">Matchday ' + (ri + 1) + '</span>' + rd.map(function (f, k) { return fxHtml(cup, g.ids[f[0]], g.ids[f[1]], g.res[ri][k]); }).join(''); });
    left = '<div class="groups">' + cup.groups.map(function (x, k) { return rowsHtml(Season.standing(cup, k), cup, { cap: 'Group ' + 'ABCDEFGH'.charAt(k), q: 2 }); }).join('') + '</div>';
    right = boxHtml('Group ' + 'ABCDEFGH'.charAt(gi) + ' fixtures', fx) + scorersHtml(cup);
  } else {
    left = '<div class="bracket four">' + cup.ko.map(function (round, k) { return '<div class="round"><span class="label">' + Season.KO[k] + '</span>' + round.map(function (t) { return '<div class="tie' + (t.a === cup.me || t.b === cup.me ? ' mine' : '') + '">' + koSide(t, t.a) + koSide(t, t.b) + '</div>'; }).join('') + '</div>'; }).join('') + '</div>';
    right = scorersHtml(cup);
  }
  $('ca-t-body').innerHTML = left + '<div class="cpside">' + right + '</div>'; $('ca-t-body').classList.toggle('wide', caKind === 'cup' && cup.stage !== 'groups');
}
function fillCaClub() {
  var c = CA(), pro = isPro(), W = world(), h = '', mine = Object.keys(c.stats).map(function (pid) { return { p: caMan(pid), s: c.stats[pid] }; }).filter(function (x) { return x.p && x.p.club === c.club && x.s[0] > 0; }).sort(function (a, b) { return b.s[1] - a.s[1] || b.s[2] - a.s[2] || b.s[0] - a.s[0]; });
  var cups = c.trophies.length ? '<p id="ca-trophies">' + c.trophies.map(function (t) { return esc(t.name) + ' ' + Career.seasonName(t.year); }).join(' \u00b7 ') + '</p>' : '';
  if (pro) { var man = caMan('me'); h += '<div class="cpbox"><span class="label">You</span><p id="ca-me-all">' + esc(man.name) + ', ' + man.age + ' \u00b7 ' + POSN[man.line] + ' \u00b7 overall ' + man.ovr + '. ' + proTotals(Career.myTotals(W, c)) + '</p>' + cups + '</div>'; }
  else h += '<div class="cpbox"><span class="label">You</span><p>Your name as a manager stands at ' + c.rep + ' of 99. ' + (c.history.length ? c.history.length + (c.history.length === 1 ? ' season' : ' seasons') + ' behind you' : 'This is your first season') + ', ' + (c.trophies.length ? c.trophies.length + (c.trophies.length === 1 ? ' trophy.' : ' trophies.') : 'no trophies yet.') + '</p>' + cups + '</div>';
  if (c.history.length) h += '<table class="lgt" id="ca-history"><caption>Seasons</caption><thead><tr><th class="n">Season</th><th class="n">Club</th><th>Place</th>' + (pro ? '<th class="n x">Cup</th><th>Played</th><th>Goals</th><th class="x">Assists</th><th>Mark</th>' : '<th>Pts</th><th class="n x">Cup</th><th class="n">Board</th>') + '</tr></thead><tbody>' + c.history.slice().reverse().map(function (x) {
    var m = x.me || [0, 0, 0, 0, 0];
    return '<tr><td class="n">' + Career.seasonName(x.year) + '</td><td class="n"><div>' + crest(T[idx(x.club)]) + '<span>' + nm(T[idx(x.club)]) + '</span></div></td><td>' + x.pos + ' of ' + x.n + '</td>' +
      (pro ? '<td class="n x">' + esc(x.cup || '-') + '</td><td>' + m[0] + '</td><td class="pts">' + m[1] + '</td><td class="x">' + m[2] + '</td><td>' + (m[3] ? m[3].toFixed(1) : '-') + '</td>' : '<td class="pts">' + x.pts + '</td><td class="n x">' + esc(x.cup || '-') + '</td><td class="n">' + (x.sacked ? 'Sacked' : x.met ? 'Pleased' : 'Wanted more') + '</td>') + '</tr>'; }).join('') + '</tbody></table>';
  h += boxHtml(pro ? 'The side this season' : 'This season', mine.slice(0, 8).map(function (x) { return '<div class="scr"><span></span><span>' + esc(x.p.name) + '</span><em>' + x.s[0] + (x.s[0] === 1 ? ' match' : ' matches') + (x.s[2] ? ', ' + x.s[2] + (x.s[2] === 1 ? ' assist' : ' assists') : '') + '</em><b>' + x.s[1] + '</b></div>'; }).join('') || '<p>No matches played yet.</p>');
  h += pro ? '<p class="fine">You play only your own player. A match you play yourself brings a mark out of ten and points for My player; one you leave to the game brings a mark only. Clubs ask for you at the end of each season, by your overall and your marks, and at thirty-eight you stop. Ages and squads are as of ' + People.asOf + '; the men outside each club\'s eleven and bench have estimated overalls (~), and the youngsters who replace retired players are invented.</p>'
    : '<p class="fine">Ages and squads are as of ' + People.asOf + '. The men outside each club\'s eleven and bench have estimated overalls (~). Academy boys and the youngsters who replace retired players are invented. There is no lower division: in a full league, finishing in the bottom three costs you the job instead.</p>';
  $('ca-c-body').innerHTML = h;
  var S = st.settings;      // the same two settings as on the Quick match page: they hold for every match I play
  chips('ca-o-diff', [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard'], ['legend', 'Legend']], S.difficulty, function (v) { S.difficulty = v; fillCareer(); });
  chips('ca-o-half', [[120, '2 min'], [180, '3 min'], [300, '5 min']], S.half, function (v) { S.half = v; fillCareer(); });
}
function caNewSeason(to) { if (Career.newSeason(world(), CA(), freshRng(), to || undefined)) { caTab = 'home'; $('ca-sheet').hidden = true; caBack = null; caChanged(); focusFirst($('scr-career')); } }
function caPlay() {
  var c = CA(), W = world(), nx, k; if (!c) return;
  if (c.phase === 'end') { if (!c.result.sacked && !(isPro() && c.result.retire)) caNewSeason(null); return; }
  nx = Career.next(W, c); if (!nx) return;
  if (isPro()) { proSync(); k = Career.meSlot(W, c); if (k < 1) { caSim(); return; } }      // banned or hurt: the match is played without me
  startMatch({ home: idx(nx.home), away: idx(nx.away), human: nx.home === c.club ? 0 : 1, knockout: nx.knockout, career: true, lock: isPro() ? k : 0 });
}
/* Have my own match worked out like the others. */
function caSim() {
  var c = CA(), W = world(); if (!c || c.phase === 'end') return;
  var was = c.rate ? c.rate.slice() : null, res = Career.advance(W, c, null, careerSim, freshRng()); save();
  var mark = was && c.rate && c.rate[1] > was[1] ? Math.round((c.rate[0] - was[0]) * 10) / 10 : 0;
  if (res) toast(T[idx(res.home)].short + ' ' + res.score[0] + ' - ' + res.score[1] + ' ' + T[idx(res.away)].short + (res.pens ? ' (' + res.pens[0] + '-' + res.pens[1] + ' on penalties)' : ''), res.stage + (mark ? ' \u00b7 your mark ' + mark.toFixed(1) : ''));
  fillCareer(); if (CA().phase === 'end') focusFirst($('scr-career'));
}
/* A match of the career that I played myself, written into its records: the score, who scored and made goals, who played, the cards and the men hurt. */
function caRecord(m) {
  var c = CA(), pro = isPro(), side = m.human, ids = [m.teams[0].data.id, m.teams[1].data.id], rng = freshRng(), best = m.motm();
  var mine = { score: [m.teams[0].score, m.teams[1].score], pens: m.pens || null,
    goals: m.goals.filter(function (g) { return !g.og; }).map(function (g) { return { id: ids[g.team], name: g.name, pid: g.pid, assist: g.assistPid }; }),
    played: (side === 0 ? m.o.home : m.o.away).players.map(function (p) { return p.pid; }).concat(m.book.subs.filter(function (s) { return s.team === side; }).map(function (s) { return s.on; })),
    cards: m.book.cards.filter(function (k) { return k.team === side; }).map(function (k) { return { pid: k.pid, red: k.red }; }),
    hurt: m.book.hurt.filter(function (h) { return h.team === side; }).map(function (h) { return { pid: h.pid, matches: Career.layOff(h.pid, rng) }; }), motm: best && best.team === side ? best.pid : null };
  if (pro && lastOpts && lastOpts.mark) mine.rating = lastOpts.mark.rating;
  Career.advance(world(), c, mine, careerSim, rng); save();
}
function caEnd() {
  caSheet('End this career?', isPro() ? 'Everything about it is forgotten: the seasons, the matches and the trophies. Your player himself stays as he is, and the rest of the game is untouched.' : 'Everything about it is forgotten: the seasons, the squad and the money. The rest of the game is untouched.', [],
    [{ id: 'b-ca-yes', text: 'End it', on: function () { setCA(null); $('ca-sheet').hidden = true; caBack = null; caChanged(); focusFirst($('scr-career')); } }, { id: 'b-ca-no', text: 'Keep it', primary: true, on: closeCaSheet }], 'b-ca-end');
}

/* ------------------------------------------------------------------ training and a player of my own (modes.js has the rules) */
var drill = null, drillKick = 0, POSN = { DEF: 'Defender', MID: 'Midfielder', FWD: 'Forward' };
function openTrain() {
  var s = st.settings, b = st.best;
  $('tr-who').textContent = 'You are ' + T[s.team].name + ' against ' + T[s.opp].name + '. To practise with other sides, pick them on the Quick match screen first.';
  $('tr-fk-best').textContent = b.fk > 0 ? 'Best: ' + b.fk + ' of 10' : 'Not tried yet';
  $('tr-pens-best').textContent = b.pensP > 0 ? 'Won ' + b.pensW + ' of ' + b.pensP + (b.pensP > 1 ? ' shoot-outs' : ' shoot-out') : 'Not tried yet';
  show('train');
}
function endDrill() {
  var d = drill, was = st.best.fk || 0; drill = null; if (d.scored > was) st.best.fk = d.scored; save(); paused = true; hush();
  $('dr-title').textContent = d.scored + ' of ' + d.n;
  $('dr-dots').innerHTML = d.results.map(function (r) { return '<i class="' + (r === 'goal' ? 'g' : r === 'saved' ? 's' : '') + '" title="' + (r === 'goal' ? 'Scored' : r === 'saved' ? 'Saved' : 'Missed') + '"></i>'; }).join('');
  var pay = clubPay(Cards.drillReward(d.scored));
  $('dr-note').textContent = (d.scored > was ? 'A new best. ' : 'Your best is ' + was + '. ') + 'Green went in, amber was saved, the rest missed.' + (pay ? ' +' + pay + ' coins for My squad.' : '');
  $('banner').classList.remove('on'); show('drill');
}
function meNow() { if (!st.me) { st.me = Modes.newPlayer(); st.me.team = T[st.settings.team].id; st.me.swap = meSlot(st.me); } return st.me; }
/* The place in the eleven that suits where he plays: the last one in his line. */
function meSlot(me) { var t = T[idx(me.team)] || T[st.settings.team], f = Sim.FORMATIONS[t.formation] || [], k, best = 9; for (k = 1; k < f.length; k++) if (f[k][0] === me.pos) best = k; return best; }
function openMe() { var me = meNow(); if (!has(me.team)) { me.team = T[st.settings.team].id; me.swap = meSlot(me); } fillMe(); show('me'); }
function fillMe() {
  var me = meNow(), t = T[idx(me.team)], cur2 = T[st.settings.team], men = Teams.withNames(t, st.squads[t.id]).players, f = Sim.FORMATIONS[t.formation] || [], at = cursor && cursor.id, K = Modes.KEYS;
  $('mp-club').textContent = 'My player \u00b7 ' + t.name;
  $('mp-card').innerHTML = '<span class="ov">' + Modes.overall(me) + '</span><canvas id="mp-kit" width="172" height="292"></canvas><span class="ps">' + POSN[me.pos] + ' \u00b7 ' + (me.foot === 'L' ? 'left' : 'right') + ' foot \u00b7 skills ' + '\u2605\u2605\u2605\u2605\u2605'.slice(0, Modes.stars(me)) + '</span><span class="nm"' + (trText(me.name) ? ' lang="tr"' : '') + '>' + me.num + ' ' + esc(me.name) + '</span><div class="six">' +
    K.map(function (k) { return '<span title="' + Modes.NAMES[k] + '"><b>' + me.a[k] + '</b>' + k.toUpperCase() + '</span>'; }).join('') + '</div>';
  drawMan($('mp-kit'), t.kit, Renderer.SKIN[me.skin], Renderer.HAIR[me.hair], Renderer.BOOT_PICK[me.boots]);
  if (document.activeElement !== $('mp-name')) $('mp-name').value = me.name;
  $('mp-num').textContent = String(me.num);
  swatches('mp-skin', Renderer.SKIN, me.skin, 'Skin tone', function (i) { me.skin = i; fillMe(); }); swatches('mp-hair', Renderer.HAIR, me.hair, 'Hair colour', function (i) { me.hair = i; fillMe(); }); swatches('mp-boots', Renderer.BOOT_PICK, me.boots, 'Boots', function (i) { me.boots = i; fillMe(); });
  chips('mp-pos', [['DEF', 'Defender'], ['MID', 'Midfielder'], ['FWD', 'Forward']], me.pos, function (v) { me.pos = v; me.swap = meSlot(me); fillMe(); });
  chips('mp-foot', [['R', 'Right'], ['L', 'Left']], me.foot, function (v) { me.foot = v; fillMe(); });
  var on = [[true, 'Yes, for ' + t.short], [false, 'No']]; if (cur2.id !== me.team) on.push(['move', 'Move him to ' + cur2.short]);
  chips('mp-on', on, me.on, function (v) { if (v === 'move') { me.team = cur2.id; me.on = true; me.swap = meSlot(me); } else me.on = v; fillMe(); });
  $('mp-swap').innerHTML = men[me.swap].num + ' ' + esc(men[me.swap].name) + '<i> \u00b7 ' + (ROLE[f[me.swap] ? f[me.swap][0] : 'MID'] || '') + '</i>';
  $('mp-attrs').innerHTML = '<span class="left">' + me.pts + (me.pts === 1 ? ' point' : ' points') + ' to spend</span>' + K.map(function (k) {
    return '<span>' + Modes.NAMES[k] + '</span><button type="button" class="pm" id="mp-' + k + '-dn" aria-label="Less ' + Modes.NAMES[k] + '"' + (me.a[k] <= Modes.START ? ' disabled' : '') + '>\u2212</button><div class="bar"><i style="width:' + Math.round((me.a[k] - 40) / 55 * 100) + '%"></i></div><span class="v">' + me.a[k] +
      '</span><button type="button" class="pm" id="mp-' + k + '-up" aria-label="More ' + Modes.NAMES[k] + '"' + (me.pts < 1 || me.a[k] >= Modes.TOP ? ' disabled' : '') + '>+</button>'; }).join('') + '<span class="hint">Dribbling also gives the stars for skill moves: three at 76, four at 83, five at 88.</span>';
  K.forEach(function (k) { [['dn', -1], ['up', 1]].forEach(function (w) { $('mp-' + k + '-' + w[0]).onclick = function () { if (Modes.spend(me, k, w[1])) { snd.ui(); save(); fillMe(); } }; }); });
  if (at && $(at) && cur === 'me' && !$(at).disabled) restore($(at));
  $('mp-note').textContent = 'He gets better by playing: a point for every match, one a goal, one an assist, one for man of the match. ' + (me.played ? 'So far: ' + me.played + (me.played === 1 ? ' match, ' : ' matches, ') + me.goals + (me.goals === 1 ? ' goal, ' : ' goals, ') + me.assists + (me.assists === 1 ? ' assist.' : ' assists.') : 'He has not played yet.') + (st.pro ? ' In your player career he plays for ' + T[idx(st.pro.club)].name + ', whatever is chosen above.' : '');
}

/* ------------------------------------------------------------------ my squad
   The cards I hold, the eleven picked from them, the packs that coins buy. The squad is a side in the list like any other (id 'mine'),
   made again whenever the club changes. */
var POOL = Cards.pool(T, Sim.FORMATIONS), clubMade = false, packRng = null, clubTab = 'eleven', sheetBack = null, TIER = ['t0', 't1', 't2', 't3'], PICK = { GK: 'the keeper', DEF: 'a defender', MID: 'a midfielder', FWD: 'a forward' };
Teams.LEAGUES.push({ id: 'my', name: 'My squad' });
/* Is this text to be treated as Turkish (for capitals, and for how the crowd says it)? Yes if it has Turkish letters, or the device is set to Turkish. */
var TR_DEVICE = /^tr\b/i.test(String(navigator.language || ''));
function trText(s) { return TR_DEVICE || /[çğıöşüÇĞİÖŞÜ]/.test(String(s || '')); }
function coinsText(n) { return n.toLocaleString('en-US') + (n === 1 ? ' coin' : ' coins'); }
function clubSync() { var t = Cards.team(st.club, POOL), k = -1, i; if (trText(st.club.name)) t.lang = 'tr'; for (i = 0; i < T.length; i++) if (T[i].id === 'mine') k = i; if (k < 0) { k = T.length; T.push(t); } else T[k] = t; t.index = k; st.mineAt = k; return k; }      // mineAt goes into the save: my squad is the last side in the list, and the list may grow
function clubIdx() { for (var i = 0; i < T.length; i++) if (T[i].id === 'mine') return i; return clubSync(); }
function clubChanged() { clubSync(); save(); fillClub(); }
function clubPay(n) { if (n > 0) { st.club.coins += n; save(); } return n; }
function openClub() { clubTab = 'eleven'; $('cl-sheet').hidden = true; sheetBack = null; fillClub(); show('club'); }
function cardLine(c) { return c.role + ' \u00b7 ' + c.club; }
function fillClub() {
  var c = st.club, by = Cards.index(POOL), form = Sim.FORMATIONS[c.formation], at = cursor && cursor.id, t = T[clubIdx()], rows = { FWD: [], MID: [], DEF: [], GK: [] };
  $('cl-title').innerHTML = nm(t); $('cl-short').lang = t.lang || ''; $('cl-sub').textContent = 'My squad \u00b7 overall ' + Cards.overall(c, POOL) + ' \u00b7 ' + c.owned.length + ' of ' + POOL.length.toLocaleString('en-US') + ' cards'; $('cl-coins').textContent = coinsText(c.coins);
  chips('cl-tabs', [['eleven', 'Eleven'], ['packs', 'Packs'], ['club', 'Club']], clubTab, function (v) { clubTab = v; fillClub(); });
  $('cl-eleven').hidden = clubTab !== 'eleven'; $('cl-packs').hidden = clubTab !== 'packs'; $('cl-club').hidden = clubTab !== 'club';
  // the eleven, forwards at the top and the keeper at the bottom, each line from one touchline to the other
  form.forEach(function (f, k) { rows[f[0]].push(k); });
  $('cl-rows').innerHTML = ['FWD', 'MID', 'DEF', 'GK'].map(function (role) {
    return '<div class="line">' + rows[role].sort(function (a, b) { return form[a][2] - form[b][2]; }).map(function (k) {
      var x = by[c.xi[k]], oop = x.role !== role;
      return '<button type="button" class="slot ' + TIER[Cards.tier(x.ovr)] + (oop ? ' oop' : '') + '" id="cl-s-' + k + '" data-k="' + k + '"><b>' + (x.guess ? '~' : '') + x.ovr + '</b><span class="nm">' + esc(x.name) + '</span><small>' + cardLine(x) + (oop ? ' \u00b7 out of position' : '') + '</small></button>';
    }).join('') + '</div>';
  }).join('');
  $('cl-bench').textContent = t.bench.length ? 'On the bench: ' + t.bench.map(function (b) { return b.name + ' ' + b.r.ovr; }).join(', ') + '.' : 'Nobody on the bench yet: every card you hold is in the eleven.';
  [].forEach.call($('cl-rows').querySelectorAll('.slot'), function (b) { b.onclick = function () { snd.ui(); openCardPick(+b.getAttribute('data-k')); }; });
  chips('cl-form', Object.keys(Sim.FORMATIONS).map(function (f) { return [f, f]; }), c.formation, function (f) { Cards.setFormation(c, f, POOL); clubChanged(); });
  // the packs: what each costs and what is in it
  $('cl-packlist').innerHTML = Cards.PACKS.map(function (p, i) {
    var can = Cards.canOpen(c, p.id), odds = p.odds.map(function (w, k) { return w ? Cards.TIERS[k].name + ' ' + w + '%' : ''; }).filter(Boolean).join(' \u00b7 ');
    return '<button type="button" class="pack ' + TIER[i] + '" id="cl-p-' + p.id + '"' + (can ? '' : ' disabled') + '><b>' + p.name + '</b><span class="cost">' + coinsText(p.cost) + '</span><span>Five cards. ' + odds + '.</span><span>' +
      (p.sure ? 'One ' + Cards.TIERS[p.sure].name.toLowerCase() + ' or better in every pack.' : 'The cheap one: now and then a gold.') + '</span>' + (can ? '' : '<em>You need ' + (p.cost - c.coins).toLocaleString('en-US') + ' more coins</em>') + '</button>';
  }).join('');
  Cards.PACKS.forEach(function (p) { $('cl-p-' + p.id).onclick = function () { openPack(p.id); }; });
  $('cl-pack-note').textContent = 'Coins come from playing, with any side: 300 for a win, 150 for a draw, 75 for a defeat, 20 for each goal you score (more on Hard and Legend, less on Easy), and 10 a goal in the free-kick challenge. A card you already hold comes back as coins. No money is involved anywhere.';
  // the club itself
  if (document.activeElement !== $('cl-name')) $('cl-name').value = c.name; if (document.activeElement !== $('cl-short')) $('cl-short').value = c.short;
  var hexes = Cards.COLORS.map(function (q) { return q.hex; });
  swatches('cl-shirt', hexes, c.shirt, 'Shirt colour', function (i) { c.shirt = i; clubChanged(); }); swatches('cl-trim', hexes, c.trim, 'Second colour', function (i) { c.trim = i; clubChanged(); });
  chips('cl-pattern', Cards.PATTERNS.map(function (q) { return [q, q.charAt(0).toUpperCase() + q.slice(1)]; }), c.pattern, function (v) { c.pattern = v; clubChanged(); });
  var sp = Crests.spec(t), badge = function (shape, pattern) { return Crests.svg({ id: 'mine', kit: t.kit, crest: shape + ' ' + pattern }); };
  badges('cl-shape', Object.keys(Crests.SHAPES), sp.shape, function (n) { return badge(n, sp.pattern); }, 'Badge shape', function (n) { c.crest = n + ' ' + sp.pattern; clubChanged(); });
  badges('cl-mark', Object.keys(Crests.PATTERNS), sp.pattern, function (n) { return badge(sp.shape, n); }, 'Badge pattern', function (n) { c.crest = sp.shape + ' ' + n; clubChanged(); });
  $('cl-crest').innerHTML = Crests.svg(t); drawKit($('cl-kit'), t.kit);
  if (at && $(at) && cur === 'club' && !$(at).disabled && $(at).offsetParent !== null) restore($(at));
}
/* The cards that can go in a place: keepers for the goal, everybody else for the rest; men of that position first, then the best. */
function openCardPick(k) {
  var c = st.club, role = Sim.FORMATIONS[c.formation][k][0], el = $('cl-sheet-list'), first = null;
  var list = Cards.mine(c, POOL).filter(function (x) { return (x.role === 'GK') === (k === 0); }).sort(function (a, b) { return (a.role === role ? 0 : 1) - (b.role === role ? 0 : 1) || b.ovr - a.ovr || (a.id < b.id ? -1 : 1); });
  el.className = 'clubs'; el.innerHTML = ''; $('cl-sheet-title').textContent = 'Pick ' + PICK[role]; $('cl-sheet-row').hidden = true; sheetBack = 'cl-s-' + k;
  list.forEach(function (x) {
    var at = c.xi.indexOf(x.id), b = document.createElement('button'); b.type = 'button'; b.className = 'cardrow ' + TIER[Cards.tier(x.ovr)] + (at >= 0 ? ' in' : ''); b.setAttribute('data-id', x.id); b.setAttribute('aria-pressed', String(at === k));
    b.innerHTML = '<b>' + (x.guess ? '~' : '') + x.ovr + '</b><span class="nm">' + esc(x.name) + '</span><small>' + cardLine(x) + '</small>' + (at >= 0 ? '<i title="In the eleven">XI</i>' : '');
    b.onclick = function () { snd.ui(); Cards.setSlot(c, k, x.id, POOL); closeSheet(); clubChanged(); setCursor($('cl-s-' + k)); };
    el.appendChild(b); if (at === k) first = b;
  });
  $('cl-sheet').hidden = false; setCursor(first || el.querySelector('button')); if (first) first.scrollIntoView({ block: 'nearest' });
}
/* Open a pack: the five cards are laid out, the worst first. */
function openPack(id) {
  var c = st.club, got = Cards.open(c, id, POOL, packRng || freshRng()), el = $('cl-sheet-list'); packRng = null; if (!got) return;
  snd.ui(); clubSync(); save();
  el.className = 'gotcards'; $('cl-sheet-title').textContent = got.pack.name; sheetBack = 'cl-p-' + id;
  el.innerHTML = got.cards.map(function (g, i) {
    var x = g.card, k = Cards.tier(x.ovr);
    return '<div class="gotcard ' + TIER[k] + (g.isNew ? ' new' : ' dup') + '" style="animation-delay:' + (i * 0.2).toFixed(1) + 's"><em>' + Cards.TIERS[k].name + '</em><b>' + (x.guess ? '~' : '') + x.ovr + '</b><span class="nm">' + esc(x.name) + '</span><small>' + cardLine(x) + '</small><i>' + (g.isNew ? 'New' : 'You have him: +' + g.coins + ' coins') + '</i></div>';
  }).join('');
  $('cl-sheet-row').hidden = false; $('cl-sheet').hidden = false; fillClub(); setCursor($('b-cl-ok'));
}
function closeSheet() {
  if ($('cl-sheet').hidden) return false;
  $('cl-sheet').hidden = true; var back = sheetBack && $(sheetBack); sheetBack = null; if (back && !back.disabled) setCursor(back); else focusFirst($('scr-club'));
  return true;
}

/* ------------------------------------------------------------------ tactics
   How the side sets out and who takes the set pieces. From the team screen it is the plan for my next matches; from the pause menu it
   changes the match that is on (and, for my own side, the plan as well). */
var MENT = ['Park the bus', 'Defensive', 'Balanced', 'Attacking', 'All out attack'], tacFrom = 'teams', tacSide = 0;
function tidyTac(o) { var out = {}, lim = { mentality: 2, press: 1, line: 1, width: 1 }; for (var k in lim) { var v = o && typeof o[k] === 'number' && o[k] === o[k] ? Math.round(o[k]) : 0; out[k] = clamp(v, -lim[k], lim[k]); } return out; }
function tidyTakers(o) { var out = {}; ['pen', 'fk', 'corner'].forEach(function (k) { var v = o ? o[k] : -1; out[k] = typeof v === 'number' && v >= 0 && v <= 10 && v === Math.floor(v) ? v : -1; }); return out; }
/* What the tactics screen is showing: the match that is on (one of its sides), or my plan for the next one. */
function tacNow() {
  if (tacFrom === 'pause') { var t = match.teams[tacSide]; return { live: t, name: t.data.name, tac: t.tac, takers: t.takers, men: t.players.map(function (p) { return { i: p.idx, name: p.name, num: p.num }; }), mine: !two && tacSide === match.human }; }
  var me = tacFrom === 'career' ? T[idx(CA().club)] : T[st.settings.team], names = tacFrom === 'career' ? careerTeam(CA().club).players : teamOf(st.settings.team).players;
  return { live: null, name: me.name, tac: st.settings.tac, takers: st.takers[me.id] || { pen: -1, fk: -1, corner: -1 }, men: names.map(function (p, i) { return { i: i, name: p.name, num: p.num }; }), mine: true, id: me.id };
}
function setTac(key, v) {
  var n = tacNow(), o = {}; o[key] = v;
  if (n.live) match.setTactics(tacSide, o);
  if (n.mine) { st.settings.tac[key] = v; st.settings.tac = tidyTac(st.settings.tac); }
  save(); fillTactics();
}
function stepTaker(kind, d) {
  var n = tacNow(), order = [-1].concat(n.men.map(function (q) { return q.i; })), at = order.indexOf(n.takers[kind]); if (at < 0) at = 0;
  var v = order[(at + d + order.length) % order.length], o = {}; o[kind] = v; snd.ui();
  if (n.live) match.setTakers(tacSide, o);
  var id = n.live ? n.live.data.id : n.id; if (n.mine || (n.live && n.live.isHuman)) { st.takers[id] = tidyTakers(Object.assign({}, st.takers[id] || {}, o)); }
  save(); fillTactics();
}
function openTactics(from) { tacFrom = from; if (from === 'pause' && !two) tacSide = match.human; fillTactics(); show('tactics'); }
function fillTactics() {
  var n = tacNow(), t = n.tac;
  $('tc-team').textContent = 'Tactics \u00b7 ' + n.name;
  $('tc-side').hidden = !(tacFrom === 'pause' && two); if (tacFrom === 'pause' && two) chips('tc-side', [[0, match.teams[0].data.name], [1, match.teams[1].data.name]], tacSide, function (v) { tacSide = v; fillTactics(); });
  chips('tc-ment', MENT.map(function (w, i) { return [i - 2, w]; }), t.mentality, function (v) { setTac('mentality', v); });
  chips('tc-press', [[-1, 'Low block'], [0, 'Medium'], [1, 'High press']], t.press, function (v) { setTac('press', v); });
  chips('tc-line', [[-1, 'Deep'], [0, 'Normal'], [1, 'High']], t.line, function (v) { setTac('line', v); });
  chips('tc-width', [[-1, 'Narrow'], [0, 'Normal'], [1, 'Wide']], t.width, function (v) { setTac('width', v); });
  ['pen', 'fk', 'corner'].forEach(function (k) { var who = null; n.men.forEach(function (q) { if (q.i === n.takers[k]) who = q; }); $('tc-' + k).textContent = who ? who.num + ' ' + who.name : 'Whoever is best'; });
  $('tc-note').textContent = tacFrom === 'pause' ? 'Changes take effect at once. ' + (n.mine ? 'They are kept for your next matches too.' : '') : 'This is how ' + n.name + ' set out in every match you play with them, until you change it. In a match, ' + (dev === 'pad' ? 'L3' : 'E') + ' steps through the mentalities.';
}
/* The quick change in the middle of play: one step up the mentalities, round to the bottom after the top. */
function cycleTactic(side) {
  if (!match || isDemo || !match.teams[side] || !match.teams[side].isHuman) return;
  var t = match.teams[side], v = t.tac.mentality + 1; if (v > 2) v = -2;
  match.setTactics(side, { mentality: v }); if (!two && side === match.human) { st.settings.tac.mentality = v; save(); }
  snd.ui(); toast(MENT[v + 2], two ? t.data.name : 'Mentality');
}
/* Things worth changing in the middle of a match. */
function pauseOpts() {
  var s = st.settings;
  chips('o-passist', [[true, 'On'], [false, 'Off']], s.assist, function (v) { s.assist = v; if (match && !isDemo) match.assist = v; pauseOpts(); });
  chips('o-pnames', [['all', 'All'], ['mine', 'My team'], ['off', 'Off']], s.names, function (v) { s.names = v; pauseOpts(); });
  chips('o-preplay', [[true, 'On'], [false, 'Off']], s.replays, function (v) { s.replays = v; save(); pauseOpts(); });
  chips('o-pgfx', GFX, R === R3 ? '3d' : 'classic', function (v) { pickGfx(v); pauseOpts(); });
  chips('o-pcomm', [['voice', commVoice ? 'Voice' : 'Voice (no English voice here)'], ['text', 'Text'], ['off', 'Off']], s.comm, function (v) { s.comm = v; if (v !== 'voice') hush(); if (v === 'off') hideComm(); save(); pauseOpts(); });
}
function toggleSound() {
  st.settings.sound = !st.settings.sound; snd.init(); snd.setMuted(!st.settings.sound);
  $('t-sound').textContent = st.settings.sound ? 'SND' : 'OFF'; save();
}
var NOPADS = 'This window blocks controllers. Open the game as a page of its own in Chrome or Edge to use one.';
function refreshTitle() {
  $('b-continue').hidden = !(st.cup && st.cup.champion < 0);
  $('b-career').firstChild.textContent = st.career ? 'Continue career' : 'Career'; $('b-pro').firstChild.textContent = st.pro ? 'Continue player career' : 'Player career';
  $('b-league').firstChild.textContent = compLive('league') ? 'Continue season' : 'League season'; $('b-tour').firstChild.textContent = compLive('tour') ? 'Continue group cup' : 'Group cup';
  $('pad-line').textContent = padWas ? padWas.name + ' connected. You can play without touching the keyboard.' : Pads.blocked('gamepad') ? NOPADS : 'Got a DualSense? Connect it by USB or Bluetooth, then press any button.';
}
function toast(head, sub) {
  if (inPlay()) { banner(head, sub, 3.4); return; }      // during a match everything that is announced goes to one place, so that two messages cannot lie on each other
  var t = $('toast'); t.innerHTML = '<b>' + esc(head) + '</b>' + esc(sub || ''); t.classList.add('on'); toastT = 3.4; }

/* ------------------------------------------------------------------ input */
function inPlay() { return !!match && !isDemo && !paused && cur === ''; }
/* Remember what the player is using, so that prompts show the right buttons. */
function setDev(d) {
  if (dev === d) return;
  dev = d; lastHint = null; document.body.classList.toggle('pad', d === 'pad'); document.body.classList.toggle('touch', d === 'touch'); showTouch(); layMode();
}
/* How the match screen is laid out: boxes in the corners (keys or a controller on a wide screen), or one column under the scoreboard
   (a touch screen, or any upright window). The style sheet does the rest. */
function layMode() { document.body.classList.toggle('stack', dev === 'touch' || innerHeight > innerWidth); }

/* Whose ball is it: 1 ours, -1 theirs, 0 nobody's. Shooting and tackling are one signal to the match, so each key only counts at its own moment. */
function ballIs(side) { var o = match.ball.owner, me = side === 0 || side === 1 ? side : two ? keySide : match.human; return !o ? 0 : o.team === me ? 1 : -1; }      // 1: we have it, -1: they do
function fire(a) {
  var who = ballIs();
  if (a === 'pass') edge.pass = true; else if (a === 'driven') edge.driven = true; else if (a === 'switch') edge.switchP = true;
  else if (a === 'shoot') { if (who >= 0) edge.shootDown = true; }
  else if (a === 'tackle') { if (who <= 0) edge.shootDown = true; }
  else if (a === 'finesse') { if (who >= 0) edge.shootDown = edge.finesse = true; }      // a finesse shot has a key of its own
  else if (a === 'power') { if (who >= 0) edge.shootDown = edge.power = true; }          // and so has a power shot
  else if (a === 'through') edge.through = true; else if (a === 'slide') edge.slide = true;
  else if (a === 'lob') edge.lob = true; else if (a === 'skill') edge.skill = true; else if (a === 'skip') edge.skip = true;
  else if (a === 'cheer') cheerNow(); else if (a === 'tactic') cycleTactic(two ? keySide : match.human); else if (a === 'pause') togglePause();
}
function held(a) { var l = binds.key[a] || []; for (var i = 0; i < l.length; i++) if (keys[l[i]]) return true; return false; }
var CHARGES = { shoot: 1, tackle: 1, finesse: 1, power: 1 };
addEventListener('keydown', function (e) {
  var c = e.code;
  if (replay) { e.preventDefault(); if (!e.repeat) endReplay(); return; }
  if (capture && capture.dev === 'key') {
    e.preventDefault(); if (e.repeat) return;
    if (c === 'Escape') stopCapture(); else applyCapture(c === 'Backspace' || c === 'Delete' ? null : c);
    return;
  }
  if (inPlay()) {
    var acts = keyIx[c];
    if (acts || c === 'Escape') e.preventDefault();
    if (e.repeat) return;
    if (c === 'Escape') { togglePause(); return; }
    if (c === 'KeyM' && !acts) { toggleSound(); return; }
    keys[c] = true;
    if (acts) { setDev('key'); for (var k = 0; k < acts.length && inPlay(); k++) fire(acts[k]); }
    return;
  }
  if (e.repeat || (e.target && e.target.tagName === 'INPUT' && c !== 'Escape')) return;
  if (c === 'Tab' || c === 'Enter') setDev('key');
  if (c === 'KeyM') toggleSound();
  if (c === 'Escape') {
    if (cur === 'pause') togglePause();
    else if (cur === 'help') show(helpFrom);
    else if (cur === 'teams') { if (!closePicker()) show('title'); }
    else if (cur === 'squad') closeSquad();
    else if (cur === 'subs') $('b-sub-back').click();
    else if (cur === 'tactics') $('b-tc-back').click();
    else if (cur === 'train') $('b-tr-back').click(); else if (cur === 'me') $('b-mp-done').click(); else if (cur === 'drill') $('b-dr-menu').click();
    else if (cur === 'club') { if (!closeSheet()) $('b-cl-back').click(); }
    else if (cur === 'career') { if (!closeCaSheet()) $('b-ca-back').click(); }
  } else if (ARROWS[c] && cur && !(e.target && /^(SELECT|TEXTAREA)$/.test(e.target.tagName))) { e.preventDefault(); setDev('key'); moveFocus(ARROWS[c]); }
  else if (cur === 'pause' && (binds.key.pause || []).indexOf(c) >= 0) togglePause();
});
var ARROWS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
addEventListener('keyup', function (e) {
  var c = e.code, acts = keyIx[c];
  if (acts && keys[c] && inPlay() && acts.some(function (a) { return CHARGES[a]; })) edge.shootUp = true;
  keys[c] = false;
});
addEventListener('blur', function () { keys = {}; if (inPlay() && match.state !== 'full') togglePause(); });
document.addEventListener('visibilitychange', function () { if (document.hidden && inPlay()) togglePause(); });

/* ------------------------------------------------------------------ two players at one computer
   Each side has a seat: the keyboard, a controller, or both. With two controllers each side gets one (and the keyboard goes with the
   first); with one, the keyboard is one side and the controller the other. "Swapped" turns that round. */
var two = false, keySide = 0, subSide = 0, act2 = [IDLE, IDLE], edge2 = [{}, {}], flick2 = [null, null], padPrev = {}, seatNow = [{ key: true, pad: null }, { key: false, pad: null }], seatSig = '';
/* Every controller there is, in a steady order. The direct link stands in for the browser's own copy of the same DualSense. */
function devices() {
  var list = [], out = [], i, live = direct && direct.state && Date.now() - direct.at < 2000, used = false;
  try { list = navigator.getGamepads ? navigator.getGamepads() : []; } catch (e) {}
  for (i = 0; i < list.length; i++) {
    var gp = list[i]; if (!gp || gp.connected === false || !gp.buttons || gp.buttons.length < 4) continue;
    var s = Pads.read(gp); if (live && !used && s.kind === direct.state.kind) { s = direct.state; used = true; }
    out.push({ id: gp.index, s: s, gp: gp });
  }
  if (live && !used) out.unshift({ id: 'direct', s: direct.state, gp: null });
  return out;
}
function seatsNow(d, swapped) {
  var sw = (swapped === undefined ? st.settings.swap2 : swapped) ? 1 : 0, s = [{ key: false, pad: null, name: '' }, { key: false, pad: null, name: '' }];
  if (d.length >= 2) { s[sw].key = true; s[sw].pad = d[0].id; s[sw].name = d[0].s.name; s[1 - sw].pad = d[1].id; s[1 - sw].name = d[1].s.name; }
  else if (d.length === 1) { s[sw].key = true; s[1 - sw].pad = d[0].id; s[1 - sw].name = d[0].s.name; }
  else s[sw].key = true;
  s.count = d.length; return s;
}
function seatWord(seats, k) { var q = seats[k]; return q.pad !== null ? (q.key ? q.name + ' or keyboard' : q.name) : q.key ? 'keyboard' : 'nobody yet'; }
function seatText(seats, a, b) {
  if (!seats.count) return 'The second player needs a controller. Connect one by USB or Bluetooth and press a button on it.';
  return a.short + ': ' + seatWord(seats, 0) + ' \u00b7 ' + b.short + ': ' + seatWord(seats, 1);
}
/* One pad out of several, for the menus: a button counts if anybody holds it, a stick if anybody pushes it. */
function mergePads(list) {
  if (!list.length) return null;
  var m = { kind: list[0].kind, name: list[0].name, lx: 0, ly: 0, rx: 0, ry: 0 };
  Pads.BUTTONS.forEach(function (n) { m[n] = n === 'l2' || n === 'r2' ? 0 : false; }); m.l2 = m.r2 = 0;
  list.forEach(function (s) {
    Pads.BUTTONS.forEach(function (n) { if (n === 'l2' || n === 'r2') m[n] = Math.max(m[n], +s[n] || 0); else if (s[n]) m[n] = true; });
    m.l2 = Math.max(m.l2, +s.l2 || 0); m.r2 = Math.max(m.r2, +s.r2 || 0);
    ['lx', 'ly', 'rx', 'ry'].forEach(function (n) { if (Math.abs(s[n] || 0) > Math.abs(m[n])) m[n] = s[n]; });
  });
  return m;
}
function pollTwo(dt) {
  var d = devices(), now = d.map(function (x) { return x.s; }), prev = d.map(function (x) { return padPrev[x.id] || x.s; }), all = mergePads(now), allWas = mergePads(prev) || all, k;
  var sig = d.map(function (x) { return x.id; }).join(','), fewer = sig.split(',').filter(Boolean).length < seatSig.split(',').filter(Boolean).length;
  padPrev = {}; d.forEach(function (x) { padPrev[x.id] = x.s; });
  seatNow = seatsNow(d); keySide = seatNow[0].key ? 0 : 1; padWas = all; padGp = d.length ? d[0].gp : null;
  if (sig !== seatSig) { seatSig = sig; if (fewer && inPlay()) { act2 = [IDLE, IDLE]; togglePause('A controller was disconnected. Plug it back in, then carry on.'); return; } }
  if (!all) { act2 = [IDLE, IDLE]; return; }
  if (now.some(Pads.busy)) setDev('pad');
  if (capture && capture.dev === 'pad') { var picked = Pads.pressed(allWas, all); if (picked) applyCapture(picked); return; }
  var acts = d.map(function (x, i) { return Pads.play(prev[i], x.s, binds.pad); });
  if (replay) { if (acts.some(function (q) { return q.any; })) endReplay(); act2 = [IDLE, IDLE]; return; }
  if (acts.some(function (q) { return q.pause; }) && (inPlay() || cur === 'pause')) { togglePause(); act2 = [IDLE, IDLE]; return; }
  if (!inPlay()) { act2 = [IDLE, IDLE]; menuPad(allWas, all, dt); return; }
  for (k = 0; k < 2; k++) {
    var di = -1, a; d.forEach(function (x, i) { if (x.id === seatNow[k].pad) di = i; });
    if (di < 0) { act2[k] = IDLE; continue; }
    a = acts[di]; var who = ballIs(k); a.shootDown = (a.shootDown && who >= 0) || (a.tackleDown && who <= 0);      // each button at its own moment
    act2[k] = a; EDGES.forEach(function (n) { if (a[n]) edge2[k][n] = true; });
    if (a.flick) flick2[k] = a.flick; if (a.cheer) cheerNow(k); if (a.tactic) cycleTactic(k);
  }
}
/* What each side asks of its men this step: the keyboard's side reads the keys (and the touch buttons), a controller's side its controller. */
function feedTwo() {
  for (var k = 0; k < 2; k++) {
    var i = match.inputs[k], kb = seatNow[k].key, p = act2[k], mx = 0, my = 0, sx = 0, sy = 0, run = false, fk = myFreeKick(k);
    if (kb) {
      run = held('sprint') || touch.run;
      if (held('left')) mx -= 1; if (held('right')) mx += 1; if (held('up')) my += 1; if (held('down')) my -= 1;
      if (fk && held('sprint')) { sx = mx; sy = my; mx = my = 0; }
      mx += touch.mx; my += touch.my; if (fk) { sx += touch.sx; sy += touch.sy; }
    }
    if (fk) { sx += p.sx || 0; sy += p.sy || 0; }
    i.spinX = clamp(sx, -1, 1); i.spinY = clamp(sy, -1, 1);
    i.mx = clamp(mx + p.mx, -1, 1); i.my = clamp(my + p.my, -1, 1);
    i.sprint = run || !!p.sprint; i.sprintAmt = run ? 1 : p.sprintAmt;
    i.slow = !!((kb && held('slow')) || p.slow); i.rush = !!((kb && held('keeper')) || p.rush);
    i.finesse = !!((kb && (held('finesse') || touch.kind === 'finesse' || edge.finesse)) || p.finesse); i.power = !!((kb && (held('power') || touch.kind === 'power' || edge.power)) || p.power);
    for (var n = 0; n < EDGES.length; n++) { var e = EDGES[n]; i[e] = !!((kb && edge[e]) || edge2[k][e]); edge2[k][e] = false; }
    i.flick = flick2[k] || (kb ? flick : null); flick2[k] = null;
  }
  edge.finesse = edge.power = false; EDGES.forEach(function (e) { edge[e] = false; }); flick = null;
}

/* The controller in use: the direct link if there is one (over Bluetooth it replaces the browser's own copy), else the one being touched. */
function findPad() {
  if (direct && direct.state && Date.now() - direct.at < 2000) return { s: direct.state, gp: null };
  var list = [], best = null, i;
  try { list = navigator.getGamepads ? navigator.getGamepads() : []; } catch (e) {}
  for (i = 0; i < list.length; i++) {
    var gp = list[i]; if (!gp || gp.connected === false || !gp.buttons || gp.buttons.length < 4) continue;
    var s = Pads.read(gp);
    if (!best || Pads.busy(s) || (padGp && gp.index === padGp.index && !Pads.busy(best.s))) best = { s: s, gp: gp };
  }
  return best;
}
function pollPad(dt) {
  if (two) { pollTwo(dt); return; }
  if (cur === 'teams' && mode === 'versus') { var sg = devices().map(function (x) { return x.id; }).join(','); if (sg !== seatSig) { seatSig = sg; refreshTeams(); } }      // a controller came or went while the seats are on show
  var f = findPad(), was = padWas;
  if (!f) { if (was) lostPad(was); return; }
  padWas = f.s; padGp = f.gp;
  if (!was) { setDev('pad'); refreshTitle(); toast(f.s.name + ' connected', 'You can use it in the menus and the match'); if (cur === 'help') { helpTab = 'pad'; refreshHelp(); } return; }
  if (Pads.busy(f.s)) setDev('pad');
  if (capture && capture.dev === 'pad') { var picked = Pads.pressed(was, f.s); if (picked) applyCapture(picked); pad = IDLE; return; }
  var a = Pads.play(was, f.s, binds.pad);
  if (replay) { if (a.any) endReplay(); pad = IDLE; return; }
  if (a.pause && (inPlay() || cur === 'pause')) { togglePause(); pad = IDLE; return; }
  if (inPlay()) {
    var who = ballIs(); a.shootDown = (a.shootDown && who >= 0) || (a.tackleDown && who <= 0);      // each button at its own moment
    pad = a; EDGES.forEach(function (n) { if (a[n]) edge[n] = true; });
    if (a.flick) flick = a.flick; if (a.cheer) cheerNow(); if (a.tactic) cycleTactic(match.human);
  } else { pad = IDLE; menuPad(was, f.s, dt); }
}
function lostPad(was) {
  padWas = null; padGp = null; pad = IDLE; buzzes = []; refreshTitle();
  toast(was.name + ' disconnected', '');
  if (dev === 'pad') { if (inPlay()) togglePause('Controller disconnected. Plug it back in, or carry on with the keyboard.'); setDev('key'); }
}

/* Menus: the d-pad or left stick moves, cross selects, circle goes back, L1 and R1 change tab. */
var rsDir = '';
function menuPad(a, b, dt) {
  var hit = function (n) { return b[n] && !a[n]; };
  var dir = b.up || b.ly > 0.6 ? 'up' : b.down || b.ly < -0.6 ? 'down' : b.left || b.lx < -0.6 ? 'left' : b.right || b.lx > 0.6 ? 'right' : '';
  if (dir !== navDir) { navDir = dir; navT = 0.38; if (dir) moveFocus(dir); }
  else if (dir && (navT -= dt) <= 0) { navT = 0.12; moveFocus(dir); }
  var scr = cur && $('scr-' + cur); if (!scr) return;
  if (cur === 'teams' && $('picker').hidden) {      // the right stick is the opponent's: sideways for the team, up and down for the league
    var rs = Math.abs(b.rx) > 0.6 ? (b.rx > 0 ? 'r' : 'l') : Math.abs(b.ry) > 0.6 ? (b.ry > 0 ? 'u' : 'd') : '';
    if (rs !== rsDir) { rsDir = rs; if (rs && !solo()) { snd.ui(); if (rs === 'r' || rs === 'l') stepTeam('b', rs === 'r' ? 1 : -1); else stepLeague('b', rs === 'd' ? 1 : -1); } }
  }
  if (hit('cross')) { if (cursor && scr.contains(cursor) && cursor.offsetParent !== null) cursor.click(); else focusFirst(scr); }
  else if (hit('circle')) { if (cur === 'teams') { if (!closePicker()) show('title'); } else if (cur === 'squad') closeSquad(); else if (cur === 'cup') $('b-cup-quit').click(); else if (cur === 'comp') $('b-cp-quit').click(); else if (cur === 'help') $('b-help-ok').click(); else if (cur === 'subs') $('b-sub-back').click(); else if (cur === 'tactics') $('b-tc-back').click(); else if (cur === 'train') $('b-tr-back').click(); else if (cur === 'me') $('b-mp-done').click(); else if (cur === 'drill') $('b-dr-menu').click(); else if (cur === 'club') { if (!closeSheet()) $('b-cl-back').click(); } else if (cur === 'career') { if (!closeCaSheet()) $('b-ca-back').click(); } else if (cur === 'pause') togglePause(); }
  else if (hit('options')) { var p = (scr.querySelector('.picker:not([hidden])') || scr).querySelector('.btn.primary:not([hidden]):not([disabled])'); if (p) p.click(); }      // with a list laid over the page, the list's own main button
  else if (hit('l1') || hit('r1')) {
    if (cur === 'teams') { if ($('picker').hidden) { snd.ui(); stepLeague(cursor && $('side-b').contains(cursor) && !solo() ? 'b' : 'a', hit('r1') ? 1 : -1); } return; }
    var tabs = $(cur === 'club' ? 'cl-tabs' : cur === 'career' ? 'ca-tabs' : 'help-tabs').children, on = 0, n = tabs.length; if (!n || (cur !== 'help' && !(cur === 'club' && $('cl-sheet').hidden) && !(cur === 'career' && $('ca-sheet').hidden))) return;
    for (var i = 0; i < n; i++) if (tabs[i].getAttribute('aria-pressed') === 'true') on = i;
    tabs[(on + (hit('r1') ? 1 : n - 1)) % n].click();
  }
}
/* The nearest button in that direction, preferring ones in line with where we are. */
function moveFocus(dir) {
  var scr = cur && $('scr-' + cur); if (!scr) return;
  var box = scr.querySelector('.picker:not([hidden])') || scr, side = dir === 'left' || dir === 'right';      // a list laid over the page keeps the cursor to itself
  var all = [].filter.call(box.querySelectorAll('button'), function (el) { return !el.disabled && el.offsetParent !== null && !el.classList.contains('arrow'); }), at = cursor;
  if (all.indexOf(at) < 0) { setCursor(box === scr ? (scr.querySelector('.btn.primary:not([hidden])') || all[0]) : all[0]); return; }
  var spin = at.getAttribute('data-spin');
  if (spin && side) { snd.ui(); $(spin + (dir === 'right' ? '-next' : '-prev')).click(); return; }      // on a league or a team, sideways changes it
  var r = at.getBoundingClientRect(), fwd = dir === 'right' || dir === 'down', best = null, bs = 1e9;
  all.forEach(function (el) {
    if (el === at) return;
    var q = el.getBoundingClientRect(), along = side ? (fwd ? q.left - r.right : r.left - q.right) : (fwd ? q.top - r.bottom : r.top - q.bottom);
    if (along < -8) return;
    var gap = side ? Math.max(0, q.top - r.bottom, r.top - q.bottom) : Math.max(0, q.left - r.right, r.left - q.right);
    var off = side ? Math.abs(q.top + q.bottom - r.top - r.bottom) / 2 : Math.abs(q.left + q.right - r.left - r.right) / 2, score = Math.max(0, along) + gap * 4 + off * 0.25;
    if (score < bs) { bs = score; best = el; }
  });
  if (best) { setCursor(best); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
}

/* Vibration. pri: a stronger event is never cut short by a weaker one. */
function buzz(strong, weak, ms, pri) {
  if (!st.settings.rumble || dev !== 'pad' || two) return;      // with two players nobody's controller shakes: an event is not one player's alone
  var now = performance.now(); if (now < buzzT && pri < buzzP) return;
  buzzT = now + ms; buzzP = pri;
  if (direct && direct.dev) direct.rumble(strong, weak, ms); else Pads.rumble(padGp, strong, weak, ms);
}
function tickBuzz(dt) {
  for (var i = 0; i < buzzes.length; i++) { var b = buzzes[i]; b[0] -= dt; if (b[0] <= 0) { buzz(b[1], b[2], b[3], 4); buzzes.splice(i--, 1); } }
}

/* Only with the direct link: your colour on the light bar, and triggers that push back as your player tires. */
function tickDirect() {
  if (!direct || !direct.dev) return;
  var light = [255, 176, 40], r2 = Pads.ds.off(), l2 = r2, leds = 0x04;
  if (match && !isDemo) {
    var g = match.goals[match.goals.length - 1], c = R.kits[match.human].shirt, me = match.teams[match.human].ctrl;
    light = [1, 3, 5].map(function (i) { return parseInt(c.substr(i, 2), 16); });
    if (match.state === 'goal' && match.stateT < 2.4 && g && g.team === match.human && Math.floor(match.stateT * 5) % 2 === 0) light = [255, 255, 255];
    if (inPlay() && me) { r2 = Pads.ds.resist(2, 1 + Math.round((1 - me.stamina) * 6)); l2 = Pads.ds.resist(3, 3); }
    if (lastOpts && lastOpts.cup && st.cup) leds = [0x04, 0x0A, 0x15][Math.min(2, st.cup.round)];
  }
  direct.set({ light: light, r2: r2, l2: l2, leds: leds }); direct.tick();
}

/* Is the player lining up a free kick at goal? Then the sprint key turns the arrows into spin, and so does the right stick. */
function myFreeKick(side) { var r = match.restart; return match.state === 'restart' && !!r && !!r.fk && r.ready && r.team === (side === 0 || side === 1 ? side : match.human) && match._mine(match.teams[r.team], r.taker); }
function feed() {
  var i = match.input, mx = 0, my = 0, run = held('sprint') || touch.run, sx = 0, sy = 0;
  if (held('left')) mx -= 1; if (held('right')) mx += 1;
  if (held('up')) my += 1; if (held('down')) my -= 1;
  if (myFreeKick()) { if (held('sprint')) { sx = mx; sy = my; mx = my = 0; } sx += (pad.sx || 0) + touch.sx; sy += (pad.sy || 0) + touch.sy; }
  i.spinX = clamp(sx, -1, 1); i.spinY = clamp(sy, -1, 1);
  i.mx = clamp(mx + pad.mx + touch.mx, -1, 1); i.my = clamp(my + pad.my + touch.my, -1, 1);
  i.sprint = run || pad.sprint; i.sprintAmt = run ? 1 : pad.sprintAmt;
  i.slow = !!(held('slow') || pad.slow); i.rush = !!(held('keeper') || pad.rush);
  // held while the shot charges; a quick tap of the key or a flick on the touch button still counts
  i.finesse = !!(held('finesse') || pad.finesse || touch.kind === 'finesse' || edge.finesse); i.power = !!(held('power') || pad.power || touch.kind === 'power' || edge.power);
  edge.finesse = edge.power = false;
  EDGES.forEach(function (n) { i[n] = !!edge[n]; edge[n] = false; });
  i.flick = flick; flick = null;
}
/* One step of the match and everything that hangs off it. A goal is shown again once the celebration is over, unless it was cut short. */
function tick() {
  if (!isDemo && cur === '') { if (two) feedTwo(); else feed(); }
  var was = match.state, m = match; if (was === 'goal' && (m.inputs[0].skip || m.inputs[1].skip)) skipped = true;
  m.step(STEP); if (rec && !isDemo) rec.push(); drain();
  if (drill && match === m) {      // the free-kick challenge: one kick after another
    drill.tick(STEP);
    if (drill.done) endDrill(); else if (drill.kick !== drillKick) { drillKick = drill.kick; banner('Free kick ' + drill.kick + ' of ' + drill.n, drill.kick > 1 ? drill.scored + ' scored so far' : 'Aim with the stick, hold shoot for power', 2.4); }
  }
  if (match === m && was === 'goal' && m.state !== 'goal') {
    var gc = rec && !isDemo ? rec.goalClip() : null, gl = m.goals[m.goals.length - 1];
    if (gc && gl) { highlights.push({ clip: gc, what: gl.minute + "' " + gl.name + (gl.og ? ' (og)' : '') + ' \u00b7 ' + m.teams[0].data.short + ' ' + m.teams[0].score + '-' + m.teams[1].score + ' ' + m.teams[1].data.short }); if (highlights.length > 10) highlights.shift(); }
    if (rec && !isDemo && m.state === 'restart' && st.settings.replays && !skipped) startReplay('goal'); skipped = false;
  }
}
/* ------------------------------------------------------------------ the commentator, the line-ups and the goals again
   Commentary (commentary.js) picks the words, in English; here they are put on the screen and, if the device has an English voice
   and the setting says so, read out. A British voice is taken first, then an American one, then any other English one. */
var booth = null, commT = 0, commVoice = null, highlights = [], lineT = 0;
function loadVoices() {
  try {
    var all = (speechSynthesis.getVoices() || []).filter(function (v) { return /^en([-_]|$)/i.test(v.lang || ''); }), first = function (re) { for (var i = 0; i < all.length; i++) if (re.test(all[i].lang)) return all[i]; return null; };
    commVoice = first(/^en[-_]GB/i) || first(/^en[-_]US/i) || all[0] || null;
  } catch (e) { commVoice = null; }
}
if ('speechSynthesis' in window) { loadVoices(); try { speechSynthesis.addEventListener('voiceschanged', loadVoices); } catch (e) {} }
function hush() { try { if ('speechSynthesis' in window) speechSynthesis.cancel(); } catch (e) {} }
function hideComm() { commT = 0; $('comm').hidden = true; }
function comment(e) {
  if (!booth || !match || isDemo || st.settings.comm === 'off') return;
  var m = match, l = booth.say(e, { home: m.teams[0].data.name, away: m.teams[1].data.name, score: [m.teams[0].score, m.teams[1].score], minute: m.minute(), goals: m.goals, winner: m.winner, pens: m.pens || null }, m.time);
  if (!l) return;
  $('comm-text').textContent = l.text; $('comm').hidden = false; commT = l.pri >= 3 ? 6 : 4.2;
  if (st.settings.comm !== 'voice' || !st.settings.sound || !commVoice) return;
  try {
    if (l.pri >= 3) speechSynthesis.cancel(); else if (speechSynthesis.speaking || speechSynthesis.pending) return;      // he does not queue up small talk behind what he is still saying
    var u = new SpeechSynthesisUtterance(l.text); u.lang = commVoice.lang || 'en-GB'; u.voice = commVoice; u.rate = 1.12; u.pitch = 1.05; speechSynthesis.speak(u);
  } catch (err) {}
}
/* Both elevens, shown over the pitch until the kick-off is taken (or a few seconds have gone by). */
function showLineups() {
  if (!match || isDemo) return;
  for (var k = 0; k < 2; k++) {
    var t = match.teams[k];
    $('lu-' + k).innerHTML = '<h3>' + Crests.svg(t.data) + '<span>' + nm(t.data) + '</span><em>' + esc(t.data.formation || '') + '</em></h3><ol>' + t.players.map(function (p) { return '<li><b>' + p.num + '</b>' + esc(p.name) + '</li>'; }).join('') + '</ol>';
  }
  $('lineups').hidden = false; lineT = 9;
}
function tickPresent(dt) {
  if (commT > 0 && !paused) { commT -= dt; if (commT <= 0) $('comm').hidden = true; }
  if (lineT > 0) { lineT -= dt; if (lineT <= 0 || !match || isDemo || (match.state !== 'restart' && match.state !== 'intro') || cur !== '') { lineT = 0; $('lineups').hidden = true; } }
  document.body.classList.toggle('lineup', !$('lineups').hidden);      // while both elevens are up, a small screen shows nothing that is not needed yet (see the style sheet)
}
function playHighlight(k) {
  var h = highlights[k]; if (!h) return false;
  h.clip.rewind(); replay = { clip: h.clip, kind: 'hl', k: k }; R.cut(); R.trail.length = 0; edge = {}; flick = null; show('');
  document.body.classList.add('replaying'); $('replay').hidden = false; $('replay-bar').style.width = '0'; $('replay-tag').textContent = h.what;
  $('replay-skip').textContent = (k + 1) + ' of ' + highlights.length + ' \u00b7 ' + (dev === 'touch' ? 'tap for the next' : dev === 'pad' ? 'any button for the next' : 'any key for the next');
  return true;
}
/* ------------------------------------------------------------------ replays */
function startReplay(kind) {
  var clip = !rec ? null : kind === 'goal' ? rec.goalClip() : rec.lastClip(8); if (!clip) return false;
  replay = { clip: clip, kind: kind }; R.cut(); R.trail.length = 0; edge = {}; flick = null;
  document.body.classList.add('replaying'); $('replay').hidden = false; $('replay-bar').style.width = '0';
  $('replay-skip').textContent = dev === 'touch' ? 'Tap to skip' : dev === 'pad' ? 'Any button skips' : 'Any key skips';
  return true;
}
function endReplay() {
  if (!replay) return; var kind = replay.kind, nextHl = replay.k + 1; replay = null; R.cut(); R.trail.length = 0; edge = {}; keys = {}; flick = null; acc = 0;
  document.body.classList.remove('replaying'); $('replay').hidden = true; $('replay-tag').textContent = 'Replay';
  if (kind === 'instant') { show('pause'); setCursor($('b-replay')); }
  if (kind === 'hl') { if (nextHl < highlights.length) playHighlight(nextHl); else { show('break'); setCursor($('b-br-hl')); } }      // the goals one after another, then back to the final score
}

function setupTouch() {
  var stick = $('stick'), knob = $('knob'), dot = knob.firstElementChild, id = null, ox = 0, oy = 0;
  var end = function (e) { if (e.pointerId !== id) return; id = null; touch.mx = touch.my = 0; knob.style.display = 'none'; };
  stick.addEventListener('pointerdown', function (e) {
    var r = stick.getBoundingClientRect(); id = e.pointerId; ox = e.clientX; oy = e.clientY;
    knob.style.display = 'block'; knob.style.left = (ox - r.left) + 'px'; knob.style.top = (oy - r.top) + 'px'; dot.style.transform = '';
    try { stick.setPointerCapture(id); } catch (err) {}
    e.preventDefault();
  });
  stick.addEventListener('pointermove', function (e) {
    if (e.pointerId !== id) return;
    var dx = e.clientX - ox, dy = e.clientY - oy, d = Math.sqrt(dx * dx + dy * dy), k = d > 48 ? 48 / d : 1;
    dx *= k; dy *= k; touch.mx = dx / 48; touch.my = -dy / 48;
    dot.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
  });
  stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end);
  var bind = function (elId, down, up) {
    var el = $(elId);
    el.addEventListener('pointerdown', function (e) { e.preventDefault(); el.classList.add('on'); down(); });
    var off = function () { if (elId !== 'tb-run') el.classList.remove('on'); if (up) up(); };
    el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off);
  };
  bind('tb-pass', function () { edge.pass = edge.switchP = true; });
  // Shoot: hold for power. Sliding the thumb up before letting go makes it a power shot, sliding left a finesse shot.
  var sh = $('tb-shoot'), shId = null, sx = 0, sy = 0;
  var shEnd = function (e) { if (e.pointerId !== shId) return; shId = null; sh.classList.remove('on'); if (touch.kind) edge[touch.kind] = true; touch.kind = null; edge.shootUp = true; };
  sh.addEventListener('pointerdown', function (e) { e.preventDefault(); shId = e.pointerId; sx = e.clientX; sy = e.clientY; touch.kind = null; sh.classList.add('on'); edge.shootDown = true; try { sh.setPointerCapture(shId); } catch (err) {} });
  sh.addEventListener('pointermove', function (e) { if (e.pointerId !== shId) return; var dx = e.clientX - sx, dy = e.clientY - sy; touch.kind = dy < -30 && -dy > Math.abs(dx) ? 'power' : dx < -30 ? 'finesse' : null; });
  sh.addEventListener('pointerup', shEnd); sh.addEventListener('pointercancel', shEnd);
  bind('tb-thru', function () { edge.through = edge.slide = true; });
  bind('tb-lob', function () { edge.lob = true; });
  bind('tb-skill', function () { if (match && match.state === 'goal') edge.skip = true; else edge.skill = true; });
  bind('tb-run', function () { touch.run = !touch.run; $('tb-run').classList.toggle('on', touch.run); });
  // free-kick spin: push away from the middle of the little ball
  var sp = $('spinpad'), spId = null, spin = function (e) { var r = sp.getBoundingClientRect(); touch.sx = clamp((e.clientX - r.left - r.width / 2) / (r.width * 0.4), -1, 1); touch.sy = clamp(-(e.clientY - r.top - r.height / 2) / (r.height * 0.4), -1, 1); };
  var spEnd = function (e) { if (e.pointerId !== spId) return; spId = null; touch.sx = touch.sy = 0; };
  sp.addEventListener('pointerdown', function (e) { e.preventDefault(); spId = e.pointerId; spin(e); try { sp.setPointerCapture(spId); } catch (err) {} });
  sp.addEventListener('pointermove', function (e) { if (e.pointerId === spId) spin(e); });
  sp.addEventListener('pointerup', spEnd); sp.addEventListener('pointercancel', spEnd);
  addEventListener('pointerdown', function (e) { if (e.pointerType === 'touch') { touch.on = true; setDev('touch'); } }, true);
  try { if (matchMedia('(pointer: coarse)').matches) { touch.on = true; setDev('touch'); } } catch (e) {}
}

/* ------------------------------------------------------------------ per-frame graphics */
var SHAPE = { cross: '<path d="M7.5 7.5l9 9m0-9l-9 9"/>', circle: '<circle cx="12" cy="12" r="5.6"/>', square: '<rect x="7.2" y="7.2" width="9.6" height="9.6"/>', triangle: '<path d="M12 6.2l5.8 10h-11.6z"/>' };
var XBOX = { cross: 'A', circle: 'B', square: 'X', triangle: 'Y', l1: 'LB', r1: 'RB', l2: 'LT', r2: 'RT', touch: 'View', create: 'View', options: 'Menu', l3: 'LS', r3: 'RS' };
var PADNAME = { l1: 'L1', r1: 'R1', l2: 'L2', r2: 'R2', touch: 'Touchpad', options: 'Options', create: 'Create', ls: 'Left stick', rs: 'Right stick', r3: 'R3', l3: 'L3' };
/* A controller button as it looks on the controller being used. */
function glyph(n) {
  if (padWas && padWas.kind === 'xb' && XBOX[n]) return '<span class="pt">' + XBOX[n] + '</span>';
  if (SHAPE[n]) return '<svg class="pg" viewBox="0 0 24 24" role="img" aria-label="' + n + '">' + SHAPE[n] + '</svg>';
  return '<span class="pt">' + PADNAME[n] + '</span>';
}
var HINT_ACT = { pass: 'pass', shoot: 'shoot', through: 'through', lob: 'lob', sprint: 'sprint', swap: 'switch', tackle: 'tackle', slide: 'slide', out: 'keeper', skill: 'skill', skip: 'skip', slow: 'slow', finesse: 'finesse', power: 'power' };
/* The name of a key as short as it can be said. */
function cap(code) { return code ? Binds.label(code).replace(/^(Left|Right) /, '') : '?'; }
function keyOf(act) { return cap((binds.key[HINT_ACT[act] || act] || [])[0]); }
function padOf(act) { return (binds.pad[HINT_ACT[act] || act] || [])[0] || ''; }
/* The four keys that move the player, as one label. */
function moveKeys() {
  var k = ['up', 'left', 'down', 'right'].map(function (a) { return (binds.key[a] || [])[0] || ''; }).join();
  return k === 'ArrowUp,ArrowLeft,ArrowDown,ArrowRight' ? 'Arrows' : k === 'KeyW,KeyA,KeyS,KeyD' ? 'W A S D' : ['up', 'left', 'down', 'right'].map(keyOf).join(' ');
}
function H(act, label) {
  if (dev === 'pad') return '<span>' + (act === 'aim' || act === 'corner' ? glyph('ls') : padOf(act) ? glyph(padOf(act)) : '') + label + '</span>';
  return '<span><kbd>' + (act === 'aim' ? moveKeys() : act === 'corner' ? keyOf('up') + ' ' + keyOf('down') : keyOf(act)) + '</kbd>' + label + '</span>';
}
function myBall(m) { var b = m.ball; return b.owner ? b.owner.team === m.human : b.lastTeam === m.human; }
/* Is this a goal of ours being celebrated? */
function myGoal(m) { return m.state === 'goal' && !!m.party && m.party.team === m.human && !m.party.auto; }
/* One player only: the man I play, or null in any other match. */
function lockMan(m) { return m && !isDemo && m.human >= 0 && m.teams[m.human].lock || null; }
function hintFor(m) {
  if (dev === 'touch' || two) return '';
  var r = m.restart, pen = m.pen();
  if (m.state === 'goal') return (myGoal(m) ? H('aim', 'Run') + H('pass', 'Knee slide') + H('shoot', 'Fist pump') + H('through', 'Backflip') + H('lob', 'Plane') : '') + H('skip', 'Play on');
  if (pen) return pen.human ? H('aim', 'Aim') + H('shoot', 'Press as the ring closes, hold for power') : pen.defend ? H('aim', 'Hold left or right to dive') : '';
  if (m.state === 'shootout') return '';
  if (m.state === 'restart' && r && r.team === m.human && m._mine(m.teams[m.human], r.taker)) {
    if (r.fk) return H('aim', 'Aim and lift') + (dev === 'pad' ? '<span>' + glyph('rs') + 'Spin</span>' : '<span><kbd>' + keyOf('sprint') + '</kbd>+ move: spin</span>') + H('shoot', 'Hold for power') + H('pass', 'Pass') + H('lob', 'Cross');
    return H('aim', 'Aim') + H('pass', 'Pass') + H('lob', 'Lift it') + H('shoot', 'Long ball');
  }
  var me = m.teams[m.human], c = me.ctrl;
  if (me.lock && !c) return m.state === 'full' ? '' : '<span>You are off: the rest runs at four times the speed</span>';
  if (me.lock && m.ball.owner !== c) return m.state !== 'play' ? '' : myBall(m) ? H('pass', 'Call for the ball') + H('through', 'Call for a through ball') + H('lob', 'Call for a cross') + H('sprint', 'Sprint') : H('tackle', 'Tackle') + H('slide', 'Slide') + H('sprint', 'Sprint');      // one player only: no switching, no keeper to call out
  if (myBall(m) && c && m.ball.owner === c && m.ball.x * me.dir > 20 && m._inRange(c)) return H('pass', 'Pass') + H('shoot', 'Shoot') + (dev === 'pad' ? '<span>' + glyph(padOf('finesse')) + '+ ' + glyph(padOf('shoot')) + 'Finesse</span><span>' + glyph(padOf('power')) + '+ ' + glyph(padOf('shoot')) + 'Power</span>' : H('finesse', 'Finesse') + H('power', 'Power')) + H('skill', 'Skill');
  return myBall(m) ? H('pass', 'Pass') + H('shoot', 'Shoot') + H('through', 'Through') + H('lob', 'Lob') + H('skill', 'Skill') + H('sprint', 'Sprint') : H('swap', 'Switch') + H('tackle', 'Tackle') + H('slide', 'Slide') + H('out', 'Keeper') + H('sprint', 'Sprint');
}
var ONE = 'In a player career you play one man only: when a team-mate has the ball, Pass, Through ball and Lob ask him for it.';
var RULES = '<p class="fine">Click a key, then press the new one. Backspace empties it, Esc leaves it. Penalty: aim, press Shoot as the ring closes, hold for power. Free kick: aim and lift, hold Sprint and move for spin. ' + ONE + '</p>';
/* The table of actions with the keys or buttons each is on. Every key is a button: press it, then press the new one. */
function bindRows(d, acts) {
  var grp = '', h = '';
  acts.forEach(function (a) {
    var l = binds[d][a.id] || [], slots = '', i, text = d === 'pad' && a.padText !== undefined ? a.padText : a.text || '';
    if (a.group !== grp) { grp = a.group; h += '<span class="label grp">' + grp + '</span>'; }
    for (i = 0; i <= l.length && i < Binds.SLOTS[d]; i++) {
      var wait = capture && capture.dev === d && capture.act === a.id && capture.slot === i, has = i < l.length;
      slots += '<button type="button" class="bindkey' + (wait ? ' wait' : has ? '' : l.length ? ' add' : ' none') + '" data-dev="' + d + '" data-act="' + a.id + '" data-slot="' + i + '" aria-label="' + esc(a.label + (has ? ': ' + (d === 'pad' ? (PADNAME[l[i]] || l[i]) : Binds.label(l[i])) + ', change' : ': add')) + '">' +
        (wait ? (d === 'pad' ? 'Press a button' : 'Press a key') : has ? (d === 'pad' ? glyph(l[i]) : esc(Binds.label(l[i]).replace(/^Left /, 'L ').replace(/^Right /, 'R '))) : l.length ? '+' : 'None') + '</button>';
    }
    h += '<span>' + a.label + '</span><span class="what">' + text + '</span><span class="slots">' + slots + '</span>';
  });
  return h;
}
function stopCapture() { if (!capture) return; var c = capture; capture = null; refreshHelp(); focusBind(c); }
function focusBind(c) { var el = document.querySelector('#scr-help .bindkey[data-dev="' + c.dev + '"][data-act="' + c.act + '"][data-slot="' + c.slot + '"]') || document.querySelector('#scr-help .bindkey[data-dev="' + c.dev + '"][data-act="' + c.act + '"]'); if (el) setCursor(el); }
/* The key or button just pressed goes on the action being changed; nothing empties the slot. */
function applyCapture(code) {
  var c = capture, r = Binds.assign(binds, c.dev, c.act, c.slot, code), name = code === null ? '' : c.dev === 'pad' ? (PADNAME[code] || code) : Binds.label(code); capture = null;
  if (!r) toast(name + ' cannot be used', 'Pick another');
  else {
    setBinds(r.binds);
    if (r.bumped.length) toast(name + ' is now ' + Binds.action(c.act).label, 'It was taken from ' + r.bumped.map(function (id) { return Binds.action(id).label; }).join(' and '));
  }
  refreshHelp(); focusBind(c);
}
/* Every skill move and celebration, for the controller and the keyboard side by side. Directions are from where your player is facing. */
function skillTable() {
  var g = function (a) { return a === 'ls' || a === 'rs' ? glyph(a) : padOf(a) ? glyph(padOf(a)) : ''; }, k = function (a) { return '<kbd>' + (a === 'move' ? moveKeys() : keyOf(a)) + '</kbd>'; }, rs = g('rs'), O = k('skill');
  var rows = [['Step-over', g('skill'), O], ['Side-step', rs + 'left or right', O + '+ left or right'], ['Drag-back', rs + 'backwards', O + '+ backwards'], ['Knock and run', rs + 'forwards', O + 'while sprinting'],
    ['Roulette \u2605\u2605\u2605', g('slow') + '+ ' + rs + 'left or right', k('slow') + '+ ' + O + '+ left or right'], ['Rainbow flick \u2605\u2605\u2605\u2605', g('slow') + '+ ' + rs + 'forwards', k('slow') + '+ ' + O + '+ forwards'], ['Fake shot', g('shoot') + 'then ' + g('pass'), k('shoot') + 'then ' + k('pass')]];
  var acts = [['Knee slide', g('pass'), k('pass')], ['Fist pump', g('shoot'), k('shoot')], ['Backflip', g('through'), k('through')], ['Plane', g('lob'), k('lob')], ['Run to the fans', g('ls'), k('move')], ['Get on with the game', g('skip'), k('skip')]];
  var body = function (r) { return '<span>' + r[0] + '</span><span>' + r[1] + '</span><span>' + r[2] + '</span>'; };
  var part = function (head, list) { return '<div class="keys"><span class="label">' + head + '</span><span class="label">Controller</span><span class="label">Keyboard</span>' + list.map(body).join('') + '</div>'; };
  var more = [['Driven pass', g('finesse') + '+ ' + g('pass'), k('driven')], ['Shield the ball', g('slow') + 'held, with a man at your back', k('slow') + 'held'], ['Header or volley, first time', g('shoot') + 'let go just before the ball arrives', k('shoot') + 'the same']];
  return '<div class="moves">' + part('With the ball', rows) + part('After you score', acts) + part('More with the ball', more) + '</div>' +
    '<p class="fine">A roulette needs a three-star dribbler and a rainbow flick a four-star one; anybody else does a simpler move instead. A driven pass is hard and flat, and a clumsy first touch lets it run on. A shot or pass on a player\'s weaker foot is less sure: his better foot and his stars are shown under his name during a match.</p>' +
    '<p class="fine">Directions are from where your player is facing. A tackle during a move usually misses. Each move costs a little energy and needs half a second before the next. On touch, push the stick and tap Skill.</p>';
}
function table(rows) {
  return '<span></span><span class="label">With the ball</span><span class="label">Without it</span>' + rows.map(function (r) { return '<span>' + r[0] + '</span><span' + (r[1] ? '' : ' class="none"') + '>' + (r[1] || 'Nothing') + '</span><span>' + (r[2] || r[1]) + '</span>'; }).join('');
}
function refreshHelp() {
  var padName = padWas ? padWas.name : 'DualSense', A = Binds.ACTIONS, usual = Binds.defaults();
  chips('help-tabs', [['key', 'Keyboard'], ['pad', padName], ['touch', 'Touch'], ['skills', 'Skills']], helpTab, function (v) { capture = null; helpTab = v; refreshHelp(); });
  $('help-pad').hidden = helpTab !== 'pad'; $('help-body').hidden = helpTab === 'pad';
  if (helpTab === 'key') {
    var half = A.filter(function (a) { return a.group === 'Move and aim' || a.group === 'With the ball'; }), rest = A.filter(function (a) { return half.indexOf(a) < 0; });
    $('help-body').innerHTML = '<div class="bindcols"><div class="binds">' + bindRows('key', half) + '</div><div class="binds">' + bindRows('key', rest) +
      '<span class="what grp"><kbd>Esc</kbd> pauses and <kbd>M</kbd> switches the sound, whatever else you change.</span><span class="grp"><button type="button" class="chip" id="bind-reset-key"' + (Binds.same(binds, usual, 'key') ? ' disabled' : '') + '>Put the keys back as they were</button></span></div></div>' + RULES;
  } else if (helpTab === 'touch') $('help-body').innerHTML = '<div class="keys">' + table([
    ['Left thumb', 'Drag anywhere on the left to move and aim', 'Move'], ['Pass', 'Pass to the team-mate you aim at', 'Switch player'], ['Shoot', 'Hold for power, then let go. Slide up first for a power shot, or left for a finesse shot', 'Tackle'],
    ['Thru', 'Through ball into space', 'Slide tackle'], ['Lob', 'Lob or cross', 'Nothing'], ['Skill', 'Skill move, in the direction you push', 'Nothing'], ['Run', 'Tap to start or stop sprinting', 'The same']]) + '</div>' +
    '<p class="fine">A penalty: drag to aim, press Shoot as the ring closes and hold for power. A free kick: drag to aim and lift, and push the little ball on the right for spin. When the other side has a penalty, hold left or right to dive. ' + ONE + '</p>';
  else if (helpTab === 'skills') $('help-body').innerHTML = skillTable();
  else {
    $('pad-keys').innerHTML = bindRows('pad', A.filter(function (a) { return a.pad; })) +
      '<span class="what grp">' + glyph('ls') + 'moves and aims; ' + glyph('rs') + 'does skill moves, picks the player on that side, and spins a free kick.</span><span class="grp"><button type="button" class="chip" id="bind-reset-pad"' + (Binds.same(binds, usual, 'pad') ? ' disabled' : '') + '>Put the buttons back as they were</button></span>';
    chips('o-rumble', [[true, 'On'], [false, 'Off']], st.settings.rumble, function (v) { st.settings.rumble = v; refreshHelp(); });
    var ok = Pads.Direct.allowed(), on = !!(direct && direct.dev);
    $('pad-direct').hidden = !ok || on;
    $('pad-direct-note').textContent = on ? 'Triggers and light bar are on. R2 pushes back harder as your player tires, and the light shows your team\'s colour.'
      : ok ? 'Adds resistance to R2 and L2 and puts your team\'s colour on the light bar. Your browser will ask which controller to use.'
      : 'Adaptive triggers and the light bar only work when the game is opened as a page of its own in Chrome or Edge. Everything else works here.';
  }
}
/* Light up the drawing with whatever is being pressed. */
function tickTester() {
  if (cur !== 'help' || helpTab !== 'pad') return;
  var s = padWas, l = document.querySelectorAll('#scr-help [data-b]');
  setText('pad-status', s ? s.name + ' connected' : Pads.blocked('gamepad') ? NOPADS : 'No controller yet. Connect it, then press any button');
  for (var i = 0; i < l.length; i++) { var n = l[i].getAttribute('data-b'), on = !!s && (n === 'l2' || n === 'r2' ? s[n] > 0.08 : !!s[n]); if (l[i].classList.contains('on') !== on) l[i].classList.toggle('on', on); }
  $('dot-l').setAttribute('cx', 108 + (s ? s.lx * 14 : 0)); $('dot-l').setAttribute('cy', 130 - (s ? s.ly * 14 : 0));
  $('dot-r').setAttribute('cx', 192 + (s ? s.rx * 14 : 0)); $('dot-r').setAttribute('cy', 130 - (s ? s.ry * 14 : 0));
}
function openHelp(from) { helpFrom = from; helpTab = dev === 'pad' || dev === 'touch' ? dev : 'key'; cache['pad-status'] = null; refreshHelp(); show('help'); }

function footLine(p) { return p.role === 'GK' ? '' : (p.foot === 'L' ? 'Left' : 'Right') + '\u00a0foot \u00b7 weak\u00a0' + STARS.slice(0, p.wf || 2) + ' \u00b7 skills\u00a0' + STARS.slice(0, p.stars || 1); }      // if the line has to fold, it folds at a dot, never inside a part
var STARS = '\u2605\u2605\u2605\u2605\u2605';
function hud(dt, ctrl, ctrl2) {
  var m = match;
  setText('s-clock', m.state === 'shootout' || m.pens ? 'PENS' : m.clockText());
  setText('s-half', m.state === 'shootout' || m.pens ? '' : ['1st', '2nd', 'ET1', 'ET2'][m.half - 1]);
  if (drill) { setText('s-clock', drill.kick + '/' + drill.n); setText('s-half', 'FK'); }
  setText('s-g0', String(m.teams[0].score)); setText('s-g1', String(m.teams[1].score));
  if (ctrl) {
    setText('me-name', ctrl.num + ' ' + ctrl.name); setText('me-pos', ROLE[ctrl.role] + (match.teams[ctrl.team].data.players[ctrl.idx].r ? ' \u00b7 ' + ctrl.ovr : ''));
    var w = Math.round(ctrl.stamina * 20) * 5 + '%'; if (cache.st !== w) { cache.st = w; $('me-st').style.width = w; }
    setText('me-foot', footLine(ctrl));
  }
  if (ctrl2) {
    setText('me2-foot', footLine(ctrl2));
    setText('me2-name', ctrl2.num + ' ' + ctrl2.name); setText('me2-pos', ROLE[ctrl2.role] + (match.teams[ctrl2.team].data.players[ctrl2.idx].r ? ' \u00b7 ' + ctrl2.ovr : ''));
    var w2 = Math.round(ctrl2.stamina * 20) * 5 + '%'; if (cache.st2 !== w2) { cache.st2 = w2; $('me2-st').style.width = w2; }
  }
  if (dev === 'touch') {
    var mine = myBall(m) || m.state !== 'play', w4 = myGoal(m) ? ['Knees', 'Fist', 'Flip', 'Plane', 'Play on'] : m.state === 'goal' ? ['', '', '', '', 'Play on'] : lockMan(m) && m.state === 'play' && m.ball.owner !== ctrl ? (mine ? ['Call', '', 'Thru', 'Cross', ''] : ['', 'Tackle', 'Slide', '', '']) : mine ? ['Pass', touch.kind === 'power' ? 'Power' : touch.kind === 'finesse' ? 'Curl' : 'Shoot', 'Thru', 'Lob', 'Skill'] : ['Switch', 'Tackle', 'Slide', '', ''];
    ['tb-pass', 'tb-shoot', 'tb-thru', 'tb-lob', 'tb-skill'].forEach(function (id, i) { setText(id, w4[i]); $(id).style.opacity = w4[i] ? '' : '0.35'; });
  }
  var spinOn = dev === 'touch' && myFreeKick(); if (cache.spin !== spinOn) { cache.spin = spinOn; $('spinpad').hidden = !spinOn; if (!spinOn) touch.sx = touch.sy = 0; }
  var h = hintFor(m); if (h !== lastHint) { lastHint = h; $('hint').innerHTML = h; $('hint').hidden = !h; }
  if (m.so) {
    var key = m.so.log[0].join('') + '|' + m.so.log[1].join('');
    if (cache.pens !== key) {
      cache.pens = key;
      for (var t = 0; t < 2; t++) {
        var n = Math.max(5, m.so.log[t].length), s = '';
        for (var i = Math.max(0, n - 7); i < n; i++) s += '<i class="' + (m.so.log[t][i] === undefined ? '' : m.so.log[t][i] ? 'y' : 'n') + '"></i>';
        $('pd' + t).innerHTML = s;
      }
    }
  }
  var b = m.ball, ex = clamp((Math.abs(b.x) - 22) / 30, 0, 1);
  if (m.state === 'play') snd.crowd(0.2 + ex * 0.35);
}

function frame(ts) {
  requestAnimationFrame(frame);
  var dt = Math.min(0.05, ((ts - last) / 1000) || 0); last = ts;
  if (document.hidden || !match) return;
  pollPad(dt); tickBuzz(dt); tickDirect(); tickTester(); watchGfx();
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').classList.remove('on'); }
  tickPresent(dt);
  if (capture) { capture.t -= dt; if (capture.t <= 0) stopCapture(); }
  if (!paused) {
    var lk = lockMan(match), gone = !!lk && lk.off && (match.state === 'play' || match.state === 'restart'), scale = (match.state === 'goal' && match.stateT < 0.4) ? 0.35 : gone ? 4 : 1;      // sent off with one player only: nothing is left for me to do, so the rest goes by at four times the speed
    if (gone && !cache.gone) { cache.gone = true; banner('You are off', 'The rest of the match runs at four times the speed', 4); }
    if (!replay) acc += dt * scale;
    var n = 0, cm = match, most = gone ? 9 : 5;
    while (acc >= STEP && n < most && match === cm && !replay) { tick(); acc -= STEP; n++; }
    if (n === most) acc = 0;
    if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) $('banner').classList.remove('on'); }
    if (lowerT > 0) { lowerT -= dt; if (lowerT <= 0) $('lower').classList.remove('on'); }
    if (fullT > 0) { fullT -= dt; if (fullT <= 0) { fullT = -1; showBreak(); } }
    tickFans(dt);
    if (demoT > 0) { demoT -= dt; if (demoT <= 0 && isDemo) startDemo(); }
  }
  if (breakLock > 0) { breakLock -= dt; if (breakLock <= 0) $('b-br-go').disabled = false; }
  if (replay) {      // the match waits while the clip plays; the fans carry on
    var view = replay.clip.advance(dt); $('replay-bar').style.width = Math.round(replay.clip.progress * 100) + '%';
    R.draw(view, dt, { hud: false, names: st.settings.names, zoom: 1.3 });
    if (replay.clip.done) endReplay();
    return;
  }
  var ctrl = (!isDemo && match.human >= 0) ? match.teams[match.human].ctrl : null, hint = null, aim = null;
  if (ctrl && match.state === 'play' && match.ball.owner === ctrl && !match.ball.held) {
    var i = match.input, dx = i.mx, dy = i.my;
    if (Math.abs(dx) + Math.abs(dy) < 0.25) { dx = Math.cos(ctrl.face); dy = Math.sin(ctrl.face); }
    hint = match._pickPassTarget(ctrl, dx, dy, 'pass');
  }
  if (!isDemo) aim = match.aimNow();
  var ctrl2 = two ? match.teams[1 - match.human].ctrl : null, bhd = match.behind;
  if (two && bhd && bhd.taker && bhd.taker.team !== match.human) { var swp = ctrl; ctrl = ctrl2; ctrl2 = swp; }      // seen from behind the ball, the marked man is the one taking it
  R.draw(match, paused ? 0 : dt, { hud: !isDemo, radar: !(innerHeight > innerWidth && document.body.classList.contains('lineup')), spinAt: dev === 'touch' ? [innerWidth - 74, innerHeight - 228] : null, ctrl: ctrl, ctrl2: ctrl2, hint: two ? null : hint, aim: aim, aim2: two ? match.aimNow(1 - match.human) : null, names: isDemo ? 'off' : st.settings.names, lock: lockMan(match) });
  if (!isDemo) hud(dt, ctrl, ctrl2);
  if (confetti) tickConfetti(dt);
}

/* ------------------------------------------------------------------ boot */
/* Something going wrong while the save is read must not stop the game from starting. What was stored is put aside under another
   name (it is not thrown away), the game starts as new, and the error is reported so that it does not go unnoticed. */
function loadFailed(e) {
  try { var raw = localStorage.getItem(KEY); if (raw) localStorage.setItem(KEY + '-unread', raw); } catch (x) {}
  if (!st.club) st.club = Cards.newClub(POOL, freshRng());
  clubMade = true; clubSync();
  if (!T[st.settings.team]) st.settings.team = idx('rma'); if (!T[st.settings.opp] || st.settings.opp === st.settings.team) st.settings.opp = st.settings.team === idx('fen') ? idx('gal') : idx('fen');
  try { console.error('Floodlight Cup: the saved game could not be read and has been put aside. ' + (e && e.message ? e.message : e)); } catch (x) {}
}
function boot(data) {
  try { load(data); } catch (e) { loadFailed(e); }
  if (clubMade) save();      // only now: saving earlier would write the game back without what had not been read yet
  R = R2 = new Renderer($('pitch'));
  var css = getComputedStyle(document.documentElement), fam = css.getPropertyValue('--display') || 'sans-serif', body = css.getPropertyValue('--body') || 'sans-serif';
  setFonts(fam, body); useGfx(wantGfx());
  if (document.fonts && document.fonts.load) {
    // Turkish capitals live in a separate part of the font: ask for them by name before painting the banners again
    Promise.all([document.fonts.load('900 40px ' + fam, 'ABC'), document.fonts.load('900 40px ' + fam, 'İŞĞı'), document.fonts.load('600 13px ' + body, 'Aş'), document.fonts.load('700 13px ' + body, 'Aş')]).then(function () { setFonts(fam); }, function () {});
    document.fonts.ready.then(function () { setFonts(fam); });
  }
  snd.muted = !st.settings.sound; $('t-sound').textContent = st.settings.sound ? 'SND' : 'OFF';
  refreshTeams(); refreshTitle(); setupTouch();
  startDemo(); show('title');

  var click = function (id, fn) { $(id).addEventListener('click', function () { snd.init(); snd.ui(); fn(); }); };
  click('b-cup', function () { mode = 'cup'; refreshTeams(); show('teams'); });
  click('b-quick', function () { mode = 'quick'; refreshTeams(); show('teams'); });
  click('b-train', openTrain); click('b-tr-back', function () { refreshTitle(); show('title'); });
  click('b-tr-fk', function () { startMatch({ home: st.settings.team, away: st.settings.opp, human: 0, knockout: false, drill: 'fk' }); });
  click('b-tr-pens', function () { startMatch({ home: st.settings.team, away: st.settings.opp, human: 0, knockout: true, drill: 'pens' }); });
  click('b-dr-again', function () { startMatch(lastOpts); }); click('b-dr-menu', function () { paused = false; startDemo(); refreshTitle(); show('title'); });
  click('b-career', function () { openCareer('man'); }); click('b-pro', function () { openCareer('pro'); }); click('b-ca-me', function () { meBack = 'career'; openMe(); }); click('b-ca-back', function () { refreshTitle(); show('title'); }); click('b-ca-play', caPlay); click('b-ca-sim', caSim); click('b-ca-tac', function () { openTactics('career'); }); click('b-ca-end', caEnd);
  click('ca-sheet-close', closeCaSheet); click('b-ca-best', function () { Career.best(world(), CA()); caChanged(); });
  $('ca-sheet').addEventListener('click', function (e) { if (e.target === $('ca-sheet')) closeCaSheet(); });
  click('b-club', openClub); click('b-cl-back', function () { refreshTitle(); show('title'); }); click('cl-sheet-close', closeSheet); click('b-cl-ok', closeSheet);
  click('b-cl-ok-best', function () { Cards.best(st.club, POOL); clubTab = 'eleven'; $('cl-sheet').hidden = true; sheetBack = null; clubChanged(); focusFirst($('scr-club')); });
  click('b-cl-best', function () { Cards.best(st.club, POOL); clubChanged(); });
  click('b-cl-play', function () { var k = clubIdx(); mode = 'quick'; if (st.settings.team !== k) setTeam('a', k); refreshTeams(); show('teams'); });
  $('cl-sheet').addEventListener('click', function (e) { if (e.target === $('cl-sheet')) closeSheet(); });
  $('cl-name').addEventListener('input', function () { st.club.name = Cards.cleanName(this.value) || 'My Squad'; clubChanged(); });
  $('cl-short').addEventListener('input', function () { st.club.short = Cards.cleanShort(this.value, st.club.name, trText(st.club.name)); clubChanged(); });
  click('b-me', function () { meBack = 'title'; openMe(); }); click('b-mp-done', function () { var me = meNow(); me.name = Modes.tidy(me).name; proSync(); save(); if (meBack === 'career') { meBack = 'title'; openCareer(); setCursor($('b-ca-me')); } else { refreshTitle(); show('title'); } });
  $('mp-name').addEventListener('input', function () { var me = meNow(); me.name = $('mp-name').value; me.name = Modes.tidy(me).name; save(); fillMe(); });
  [['mp-num', function (d) { var me = meNow(); me.num = clamp(me.num + d, 1, 99); }], ['mp-swap', function (d) { var me = meNow(); me.swap = (me.swap - 1 + d + 10) % 10 + 1; }]].forEach(function (sp) {
    var go = function (d) { return function () { snd.ui(); sp[1](d); save(); fillMe(); }; }; click(sp[0] + '-prev', go(-1)); click(sp[0] + '-next', go(1)); click(sp[0], go(1)); });
  click('b-two', function () { mode = 'versus'; refreshTeams(); show('teams'); });
  ['league', 'tour'].forEach(function (k) { click('b-' + k, function () { if (compLive(k)) showComp(k); else { mode = k; refreshTeams(); show('teams'); } }); });
  click('b-cp-play', compPlay); click('b-cp-sim', compSim);
  click('b-cp-quit', function () { stopConfetti(); refreshTitle(); show('title'); });
  click('b-cp-new', function () { stopConfetti(); mode = compKind; refreshTeams(); show('teams'); });
  click('b-continue', function () { showCup(); });
  click('b-help', function () { openHelp('title'); });
  click('b-help-ok', function () { capture = null; show(helpFrom); });
  click('b-back', function () { show('title'); });
  ['a', 'b'].forEach(function (x) {
    click(x + '-lg-prev', function () { stepLeague(x, -1); }); click(x + '-lg-next', function () { stepLeague(x, 1); });
    click(x + '-tm-prev', function () { stepTeam(x, -1); }); click(x + '-tm-next', function () { stepTeam(x, 1); });
    click(x + '-lg', function () { openPicker(x, 'lg'); }); click(x + '-tm', function () { openPicker(x, 'tm'); });
  });
  click('pk-close', closePicker);
  $('picker').addEventListener('click', function (e) { if (e.target === $('picker')) closePicker(); });
  click('b-squad', function () { if (T[st.settings.team].group === 'mine') openClub(); else openSquad(); }); click('b-tactics', function () { openTactics('teams'); }); click('b-p-tactics', function () { openTactics('pause'); });
  click('b-tc-back', function () { if (tacFrom === 'pause') { pauseOpts(); show('pause'); setCursor($('b-p-tactics')); } else if (tacFrom === 'career') { fillCareer(); show('career'); setCursor($('b-ca-tac')); } else { refreshTeams(); show('teams'); setCursor($('b-tactics')); } });
  ['pen', 'fk', 'corner'].forEach(function (k) { click('tc-' + k + '-prev', function () { stepTaker(k, -1); }); click('tc-' + k + '-next', function () { stepTaker(k, 1); }); click('tc-' + k, function () { stepTaker(k, 1); }); });
  click('b-sq-ok', closeSquad);
  click('b-sq-reset', function () { delete st.squads[T[st.settings.team].id]; save(); openSquad(); });
  click('b-start', function () {
    if (mode === 'cup') { newCup(); refreshTitle(); showCup(); }
    else if (mode === 'league' || mode === 'tour') { newComp(mode); refreshTitle(); showComp(mode); }
    else if (mode === 'versus') startMatch({ home: st.settings.team, away: st.settings.opp, human: 0, knockout: false, two: true });
    else startMatch({ home: st.settings.team, away: st.settings.opp, human: 0, knockout: false });
  });
  click('b-cup-play', cupPlay);
  click('b-cup-quit', function () { stopConfetti(); refreshTitle(); show('title'); });
  $('b-br-go').addEventListener('click', breakGo);
  click('b-br-alt', function () { startMatch(lastOpts); }); click('b-br-hl', function () { playHighlight(0); });
  click('b-resume', togglePause);
  click('b-p-help', function () { openHelp('pause'); });
  click('b-subs', openSubs); click('b-sub-ok', makeSub); click('b-sub-back', function () { pauseOpts(); show('pause'); });
  click('b-replay', function () { if (startReplay('instant')) show(''); else toast('Nothing to show yet', 'Play a little first'); });
  $('replay').addEventListener('pointerdown', function (e) { e.preventDefault(); endReplay(); });
  $('pitch').addEventListener('pointerdown', function () { if (replay) endReplay(); });
  $('scr-help').addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('.bindkey') : null, reset = e.target.id === 'bind-reset-key' ? 'key' : e.target.id === 'bind-reset-pad' ? 'pad' : '';
    if (b) { snd.init(); snd.ui(); capture = { dev: b.getAttribute('data-dev'), act: b.getAttribute('data-act'), slot: +b.getAttribute('data-slot'), t: 8 }; refreshHelp(); focusBind(capture); }
    else if (reset) { var d = Binds.defaults(), nb = { key: binds.key, pad: binds.pad }; nb[reset] = d[reset]; capture = null; setBinds(Binds.merge(nb)); refreshHelp(); setCursor($('b-help-ok')); toast(reset === 'key' ? 'Keys are back as they were' : 'Buttons are back as they were', ''); }
    else if (capture) stopCapture();
  });
  click('b-restart', function () { startMatch(lastOpts); });
  click('b-quit', function () { paused = false; startDemo(); refreshTitle(); show('title'); });
  click('t-pause', togglePause);
  $('t-cheer').addEventListener('click', function () { cheerNow(); this.blur(); });
  $('cheer-in').addEventListener('input', function () { snd.stopPreview(); typeCheer(); });
  $('cheer-in').addEventListener('change', function () { this.blur(); refreshCheer(); });
  $('cheer-play').addEventListener('click', function () { snd.init(); hearCheer(); });
  $('cheer-reset').addEventListener('click', function () { snd.stopPreview(); delete st.cheers[T[st.settings.team].id]; refreshCheer(); save(); setCursor($('cheer-play')); });
  $('pad-test').addEventListener('click', function () {
    var can = (direct && direct.dev) || Pads.canRumble(padGp);
    if (!padWas) toast('No controller yet', 'Connect it, then press any button'); else if (!can) toast('No vibration here', 'This browser does not offer it for this controller');
    else if (!st.settings.rumble) toast('Vibration is off', 'Switch it on first'); else { dev = 'pad'; buzzes = [[0, 0.9, 0.6, 260], [0.34, 0.7, 0.5, 220], [0.68, 1, 0.8, 420]]; }
  });
  $('pad-direct').addEventListener('click', function () {
    direct = direct || new Pads.Direct();
    direct.ask().then(function (ok) { toast(ok ? 'Triggers and light bar are on' : 'No controller chosen', ok ? 'Feel R2 during a match' : 'Pick the DualSense in the browser\'s list'); refreshHelp(); },
      function () { toast('Could not reach the controller', 'Close other apps that use it, such as Steam, and try again'); });
  });
  if (Pads.Direct.allowed()) {
    direct = new Pads.Direct(); direct.resume().catch(function () {});
    navigator.hid.addEventListener('disconnect', function (e) { if (direct.dev === e.device) { direct.close(); refreshHelp(); } });
  }
  addEventListener('focusin', function (e) { if (e.target.tagName === 'BUTTON' && cur && $('scr-' + cur).contains(e.target)) setCursor(e.target); });
  // browsers hold sound back until the player does something
  ['pointerdown', 'keydown'].forEach(function (n) { addEventListener(n, function () { if (snd.ctx && snd.ctx.state === 'suspended') snd.init(); }, true); });
  $('t-sound').addEventListener('click', toggleSound);
  $('t-full').addEventListener('click', function () {
    try {
      if (document.fullscreenElement) document.exitFullscreen();
      else { var p = document.documentElement.requestFullscreen(); if (p && p.catch) p.catch(function () {}); }
    } catch (e) {}
  });
  layMode(); addEventListener('resize', function () { layMode(); R.resize(); if (confetti) { confetti.cv.width = confetti.cv.clientWidth; confetti.cv.height = confetti.cv.clientHeight; } });
  if (window.claude && window.claude.hot && window.claude.hot.snapshot) { try { window.claude.hot.snapshot(function () { return st; }); } catch (e) {} }
  requestAnimationFrame(frame);
}

/* test hook: lets a script step the match without waiting for real time; a replay on screen plays through at the same pace */
function hookStep() { if (replay) { replay.clip.advance(STEP); if (replay.clip.done) endReplay(); } else tick(); }
window.__fc = {
  get match() { return match; }, get R() { return R; }, st: st,
  advance: function (sec) { var n = Math.round(sec * 60); for (var i = 0; i < n && match; i++) hookStep(); },
  until: function (fn, maxSec) { var n = 0, lim = (maxSec || 60) * 60; while (n < lim && match && !fn(match)) { hookStep(); n++; } return n / 60; },
  get replay() { return replay; }, get binds() { return binds; }, get capture() { return capture; },
  press: function (name) { edge[name] = true; }, keys: function () { return keys; }, screen: function () { return cur; },
  get fans() { return fans; }, sound: snd, teams: T, pool: POOL, world: world, get career() { return st.career; }, set career(c) { st.career = c; }, get pro() { return st.pro; }, set pro(c) { st.pro = c; }, get caMode() { return caMode; }, hint: function () { return match ? hintFor(match).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : ''; }, luck: function (seed) { packRng = Sim.makeRng(seed); },
  showComp: function (k) { showComp(k); }, cycleTactic: cycleTactic, get drill() { return drill; }, get highlights() { return highlights; }, get booth() { return booth; }, get two() { return two; }, seats: function () { return seatNow; },
  /* put a team on each side, by name or scoreboard code */
  pick: function (home, away) {
    var find = function (q) { var i; for (i = 0; i < T.length; i++) if (T[i].name === q || T[i].short === q) return i; for (i = 0; i < T.length; i++) if (T[i].name.indexOf(q) >= 0) return i; return -1; };
    if (home) setTeam('a', find(home)); if (away) setTeam('b', find(away));
  }
};

/* On its own web address the game can be put on a phone's home screen and played with no connection, and the screen is kept awake
   while a match is on. None of this applies inside another page, where the files below are not there to fetch. */
(function () {
  var own = false; try { own = window.top === window; } catch (e) {}
  if (own && /^https?:$/.test(location.protocol)) {
    var l = document.createElement('link'); l.rel = 'manifest'; l.href = 'manifest.webmanifest'; document.head.appendChild(l);
    var a = document.createElement('link'); a.rel = 'apple-touch-icon'; a.href = 'icons/icon-192.png'; document.head.appendChild(a);
    if ('serviceWorker' in navigator) window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
  var lock = null;
  function awake() {
    if (lock || !navigator.wakeLock || document.hidden || !match || isDemo) return;
    try { navigator.wakeLock.request('screen').then(function (w) { lock = w; w.addEventListener('release', function () { lock = null; }); }).catch(function () {}); } catch (e) {}
  }
  ['pointerdown', 'keydown', 'visibilitychange'].forEach(function (n) { document.addEventListener(n, awake, true); });
  window.addEventListener('gamepadconnected', awake);
})();

if (window.claude && window.claude.hot && window.claude.hot.ready) window.claude.hot.ready(boot);
else boot((window.claude && window.claude.hot && window.claude.hot.data) || {});
})();
