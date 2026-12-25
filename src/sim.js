/* Floodlight Cup: match simulation. No DOM in this file, so it also runs under Node for tests.
   World: X along the pitch (-52.5..52.5), Y across it (-34..34, +Y is the far touchline), Z up. Metres, seconds. */
(function (root) {
'use strict';

var HX = 52.5, HY = 34, GOAL_HALF = 3.66, GOAL_H = 2.44, BOX_X = 16.5, BOX_HY = 20.16, SIX_X = 5.5, PEN = 11, CIRCLE = 9.15, G = 9.81;
var C = { HX: HX, HY: HY, GOAL_HALF: GOAL_HALF, GOAL_H: GOAL_H, BOX_X: BOX_X, BOX_HY: BOX_HY, SIX_X: SIX_X, PEN: PEN, CIRCLE: CIRCLE };

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function hyp(x, y) { return Math.sqrt(x * x + y * y); }
function lerp(a, b, t) { return a + (b - a) * t; }
function wrapPi(a) { while (a > Math.PI) a -= 6.283185307; while (a < -Math.PI) a += 6.283185307; return a; }
/* Which foot a player favours. Nobody's was looked up: the well-known left-footers below are left-footed, so is a defender on the left
   side, and everybody else is taken to be right-footed. The first list is for defenders, the second for everyone further forward. */
var LEFT_MEN = ['robertson', 'theo hernández', 'theo', 'davies', 'nuno mendes', 'gvardiol', 'grimaldo', 'cucurella', 'dimarco', 'bastoni', 'zinchenko', 'shaw', 'aké', 'laporte', 'alaba', 'chilwell', 'schlotterbeck', 'raum', 'van de ven', 'guerreiro', 'sosa', 'balde', 'carreras'];
var LEFT_FWD = ['messi', 'salah', 'yamal', 'lamine yamal', 'saka', 'foden', 'ødegaard', 'griezmann', 'mahrez', 'di maría', 'dybala', 'bernardo silva', 'bernardo', 'raphinha', 'haaland', 'tadić', 'talisca', 'ziyech', 'palmer', 'kudus', 'güler', 'arda güler',
  'olise', 'kubo', 'doan', 'lee kang-in', 'antony', 'malcom', 'asensio', 'havertz', 'lukaku', 'vlahović', 'fabián ruiz', 'fabián', 'adeyemi', 'xhaka', 'pedro neto', 'trincão', 'oyarzabal', 'camavinga', 'endrick', 'sørloth'];
function footOf(name, role, slotY) {
  var n = String(name || '').toLowerCase();
  if (role === 'DEF') return LEFT_MEN.indexOf(n) >= 0 || slotY > 0.55 ? 'L' : 'R';
  return role !== 'GK' && LEFT_FWD.indexOf(n) >= 0 ? 'L' : 'R';
}
/* How good the other foot is, two stars to five: better players are better with it, and one in four has a star more than his level gives. */
function weakOf(name, ovr) { var h = 0, n = String(name || ''); for (var i = 0; i < n.length; i++) h = (h * 31 + n.charCodeAt(i)) % 9973; return clamp((ovr >= 88 ? 4 : ovr >= 78 ? 3 : 2) + (h % 4 === 0 ? 1 : 0), 2, 5); }
function makeRng(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    var t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/* Formation slots for a team attacking +X: [role, x (-1 own goal .. 1), y (-1..1)] */
var D4 = [['DEF', -0.64, -0.7], ['DEF', -0.7, -0.24], ['DEF', -0.7, 0.24], ['DEF', -0.64, 0.7]];
var FORMATIONS = {
  '4-4-2': [['GK', -1, 0]].concat(D4, [['MID', -0.14, -0.74], ['MID', -0.22, -0.24], ['MID', -0.22, 0.24], ['MID', -0.14, 0.74], ['FWD', 0.4, -0.2], ['FWD', 0.4, 0.2]]),
  '4-3-3': [['GK', -1, 0]].concat(D4, [['MID', -0.26, 0], ['MID', -0.12, -0.36], ['MID', -0.12, 0.36], ['FWD', 0.34, -0.66], ['FWD', 0.44, 0], ['FWD', 0.34, 0.66]]),
  '3-5-2': [['GK', -1, 0], ['DEF', -0.7, -0.42], ['DEF', -0.74, 0], ['DEF', -0.7, 0.42], ['MID', -0.1, -0.8], ['MID', -0.2, -0.32], ['MID', -0.28, 0], ['MID', -0.2, 0.32], ['MID', -0.1, 0.8], ['FWD', 0.4, -0.2], ['FWD', 0.4, 0.2]],
  '4-2-3-1': [['GK', -1, 0]].concat(D4, [['MID', -0.32, -0.22], ['MID', -0.32, 0.22], ['FWD', 0.26, -0.66], ['MID', 0.1, 0], ['FWD', 0.26, 0.66], ['FWD', 0.46, 0]])      // the wide men are forwards
};

/* What changes with difficulty. It applies to the side the player is up against; `mates` is the player's own side, the same at every level. */
var DIFF = {
  easy:   { speed: 0.89, think: 0.46, passNoise: 1.7, shotNoise: 2.2, tackle: 0.6, tk: -0.28, react: 0.12, flair: 0.25, mark: 0.35, press: 0.7, offsideErr: 0.5, gkErr: 2.0, pen: 0.34, runs: 0 },
  normal: { speed: 0.95, think: 0.30, passNoise: 1.1, shotNoise: 1.45, tackle: 1.2, tk: -0.14, react: 0.04, flair: 0.5, mark: 0.50, press: 1.0, offsideErr: 0.25, gkErr: 1.0, pen: 0.46, runs: 0 },
  hard:   { speed: 1.04, think: 0.17, passNoise: 0.8, shotNoise: 0.85, tackle: 3.1, tk: 0.06, react: 0.0, flair: 0.8, mark: 0.75, press: 1.2, offsideErr: 0.1, gkErr: 0.75, pen: 0.58, runs: 1 },
  legend: { speed: 1.08, think: 0.10, passNoise: 0.6, shotNoise: 0.62, tackle: 4.2, tk: 0.14, react: 0.0, flair: 0.95, mark: 0.90, press: 1.35, offsideErr: 0.04, gkErr: 0.6, pen: 0.68, runs: 1 },
  mates:  { speed: 0.99, think: 0.30, passNoise: 1.1, shotNoise: 1.25, tackle: 1.7, tk: -0.02, react: 0.03, flair: 0.5, mark: 0.60, press: 1.0, offsideErr: 0.25, gkErr: 0.95, pen: 0.46, runs: 1 },
  /* My team-mates when I play one man only. They have the ball most of the time, so they are about as good as the side they
     face: a little better on Easy, level on Normal, a little worse on Hard, and a level below on Legend. */
  lockEasy:   { speed: 0.91, think: 0.42, passNoise: 1.6, shotNoise: 2.0, tackle: 0.8, tk: -0.24, react: 0.1, flair: 0.3, mark: 0.40, press: 0.8, offsideErr: 0.45, gkErr: 1.8, pen: 0.36, runs: 0 },
  lockNormal: { speed: 0.95, think: 0.30, passNoise: 1.1, shotNoise: 1.45, tackle: 1.2, tk: -0.14, react: 0.04, flair: 0.5, mark: 0.50, press: 1.0, offsideErr: 0.25, gkErr: 1.0, pen: 0.46, runs: 0 },
  lockHard:   { speed: 1.02, think: 0.2, passNoise: 0.9, shotNoise: 1.0, tackle: 2.6, tk: 0.02, react: 0.01, flair: 0.7, mark: 0.68, press: 1.15, offsideErr: 0.14, gkErr: 0.82, pen: 0.55, runs: 1 },
  lockLegend: { speed: 1.04, think: 0.17, passNoise: 0.8, shotNoise: 0.85, tackle: 3.1, tk: 0.06, react: 0.0, flair: 0.8, mark: 0.75, press: 1.2, offsideErr: 0.1, gkErr: 0.75, pen: 0.58, runs: 1 }
};

/* Skill moves. dur: seconds. safe: the part of the move, 0 to 1, in which a challenge usually fails. cost: energy. */
var SKILLS = {
  step:  { label: 'Step-over',     dur: 0.46, safe: [0.08, 0.85], cost: 0.04 },
  side:  { label: 'Side-step',     dur: 0.34, safe: [0, 0.95],    cost: 0.06 },
  back:  { label: 'Drag-back',     dur: 0.42, safe: [0, 0.85],    cost: 0.06 },
  knock: { label: 'Knock and run', dur: 0.30, safe: [0, 1],       cost: 0.08 },
  spin:  { label: 'Roulette',      dur: 0.62, safe: [0.04, 0.92], cost: 0.10 },
  flick: { label: 'Rainbow flick', dur: 0.55, safe: [0, 1],       cost: 0.13 },
  fake:  { label: 'Fake shot',     dur: 0.36, safe: [0, 0.9],     cost: 0.03 },
  wind:  { label: 'Power shot',    dur: 0.42, safe: [2, 2],       cost: 0 }       // the wind-up of a power shot: never safe
};
var DIVE_AT = 0.5;      // seconds before the ball arrives at which a goalkeeper leaves his feet
/* The three ways of shooting. Speed is v0 + v1 x power; spread scales the error; inset is how far inside the post it aims;
   z0 + z1 x power is the height; curl is how hard the ball bends, in radians a second; wind is the wind-up, in seconds. */
var SHOTS = {
  normal:  { v0: 20,   v1: 11,  spread: 1,    inset: 0.95, z0: 0.35, z1: 1.35 },
  finesse: { v0: 16.5, v1: 6.5, spread: 0.7,  inset: 0.75,  z0: 0.5,  z1: 1.0, curl: 0.24, label: 'Finesse shot' },
  power:   { v0: 33,   v1: 5,   spread: 1.75, inset: 1.9,  z0: 0.6,  z1: 1.5, wind: 0.42, label: 'Power shot' }
};
/* Goal celebrations and how long each lasts. */
var ACTS = { knees: 1.9, pump: 1.6, flip: 0.95, plane: 2.4 }, ACT_LIST = ['knees', 'plane', 'pump', 'flip'];

/* Free-flight ball physics. Shared by the real ball and by the look-ahead used for AI. */
function ballStep(s, dt) {
  var sp = Math.sqrt(s.vx * s.vx + s.vy * s.vy);
  if (s.curl) {      // a curling ball turns as it flies, and stops turning once it is rolling
    var w = s.curl * dt, cw = Math.cos(w), sw = Math.sin(w), rx = s.vx * cw - s.vy * sw; s.vy = s.vx * sw + s.vy * cw; s.vx = rx;
    if (s.z <= 0.02 && Math.abs(s.vz) <= 0.5) s.curl *= Math.max(0, 1 - 3 * dt);
  }
  if (s.z > 0.02 || Math.abs(s.vz) > 0.5) {
    s.vz -= (G + (s.dip || 0)) * dt;      // top spin pulls the ball down
    var k = Math.max(0, 1 - 0.006 * sp * dt);
    s.vx *= k; s.vy *= k;
    s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
    if (s.z <= 0) {
      s.z = 0; s.dip = 0;
      if (s.vz < -1.6) { s.vz = -s.vz * 0.5; s.vx *= 0.8; s.vy *= 0.8; } else s.vz = 0;
    }
  } else {
    s.z = 0; s.vz = 0;
    if (sp > 0) {
      var ns = Math.max(0, sp - (2.4 + 0.004 * sp * sp) * dt), kk = ns / sp;
      s.vx *= kk; s.vy *= kk;
    }
    s.x += s.vx * dt; s.y += s.vy * dt;
  }
}

/* Launch speed for a lofted ball to first land `dist` away at elevation `phi`. */
function solveLob(dist, phi, z0) {
  var lo = 5, hi = 45;
  for (var i = 0; i < 14; i++) {
    var v = (lo + hi) / 2, s = { x: 0, y: 0, z: z0 || 0.03, vx: v * Math.cos(phi), vy: 0, vz: v * Math.sin(phi) }, n = 0;
    while (n++ < 400) { ballStep(s, 1 / 40); if (s.z <= 0 && n > 2) break; }
    if (s.x < dist) lo = v; else hi = v;
  }
  return (lo + hi) / 2;
}

/* The launch that makes a ball struck from the ground at speed v, with this bend and dip, cross the goal line at (ty, tz).
   Worked out by trying it. Gives the heading a, the elevation e and the flight time t. */
function solveShot(x0, y0, gx, ty, tz, v, curl, dip) {
  var d = gx > x0 ? 1 : -1, dh = hyp(gx - x0, ty - y0) || 1, a = Math.atan2(ty - y0, gx - x0), T = dh / (v * 0.94), t = T;
  var e = clamp(Math.atan2((tz - 0.03 + 0.5 * (G + (dip || 0)) * T * T) / T, v), 0, 0.9);
  for (var it = 0; it < 9; it++) {
    var ce = Math.cos(e), s = { x: x0, y: y0, z: 0.03, vx: Math.cos(a) * ce * v, vy: Math.sin(a) * ce * v, vz: Math.sin(e) * v, curl: curl || 0, dip: dip || 0 }, n = 0, px = s.x, py = s.y, pz = s.z;
    while (n++ < 480 && (gx - s.x) * d > 0) { px = s.x; py = s.y; pz = s.z; ballStep(s, 1 / 120); }
    var u = (gx - px) / ((s.x - px) || 1e-6), yc = py + (s.y - py) * u, zc = pz + (s.z - pz) * u; t = n / 120;
    a += d * (ty - yc) / dh; e = clamp(e + (tz - zc) / dh, 0, 0.9);
  }
  return { a: a, e: e, t: t };
}

/* How long a ball rolled at speed v takes to cover a distance. */
function rollTime(v, dist) { var t = 0, x = 0; while (x < dist && t < 5) { if (v < 0.5) return 9; x += v * 0.04; v -= (2.4 + 0.004 * v * v) * 0.04; t += 0.04; } return t; }

class Match {
  constructor(o) {
    this.o = o;
    this.rng = makeRng((o.seed >>> 0) || 12345);
    this.halfSeconds = o.halfSeconds || 180; this.etSeconds = this.halfSeconds / 3;      // each half of extra time is fifteen minutes to a normal half's forty-five
    this.rngX = makeRng((((o.seed >>> 0) || 12345) ^ 0x51f15e) >>> 0);      // dice of their own for injuries and benches, so that adding those changed no match that was already played
    this.offsideOn = o.offside !== false;
    this.assist = o.assist !== false;      // help the human player's passes, shots and tackles
    this.knockout = !!o.knockout;
    this.human = (o.human === 0 || o.human === 1) ? o.human : -1;
    this.two = !!o.two && this.human >= 0;      // two people at one computer: both sides are played, each with its own input
    this.time = 0; this.clock = 0; this.half = 1; this.stateT = 0;
    this.events = []; this.goals = [];
    this.book = { cards: [], hurt: [], subs: [] };      // for a career: every card, injury and change, by the player's own id where the side gave one
    /* Held: mx, my (0..1 each way), sprint with sprintAmt (0..1, how hard), slow (close control or jockey), rush (keeper out).
       Once per press: the rest. pass, through, lob, skill and the shot are for your ball; switchP, slide and rush for theirs.
       flick is a direction: a skill move with the ball, a change of player without it. skip ends a celebration.
       Held while a shot charges: finesse (a curling, placed shot) or power (a wind-up, then a much harder one). */
    var blank = function () { return { mx: 0, my: 0, sprint: false, sprintAmt: undefined, slow: false, rush: false, pass: false, driven: false, shootDown: false, shootUp: false, through: false, lob: false, switchP: false, slide: false, flick: null, spinX: 0, spinY: 0, skill: false, skip: false, finesse: false, power: false }; };
    this.inputs = [blank(), blank()];      // one per side; a side the computer plays never reads its own
    this.input = this.inputs[this.human === 1 ? 1 : 0];      // the first player's (the only player's, when there is one)
    this.path = [];
    this.teams = [this._team(0, o.home, 1), this._team(1, o.away, -1)];
    this.players = this.teams[0].players.concat(this.teams[1].players);
    this.ball = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, owner: null, held: false, lastTouch: null, lastTeam: -1, passTarget: null, kickTime: -9, offside: [], shot: false, wasPass: false, inNet: 0, shooter: null, shotTime: -9, flicked: null, curl: 0, kind: null, read: 0 };
    this.restart = null; this.so = null; this.behind = null; this.winner = -1; this.pens = null; this.breakKind = '';
    this._newOfficials();
    this.kickoffTeam = 0; this.goalSide = 0;
    this.state = 'intro';
    this._placeKickoff(0);
  }

  _team(i, data, dir) {
    var lockOn = this.human >= 0 && !this.two && typeof this.o.lock === 'number' && this.o.lock === Math.floor(this.o.lock) && this.o.lock >= 1 && this.o.lock <= 10, LOCK = { easy: 'lockEasy', normal: 'lockNormal', hard: 'lockHard', legend: 'lockLegend' };
    var diffName = this.human < 0 ? 'normal' : (i === this.human || this.two) ? (lockOn ? LOCK[this.o.difficulty] || 'lockNormal' : 'mates') : (this.o.difficulty || 'normal');
    var diff = DIFF[diffName] || DIFF.normal;
    var form = FORMATIONS[this.o['formation' + i] || data.formation] || FORMATIONS['4-4-2'];
    var t = { i: i, data: data, dir: dir, score: 0, players: [], out: [], ctrl: null, isHuman: this.human >= 0 && (i === this.human || this.two), autoSwitchT: 0, idleT: 0, ctrlAuto: false, diff: diff, phase: 'def', offLine: 0, chaser: null, presser: null,
      stats: { shots: 0, onTarget: 0, passes: 0, passOk: 0, tackles: 0, fouls: 0, corners: 0, offsides: 0, saves: 0, poss: 0, yellows: 0, reds: 0 }, reds: 0, subsLeft: 5, subQueue: [], bench: [] };
    /* Tactics. A side a person plays starts balanced (or as set before kick-off); the computer's sides play to their strengths, except on Easy. */
    /* One player only (o.lock: a place in the eleven, never the keeper): the person plays that man and nobody else, and the side looks after itself. */
    var lockAt = t.isHuman && lockOn ? this.o.lock : -1;
    var mine = t.isHuman && lockAt < 0, style = mine ? cleanTac(this.o['tactics' + i], TAC0) : (diffName === 'easy' ? cleanTac(null, TAC0) : styleFor(data));
    if (!t.isHuman && diffName === 'normal' && this.human >= 0 && !lockOn) style.press = Math.min(style.press, 0);      // against a person, only the harder levels press high (against ten computer players and one person, any level may)
    t.tac = style; t.baseTac = cleanTac(style, TAC0); t.adapt = !mine && diffName !== 'easy'; t.takers = { pen: -1, fk: -1, corner: -1 }; t.overlap = null; t.lateRun = null;
    var R = data.rating, self = this;
    var r = function () { return self.rng() - 0.5; };
    for (var k = 0; k < 11; k++) {
      var f = form[k], role = f[0];
      var rating = role === 'GK' ? R.gk : role === 'DEF' ? R.def : role === 'MID' ? R.mid : R.att, pd = data.players[k], rt = pd.r || null;
      if (rt) rating = rt.ovr;      // a rated player is as good as his own overall, whatever the rest of the side is like
      var q = clamp((rating - 52) / 42, 0.08, 1), luck = rt ? function () { return 0; } : r, A;
      // an invented player, or one whose overall alone is known: the usual spread for his position, at that level
      A = { pace: 6.95 + 1.2 * q + (role === 'FWD' ? 0.2 : role === 'DEF' ? -0.05 : role === 'GK' ? -0.5 : 0.05) + luck() * 0.3,
        shot: clamp(q + (role === 'FWD' ? 0.12 : role === 'DEF' ? -0.22 : 0) + luck() * 0.12, 0.05, 1), pass: clamp(q + (role === 'MID' ? 0.1 : 0) + luck() * 0.12, 0.05, 1),
        tackle: clamp(q + (role === 'DEF' ? 0.14 : role === 'FWD' ? -0.2 : 0) + luck() * 0.12, 0.05, 1), ctl: clamp(q + (role === 'FWD' ? 0.06 : role === 'MID' ? 0.08 : -0.06) + luck() * 0.12, 0.05, 1), phy: 0.75, stars: rt ? (role === 'GK' ? 1 : role === 'DEF' ? 2 : 3) : 5 };
      if (rt && !rt.est && rt.pac !== undefined && role !== 'GK') {      // his own pace, shooting, passing, dribbling, defending and strength, where they are known
        A = { pace: 6.55 + 1.8 * rt.pac / 100, shot: clamp((rt.sho - 10) / 85, 0.05, 1), pass: clamp((rt.pas - 10) / 85, 0.05, 1), tackle: clamp((rt.def - 5) / 90, 0.05, 1), ctl: clamp((rt.dri - 10) / 85, 0.05, 1),
          phy: clamp((rt.phy - 10) / 85, 0.05, 1), stars: rt.dri >= 88 ? 5 : rt.dri >= 83 ? 4 : rt.dri >= 76 ? 3 : 2 };
      }
      var p = {
        id: i * 11 + k, team: i, idx: k, role: role, slot: { x: f[1], y: f[2] }, pid: pd.pid || null,
        name: pd.name, num: pd.num, look: pd.look || 0, hair: pd.hair >= 0 ? pd.hair : -1, boots: pd.boots >= 0 ? pd.boots : -1, ovr: Math.round(rating), stars: A.stars, phy: A.phy, foot: pd.foot === 'L' || pd.foot === 'R' ? pd.foot : footOf(pd.name, role, f[2]), wf: weakOf(pd.name, rating),
        x: 0, y: 0, vx: 0, vy: 0, face: dir > 0 ? 0 : Math.PI,
        pace: A.pace * (k === lockAt ? DIFF.mates.speed : diff.speed), shot: A.shot, pass: A.pass, tackle: A.tackle, ctl: A.ctl,
        gk: role === 'GK' ? q : 0,
        state: 'run', stateT: 0, kickCd: 0, tackleCd: 0, stun: 0, rootT: 0, stamina: 1, anim: this.rng() * 6.28, aiT: this.rng() * 0.3,
        tx: 0, ty: 0, sprint: false, manual: false, mvx: 0, mvy: 0, saveMode: false, saveY: 0, saveT: 9,
        charge: 0, charging: false, buffer: null, yellow: 0, holdT: 0, tBall: 99, ix: 0, iy: 0, slideHit: false, diveDir: 0, pressure: 99, sprinting: false,
        skill: null, skillCd: 0, boost: 0, safe: 0, kickT: 0, home: false, act: null, actT: 0, shotKind: null,
        off: false, hurt: false, from: null, fromT: -9, st: { goals: 0, assists: 0, shots: 0, passes: 0, tackles: 0, saves: 0 }
      };
      t.players.push(p); if (role !== 'GK') t.out.push(p);
    }
    t.lock = lockAt >= 0 ? t.players[lockAt] : null; if (t.lock) t.ctrl = t.lock;
    // the bench: the same kind of player, made with the other dice
    var B = data.bench || [], x = this.rngX, lx = function () { return x() - 0.5; };
    for (k = 0; k < B.length; k++) {
      var bd = B[k], br = bd.pos || 'MID', brt = bd.r || null, bo = brt ? brt.ovr : (br === 'GK' ? R.gk : br === 'DEF' ? R.def : br === 'MID' ? R.mid : R.att) - 2, bq = clamp((bo - 52) / 42, 0.08, 1), bl = brt ? function () { return 0; } : lx;
      t.bench.push({ pid: bd.pid || null, name: bd.name, num: bd.num, look: bd.look || 0, role: br, ovr: Math.round(bo), est: !brt || !!brt.est, used: false, queued: false, phy: 0.75, stars: br === 'GK' ? 1 : br === 'DEF' ? 2 : 3, foot: footOf(bd.name, br, 0), wf: weakOf(bd.name, bo),
        pace: (6.95 + 1.2 * bq + (br === 'FWD' ? 0.2 : br === 'DEF' ? -0.05 : br === 'GK' ? -0.5 : 0.05) + bl() * 0.3) * diff.speed, shot: clamp(bq + (br === 'FWD' ? 0.12 : br === 'DEF' ? -0.22 : 0) + bl() * 0.12, 0.05, 1),
        pass: clamp(bq + (br === 'MID' ? 0.1 : 0) + bl() * 0.12, 0.05, 1), tackle: clamp(bq + (br === 'DEF' ? 0.14 : br === 'FWD' ? -0.2 : 0) + bl() * 0.12, 0.05, 1), ctl: clamp(bq + (br === 'FWD' ? 0.06 : br === 'MID' ? 0.08 : -0.06) + bl() * 0.12, 0.05, 1), gk: br === 'GK' ? bq : 0 });
    }
    return t;
  }

  gauss() { var u = 0; while (u === 0) u = this.rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283185307 * this.rng()); }
  ev(type, extra) { var e = extra || {}; e.type = type; this.events.push(e); }
  inOwnBox(t, x, y) { var xt = x * t.dir; return xt < -(HX - BOX_X) && xt > -HX - 1 && Math.abs(y) < BOX_HY; }
  ctrlPlayer() { return this.human >= 0 ? this.teams[this.human].ctrl : null; }
  /* Is this man for a person to play when it is his turn (a kick to take, a celebration)? With one player only, just the locked man. */
  _mine(t, p) { return t.isHuman && (!t.lock || p === t.lock); }
  /* Is this the man a person is playing right now? (Either person, when there are two.) */
  isCtrl(p) { if (!p || p.team > 1) return false; var t = this.teams[p.team]; return t.isHuman && t.ctrl === p; }
  _len() { return this.half > 2 ? this.etSeconds : this.halfSeconds; }      // how long this period lasts
  /* Minutes of football played so far: 45 a half, 15 each half of extra time. */
  _played() { var k = Math.min(this.clock / this._len(), 1); return this.half > 2 ? 90 + (this.half - 3) * 15 + k * 15 : (this.half - 1) * 45 + k * 45; }
  minute() { var end = this.half > 2 ? 105 + (this.half - 3) * 15 : this.half * 45; return Math.min(end, Math.floor(this._played()) + 1); }
  clockText() {
    var s = this._played() * 60 + 1e-6, m = Math.floor(s / 60), ss = Math.floor(s % 60);
    return (m < 10 ? '0' : '') + m + ':' + (ss < 10 ? '0' : '') + ss;
  }

  /* Tactics for one side: any of mentality (-2 park the bus .. 2 all out), press (-1 low .. 1 high), line (-1 deep .. 1 high), width (-1 narrow .. 1 wide). */
  setTactics(ti, o) { var t = this.teams[ti]; t.tac = cleanTac(o, t.tac); t.baseTac = cleanTac(t.tac, TAC0); return t.tac; }
  shiftMentality(ti, by) { var t = this.teams[ti], v = clamp(t.tac.mentality + (by > 0 ? 1 : -1), -2, 2); t.tac.mentality = t.baseTac.mentality = v; this.ev('tactics', { team: ti, mentality: v }); return v; }
  /* Who takes what, by his place in the eleven (0 to 10); -1 or nothing: whoever is best at it. */
  setTakers(ti, o) { var t = this.teams[ti]; ['pen', 'fk', 'corner'].forEach(function (k) { if (o && o[k] !== undefined) t.takers[k] = typeof o[k] === 'number' && o[k] >= 0 && o[k] <= 10 && o[k] === Math.floor(o[k]) ? o[k] : -1; }); return t.takers; }
  _named(t, kind) { var k = t.takers[kind]; if (!(k >= 0)) return null; for (var i = 0; i < t.players.length; i++) if (t.players[i].idx === k && !t.players[i].off) return t.players[i]; return null; }
  setCtrl(t, p) {
    if (t.lock) p = t.lock.off ? null : t.lock;      // one player only: he is the man I play, whoever was asked for
    if (t.ctrl && t.ctrl !== p) { t.ctrl.charging = false; t.ctrl.charge = 0; t.ctrl.buffer = null; }
    t.ctrl = p;
  }

  /* ------------------------------------------------------------------ main step */
  step(dt) {
    this.time += dt; this.stateT += dt;
    switch (this.state) {
      case 'intro':
        this._idle(dt);
        if (this.stateT > 1.0) this.startRestart('kickoff', this.kickoffTeam, 0, 0, true);
        break;
      case 'restart': this._updateRestart(dt); break;
      case 'play': this._updatePlay(dt); break;
      case 'goal': this._updateGoal(dt); break;
      case 'shootout': this._updateShootout(dt); break;
      default: this._idle(dt); this._ballLoose(dt);
    }
    var bh = this.behind;
    if (bh && this.state !== 'shootout' && this.state !== 'restart') {
      bh.after += dt; var bl = this.ball;
      if ((this.state !== 'play' && this.state !== 'goal') || bh.after > 1.7 || (this.state === 'goal' && this.stateT > 0.9) || (bl.owner && bl.owner !== bh.taker && bh.after > 0.45)) this.behind = null;
    }
    for (var ii = 0; ii < 2; ii++) { var inp = this.inputs[ii]; inp.pass = inp.driven = inp.shootDown = inp.shootUp = inp.through = inp.lob = inp.switchP = inp.slide = inp.skill = inp.skip = false; inp.flick = null; }
    this._officials(dt);
  }

  _idle(dt) {
    for (var i = 0; i < this.players.length; i++) {
      var p = this.players[i]; p.manual = false; p.saveMode = false; p.tx = p.x; p.ty = p.y; p.sprint = false;
      this._movePlayer(p, dt);
    }
  }

  _ballLoose(dt) {
    var b = this.ball;
    if (b.owner) { b.owner = null; b.held = false; b.z = 0; }
    ballStep(b, dt);
    if (b.inNet) this._netContain(b.inNet);
    else { b.x = clamp(b.x, -HX - 5, HX + 5); b.y = clamp(b.y, -HY - 4, HY + 4); if (Math.abs(b.x) >= HX + 5 || Math.abs(b.y) >= HY + 4) { b.vx *= 0.5; b.vy *= 0.5; } }
  }

  _netContain(side) {
    var b = this.ball, gx = side * HX;
    if ((b.x - gx) * side > 2.0) { b.x = gx + side * 2.0; b.vx *= -0.1; b.vy *= 0.5; }
    if (b.y > GOAL_HALF - 0.15) { b.y = GOAL_HALF - 0.15; b.vy *= -0.1; }
    if (b.y < -GOAL_HALF + 0.15) { b.y = -GOAL_HALF + 0.15; b.vy *= -0.1; }
    if (b.z > GOAL_H - 0.2) { b.z = GOAL_H - 0.2; b.vz = -Math.abs(b.vz) * 0.2; }
    if ((b.x - gx) * side < 0.25 && b.vx * side < 0) { b.vx *= -0.2; }
    b.vx *= 0.94; b.vy *= 0.94;
  }

  _updatePlay(dt) {
    var b = this.ball, i;
    this.clock += dt;
    for (i = 0; i < 22; i++) { this.players[i].manual = false; this.players[i].saveMode = false; this.players[i].shield = false; this.players[i].jockey = false; }
    this._predict();
    this._teamThink(this.teams[0]); this._teamThink(this.teams[1]);
    if (this.human >= 0) { this._humanControl(this.teams[this.human], dt); if (this.two) this._humanControl(this.teams[1 - this.human], dt); }
    if (this.state !== 'play') return;
    var o = b.owner;
    if (o && !this.isCtrl(o) && !b.held) this._aiCarrier(o, dt);
    if (this.state !== 'play') return;
    for (i = 0; i < 22; i++) this._movePlayer(this.players[i], dt);
    this._separate();
    this._tackles(dt);
    if (this.state !== 'play') return;
    this._updateBall(dt);
    if (this.state !== 'play') return;
    var pt = b.owner ? b.owner.team : b.lastTeam;
    if (pt >= 0) this.teams[pt].stats.poss += dt;
    if (this.clock >= this._len()) {
      var danger = Math.abs(b.x) > 28 && (b.owner || hyp(b.vx, b.vy) > 4);
      if (!danger || this.clock >= this._len() + 8) this._endHalf();
    }
  }

  /* ------------------------------------------------------------------ look-ahead */
  _predict() {
    var b = this.ball, path = this.path; path.length = 0;
    if (b.owner) return;
    var s = { x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, curl: b.curl, dip: b.dip };
    for (var k = 0; k < 40; k++) {
      ballStep(s, 1 / 30); ballStep(s, 1 / 30); ballStep(s, 1 / 30);
      var out = Math.abs(s.x) > HX || Math.abs(s.y) > HY;
      path.push({ x: s.x, y: s.y, z: s.z, t: (k + 1) * 0.1, out: out });
      if (out) break;
    }
  }

  _intercept(p) {
    var b = this.ball, path = this.path;
    if (b.owner || !path.length) { p.ix = b.x; p.iy = b.y; p.tBall = hyp(b.x - p.x, b.y - p.y) / p.pace; return; }
    var last = null;
    for (var i = 0; i < path.length; i++) {
      var s = path[i];
      if (s.out) break;
      last = s;
      if (s.z > 1.7) continue;
      var need = hyp(s.x - p.x, s.y - p.y) - 0.6;
      if (need <= p.pace * 0.95 * Math.max(0, s.t - 0.12)) { p.ix = s.x; p.iy = s.y; p.tBall = s.t; return; }
    }
    if (last) { p.ix = last.x; p.iy = last.y; } else { p.ix = b.x; p.iy = b.y; }
    p.tBall = 50 + hyp(p.ix - p.x, p.iy - p.y) / p.pace;
  }

  /* ------------------------------------------------------------------ team shape */
  formationTarget(p, t, phase, bx, by) {
    var d = t.dir;
    if (bx === undefined) { bx = this.ball.x; by = this.ball.y; }
    var anchor = clamp(bx * d, -42, 42);
    var tac = t.tac, push = phase === 'att' ? 7 : phase === 'def' ? -7 : 0, men = tac.mentality * 2.6;      // mentality: the whole side up or back
    var far = clamp((anchor + 30) / 40, 0, 1);      // how far the ball is from our goal: with it near, the defenders are back whatever the plan
    var x = p.slot.x * 33 + anchor * 0.62 + push;
    if (p.role === 'DEF') x = clamp(x + (men + tac.line * 4.5) * far, -45, 12 + tac.line * 5 + Math.max(0, tac.mentality) * 3);      // the line: where the defenders stand
    else if (p.role === 'MID') x = clamp(x + men + tac.line * 1.5 * far, -38, 38);
    else x = clamp(x + men, -16, 47);
    var y = p.slot.y * 29 * (phase === 'att' ? 1 : 0.8) * (1 + tac.width * 0.13) * d + by * 0.25;
    return { x: x * d, y: clamp(y, -32, 32) };
  }

  _teamThink(t) {
    var b = this.ball, opp = this.teams[1 - t.i], d = t.dir, owner = b.owner, i, p;
    var mine = owner && owner.team === t.i, theirs = owner && owner.team !== t.i;
    var phase = mine ? 'att' : theirs ? 'def' : (b.lastTeam === t.i ? 'att' : 'def');
    t.phase = phase; t.chaser = null; t.presser = null; t.overlap = null; t.lateRun = null;
    if (t.adapt) {      // behind with twenty minutes left: forward. One up with ten to go: back. Otherwise as it set out
      var min = this.minute(), lead = t.score - opp.score;
      t.tac.mentality = clamp(t.baseTac.mentality + (min >= 70 && lead < 0 ? 1 : 0) - (min >= 80 && lead === 1 ? 1 : 0), -2, 2);
    }
    for (i = 0; i < t.players.length; i++) this._intercept(t.players[i]);
    var x1 = -99, x2 = -99;
    for (i = 0; i < opp.players.length; i++) { var ox = opp.players[i].x * d; if (ox > x1) { x2 = x1; x1 = ox; } else if (ox > x2) x2 = ox; }
    t.offLine = Math.max(0, b.x * d, x2);
    for (i = 0; i < t.out.length; i++) {
      p = t.out[i];
      var ft = this.formationTarget(p, t, phase);
      p.tx = ft.x; p.ty = ft.y;
      p.sprint = hyp(p.tx - p.x, p.ty - p.y) > 10;
    }
    if (mine) this._thinkAttack(t, owner);
    else if (theirs) this._thinkDefend(t, opp, owner);
    else this._thinkLoose(t, opp);
    this._gkThink(t, opp);
  }

  _capOnside(t, p) {
    var cap = t.offLine - 0.6;
    if (p.tx * t.dir > cap) p.tx = cap * t.dir;
  }

  _thinkAttack(t, owner) {
    var d = t.dir, i, p, s1 = null, s2 = null, d1 = 1e9, d2 = 1e9;
    for (i = 0; i < t.out.length; i++) {
      p = t.out[i]; if (p === owner || p.role === 'FWD') continue;
      var dd = hyp(p.x - owner.x, p.y - owner.y);
      if (dd < d1) { s2 = s1; d2 = d1; s1 = p; d1 = dd; } else if (dd < d2) { s2 = p; d2 = dd; }
    }
    var side = owner.y > 0 ? -1 : 1;
    if (s1) { s1.tx = lerp(s1.tx, owner.x - d * 4, 0.6); s1.ty = lerp(s1.ty, clamp(owner.y + side * 10, -31, 31), 0.6); }
    if (s2) { s2.tx = lerp(s2.tx, owner.x + d * 10, 0.6); s2.ty = lerp(s2.ty, clamp(owner.y - side * 9, -31, 31), 0.5); }
    var men = t.tac.mentality, ox = owner.x * d, wideSide = owner.y > 0 ? 1 : -1;
    var runs = t.diff.runs || this.human < 0;      // the harder levels, my own team-mates, and both sides when nobody is playing
    if (runs && men > -2 && owner.role !== 'DEF' && owner.role !== 'GK' && Math.abs(owner.y) > 6 && ox > (men >= 1 ? 0 : 14)) {      // the full-back on the ball's side goes past it down the line
      for (i = 0; i < t.out.length; i++) {
        p = t.out[i]; if (p === owner || p.role !== 'DEF' || Math.abs(p.slot.y) < 0.55 || p.slot.y * d * wideSide <= 0 || p.state === 'down') continue;
        p.tx = clamp(ox + 7, -40, 44) * d; p.ty = wideSide * 30.5; p.sprint = true; t.overlap = p; break;
      }
    }
    if (runs && ox > 24 && Math.abs(owner.y) > 12) {      // wide in the last third: a midfielder arrives late in the area
      var late = null, ld = 1e9;
      for (i = 0; i < t.out.length; i++) { p = t.out[i]; if (p === owner || p === s1 || p === t.overlap || p.role !== 'MID' || p.state === 'down') continue; var gap = Math.abs(p.x * d - 38) + Math.abs(p.y) * 0.3; if (gap < ld) { ld = gap; late = p; } }
      if (late) { late.tx = 40 * d; late.ty = -wideSide * 5; late.sprint = true; t.lateRun = late; }
    }
    for (i = 0; i < t.out.length; i++) {
      p = t.out[i]; if (p === owner) continue;
      if (p.role === 'FWD' && (p.x - owner.x) * d > -6) {
        p.tx = lerp(p.tx, Math.min(t.offLine - 0.6, 46) * d, 0.75);
        p.ty = clamp(p.ty + Math.sin(this.time * 0.7 + p.id * 1.7) * 6, -30, 30);
        p.sprint = hyp(p.tx - p.x, p.ty - p.y) > 4;
      }
      this._capOnside(t, p);
    }
  }

  _thinkDefend(t, opp, owner) {
    var b = this.ball, d = t.dir, ownGx = -d * HX, i, p;
    if (b.held) return;
    var lx = owner.x + owner.vx * 0.3, ly = owner.y + owner.vy * 0.3;
    var ctrl = (t.isHuman && !t.ctrlAuto) ? t.ctrl : null;
    var a = null, c2 = null, da = 1e9, dc = 1e9;
    for (i = 0; i < t.out.length; i++) {
      p = t.out[i]; if (p === ctrl || p.state === 'down') continue;
      var dd = hyp(p.x - lx, p.y - ly) + ((p.x - b.x) * d > 1 ? 7 : 0);
      if (dd < da) { c2 = a; dc = da; a = p; da = dd; } else if (dd < dc) { c2 = p; dc = dd; }
    }
    var ux = ownGx - b.x, uy = -b.y * 0.6, un = hyp(ux, uy) || 1, pr = t.tac.press; ux /= un; uy /= un;
    if (a) {
      {
        a.tx = lx + ux * 0.5; a.ty = ly + uy * 0.5; a.sprint = da > 2.2 && (t.diff.press >= 1 || da > 6 || pr > 0); t.presser = a;
        if (pr < 0 && b.x * d > 8) { a.tx = lx + ux * 6; a.ty = ly + uy * 6; a.sprint = false; }      // a low block: in their half he only stands off
        // last-ditch slide from the front or side
        var db = hyp(a.x - b.x, a.y - b.y);
        if ((!t.isHuman || t.lock) && a.state === 'run' && a.tackleCd <= 0 && db > 1.6 && db < 3.2) {
          var front = ((a.x - owner.x) * Math.cos(owner.face) + (a.y - owner.y) * Math.sin(owner.face)) / (hyp(a.x - owner.x, a.y - owner.y) || 1);
          var nearGoal = Math.abs(b.x - ownGx) < 26;
          if (front > -0.2 && this.rng() < (nearGoal ? 0.55 : 0.2) * t.diff.press * (1 / 60)) this._startSlide(a, b.x + owner.vx * 0.25 - a.x, b.y + owner.vy * 0.25 - a.y);
        }
      }
    }
    var cover = pr > 0 ? 3 : 9; if (c2) { c2.tx = b.x + ux * cover; c2.ty = b.y + uy * cover; c2.sprint = dc > cover; }      // pressing high, the second man closes in too
    var taken = [];
    for (i = 0; i < t.out.length; i++) {
      p = t.out[i]; if (p === a || p === c2 || p === ctrl || p.role === 'FWD') continue;
      var best = null, bd = 11;
      for (var j = 0; j < opp.out.length; j++) {
        var o = opp.out[j]; if (o === owner || taken.indexOf(o) >= 0) continue;
        var q = hyp(o.x - p.tx, o.y - p.ty); if (q < bd) { bd = q; best = o; }
      }
      if (best) {
        taken.push(best);
        // goal side of his man, and tighter the nearer he is to goal and the higher the level
        var gx = ownGx - best.x, gy = -best.y, gn = hyp(gx, gy) || 1, tight = clamp(t.diff.mark + (gn < 32 ? 0.12 : 0) + pr * 0.08, 0, 1), off = 2.9 - 1.9 * tight;
        p.tx = lerp(p.tx, best.x + best.vx * 0.2 + gx / gn * off, tight); p.ty = lerp(p.ty, best.y + best.vy * 0.2 + gy / gn * off, tight);
        p.sprint = hyp(p.tx - p.x, p.ty - p.y) > (tight > 0.8 ? 2.5 : tight > 0.65 ? 4.5 : 9);
      }
    }
  }

  _thinkLoose(t, opp) {
    var b = this.ball, i, p, best = null, second = null;
    for (i = 0; i < t.out.length; i++) {
      p = t.out[i]; if (p.state === 'down') continue;
      if (!best || p.tBall < best.tBall) { second = best; best = p; } else if (!second || p.tBall < second.tBall) second = p;
    }
    var pt = b.passTarget, chaser = null;
    if (pt && pt.team === t.i && pt.state !== 'down' && pt.role !== 'GK') chaser = pt;
    if (!chaser || (best && best.tBall + 0.4 < chaser.tBall)) chaser = best;
    t.chaser = chaser;
    if (chaser) { chaser.tx = chaser.ix; chaser.ty = chaser.iy; chaser.sprint = true; }
    if (second && second !== chaser && !(pt && pt.team === t.i)) {
      second.tx = lerp(second.tx, second.ix, 0.7); second.ty = lerp(second.ty, second.iy, 0.7); second.sprint = true;
    }
    if (t.phase === 'att') for (i = 0; i < t.out.length; i++) { p = t.out[i]; if (p !== chaser) this._capOnside(t, p); }
  }

  _gkThink(t, opp) {
    var gk = t.players[0], b = this.ball, d = t.dir, gx = -d * HX, i;
    if (gk.state !== 'run') return;
    gk.sprint = false;
    if (b.owner === gk) { gk.tx = gk.x; gk.ty = gk.y; return; }
    var dxg = b.x - gx, dyg = b.y, dG = hyp(dxg, dyg) || 1;
    var r = clamp(dG * 0.12, 0.9, 5.5); if (dG > 48) r = 8;
    var tx = gx + dxg / dG * r, ty = clamp(dyg / dG * r, -3.1, 3.1);
    if ((tx - gx) * d < 0.6) tx = gx + d * 0.6;
    var inBox = this.inOwnBox(t, b.x, b.y);
    if (!b.owner) {
      if (-b.vx * d > 5 && this.path.length) {
        var planeX = gx + d * clamp((gk.x - gx) * d, 0.5, 4);
        var prev = { x: b.x, y: b.y, z: b.z, t: 0 };
        for (i = 0; i < this.path.length; i++) {
          var s = this.path[i];
          if ((prev.x - planeX) * d >= 0 && (s.x - planeX) * d < 0) {
            var u = (prev.x - planeX) / ((prev.x - s.x) || 1e-6);
            var yc = lerp(prev.y, s.y, u), zc = lerp(prev.z, s.z, u), tc = lerp(prev.t, s.t, u);
            if (Math.abs(yc) < 5.2 && zc < 3.4 && tc < 2.2) { gk.saveMode = true; gk.saveY = clamp(yc, -3.9, 3.9); gk.saveT = tc; tx = planeX; ty = gk.saveY; }
            break;
          }
          prev = s;
        }
      }
      if (!gk.saveMode && inBox) {
        var ob = 99; for (i = 0; i < opp.out.length; i++) if (opp.out[i].tBall < ob) ob = opp.out[i].tBall;
        if (gk.tBall < ob - 0.1 && gk.tBall < 3) { tx = gk.ix; ty = gk.iy; gk.sprint = true; }
      }
    } else if (b.owner.team !== t.i && !b.held && dG < 16 && Math.abs(b.y) < 13) {
      var help = false;
      for (i = 0; i < t.out.length; i++) if (hyp(t.out[i].x - b.x, t.out[i].y - b.y) < 3) help = true;
      if (!help) { r = clamp(dG * 0.5, 1.5, 7); tx = gx + dxg / dG * r; ty = dyg / dG * r; gk.sprint = true; }
    }
    // You are holding the keeper-out button: close the ball down, but do not wander off past the edge of the box.
    if (t.isHuman && !t.lock && this.inputs[t.i].rush && !gk.saveMode && !(b.owner && b.owner.team === t.i) && dG < 34) {
      tx = clamp((b.x + (b.owner ? b.owner.vx * 0.15 : 0)) * -d, HX - BOX_X - 1, HX - 0.6) * -d; ty = clamp(b.y, -BOX_HY, BOX_HY); gk.sprint = true;
    }
    gk.tx = tx; gk.ty = ty;
  }

  /* ------------------------------------------------------------------ movement */
  _movePlayer(p, dt) {
    var b = this.ball; if (p.off) return;
    if (p.kickCd > 0) p.kickCd -= dt;
    if (p.tackleCd > 0) p.tackleCd -= dt;
    if (p.stun > 0) p.stun -= dt;
    if (p.skillCd > 0) p.skillCd -= dt;
    if (p.boost > 0) p.boost -= dt;
    if (p.safe > 0) p.safe -= dt;
    if (p.kickT > 0) p.kickT -= dt;
    if (p.skill) { if (p.state === 'run') { this._moveSkill(p, dt); return; } p.skill = null; }
    if (p.state === 'down') {
      p.stateT -= dt; p.vx *= 0.85; p.vy *= 0.85;
      if (p.stateT <= 0) p.state = 'run';
      p.x += p.vx * dt; p.y += p.vy * dt; return;
    }
    if (p.state === 'slide') {
      p.stateT -= dt;
      if (p.home && !p.slideHit && p.stateT > 0.2) {      // bend it towards the ball, within reason
        var ang = Math.atan2(p.vy, p.vx), swing = Math.atan2(b.y + b.vy * 0.08 - p.y, b.x + b.vx * 0.08 - p.x) - ang; while (swing > Math.PI) swing -= 6.283185307; while (swing < -Math.PI) swing += 6.283185307;
        ang += clamp(swing, -2.6 * dt, 2.6 * dt); var keep = hyp(p.vx, p.vy); p.vx = Math.cos(ang) * keep; p.vy = Math.sin(ang) * keep; p.face = ang;
      }
      var ssp = hyp(p.vx, p.vy), nsp = Math.max(0, ssp - 9 * dt);
      if (ssp > 0) { p.vx *= nsp / ssp; p.vy *= nsp / ssp; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.stateT <= 0) { p.state = 'down'; p.stateT = 0.45; }
      return;
    }
    if (p.state === 'dive') {
      p.stateT -= dt; p.vx *= 0.9; p.vy *= 0.93;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.stateT <= 0) { p.state = 'down'; p.stateT = 0.4; if (b.owner === p) { p.state = 'run'; } }
      return;
    }
    if (p.state === 'lunge') {
      p.stateT -= dt;
      if (p.stateT <= 0) { p.state = 'run'; p.home = false; if (p.tackleCd < 0.35) p.tackleCd = 0.35; }
      else if (p.home) {      // an assisted tackle steps in to the ball, wherever it goes
        var mv = b.owner || b, hx = b.x + mv.vx * 0.06 - p.x, hy = b.y + mv.vy * 0.06 - p.y, hd = hyp(hx, hy) || 1, hv = clamp(hd / 0.12, 3, 10.5);
        p.vx = hx / hd * hv; p.vy = hy / hd * hv; p.face = Math.atan2(hy, hx); p.x += p.vx * dt; p.y += p.vy * dt; return;
      }
    }
    var dvx, dvy, sp;
    var tired = p.stamina < 0.05 ? 0.87 : 1;
    if (p.manual) { dvx = p.mvx; dvy = p.mvy; }
    else if (p.saveMode) {
      // a curling ball is read a little late
      var t = this.teams[p.team], react = 0.13 + (1 - p.gk) * 0.16 + t.diff.react + (b.curl ? 0.06 : 0) + (b.read || 0);
      if (this.time - b.kickTime < react || this.time < p.rootT) { dvx = 0; dvy = 0; }
      else {
        // with time to spare he moves across on his feet first, and dives at the end
        var dy = p.saveY - p.y, spd = 5.0 + 1.6 * p.gk;
        if (Math.abs(dy) > 0.85 && p.saveT < DIVE_AT) {
          p.state = 'dive'; p.stateT = Math.max(0.35, p.saveT + 0.2); p.diveDir = dy > 0 ? 1 : -1;
          p.vy = clamp(dy / Math.max(p.saveT, 0.12), -spd, spd); p.vx = clamp((p.tx - p.x) * 2, -2, 2);
          p.x += p.vx * dt; p.y += p.vy * dt; return;
        }
        dvy = clamp(dy / dt, -spd, spd); dvx = clamp((p.tx - p.x) / dt, -3, 3);
      }
    } else {
      var dx = p.tx - p.x, ddy = p.ty - p.y, dist = hyp(dx, ddy);
      sp = p.pace * (p.sprint ? tired : 0.7);
      if (b.owner === p) sp *= 0.93;
      if (p.boost > 0) sp *= 1.1;
      if (dist < 0.12) { dvx = 0; dvy = 0; }
      else { var arrive = Math.min(1, dist / 1.2); dvx = dx / dist * sp * arrive; dvy = ddy / dist * sp * arrive; }
      p.sprinting = p.sprint && dist > 1.5;
    }
    if (this.time < p.rootT) { dvx = 0; dvy = 0; }      // a man in a wall holds his place until the ball has gone by
    if (p.stun > 0) { dvx *= 0.4; dvy *= 0.4; }
    var ax = dvx - p.vx, ay = dvy - p.vy, a = hyp(ax, ay), maxA = (p.role === 'GK' ? 30 : 23) * dt;
    if (a > maxA) { p.vx += ax / a * maxA; p.vy += ay / a * maxA; } else { p.vx = dvx; p.vy = dvy; }
    p.x = clamp(p.x + p.vx * dt, -HX - 3, HX + 3); p.y = clamp(p.y + p.vy * dt, -HY - 3, HY + 3);
    var v = hyp(p.vx, p.vy);
    var want = p.face;
    if (p.jockey) want = Math.atan2(b.y - p.y, b.x - p.x);
    else if (v > 0.7) want = Math.atan2(p.vy, p.vx);
    else if (b.owner !== p && !(this.restart && this.restart.taker === p)) want = Math.atan2(b.y - p.y, b.x - p.x);
    var df = want - p.face; while (df > Math.PI) df -= 6.283185307; while (df < -Math.PI) df += 6.283185307;
    p.face += df * Math.min(1, dt * (b.owner === p ? 9 : 12));
    p.anim += v * dt * 2.5;
    if (p.sprinting && v > p.pace * 0.8) p.stamina = Math.max(0, p.stamina - dt * 0.085 * (1.3 - 0.4 * p.phy)); else p.stamina = Math.min(1, p.stamina + dt * 0.06);
  }

  _separate() {
    var ps = this.players;
    for (var i = 0; i < 22; i++) for (var j = i + 1; j < 22; j++) {
      var a = ps[i], c = ps[j], dx = c.x - a.x, dy = c.y - a.y, d2 = dx * dx + dy * dy; if (a.off || c.off) continue;
      // you can run past a man you have beaten
      if (d2 < 0.36 && d2 > 1e-6 && !(a.team !== c.team && ((a.boost > 0 && c.stun > 0.05) || (c.boost > 0 && a.stun > 0.05)))) { var dd = Math.sqrt(d2), push = (0.6 - dd) * 0.5; dx /= dd; dy /= dd; a.x -= dx * push; a.y -= dy * push; c.x += dx * push; c.y += dy * push; }
    }
  }

  /* ------------------------------------------------------------------ human */
  _humanControl(t, dt) {
    var inp = this.inputs[t.i], b = this.ball, c = t.ctrl;
    if (t.lock) {      // one player only: nobody else is ever mine, and off the pitch I only watch
      c = t.lock; if (c.off) { t.ctrl = null; return; } t.ctrl = c; t.autoSwitchT = 0;
      var own = b.owner;      // a team-mate has it: pass, through and lob ask him for it
      if (own && own !== c && own.team === t.i && !b.held && !own.skill && own.kickCd <= 0 && own.state === 'run' && (inp.pass || inp.driven || inp.through || inp.lob)) { this.passTo(own, c, inp.lob ? 'lob' : inp.through ? 'through' : inp.driven ? 'driven' : 'pass', 0.5); own.kickCd = 0.5; return; }
    }
    if (!c) { c = this._closestTo(t, b.x, b.y, null); this.setCtrl(t, c); }
    if (!t.lock && b.owner && b.owner.team === t.i && c !== b.owner) { this.setCtrl(t, b.owner); c = b.owner; }
    if (t.autoSwitchT > 0) {
      t.autoSwitchT -= dt;
      if (t.autoSwitchT <= 0 && !(b.owner && b.owner.team === t.i)) {
        var bestP = null;
        for (var i = 0; i < t.out.length; i++) { var q = t.out[i]; if (q.state !== 'down' && (!bestP || q.tBall < bestP.tBall)) bestP = q; }
        if (bestP && bestP !== c && c.tBall > bestP.tBall + 0.6) { this.setCtrl(t, bestP); c = bestP; }
      }
    }
    // The keeper is only yours while he has the ball.
    if (!t.lock && c.role === 'GK' && b.owner !== c) { c = this._closestTo(t, b.owner ? b.x : c.ix, b.owner ? b.y : c.iy, null); this.setCtrl(t, c); }
    if (c.skill) return;      // let the move play out
    var hasBall = b.owner === c;
    var teamBall = (b.owner && b.owner.team === t.i) || (!b.owner && b.lastTeam === t.i);
    var mag = hyp(inp.mx, inp.my), ux = 0, uy = 0;
    if (mag > 0.25) { ux = inp.mx / mag; uy = inp.my / mag; } else mag = 0;
    if (mag > 1) mag = 1;
    // Hands off the stick: the selected player carries on doing his job instead of standing still.
    if (mag > 0 || hasBall) t.idleT = 0; else t.idleT += dt;
    t.ctrlAuto = t.idleT > 0.3;
    var assisted = mag === 0 && !hasBall && (t.ctrlAuto || (!b.owner && (b.passTarget === c || t.chaser === c)));
    // Receiving a pass: keep running onto it unless the stick is pulled clearly the other way.
    if (!assisted && !hasBall && !b.owner && b.passTarget === c) {
      var rx = c.ix - c.x, ry = c.iy - c.y, rl = hyp(rx, ry);
      // With assist he also waits under a dropping ball instead of running past it.
      if (rl < (this.assist ? 0.9 : 0) || (rl > 0.4 && (ux * rx + uy * ry) / rl > -0.3)) assisted = true;
    }
    if (c.state === 'run' || c.state === 'lunge') {
      if (assisted) { if (!b.owner && (b.passTarget === c || t.chaser === c)) { c.tx = c.ix; c.ty = c.iy; c.sprint = true; } }
      else {
        c.manual = true;
        var push = inp.sprint && !inp.slow ? (inp.sprintAmt === undefined ? 1 : inp.sprintAmt) : 0;
        var sp = c.pace * lerp(0.74, c.stamina < 0.05 ? 0.87 : 1, push) * (hasBall ? 0.93 : 1) * (inp.slow ? 0.68 : 1) * (c.boost > 0 ? 1.1 : 1);
        c.mvx = ux * sp * mag; c.mvy = uy * sp * mag; c.sprinting = push > 0.5 && mag > 0;
        c.shield = hasBall && inp.slow; c.jockey = !hasBall && inp.slow;
      }
    }
    if (hasBall && b.held) {
      if (inp.pass || inp.through) { var m = this._pickPassTarget(c, ux || t.dir, uy, 'pass'); if (m) this.passTo(c, m, 'pass', 0.5); else this._punt(c, ux, uy); }
      else if (inp.shootDown || inp.lob) this._punt(c, ux, uy);
      return;
    }
    if (hasBall) {
      // changing your mind while a shot is loading: sell the shot and turn away
      if (c.charging && (inp.pass || inp.through) && this._startSkill(c, 'fake', 1, ux || uy ? Math.atan2(uy, ux) : c.face)) return;
      if (inp.flick || inp.skill) {
        var way = inp.flick || [ux, uy], sk = this._skillFor(c, way[0], way[1], inp.slow);
        if (!inp.flick && sk.type === 'knock' && !inp.sprint) sk.type = 'step';
        if (this._startSkill(c, sk.type, sk.side)) return;
      }
      if (inp.driven) { this._humanPass(c, ux, uy, 'driven'); return; }      // a key of its own, or the finesse button held as pass is pressed
      if (inp.pass) { this._humanPass(c, ux, uy, inp.finesse && !c.charging ? 'driven' : 'pass'); return; }
      if (inp.through) { this._humanPass(c, ux, uy, 'through'); return; }
      if (inp.lob) { this._humanPass(c, ux, uy, 'lob'); return; }
      if (inp.shootDown) { c.charging = true; c.charge = 0; c.shotKind = null; }
      if (c.charging) { c.charge = Math.min(1, c.charge + dt / 0.85); this._latch(c); }
      if (inp.shootUp && c.charging) {
        var ch = c.charge; c.charging = false; c.charge = 0;
        if (c.shotKind === 'power' && this._inRange(c)) this._windUp(c, { ux: ux, uy: uy, charge: ch }); else this._humanShoot(c, ux, uy, ch);
      }
    } else if (teamBall) {
      // Asking for a first-time ball. A second tap right after the first kick is a slip of the thumb, not an order.
      if (!this.assist || this.time - b.kickTime > 0.26) {
        if (inp.pass || inp.driven) c.buffer = { type: inp.driven || (inp.finesse && !c.charging) ? 'driven' : 'pass', ux: ux, uy: uy, t: this.time };
        if (inp.through) c.buffer = { type: 'through', ux: ux, uy: uy, t: this.time };
        if (inp.lob) c.buffer = { type: 'lob', ux: ux, uy: uy, t: this.time };
      }
      if (inp.shootDown) { c.charging = true; c.charge = 0; c.shotKind = null; }
      if (c.charging) { c.charge = Math.min(1, c.charge + dt / 0.85); this._latch(c); }
      if (inp.shootUp && c.charging) { c.buffer = { type: 'shoot', ux: ux, uy: uy, t: this.time, charge: c.charge, kind: c.shotKind || null }; c.charging = false; c.charge = 0; }
    } else {
      c.charging = false; c.charge = 0;
      if (inp.flick) this.switchPlayer(t, inp.flick);
      else if (inp.switchP) this.switchPlayer(t);
      else if (c.state === 'run' && c.tackleCd <= 0) {
        if (inp.shootDown) this._standTackle(c);
        else if (inp.slide) this._startSlide(c, ux || Math.cos(c.face), (ux || uy) ? uy : Math.sin(c.face));
      }
    }
  }

  /* ------------------------------------------------------------------ skill moves */
  /* Which move does this direction ask for? It is read from where the player is facing: forward, sideways, back or nothing. */
  _skillFor(p, dx, dy, fancy) {
    if (hyp(dx, dy) < 0.3) return { type: 'step', side: 1 };
    var rel = Math.atan2(dy, dx) - p.face; while (rel > Math.PI) rel -= 6.283185307; while (rel < -Math.PI) rel += 6.283185307;
    var a = Math.abs(rel), side = rel >= 0 ? 1 : -1;
    return { type: a < 0.87 ? (fancy ? 'flick' : 'knock') : a > 2.27 ? 'back' : fancy ? 'spin' : 'side', side: side };
  }

  /* The move he actually does: a roulette needs three stars and a rainbow flick four; below that he does the plainer move in the same direction. */
  skillType(p, type) { return type === 'spin' && p.stars < 3 ? 'side' : type === 'flick' && p.stars < 4 ? 'knock' : type; }

  _startSkill(p, type, side, to) {
    type = this.skillType(p, type);
    var K = SKILLS[type], b = this.ball, t = this.teams[p.team], opp = this.teams[1 - p.team], cf = Math.cos(p.face), sf = Math.sin(p.face), i, q;
    if (p.skill || p.skillCd > 0 || p.state !== 'run' || b.owner !== p || b.held) return false;
    p.charging = false; p.charge = 0; p.stun = 0; p.stamina = Math.max(0, p.stamina - K.cost);
    p.skill = { type: type, t: 0, dur: K.dur, side: side || 1, face: p.face, to: to === undefined ? p.face : to, sp: clamp(hyp(p.vx, p.vy), 3.2, 7.5) };
    var mine = t.isHuman && t.ctrl === p;
    this.ev('skill', { kind: type, label: K.label, team: p.team, mine: mine, gk: p.role === 'GK' });
    // feints and flicks: the nearest man in front may buy it and stand still for a moment
    if (type === 'step' || type === 'fake' || type === 'knock' || type === 'flick') {
      var near = null, nd = 4.4;
      for (i = 0; i < opp.out.length; i++) { q = opp.out[i]; var dx = q.x - p.x, dy = q.y - p.y, d = hyp(dx, dy); if (q.state === 'run' && d < nd && (dx * cf + dy * sf) / (d || 1) > 0.1) { nd = d; near = q; } }
      if (near && this.rng() < clamp(0.6 + (p.ctl - near.tackle) * 0.4 + (mine && this.assist ? 0.12 : 0), 0.25, 0.92)) { near.stun = Math.max(near.stun, 0.5); near.tackleCd = 0.7; near.kickCd = Math.max(near.kickCd, 0.45); this.ev('beat', { mine: mine }); }
    }
    if (type === 'knock' || type === 'flick') {
      var v = type === 'knock' ? p.pace + 3.3 : clamp(p.skill.sp * 0.92, 4.4, 6);   // a knock is set against his own top speed, so he can catch it
      if (type === 'flick') { b.x = p.x - cf * 0.35; b.y = p.y - sf * 0.35; b.z = 0.2; }
      b.owner = null; b.vx = cf * v; b.vy = sf * v; b.vz = type === 'flick' ? 6.9 : 0; b.kickTime = this.time;
      b.lastTouch = p; b.lastTeam = p.team; b.passTarget = p; b.offside = []; b.shot = false; b.wasPass = false; b.shooter = null; b.flicked = type === 'flick' ? p : null;
      p.kickCd = type === 'flick' ? 0.7 : 0.3; p.boost = 1.6;
    }
    return true;
  }

  _inSkill(c) { if (!c.skill) return false; var u = c.skill.t / c.skill.dur, w = SKILLS[c.skill.type].safe; return u >= w[0] && u <= w[1]; }

  /* Someone has gone in on a player in the middle of a move. True if he was beaten. */
  _beaten(q, c) {
    if (!this._inSkill(c) || this.rng() >= clamp(0.76 + (c.ctl - q.tackle) * 0.4, 0.45, 0.93)) return false;
    if (q.state === 'lunge') { q.state = 'run'; q.home = false; }
    q.stun = 0.6; q.tackleCd = 0.9; this.ev('beat', { mine: this.isCtrl(c) }); return true;
  }

  _moveSkill(p, dt) {
    var k = p.skill, b = this.ball; k.t += dt;
    var u = Math.min(1, k.t / k.dur), ease = u * u * (3 - 2 * u), arch = Math.sin(Math.PI * u), fwd = k.sp, lat = 0, cf = Math.cos(k.face), sf = Math.sin(k.face);
    if (k.type === 'step') fwd *= u < 0.7 ? 0.72 : 1.15;
    else if (k.type === 'side') { fwd *= 0.6; lat = 6.4 * arch; }
    else if (k.type === 'back') { fwd *= 1 - 1.75 * ease; p.face = k.face + k.side * Math.PI * ease; }
    else if (k.type === 'spin') { fwd *= 0.85; lat = 3.4 * arch; p.face = k.face + k.side * 6.283185307 * ease; }
    else if (k.type === 'knock') fwd = Math.max(fwd, p.pace * 0.9) * 1.08;
    else if (k.type === 'wind') fwd *= 0.5 * (1 - u);
    else if (k.type === 'fake') { var turn = k.to - k.face; while (turn > Math.PI) turn -= 6.283185307; while (turn < -Math.PI) turn += 6.283185307; p.face = k.face + turn * ease; fwd *= 0.45 + 0.4 * u; cf = Math.cos(p.face); sf = Math.sin(p.face); }
    p.vx = cf * fwd - sf * k.side * lat; p.vy = sf * fwd + cf * k.side * lat;
    p.x = clamp(p.x + p.vx * dt, -HX - 3, HX + 3); p.y = clamp(p.y + p.vy * dt, -HY - 3, HY + 3);
    p.anim += (hyp(p.vx, p.vy) + 2) * dt * 2.5;
    if (k.type === 'wind' && (u >= 1 || b.owner !== p)) {      // strike it, unless the ball has gone
      p.skill = null; if (b.owner !== p || this.state !== 'play') return;
      if (k.shot.ai) this._aiShoot(p, this.teams[p.team], this.teams[1 - p.team], 'power'); else this._humanShoot(p, k.shot.ux, k.shot.uy, k.shot.charge, 'power');
      return;
    }
    if (u >= 1 || (k.type !== 'knock' && k.type !== 'flick' && b.owner !== p)) { p.skill = null; p.skillCd = 0.5; if (p.boost <= 0) p.boost = 0.5; if (k.type === 'spin') p.face = k.face; }
  }

  _closestTo(t, x, y, not) {
    var best = null, bd = 1e9;
    for (var i = 0; i < t.out.length; i++) { var p = t.out[i]; if (p === not || p.state === 'down') continue; var d = hyp(p.x - x, p.y - y); if (d < bd) { bd = d; best = p; } }
    return best || t.out[0];
  }

  /* The best-placed team-mate, or with `way` (a direction) the nearest one on that side of the current player. */
  switchPlayer(t, way) {
    var b = this.ball, best = null, bs = 1e9, i, p;
    if (t.lock) return;
    if (way && t.ctrl) {
      for (i = 0; i < t.out.length; i++) {
        p = t.out[i]; if (p === t.ctrl || p.state === 'down') continue;
        var wx = p.x - t.ctrl.x, wy = p.y - t.ctrl.y, wd = hyp(wx, wy) || 1, cos = (wx * way[0] + wy * way[1]) / wd;
        if (cos > 0.5 && wd / (cos * cos) < bs) { bs = wd / (cos * cos); best = p; }
      }
      if (best) this.setCtrl(t, best);
      return;
    }
    for (i = 0; i < t.out.length; i++) {
      p = t.out[i]; if (p === t.ctrl || p.state === 'down') continue;
      var s = b.owner ? hyp(p.x - b.x, p.y - b.y) + ((p.x - b.x) * t.dir > 2 ? 5 : 0) : p.tBall * 8;
      if (s < bs) { bs = s; best = p; }
    }
    if (best) this.setCtrl(t, best);
  }

  /* How blocked is the way to a team-mate? 0 is clear, 1 is a man standing in it. */
  _blocked(m, opp) {
    var b = this.ball, bx = m.x - b.x, by = m.y - b.y, L = hyp(bx, by) || 1, worst = 0; bx /= L; by /= L;
    for (var i = 0; i < opp.out.length; i++) {
      var o = opp.out[i], along = (o.x - b.x) * bx + (o.y - b.y) * by; if (along < 1 || along > L - 1.2) continue;
      var r = 1 - clamp((Math.abs((o.x - b.x) * by - (o.y - b.y) * bx) - 0.6) / 1.6, 0, 1); if (r > worst) worst = r;
    }
    return worst;
  }

  _pickPassTarget(c, dx, dy, kind) {
    var t = this.teams[c.team], best = null, bs = -1e9, n = hyp(dx, dy) || 1, help = this.assist && t.isHuman, opp = this.teams[1 - c.team], off = help && this.offsideOn ? this.offsideSet(c) : []; dx /= n; dy /= n;
    for (var i = 0; i < t.players.length; i++) {
      var m = t.players[i]; if (m === c || m.state === 'down') continue;
      var mx = m.x - c.x, my = m.y - c.y, dist = hyp(mx, my);
      if (dist < (kind === 'lob' ? 9 : 3) || dist > (kind === 'pass' ? 48 : 55)) continue;
      // Anyone within 60 degrees of the aim. With help, further round too, but only if there is nobody better in front.
      var cosA = (mx * dx + my * dy) / dist; if (cosA < (help ? -0.3 : 0.5)) continue;
      var s = cosA * 42 - (cosA < 0.5 ? 8 + (0.5 - cosA) * 20 : 0) - Math.abs(dist - (kind === 'lob' ? 27 : 16)) * 0.55 - (m.role === 'GK' ? 12 : 0);
      if (kind === 'through') s += (m.x - c.x) * t.dir * 0.25;
      if (help) {      // of the men you might mean, prefer one who is free and can be reached
        var open = 6; for (var j = 0; j < opp.out.length; j++) { var od = hyp(opp.out[j].x - m.x, opp.out[j].y - m.y); if (od < open) open = od; }
        s += open - (kind === 'lob' ? 0 : this._blocked(m, opp) * 10 + this._laneRisk(m, opp) * 9) - (off.indexOf(m) >= 0 ? 11 : 0);
      }
      if (s > bs) { bs = s; best = m; }
    }
    return best;
  }

  _humanPass(c, ux, uy, kind) {
    var dx = ux, dy = uy;
    if (!dx && !dy) { dx = Math.cos(c.face); dy = Math.sin(c.face); }
    var m = this._pickPassTarget(c, dx, dy, kind === 'driven' ? 'pass' : kind), d = this.teams[c.team].dir;
    // from the wing near the byline, a lob is a cross
    if (kind === 'lob' && m && c.x * d > 30 && Math.abs(c.y) > 12 && m.x * d > 32 && Math.abs(m.y) < 12) kind = 'cross';
    if (m) this.passTo(c, m, kind, this.assist ? 0.12 : 0.45);
    else if (kind === 'lob') { var v = solveLob(26, 0.5, 0); this.kick(c, dx * v * Math.cos(0.5), dy * v * Math.cos(0.5), v * Math.sin(0.5), { type: 'pass' }); }
    else this.kick(c, dx * (kind === 'driven' ? 26 : 17), dy * (kind === 'driven' ? 26 : 17), 0, { type: 'pass', driven: kind === 'driven' });
  }

  /* Where an assisted shot is heading: the corner you point at, or else the one the keeper is leaving open, and never over the bar. */
  shotAim(c, uy, charge, kind) {
    var d = this.teams[c.team].dir, b = this.ball, gk = this.teams[1 - c.team].players[0], K = SHOTS[kind] || SHOTS.normal;
    if (!this.assist || !this._inRange(c)) return null;
    var corner = Math.abs(uy) > 0.3 ? (uy > 0 ? 1 : -1) : Math.abs(gk.y) > 0.25 ? (gk.y > 0 ? -1 : 1) : (b.y > 0 ? -1 : 1);
    return { x: d * HX, y: corner * (GOAL_HALF - K.inset), z: clamp(K.z0 + K.z1 * charge, 0.15, GOAL_H - 0.42) };
  }
  /* How much weaker this kick is for being on his other foot: 0 on the good one, up to 0.75 for a two-star weak foot. A ball struck
     to his left as he faces comes naturally off the right foot, and the other way about; straight ahead he uses his better one. */
  _weak(p, ang) { var turn = wrapPi(ang - p.face), with_ = turn > 0.25 ? 'R' : turn < -0.25 ? 'L' : p.foot; return with_ === p.foot ? 0 : (5 - (p.wf || 2)) / 4; }
  /* Near enough for a shot at goal, not just a clearance? */
  _inRange(c) { var d = this.teams[c.team].dir, b = this.ball; return !(b.x * d < -8 || hyp(d * HX - b.x, b.y) > 46); }

  /* The marker for the player's own shot while its power builds; nothing if this will not be a shot at goal. */
  aimNow(ti) {      // ti: which side's, when two people play; the first player's if left out
    var side = ti === 0 || ti === 1 ? ti : this.human, c = side >= 0 && this.teams[side].isHuman ? this.teams[side].ctrl : null, r = this.restart, i = this.inputs[side >= 0 ? side : 0], mag = hyp(i.mx, i.my); if (!c || !c.charging) return null;
    var ours = this.state === 'play' && this.ball.owner === c;      // penalties and free kicks have their own aiming
    return ours ? this.shotAim(c, mag > 0.25 ? i.my / mag : 0, c.charge, c.shotKind) : null;
  }
  /* Can this set piece be shot straight at goal? */
  _direct(r) { var d = this.teams[r.team].dir, in_ = HX - r.x * d; return r.type === 'penalty' || (r.type === 'freekick' && hyp(in_, r.y) < 32 && r.x * d > 0 && Math.abs(r.y) < 2.2 * in_ + 4); }

  /* Which kind of shot is being asked for. Either button counts at any moment while the shot charges; power wins over finesse. */
  _latch(p) { var i = this.inputs[p.team]; if (i.power) p.shotKind = 'power'; else if (i.finesse && p.shotKind !== 'power') p.shotKind = 'finesse'; }

  /* A power shot takes a moment: he plants a foot and swings. The ball can be taken off him while he does. */
  _windUp(p, shot) {
    p.charging = false; p.charge = 0; p.shotKind = null;
    p.skill = { type: 'wind', t: 0, dur: SHOTS.power.wind, side: 1, face: p.face, to: p.face, sp: clamp(hyp(p.vx, p.vy), 1.5, 5), shot: shot };
    this.ev('windup', { mine: this.isCtrl(p), by: p });
  }

  /* kind: 'finesse', 'power' or nothing. Left out, it is whatever was held while the shot charged. */
  _humanShoot(c, ux, uy, charge, kind) {
    var t = this.teams[c.team], d = t.dir, b = this.ball, gx = d * HX, dist = hyp(gx - b.x, b.y), header = b.z > 1.0;
    if (kind === undefined) kind = c.shotKind;
    c.shotKind = null; if (header || !SHOTS[kind]) kind = null;      // a header cannot be curled or blasted
    if (!this._inRange(c)) {
      var ang = (ux || uy) ? Math.atan2(uy, ux) : (d > 0 ? 0 : Math.PI), v = 17 + charge * 12, phi = 0.5;
      this.kick(c, Math.cos(ang) * v * Math.cos(phi), Math.sin(ang) * v * Math.cos(phi), v * Math.sin(phi), { type: 'clear' });
      return;
    }
    var K = SHOTS[kind || 'normal'], aim = this.shotAim(c, uy, charge, kind), ty, tz, sp;
    var tq = c.touch || null, timed = !!tq && tq.q > 0, poor = !!tq && tq.q < 0, volley = !!tq && tq.kind === 'volley';      // a first-time header or volley, and how well it was timed
    var wk = header ? 0 : this._weak(c, Math.atan2((aim ? aim.y : 0) - b.y, gx - b.x)), wild = (1 + 0.9 * wk) * (timed ? 0.6 : poor ? (volley ? 1.7 : 1.6) : 1);
    var pace = (1 - 0.12 * wk) * (header ? (timed ? 0.86 : poor ? 0.6 : 0.68) : volley && timed ? 1.12 : 1);
    if (timed) this.ev('timed', { kind: tq.kind, team: c.team, name: c.name, mine: this.isCtrl(c) });
    if (aim) {      // close to the marked spot, further off it when he is a poor finisher, closed down or a long way out
      sp = (K.v0 + K.v1 * charge) * pace;
      // a placed shot needs room to line up; a blasted one gets wilder the further out it is struck
      var off = (0.5 + (1 - c.shot) * 0.7 + (c.pressure < 2 ? (kind === 'finesse' ? 1.1 : 0.35) : 0)) * K.spread * (kind === 'power' ? clamp(dist / 16, 0.8, 2.2) : 1) * wild;
      ty = aim.y + clamp(this.gauss(), -1.7, 1.7) * off * 0.62 * clamp(dist / 16, 0.7, 1.6);
      // only a power shot can fly over the bar
      tz = clamp(aim.z + this.gauss() * (kind === 'power' ? 0.5 * clamp(dist / 16, 0.8, 2.2) : 0.16), 0.15, kind === 'power' ? GOAL_H + 1.2 : GOAL_H - 0.42);
    } else {
      ty = Math.abs(uy) > 0.3 ? (uy > 0 ? 1 : -1) * (GOAL_HALF - 0.8) : (this.rng() - 0.5) * 3.4;
      var sig = (0.012 + (1 - c.shot) * 0.035) * (1 + charge * 0.8) * (c.pressure < 2 ? 1.35 : 1) * (header ? 1.5 : 1) * K.spread * wild;
      var a = Math.atan2(ty - b.y, gx - b.x) + this.gauss() * sig;
      sp = (kind === 'power' ? K.v0 + K.v1 * charge : (17 + 15 * charge) * (kind === 'finesse' ? 0.8 : 1)) * pace * (header ? 0.62 / 0.68 : 1);
      tz = 0.25 + charge * charge * 2.5 + this.gauss() * 0.22 * (0.5 + charge);
      if (kind !== 'finesse') { var T = dist / (sp * 0.94), vz = (tz - b.z + 0.5 * G * T * T) / T; this.kick(c, Math.cos(a) * sp, Math.sin(a) * sp, vz, { type: 'shot', kind: kind }); return; }
      ty = b.y + (gx - b.x) * Math.tan(a);
    }
    if (kind === 'finesse') this.curlAt(c, gx, ty, tz, sp, K.curl, kind); else this.shootAt(c, gx, ty, tz, sp, kind);
  }

  _punt(c, ux, uy) {
    var t = this.teams[c.team], ang = (ux || uy) ? Math.atan2(uy * 0.6, ux || t.dir * 0.5) : (t.dir > 0 ? 0 : Math.PI);
    if (Math.cos(ang) * t.dir < 0.3) ang = t.dir > 0 ? 0 : Math.PI;
    var v = solveLob(46, 0.6, 1.1);
    this.kick(c, Math.cos(ang) * v * Math.cos(0.6), Math.sin(ang) * v * Math.cos(0.6), v * Math.sin(0.6), { type: 'clear', noOffside: true });
  }

  /* Step in and win it. With assist the player goes to the ball from any angle, as long as it is within a stride or two. */
  _standTackle(p) {
    var b = this.ball; p.state = 'lunge'; p.home = this.assist && !b.held && hyp(b.x - p.x, b.y - p.y) < 3.4; p.stateT = p.home ? 0.34 : 0.2;
    if (!p.home) { p.vx += Math.cos(p.face) * 3.5; p.vy += Math.sin(p.face) * 3.5; }
  }

  _startSlide(p, dx, dy) {
    var n = hyp(dx, dy) || 1, b = this.ball; p.home = false;
    if (this.assist && this.isCtrl(p) && hyp(b.x - p.x, b.y - p.y) < 8) {
      // aim for where the ball will be when you get there, if that is roughly where you pointed
      var tt = 0.3, ax = 0, ay = 0; var mv = b.owner || b; for (var i = 0; i < 4; i++) { ax = b.x + mv.vx * tt - p.x; ay = b.y + mv.vy * tt - p.y; tt = clamp(hyp(ax, ay) / 9.6, 0.05, 0.7); }
      var an = hyp(ax, ay) || 1; if ((ax * dx + ay * dy) / (an * n) > 0.15) { dx = ax; dy = ay; n = an; p.home = true; }
    }
    p.state = 'slide'; p.stateT = 0.55; p.slideHit = false; p.tackleCd = 1.0;
    var v = p.home ? 10.4 : 9.5; p.vx = dx / n * v; p.vy = dy / n * v; p.face = Math.atan2(dy, dx);
  }

  /* ------------------------------------------------------------------ kicking */
  offsideSet(p) {
    var t = this.teams[p.team], opp = this.teams[1 - p.team], d = t.dir, x1 = -99, x2 = -99, i, res = [];
    for (i = 0; i < opp.players.length; i++) { var ox = opp.players[i].x * d; if (ox > x1) { x2 = x1; x1 = ox; } else if (ox > x2) x2 = ox; }
    var bx = this.ball.x * d;
    for (i = 0; i < t.players.length; i++) { var m = t.players[i], mx = m.x * d; if (m !== p && mx > 0.3 && mx > bx + 0.3 && mx > x2 + 0.3) res.push(m); }
    return res;
  }

  kick(p, vx, vy, vz, o) {
    var b = this.ball, t = this.teams[p.team]; o = o || {};
    b.owner = null; b.held = false; b.inNet = 0;
    b.vx = vx; b.vy = vy; b.vz = vz; if (b.z < 0.03 && vz > 0) b.z = 0.03;
    b.lastTouch = p; b.lastTeam = p.team; b.kickTime = this.time;
    b.passTarget = o.target || null; b.curl = o.curl || 0; b.dip = o.dip || 0; b.kind = o.kind || null; b.driven = !!o.driven;
    b.shot = o.type === 'shot';
    b.shooter = b.shot ? p : null; b.shotTime = this.time;
    b.read = !b.shot ? 0 : o.read !== undefined ? o.read : (this.rng() - 0.5) * 0.2;      // some shots the keeper sees early, some late
    b.wasPass = o.type === 'pass' || o.type === 'cross';
    b.offside = (o.noOffside || !this.offsideOn) ? [] : this.offsideSet(p);
    b.flicked = null; p.skill = null; p.kickT = 0.3; p.kickCd = 0.32; p.face = Math.atan2(vy, vx); p.charging = false; p.charge = 0; p.buffer = null;
    if (b.wasPass) t.stats.passes++;
    if (b.shot) { t.stats.shots++; p.st.shots++; this.ev('shot'); }
    this.ev('kick', { power: Math.min(1, Math.sqrt(vx * vx + vy * vy + vz * vz) / 30), shot: b.shot, mine: t.isHuman && t.ctrl === p, kind: b.kind, by: p });
    if (t.isHuman && o.target && o.target.role !== 'GK') this.setCtrl(t, o.target);
    if (this.teams[1 - p.team].isHuman) this.teams[1 - p.team].autoSwitchT = 0.14;
  }

  /* How soon could this player touch a ball passing over a point? */
  _reach(o, x, y) { return Math.max(0, hyp(o.x - x, o.y - y) - 0.8) / (o.pace * 0.96) + 0.16; }

  /* The best way to play a runner in: where to, how hard, and along the ground or over the top. The ball should arrive when he does. */
  _throughPlan(m) {
    var b = this.ball, t = this.teams[m.team], foes = this.teams[1 - m.team].players, hx = m.vx + t.dir * 3, hy = m.vy * 0.6, n = hyp(hx, hy) || 1, best = null, bs = -1e9, i, s, o; hx /= n; hy /= n;
    for (var k = 3; k <= 17; k += 1.4) {
      var x = m.x + hx * k, y = m.y + hy * k; if (Math.abs(x) > HX - 3 || Math.abs(y) > HY - 2) break;
      var far = hyp(x - b.x, y - b.y) || 1, cx = (x - b.x) / far, cy = (y - b.y) / far, mine = k / (m.pace * 0.96) + 0.12, race = 1;
      for (i = 0; i < foes.length; i++) race = Math.min(race, this._reach(foes[i], x, y) - mine);
      // along the ground: does anyone get to it on the way?
      var lo = 9, hi = 27, lane = 1; for (i = 0; i < 8; i++) { var mid = (lo + hi) / 2; if (rollTime(mid, far) > mine) lo = mid; else hi = mid; }
      for (s = 2; s < far - 1; s += 1.5) { var tb = rollTime(hi, s); for (i = 0; i < foes.length; i++) lane = Math.min(lane, this._reach(foes[i], b.x + cx * s, b.y + cy * s) - tb); }
      var safe = Math.min(race, lane), score = safe * 7 + k * 0.3 - (safe < 0.08 ? 8 : 0);
      if (score > bs) { bs = score; best = { x: x, y: y, v: hi, phi: 0 }; }
      // over the top: slower to control, so only when the ground is worse
      if (far < 12) continue;
      var phi = 0.62, v = solveLob(far, phi, 0), air = far / (v * Math.cos(phi) * 0.96), clear = 1;
      for (i = 0; i < foes.length; i++) { o = foes[i]; s = (o.x - b.x) * cx + (o.y - b.y) * cy; if (s > 0.5 && s < far - 2 && Math.abs((o.x - b.x) * cy - (o.y - b.y) * cx) < 1.2 && s * Math.tan(phi) - G * s * s / (2 * v * v * Math.cos(phi) * Math.cos(phi)) < 2.4) clear = -1; }
      score = Math.min(race - Math.max(0, air - mine), clear) * 7 + k * 0.3 - Math.abs(air - mine) * 4 - 8;
      if (score > bs) { bs = score; best = { x: x, y: y, v: v, phi: phi }; }
    }
    return best;
  }

  passTo(p, m, kind, ns, extra) {
    var b = this.ball, t = this.teams[p.team], d = t.dir;
    if (kind === 'through' && this.assist && t.isHuman && !(t.lock && p !== t.lock && m !== t.lock)) {      // (with one player only: the passes I play and the ones played to me)
      var plan = this._throughPlan(m);
      if (plan) { var th = Math.atan2(plan.y - b.y, plan.x - b.x) + this.gauss() * 0.006, flat = plan.v * Math.cos(plan.phi); this.kick(p, Math.cos(th) * flat, Math.sin(th) * flat, plan.v * Math.sin(plan.phi), { type: 'pass', target: m }); return; }
    }
    var dist = hyp(m.x - b.x, m.y - b.y);
    var hard = kind === 'driven'; if (hard) kind = 'pass';      // a driven pass: an ordinary one struck much harder, and never lofted
    var lob = kind === 'cross' || kind === 'lob' || (dist > 34 && !hard);
    var v = kind === 'through' ? clamp(Math.sqrt(49 + 6.8 * dist) + 2, 12, 24) : kind === 'throw' ? clamp(7 + dist * 0.55, 8, 15) : clamp(13 + dist * 0.45, 14, 27);
    var tf = lob ? 0.3 + dist / 16 : dist / (v * 0.9);
    var lead = kind === 'through' ? 1.0 : 0.75;
    var tx = m.x + m.vx * tf * lead, ty = m.y + m.vy * tf * lead;
    if (kind === 'through') tx += d * clamp(4 + dist * 0.22, 5, 13);
    tx = clamp(tx, -HX + 2.5, HX - 2.5); ty = clamp(ty, -HY + 1.5, HY - 1.5);
    dist = hyp(tx - b.x, ty - b.y);
    var ang = Math.atan2(ty - b.y, tx - b.x); ang += this.gauss() * (0.015 + (1 - p.pass) * 0.05) * (ns || 1) * (1 + 0.6 * (kind === 'throw' ? 0 : this._weak(p, ang)));
    var o = { type: kind === 'cross' ? 'cross' : 'pass', target: m, driven: hard };
    if (extra) for (var key in extra) o[key] = extra[key];
    if (lob) {
      var phi = kind === 'cross' ? 0.5 : 0.44, vv = solveLob(Math.max(6, dist), phi, b.z);
      this.kick(p, Math.cos(ang) * vv * Math.cos(phi), Math.sin(ang) * vv * Math.cos(phi), vv * Math.sin(phi), o);
    } else {
      if (kind !== 'through' && kind !== 'throw') v = hard ? clamp(19 + dist * 0.62, 22, 37) : clamp(13 + dist * 0.45, 14, 27) * (kind === 'pass' && this.assist && t.isHuman && !(t.lock && p !== t.lock && m !== t.lock) ? 1.1 : 1);      // a firmer ball is harder to cut out
      this.kick(p, Math.cos(ang) * v, Math.sin(ang) * v, kind === 'throw' ? 1.5 + dist * 0.1 : 0, o);
    }
  }

  shootAt(p, gx, ty, tz, v, kind) {
    var b = this.ball, dx = gx - b.x, dy = ty - b.y, dh = hyp(dx, dy) || 1;
    var T = dh / (v * 0.94), vz = (tz - b.z + 0.5 * G * T * T) / T;
    this.kick(p, dx / dh * v, dy / dh * v, vz, { type: 'shot', kind: kind || null });
  }

  /* A curling shot: it sets off outside the target and bends in towards the middle of the goal. Works the launch out by trying it. */
  curlAt(p, gx, ty, tz, v, curl, kind) {
    var b = this.ball, d = gx > b.x ? 1 : -1, dh = hyp(gx - b.x, ty - b.y) || 1, a = Math.atan2(ty - b.y, gx - b.x), T = dh / (v * 0.94), vz = (tz - b.z + 0.5 * G * T * T) / T;
    var w = -(ty >= 0 ? 1 : -1) * d * curl;
    for (var it = 0; it < 6; it++) {
      var s = { x: b.x, y: b.y, z: Math.max(b.z, 0.03), vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: vz, curl: w }, n = 0, px = s.x, py = s.y, pz = s.z;
      while (n++ < 300 && (gx - s.x) * d > 0) { px = s.x; py = s.y; pz = s.z; ballStep(s, 1 / 120); }
      var u = (gx - px) / ((s.x - px) || 1e-6), yc = py + (s.y - py) * u, zc = pz + (s.z - pz) * u;
      a += d * (ty - yc) / dh; vz += (tz - zc) / (n / 120);
    }
    this.kick(p, Math.cos(a) * v, Math.sin(a) * v, vz, { type: 'shot', kind: kind || null, curl: w });
  }

  /* ------------------------------------------------------------------ AI on the ball */
  _laneRisk(m, opp) {
    var b = this.ball, ax = b.x, ay = b.y, bx = m.x - ax, by = m.y - ay, L2 = bx * bx + by * by, L = Math.sqrt(L2), risk = 0;
    if (L2 < 1) return 0;
    for (var i = 0; i < opp.players.length; i++) {
      var o = opp.players[i], tt = clamp(((o.x - ax) * bx + (o.y - ay) * by) / L2, 0, 1);
      if (tt < 0.08) continue;
      var dd = hyp(o.x - (ax + bx * tt), o.y - (ay + by * tt));
      var margin = dd - o.pace * 0.8 * (L * tt / 18) - 0.8;
      var r = clamp(1 - margin / 3, 0, 1); if (r > risk) risk = r;
    }
    return risk;
  }

  _laneBlocked(x0, y0, x1, y1, opp, maxDist, width) {
    var bx = x1 - x0, by = y1 - y0, L = hyp(bx, by) || 1; bx /= L; by /= L;
    for (var i = 0; i < opp.out.length; i++) {
      var o = opp.out[i], along = (o.x - x0) * bx + (o.y - y0) * by;
      if (along < 0.4 || along > maxDist) continue;
      if (Math.abs((o.x - x0) * by - (o.y - y0) * bx) < width) return true;
    }
    return false;
  }

  _aiCarrier(p, dt) {
    if (p.skill) return;
    var t = this.teams[p.team], opp = this.teams[1 - p.team], d = t.dir, gx = d * HX, i, o;
    var nd = 99;
    for (i = 0; i < opp.players.length; i++) { o = opp.players[i]; var dd = hyp(o.x - p.x, o.y - p.y); if (dd < nd) nd = dd; }
    p.pressure = nd;
    if (nd < 2.3 && p.role !== 'GK' && p.skillCd <= 0 && p.stamina > 0.3 && this.rng() < t.diff.flair * p.ctl * dt) {
      // a man close by: go past him on the side he is not on
      for (i = 0; i < opp.out.length; i++) if (hyp(opp.out[i].x - p.x, opp.out[i].y - p.y) === nd) break;
      o = opp.out[i]; var left = o && (o.y - p.y) * Math.cos(p.face) - (o.x - p.x) * Math.sin(p.face) > 0;
      if (this._startSkill(p, this.rng() < 0.3 ? 'step' : p.ctl > 0.75 && this.rng() < 0.4 ? 'spin' : 'side', left ? -1 : 1)) return;
    }
    p.aiT -= dt;
    if (p.aiT <= 0) {
      p.aiT = t.diff.think * (0.7 + this.rng() * 0.6);
      if (this._aiDecide(p, t, opp, nd)) return;
    }
    var xt = p.x * d, ax, ay;
    if (p.role === 'GK') { ax = d; ay = 0; }
    else if (xt > 38 && Math.abs(p.y) > 9) { ax = d * 0.25; ay = p.y > 0 ? -1 : 1; }
    else if (Math.abs(p.y) > 20 && xt < 34) { ax = d; ay = p.y > 0 ? -0.08 : 0.08; }
    else { ax = gx - p.x; ay = clamp(p.y * 0.25, -4, 4) - p.y; }
    var n = hyp(ax, ay) || 1; ax /= n; ay /= n;
    var sx = ax, sy = ay;
    for (i = 0; i < opp.players.length; i++) {
      o = opp.players[i];
      if (o.state === 'slide' && o.stateT > 0.22) continue;      // it takes him a moment to see a slide coming
      var ox = o.x - p.x, oy = o.y - p.y, od = hyp(ox, oy);
      if (od < 7 && od > 0.01) {
        var ahead = (ox * ax + oy * ay) / od;
        if (ahead > -0.2) {
          var w = (7 - od) / 7 * (0.9 + ahead), cross = ax * oy - ay * ox;
          sx += (cross > 0 ? ay : -ay) * w * 1.1 - ox / od * w * 0.35;
          sy += (cross > 0 ? -ax : ax) * w * 1.1 - oy / od * w * 0.35;
        }
      }
    }
    if (p.y > HY - 3) sy -= (p.y - (HY - 3)) * 0.7; if (p.y < -HY + 3) sy += (-HY + 3 - p.y) * 0.7;
    if (xt > HX - 4) sx -= d * (xt - (HX - 4)) * 0.7; if (xt < -HX + 4) sx += d * (-HX + 4 - xt) * 0.7;
    n = hyp(sx, sy) || 1;
    p.tx = p.x + sx / n * 6; p.ty = p.y + sy / n * 6; p.sprint = nd > 3.5 || xt > 20;
  }

  _aiDecide(p, t, opp, nd) {
    var b = this.ball, d = t.dir, gx = d * HX, xt = p.x * d, df = t.diff, i, m;
    var dGoal = hyp(gx - p.x, p.y), pressured = nd < 2.6;
    if (p.role !== 'GK' && xt > 14 && dGoal < 31) {
      var adx = Math.abs(gx - p.x) + 0.01;
      var win = Math.abs(Math.atan2(GOAL_HALF - p.y, adx) - Math.atan2(-GOAL_HALF - p.y, adx));
      if (win > 0.14) {
        var pr = dGoal < 9 ? 1 : dGoal < 14 ? 0.7 : dGoal < 20 ? 0.35 : dGoal < 26 ? 0.12 : 0.03;
        if (this._laneBlocked(p.x, p.y, gx, 0, opp, 7, 0.9)) pr *= 0.35;
        if (pressured) pr *= 1.4;
        if (this.rng() < pr) { this._aiShoot(p, t, opp); return true; }
      }
    }
    var best = null, bs = -1e9;
    for (i = 0; i < t.players.length; i++) {
      m = t.players[i]; if (m === p || m.state === 'down') continue;
      var dist = hyp(m.x - p.x, m.y - p.y);
      if (dist < 5 || dist > 42) continue;
      if (m.role === 'GK' && !(pressured && xt < -15)) continue;
      var mt = m.x * d;
      if (this.offsideOn && mt > t.offLine + 0.2 && mt > b.x * d && this.rng() > df.offsideErr) continue;
      var open = 10;
      for (var j = 0; j < opp.players.length; j++) { var oo = opp.players[j], od = hyp(oo.x - m.x, oo.y - m.y); if (od < open) open = od; }
      var s = (m.x - p.x) * d * 0.85 + open * 1.3 - this._laneRisk(m, opp) * 32 - (dist > 28 ? (dist - 28) * 0.6 : 0);
      if (m.role === 'FWD' && mt > 20) s += 4;
      if (mt > 30 && Math.abs(m.y) < 14) s += 5;
      if (m.role === 'GK') s -= 15;
      if (s > bs) { bs = s; best = m; }
    }
    var space = 12;
    for (i = 0; i < opp.players.length; i++) { var q = opp.players[i], qx = (q.x - p.x) * d, qy = q.y - p.y; if (qx > -1 && qx < 12 && Math.abs(qy) < 5) space = Math.min(space, hyp(qx, qy)); }
    var dribVal = space * 1.5 + (xt > 25 ? 4 : 0) + 3 + this.rng() * 6;
    if (p.role === 'GK') dribVal = -99;
    if (best && (pressured ? bs > -4 : bs > dribVal)) {
      var bt = best.x * d, kind = 'pass';
      if ((best.x - p.x) * d > 6 && bt > t.offLine - 5 && bt < 40 && best.role !== 'DEF') kind = 'through';
      if (xt > 34 && Math.abs(p.y) > 13 && Math.abs(best.y) < 11 && bt > 34) kind = 'cross';
      this.passTo(p, best, kind, df.passNoise); return true;
    }
    if ((pressured && xt < -28) || p.role === 'GK') {
      var ang = Math.atan2((p.y > 0 ? 1 : -1) * 0.35, d), v = solveLob(38, 0.55, 0);
      this.kick(p, Math.cos(ang) * v * Math.cos(0.55), Math.sin(ang) * v * Math.cos(0.55), v * Math.sin(0.55), { type: 'clear' });
      return true;
    }
    return false;
  }

  /* kind is given when a wind-up has just finished; otherwise he may choose to curl it or to wind up for a power shot. */
  _aiShoot(p, t, opp, kind) {
    var b = this.ball, gx = t.dir * HX, gk = opp.players[0], df = t.diff, dist = hyp(gx - b.x, b.y);
    if (kind === undefined && b.z < 0.5 && p.role !== 'GK' && this.state === 'play' && b.owner === p) {
      var r = this.rng();
      // from range and with room, he may wind up; nearer in and at an angle, he may curl it
      if (dist > 17 && dist < 31 && p.pressure > 2.2 && r < 1.1 * df.flair) { this._windUp(p, { ai: true }); return; }
      if (dist > 11 && dist < 22 && Math.abs(b.y) > 2.5 && p.pressure > 2.2 && r > 1 - 0.9 * df.flair * (0.4 + p.shot)) kind = 'finesse';
    }
    var K = SHOTS[kind] || SHOTS.normal;
    var ty = (gk.y > 0 ? -1 : 1) * (GOAL_HALF - (kind === 'finesse' ? 0.6 : 0.9)); if (!kind && this.rng() < 0.25) ty = -ty;
    var wk = b.z > 1 ? 0 : this._weak(p, Math.atan2(ty - b.y, gx - b.x)), slow = 1 - 0.12 * wk;      // his other foot: wilder and a little softer
    ty += this.gauss() * (0.5 + (1 - p.shot) * 1.6) * df.shotNoise * (dist / 16) * (kind === 'finesse' ? 0.6 : kind === 'power' ? 1.3 : 1) * (1 + 0.9 * wk);
    var tz = 0.3 + this.rng() * 1.3 + Math.abs(this.gauss()) * 0.5 * df.shotNoise * (dist / 18) * (kind === 'power' ? 1.6 : 1);
    if (kind === 'finesse') this.curlAt(p, gx, ty, tz, (18 + p.shot * 5) * slow, K.curl, kind);
    else this.shootAt(p, gx, ty, tz, (kind === 'power' ? 31 + p.shot * 5 + this.rng() * 2 : 22 + p.shot * 7 + this.rng() * 2) * slow, kind);
  }

  /* ------------------------------------------------------------------ tackles and fouls */
  _tackles(dt) {
    var b = this.ball, c = b.owner; if (!c || b.held || c.safe > 0) return;
    var def = this.teams[1 - c.team];
    for (var i = 0; i < def.players.length; i++) {
      var q = def.players[i]; if (q.state === 'down' || q.state === 'dive') continue;
      var db = hyp(q.x - b.x, q.y - b.y), dc = hyp(q.x - c.x, q.y - c.y);
      if (q.state === 'slide') {
        if (q.slideHit) continue;
        // assist gives a slide from the front or side a cleaner reach; from behind there is no such favour
        var neat = this.assist && this.isCtrl(q) && ((q.x - c.x) * Math.cos(c.face) + (q.y - c.y) * Math.sin(c.face)) / (dc || 1) > -0.4;
        if ((db < 1 || dc < 0.8) && this._beaten(q, c)) { q.slideHit = true; continue; }
        if (db < (neat ? 1.3 : 0.95)) {
          q.slideHit = true; def.stats.tackles++; q.st.tackles++; c.stun = 0.5; c.kickCd = Math.max(c.kickCd, 0.5); this.ev('tackle', this._who(q, c));      // he cannot simply pick it up again
          this._touchLoose(q, q.vx * 0.9 + (this.rng() - 0.5) * 3, q.vy * 0.9 + (this.rng() - 0.5) * 3, 0); return;
        }
        if (dc < (neat ? 0.55 : 0.7)) { q.slideHit = true; this._foul(q, c, true); return; }
        continue;
      }
      if (q.state === 'lunge') { if (db < (q.jockey ? 1.45 : 1.25)) { q.state = 'run'; q.home = false; this._tackleAttempt(q, c, def, 0.18, dc); return; } continue; }
      if (q.tackleCd > 0 || q.stun > 0) continue;
      if (q.role === 'GK') {
        if (db < 1.3 && this.inOwnBox(def, q.x, q.y) && this.rng() < 3.5 * dt) {
          q.tackleCd = 0.6;
          if (this.rng() < 0.62) { this._hold(q); return; }
          q.stun = 0.4;
        }
        continue;
      }
      if (db < 0.98) {
        var isCtrl = def.isHuman && def.ctrl === q && !def.ctrlAuto;
        var rate = isCtrl ? 1.6 : def.diff.tackle * (def.isHuman && !def.lock ? 0.9 : 1);
        if (this.rng() < rate * dt) { this._tackleAttempt(q, c, def, isCtrl ? -0.05 : 0, dc); if (this.state !== 'play' || b.owner !== c) return; }
      }
    }
  }

  /* Was the human player the one tackling, or the one tackled? */
  _who(q, c) { return { mine: this.isCtrl(q), onMe: this.isCtrl(c) }; }

  _tackleAttempt(q, c, def, bonus, dc) {
    var b = this.ball, help = this.assist && this.isCtrl(q);
    if (this._beaten(q, c)) return;
    if (help) bonus += 0.1;
    var cosF = ((q.x - c.x) * Math.cos(c.face) + (q.y - c.y) * Math.sin(c.face)) / (dc || 1);
    var ps = clamp(0.5 + (q.tackle - c.ctl) * 0.45 + bonus + def.diff.tk + (cosF > 0.3 ? 0.08 : cosF < -0.3 ? -0.18 : 0) + (c.sprinting ? 0.08 : 0) - (c.shield ? (cosF > 0.3 ? 0.2 : 0.36) : 0) - (c.phy - 0.75) * 0.12, c.shield && cosF <= 0.3 ? 0.04 : 0.1, 0.88);      // shielding: his body is in the way of anyone not in front of him
    q.tackleCd = help ? 0.45 : 0.8;
    if (this.rng() < ps) {
      def.stats.tackles++; q.st.tackles++; c.stun = 0.45; c.kickCd = 0.3; this.ev('tackle', this._who(q, c));
      if (this.rng() < (help ? 0.92 : 0.6)) { b.owner = null; this._gain(q); }
      else { var a = Math.atan2(q.y - c.y, q.x - c.x) + Math.PI + (this.rng() - 0.5) * 1.6, v = 5 + this.rng() * 4; this._touchLoose(q, Math.cos(a) * v, Math.sin(a) * v, this.rng() * 1.5); }
    } else {
      q.stun = help ? 0.28 : 0.5;
      if (c.shield && cosF <= 0.3) { q.stun = Math.max(q.stun, 0.4); this.ev('shield', { mine: this.isCtrl(c), team: c.team }); }      // held off
      if (this.rng() < (cosF < -0.3 ? 0.3 : 0.05) * (help ? 0.55 : 1)) this._foul(q, c, false);
    }
  }

  _touchLoose(p, vx, vy, vz) {
    var b = this.ball;
    b.owner = null; b.held = false; b.vx = vx; b.vy = vy; b.vz = vz; if (vz > 0 && b.z < 0.03) b.z = 0.03;
    b.lastTouch = p; b.lastTeam = p.team; b.passTarget = null; b.offside = []; b.shot = false; b.wasPass = false; b.curl = 0; b.dip = 0; b.kind = null;
    p.kickCd = 0.25;
    if (this.human >= 0) this.teams[0].autoSwitchT = this.teams[1].autoSwitchT = 0.14;
  }

  _foul(q, c, slide) {
    var b = this.ball, t = this.teams[q.team], ownGx = -t.dir * HX, ref = this.officials[0];
    var pen = this.inOwnBox(t, c.x, c.y), card = false, red = false, second = false, booked = false, through = slide && q.role !== 'GK' && this._cleanThrough(q, c);
    t.stats.fouls++;
    c.state = 'down'; c.stateT = 0.9; c.vx *= 0.3; c.vy *= 0.3;
    // advantage: an ordinary foul outside the area is waved on when a team-mate is free to carry on with the ball
    var mate = !slide && !pen ? this._advantage(q, c) : null;
    if (mate) {
      var l = hyp(mate.x - b.x, mate.y - b.y) || 1, v = clamp(l * 1.6, 4, 9);
      b.owner = null; b.held = false; b.vx = (mate.x - b.x) / l * v; b.vy = (mate.y - b.y) / l * v; b.vz = 0; b.lastTouch = c; b.lastTeam = c.team; b.wasPass = true; b.shot = false; b.offside = []; b.passTarget = mate;
      q.stun = Math.max(q.stun, 0.7); q.kickCd = Math.max(q.kickCd, 0.7);
      if (this.teams[c.team].isHuman) this.setCtrl(this.teams[c.team], mate);      // you carry on with the man it runs to
      this.ev('advantage', { team: c.team, name: q.name }); this._signal(ref, 'adv', 1.6, this.teams[c.team].dir, 0);
      return;
    }
    if (slide) {      // a booking; a second one, or bringing down a man who was clean through, is a sending-off
      if (q.role === 'GK') { if (!q.yellow) { q.yellow = 1; t.stats.yellows++; booked = true; } card = true; }
      else if (through && t.reds < 3) red = true;
      else { q.yellow++; t.stats.yellows++; card = true; booked = true; if (q.yellow >= 2 && t.reds < 3) { red = true; second = true; } }
      if (!c.hurt && this.rngX() < 0.16) { c.hurt = true; c.pace *= 0.86; this.ev('injury', { name: c.name, team: c.team }); this.book.hurt.push({ team: c.team, pid: c.pid, name: c.name }); }      // now and then the man fouled is hurt, and slower for it
    }
    b.owner = null; b.held = false; b.vx *= 0.3; b.vy *= 0.3;
    this.ev('whistle', { n: 1 });
    this.ev('foul', { card: card && !red, red: red, name: q.name, pen: pen, team: q.team, onMe: this._who(q, c).onMe });
    if (red || booked) this.book.cards.push({ team: q.team, pid: q.pid, name: q.name, red: red });
    if (red) { this.ev('red', { name: q.name, team: q.team, second: second }); this._signal(ref, 'red', 2.8, q.x - ref.x, q.y - ref.y); }
    else if (card) this._signal(ref, 'card', 2.4, q.x - ref.x, q.y - ref.y);      // a card is held up toward the man who earned it
    else this._signal(ref, 'point', 1.4, this.teams[c.team].dir, 0);      // otherwise an arm goes out the way the free kick will go
    if (pen) this.startRestart('penalty', c.team, ownGx + t.dir * PEN, 0);
    else this.startRestart('freekick', c.team, clamp(c.x, -HX + 1, HX - 1), clamp(c.y, -HY + 1, HY - 1));
    this.restart.fouled = c; if (red) this.restart.dismiss = q;      // he leaves when the picture cuts to the free kick
  }
  /* Was the man fouled clean through: in the last forty metres with the ball, and nobody but the fouler and the keeper to beat? */
  _cleanThrough(q, c) {
    var b = this.ball, d = this.teams[c.team].dir, o = this.teams[q.team].out, i;
    if (c.x * d < HX - 40 || (b.owner !== c && hyp(b.x - c.x, b.y - c.y) > 2.5)) return false;
    for (i = 0; i < o.length; i++) if (o[i] !== q && o[i].x * d > c.x * d + 0.5) return false;
    return true;
  }
  /* The team-mate who can play on after a foul on c: within nine metres of the ball, not behind it, and nearer to it than any opponent. */
  _advantage(q, c) {
    var b = this.ball, t = this.teams[c.team], opp = this.teams[q.team], d = t.dir, best = null, bd = 9, i, m, dist;
    for (i = 0; i < t.out.length; i++) { m = t.out[i]; if (m === c || m.state !== 'run') continue; dist = hyp(m.x - b.x, m.y - b.y); if (dist < bd && (m.x - b.x) * d > -2) { bd = dist; best = m; } }
    if (!best) return null;
    for (i = 0; i < opp.out.length; i++) { m = opp.out[i]; if (m !== q && hyp(m.x - b.x, m.y - b.y) < bd + 1.5) return null; }
    return best;
  }
  /* A sending-off: he keeps his place in the list of all 22, so that numbers still line up, but leaves his team's lists and the pitch. */
  _sendOff(p) {
    var t = this.teams[p.team], b = this.ball, k = t.players.indexOf(p);
    if (p.off || k < 0) return;
    p.off = true; p.state = 'run'; p.stateT = 0; p.vx = p.vy = 0; p.x = 0; p.y = -(HY + 40); p.charging = false; p.charge = 0; p.skill = null; p.act = null;
    t.players.splice(k, 1); k = t.out.indexOf(p); if (k >= 0) t.out.splice(k, 1);
    t.reds++; t.stats.reds = t.reds;
    if (b.owner === p) { b.owner = null; b.held = false; }
    if (t.chaser === p) t.chaser = null; if (t.presser === p) t.presser = null;
    if (t.ctrl === p) this.setCtrl(t, this._closestTo(t, b.x, b.y, null));
  }
  /* Ask for a change: bench man b for player p of team ti. It is made at the next stoppage. Five a side, keeper only for keeper. */
  sub(ti, p, b) {
    var t = this.teams[ti], i;
    if (!t || !p || !b || p.off || p.team !== ti || t.players.indexOf(p) < 0 || t.bench.indexOf(b) < 0 || b.used || b.queued) return false;
    if ((p.role === 'GK') !== (b.role === 'GK') || t.subsLeft - t.subQueue.length <= 0) return false;
    for (i = 0; i < t.subQueue.length; i++) if (t.subQueue[i].out === p) return false;
    b.queued = true; t.subQueue.push({ out: p, in: b }); return true;
  }
  /* Play has stopped and the players are about to be placed: the man shown a red card leaves, and changes are made. */
  _stoppage(r) {
    var ti, i, t, p, b, k;
    if (r && r.dismiss) this._sendOff(r.dismiss);
    for (ti = 0; ti < 2; ti++) {
      t = this.teams[ti];
      if (!t.isHuman || t.lock) for (i = 0; i < t.players.length; i++) {      // the computer takes off anyone who is hurt (but never the one man a person is playing)
        p = t.players[i]; if (!p.hurt || p === t.lock) continue; b = null;
        for (k = 0; k < t.bench.length; k++) { var c = t.bench[k]; if (c.used || c.queued || (c.role === 'GK') !== (p.role === 'GK')) continue; if (!b || (c.role === p.role && b.role !== p.role) || (c.role === p.role) === (b.role === p.role) && c.ovr > b.ovr) b = c; }
        if (b) this.sub(ti, p, b);
      }
      while (t.subQueue.length) {
        var s = t.subQueue.shift(), old; p = s.out; b = s.in; b.queued = false; if (p.off) continue; old = p.name; this.book.subs.push({ team: ti, on: b.pid, off: p.pid }); p.pid = b.pid;
        p.name = b.name; p.num = b.num; p.look = b.look; p.hair = -1; p.boots = -1; p.ovr = b.ovr; p.stars = b.stars; p.phy = b.phy; p.foot = b.foot === 'L' || (p.role === 'DEF' && p.slot.y > 0.55 && b.foot !== 'R!') ? 'L' : 'R'; p.wf = b.wf || 2; p.pace = b.pace; p.shot = b.shot; p.pass = b.pass; p.tackle = b.tackle; p.ctl = b.ctl; if (p.role === 'GK') p.gk = b.gk;
        p.stamina = 1; p.yellow = 0; p.hurt = false; p.est = b.est; p.from = null; p.st = { goals: 0, assists: 0, shots: 0, passes: 0, tackles: 0, saves: 0 };
        b.used = true; t.subsLeft--; this.ev('sub', { team: ti, on: b.name, off: old, num: b.num });
      }
    }
  }
  /* Who played best: goals and what made them first, then the work that stops them; a little for being on the winning side. */
  motm() {
    var best = null, bs = -1e9, i, p, s, v;
    for (i = 0; i < this.players.length; i++) {
      p = this.players[i]; if (p.off) continue; s = p.st;
      v = s.goals * 3 + s.assists * 2 + s.shots * 0.15 + s.passes * 0.03 + s.tackles * 0.4 + s.saves * 0.7 + (p.team === this.winner ? 0.6 : 0) + p.ovr * 0.001;
      if (v > bs) { bs = v; best = p; }
    }
    return best;
  }

  /* ------------------------------------------------------------------ ball */
  _updateBall(dt) {
    var b = this.ball, o = b.owner;
    if (o) {
      if (b.held) {
        b.x = o.x + Math.cos(o.face) * 0.3; b.y = o.y + Math.sin(o.face) * 0.3; b.z = 1.15; b.vx = o.vx; b.vy = o.vy; b.vz = 0;
        this._gkHold(o, dt); return;
      }
      var px0 = b.x, py0 = b.y;
      var off = 0.55 + hyp(o.vx, o.vy) * 0.045, k = Math.min(1, dt * 18);
      var aim = o.face, sk = o.skill;
      if (sk) { if (sk.type === 'spin' || sk.type === 'back') off *= 0.7; else if (sk.type === 'side') aim += sk.side * 1.1 * Math.sin(Math.PI * Math.min(1, sk.t / sk.dur)); }
      b.x += (o.x + Math.cos(aim) * off - b.x) * k; b.y += (o.y + Math.sin(aim) * off - b.y) * k;
      b.z = 0; b.vx = o.vx; b.vy = o.vy; b.vz = 0;
      var g = this._goalLine(px0, py0, 0);
      if (g && g.kind === 'goal') { b.owner = null; this._scoreGoal(g.side); return; }
      this._checkOut();
      return;
    }
    var px = b.x, py = b.y, pz = b.z;
    ballStep(b, dt);
    var gl = this._goalLine(px, py, pz);
    if (gl) {
      if (gl.kind === 'goal') { this._scoreGoal(gl.side); return; }
      this.ev('post');
    }
    if (this._checkOut()) return;
    this._pickup();
  }

  /* Did the ball cross a goal line this step? Handles posts and bar. */
  _goalLine(px, py, pz) {
    var b = this.ball;
    for (var side = -1; side <= 1; side += 2) {
      var gx = side * HX;
      if ((px - gx) * side <= 0 && (b.x - gx) * side > 0) {
        var u = (gx - px) / ((b.x - px) || 1e-6), yc = lerp(py, b.y, u), zc = lerp(pz, b.z, u), ay = Math.abs(yc);
        if (ay < GOAL_HALF + 0.14 && zc < GOAL_H + 0.14) {
          if (ay > GOAL_HALF - 0.1) {
            b.x = gx - side * 0.06; b.vx = -b.vx * 0.55; b.vy += (yc > 0 ? 1 : -1) * (ay > GOAL_HALF ? 3 : -3);
            return { kind: 'post', side: side };
          }
          if (zc > GOAL_H - 0.1) {
            b.x = gx - side * 0.06; b.vx = -b.vx * 0.5; b.vz = zc > GOAL_H ? Math.abs(b.vz) * 0.5 + 1.5 : -Math.abs(b.vz) * 0.5 - 1.5;
            return { kind: 'post', side: side };
          }
          return { kind: 'goal', side: side };
        }
      }
    }
    return null;
  }

  _checkOut() {
    var b = this.ball;
    if (Math.abs(b.y) > HY + 0.11) {
      var tm = b.lastTeam === 0 ? 1 : 0;
      this.startRestart('throwin', tm, clamp(b.x, -HX + 1.5, HX - 1.5), b.y > 0 ? HY : -HY);
      return true;
    }
    if (Math.abs(b.x) > HX + 0.11) {
      var side = b.x > 0 ? 1 : -1;
      var att = this.teams[0].dir === side ? this.teams[0] : this.teams[1], dfn = this.teams[1 - att.i];
      if (b.lastTeam === att.i) this.startRestart('goalkick', dfn.i, side * (HX - SIX_X), b.y > 0 ? 6 : -6);
      else { att.stats.corners++; this.startRestart('corner', att.i, side * (HX - 0.3), (b.y > 0 ? 1 : -1) * (HY - 0.3)); }
      return true;
    }
    return false;
  }

  _pickup() {
    var b = this.ball;
    if (b.z > 2.7) return;
    var best = null, bd = 1e9, gkBox = false, i, p, fast = hyp(b.vx, b.vy) > 16;
    for (i = 0; i < 22; i++) {
      p = this.players[i];
      if (p.kickCd > 0 || p.state === 'down' || p.off) continue;
      if (b.flicked && (b.flicked === p ? b.z > 1.1 : p.stun > 0.05 && p.team !== b.flicked.team)) continue;      // he waits for it to come down; a beaten man cannot head it
      var d = hyp(p.x - b.x, p.y - b.y);
      var box = p.role === 'GK' && this.inOwnBox(this.teams[p.team], p.x, p.y);
      var reach = box ? (p.state === 'dive' ? 1.25 : 0.95) : (p.state === 'slide' ? 0.95 : (fast && b.passTarget !== p ? 0.5 : 0.8));
      if (d < reach && b.z < (box ? 2.65 : 2.3) && d < bd) { best = p; bd = d; gkBox = box; }
    }
    if (!best) return;
    p = best;
    var t = this.teams[p.team];
    if (b.offside.length && p.team === b.lastTeam && b.offside.indexOf(p) >= 0) { this._offside(p); return; }
    var rel = hyp(b.vx - p.vx, b.vy - p.vy);
    if (gkBox && !(b.lastTeam === p.team && b.z < 0.5 && !b.shot && b.lastTouch !== p)) { this._gkSave(p, t); return; }
    if (p.state === 'slide') { this._touchLoose(p, p.vx * 0.9, p.vy * 0.9, 0.5); return; }
    if (p.buffer && this.time - p.buffer.t < (this.assist ? 0.75 : 0.45) && t.isHuman) {
      var bf = p.buffer; p.buffer = null;
      b.lastTouch = p; b.lastTeam = p.team; b.offside = []; b.passTarget = null;
      b.vx = p.vx; b.vy = p.vy;
      var bi = this.inputs[p.team], im = hyp(bi.mx, bi.my); if (this.assist && im > 0.25) { bf.ux = bi.mx / im; bf.uy = bi.my / im; }      // where you are pointing now
      var early = this.time - bf.t, air = b.z > 1.0 ? 'header' : b.z > 0.3 ? 'volley' : null;      // out of the air, how well he timed it matters: the button just before the ball, not long before
      if (bf.type === 'shoot') { p.touch = air ? { kind: air, q: early >= 0.03 && early <= 0.3 ? 1 : early > 0.5 ? -1 : 0 } : null; this._humanShoot(p, bf.ux, bf.uy, Math.max(0.35, bf.charge), bf.kind || null); p.touch = null; }      // first time: no wind-up
      else this._humanPass(p, bf.ux, bf.uy, bf.type);
      return;
    }
    if (b.z > 1.25) { this._header(p, t); return; }
    if (b.driven && p.team === b.lastTeam && rel > 15 && this.rng() > 0.4 + p.ctl * 0.58) {      // a driven pass is hard to kill: a poor first touch lets it run on
      this._touchLoose(p, b.vx * 0.28, b.vy * 0.28, 0.8); this.ev('heavy', { team: p.team, name: p.name, mine: t.isHuman }); return;
    }
    var limit = b.passTarget === p ? 99 : (p.team === b.lastTeam ? 25 : 17);
    if (b.shot ? rel > 13 : rel > limit) {
      var a = Math.atan2(b.y - p.y, b.x - p.x) + (this.rng() - 0.5) * 1.2, v = rel * 0.35;
      this._touchLoose(p, Math.cos(a) * v, Math.sin(a) * v, this.rng() * 3);
      this.ev('block'); return;
    }
    this._gain(p);
  }

  _gain(p) {
    var b = this.ball, t = this.teams[p.team];
    if (b.lastTouch && b.lastTouch !== p && b.lastTeam === p.team && b.wasPass) { t.stats.passOk++; b.lastTouch.st.passes++; p.from = b.lastTouch; p.fromT = this.time; }      // who gave it to him: the assist, if he scores
    var changed = b.lastTeam !== p.team;
    b.owner = p; b.held = false; b.lastTouch = p; b.lastTeam = p.team; b.passTarget = null; b.offside = []; b.shot = false; b.wasPass = false; b.z = 0; b.vz = 0; b.shooter = null;
    p.aiT = 0.1 + this.rng() * 0.15; p.buffer = null; b.flicked = null; b.curl = 0; b.dip = 0; b.kind = null;
    if (t.isHuman) { this.setCtrl(t, p); if (this.assist && this._mine(t, p)) p.safe = changed ? 0.6 : 0.35; }   // time for a first touch
    if (changed && this.teams[1 - p.team].isHuman) this.teams[1 - p.team].autoSwitchT = 0.14;      // the side that lost it gets the man nearest the ball
  }

  _hold(p) {
    var b = this.ball, t = this.teams[p.team];
    b.owner = p; b.held = true; b.lastTouch = p; b.lastTeam = p.team; b.passTarget = null; b.offside = []; b.shot = false; b.wasPass = false; b.shooter = null;
    p.holdT = 0; p.saveMode = false; b.curl = 0; b.dip = 0; b.kind = null;
    if (t.isHuman) this.setCtrl(t, p);
  }

  _header(p, t) {
    var b = this.ball, d = t.dir, gx = d * HX, xt = p.x * d, isCtrl = t.isHuman && t.ctrl === p;
    b.lastTouch = p; b.lastTeam = p.team; b.offside = []; b.passTarget = null; b.shot = false; b.wasPass = false;
    p.kickCd = 0.2;
    var dG = hyp(gx - p.x, p.y);
    if (!isCtrl && xt > 30 && dG < 15) {
      var opp = this.teams[1 - t.i], gk = opp.players[0];
      var ty = (gk.y > 0 ? -1 : 1) * 2.4 + this.gauss() * 1.6;
      t.stats.shots++; p.st.shots++; this.ev('shot');
      var dx = gx - b.x, dy = ty - b.y, dh = hyp(dx, dy) || 1, v = 13 + p.shot * 4;
      b.vx = dx / dh * v; b.vy = dy / dh * v; b.vz = -1.5 + this.rng() * 2; b.shot = true; b.kickTime = this.time; b.shooter = p; b.shotTime = this.time;
      this.ev('kick', { power: 0.5 }); return;
    }
    if (!isCtrl && xt < -30) {
      var a = Math.atan2((p.y >= 0 ? 1 : -1) * 0.7, d);
      b.vx = Math.cos(a) * 12; b.vy = Math.sin(a) * 12; b.vz = 5; this.ev('kick', { power: 0.4 }); return;
    }
    b.vx *= 0.25; b.vy *= 0.25; b.vz = -1;
  }

  _gkSave(p, t) {
    var b = this.ball, opp = this.teams[1 - t.i], sp = hyp(b.vx, b.vy), d = t.dir;
    var isShot = b.lastTeam !== p.team && b.shot;
    // the harder the shot, the likelier it goes through his hands; a power shot most of all
    var hot = b.kind === 'power' ? clamp((sp - 28) * 0.035, 0, 0.25) : 0, fumble = sp > 16 ? clamp(0.03 + (sp - 16) * 0.008 + (0.6 - p.gk) * 0.06 + hot, 0, 0.25 + hot) * t.diff.gkErr : 0;
    if (this.rng() < fumble) { p.kickCd = 0.5; b.vx *= 0.8; b.vy *= 0.8; b.curl = 0; b.dip = 0; b.lastTouch = p; b.lastTeam = p.team; return; }
    if (isShot) { opp.stats.onTarget++; t.stats.saves++; p.st.saves++; this.ev('save'); }
    var catchP = sp < 11 ? 1 : clamp(0.8 - (sp - 11) * 0.04 + (p.gk - 0.5) * 0.3 - (p.state === 'dive' ? 0.12 : 0), 0.08, 0.95);
    if (this.rng() < catchP) { this._hold(p); return; }
    // Parry: out into play, round the post, or tipped over the bar (the last two give corners).
    var back = this.rng() < 0.42, wide = Math.abs(b.y) > 2.2;
    var vx = (back ? -d : d) * (back ? 2.5 + this.rng() * 2 : 3 + this.rng() * 6);
    var vy = (b.y - p.y >= 0 ? 1 : -1) * (back ? (wide ? 9 + this.rng() * 5 : this.rng() * 2) : 4 + this.rng() * 8);
    this._touchLoose(p, vx, vy, back && !wide ? 8.5 + this.rng() * 2 : 2 + this.rng() * 4);
    if (back && !wide && this.ball.z < 1.2) this.ball.z = 1.2;
    p.kickCd = 0.45;
  }

  _gkHold(p, dt) {
    var t = this.teams[p.team], opp = this.teams[1 - t.i];
    p.holdT += dt;
    var bx = -t.dir * HX;   // stay inside the box with the ball in hand
    p.x = clamp(p.x * -t.dir, HX - BOX_X + 1, HX - 0.5) * -t.dir; p.y = clamp(p.y, -BOX_HY + 1, BOX_HY - 1);
    var human = t.isHuman && t.ctrl === p;
    if (human ? p.holdT < 6 : p.holdT < 1.1 + (p.id % 3) * 0.2) return;
    var best = null, bs = 8;
    for (var i = 0; i < t.out.length; i++) {
      var m = t.out[i]; if (m.role === 'FWD') continue;
      var dist = hyp(m.x - p.x, m.y - p.y); if (dist < 10 || dist > 38) continue;
      var open = 20; for (var j = 0; j < opp.out.length; j++) { var od = hyp(opp.out[j].x - m.x, opp.out[j].y - m.y); if (od < open) open = od; }
      if (open > bs) { bs = open; best = m; }
    }
    if (best) this.passTo(p, best, 'pass', 0.6, { noOffside: true }); else this._punt(p, t.dir, (this.rng() - 0.5) * 0.8);
  }

  _offside(p) {
    var t = this.teams[p.team];
    t.stats.offsides++;
    this.ev('whistle', { n: 1 }); this.ev('offside', { name: p.name, team: p.team });
    this._signal(this.officials[p.x >= 0 ? 1 : 2], 'flag', 2.4, 0, 0);      // the assistant in that half puts his flag up
    this.startRestart('freekick', 1 - p.team, clamp(p.x, -HX + 1, HX - 1), clamp(p.y, -HY + 1, HY - 1));
  }

  _scoreGoal(side) {
    var b = this.ball, sc = this.teams[0].dir === side ? this.teams[0] : this.teams[1];
    sc.score++;
    var lt = b.lastTouch, og = lt && lt.team !== sc.i;
    // A shot that goes in off the keeper or a defender still belongs to the player who struck it.
    if (og && b.shooter && b.shooter.team === sc.i && this.time - b.shotTime < 4) { lt = b.shooter; og = false; }
    if (b.shot || !og) sc.stats.onTarget++;
    var g = { team: sc.i, name: lt ? lt.name : '', og: !!og, minute: this.minute(), scorer: lt, assist: '', pid: lt ? lt.pid : null, assistPid: null };
    if (lt && !og) { lt.st.goals++; if (lt.from && lt.from.team === lt.team && lt.from !== lt && this.time - lt.fromT < 12) { lt.from.st.assists++; g.assist = lt.from.name; g.assistBy = lt.from; g.assistPid = lt.from.pid; } }
    this.goals.push(g);
    this.state = 'goal'; this.stateT = 0; this.goalSide = side; b.inNet = side; b.owner = null; b.held = false; b.passTarget = null; b.offside = [];
    this._signal(this.officials[0], 'point', 1.8, -this.officials[0].x, -this.officials[0].y);      // the referee points to the centre spot
    this.kickoffTeam = 1 - sc.i;
    // who celebrates: the scorer, or after an own goal the nearest attacker
    var star = g.og || !lt ? this._closestTo(sc, b.x, b.y, null) : lt;
    this._clearActs(); star.skill = null; if (star.state !== 'dive') star.state = 'run';
    this.party = { star: star, team: sc.i, auto: !this._mine(sc, star), idle: 0, n: star.id + this.goals.length, x: side * (HX - 9), y: HY - 7 };      // the fans by the far corner
    if (sc.isHuman) this.setCtrl(sc, star);
    this.ev('goal', { team: sc.i, name: g.name, og: g.og, minute: g.minute });
  }

  _clearActs() { for (var i = 0; i < 22; i++) { this.players[i].act = null; this.players[i].actT = 0; } }
  _act(p, act) { p.act = act; p.actT = 0; if (act === 'knees') { var v = Math.max(6.5, hyp(p.vx, p.vy)); p.vx = Math.cos(p.face) * v; p.vy = Math.sin(p.face) * v; } }

  /* The celebration. The human player can run the scorer about and pick what he does; left alone, he heads for the fans. */
  _updateGoal(dt) {
    var b = this.ball, q = this.party, star = q.star, t = this.teams[q.team], inp = this.inputs[q.team], i, p, a, now = this.stateT;
    ballStep(b, dt); this._netContain(this.goalSide);
    var person = this._mine(t, star), mag = person ? hyp(inp.mx, inp.my) : 0, pick = !person || now < 0.35 ? null : inp.pass ? 'knees' : inp.shootDown ? 'pump' : inp.through ? 'flip' : inp.lob ? 'plane' : null;
    if (mag < 0.25) mag = 0;
    if (mag || pick) { q.auto = false; q.idle = 0; } else if (person && (q.idle += dt) > 1.1) q.auto = true;
    if (star.act) { star.actT += dt; if (star.actT >= ACTS[star.act]) star.act = null; }
    if (pick && (!star.act || q.own || star.actT > 0.35)) { this._act(star, pick); q.own = false; }
    else if (q.auto && !star.act && now > 0.7 && (now > 3.3 || hyp(q.x - star.x, q.y - star.y) < 5)) { this._act(star, ACT_LIST[q.n++ % 4]); q.own = true; }      // his own idea, so yours can replace it at any time
    this._moveStar(star, q, inp, mag, dt);
    for (i = 0; i < 22; i++) {
      p = this.players[i]; if (p === star || p.off) continue;
      p.manual = false; p.saveMode = false; p.sprint = false; p.skill = null; p.actT += dt;
      if (p.team === q.team && p.role !== 'GK') {       // round him, arms up
        a = p.idx * 0.7 + 0.4; var ring = 2.1 + (p.idx % 3) * 0.7; p.tx = star.x + Math.cos(a) * ring; p.ty = star.y + Math.sin(a) * ring; p.sprint = now > 0.4;
        p.act = now > 0.5 && hyp(p.tx - p.x, p.ty - p.y) < 2.4 ? 'cheer' : null;
      } else if (p.team === q.team) { p.tx = p.x; p.ty = p.y; p.act = 'cheer'; }
      else { p.act = now > 0.5 && p.state === 'run' ? 'sad' : null; p.tx = lerp(p.x, 0, 0.12); p.ty = p.y; }
      this._movePlayer(p, dt);
      if (p.act === 'sad') { p.vx *= 0.9; p.vy *= 0.9; }
    }
    if (now > (person ? 8 : 5.4) || (inp.skip && now > 1)) {
      this._clearActs(); this.party = null;
      if (this.clock >= this._len()) this._endHalf();
      else this.startRestart('kickoff', this.kickoffTeam, 0, 0, true);
    }
  }

  _moveStar(p, q, inp, mag, dt) {
    var dx = 0, dy = 0, v, want;
    if (p.act === 'knees') { v = hyp(p.vx, p.vy); var nv = Math.max(0, v - 6.8 * dt); if (v > 0) { p.vx *= nv / v; p.vy *= nv / v; } }
    else if (p.act === 'pump') { p.vx *= 0.88; p.vy *= 0.88; }
    else if (p.act === 'flip') { p.vx = Math.cos(p.face) * 2.6; p.vy = Math.sin(p.face) * 2.6; }
    else {
      if (mag) { dx = inp.mx / mag; dy = inp.my / mag; }
      else if (q.auto || p.act === 'plane') { if (p.act === 'plane') { a = p.face + 0.9 * dt * 6; dx = Math.cos(a); dy = Math.sin(a); } else { dx = q.x - p.x; dy = q.y - p.y; var n = hyp(dx, dy); if (n < 0.6) dx = dy = 0; else { dx /= n; dy /= n; } } }
      v = p.pace * (p.act === 'plane' ? 0.82 : 0.95) * (mag ? Math.min(1, mag) : 1);
      var ax = dx * v - p.vx, ay = dy * v - p.vy, a = hyp(ax, ay), lim = 24 * dt; if (a > lim) { ax *= lim / a; ay *= lim / a; } p.vx += ax; p.vy += ay;
      if (hyp(p.vx, p.vy) > 0.6) { want = Math.atan2(p.vy, p.vx) - p.face; while (want > Math.PI) want -= 6.283185307; while (want < -Math.PI) want += 6.283185307; p.face += want * Math.min(1, dt * 10); }
    }
    p.x = clamp(p.x + p.vx * dt, -HX - 3.2, HX + 3.2); p.y = clamp(p.y + p.vy * dt, -HY - 3, HY + 3); p.anim += hyp(p.vx, p.vy) * dt * 2.5; if (p.kickT > 0) p.kickT -= dt;
  }

  /* ------------------------------------------------------------------ halves */
  _endHalf() {
    var tie = this.teams[0].score === this.teams[1].score;
    this.ev('whistle', { n: this.half === 1 ? 2 : 3 });
    this.ball.owner = null; this.ball.held = false;
    this.restart = null;
    if (this.half === 1) { this.state = 'break'; this.breakKind = 'half'; this.ev('half'); }
    else if (this.half === 2 && this.knockout && tie) { this.state = 'break'; this.breakKind = 'extra'; this.ev('extra'); }      // a cup tie that is level: thirty minutes more
    else if (this.half === 3) { this.state = 'break'; this.breakKind = 'extra2'; this.ev('half'); }
    else if (this.knockout && tie) { this.state = 'break'; this.breakKind = 'pens'; this.ev('pens'); }
    else { this.state = 'full'; this.winner = tie ? -1 : (this.teams[0].score > this.teams[1].score ? 0 : 1); this.ev('full'); }
    this.stateT = 0;
  }

  /* Called by the UI when the player leaves the half-time (or pre-shootout) screen. */
  resume() {
    if (this.state !== 'break') return;
    if (this.breakKind === 'half' || this.breakKind === 'extra' || this.breakKind === 'extra2') {      // ends are changed for every period
      this.half++; this.clock = 0; var odd = this.half % 2 === 1;
      this.teams[0].dir = odd ? 1 : -1; this.teams[1].dir = odd ? -1 : 1;
      this.kickoffTeam = odd ? 0 : 1;
      this.startRestart('kickoff', this.kickoffTeam, 0, 0, true);
    } else this._startShootout();
  }

  /* ------------------------------------------------------------------ restarts */
  startRestart(type, teamIdx, x, y, quick) {
    var b = this.ball;
    this.state = 'restart'; this.stateT = 0; this.behind = null;
    if (b.owner) { b.owner = null; b.held = false; b.z = 0; }
    b.passTarget = null; b.offside = []; b.shot = false; b.wasPass = false; b.shooter = null;
    this.restart = { type: type, team: teamIdx, x: x, y: y, t: 0, delay: quick ? 0 : 0.9, placed: false, ready: false, readyT: 0, taker: null, aiDelay: 0.7 + this.rng() * 0.9, box: null, fouled: null };
    for (var i = 0; i < 22; i++) { var p = this.players[i]; p.charging = false; p.charge = 0; p.buffer = null; p.skill = null; p.act = null; p.boost = p.safe = 0; }
    if (type !== 'kickoff') this.ev('restart', { kind: type, team: teamIdx });
  }

  _updateRestart(dt) {
    var r = this.restart, b = this.ball, i, p; r.t += dt;
    if (!r.placed) {
      this._idle(dt); this._ballLoose(dt);
      if (r.t >= r.delay) { this._placeRestart(r); r.placed = true; this.ev('cut'); }
      return;
    }
    for (i = 0; i < 22; i++) { p = this.players[i]; p.vx = p.vy = 0; if (p.kickCd > 0) p.kickCd -= dt; }
    b.x = r.x; b.y = r.y; b.z = r.type === 'throwin' ? 1.7 : 0; b.vx = b.vy = b.vz = 0;
    var tk = r.taker, t = this.teams[r.team], pen = r.pen, fk = r.fk;
    if (!r.ready) {
      if (r.t >= r.delay + (r.type === 'penalty' ? 1.5 : 0.8)) { r.ready = true; if (r.type !== 'throwin' && r.type !== 'goalkick') this.ev('whistle', { n: 1 }); }
      return;
    }
    r.readyT += dt;
    if (pen) this._penTick(pen, dt);
    var person = this._mine(t, tk);      // with one player only, a kick is mine to take only if I am the taker
    if (person && r.readyT < (pen || fk ? 14 : 10)) {
      var inp = this.inputs[t.i], mag = hyp(inp.mx, inp.my), ux = 0, uy = 0;
      if (pen) { var shot = this._penHuman(pen, tk, dt); if (shot) { this._beginPlay(r); this._penShoot(pen, tk, shot.power, shot.kind, shot.timing); } return; }
      if (fk) {      // the stick is read as seen from behind the ball: left and right turn the aim, up and down raise and lower it
        if (mag > 0.2) { fk.aim = clamp(fk.aim + inp.mx * 0.35 * dt, -0.6, 0.6); fk.lift = clamp(fk.lift + inp.my * 0.3 * dt, 0.02, 0.55); }
        fk.sx = clamp(fk.sx + (inp.spinX || 0) * 1.6 * dt, -1, 1); fk.sy = clamp(fk.sy + (inp.spinY || 0) * 1.6 * dt, -1, 1);
        tk.face = Math.atan2(fk.uy, fk.ux) - fk.aim;
        if (mag > 0.25) { var wx = fk.rx * inp.mx + fk.ux * inp.my, wy = fk.ry * inp.mx + fk.uy * inp.my, wm = hyp(wx, wy) || 1; ux = wx / wm; uy = wy / wm; }
      } else if (mag > 0.25) { ux = inp.mx / mag; uy = inp.my / mag; tk.face = Math.atan2(uy, ux); }
      if (inp.pass) this._takeRestart(r, 'pass', ux, uy);
      else if (inp.through) this._takeRestart(r, 'through', ux, uy);
      else if (inp.lob) this._takeRestart(r, 'lob', ux, uy);
      else {
        if (inp.shootDown) { tk.charging = true; tk.charge = 0; tk.shotKind = null; }
        if (tk.charging) { tk.charge = Math.min(1, tk.charge + dt / (fk ? 1.15 : 0.85)); this._latch(tk); }
        if (inp.shootUp && tk.charging) { var ch = tk.charge; tk.charging = false; tk.charge = 0; this._takeRestart(r, 'shoot', ux, uy, ch); }
      }
    } else {
      if (pen && r.readyT > r.aiDelay - 0.45) this._runUp(tk, dt);
      if (person || r.readyT > r.aiDelay) this._takeRestartAI(r);
    }
  }

  _beginPlay(r) {
    var b = this.ball;
    this.state = 'play'; this.stateT = 0; this.restart = null;
    b.z = r.type === 'throwin' ? 1.7 : 0; b.owner = null; b.held = false; b.lastTeam = r.team; b.lastTouch = r.taker; b.inNet = 0;
    r.taker.charging = false; r.taker.charge = 0;
  }

  _noOff(r) { return (r.type === 'throwin' || r.type === 'goalkick' || r.type === 'corner') ? { noOffside: true } : null; }

  _takeRestart(r, act, ux, uy, charge) {
    var tk = r.taker, t = this.teams[r.team], b = this.ball, extra = this._noOff(r);
    var dx = ux, dy = uy; if (!dx && !dy) { dx = Math.cos(tk.face); dy = Math.sin(tk.face); }
    this._beginPlay(r);
    if (act !== 'shoot' || !r.fk) this.behind = null;
    if (act === 'shoot') {
      if (r.fk) this._fkKick(r, charge);
      else {
        var range = 22 + 30 * charge, phi = r.type === 'throwin' ? 0.4 : 0.5;
        if (r.type === 'throwin') range = 12 + 14 * charge;
        var v = solveLob(range, phi, b.z), o = { type: r.type === 'corner' ? 'cross' : 'clear' };
        if (extra) o.noOffside = true;
        this.kick(tk, dx * v * Math.cos(phi), dy * v * Math.cos(phi), v * Math.sin(phi), o);
      }
    } else {
      var m = this._pickPassTarget(tk, dx, dy, act) || this._closestTo(t, tk.x, tk.y, tk);
      this.passTo(tk, m, r.type === 'throwin' ? 'throw' : act === 'lob' && r.type === 'corner' ? 'cross' : act, 0.45, extra);
    }
    tk.kickCd = 0.7;
  }

  _takeRestartAI(r) {
    var tk = r.taker, t = this.teams[r.team], opp = this.teams[1 - r.team], d = t.dir, b = this.ball, extra = this._noOff(r), i, m, best = null, bs = -1e9;
    var gx = d * HX, dG = hyp(gx - r.x, r.y), df = t.diff, self = this;
    this._beginPlay(r);
    var openness = function (q) { var o = 20; for (var j = 0; j < opp.out.length; j++) { var od = hyp(opp.out[j].x - q.x, opp.out[j].y - q.y); if (od < o) o = od; } return o; };
    if (!r.pen && !r.fk) this.behind = null;
    if (r.pen) this._penStrike(r.pen, tk, r.pen.aiLat, r.pen.aiZ, r.pen.aiV, null);
    else if (r.fk) this._fkAI(r);
    else if (r.type === 'corner') {
      var box = r.box || [];
      m = box.length && this.rng() > 0.15 ? box[Math.floor(this.rng() * box.length)] : this._closestTo(t, tk.x, tk.y, tk);
      this.passTo(tk, m, box.indexOf(m) >= 0 ? 'cross' : 'pass', df.passNoise, extra);
    } else if (r.type === 'kickoff') {
      for (i = 0; i < t.out.length; i++) { m = t.out[i]; if (m === tk) continue; var s = -hyp(m.x - tk.x, m.y - tk.y) - (m.role === 'FWD' ? 6 : 0); if (s > bs) { bs = s; best = m; } }
      this.passTo(tk, best, 'pass', 0.6);
    } else {
      var maxD = r.type === 'throwin' ? 24 : 40;
      for (i = 0; i < t.out.length; i++) {
        m = t.out[i]; if (m === tk) continue;
        var dist = hyp(m.x - tk.x, m.y - tk.y); if (dist < 4 || dist > maxD) continue;
        var sc = openness(m) * 1.4 + (m.x - tk.x) * d * 0.5 - this._laneRisk(m, opp) * 20 - (r.type === 'goalkick' && m.role === 'FWD' ? 6 : 0);
        if (sc > bs) { bs = sc; best = m; }
      }
      if (!best) best = this._closestTo(t, tk.x, tk.y, tk);
      var kind = r.type === 'throwin' ? 'throw' : (r.type === 'goalkick' && (openness(best) < 9 || hyp(best.x - tk.x, best.y - tk.y) > 30) ? 'lob' : 'pass');
      if (kind === 'lob') { var far = null, fs = -1e9; for (i = 0; i < t.out.length; i++) { m = t.out[i]; var q = m.x * d - Math.abs(m.x * d - 5) * 0.5 + self.rng() * 6; if (m.role !== 'DEF' && q > fs) { fs = q; far = m; } } if (far) best = far; }
      this.passTo(tk, best, kind, df.passNoise, extra);
    }
    tk.kickCd = 0.7;
  }

  /* ------------------------------------------------------------------ penalties and free kicks, aimed from behind the ball */
  /* The penalty being lined up right now, in a match or a shootout; nothing otherwise. */
  pen() {
    var r = this.restart, so = this.so;
    if (this.state === 'restart' && r && r.pen && r.ready) return r.pen;
    if (this.state === 'shootout' && so && so.phase === 'aim' && so.pen) return so.pen;
    return null;
  }

  /* g is the way the taker shoots, 1 or -1. lat is metres to the right of the middle of the goal as he sees it, which is y = -g * lat.
     The computer's own kick is decided here, so that a player in goal is diving against something already chosen. */
  _newPen(g, tk, gk) {
    var kt = this.teams[tk.team], df = kt.diff, k = (0.3 + (1 - tk.shot) * 0.5) * df.shotNoise, lat, z;
    if (this.rng() < 0.1) { lat = (this.rng() - 0.5) * 0.8; z = 0.9 + this.rng() * 0.9; }
    else { lat = (this.rng() < 0.5 ? -1 : 1) * (1.7 + this.rng() * 1.5); z = 0.3 + this.rng() * 1.6; }
    lat += this.gauss() * k; z = Math.max(0.15, z + Math.abs(this.gauss()) * 0.22 * df.shotNoise);
    gk.rootT = 0;
    return { g: g, taker: tk, gk: gk, lat: 0, z: 0.9, t: 0, ring: 1, period: this.state === 'shootout' ? 1.05 : 1.3, timing: 1, locked: false,
      human: this._mine(kt, tk), defend: this.teams[gk.team].isHuman && !this.teams[gk.team].lock, aiLat: lat, aiZ: z, aiV: 22 + tk.shot * 4 + this.rng() * 2, aiY: -g * lat };
  }

  /* The ring round the ball closes and opens; the nearer to closed when the button goes down, the truer the kick. */
  _penTick(pen, dt) { if (pen.locked) return; pen.t += dt; pen.ring = 0.5 + 0.5 * Math.cos(6.283185307 * pen.t / pen.period); }

  /* The player's penalty: move the aim, press as the ring closes, hold for power. Gives the kick once the button is let go. */
  _penHuman(pen, tk, dt) {
    var inp = this.inputs[tk.team], mag = hyp(inp.mx, inp.my);
    if (mag > 0.2) { pen.lat = clamp(pen.lat + inp.mx * 4.5 * dt, -4.6, 4.6); pen.z = clamp(pen.z + inp.my * 2.2 * dt, 0.15, 3.0); }
    if (inp.pass && !tk.charging) return { power: 0.4, kind: null, timing: Math.max(pen.ring, 0.35) };      // the pass button: a plain side-foot penalty
    if (inp.shootDown) { tk.charging = true; tk.charge = 0; tk.shotKind = null; pen.timing = pen.ring; pen.locked = true; }
    if (tk.charging) { tk.charge = Math.min(1, tk.charge + dt / 0.85); this._latch(tk); }
    if (inp.shootUp && tk.charging) { var shot = { power: tk.charge, kind: tk.shotKind, timing: pen.timing }; tk.charging = false; tk.charge = 0; tk.shotKind = null; return shot; }
    return null;
  }

  /* Where it really goes: close to the aim when the ring was nearly closed, anywhere when it was wide open; too much power lifts it. */
  _penShoot(pen, tk, power, kind, timing) {
    var q = Math.pow(clamp(timing, 0, 1), 1.5), hot = Math.max(0, power - 0.7), wild = kind === 'power' ? 2 : kind === 'finesse' ? 0.6 : 1;
    var lat = pen.lat + this.gauss() * (0.06 + (1 - tk.shot) * 0.08 + 1.1 * q + hot * 0.9) * wild;
    var z = Math.max(0.12, pen.z + this.gauss() * (0.04 + 0.5 * q) * (kind === 'power' ? 2 : 1) + hot * hot * 14 + (kind === 'power' ? 0.35 : 0));
    this._penStrike(pen, tk, lat, z, kind === 'power' ? 31 + 3 * power : kind === 'finesse' ? 18 + 5 * power : 19 + 9 * power, kind);
  }

  _penStrike(pen, tk, lat, z, v, kind) {
    var b = this.ball, L = solveShot(b.x, b.y, pen.g * HX, -pen.g * lat, z, v, 0, 0), ce = Math.cos(L.e);
    this.kick(tk, Math.cos(L.a) * ce * v, Math.sin(L.a) * ce * v, Math.sin(L.e) * v, { type: 'shot', kind: kind || null, read: 0 });
    tk.kickCd = 0.7; if (this.behind) this.behind.after = 0;
    this._penDive(pen, -pen.g * lat, L.t);
  }

  /* A keeper cannot wait for a penalty: he goes one way as it is struck, or stays. The player in goal chooses with the stick. */
  _penDive(pen, yc, T) {
    var gk = pen.gk, t = this.teams[gk.team], inp = this.inputs[gk.team], central = Math.abs(yc) < 0.9, way = yc >= 0 ? 1 : -1, side;
    var chosen = t.isHuman && !t.lock && Math.abs(inp.mx) > 0.3;      // the player in goal has picked a side: he gets the full dive he asked for
    if (chosen) side = -pen.g * (inp.mx > 0 ? 1 : -1);
    else if (t.isHuman && !t.lock && !this.assist) side = 0;
    else if (this.rng() < 0.12) side = 0;
    else if (central) side = this.rng() < 0.5 ? 1 : -1;
    else side = this.rng() < t.diff.pen ? way : -way;
    gk.saveMode = false;
    if (!side) { gk.rootT = this.time + T + 0.05; return; }
    var spd = 5.0 + 1.6 * gk.gk, n = Math.max(8, Math.round(T * 60)), dy;
    if (central) dy = side * (!chosen && this.rng() < 0.35 ? 0.5 : 1.5);      // now and then a trailing leg keeps out one down the middle
    else dy = side === way ? side * Math.max(Math.abs(yc), 1.1) : side * 1.7;
    gk.state = 'dive'; gk.stateT = Math.max(0.5, T + 0.3); gk.diveDir = side; gk.vx = 0;
    gk.vy = clamp((dy - gk.y) * 4.2 / (1 - Math.pow(0.93, n)), -spd, spd);      // a dive slows as it goes: this is the push that covers dy by the time the ball arrives
  }

  /* The last steps of a run-up, so that a player in goal can see the kick coming. */
  _runUp(tk, dt) {
    var b = this.ball, dx = b.x - tk.x, dy = b.y - tk.y, d = hyp(dx, dy);
    if (d > 0.75) { tk.vx = dx / d * 3.4; tk.vy = dy / d * 3.4; tk.x += tk.vx * dt; tk.y += tk.vy * dt; tk.anim += 3.4 * dt * 2.5; tk.face = Math.atan2(dy, dx); }
  }

  /* A free kick near enough to shoot: a wall, the keeper to its open side, and the taker's aim. */
  _setFreeKick(r, taker, t, opp) {
    var d = t.dir, gx = d * HX, near = r.y >= 0 ? 1 : -1, ux = gx - r.x, uy = -r.y, dist = hyp(ux, uy) || 1, i; ux /= dist; uy /= dist;
    var rx = uy, ry = -ux;      // to the right, looking at the goal
    // the wall covers the near-post side of the line to goal
    var wx = gx - r.x, wy = near * 1.2 - r.y, wn = hyp(wx, wy); wx /= wn; wy /= wn;
    var n = dist < 24 ? 4 : 3, cx = r.x + wx * 9.3, cy = r.y + wy * 9.3;
    var men = opp.out.slice().sort(function (a, c) { return (a.role === 'FWD' ? 6 : 0) + hyp(a.x - cx, a.y - cy) - (c.role === 'FWD' ? 6 : 0) - hyp(c.x - cx, c.y - cy); }).slice(0, n);
    for (i = 0; i < n; i++) { var off = (i - (n - 1) / 2) * 0.62; men[i].x = cx - wy * off; men[i].y = cy + wx * off; }
    for (i = 0; i < t.out.length; i++) { var q = t.out[i]; if (q !== taker && hyp(q.x - cx, q.y - cy) < 2.2) this._pushAway(q, cx, cy, 2.2); }
    var gk = opp.players[0]; gk.x = gx - d * 0.8; gk.y = -near * 0.35;
    taker.x = r.x - ux * 1.9 - rx * 0.75; taker.y = r.y - uy * 1.9 - ry * 0.75;
    r.wall = men;
    r.fk = { aim: 0, lift: 0.3, sx: 0, sy: 0.3, ux: ux, uy: uy, rx: rx, ry: ry, dist: dist, near: near };
    // start from a kick that would clear the wall and come down on the goal at a middling power
    var best = 0.3, bs = 1e9;
    for (var lift = 0.12; lift < 0.5; lift += 0.01) {
      r.fk.lift = lift; var f = this._fkFlight(r, this._fkShot(r.fk, 0.55, null), true), sc = (f.wallZ < 2.6 ? 20 : 0) + (f.goalZ === null ? 30 : Math.abs(f.goalZ - 1.7));
      if (sc < bs) { bs = sc; best = lift; }
    }
    r.fk.lift = best;
    this.behind = { type: 'freekick', x: r.x, y: r.y, ux: ux, uy: uy, taker: taker, after: 0 };
  }

  /* The kick the aim asks for, before any error: heading a, elevation e, speed v, bend and dip. kind: 'finesse', 'power' or nothing. */
  _fkShot(fk, charge, kind) {
    var v = kind === 'power' ? 25 + 7 * charge : kind === 'finesse' ? 17.5 + 7 * charge : 19 + 8 * charge;
    var curl = kind === 'power' ? 0 : -fk.sx * 0.42 + (kind === 'finesse' ? (fk.aim >= 0 ? 0.2 : -0.2) : 0);      // a finesse kick bends back towards goal by itself
    var dip = fk.sy > 0 ? fk.sy * (kind === 'power' ? 4 : 9) : fk.sy * 3;
    return { a: Math.atan2(fk.uy, fk.ux) - fk.aim, e: fk.lift, v: v, curl: curl, dip: dip };
  }

  /* Fly a kick without touching the match: its path, how high it passes the wall and where it meets the goal line.
     brief: only the numbers, no path. */
  _fkFlight(r, L, brief) {
    var gx = this.teams[r.team].dir * HX, d = gx > 0 ? 1 : -1, ce = Math.cos(L.e), wall = r.wall || [], w, i;
    var s = { x: r.x, y: r.y, z: 0.03, vx: Math.cos(L.a) * ce * L.v, vy: Math.sin(L.a) * ce * L.v, vz: Math.sin(L.e) * L.v, curl: L.curl, dip: L.dip };
    var out = { pts: [], wallZ: 9, wallGap: 9, goalY: null, goalZ: null, t: 0 }, n = 0, passed = false;
    while (n < 300) {
      var px = s.x, py = s.y, pz = s.z; ballStep(s, 1 / 120); n++;
      if (!passed && hyp(s.x - r.x, s.y - r.y) >= 9.3) { passed = true; out.wallZ = s.z; for (i = 0; i < wall.length; i++) { w = hyp(wall[i].x - s.x, wall[i].y - s.y); if (w < out.wallGap) out.wallGap = w; } }
      if ((s.x - gx) * d >= 0) { var u = (gx - px) / ((s.x - px) || 1e-6); out.goalY = py + (s.y - py) * u; out.goalZ = pz + (s.z - pz) * u; out.t = n / 120; if (!brief) out.pts.push({ x: gx, y: out.goalY, z: out.goalZ }); break; }
      if (!brief && n % 6 === 0) out.pts.push({ x: s.x, y: s.y, z: s.z });
      if ((pz > 0.02 && s.z <= 0) || Math.abs(s.y) > HY + 3) break;      // it has landed short, or gone off down the side
    }
    return out;
  }

  /* The dotted line shown to the taker: the whole flight with assist on, the first part of it with assist off. */
  fkPath() {
    var r = this.restart; if (this.state !== 'restart' || !r || !r.fk || !r.placed || !this._mine(this.teams[r.team], r.taker)) return null;
    var tk = r.taker, inp = this.inputs[r.team], kind = (tk.charging && tk.shotKind) || (inp.power ? 'power' : inp.finesse ? 'finesse' : null);
    var pts = this._fkFlight(r, this._fkShot(r.fk, tk.charging ? tk.charge : 0.55, kind), false).pts;
    if (!this.assist) pts.length = Math.min(pts.length, Math.max(4, Math.round(pts.length * 0.45)));
    return pts;
  }

  _fkLaunch(r, tk, a, e, v, curl, dip, kind) {
    var ce = Math.cos(e), wall = r.wall || [];
    this.kick(tk, Math.cos(a) * ce * v, Math.sin(a) * ce * v, Math.sin(e) * v, { type: 'shot', kind: kind || null, curl: curl, dip: dip, read: this.rng() * 0.08 });      // the keeper sees it a little late, round the wall
    for (var i = 0; i < wall.length; i++) wall[i].rootT = this.time + 0.55;
    tk.kickCd = 0.7; if (this.behind) this.behind.after = 0;
  }

  /* The player's free kick. It goes where the dotted line showed, give or take a little that depends on the taker. */
  _fkKick(r, charge) {
    var tk = r.taker, kind = SHOTS[tk.shotKind] && tk.shotKind !== 'normal' ? tk.shotKind : null, L = this._fkShot(r.fk, charge, kind), wob = kind === 'power' ? 2.5 : 1;
    tk.shotKind = null;
    this._fkLaunch(r, tk, L.a + this.gauss() * (0.004 + (1 - tk.shot) * 0.008) * wob, Math.max(0, L.e + this.gauss() * 0.005 * wob), L.v * (1 + this.gauss() * 0.006), L.curl, L.dip, kind);
  }

  /* The computer's free kick: over the wall into the near side, or past its end to the far side, whichever it can find a way to hit. */
  _fkAI(r) {
    var tk = r.taker, t = this.teams[r.team], gx = t.dir * HX, fk = r.fk, near = fk.near, df = t.diff, k = (0.5 + (1 - tk.shot)) * df.shotNoise, pick = null, i, j;
    var over = [near * (GOAL_HALF - 0.95), 1.75], round = [-near * (GOAL_HALF - 0.9), 0.9 + this.rng() * 0.7], plans = this.rng() < 0.62 ? [over, round] : [round, over];
    var top = clamp(fk.dist + 2.6, 20, 24.5), speeds = [top, top - 2, top - 4, top - 6], dips = [9, 6, 2];      // from close in there is no room to hit it hard
    for (var pl = 0; pl < 2 && !pick; pl++) for (i = 0; i < speeds.length && !pick; i++) for (j = 0; j < dips.length && !pick; j++) {
      var curl = plans[pl] === round ? -near * t.dir * 0.12 : 0, L = solveShot(r.x, r.y, gx, plans[pl][0], plans[pl][1], speeds[i], curl, dips[j]);
      var f = this._fkFlight(r, { a: L.a, e: L.e, v: speeds[i], curl: curl, dip: dips[j] }, true);
      if (f.goalZ !== null && Math.abs(f.goalZ - plans[pl][1]) < 0.3 && (f.wallZ > 2.6 || f.wallGap > 1.1)) pick = { a: L.a, e: L.e, v: speeds[i], curl: curl, dip: dips[j] };
    }
    if (!pick) { var Lf = solveShot(r.x, r.y, gx, over[0], over[1], 19, 0, 9); pick = { a: Lf.a, e: Lf.e, v: 19, curl: 0, dip: 9 }; }
    this._fkLaunch(r, tk, pick.a + this.gauss() * 0.036 * k, Math.max(0, pick.e + this.gauss() * 0.03 * k), pick.v * (1 + this.gauss() * 0.02), pick.curl, pick.dip, null);
  }

  _placeKickoff(kt) {
    var b = this.ball, ti, i, p;
    b.x = b.y = b.z = 0; b.vx = b.vy = b.vz = 0; b.owner = null; b.held = false; b.passTarget = null; b.offside = []; b.shot = false; b.inNet = 0;
    for (ti = 0; ti < 2; ti++) {
      var t = this.teams[ti], d = t.dir;
      for (i = 0; i < t.players.length; i++) {
        p = t.players[i];
        p.state = 'run'; p.stateT = 0; p.stun = 0; p.vx = p.vy = 0; p.kickCd = 0; p.saveMode = false; p.charging = false; p.charge = 0; p.buffer = null; p.manual = false;
        p.face = d > 0 ? 0 : Math.PI;
        if (p.role === 'GK') { p.x = -d * (HX - 1.5); p.y = 0; continue; }
        var xt = clamp(-3 - (0.5 - p.slot.x) * 30, -HX + 9, -2.5), y = p.slot.y * 27 * d;
        if (ti !== kt && hyp(xt, y) < CIRCLE + 1) xt = -(CIRCLE + 1.2);
        p.x = xt * d; p.y = y;
      }
    }
    var k = this.teams[kt], kd = k.dir;
    var fw = k.out.slice().sort(function (a, c) { return (c.slot.x - a.slot.x) || (Math.abs(a.slot.y) - Math.abs(c.slot.y)); });
    var taker = fw[0];
    for (i = 1; i < 3; i++) if (Math.abs(fw[i].slot.y) < Math.abs(taker.slot.y) && fw[i].slot.x > taker.slot.x - 0.15) taker = fw[i];
    var partner = null; for (i = 0; i < fw.length; i++) if (fw[i] !== taker) { partner = fw[i]; break; }
    taker.x = -0.5 * kd; taker.y = -0.3;
    partner.x = -1.6 * kd; partner.y = 4;
    return taker;
  }

  _pushAway(p, x, y, minD) {
    var dx = p.x - x, dy = p.y - y, d = hyp(dx, dy);
    if (d < minD) { if (d < 0.01) { dx = 1; dy = 0; d = 1; } p.x = x + dx / d * minD; p.y = y + dy / d * minD; }
    p.x = clamp(p.x, -HX + 0.5, HX - 0.5); p.y = clamp(p.y, -HY + 0.5, HY - 0.5);
  }

  _placeRestart(r) {
    this._stoppage(r);
    var b = this.ball, t = this.teams[r.team], opp = this.teams[1 - r.team], d = t.dir, i, p, ti, taker = null;
    b.vx = b.vy = b.vz = 0; b.z = 0; b.lastTeam = r.team; b.inNet = 0;
    if (r.type === 'kickoff') { taker = this._placeKickoff(r.team); }
    else {
      b.x = r.x; b.y = r.y;
      for (ti = 0; ti < 2; ti++) {
        var tm = this.teams[ti];
        for (i = 0; i < tm.players.length; i++) {
          p = tm.players[i];
          p.state = 'run'; p.stateT = 0; p.stun = 0; p.vx = p.vy = 0; p.kickCd = 0; p.saveMode = false; p.manual = false;
          if (p.role === 'GK') { p.x = -tm.dir * (HX - 1.2); p.y = clamp(r.y * 0.06, -2, 2); continue; }
          var ft = this.formationTarget(p, tm, tm === t ? 'att' : 'def', r.x, r.y);
          p.x = ft.x; p.y = ft.y;
        }
      }
      var gx = d * HX, sy = r.y >= 0 ? 1 : -1;
      if (r.type === 'throwin') {
        taker = this._closestTo(t, r.x, r.y, null);
        taker.x = r.x; taker.y = r.y + sy * 0.5;
        var helper = this._closestTo(t, r.x, r.y, taker);
        helper.x = clamp(r.x + d * 3, -HX + 2, HX - 2); helper.y = r.y - sy * 8;
        for (i = 0; i < opp.out.length; i++) this._pushAway(opp.out[i], r.x, r.y, 3);
      } else if (r.type === 'goalkick') {
        taker = t.players[0]; taker.x = r.x - d * 1.0; taker.y = r.y;
        for (i = 0; i < opp.out.length; i++) { p = opp.out[i]; if (p.x * d < -(HX - BOX_X - 2)) p.x = -(HX - BOX_X - 2.5) * d; }
        for (i = 0; i < t.out.length; i++) { p = t.out[i]; if (p.role === 'DEF') { p.y = clamp(p.y * 1.25, -31, 31); p.x = clamp(p.x * d, -HX + 8, -HX + 26) * d; } }
      } else if (r.type === 'corner') {
        var ex = r.x > 0 ? 1 : -1;
        var mids = t.out.filter(function (q) { return q.role === 'MID'; });
        taker = this._named(t, 'corner') || mids.sort(function (a, c) { return hyp(a.x - r.x, a.y - r.y) - hyp(c.x - r.x, c.y - r.y); })[0] || t.out[0];
        taker.x = r.x + ex * 0.5; taker.y = r.y + sy * 0.5;
        var att = t.out.filter(function (q) { return q !== taker; }).sort(function (a, c) { return c.slot.x - a.slot.x; });
        var spots = [[6, 2.5], [8, -1.5], [10.5, 3], [9, -6], [13, 0]];
        r.box = [];
        for (i = 0; i < 5 && i < att.length; i++) { att[i].x = ex * (HX - spots[i][0]); att[i].y = spots[i][1] + (this.rng() - 0.5); r.box.push(att[i]); }
        if (att[5]) { att[5].x = ex * (HX - 9); att[5].y = sy * (HY - 11); }
        if (att[6]) { att[6].x = ex * (HX - 21); att[6].y = sy * 5; }
        var defs = opp.out.slice().sort(function (a, c) { return a.slot.x - c.slot.x; });
        for (i = 0; i < 5 && i < defs.length; i++) { defs[i].x = ex * (HX - spots[i][0] + 1.1); defs[i].y = spots[i][1] * 0.85; }
        if (defs[5]) { defs[5].x = ex * (HX - 1.5); defs[5].y = sy * 3.2; }      // the posts and the edge of the area, as far as the men go round
        if (defs[6]) { defs[6].x = ex * (HX - 4); defs[6].y = -sy * 3.4; }
        if (defs[7]) { defs[7].x = ex * (HX - 17); defs[7].y = sy * 2; }
        for (i = 0; i < opp.out.length; i++) this._pushAway(opp.out[i], r.x, r.y, 9.3);
      } else if (r.type === 'freekick') {
        var direct = this._direct(r);
        taker = direct ? (this._named(t, 'fk') || t.out.slice().sort(function (a, c) { return c.shot - a.shot; })[0]) : (r.fouled && r.fouled.team === r.team && r.fouled.role !== 'GK') ? r.fouled : this._closestTo(t, r.x, r.y, null);
        var ux = gx - r.x, uy = -r.y, un = hyp(ux, uy) || 1; ux /= un; uy /= un;
        taker.x = r.x - ux * 1.0; taker.y = r.y - uy * 1.0;
        for (i = 0; i < opp.out.length; i++) this._pushAway(opp.out[i], r.x, r.y, 9.3);
        for (i = 0; i < t.out.length; i++) if (t.out[i] !== taker) this._pushAway(t.out[i], r.x, r.y, 3);      // each side by its own count: one of them may be men short
      } else if (r.type === 'penalty') {
        taker = this._named(t, 'pen') || t.out.slice().sort(function (a, c) { return c.shot - a.shot; })[0];
        for (ti = 0; ti < 2; ti++) for (i = 0; i < this.teams[ti].out.length; i++) {
          p = this.teams[ti].out[i]; if (p === taker) continue;
          if (p.x * d > HX - BOX_X - 1.5) p.x = (HX - BOX_X - 1.5 - this.rng() * 3) * d;
          this._pushAway(p, r.x, 0, 9.6);
          if (p.x * d > HX - BOX_X - 1.2) p.x = (HX - BOX_X - 1.5) * d;
        }
        var g = opp.players[0]; g.x = d * (HX - 0.25); g.y = 0;
      }
      for (var n = 0; n < 4; n++) this._separate();
      if (r.type === 'penalty') {      // the taker stands back and to the left, as seen from behind the ball
        taker.x = r.x - d * 2.1; taker.y = d * 0.8;
        r.pen = this._newPen(d, taker, opp.players[0]); this.behind = { type: 'penalty', x: r.x, y: 0, ux: d, uy: 0, taker: taker, after: 0 };
      } else if (r.type === 'freekick' && this._direct(r)) this._setFreeKick(r, taker, t, opp);
      if (taker.role !== 'GK' || r.type === 'goalkick') { /* keep the taker exactly on the spot */ }
    }
    r.taker = taker;
    for (i = 0; i < 22; i++) { p = this.players[i]; p.face = Math.atan2(b.y - p.y, b.x - p.x); }
    if (r.type === 'throwin') taker.face = Math.atan2(-r.y, d * 6);
    else if (r.type === 'kickoff') taker.face = d > 0 ? Math.PI : 0;
    else if (r.type === 'goalkick') taker.face = d > 0 ? 0 : Math.PI;
    if (t.isHuman) this.setCtrl(t, taker);
    else if (opp.isHuman) this.setCtrl(opp, this._closestTo(opp, b.x, b.y, null));
    this._officialsTo();
  }

  /* ------------------------------------------------------------------ officials
     A referee and two assistants. They follow the match and signal what was given. Nothing in the match looks at them and they use
     none of its dice, so a match plays out exactly the same with them or without. Each is shaped like a player so that he can be
     drawn like one: sign is what he is signalling ('card', 'point', 'flag' or null), signT how much longer, (ux, uy) where to. */
  _newOfficials() {
    var mk = function (i, role, x, y, face) {
      return { id: 100 + i, team: 2, idx: i, role: role, name: role === 'REF' ? 'Referee' : 'Assistant', num: 0, look: 2 + i * 3, x: x, y: y, vx: 0, vy: 0, face: face, anim: i * 2.1,
        state: 'run', stateT: 0, act: null, actT: 0, kickT: 0, stamina: 1, charging: false, charge: 0, skill: null, diveDir: 0, sign: null, signT: 0, ux: 0, uy: 0 };
    };
    this.officials = [mk(0, 'REF', -3, -9.5, 1.2), mk(1, 'AR', 18, -(HY + 1), Math.PI / 2), mk(2, 'AR', -18, HY + 1, -Math.PI / 2)];
    this.refSide = 1;      // which side of the ball the referee runs on: +1 toward the far touchline
  }
  _signal(o, sign, sec, ux, uy) { var l = hyp(ux || 0, uy || 0) || 1; o.sign = sign; o.signT = sec; o.ux = (ux || 0) / l; o.uy = (uy || 0) / l; }

  /* Where the referee wants to stand. In open play he runs a diagonal: on the far side of the ball in the right half and the near side
     in the left, so that play stays between him and the assistant in that half; at a set piece he stands off it, toward the middle. */
  _refSpot() {
    var b = this.ball, r = this.restart, x, y, sx = b.x >= 0 ? 1 : -1, sy = b.y >= 0 ? 1 : -1;
    if (this.state === 'shootout' && this.so) { x = this.so.end * (HX - PEN + 7); y = -8.8; }      // for a penalty: inside the area, off to one side and nearer the goal line than the ball, where the picture from behind the taker still shows him
    else if (this.state === 'restart' && r && r.type === 'penalty') { x = r.x + (r.x >= 0 ? 1 : -1) * 7; y = -8.8; }
    else if (this.state === 'restart' && r && r.type === 'corner') { x = (r.x >= 0 ? 1 : -1) * (HX - 13); y = (r.y >= 0 ? 1 : -1) * 12; }
    else if (this.state === 'restart' && r && r.type === 'goalkick') { x = (r.x >= 0 ? 1 : -1) * 20; y = -(r.y >= 0 ? 1 : -1) * 7; }
    else if (this.state === 'restart' && r && r.type === 'throwin') { x = r.x - sx * 3; y = r.y - (r.y >= 0 ? 1 : -1) * 13; }
    else if (this.state === 'restart' && r && r.type === 'freekick') { x = r.x - (r.x >= 0 ? 1 : -1) * 4; y = r.y + (Math.abs(r.y + 9) < HY - 4 ? 9 : -9); }
    else if (this.state === 'intro' || this.state === 'goal' || this.state === 'break' || (this.state === 'restart' && r && r.type === 'kickoff')) { x = -3; y = -9.5; }      // beside the centre circle
    else {
      if (b.x > 7) this.refSide = 1; else if (b.x < -7) this.refSide = -1;
      var side = this.refSide; if (Math.abs(b.y + side * 9) > HY - 3) side = -side;      // no room on that side: take the other
      x = b.x - 4 * clamp(b.vx / 8, -1, 1); y = b.y + side * 9;
    }
    var dx = x - b.x, dy = y - b.y, d = hyp(dx, dy);      // never under the ball
    if (d < 7) { if (d < 0.01) { dx = 0; dy = -sy; d = 1; } x = b.x + dx / d * 7; y = b.y + dy / d * 7; }
    return [clamp(x, -HX + 4, HX - 4), clamp(y, -HY + 3, HY - 3)];
  }
  /* How far up his touchline an assistant should be: level with the second-last defender of the side defending his half, or with the
     ball if that is nearer the goal line. The near assistant has the right-hand half, the far one the left. */
  _lineSpot(i) {
    var right = i === 1, t = this.teams[0].dir < 0 ? this.teams[right ? 0 : 1] : this.teams[right ? 1 : 0], a = -1e9, c = -1e9, k, v, b = this.ball;
    if (this.state === 'shootout' && this.so) return (right ? 1 : -1) * (this.so.end === (right ? 1 : -1) ? HX : 2);
    for (k = 0; k < t.players.length; k++) { v = t.players[k].x * (right ? 1 : -1); if (v > a) { c = a; a = v; } else if (v > c) c = v; }      // c: the second-nearest to his own goal line
    return (right ? 1 : -1) * clamp(Math.max(c, b.x * (right ? 1 : -1)), 0, HX);
  }
  /* Put them where they want to be at once: the players have just been placed for a set piece. */
  _officialsTo() {
    var o = this.officials, s = this._refSpot(), b = this.ball, i;
    o[0].x = s[0]; o[0].y = s[1]; o[0].vx = o[0].vy = 0; o[0].face = Math.atan2(b.y - s[1], b.x - s[0]);
    for (i = 1; i < 3; i++) { o[i].x = this._lineSpot(i); o[i].vx = o[i].vy = 0; }
  }
  _officials(dt) {
    var o = this.officials, ref = o[0], b = this.ball, i, k = Math.min(1, dt * 4);
    for (i = 0; i < 3; i++) if (o[i].signT > 0) { o[i].signT -= dt; if (o[i].signT <= 0) { o[i].signT = 0; o[i].sign = null; } }
    // the referee
    var s = ref.sign === 'card' ? [ref.x, ref.y] : this._refSpot(), dx = s[0] - ref.x, dy = s[1] - ref.y, d = hyp(dx, dy), top = d > 22 ? 7.6 : 6.6, want = Math.min(top, d * 1.7);
    if (d < 0.25) want = 0;
    ref.vx += ((d > 0.01 ? dx / d * want : 0) - ref.vx) * k; ref.vy += ((d > 0.01 ? dy / d * want : 0) - ref.vy) * k;
    ref.x = clamp(ref.x + ref.vx * dt, -HX + 1, HX - 1); ref.y = clamp(ref.y + ref.vy * dt, -HY + 1, HY - 1);
    var v = hyp(ref.vx, ref.vy), look = ref.sign === 'card' ? Math.atan2(ref.uy, ref.ux) : v > 3.2 ? Math.atan2(ref.vy, ref.vx) : Math.atan2(b.y - ref.y, b.x - ref.x), da = look - ref.face;
    while (da > Math.PI) da -= 6.283185307; while (da < -Math.PI) da += 6.283185307;
    ref.face += da * Math.min(1, dt * 7); ref.anim += v * dt * 2.5;
    // the assistants: along the line only, always facing the pitch
    for (i = 1; i < 3; i++) {
      var a = o[i], tx = this._lineSpot(i), ax = tx - a.x, aw = clamp(ax * 2.2, -6.4, 6.4);
      if (Math.abs(ax) < 0.15) aw = 0;
      a.vx += (aw - a.vx) * k; a.vy = 0; a.x = clamp(a.x + a.vx * dt, i === 1 ? 0 : -HX, i === 1 ? HX : 0); a.y = (i === 1 ? -1 : 1) * (HY + 1);
      a.face = i === 1 ? Math.PI / 2 : -Math.PI / 2; a.anim += Math.abs(a.vx) * dt * 2.5;
    }
  }

  /* ------------------------------------------------------------------ penalty shootout */
  _startShootout() {
    this.state = 'shootout'; this.stateT = 0;
    var order = this.teams.map(function (t) { return t.out.slice().sort(function (a, c) { return c.shot - a.shot; }).concat([t.players[0]]); });
    this.so = { score: [0, 0], taken: [0, 0], log: [[], []], turn: 0, phase: 'aim', t: 0, order: order, end: 1, done: false, taker: null, gk: null, result: null, aiDelay: 1.4 };
    this._setupPenalty();
  }

  _setupPenalty() {
    var so = this.so, k = this.teams[so.turn], dt = this.teams[1 - so.turn], b = this.ball, i, p;
    k.dir = so.end; dt.dir = -so.end;
    for (i = 0; i < 22; i++) {
      p = this.players[i]; if (p.off) continue; p.state = 'run'; p.stateT = 0; p.vx = p.vy = 0; p.stun = 0; p.kickCd = 0; p.saveMode = false; p.manual = false; p.charging = false; p.charge = 0; p.tBall = 99; p.act = null; p.skill = null;
      p.x = (p.team === 0 ? -1 : 1) * (1.5 + (p.idx % 6) * 1.3); p.y = 6 + Math.floor(p.idx / 6) * 1.6; p.face = so.end > 0 ? 0 : Math.PI;
    }
    var taker = so.order[so.turn][so.taken[so.turn] % so.order[so.turn].length], gk = dt.players[0];
    b.x = so.end * (HX - PEN); b.y = 0; b.z = 0; b.vx = b.vy = b.vz = 0; b.owner = null; b.held = false; b.offside = []; b.shot = false; b.inNet = 0; b.passTarget = null; b.lastTeam = k.i;
    taker.x = b.x - so.end * 2.1; taker.y = so.end * 0.8; taker.face = Math.atan2(-taker.y, b.x - taker.x);
    gk.x = so.end * (HX - 0.25); gk.y = 0; gk.face = so.end > 0 ? Math.PI : 0;
    so.taker = taker; so.gk = gk; so.phase = 'aim'; so.t = 0; so.result = null; so.aiDelay = 1.9 + this.rng() * 0.9; gk.rootT = 0;
    so.pen = this._newPen(so.end, taker, gk); this.behind = { type: 'penalty', x: b.x, y: 0, ux: so.end, uy: 0, taker: taker, after: 0 };
    if (k.isHuman) this.setCtrl(k, taker);
    this._officialsTo();
    this.ev('cut');
  }

  _updateShootout(dt) {
    var so = this.so, b = this.ball; if (so.done) return;
    so.t += dt;
    var k = this.teams[so.turn], dteam = this.teams[1 - so.turn], tk = so.taker;
    if (so.phase === 'aim') {
      if (so.t < 1.0) return;
      var pen = so.pen; this._penTick(pen, dt);
      var person = this._mine(k, tk);
      if (person && so.t < 15) {
        var shot = this._penHuman(pen, tk, dt);
        if (shot) { this._penShoot(pen, tk, shot.power, shot.kind, shot.timing); so.phase = 'flight'; so.t = 0; }
      } else {
        if (so.t > so.aiDelay - 0.45) this._runUp(tk, dt);
        if (person || so.t > so.aiDelay) { this._penStrike(pen, tk, pen.aiLat, pen.aiZ, pen.aiV, null); so.phase = 'flight'; so.t = 0; }
      }
      return;
    }
    if (so.phase === 'flight') {
      var gk = so.gk;
      gk.manual = false; gk.saveMode = false;
      if (b.owner === gk) so.result = 'saved';
      else {
        this._predict(); this._intercept(gk); this._gkThink(dteam, k);
        this._movePlayer(gk, dt);
        var px = b.x, py = b.y, pz = b.z;
        ballStep(b, dt);
        var gl = this._goalLine(px, py, pz);
        if (gl && gl.kind === 'goal') { so.result = 'goal'; b.inNet = gl.side; }
        else if (gl) this.ev('post');
        else if (Math.abs(b.x) > HX + 0.2 || Math.abs(b.y) > HY) so.result = 'missed';
        else if (gk.kickCd <= 0 && gk.state !== 'down') {
          var d = hyp(gk.x - b.x, gk.y - b.y);
          if (d < (gk.state === 'dive' ? 1.25 : 0.95) && b.z < 2.65) this._gkSave(gk, dteam);
        }
        if (!so.result && (so.t > 3.2 || (so.t > 0.9 && hyp(b.vx, b.vy) < 0.5))) so.result = 'saved';
      }
      if (so.result) {
        var ok = so.result === 'goal';
        if (ok) so.score[so.turn]++;
        so.log[so.turn].push(ok); so.taken[so.turn]++;
        so.phase = 'result'; so.t = 0; tk.act = ok ? 'pump' : 'sad'; tk.actT = 0;
        this.ev('pen', { result: so.result, team: so.turn, name: tk.name });
      }
      return;
    }
    // result
    this._movePlayer(so.gk, dt); tk.actT += dt;
    if (b.owner) { b.x = so.gk.x; b.y = so.gk.y; b.z = 1.1; } else { ballStep(b, dt); if (b.inNet) this._netContain(b.inNet); else { b.x = clamp(b.x, -HX - 6, HX + 6); b.y = clamp(b.y, -HY - 4, HY + 4); } }
    if (so.t > 1.6) {
      var a = so.score[0], c = so.score[1], ta = so.taken[0], tb = so.taken[1], w = -1;
      if (ta <= 5 && tb <= 5) { if (a > c + (5 - tb)) w = 0; else if (c > a + (5 - ta)) w = 1; }
      if (w < 0 && ta === tb && ta >= 5 && a !== c) w = a > c ? 0 : 1;
      if (w >= 0) { so.done = true; this.behind = null; this.winner = w; this.pens = so.score.slice(); this.state = 'full'; this.stateT = 0; this.ev('whistle', { n: 3 }); this.ev('full'); return; }
      so.turn = 1 - so.turn;
      this._setupPenalty();
    }
  }
}

