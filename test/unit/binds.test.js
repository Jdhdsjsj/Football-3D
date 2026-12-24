// Key and button assignments: what does what, and how changing one affects the others.
const { test } = require('node:test'); const assert = require('node:assert/strict');
let Binds; try { Binds = require('../../src/binds.js'); } catch (e) { Binds = null; }
const need = () => assert.ok(Binds, 'src/binds.js does not exist yet');
const clash = (b, dev) => { const out = []; for (const x of Binds.ACTIONS) for (const y of Binds.ACTIONS) if (x.id < y.id && Binds.clash(x.id, y.id)) for (const k of b[dev][x.id] || []) if ((b[dev][y.id] || []).includes(k)) out.push(x.id + '/' + y.id + ' ' + k); return out; };

test('out of the box every action has a key, and every action a controller can do has a button', () => {
  need(); const b = Binds.defaults();
  for (const a of Binds.ACTIONS) { assert.ok(b.key[a.id].length >= 1, a.id + ' has no key'); if (a.pad) assert.ok(b.pad[a.id].length >= 1, a.id + ' has no button'); else assert.equal(b.pad[a.id], undefined); }
  assert.deepEqual(b.key.pass, ['KeyJ', 'KeyZ', 'Space']); assert.deepEqual(b.pad.shoot, ['circle']); assert.deepEqual(b.pad.sprint, ['r2']);
});
test('nothing clashes out of the box: one key may pass with the ball and switch player without it, but not do two things at once', () => {
  need(); const b = Binds.defaults(); assert.deepEqual(clash(b, 'key'), []); assert.deepEqual(clash(b, 'pad'), []);
  assert.equal(Binds.clash('pass', 'switch'), false); assert.equal(Binds.clash('pass', 'shoot'), true); assert.equal(Binds.clash('tackle', 'slide'), true); assert.equal(Binds.clash('sprint', 'pass'), true); assert.equal(Binds.clash('skip', 'power'), false);
});
test('giving an action a new key leaves its other keys alone', () => { need(); const r = Binds.assign(Binds.defaults(), 'key', 'pass', 0, 'KeyQ'); assert.deepEqual(r.binds.key.pass, ['KeyQ', 'KeyZ', 'Space']); assert.deepEqual(r.bumped, []); });
test('a key taken from another action that works at the same moment is removed from it, and you are told', () => {
  need(); const r = Binds.assign(Binds.defaults(), 'key', 'pass', 0, 'KeyK'); assert.deepEqual(r.binds.key.pass, ['KeyK', 'KeyZ', 'Space']); assert.deepEqual(r.binds.key.shoot, ['KeyX']); assert.deepEqual(r.bumped, ['shoot']);
  assert.deepEqual(r.binds.key.tackle, ['KeyK', 'KeyX'], 'tackling is done without the ball, so it keeps the key');
  const s = Binds.assign(Binds.defaults(), 'key', 'through', 1, 'ShiftLeft'); assert.deepEqual(s.binds.key.sprint, ['ShiftRight']); assert.deepEqual(s.bumped, ['sprint']);
});
test('the original is not changed, a slot can be added or emptied, and the same key is not listed twice', () => {
  need(); const d = Binds.defaults(), r = Binds.assign(d, 'key', 'shoot', 2, 'KeyN'); assert.deepEqual(d.key.shoot, ['KeyK', 'KeyX']); assert.deepEqual(r.binds.key.shoot, ['KeyK', 'KeyX', 'KeyN']);
  assert.deepEqual(Binds.assign(r.binds, 'key', 'shoot', 0, null).binds.key.shoot, ['KeyX', 'KeyN']); assert.deepEqual(Binds.assign(r.binds, 'key', 'shoot', 0, 'KeyN').binds.key.shoot, ['KeyN', 'KeyX']);
});
test('some keys cannot be given away', () => { need(); for (const k of ['Escape', 'Tab', 'F5', 'F11', 'MetaLeft', 'ContextMenu']) assert.equal(Binds.assign(Binds.defaults(), 'key', 'pass', 0, k), null, k); assert.equal(Binds.assign(Binds.defaults(), 'pad', 'pass', 0, 'up'), null, 'the d-pad moves the player'); assert.equal(Binds.assign(Binds.defaults(), 'pad', 'up', 0, 'cross'), null, 'movement stays on the stick'); });
test('controller buttons follow the same rules', () => {
  need(); const r = Binds.assign(Binds.defaults(), 'pad', 'shoot', 0, 'square'); assert.deepEqual(r.binds.pad.shoot, ['square']); assert.deepEqual(r.binds.pad.lob, []); assert.deepEqual(r.bumped, ['lob']); assert.deepEqual(r.binds.pad.slide, ['square']);
});
test('saved assignments are read back safely: nonsense is dropped and anything missing gets its usual keys', () => {
  need(); const d = Binds.defaults();
  assert.deepEqual(Binds.merge(null), d); assert.deepEqual(Binds.merge({ key: 7, pad: 'x' }), d);
  const m = Binds.merge({ key: { pass: ['KeyQ'], shoot: [], fly: ['KeyZ'], lob: 'KeyI', through: ['Escape', 'KeyL', 5] }, pad: { shoot: ['square', 'banana'] } });
  assert.deepEqual(m.key.pass, ['KeyQ']); assert.deepEqual(m.key.shoot, [], 'an action you emptied stays empty'); assert.equal(m.key.fly, undefined); assert.deepEqual(m.key.lob, d.key.lob); assert.deepEqual(m.key.through, ['KeyL']); assert.deepEqual(m.pad.shoot, ['square']); assert.deepEqual(m.pad.pass, d.pad.pass);
});
test('keys are named the way they are printed on the keyboard', () => {
  need(); const n = Binds.label; assert.equal(n('KeyJ'), 'J'); assert.equal(n('Digit4'), '4'); assert.equal(n('ArrowUp'), '\u2191'); assert.equal(n('ArrowLeft'), '\u2190'); assert.equal(n('Space'), 'Space'); assert.equal(n('ShiftLeft'), 'Left Shift'); assert.equal(n('ControlRight'), 'Right Ctrl'); assert.equal(n('Numpad5'), 'Num 5'); assert.equal(n('Enter'), 'Enter'); assert.equal(n('Semicolon'), ';'); assert.equal(n('Comma'), ',');
});
test('which actions a key sets off can be looked up, and the list of keys the game uses follows the assignments', () => {
  need(); const b = Binds.assign(Binds.defaults(), 'key', 'skill', 0, 'KeyQ').binds, ix = Binds.index(b.key); assert.deepEqual(ix.KeyJ.sort(), ['pass', 'switch']); assert.deepEqual(ix.KeyQ, ['skill']); assert.equal(ix.KeyO, undefined); assert.deepEqual(ix.KeyK.sort(), ['shoot', 'tackle']);
});
test('it knows when everything is back to normal', () => { need(); const d = Binds.defaults(); assert.equal(Binds.same(d, Binds.defaults(), 'key'), true); assert.equal(Binds.same(Binds.assign(d, 'key', 'pass', 0, 'KeyQ').binds, d, 'key'), false); assert.equal(Binds.same(Binds.assign(d, 'key', 'pass', 0, 'KeyQ').binds, d, 'pad'), true); });
