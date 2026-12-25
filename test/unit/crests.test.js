// Every team has a badge of its own, drawn for this game: a shape, a pattern in the team's colours and sometimes a plain mark. No letters, no names.
const { test } = require('node:test'); const assert = require('node:assert/strict');
const Sim = require('../../src/sim.js'); globalThis.Sim = Sim;
const { TEAMS } = require('../../src/teams.js');
let Crests; try { Crests = require('../../src/crests.js'); } catch (e) { Crests = null; }
const need = () => assert.ok(Crests, 'src/crests.js does not exist yet');
const rgb = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16)), dist = (a, b) => { const x = rgb(a), y = rgb(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };

test('every team has a badge made of a known shape and pattern', () => {
  need();
  for (const t of TEAMS) { const s = Crests.spec(t); assert.ok(Crests.SHAPES[s.shape], t.name + ' shape ' + s.shape); assert.ok(Crests.PATTERNS[s.pattern] !== undefined, t.name + ' pattern ' + s.pattern); assert.ok(s.mark === '' || Crests.MARKS[s.mark], t.name + ' mark ' + s.mark); }
});
test('no two teams share a shape and a pattern, so every badge can be told from the others by its outline and its layout alone', () => {
  need(); const seen = {};
  for (const t of TEAMS) { const s = Crests.spec(t), k = s.shape + '/' + s.pattern; assert.ok(!seen[k], t.name + ' and ' + seen[k] + ' both use ' + k); seen[k] = t.name; }
  assert.ok(new Set(TEAMS.map(t => Crests.spec(t).shape)).size >= 8, 'a good spread of shapes'); assert.ok(new Set(TEAMS.map(t => Crests.spec(t).pattern)).size >= 12, 'a good spread of patterns');
});
test('a badge is in the team\'s own colours, and its two colours can be told apart', () => {
  need();
  for (const t of TEAMS) { const s = Crests.spec(t); assert.equal(s.c1, t.kit.shirt, t.name); assert.ok(dist(s.c1, s.c2) >= 90, t.name + ' ' + s.c1 + ' ' + s.c2); if (s.mark) assert.ok(dist(s.c3, s.c1) >= 60 || dist(s.c3, s.c2) >= 60, t.name + ' mark'); }
});
test('the drawing has no words in it: no text, no team name, no initials', () => {
  need();
  for (const t of TEAMS) { const svg = Crests.svg(t); assert.ok(/^<svg[^>]* viewBox="0 0 100 100"/.test(svg), t.name); assert.ok(!/<text|<tspan|font-/i.test(svg), t.name + ' has text'); assert.ok(!svg.includes(t.short) && !svg.includes(t.name), t.name + ' is named in its badge'); assert.ok(svg.includes(t.kit.shirt), t.name + ' colour'); }
});
test('the same badge can be drawn on a canvas: every piece is one path with a colour', () => {
  need();
  for (const t of TEAMS) { const L = Crests.layers(t); assert.ok(L.length >= 2, t.name);
    for (const l of L) { assert.ok(/^#[0-9a-f]{6}$/i.test(l.fill), t.name + ' ' + l.fill); assert.ok(/^[MLHVCQAZmlhvcqaz0-9 .,-]+$/.test(l.d) && /^M/.test(l.d), t.name + ' ' + l.d); } }
  const a = Crests.svg(TEAMS[0]), b = Crests.svg(TEAMS[0]); assert.notEqual(/id="([^"]+)"/.exec(a)[1], /id="([^"]+)"/.exec(b)[1], 'two drawings on one page need different clip names');
});
test('a team the table does not know still gets a badge', () => { need(); const s = Crests.spec({ id: 'zzz', short: 'ZZZ', name: 'Nobody', kit: { shirt: '#112233', trim: '#112244', shorts: '#ffffff' } }); assert.ok(Crests.SHAPES[s.shape]); assert.ok(dist(s.c1, s.c2) >= 90); });

test('a side can say which badge it wants: its own shape and pattern, or the usual one if what it asks for does not exist', () => {
  need();
  const kit = { shirt: '#d0222e', trim: '#f4f6fb', shorts: '#f4f6fb', socks: '#d0222e', pattern: 'plain' }, base = { id: 'mine', name: 'My Squad', kit };
  const usual = Crests.spec(base), asked = Crests.spec(Object.assign({}, base, { crest: 'kite waves' }));
  assert.equal(asked.shape, 'kite'); assert.equal(asked.pattern, 'waves'); assert.equal(asked.c1, '#d0222e'); assert.equal(asked.mark, '');
  for (const bad of ['kite', 'kite tartan', 'blob waves', '', 'kite waves extra-nonsense', 7]) { const got = Crests.spec(Object.assign({}, base, { crest: bad })); assert.ok(Crests.SHAPES[got.shape] && Crests.PATTERNS[got.pattern], String(bad)); if (bad !== 'kite waves extra-nonsense') assert.deepEqual([got.shape, got.pattern], [usual.shape, usual.pattern], String(bad)); }
  assert.ok(/<svg/.test(Crests.svg(Object.assign({}, base, { crest: 'round checks' }))));
  const fen = TEAMS.find(t => t.id === 'fen'); assert.deepEqual(Crests.spec(Object.assign({}, fen, { crest: undefined })), Crests.spec(fen), 'the sides of the game are untouched');
});
