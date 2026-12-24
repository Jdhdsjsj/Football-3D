// Reading a DualSense, and the bytes sent back to it.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
let Pads; try { Pads = require('../../src/pads.js'); } catch (e) { Pads = null; }
const need = () => assert.ok(Pads, 'src/pads.js does not exist yet');

const DS_CHROME = 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)';
const IDX = { cross: 0, circle: 1, square: 2, triangle: 3, l1: 4, r1: 5, l2: 6, r2: 7, create: 8, options: 9, l3: 10, r3: 11, up: 12, down: 13, left: 14, right: 15, ps: 16, touch: 17 };
function pad(set = {}, axes = [0, 0, 0, 0], id = DS_CHROME, mapping = 'standard') {
  const buttons = Array.from({ length: 18 }, () => ({ pressed: false, touched: false, value: 0 }));
  for (const k in set) { const v = set[k] === true ? 1 : set[k]; buttons[IDX[k]] = { pressed: v > 0.1, touched: true, value: v }; }
  return { id, mapping, axes, buttons, connected: true, index: 0 };
}
const step = (a, b) => Pads.play(Pads.read(a), Pads.read(b));

test('recognises a DualSense from the names browsers give it', () => {
  need();
  assert.deepEqual(Pads.identify(DS_CHROME), { kind: 'ds', name: 'DualSense' });
  assert.deepEqual(Pads.identify('Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)'), { kind: 'ds', name: 'DualSense' });
  assert.deepEqual(Pads.identify('054c-0df2-DualSense Edge Wireless Controller'), { kind: 'ds', name: 'DualSense Edge' });
  assert.deepEqual(Pads.identify('Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)'), { kind: 'ps', name: 'DualShock 4' });
  assert.deepEqual(Pads.identify('Xbox 360 Controller (XInput STANDARD GAMEPAD)'), { kind: 'xb', name: 'Xbox controller' });
  assert.deepEqual(Pads.identify('USB Joystick'), { kind: 'pad', name: 'Controller' });
});

test('a resting stick with a little drift does not move the player', () => {
  need(); assert.deepEqual(Pads.stick(0.06, -0.07), [0, 0]);
});

test('the stick is analogue: a small push walks, a full push runs, in any direction', () => {
  need();
  const len = ([x, y]) => Math.hypot(x, y);
  assert.ok(len(Pads.stick(0.3, 0)) > 0.25 && len(Pads.stick(0.3, 0)) < 0.55);
  assert.ok(Math.abs(len(Pads.stick(1, 0)) - 1) < 1e-9);
  assert.ok(Math.abs(len(Pads.stick(0.74, 0.74)) - 1) < 1e-9, 'a diagonal must reach full speed and no more');
  const [x, y] = Pads.stick(0.3, 0.6); assert.ok(Math.abs(Math.atan2(y, x) - Math.atan2(0.6, 0.3)) < 1e-9, 'direction must be kept');
});

test('pushing the left stick up is up the screen', () => {
  need(); const f = step(pad(), pad({}, [0, -1, 0, 0])); assert.ok(f.my > 0.99 && Math.abs(f.mx) < 1e-9);
});

test('the d-pad moves the player too', () => {
  need(); const f = step(pad(), pad({ right: true })); assert.equal(f.mx, 1); assert.equal(f.my, 0);
});

test('face buttons do the football job for both phases of play', () => {
  need();
  const on = k => { const f = step(pad(), pad({ [k]: true })); return ['pass', 'switchP', 'shootDown', 'through', 'lob', 'slide', 'rush', 'cheer', 'pause'].filter(n => f[n]); };
  assert.deepEqual(on('cross'), ['pass', 'switchP']);
  assert.deepEqual(on('circle'), ['shootDown']);
  assert.deepEqual(on('triangle'), ['through', 'rush']);
  assert.deepEqual(on('square'), ['lob', 'slide']);
  assert.deepEqual(on('l1'), ['switchP']);
  assert.deepEqual(on('touch'), ['cheer']);
  assert.deepEqual(on('options'), ['pause']);
});

