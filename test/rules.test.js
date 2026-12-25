// Targeted checks of the laws the game claims to apply.
const Sim = require('../src/sim.js'); globalThis.Sim = Sim;
const { TEAMS } = require('../src/teams.js');
let fails = 0;
const ok = (name, cond, extra) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!cond) fails++; };
function fresh(o) {
  const m = new Sim.Match(Object.assign({ home: TEAMS[0], away: TEAMS[1], halfSeconds: 180, seed: 3 }, o || {}));
  while (m.state !== 'play') m.step(1 / 60);       // through the kick-off
  m.events.length = 0;
  return m;
}
function park(m) { for (const p of m.players) { p.x = (p.team === 0 ? -30 : 30) + (p.idx % 4); p.y = -30 + p.idx * 2; p.vx = p.vy = 0; p.kickCd = 0; p.state = 'run'; } }
function loose(m, x, y, z, vx, vy, vz, lastTeam) { const b = m.ball; b.owner = null; b.held = false; b.x = x; b.y = y; b.z = z; b.vx = vx; b.vy = vy; b.vz = vz; b.lastTeam = lastTeam; b.lastTouch = m.teams[lastTeam].players[9]; b.shot = true; b.offside = []; b.passTarget = null; }
function runUntil(m, pred, max) { let n = 0; while (!pred(m) && n++ < (max || 600)) m.step(1 / 60); return n; }

// 1. a shot inside the posts is a goal for the side attacking that end
{ const m = fresh(); park(m); m.teams[1].players[0].x = 30; loose(m, 45, 0, 0, 25, 1, 2, 0); runUntil(m, x => x.state !== 'play'); ok('goal counts', m.state === 'goal' && m.teams[0].score === 1, 'state ' + m.state + ' score ' + m.teams[0].score); }
// 2. over the bar: goal kick to the defenders
{ const m = fresh(); park(m); m.teams[1].players[0].x = 30; loose(m, 45, 0, 0, 20, 0, 14, 0); runUntil(m, x => x.state !== 'play'); ok('over the bar is a goal kick', m.state === 'restart' && m.restart.type === 'goalkick' && m.restart.team === 1 && m.teams[0].score === 0, m.restart && m.restart.type); }
// 3. wide off a defender: corner
{ const m = fresh(); park(m); m.teams[1].players[0].x = 30; loose(m, 48, 12, 0, 20, 2, 0, 1); runUntil(m, x => x.state !== 'play'); ok('last touch by defender is a corner', m.state === 'restart' && m.restart.type === 'corner' && m.restart.team === 0, m.restart && m.restart.type); }
// 4. over the touchline: throw-in to the other side
{ const m = fresh(); park(m); loose(m, 0, 30, 0, 0, 15, 0, 0); runUntil(m, x => x.state !== 'play'); ok('touchline is a throw-in for the other side', m.state === 'restart' && m.restart.type === 'throwin' && m.restart.team === 1, m.restart && m.restart.type); }
// 5. the post keeps it out
{ const m = fresh(); park(m); m.teams[1].players[0].x = 30; loose(m, 45, 3.66, 0, 25, 0, 0, 0); let post = false; let n = 0; while (n++ < 120 && m.state === 'play') { m.step(1 / 60); for (const e of m.events) if (e.type === 'post') post = true; m.events.length = 0; } ok('post rebounds', post && m.teams[0].score === 0 && m.ball.vx < 0, 'vx ' + m.ball.vx.toFixed(1)); }
// 6. offside: receiver beyond the last defender when the pass is played
{ const m = fresh(); park(m); const t = m.teams[0], a = t.players[6], f = t.players[9];
  for (const o of m.teams[1].out) o.x = 20; m.teams[1].players[0].x = 51; a.x = 10; a.y = 0; f.x = 30; f.y = 4;
  const b = m.ball; b.owner = a; b.x = 10.5; b.y = 0; b.lastTeam = 0; b.lastTouch = a;
  m.passTo(a, f, 'pass', 0); runUntil(m, x => x.state !== 'play', 300);
  ok('offside is given', m.state === 'restart' && m.restart.type === 'freekick' && m.restart.team === 1 && t.stats.offsides === 1, (m.restart && m.restart.type) + ' offsides ' + t.stats.offsides); }
// 7. same pass with the receiver level with the defenders: play goes on
{ const m = fresh(); park(m); const t = m.teams[0], a = t.players[6], f = t.players[9];
  for (const o of m.teams[1].out) { o.x = 34; o.y = -20 - o.idx; } m.teams[1].players[0].x = 51; a.x = 10; a.y = 0; f.x = 30; f.y = 4;
  const b = m.ball; b.owner = a; b.x = 10.5; b.y = 0; b.lastTeam = 0; b.lastTouch = a;
  m.passTo(a, f, 'pass', 0); runUntil(m, x => x.state !== 'play' || x.ball.owner === f, 300);
  ok('onside pass is received', m.state === 'play' && m.ball.owner === f && t.stats.offsides === 0 && t.stats.passOk === 1); }
