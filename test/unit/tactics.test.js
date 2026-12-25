// Tactics: how high and wide a side plays, how hard it presses, who goes forward, who takes the set pieces, and what the computer's sides choose.
const { test } = require('node:test'); const assert = require('node:assert/strict');
const { Sim, TEAMS, start, put, give, run, DT } = require('./pitch.js');
const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
const shape = (m, ti, phase, role) => { const t = m.teams[ti]; return t.out.filter(p => !role || p.role === role).map(p => { const f = m.formationTarget(p, t, phase, 0, 0); return { p, x: f.x * t.dir, y: f.y }; }); };
const think = m => { m._teamThink(m.teams[0]); m._teamThink(m.teams[1]); };

test('a side that has set nothing plays exactly as before', () => {
  const m = start(), t = m.teams[0]; assert.deepEqual(t.tac, { mentality: 0, press: 0, line: 0, width: 0 });
  for (const p of t.out) for (const phase of ['att', 'def', 'mid']) {
    const f = m.formationTarget(p, t, phase, 10, -5), d = t.dir, anchor = Math.max(-42, Math.min(42, 10 * d)), push = phase === 'att' ? 7 : phase === 'def' ? -7 : 0;
    let x = p.slot.x * 33 + anchor * 0.62 + push; x = p.role === 'DEF' ? Math.max(-45, Math.min(12, x)) : p.role === 'MID' ? Math.max(-38, Math.min(38, x)) : Math.max(-16, Math.min(47, x));
    assert.ok(Math.abs(f.x - x * d) < 1e-9 && Math.abs(f.y - Math.max(-32, Math.min(32, p.slot.y * 29 * (phase === 'att' ? 1 : 0.8) * d - 5 * 0.25))) < 1e-9, p.role + ' ' + phase);
  }
});

test('mentality moves the whole side up or back', () => {
  const m = start(); m.setTactics(0, { mentality: 2 }); const up = mean(shape(m, 0, 'att').map(s => s.x)), upDef = mean(shape(m, 0, 'def').map(s => s.x));
  m.setTactics(0, { mentality: -2 }); const back = mean(shape(m, 0, 'att').map(s => s.x)), backDef = mean(shape(m, 0, 'def').map(s => s.x));
  assert.ok(up - back > 6, 'all out attack stands ' + (up - back).toFixed(1) + ' m higher than parking the bus'); assert.ok(upDef - backDef > 6);
  assert.deepEqual(m.teams[1].tac.mentality, m.teams[1].baseTac.mentality, 'the other side is not touched');
});

test('the line sets how high the defenders stand, the width how far apart the side spreads', () => {
  const m = start(); m.setTactics(0, { line: 1 }); const high = mean(shape(m, 0, 'def', 'DEF').map(s => s.x)); m.setTactics(0, { line: -1 }); const deep = mean(shape(m, 0, 'def', 'DEF').map(s => s.x));
  assert.ok(high - deep > 6, 'a high line is ' + (high - deep).toFixed(1) + ' m further up');
  m.setTactics(0, { line: 0, width: 1 }); const wide = Math.max(...shape(m, 0, 'att').map(s => Math.abs(s.y))); m.setTactics(0, { width: -1 }); const narrow = Math.max(...shape(m, 0, 'att').map(s => Math.abs(s.y)));
  assert.ok(wide - narrow > 4, 'wide: ' + wide.toFixed(1) + ', narrow: ' + narrow.toFixed(1));
});

test('settings are whole steps within their range; anything else is ignored', () => {
  const m = start(); m.setTactics(0, { mentality: 9, press: -7, line: 0.6, width: 'x', junk: 3 });
  assert.deepEqual(m.teams[0].tac, { mentality: 2, press: -1, line: 1, width: 0 });
  assert.equal(m.shiftMentality(0, 1), 2, 'already all out'); assert.equal(m.shiftMentality(0, -1), 1);
  const ev = m.events.filter(e => e.type === 'tactics').pop(); assert.ok(ev && ev.team === 0 && ev.mentality === 1, 'a change is announced');
});

test('a high press goes after the ball in their half with two men; a low block waits for it', () => {
  const press = level => {
    const m = start({ human: 1 }), t = m.teams[0], d = t.dir, foe = m.teams[1].players[3]; m.setTactics(0, { press: level });
    for (const p of t.out) put(p, (-10 + p.slot.x * 12) * d, p.slot.y * 20 * d);
    put(foe, 30 * d, 0); give(m, foe); m._teamThink(t);
    const a = t.presser, others = t.out.filter(p => p !== a).map(p => Math.hypot(p.tx - m.ball.x, p.ty - m.ball.y)).sort((x, y) => x - y);
    return { gap: Math.hypot(a.tx - m.ball.x, a.ty - m.ball.y), sprint: a.sprint, second: others[0] };
  };
  const high = press(1), mid = press(0), low = press(-1);
  assert.ok(high.gap < 1.5 && high.sprint, 'pressing high, the nearest man runs at the ball'); assert.ok(high.second < 5, 'and a second closes in: ' + high.second.toFixed(1));
  assert.ok(mid.second > 7, 'normally the second man covers: ' + mid.second.toFixed(1));
  assert.ok(low.gap > 4.5 && !low.sprint, 'in a low block the nearest man holds off: ' + low.gap.toFixed(1));
});