test('holding a button acts once, and letting go of circle releases the shot', () => {
  need();
  const held = pad({ circle: true, cross: true });
  const again = step(held, held); assert.equal(again.shootDown, false); assert.equal(again.pass, false); assert.equal(again.shootUp, false);
  assert.equal(step(held, pad()).shootUp, true);
});

test('R2 pressure sets the sprint and L2 is close control', () => {
  need();
  assert.equal(step(pad(), pad()).sprint, false);
  const half = step(pad(), pad({ r2: 0.5 })), full = step(pad(), pad({ r2: 1 }));
  assert.ok(half.sprint && half.sprintAmt > 0.3 && half.sprintAmt < 0.7); assert.equal(full.sprintAmt, 1);
  assert.equal(step(pad(), pad({ l2: 0.6 })).slow, true); assert.equal(step(pad(), pad({ l2: 0.05 })).slow, false);
});

test('a right-stick flick counts once until the stick comes back', () => {
  need();
  const mid = pad(), out = pad({}, [0, 0, 0.1, -0.95]);
  const f = step(mid, out).flick; assert.ok(f && f[1] > 0.9 && Math.abs(f[0]) < 0.2);
  assert.equal(step(out, out).flick, null);
});

test('a browser that reports the raw button order still gets the right buttons', () => {
  need();
  const raw = { id: '054c-0ce6-DualSense Wireless Controller', mapping: '', axes: [0, 0, 0, 0, 0, 0], buttons: Array.from({ length: 14 }, () => ({ pressed: false, value: 0 })), connected: true, index: 0 };
  raw.buttons[1] = { pressed: true, value: 1 };
  const s = Pads.read(raw); assert.equal(s.cross, true); assert.equal(s.circle, false); assert.equal(s.square, false);
});

test('light bar, rumble and triggers land on the right bytes over USB', () => {
  need();
  const r = Pads.ds.output({ bt: false, strong: 0.5, weak: 1, light: [10, 20, 30], leds: 0x04, r2: Pads.ds.resist(2, 5), l2: Pads.ds.off() });
  assert.equal(r.reportId, 0x02); assert.equal(r.data.length, 47);
  assert.equal(r.data[0] & 0x0f, 0x0f, 'rumble and both trigger flags');
  assert.equal(r.data[1] & 0x14, 0x14, 'light bar and player light flags');
  assert.equal(r.data[2], 255, 'weak motor'); assert.equal(r.data[3], 128, 'strong motor');
  assert.deepEqual([...r.data.slice(44, 47)], [10, 20, 30]); assert.equal(r.data[43] & 0x1f, 0x04);
  assert.equal(r.data[10], 0x21, 'R2 resists'); assert.equal(r.data[21], 0x05, 'L2 is off');
});

test('trigger resistance covers every zone from the start position', () => {
  need();
  const e = Pads.ds.resist(2, 5); assert.equal(e.length, 11);
  assert.equal(e[1] | e[2] << 8, 0b1111111100);
  const zones = (e[3] | e[4] << 8 | e[5] << 16 | e[6] << 24) >>> 0;
  for (let i = 0; i < 10; i++) assert.equal(zones >>> (3 * i) & 7, i < 2 ? 0 : 4, 'zone ' + i);
});

test('the Bluetooth report carries a valid checksum', () => {
  need();
  const r = Pads.ds.output({ bt: true, seq: 5, strong: 0, weak: 0, light: [1, 2, 3], leds: 0, r2: Pads.ds.off(), l2: Pads.ds.off() });
  assert.equal(r.reportId, 0x31); assert.equal(r.data.length, 77);
  assert.equal(r.data[0], 5 << 4); assert.equal(r.data[1], 0x10);
  assert.deepEqual([...r.data.slice(46, 49)], [1, 2, 3]);
  const crc = zlib.crc32(Buffer.from([0xa2, 0x31, ...r.data.slice(0, 73)])) >>> 0;
  assert.equal(Buffer.from(r.data.slice(73)).readUInt32LE(0), crc);
});