/* A result for a cup tie the player isn't in. */
var TAC0 = { mentality: 0, press: 0, line: 0, width: 0 }, TAC_LIM = { mentality: 2, press: 1, line: 1, width: 1 };
/* A set of tactics with every part a whole step inside its range; parts that are missing or are not numbers come from base. */
function cleanTac(o, base) { var out = {}; for (var k in TAC0) { var v = o && typeof o[k] === 'number' && o[k] === o[k] ? Math.round(o[k]) : base[k]; out[k] = clamp(v, -TAC_LIM[k], TAC_LIM[k]); } return out; }
/* How a side sets out when the computer plays it: forward if its attack is the better half, a press if its midfield can run one, a high line if its defence can hold one. */
function styleFor(data) {
  var r = data.rating || {}, att = r.att || 75, mid = r.mid || 75, def = r.def || 75;
  return { mentality: att - def > 2.5 ? 1 : att - def < -2.5 ? -1 : 0, press: mid >= 82 ? 1 : mid <= 74 ? -1 : 0, line: def >= 82 ? 1 : def <= 74 ? -1 : 0, width: 0 };
}
function quickSim(a, b, rng) {
  function pois(l) { var L = Math.exp(-l), k = 0, p = 1; do { k++; p *= rng(); } while (p > L); return k - 1; }
  var la = 1.35 * Math.pow((a.rating.att + a.rating.mid) / (b.rating.def + b.rating.gk), 3);
  var lb = 1.35 * Math.pow((b.rating.att + b.rating.mid) / (a.rating.def + a.rating.gk), 3);
  var ga = pois(la), gb = pois(lb), pens = null;
  if (ga === gb) { var pa = 3 + Math.floor(rng() * 3), pb = pa; while (pb === pa) pb = 2 + Math.floor(rng() * 4); pens = [pa, pb]; }
  return { score: [ga, gb], pens: pens, winner: ga > gb ? 0 : gb > ga ? 1 : (pens[0] > pens[1] ? 0 : 1) };
}

var Sim = { Match: Match, SKILLS: SKILLS, ACTS: ACTS, SHOTS: SHOTS, C: C, FORMATIONS: FORMATIONS, DIFF: DIFF, quickSim: quickSim, styleFor: styleFor, footOf: footOf, makeRng: makeRng, ballStep: ballStep, solveLob: solveLob };
if (typeof module !== 'undefined' && module.exports) module.exports = Sim;
root.Sim = Sim;
})(typeof window !== 'undefined' ? window : globalThis);
