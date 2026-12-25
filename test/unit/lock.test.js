// One player only: a match in which the person plays a single man of his side and the computer plays his team-mates.
const { test } = require('node:test'); const assert = require('node:assert/strict');
const { Sim, TEAMS, DT, start, put, give, run } = require('./pitch.js');
const hyp = Math.hypot;
const locked = (o = {}) => { const m = start(Object.assign({ lock: 9 }, o)); return { m, t: m.teams[0], me: m.teams[0].players[9] }; };

test('the lock: my man is the one I play from the first step to the last, whoever has the ball', () => {
  const { m, t, me } = locked();
  assert.equal(t.lock, me); run(m, 0.2); assert.equal(t.ctrl, me); assert.ok(m.isCtrl(me));
  const mate = t.players[7]; put(mate, 0, 0); give(m, mate); run(m, 0.3); assert.equal(t.ctrl, me, 'a team-mate with the ball is not mine to play');
  assert.ok(!m.isCtrl(mate));
  m.switchPlayer(t); assert.equal(t.ctrl, me); m.switchPlayer(t, [1, 0]); assert.equal(t.ctrl, me, 'there is nobody to switch to');
  const plain = start(), pt = plain.teams[0]; put(pt.players[7], 0, 0); give(plain, pt.players[7]); run(plain, 0.3); assert.equal(pt.ctrl, pt.players[7], 'without the lock the man on the ball is mine, as ever');
  assert.equal(pt.lock, null);
});

test('only an outfield man of the side I play can be locked, and never with two people at the pad', () => {
  assert.equal(start({ lock: 0 }).teams[0].lock, null, 'not the keeper'); assert.equal(start({ lock: 11 }).teams[0].lock, null); assert.equal(start({ lock: -1 }).teams[0].lock, null); assert.equal(start({ lock: 'x' }).teams[0].lock, null);
  const m = start({ lock: 4 }); assert.equal(m.teams[0].lock, m.teams[0].players[4]); assert.equal(m.teams[1].lock, null);
  const away = start({ human: 1, lock: 6 }); assert.equal(away.teams[1].lock, away.teams[1].players[6]); assert.equal(away.teams[0].lock, null);
  const two = start({ two: true, lock: 9 }); assert.equal(two.teams[0].lock, null); assert.equal(two.teams[1].lock, null);
});

test('a team-mate on the ball plays for himself: he moves it on, by a run, a pass or a shot', () => {
  for (const seed of [3, 8, 21]) {
    const { m, t, me } = locked({ seed }), mate = t.players[6]; put(me, 20, 20); put(mate, -5, 0); give(m, mate);
    const x0 = mate.x, y0 = mate.y; let did = false;
    run(m, 5, () => { if (m.state !== 'play' || m.ball.owner !== mate || hyp(mate.x - x0, mate.y - y0) > 3) { did = true; return false; } });
    assert.ok(did, 'seed ' + seed + ': he stood there with it'); assert.equal(t.ctrl, me);
  }
});

test('calling for the ball: pass asks for it to feet, through for a ball to run on to, lob for one in the air', () => {
  for (const [key, kind] of [['pass', 'feet'], ['through', 'ahead'], ['lob', 'air']]) {
    const { m, t, me } = locked(), mate = t.players[7]; put(mate, 0, 0); put(me, 13, 4); give(m, mate); m.step(DT);
    m.input[key] = true; m.step(DT); m.input[key] = false;
    assert.notEqual(m.ball.owner, mate, key + ': he has played it'); assert.equal(m.ball.passTarget, me, key + ': to me');
    if (kind === 'air') { let top = 0; run(m, 1, () => { top = Math.max(top, m.ball.z); }); assert.ok(top > 1.5, 'a lob leaves the ground: ' + top); }
    else { let got = false; run(m, 3, () => { m.input.mx = 0; if (m.ball.owner === me) { got = true; return false; } }); assert.ok(got, key + ': it reaches me'); }
  }
  // nobody can be asked for a ball he does not have, and the keeper holding it is left to throw it out himself
  const { m, t, me } = locked(), mate = t.players[7]; put(mate, 0, 0); put(me, 13, 4); Object.assign(m.ball, { owner: null, x: -30, y: 20, vx: 0, vy: 0, passTarget: null }); const kicks = m.events.filter(e => e.type === 'kick').length; m.input.pass = true; m.step(DT);
  assert.equal(m.ball.passTarget, null); assert.equal(m.events.filter(e => e.type === 'kick').length, kicks, 'nobody kicked anything');
});

test('with the ball myself I play as always: pass, shoot, and the man I pass to is not handed to me', () => {
  const { m, t, me } = locked(); put(me, 10, 0); give(m, me); const mate = t.players[8]; put(mate, 22, 3);
  m.input.mx = 1; m.input.pass = true; m.step(DT); m.input.pass = false;
  assert.equal(m.ball.passTarget, mate); assert.equal(t.ctrl, me, 'I stay myself after I pass');
  let got = false; run(m, 3, () => { if (m.ball.owner === mate) { got = true; return false; } }); assert.ok(got); assert.equal(t.ctrl, me);
});