test('reads buttons, sticks and triggers straight from a USB report', () => {
  need();
  const d = new Uint8Array(63); d.set([255, 128, 128, 0, 64, 255], 0);
  d[7] = 0x20 | 2;      // cross, d-pad right
  d[8] = 0x01 | 0x20;   // L1, options
  d[9] = 0x02;          // touchpad click
  const s = Pads.ds.parse(0x01, new DataView(d.buffer), false);
  assert.ok(s.lx > 0.99 && Math.abs(s.ly) < 0.02 && s.ry > 0.99, 'sticks');
  assert.ok(s.cross && s.right && s.l1 && s.options && s.touch); assert.ok(!s.circle && !s.up && !s.r1);
  assert.ok(Math.abs(s.l2 - 64 / 255) < 1e-6 && s.r2 === 1);
});

test('reads the same things from a Bluetooth report', () => {
  need();
  const d = new Uint8Array(77); d.set([0, 0, 128, 128, 128, 0, 0], 0); d[8] = 0x80 | 8; d[9] = 0; d[10] = 0;
  const s = Pads.ds.parse(0x31, new DataView(d.buffer), true);
  assert.ok(s.lx < -0.99 && s.triangle && !s.up && !s.cross);
});

/* A stand-in for the browser's HIDDevice that records what it is sent. */
function fakeDevice(bt) {
  const d = { opened: false, sent: [], asked: [], fail: 0, collections: [{ outputReports: [{ reportId: bt ? 0x31 : 0x02 }] }], handlers: [],
    open: async () => { d.opened = true; }, addEventListener: (n, f) => d.handlers.push(f), receiveFeatureReport: async id => { d.asked.push(id); },
    sendReport: async (id, data) => { if (d.fail-- > 0) throw new Error('busy'); d.sent.push({ id, data: Uint8Array.from(data) }); } };
  return d;
}
const settle = () => new Promise(r => setTimeout(r, 5));

test('the start-up light show is cancelled once, before any colour is sent', async () => {
  need();
  const dev = fakeDevice(false), pad = new Pads.Direct(); pad.set({ light: [9, 8, 7] });
  await pad.open(dev); await settle(); pad.tick(); await settle(); pad.set({ light: [1, 1, 1] }); await settle();
  const resets = dev.sent.map(r => r.data[38] & 2 ? 1 : 0); assert.deepEqual(resets, [1, 0, 0]);
  assert.deepEqual([...dev.sent[1].data.slice(44, 47)], [9, 8, 7]); assert.deepEqual([...dev.sent[2].data.slice(44, 47)], [1, 1, 1]);
});

test('nothing is sent while nothing changes, and a failed report is sent again', async () => {
  need();
  const dev = fakeDevice(false), pad = new Pads.Direct(); await pad.open(dev); await settle(); pad.tick(); await settle();
  const n = dev.sent.length; for (let i = 0; i < 5; i++) { pad.tick(); await settle(); } assert.equal(dev.sent.length, n);
  dev.fail = 1; pad.set({ leds: 0x1f }); await settle(); assert.equal(dev.sent.length, n); pad.tick(); await settle();
  assert.equal(dev.sent.length, n + 1); assert.equal(dev.sent[n].data[43] & 0x1f, 0x1f);
});

test('rumble switches itself off when its time is up', async () => {
  need();
  const dev = fakeDevice(false), pad = new Pads.Direct(); await pad.open(dev); await settle(); pad.tick(); await settle();
  pad.rumble(1, 0.5, 20); await settle(); assert.equal(dev.sent.at(-1).data[3], 255);
  await new Promise(r => setTimeout(r, 30)); pad.tick(); await settle(); assert.equal(dev.sent.at(-1).data[3], 0); assert.equal(dev.sent.at(-1).data[2], 0);
});