// 8. offside switched off in the options
{ const m = fresh({ offside: false }); park(m); const t = m.teams[0], a = t.players[6], f = t.players[9];
  for (const o of m.teams[1].out) { o.x = 20; o.y = -20 - o.idx; } m.teams[1].players[0].x = 51; a.x = 10; a.y = 0; f.x = 30; f.y = 4;
  const b = m.ball; b.owner = a; b.x = 10.5; b.y = 0; b.lastTeam = 0; b.lastTouch = a;
  m.passTo(a, f, 'pass', 0); runUntil(m, x => x.state !== 'play' || x.ball.owner === f, 300);
  ok('offside off: play goes on', m.state === 'play' && m.ball.owner === f); }
// 9. a sliding foul in your own box is a penalty
{ const m = fresh(); park(m); const c = m.teams[0].players[9], q = m.teams[1].players[2];
  c.x = 44; c.y = 3; c.face = 0; m.ball.owner = c; m.ball.x = 44.6; m.ball.y = 3; q.x = 42.6; q.y = 3;
  m._startSlide(q, 1, 0); q.vx = 9.5; q.slideHit = false;
  m.ball.x = 60; /* keep the ball out of reach so the slide catches the man */ m.ball.owner = c;
  m._tackles(1 / 60);
  for (let i = 0; i < 20 && m.state === 'play'; i++) { q.x = c.x - 0.5; m._tackles(1 / 60); }
  ok('foul in the box is a penalty', m.state === 'restart' && m.restart.type === 'penalty' && m.restart.team === 0 && m.teams[1].stats.fouls === 1, m.state + ' ' + (m.restart && m.restart.type)); }
// 10. a level cup tie goes to penalties and produces a winner; a level friendly is a draw
{ const e = fresh({ knockout: true }); e.half = 2; e.clock = e.halfSeconds + 9; e.ball.x = 0; runUntil(e, x => x.state !== 'play', 10); ok('level cup tie goes to extra time', e.state === 'break' && e.breakKind === 'extra'); }
{ const m = fresh({ knockout: true }); m.half = 4; m.clock = m.etSeconds + 9; m.ball.x = 0; runUntil(m, x => x.state !== 'play', 10); ok('still level after extra time, it goes to penalties', m.state === 'break' && m.breakKind === 'pens'); m.resume(); runUntil(m, x => x.state === 'full', 60 * 200); ok('shootout finds a winner', m.state === 'full' && (m.winner === 0 || m.winner === 1) && m.pens && m.pens[0] !== m.pens[1], 'pens ' + m.pens); }
{ const m = fresh(); m.half = 2; m.clock = m.halfSeconds + 9; runUntil(m, x => x.state !== 'play', 10); ok('level friendly ends as a draw', m.state === 'full' && m.winner === -1); }
// 11. sides swap ends at half-time
{ const m = fresh(); m.clock = m.halfSeconds + 9; runUntil(m, x => x.state !== 'play', 10); m.resume(); ok('ends are swapped for the second half', m.teams[0].dir === -1 && m.teams[1].dir === 1 && m.half === 2 && m.clock === 0); }
// 12. a shot that goes in off the keeper is the striker's goal, not a keeper own goal
{ const m = fresh(); park(m); const st = m.teams[0].players[9], gk = m.teams[1].players[0]; gk.x = 30;
  st.x = 40; st.y = 0; const b = m.ball; b.owner = st; b.x = 40.5; b.y = 0; b.z = 0; b.lastTeam = 0; b.lastTouch = st;
  m.shootAt(st, 52.5, 0.5, 0.5, 26); m._touchLoose(gk, 22, 0.5, 0);
  runUntil(m, x => x.state !== 'play'); const g = m.goals[0];
  ok('goal off the keeper is credited to the striker', m.state === 'goal' && g && g.name === st.name && !g.og && m.teams[0].score === 1, g ? g.name + ' og=' + g.og : 'no goal'); }
// 13. a defender who simply turns the ball into his own net is an own goal
{ const m = fresh(); park(m); const df = m.teams[1].players[2]; m.teams[1].players[0].x = 30; loose(m, 48, 0, 0, 0, 0, 0, 1); m.ball.shot = false; m.ball.lastTouch = df; m.ball.shooter = null;
  m._touchLoose(df, 20, 0.2, 0); runUntil(m, x => x.state !== 'play'); const g = m.goals[0];
  ok('own goal is recorded as one', m.state === 'goal' && g && g.og && g.name === df.name && m.teams[0].score === 1, g ? g.name + ' og=' + g.og : 'no goal'); }
console.log(fails ? fails + ' FAILED' : 'all rules checks passed'); process.exit(fails ? 1 : 0);
