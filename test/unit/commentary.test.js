// The commentator: what he says about what happens, in English, and how he keeps from talking over himself.
const { test } = require('node:test'); const assert = require('node:assert/strict');
const Sim = require('../../src/sim.js'), C = require('../../src/commentary.js');
const ctx = (o = {}) => Object.assign({ home: 'Fenerbahçe', away: 'Galatasaray', score: [1, 0], minute: 23, half: 1, pens: null, winner: -1, goals: [{ team: 0, name: 'Talisca', minute: 23, og: false, assist: 'Kanté' }] }, o);
const rng = seed => Sim.makeRng(seed);

test('a goal is called with the scorer, the side and the score, and not the same way twice running', () => {
  const b = new C.Booth({ rng: rng(1) }), seen = new Set(); let last = null;
  for (let k = 0; k < 12; k++) { const l = b.say({ type: 'goal', team: 0, name: 'Talisca', og: false, minute: 23 }, ctx(), k * 30);
    assert.ok(l && l.pri === 3, 'a goal is always called'); assert.ok(/Talisca/.test(l.text), l.text); assert.ok(/1-0|Fenerbahçe 1/.test(l.text), 'the score: ' + l.text); assert.notEqual(l.text, last); last = l.text; seen.add(l.text.replace(/ Assist.*/, '')); }
  assert.ok(seen.size >= 3, 'several ways of saying it: ' + seen.size);
  assert.ok([...Array(12)].some((_, k) => /Assist: Kanté\.$/.test(new C.Booth({ rng: rng(k) }).say({ type: 'goal', team: 0, name: 'Talisca', minute: 23 }, ctx(), 0).text)), 'the pass that made it is named');
});

test('the kind of goal it is changes the call: an equaliser, a late one, a third for the same man, an own goal', () => {
  const say = (c, e) => new C.Booth({ rng: rng(3) }).say(Object.assign({ type: 'goal', team: 1, name: 'Osimhen', og: false, minute: c.minute }, e || {}), c, 0).text;
  assert.match(say(ctx({ score: [1, 1], minute: 40, goals: [{ team: 0, name: 'Talisca' }, { team: 1, name: 'Osimhen' }] })), /equaliser|level/i);
  assert.match(say(ctx({ score: [1, 2], minute: 89, goals: [{ team: 0, name: 'Talisca' }, { team: 1, name: 'Icardi' }, { team: 1, name: 'Osimhen' }] })), /late|dying minutes/i);
  assert.match(say(ctx({ score: [0, 3], minute: 60, goals: [{ team: 1, name: 'Osimhen' }, { team: 1, name: 'Osimhen' }, { team: 1, name: 'Osimhen' }] })), /hat-trick/i);
  assert.match(say(ctx({ score: [0, 1], minute: 30, goals: [{ team: 1, name: 'Škriniar', og: true }] }), { og: true, name: 'Škriniar' }), /own net|own goal/i);
});

test('everything that is worth a word has a line, and nothing in one is left unfilled', () => {
  const b = new C.Booth({ rng: rng(5) }), events = [{ type: 'start' }, { type: 'second' }, { type: 'goal', team: 0, name: 'Talisca', minute: 23 }, { type: 'save' }, { type: 'post' }, { type: 'foul', name: 'Kanté', team: 0, card: true }, { type: 'foul', name: 'Kanté', team: 0 },
    { type: 'foul', name: 'Kanté', team: 0, pen: true }, { type: 'red', name: 'Kanté', team: 0, second: true }, { type: 'red', name: 'Kanté', team: 0, second: false }, { type: 'offside', name: 'Icardi', team: 1 }, { type: 'restart', kind: 'corner', team: 1 },
    { type: 'half' }, { type: 'full' }, { type: 'extra' }, { type: 'pens' }, { type: 'pen', result: 'goal', team: 0, name: 'Talisca' }, { type: 'pen', result: 'saved', team: 0, name: 'Talisca' }, { type: 'pen', result: 'missed', team: 0, name: 'Talisca' },
    { type: 'sub', team: 0, on: 'Kahveci', off: 'Asensio', num: 17 }, { type: 'injury', name: 'Kanté', team: 0 }, { type: 'advantage', team: 0, name: 'Kanté' }, { type: 'timed', kind: 'header', team: 0, name: 'Talisca' }, { type: 'timed', kind: 'volley', team: 0, name: 'Talisca' }];
  let t = 0; for (const e of events) { let got = 0; for (let k = 0; k < 24; k++) { const l = b.say(e, ctx(), t += 60); if (!l) continue; got++; assert.ok(l.text.length > 4 && !/[{}]|undefined|null/.test(l.text), l.text);
    } assert.ok(got >= 8, e.type + (e.kind ? ' ' + e.kind : '') + ' has a line: ' + got); }
  assert.equal(b.say({ type: 'kick' }, ctx(), t += 60), null, 'most of what happens goes without comment'); assert.equal(b.say({ type: 'restart', kind: 'throwin', team: 0 }, ctx(), t += 60), null);
});