test('over Bluetooth it asks for full reports, then reads the buttons from them', async () => {
  need();
  const dev = fakeDevice(true), pad = new Pads.Direct(); await pad.open(dev); await settle();
  assert.equal(pad.bt, true); assert.deepEqual(dev.asked, [0x05]); assert.equal(dev.sent[0].id, 0x31);
  const d = new Uint8Array(77); d.set([0, 128, 128, 128, 128], 0); d[8] = 0x40 | 8; dev.handlers[0]({ reportId: 0x31, data: new DataView(d.buffer) });
  assert.equal(pad.state.circle, true); assert.equal(pad.state.cross, false);
});
test('R3 is a skill move and L1 cuts a celebration short', () => {
  const none = Pads.read({ id: 'DualSense', mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 18 }, () => ({ pressed: false, value: 0 })) });
  assert.equal(Pads.play(none, Object.assign({}, none, { r3: true })).skill, true); assert.equal(Pads.play(none, Object.assign({}, none, { l1: true })).skip, true); assert.equal(Pads.play(none, none).skill, false); assert.equal(Pads.play(none, none).skip, false);
});
test('R1 is the finesse button, L1 the power button, and only R2 sprints', () => {
  const none = Pads.read({ id: 'DualSense', mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 18 }, () => ({ pressed: false, value: 0 })) }), w = o => Pads.play(none, Object.assign({}, none, o));
  assert.equal(w({ r1: true }).finesse, true); assert.equal(w({ l1: true }).power, true); assert.equal(w({}).finesse, false); assert.equal(w({}).power, false); assert.equal(w({ r1: true }).sprint, false); assert.equal(w({ r2: 1 }).sprint, true);
});

test('buttons can be given other jobs: the match follows the assignments it is handed', () => {
  const Binds = require('../../src/binds.js'), none = Pads.read({ id: 'DualSense', mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 18 }, () => ({ pressed: false, value: 0 })) }), w = (o, map) => Pads.play(none, Object.assign({}, none, o), map);
  let b = Binds.defaults(); b = Binds.assign(b, 'pad', 'shoot', 0, 'square').binds; b = Binds.assign(b, 'pad', 'sprint', 0, 'l3').binds; b = Binds.assign(b, 'pad', 'finesse', 0, 'l2').binds;
  assert.equal(w({ square: true }, b.pad).shootDown, true); assert.equal(w({ circle: true }, b.pad).shootDown, false); assert.equal(w({ circle: true }, b.pad).tackleDown, true, 'tackling was left on circle');
  assert.equal(w({ l3: true }, b.pad).sprint, true); assert.equal(w({ l3: true }, b.pad).sprintAmt, 1); assert.equal(w({ r2: 1 }, b.pad).sprint, false); assert.equal(w({ l2: 0.9 }, b.pad).finesse, true); assert.equal(w({ l2: 0.9 }, b.pad).slow, false, 'L2 was taken from close control');
  assert.equal(Pads.play(Object.assign({}, none, { square: true }), none, b.pad).shootUp, true, 'letting go of the new button shoots');
});
test('the right stick is reported for free-kick spin, and any fresh press is noticed', () => {
  const none = Pads.read({ id: 'DualSense', mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 18 }, () => ({ pressed: false, value: 0 })) });
  const r = Pads.play(none, Object.assign({}, none, { rx: 0.9, ry: 0.1 })); assert.ok(r.sx > 0.8 && Math.abs(r.sy) < 0.2); assert.equal(Pads.play(none, none).any, false); assert.equal(Pads.play(none, Object.assign({}, none, { triangle: true })).any, true);
  assert.equal(Pads.pressed(none, Object.assign({}, none, { r2: 0.8 })), 'r2'); assert.equal(Pads.pressed(none, Object.assign({}, none, { up: true })), null, 'the d-pad cannot be picked');
});
