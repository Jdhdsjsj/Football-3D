/* Floodlight Cup: replays. A recorder keeps the last few seconds of a match as small pictures of where everyone was,
   thirty a second; a clip plays a stretch of them back, filling in between pictures, as an object shaped like a match
   so that the same drawing code shows it. Nothing here changes the match. */
(function (root) {
'use strict';

var HZ = 30;
function turn(a, b, k) { var d = b - a; while (d > Math.PI) d -= 6.283185307; while (d < -Math.PI) d += 6.283185307; return a + d * k; }

function Recorder(match, o) { this.m = match; this.cap = Math.round(((o && o.seconds) || 16) * HZ); this.frames = []; this.tick = 0; this.goalT = -1; }
Recorder.prototype = {
  get length() { return this.frames.length; },
  get from() { return this.frames.length ? this.frames[0].t : this.m.time; },
  /* Call after every step of the match. */
  push: function () {
    if (this.tick++ % 2) return;
    var m = this.m, b = m.ball, ps = [], i, p;
    for (i = 0; i < 22; i++) {
      p = m.players[i];
      ps.push({ off: !!p.off, x: p.x, y: p.y, vx: p.vx, vy: p.vy, face: p.face, anim: p.anim, state: p.state, stateT: p.stateT, act: p.act, actT: p.actT, kickT: p.kickT, diveDir: p.diveDir,
        skill: p.skill ? { type: p.skill.type, t: p.skill.t, dur: p.skill.dur, side: p.skill.side } : null });
    }
    var os = (m.officials || []).map(function (o) { return { x: o.x, y: o.y, vx: o.vx, vy: o.vy, face: o.face, anim: o.anim, sign: o.sign, signT: o.signT, ux: o.ux, uy: o.uy }; });
    this.frames.push({ t: m.time, p: ps, o: os, b: { x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, owner: b.owner ? b.owner.id : -1, held: b.held, kind: b.kind } });
    if (this.frames.length > this.cap) this.frames.shift();
  },
  /* A goal has just gone in. */
  mark: function () { this.goalT = this.m.time; },
  /* The goal: five seconds of the move at full speed, then the finish in slow motion. Nothing if the goal is no longer in memory. */
  goalClip: function () {
    var g = this.goalT; if (g < 0 || !this.frames.length || g - 1.5 < this.from) return null;
    return new Clip(this, Math.max(this.from, g - 5), Math.min(this.m.time, g + 1.1), g - 1.3);
  },
  /* The last few seconds, slowed a little all the way through. */
  lastClip: function (sec) { if (this.frames.length < 4) return null; return new Clip(this, Math.max(this.from, this.m.time - (sec || 8)), this.m.time, -1, 0.6); }
};

/* slowFrom: the moment after which it plays in slow motion; rate: a steady speed for the whole clip instead. */
function Clip(rec, t0, t1, slowFrom, rate) {
  var m = rec.m, i;
  this.frames = rec.frames.filter(function (f) { return f.t >= t0 - 0.05 && f.t <= t1 + 0.05; });
  this.t0 = this.frames[0].t; this.t1 = this.frames[this.frames.length - 1].t; this.t = this.t0; this.slowFrom = slowFrom; this.rate = rate || 0; this.done = false; this.i = 0;
  this.view = { players: [], ball: { passTarget: null, offside: [] }, state: 'play', stateT: 0, time: this.t0, teams: m.teams, human: m.human, goals: m.goals, assist: m.assist, restart: null, so: null, party: null, replay: true };
  for (i = 0; i < 22; i++) { var p = m.players[i]; this.view.players.push({ id: p.id, idx: p.idx, team: p.team, role: p.role, look: p.look, hair: p.hair, boots: p.boots, name: p.name, num: p.num, stamina: 1, charging: false, charge: 0, shotKind: null }); }
  this.view.officials = (m.officials || []).map(function (o) { return { id: o.id, idx: o.idx, team: o.team, role: o.role, look: o.look, name: o.name, num: 0, state: 'run', stateT: 0, act: null, actT: 0, kickT: 0, diveDir: 0, stamina: 1, charging: false, charge: 0, skill: null, shotKind: null }; });
  this.at(this.t0);
}
Clip.prototype = {
  speed: function (t) { return this.rate ? this.rate : (this.slowFrom >= 0 && t >= this.slowFrom ? 0.4 : 1); },
  get progress() { return this.t1 > this.t0 ? Math.min(1, (this.t - this.t0) / (this.t1 - this.t0)) : 1; },
  /* Back to the start, to be shown again. */
  rewind: function () { this.t = this.t0; this.done = false; this.i = 0; return this.at(this.t0); },
  advance: function (dt) { this.t += dt * this.speed(this.t); if (this.t >= this.t1) { this.t = this.t1; this.done = true; } return this.at(this.t); },
  /* The match as it was at time t. */
  at: function (t) {
    var F = this.frames, n = F.length, i = this.i, v = this.view, k, j, a, b, pa, pb, q;
    if (i >= n - 1 || F[i].t > t) i = 0;
    while (i < n - 2 && F[i + 1].t <= t) i++;
    this.i = i; a = F[i]; b = F[Math.min(i + 1, n - 1)]; k = b.t > a.t ? Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t))) : 0;
    for (j = 0; j < 22; j++) {
      pa = a.p[j]; pb = b.p[j]; q = v.players[j];
      var jump = Math.abs(pb.x - pa.x) + Math.abs(pb.y - pa.y) > 3, kk = jump ? 0 : k;      // players are moved for a restart: do not slide them across the pitch
      q.x = pa.x + (pb.x - pa.x) * kk; q.y = pa.y + (pb.y - pa.y) * kk; q.vx = pa.vx; q.vy = pa.vy; q.face = turn(pa.face, pb.face, kk); q.anim = pa.anim + (pb.anim - pa.anim) * kk;
      q.state = pa.state; q.stateT = pa.stateT; q.act = pa.act; q.actT = pa.actT; q.kickT = pa.kickT; q.diveDir = pa.diveDir; q.skill = pa.skill; q.off = pa.off;
    }
    for (j = 0; j < v.officials.length && a.o && a.o[j]; j++) {      // the referee and his assistants, the same way
      pa = a.o[j]; pb = (b.o && b.o[j]) || pa; q = v.officials[j]; var oj = Math.abs(pb.x - pa.x) + Math.abs(pb.y - pa.y) > 3 ? 0 : k;
      q.x = pa.x + (pb.x - pa.x) * oj; q.y = pa.y + (pb.y - pa.y) * oj; q.vx = pa.vx; q.vy = pa.vy; q.face = turn(pa.face, pb.face, oj); q.anim = pa.anim + (pb.anim - pa.anim) * oj;
      q.sign = pa.sign; q.signT = pa.signT; q.ux = pa.ux; q.uy = pa.uy;
    }
    var ba = a.b, bb = b.b, far = Math.abs(bb.x - ba.x) + Math.abs(bb.y - ba.y) > 4, bk = far ? 0 : k, ball = v.ball;
    ball.x = ba.x + (bb.x - ba.x) * bk; ball.y = ba.y + (bb.y - ba.y) * bk; ball.z = ba.z + (bb.z - ba.z) * bk; ball.vx = ba.vx; ball.vy = ba.vy; ball.vz = ba.vz;
    ball.owner = ba.owner >= 0 ? v.players[ba.owner] : null; ball.held = ba.held; ball.kind = ba.kind; v.time = t;
    return v;
  }
};

var api = { Recorder: Recorder, HZ: HZ };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.Replay = api;
})(typeof window !== 'undefined' ? window : globalThis);