test('full time says who won, or that nobody did, or that penalties settled it', () => {
  const full = c => new C.Booth({ rng: rng(2) }).say({ type: 'full' }, c, 0).text;
  assert.match(full(ctx({ score: [2, 1], winner: 0 })), /Fenerbahçe/); assert.match(full(ctx({ score: [2, 1], winner: 0 })), /2-1/);
  assert.match(full(ctx({ score: [1, 1], winner: -1 })), /shared|level|draw/i); assert.match(full(ctx({ score: [1, 1], winner: 1, pens: [3, 4] })), /penalt|shoot-out/i); assert.match(full(ctx({ score: [1, 1], winner: 1, pens: [3, 4] })), /Galatasaray/);
});

test('he does not talk over himself: small things wait their turn, a goal never does', () => {
  const b = new C.Booth({ rng: rng(4) });
  assert.ok(b.say({ type: 'offside', name: 'Icardi', team: 1 }, ctx(), 10)); assert.equal(b.say({ type: 'restart', kind: 'corner', team: 1 }, ctx(), 11), null, 'a second small thing a second later is let go');
  assert.ok(b.say({ type: 'goal', team: 0, name: 'Talisca', minute: 23 }, ctx(), 11.2), 'a goal is called at once'); assert.equal(b.say({ type: 'restart', kind: 'corner', team: 0 }, ctx(), 12), null, 'and nothing small steps on it');
  assert.ok(b.say({ type: 'post' }, ctx(), 15.5), 'something bigger than small talk gets in sooner'); assert.ok(b.say({ type: 'restart', kind: 'corner', team: 0 }, ctx(), 21));
  const quiet = new C.Booth({ rng: rng(4) }); let said = 0; for (let k = 0; k < 400; k++) if (quiet.say({ type: 'tackle' }, ctx(), k * 10)) said++;
  assert.ok(said > 20 && said < 200, 'a tackle is only sometimes worth a word: ' + said + ' of 400');
});

test('the same match is called the same way again', () => {
  const run = () => { const b = new C.Booth({ rng: rng(9) }), out = []; for (let k = 0; k < 30; k++) { const l = b.say({ type: k % 3 ? 'save' : 'goal', team: 0, name: 'Talisca', minute: 10 + k }, ctx({ minute: 10 + k }), k * 20); out.push(l && l.text); } return out.join('|'); };
  assert.equal(run(), run());
});

test('every line is in English: none of the words he brings himself has a Turkish letter in it, and each kind of event has at least two ways of being said', () => {
  const keys = Object.keys(C.LINES); assert.ok(keys.length >= 30, String(keys.length));
  for (const k of keys) { assert.ok(C.LINES[k].length >= 2, k); assert.equal(new Set(C.LINES[k]).size, C.LINES[k].length, k + ' repeats itself');
    for (const line of C.LINES[k]) { const own = line.replace(/\{\w+\}/g, ''); assert.ok(/^[A-Za-z0-9 .,:;!?'-]+$/.test(own), k + ': ' + line); assert.ok(/[a-z]{3}/.test(own), k + ': ' + line); } }
  const all = keys.map(k => C.LINES[k].join(' ')).join(' ');
  for (const word of ['goal', 'penalty', 'whistle', 'keeper', 'half', 'corner', 'offside', 'yellow card', 'red card']) assert.ok(all.toLowerCase().includes(word), word);
  for (const word of ['gol!', 'kaleci', 'hakem', 'dakika', 'penaltı', 'maç', 'skor ', 'asist']) assert.ok(!all.toLowerCase().includes(word), 'still Turkish: ' + word);
  const l = new C.Booth({ rng: rng(1) }).say({ type: 'pen', result: 'goal', team: 1, name: 'Icardi' }, ctx(), 0); assert.match(l.text, /Icardi/);
  assert.match(new C.Booth({ rng: rng(2) }).say({ type: 'foul', name: 'Kanté', team: 0, pen: true }, ctx(), 0).text, /penalty/i);
});
test('a penalty is a chance for the side that was fouled, not for the one that gave it away', () => {
  for (let k = 0; k < 12; k++) { const t = new C.Booth({ rng: rng(k) }).say({ type: 'foul', name: 'Kanté', team: 0, pen: true }, ctx(), 0).text; assert.ok(!/Fenerbahçe/.test(t), t); }
  assert.ok([...Array(12)].some((_, k) => /Galatasaray/.test(new C.Booth({ rng: rng(k) }).say({ type: 'foul', name: 'Kanté', team: 0, pen: true }, ctx(), 0).text)));
});

test('a goal in the first minute is not said to come "after 1 minutes"', () => {
  const all = minute => [...Array(40)].map((_, k) => new C.Booth({ rng: rng(k) }).say({ type: 'goal', team: 0, name: 'Talisca', og: false, minute }, ctx({ minute, goals: [{ team: 0, name: 'Talisca', minute, og: false }] }), 0).text);
  for (const t of all(1)) assert.ok(!/\b1 minutes\b/.test(t), t);
  assert.ok(all(1).some(t => /after a minute|first minute/i.test(t)), 'the first minute has its own words');
  assert.ok(all(23).some(t => /after 23 minutes/.test(t)), 'and later goals keep the count');
});
