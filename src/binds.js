/* Floodlight Cup: which key or controller button does what. Pure data and rules, so it can be tested without a browser.
   An action belongs to one moment of play: with the ball, without it, after a goal, or any time. One key may serve a
   with-the-ball action and a without-the-ball action (pass and switch player), because they can never both apply; it may
   not serve two actions of the same moment, and an any-time action never shares its key. */
(function (root) {
'use strict';

/* id, label, what it does, when it applies, usual keys, usual controller buttons (none: the sticks and d-pad move the player). */
var ACTIONS = [
  { id: 'up', label: 'Up', when: 'any', group: 'Move and aim', key: ['ArrowUp', 'KeyW'] },
  { id: 'down', label: 'Down', when: 'any', group: 'Move and aim', key: ['ArrowDown', 'KeyS'] },
  { id: 'left', label: 'Left', when: 'any', group: 'Move and aim', key: ['ArrowLeft', 'KeyA'] },
  { id: 'right', label: 'Right', when: 'any', group: 'Move and aim', key: ['ArrowRight', 'KeyD'] },
  { id: 'pass', label: 'Pass', when: 'ball', group: 'With the ball', key: ['KeyJ', 'KeyZ', 'Space'], pad: ['cross'] },
  { id: 'shoot', label: 'Shoot', text: 'Hold for power', when: 'ball', group: 'With the ball', key: ['KeyK', 'KeyX'], pad: ['circle'] },
  { id: 'finesse', label: 'Finesse shot', text: 'Curls inside the post', padText: 'Hold while shooting', when: 'ball', group: 'With the ball', key: ['KeyH', 'KeyB'], pad: ['r1'] },
  { id: 'power', label: 'Power shot', text: 'A wind-up, then far harder', padText: 'Hold while shooting', when: 'ball', group: 'With the ball', key: ['KeyY', 'KeyG'], pad: ['l1'] },
  { id: 'driven', label: 'Driven pass', text: 'Hard and flat. On a controller: finesse and pass together', when: 'ball', group: 'With the ball', key: ['KeyN'] },
  { id: 'through', label: 'Through ball', text: 'Into space', when: 'ball', group: 'With the ball', key: ['KeyL', 'KeyC'], pad: ['triangle'] },
  { id: 'lob', label: 'Lob or cross', when: 'ball', group: 'With the ball', key: ['KeyI', 'KeyV'], pad: ['square'] },
  { id: 'skill', label: 'Skill move', text: 'See Skills', when: 'ball', group: 'With the ball', key: ['KeyO', 'KeyF'], pad: ['r3'] },
  { id: 'switch', label: 'Switch player', when: 'noball', group: 'Without the ball', key: ['KeyJ', 'KeyZ', 'Space'], pad: ['cross', 'l1'] },
  { id: 'tackle', label: 'Tackle', when: 'noball', group: 'Without the ball', key: ['KeyK', 'KeyX'], pad: ['circle'] },
  { id: 'slide', label: 'Slide tackle', when: 'noball', group: 'Without the ball', key: ['KeyL', 'KeyC'], pad: ['square'] },
  { id: 'keeper', label: 'Keeper out', text: 'Hold', when: 'noball', group: 'Without the ball', key: ['KeyI', 'KeyV'], pad: ['triangle'] },
  { id: 'sprint', label: 'Sprint', text: 'Free kick: hold and move for spin', padText: 'Press harder to run faster', when: 'any', group: 'Any time', key: ['ShiftLeft', 'ShiftRight'], pad: ['r2'] },
  { id: 'slow', label: 'Close control', text: 'Hold', when: 'any', group: 'Any time', key: ['KeyU'], pad: ['l2'] },
  { id: 'cheer', label: 'Fans sing', when: 'any', group: 'Any time', key: ['KeyT'], pad: ['touch', 'create'] },
  { id: 'tactic', label: 'Change mentality', text: 'Balanced, attacking, all out, park the bus, defensive', padText: 'Steps through the five', when: 'any', group: 'Any time', key: ['KeyE'], pad: ['l3'] },
  { id: 'pause', label: 'Pause', text: 'Esc always pauses', padText: '', when: 'any', group: 'Any time', key: ['KeyP'], pad: ['options'] },
  { id: 'skip', label: 'Play on', text: 'After a goal', when: 'goal', group: 'Any time', key: ['Enter'], pad: ['l1'] }
];
var BY = {}; ACTIONS.forEach(function (a) { BY[a.id] = a; });
var SLOTS = { key: 3, pad: 2 };
var PAD_BUTTONS = ['cross', 'circle', 'square', 'triangle', 'l1', 'r1', 'l2', 'r2', 'l3', 'r3', 'create', 'options', 'touch'];
var NO_KEY = /^(Escape|Tab|F\d+|Meta.*|OS.*|ContextMenu|PrintScreen|CapsLock|NumLock|ScrollLock|Pause|Unidentified|)$/;

function okCode(dev, action, code) {
  if (typeof code !== 'string' || !BY[action]) return false;
  if (dev === 'pad') return !!BY[action].pad && PAD_BUTTONS.indexOf(code) >= 0;
  return dev === 'key' && !NO_KEY.test(code);
}
function defaults() {
  var b = { key: {}, pad: {} };
  ACTIONS.forEach(function (a) { b.key[a.id] = a.key.slice(); if (a.pad) b.pad[a.id] = a.pad.slice(); });
  return b;
}
/* Can these two actions be wanted at the same moment? */
function clash(x, y) { var a = BY[x], c = BY[y]; if (!a || !c || x === y) return false; if (a.when === 'goal' || c.when === 'goal') return a.when === c.when; return a.when === c.when || a.when === 'any' || c.when === 'any'; }
function copy(b) { var o = { key: {}, pad: {} }; ['key', 'pad'].forEach(function (d) { for (var k in b[d]) o[d][k] = b[d][k].slice(); }); return o; }

/* Put a key or button in one slot of an action (code null empties the slot). Gives the new assignments and the actions that lost it;
   nothing at all if that key cannot be used. */
function assign(b, dev, action, slot, code) {
  if (!BY[action] || (dev !== 'key' && dev !== 'pad') || (dev === 'pad' && !BY[action].pad)) return null;
  if (code !== null && !okCode(dev, action, code)) return null;
  var out = copy(b), list = out[dev][action] || (out[dev][action] = []), bumped = [];
  if (code === null) { list.splice(slot, 1); return { binds: out, bumped: bumped }; }
  var had = list.indexOf(code); if (had >= 0) list.splice(had, 1);
  if (slot >= list.length) list.push(code); else list[slot] = code;
  if (list.length > SLOTS[dev]) list.length = SLOTS[dev];
  ACTIONS.forEach(function (a) {
    var l = out[dev][a.id], i = l ? l.indexOf(code) : -1;
    if (i >= 0 && clash(action, a.id)) { l.splice(i, 1); bumped.push(a.id); }
  });
  return { binds: out, bumped: bumped };
}
/* Saved assignments, made safe. */
function merge(saved) {
  var b = defaults();
  ['key', 'pad'].forEach(function (d) {
    var s = saved && saved[d]; if (!s || typeof s !== 'object') return;
    ACTIONS.forEach(function (a) {
      if (!Array.isArray(s[a.id]) || (d === 'pad' && !a.pad)) return;
      var l = []; s[a.id].forEach(function (c) { if (okCode(d, a.id, c) && l.indexOf(c) < 0 && l.length < SLOTS[d]) l.push(c); });
      b[d][a.id] = l;
    });
  });
  return b;
}
function same(a, b, dev) { return ACTIONS.every(function (x) { return (a[dev][x.id] || []).join() === (b[dev][x.id] || []).join(); }); }
/* For one device: key or button -> the actions it sets off. */
function index(map) { var ix = {}; for (var a in map) map[a].forEach(function (c) { (ix[c] = ix[c] || []).push(a); }); return ix; }

var NAMES = { ArrowUp: '\u2191', ArrowDown: '\u2193', ArrowLeft: '\u2190', ArrowRight: '\u2192', Space: 'Space', Enter: 'Enter', Backspace: 'Backspace', Semicolon: ';', Comma: ',', Period: '.', Slash: '/', Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\', Minus: '-', Equal: '=', Backquote: '`', NumpadEnter: 'Num Enter', IntlBackslash: '\\', Delete: 'Del', Insert: 'Ins', PageUp: 'PgUp', PageDown: 'PgDn', Home: 'Home', End: 'End' };
/* What is printed on the key. */
function label(code) {
  if (NAMES[code]) return NAMES[code];
  var m = /^Key([A-Z])$/.exec(code); if (m) return m[1];
  m = /^Digit(\d)$/.exec(code); if (m) return m[1];
  m = /^Numpad(.+)$/.exec(code); if (m) return 'Num ' + m[1];
  m = /^(Shift|Control|Alt)(Left|Right)$/.exec(code); if (m) return m[2] + ' ' + (m[1] === 'Control' ? 'Ctrl' : m[1]);      // the two Shift keys can be given different jobs
  return code;
}

var api = { ACTIONS: ACTIONS, SLOTS: SLOTS, PAD_BUTTONS: PAD_BUTTONS, defaults: defaults, clash: clash, assign: assign, merge: merge, same: same, index: index, label: label, action: function (id) { return BY[id]; } };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.Binds = api;
})(typeof window !== 'undefined' ? window : globalThis);
