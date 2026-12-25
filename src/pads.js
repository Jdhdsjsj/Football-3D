/* Floodlight Cup: controllers, and the DualSense in particular.
   Two ways in. The browser's Gamepad API gives buttons, sticks, analogue triggers and vibration, and works inside a
   framed page. WebHID talks to the DualSense directly for adaptive triggers and the light bar; browsers only allow it
   when the game is the top page (opened as a file, for example), so everything here works without it. */
(function (root) {
'use strict';

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

/* Has whoever embeds this page switched a browser feature off for it? */
function blocked(feature) {
  try { var p = document.permissionsPolicy || document.featurePolicy; return !!(p && p.allowsFeature && !p.allowsFeature(feature)); } catch (e) { return false; }
}

/* ------------------------------------------------------------------ which controller is it? */
function identify(id) {
  id = String(id || '');
  if (/0df2|dualsense edge/i.test(id)) return { kind: 'ds', name: 'DualSense Edge' };
  if (/0ce6|dualsense/i.test(id)) return { kind: 'ds', name: 'DualSense' };
  if (/054c|dualshock|playstation/i.test(id)) return { kind: 'ps', name: 'DualShock 4' };
  if (/xbox|xinput|045e/i.test(id)) return { kind: 'xb', name: 'Xbox controller' };
  return { kind: 'pad', name: 'Controller' };
}

/* Button order in the browser's standard layout, and the order a PlayStation pad reports when the browser does not translate it. */
var STANDARD = ['cross', 'circle', 'square', 'triangle', 'l1', 'r1', 'l2', 'r2', 'create', 'options', 'l3', 'r3', 'up', 'down', 'left', 'right', 'ps', 'touch'];
var RAW_SONY = ['square', 'cross', 'circle', 'triangle', 'l1', 'r1', 'l2', 'r2', 'create', 'options', 'l3', 'r3', 'ps', 'touch'];
var BUTTONS = STANDARD.filter(function (n) { return n !== 'l2' && n !== 'r2'; });

/* One plain snapshot of a controller. Up is positive on both sticks. */
function read(gp) {
  var who = identify(gp.id), order = gp.mapping === 'standard' || who.kind === 'xb' || who.kind === 'pad' ? STANDARD : RAW_SONY, s = { kind: who.kind, name: who.name, l2: 0, r2: 0 }, i;
  BUTTONS.forEach(function (n) { s[n] = false; });
  for (i = 0; i < order.length; i++) {
    var b = gp.buttons[i]; if (!b) continue;
    var value = typeof b === 'object' ? Math.max(b.value || 0, 0) : +b, down = typeof b === 'object' ? !!b.pressed : b > 0.5;
    if (order[i] === 'l2' || order[i] === 'r2') s[order[i]] = value || (down ? 1 : 0); else s[order[i]] = down;
  }
  var a = gp.axes || [];
  s.lx = a[0] || 0; s.ly = -(a[1] || 0); s.rx = a[2] || 0; s.ry = -(a[3] || 0);
  return s;
}

/* Ignore drift near the centre, keep the direction, and let the push set the pace. Any real push at least walks. */
function stick(x, y) {
  var m = Math.sqrt(x * x + y * y), dead = 0.13, full = 0.94;
  if (m < dead) return [0, 0];
  var k = 0.27 + 0.73 * clamp((m - dead) / (full - dead), 0, 1);
  return [x / m * k, y / m * k];
}

/* What the match should do, from the last snapshot and this one. Both phases of play are sent; the match uses the one that applies.
   map says which buttons each action is on (see binds.js); the usual ones if it is left out. */
var USUAL = null;
function isDown(s, n) { return !!s && (n === 'l2' || n === 'r2' ? s[n] > 0.25 : !!s[n]); }
function play(a, b, map) {
  map = map || USUAL || (USUAL = (root.Binds || require('./binds.js')).defaults().pad);
  var list = function (act) { return map[act] || []; };
  var down = function (act) { return list(act).some(function (n) { return isDown(b, n); }); };
  var was = function (act) { return list(act).some(function (n) { return isDown(a, n); }); };
  var hit = function (act) { return list(act).some(function (n) { return isDown(b, n) && !isDown(a, n); }); };
  var dx = (b.right ? 1 : 0) - (b.left ? 1 : 0), dy = (b.up ? 1 : 0) - (b.down ? 1 : 0);
  var mv = dx || dy ? [dx, dy] : stick(b.lx, b.ly), spin = stick(b.rx, b.ry);
  // a trigger says how hard it is pulled; any other button is all or nothing
  var push = 0; list('sprint').forEach(function (n) { push = Math.max(push, n === 'l2' || n === 'r2' ? clamp((b[n] - 0.08) / 0.8, 0, 1) : b[n] ? 1 : 0); });
  var rm = Math.sqrt(b.rx * b.rx + b.ry * b.ry), wasR = a ? Math.sqrt(a.rx * a.rx + a.ry * a.ry) : 0;
  return {
    mx: mv[0], my: mv[1], sx: spin[0], sy: spin[1], sprint: push > 0, sprintAmt: push, slow: down('slow'),
    pass: hit('pass'), driven: hit('driven'), switchP: hit('switch'),
    shootDown: hit('shoot'), tackleDown: hit('tackle'), shootUp: (was('shoot') && !down('shoot')) || (was('tackle') && !down('tackle')),
    through: hit('through'), rush: down('keeper'), lob: hit('lob'), slide: hit('slide'),
    flick: rm > 0.7 && wasR <= 0.7 ? [b.rx / rm, b.ry / rm] : null,      // a skill move with the ball, a change of player without it
    skill: hit('skill'), skip: hit('skip'),
    finesse: down('finesse'), power: down('power'),      // held while the shot charges
    cheer: hit('cheer'), tactic: hit('tactic'), pause: hit('pause'), any: !!pressed(a, b)
  };
}
/* The button that has just gone down, if one has: used to skip a replay and to pick a button for an action. */
var CAN_PICK = ['cross', 'circle', 'square', 'triangle', 'l1', 'r1', 'l2', 'r2', 'l3', 'r3', 'create', 'options', 'touch'];
function pressed(a, b) { for (var i = 0; i < CAN_PICK.length; i++) if (isDown(b, CAN_PICK[i]) && !isDown(a, CAN_PICK[i])) return CAN_PICK[i]; return null; }
/* Has anything on the controller been touched? Used to notice which device the player is holding. */
function busy(s) {
  if (Math.abs(s.lx) > 0.35 || Math.abs(s.ly) > 0.35 || Math.abs(s.rx) > 0.5 || Math.abs(s.ry) > 0.5 || s.l2 > 0.2 || s.r2 > 0.2) return true;
  return BUTTONS.some(function (n) { return s[n]; });
}

/* Vibration through the browser. Resolves quietly where there is none. */
function rumble(gp, strong, weak, ms) {
  try {
    var v = gp && gp.vibrationActuator, p = null;
    if (v && v.playEffect) p = v.playEffect('dual-rumble', { startDelay: 0, duration: ms, strongMagnitude: clamp(strong, 0, 1), weakMagnitude: clamp(weak, 0, 1) });
    else if (gp && gp.hapticActuators && gp.hapticActuators[0] && gp.hapticActuators[0].pulse) p = gp.hapticActuators[0].pulse(clamp(Math.max(strong, weak), 0, 1), ms);
    if (p && p.catch) p.catch(function () {});
    return !!p;
  } catch (e) { return false; }
}
function canRumble(gp) { return !!(gp && ((gp.vibrationActuator && gp.vibrationActuator.playEffect) || (gp.hapticActuators && gp.hapticActuators[0]))); }

/* ------------------------------------------------------------------ DualSense reports */
var CRC = (function () { var t = [], n, c, k; for (n = 0; n < 256; n++) { c = n; for (k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t.push(c >>> 0); } return t; })();
function crc32(bytes) { var c = 0xFFFFFFFF; for (var i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }

/* Trigger effects are 11 bytes: a mode, then its settings. */
function off() { return [0x05, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; }
/* Resistance from `start` (0 released .. 9 pulled right in) onwards; strength 1..8. */
function resist(start, strength) {
  if (!(strength > 0)) return off();
  var zones = 0, force = 0, f = clamp(Math.round(strength), 1, 8) - 1;
  for (var i = clamp(Math.round(start), 0, 9); i < 10; i++) { zones |= 1 << i; force += f * Math.pow(2, 3 * i); }
  return [0x21, zones & 255, zones >> 8, force & 255, Math.floor(force / 256) & 255, Math.floor(force / 65536) & 255, Math.floor(force / 16777216) & 255, 0, 0, 0, 0];
}

/* Everything the game can tell the controller, as one report. o: bt, seq, strong, weak, light [r,g,b], leds, r2, l2. */
function output(o) {
  var c = new Uint8Array(47), i;
  c[0] = 0x0F;                       // use the rumble values and both trigger effects
  c[1] = 0x04 | 0x10;                // use the light bar and player light values
  c[2] = Math.round(clamp(o.weak || 0, 0, 1) * 255); c[3] = Math.round(clamp(o.strong || 0, 0, 1) * 255);
  for (i = 0; i < 11; i++) { c[10 + i] = o.r2[i]; c[21 + i] = o.l2[i]; }
  c[43] = 0x20 | (o.leds & 0x1F);
  for (i = 0; i < 3; i++) c[44 + i] = o.light[i];
  if (o.reset) { c.fill(0); c[38] = 0x02; c[41] = 0x02; }   // on its own, once: stop the controller's start-up light show
  if (!o.bt) return { reportId: 0x02, data: c };
  var d = new Uint8Array(77); d[0] = ((o.seq || 0) & 15) << 4; d[1] = 0x10; d.set(c, 2);
  var sum = crc32([0xA2, 0x31].concat(Array.from(d.subarray(0, 73))));
  d[73] = sum & 255; d[74] = sum >>> 8 & 255; d[75] = sum >>> 16 & 255; d[76] = sum >>> 24;
  return { reportId: 0x31, data: d };
}

/* Read the controller's own report. Over Bluetooth the full report has one extra byte in front. */
function parse(id, v, bt) {
  if (id !== 0x31 && !(id === 0x01 && !bt)) return null;
  var o = id === 0x31 ? 1 : 0, ax = function (i) { return clamp((v.getUint8(o + i) - 127.5) / 127.5, -1, 1); }, b0 = v.getUint8(o + 7), b1 = v.getUint8(o + 8), b2 = v.getUint8(o + 9), hat = b0 & 15;
  return {
    kind: 'ds', name: 'DualSense', lx: ax(0), ly: -ax(1), rx: ax(2), ry: -ax(3), l2: v.getUint8(o + 4) / 255, r2: v.getUint8(o + 5) / 255,
    square: !!(b0 & 16), cross: !!(b0 & 32), circle: !!(b0 & 64), triangle: !!(b0 & 128),
    up: hat === 7 || hat <= 1, right: hat >= 1 && hat <= 3, down: hat >= 3 && hat <= 5, left: hat >= 5 && hat <= 7,
    l1: !!(b1 & 1), r1: !!(b1 & 2), create: !!(b1 & 16), options: !!(b1 & 32), l3: !!(b1 & 64), r3: !!(b1 & 128), ps: !!(b2 & 1), touch: !!(b2 & 2)
  };
}

/* The direct line to a DualSense. */
function Direct() {
  this.dev = null; this.bt = false; this.seq = 0; this.state = null; this.at = 0; this.want = { strong: 0, weak: 0, light: [255, 190, 59], leds: 0x04, r2: off(), l2: off() }; this.sent = ''; this.busy = false; this.stopAt = 0; this.fresh = false;
}
Direct.allowed = function () {
  return typeof navigator !== 'undefined' && !!navigator.hid && !blocked('hid');
};
Direct.prototype.open = function (dev) {
  var self = this;
  return (dev.opened ? Promise.resolve() : dev.open()).then(function () {
    self.bt = dev.collections.some(function (c) { return (c.outputReports || []).some(function (r) { return r.reportId === 0x31; }); });
    self.dev = dev; self.sent = ''; self.fresh = true;
    dev.addEventListener('inputreport', function (e) { var s = parse(e.reportId, e.data, self.bt); if (s) { self.state = s; self.at = Date.now(); } });
    // over Bluetooth, asking for the calibration report switches the controller to its full report
    return self.bt ? dev.receiveFeatureReport(0x05).catch(function () {}) : null;
  }).then(function () { self.push(); return true; });
};
/* Must be called from a click: the browser shows its own list of controllers. */
Direct.prototype.ask = function () {
  var self = this;
  return navigator.hid.requestDevice({ filters: [{ vendorId: 0x054c, productId: 0x0ce6 }, { vendorId: 0x054c, productId: 0x0df2 }] }).then(function (l) { return l.length ? self.open(l[0]) : false; });
};
/* Pick up a controller the player has already allowed on an earlier visit. */
Direct.prototype.resume = function () {
  var self = this;
  return navigator.hid.getDevices().then(function (l) { l = l.filter(function (d) { return d.vendorId === 0x054c && (d.productId === 0x0ce6 || d.productId === 0x0df2); }); return l.length ? self.open(l[0]) : false; });
};
Direct.prototype.set = function (o) { for (var k in o) this.want[k] = o[k]; this.push(); };
Direct.prototype.rumble = function (strong, weak, ms) { this.stopAt = Date.now() + ms; this.set({ strong: strong, weak: weak }); };
Direct.prototype.tick = function () { if (this.stopAt && Date.now() >= this.stopAt) { this.stopAt = 0; this.set({ strong: 0, weak: 0 }); } else this.push(); };
/* Send only what changed, one report at a time. */
Direct.prototype.push = function () {
  var self = this, key = JSON.stringify(this.want); if (!this.dev || this.busy || key === this.sent) return;
  var w = this.want, first = this.fresh, r = output({ bt: this.bt, seq: this.seq++, reset: first, strong: w.strong, weak: w.weak, light: w.light, leds: w.leds, r2: w.r2, l2: w.l2 });
  this.busy = true; this.sent = key;
  this.dev.sendReport(r.reportId, r.data).then(function () { if (first) { self.fresh = false; self.sent = ''; } }, function () { self.sent = ''; }).then(function () { self.busy = false; if (first && !self.fresh) self.push(); });
};
Direct.prototype.close = function () { this.dev = null; this.state = null; };

var api = { identify: identify, read: read, stick: stick, play: play, pressed: pressed, busy: busy, rumble: rumble, canRumble: canRumble, blocked: blocked, BUTTONS: BUTTONS, ds: { output: output, parse: parse, resist: resist, off: off }, Direct: Direct };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.Pads = api;
})(typeof window !== 'undefined' ? window : globalThis);
