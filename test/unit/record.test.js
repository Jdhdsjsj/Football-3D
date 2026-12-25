// What a match remembers for a career: cards, injuries, changes and goals, each by the player's own id.
const { test } = require('node:test'); const assert = require('node:assert/strict');
const { Sim, TEAMS, start, put } = require('./pitch.js');
const People = require('../../src/people.js'), Career = require('../../src/career.js');
const W = Career.world(TEAMS, People, Sim.FORMATIONS), c = Career.start(W, 'fen', Sim.makeRng(1));
const sides = () => ({ home: Career.team(W, c, 'fen'), away: Career.team(W, c, 'gal') });

test('every man on the pitch and on the bench carries his own id', () => {
  const o = sides(), m = start(o);
  assert.deepEqual(m.teams[0].players.map(p => p.pid), o.home.players.map(p => p.pid)); assert.deepEqual(m.teams[1].players.map(p => p.pid), o.away.players.map(p => p.pid));
  assert.deepEqual(m.teams[0].bench.map(b => b.pid), o.home.bench.map(p => p.pid));
  assert.deepEqual(m.book, { cards: [], hurt: [], subs: [] });
  const plain = start(); assert.equal(plain.teams[0].players[3].pid, null, 'an ordinary side has none'); assert.equal(plain.teams[0].bench[0].pid, null);
});

test('the book: a booking, then a second one that is a red; the man fouled is hurt', () => {
  const m = start(sides()), q = m.teams[1].players[5], v = m.teams[0].players[9];
  m.rngX = () => 0.99; put(q, 0, 5); put(v, 0.5, 5); m._foul(q, v, true);
  assert.deepEqual(m.book.cards, [{ team: 1, pid: q.pid, name: q.name, red: false }]); assert.deepEqual(m.book.hurt, []);
  m.rngX = () => 0.01; put(q, 0, 5); put(v, 0.5, 5); m._foul(q, v, true);
  assert.deepEqual(m.book.cards[1], { team: 1, pid: q.pid, name: q.name, red: true }); assert.equal(m.book.cards.length, 2, 'the second yellow is written down as the red it becomes');
  assert.deepEqual(m.book.hurt, [{ team: 0, pid: v.pid, name: v.name }]);
});

test('the book: a keeper is booked once however often he fouls, and it is written once', () => {
  const m = start(sides()), gk = m.teams[1].players[0], v = m.teams[0].players[9]; m.rngX = () => 0.99;
  for (let i = 0; i < 3; i++) { put(v, 0.5, 5); put(gk, 0, 5); m._foul(gk, v, true); }
  assert.equal(m.book.cards.length, 1); assert.equal(m.book.cards[0].pid, gk.pid);
});

test('the book: a change is written when it is made, and the man who came on is now the one in that place', () => {
  const m = start(sides()), t = m.teams[0], out = t.players[7], was = out.pid, who = t.bench.find(b => b.role !== 'GK');
  assert.ok(m.sub(0, out, who)); assert.deepEqual(m.book.subs, []); m._stoppage(null);
  assert.deepEqual(m.book.subs, [{ team: 0, on: who.pid, off: was }]); assert.equal(out.pid, who.pid);
});

test('a goal names its scorer and the man who made it by their ids', () => {
  const m = start(sides()), p = m.teams[0].players[10], mate = m.teams[0].players[8], b = m.ball;
  b.lastTouch = p; b.lastTeam = 0; p.from = mate; p.fromT = m.time; m._scoreGoal(m.teams[0].dir);
  const g = m.goals[0]; assert.equal(g.pid, p.pid); assert.equal(g.assistPid, mate.pid); assert.equal(g.team, 0);
  const m2 = start(sides()), q = m2.teams[1].players[3]; m2.ball.lastTouch = q; m2.ball.lastTeam = 1; m2._scoreGoal(m2.teams[0].dir);
  assert.equal(m2.goals[0].og, true); assert.equal(m2.goals[0].pid, q.pid); assert.equal(m2.goals[0].assistPid, null);
});
