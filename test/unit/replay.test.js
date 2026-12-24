// Replays: recording the last seconds of a match and playing them back.
const { test } = require('node:test'); const assert = require('node:assert/strict');
const { Sim, TEAMS, start, put, give, DT } = require('./pitch.js');
let Replay; try { Replay = require('../../src/replay.js'); } catch (e) { Replay = null; }
const need = () => assert.ok(Replay, 'src/replay.js does not exist yet');
function play(m, rec, sec, each) { for (let i = 0; i < Math.round(sec * 60); i++) { if (each) each(i); m.step(DT); rec.push(); m.events.length = 0; if (m.state === 'break') m.resume(); } }
const fresh = (o) => { const m = new Sim.Match(Object.assign({ home: TEAMS[36], away: TEAMS[39], halfSeconds: 180, seed: 11 }, o)); return [m, new Replay.Recorder(m, { seconds: 16 })]; };

test('it keeps the last sixteen seconds and no more', () => { need(); const [m, rec] = fresh(); play(m, rec, 30); assert.ok(rec.length <= 16 * 30 + 1, rec.length + ' pictures'); assert.ok(rec.from >= m.time - 16.1 && rec.from <= m.time - 15.8, 'starts at ' + rec.from + ' of ' + m.time); });
test('a replay shows the ball and the players where they really were', () => {
  need(); const [m, rec] = fresh(), truth = []; play(m, rec, 12, () => truth.push([m.time, m.ball.x, m.ball.y, m.players[15].x])); const clip = rec.lastClip(8);
  for (const [t, bx, by, px] of truth.filter(r => r[0] > clip.t0 + 0.1 && r[0] < clip.t1 - 0.1)) { const v = clip.at(t); assert.ok(Math.abs(v.ball.x - bx) < 0.6 && Math.abs(v.ball.y - by) < 0.6, 'ball off by ' + (v.ball.x - bx).toFixed(2) + ' at ' + t.toFixed(2)); assert.ok(Math.abs(v.players[15].x - px) < 0.3); }
});
test('the picture has everything the screen is drawn from', () => {
  need(); const [m, rec] = fresh(); play(m, rec, 6); const v = rec.lastClip(4).at(m.time - 2);
  assert.equal(v.players.length, 22); assert.equal(v.state, 'play'); assert.equal(v.teams, m.teams); assert.equal(v.human, m.human);
  for (const [i, p] of v.players.entries()) { const q = m.players[i]; assert.equal(p.name, q.name); assert.equal(p.team, q.team); assert.equal(p.role, q.role); assert.equal(p.id, q.id); for (const k of ['x', 'y', 'vx', 'vy', 'face', 'anim', 'stateT', 'actT', 'kickT']) assert.equal(typeof p[k], 'number', k); assert.equal(typeof p.state, 'string'); }
  for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz']) assert.equal(typeof v.ball[k], 'number'); assert.ok(v.ball.owner === null || v.players.includes(v.ball.owner), 'the owner must be one of the replayed players');
});
test('a goal replay runs from five seconds before the goal to just after it, slow for the finish', () => {
  need(); const m = start({ seed: 4 }), rec = new Replay.Recorder(m, { seconds: 16 }), me = m.teams[0].players[9]; play(m, rec, 7); assert.equal(rec.goalClip(), null, 'no goal yet');
  Object.assign(m.ball, { owner: null, x: 49, y: 0.3, z: 0.3, vx: 25, vy: 0, vz: 0, lastTouch: me, lastTeam: 0, shot: true, shooter: me, shotTime: m.time, offside: [] }); m.teams[1].players[0].y = 3.5;
  let goalAt = -1; play(m, rec, 5, () => { if (goalAt < 0 && m.state === 'goal') { goalAt = m.time; rec.mark(); } }); assert.ok(goalAt > 0, 'no goal was scored');
  const clip = rec.goalClip(); assert.ok(clip); assert.ok(Math.abs(clip.t0 - (goalAt - 5)) < 0.1 && Math.abs(clip.t1 - (goalAt + 1.1)) < 0.1, clip.t0 + ' to ' + clip.t1 + ' around ' + goalAt);
  assert.equal(clip.speed(goalAt - 3), 1); assert.ok(clip.speed(goalAt - 0.5) < 0.5); let real = 0, n = 0; while (!clip.done && n++ < 3000) { clip.advance(DT); real += DT; } assert.ok(clip.done); assert.ok(real > 8 && real < 12, 'lasts ' + real.toFixed(1) + ' s'); assert.ok(clip.progress >= 0.999);
});
test('early in a match the replay is simply shorter', () => { need(); const [m, rec] = fresh(); play(m, rec, 2); rec.mark(); play(m, rec, 2); const clip = rec.goalClip(); assert.ok(clip.t0 >= 0 && clip.t1 - clip.t0 < 3.3); clip.at(clip.t0); });
test('a new goal replaces the old one, and a goal that has scrolled out of memory is forgotten', () => { need(); const [m, rec] = fresh(); play(m, rec, 3); rec.mark(); play(m, rec, 20); assert.equal(rec.goalClip(), null); rec.mark(); assert.ok(rec.goalClip()); });