test('with the ball wide in their half, the full-back on that side goes past it; a side parking the bus keeps him home', () => {
  const lap = mentality => {
    const m = start(), t = m.teams[0], d = t.dir; m.setTactics(0, { mentality });
    for (const p of t.out) put(p, p.slot.x * 30 * d, p.slot.y * 26 * d);
    const wing = t.out.filter(p => p.role !== 'DEF').sort((a, b) => b.slot.y * d - a.slot.y * d)[0], back = t.out.filter(p => p.role === 'DEF').sort((a, b) => b.slot.y * d - a.slot.y * d)[0];
    put(wing, 26 * d, 24); give(m, wing); m._teamThink(t);
    return { ahead: (back.tx - wing.x) * d, y: back.ty, sprint: back.sprint, back };
  };
  const go = lap(0), stay = lap(-2);
  assert.ok(go.ahead > 3 && go.y > 27 && go.sprint, 'he overlaps down the line: ' + go.ahead.toFixed(1) + ' m ahead at y ' + go.y.toFixed(1));
  assert.ok(stay.ahead < 0, 'parked: he stays behind the ball (' + stay.ahead.toFixed(1) + ')');
});

test('and a midfielder arrives late in the area for the cross', () => {
  const m = start(), t = m.teams[0], d = t.dir; for (const p of t.out) put(p, p.slot.x * 30 * d, p.slot.y * 26 * d);
  const wing = t.out.filter(p => p.role === 'FWD' || p.role === 'MID').sort((a, b) => b.slot.y * d - a.slot.y * d)[0]; put(wing, 34 * d, 26); give(m, wing); m._teamThink(t);
  const inBox = t.out.filter(p => p.role === 'MID' && p !== wing && p.tx * d > 36 && Math.abs(p.ty) < 12);
  assert.ok(inBox.length >= 1, 'a midfielder is heading for the penalty spot'); assert.ok(inBox[0].sprint);
});

test('the computer\'s sides play to their strengths, except on Easy; my own side starts balanced', () => {
  assert.deepEqual(Sim.styleFor({ rating: { att: 88, mid: 84, def: 83, gk: 85 } }), { mentality: 1, press: 1, line: 1, width: 0 });
  assert.deepEqual(Sim.styleFor({ rating: { att: 70, mid: 72, def: 76, gk: 75 } }), { mentality: -1, press: -1, line: 0, width: 0 });
  assert.deepEqual(Sim.styleFor({ rating: { att: 78, mid: 78, def: 78, gk: 78 } }), { mentality: 0, press: 0, line: 0, width: 0 });
  const strong = { ...TEAMS[1], rating: { att: 88, mid: 84, def: 83, gk: 85 } };
  const m = start({ away: strong, difficulty: 'hard' }); assert.deepEqual(m.teams[1].tac, { mentality: 1, press: 1, line: 1, width: 0 }); assert.deepEqual(m.teams[0].tac, { mentality: 0, press: 0, line: 0, width: 0 });
  const e = start({ away: strong, difficulty: 'easy' }); assert.deepEqual(e.teams[1].tac, { mentality: 0, press: 0, line: 0, width: 0 });
  const mine = start({ tactics0: { mentality: -1, press: 1 } }); assert.deepEqual(mine.teams[0].tac, { mentality: -1, press: 1, line: 0, width: 0 }, 'my own are whatever I set before kick-off');
});

test('late in a match the computer chases a goal when behind and shuts up shop when one ahead', () => {
  const m = start({ difficulty: 'normal', halfSeconds: 180 }), t = m.teams[1], base = t.baseTac.mentality;
  m.half = 2; m.clock = 180 * 0.6; assert.ok(m.minute() >= 70 && m.minute() < 80, 'minute ' + m.minute());
  m.teams[0].score = 1; t.score = 0; m._teamThink(t); assert.equal(t.tac.mentality, Math.min(2, base + 1), 'a goal down with twenty minutes left: forward');
  t.score = 1; m._teamThink(t); assert.equal(t.tac.mentality, base, 'level again: as before');
  m.clock = 180 * 0.85; t.score = 2; m._teamThink(t); assert.equal(t.tac.mentality, Math.max(-2, base - 1), 'one up with ten to go: back');
  const mine = m.teams[0]; mine.score = 0; m._teamThink(mine); assert.equal(mine.tac.mentality, 0, 'nobody changes my tactics for me');
});

test('the men I name take the penalties, the free kicks and the corners, unless they are no longer on the pitch', () => {
  const m = start(), t = m.teams[0], d = t.dir;
  m.setTakers(0, { pen: 4, fk: 6, corner: 7 }); assert.deepEqual(m.teams[0].takers, { pen: 4, fk: 6, corner: 7 });
  const placed = r => { m._placeRestart(r); return r.taker; }, at = k => t.players.find(p => p.idx === k);
  m.state = 'play'; m.restart = null; assert.equal(placed({ type: 'penalty', team: 0, x: (52.5 - 11) * d, y: 0 }), at(4));
  m.state = 'play'; m.restart = null; assert.equal(placed({ type: 'corner', team: 0, x: 52.5 * d, y: 34 }), at(7));
  m.state = 'play'; m.restart = null; assert.equal(placed({ type: 'freekick', team: 0, x: 30 * d, y: 2 }), at(6));
  m._sendOff(at(4)); m.state = 'play'; m.restart = null; const auto = placed({ type: 'penalty', team: 0, x: (52.5 - 11) * d, y: 0 });
  assert.ok(auto && auto.idx !== 4 && !auto.off, 'with him sent off, somebody else steps up');
  m.setTakers(0, { pen: 99, fk: 'x' }); assert.deepEqual(m.teams[0].takers, { pen: -1, fk: -1, corner: 7 }, 'a name that is not in the side means "whoever is best"');
});