test('a free kick that is not mine to take is taken without waiting for me; one that is mine waits', () => {
  const { m, t, me } = locked(); put(me, 30, 20);
  m.startRestart('freekick', 0, -20, -10); let n = 0; while (m.state === 'restart' && n++ < 60 * 6) m.step(DT);
  assert.equal(m.state, 'play', 'a team-mate took it'); assert.ok(n < 60 * 5, 'within a few seconds: ' + (n / 60).toFixed(1));
  const plain = start(); plain.startRestart('freekick', 0, -20, -10); n = 0; while (plain.state === 'restart' && n++ < 60 * 6) plain.step(DT);
  assert.equal(plain.state, 'restart', 'without the lock the side waits for me');
  // mine: put me on the spot so that I am the taker
  const b = locked(); b.m.startRestart('throwin', 0, 10, 34); for (let i = 0; i < 80; i++) b.m.step(DT); b.m.restart.taker = b.me; n = 0; while (b.m.state === 'restart' && n++ < 60 * 5) b.m.step(DT);
  assert.equal(b.m.state, 'restart', 'my own throw waits for me'); b.m.input.pass = true; b.m.step(DT); assert.equal(b.m.state, 'play');
});

test('the side manages itself: a hurt team-mate is taken off at the next stoppage, I never am', () => {
  const { m, t, me } = locked(), mate = t.players[5], name = mate.name, mine = me.name; mate.hurt = true; me.hurt = true;
  m._stoppage(null); assert.notEqual(mate.name, name, 'he has been replaced'); assert.equal(me.name, mine); assert.equal(t.subsLeft, 4);
  const plain = start(), pm = plain.teams[0].players[5], pn = pm.name; pm.hurt = true; plain._stoppage(null); assert.equal(pm.name, pn, 'without the lock the changes are mine to make');
});

test('its tactics are its own, not the ones I set for sides I manage', () => {
  const m = start({ lock: 9, tactics0: { mentality: 2, press: 1, line: 1, width: 1 } }); assert.deepEqual(m.teams[0].tac, Sim.styleFor(TEAMS[0]));
  const plain = start({ tactics0: { mentality: 2, press: 1, line: 1, width: 1 } }); assert.equal(plain.teams[0].tac.mentality, 2);
});

test('sent off, I watch: the match goes on without me and nobody is mine to play', () => {
  const { m, t, me } = locked(); m._sendOff(me); run(m, 4);
  assert.equal(t.ctrl, null); for (const p of t.players) assert.ok(!m.isCtrl(p)); assert.equal(t.players.length, 10);
  put(t.players[7], 0, 0); give(m, t.players[7]); m.input.pass = true; m.input.mx = 1; run(m, 1); assert.equal(t.ctrl, null);
  for (const p of m.players) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
});

test('in a shoot-out only my own kick is mine: the others are taken without waiting, and our keeper dives by himself', () => {
  const { m, t, me } = locked({ knockout: true }); m._startShootout();
  assert.notEqual(m.so.taker, me, 'the first taker here is somebody else'); assert.equal(m.so.pen.human, false); assert.equal(t.ctrl, me);
  let n = 0; while (m.so.phase === 'aim' && n++ < 60 * 8) m.step(DT); assert.ok(n < 60 * 6, 'he takes it himself: ' + (n / 60).toFixed(1));
  const plain = start({ knockout: true }); plain._startShootout(); assert.equal(plain.so.pen.human, true); n = 0; while (plain.so.phase === 'aim' && n++ < 60 * 8) plain.step(DT); assert.ok(n >= 60 * 8, 'without the lock every kick of my side waits for me');
  // when it is my turn it waits for me
  const b = locked({ knockout: true }); b.m._startShootout(); b.m.so.order[0] = [b.me].concat(b.m.so.order[0].filter(p => p !== b.me)); b.m._setupPenalty();
  assert.equal(b.m.so.taker, b.me); assert.equal(b.m.so.pen.human, true); n = 0; while (b.m.so.phase === 'aim' && n++ < 60 * 6) b.m.step(DT); assert.ok(n >= 60 * 6, 'my own kick waits for me');
  // their kick: my side's keeper is not mine
  const c = locked({ knockout: true, human: 1, lock: 9 }); c.m._startShootout(); assert.equal(c.m.so.pen.defend, false, 'the keeper facing their kick dives on his own');
  const d = start({ knockout: true, human: 1 }); d._startShootout(); assert.equal(d.so.pen.defend, true);
});

test('when my side scores, the celebration is mine only if the goal is', () => {
  const { m, t, me } = locked(), mate = t.players[10]; m.ball.lastTouch = mate; m.ball.lastTeam = 0; m._scoreGoal(t.dir); assert.equal(m.party.auto, true, 'a team-mate celebrates by himself');
  const b = locked(); b.m.ball.lastTouch = b.me; b.m.ball.lastTeam = 0; b.m._scoreGoal(b.t.dir); assert.equal(b.m.party.auto, false, 'my own goal is mine to celebrate');
});
