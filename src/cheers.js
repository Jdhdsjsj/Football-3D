/* Floodlight Cup: the crowd's voice.
   Every team has a cheer written for this game. There are no recordings here and no real fan songs: words become
   syllables, syllables become notes on a grid, and a few dozen slightly different voices sing them through a small
   model of the human vocal tract, with clapping, a drum and the echo of a stadium.
   This is one plain function so that the page can also hand it to a Web Worker as text. */
function CheerFactory(root) {
'use strict';
var RATE = 24000, HOP = 96, FRAME = HOP / RATE;   // the vocal tract is updated every 4 ms

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function makeRng(a) {
  return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

/* ------------------------------------------------------------------ sounds
   Vowels: the first four resonances (Hz) of an adult shouting, and a gain that evens out their loudness. */
var VOW = {
  a: [790, 1300, 2600, 3500, 1.0], e: [560, 1850, 2600, 3550, 1.15], i: [330, 2250, 2950, 3650, 1.75], 'ı': [410, 1450, 2450, 3450, 1.5],
  o: [540, 930, 2500, 3400, 1.1], 'ö': [490, 1480, 2350, 3400, 1.3], u: [360, 820, 2400, 3350, 1.6], 'ü': [330, 1720, 2250, 3350, 1.7],
  'ə': [560, 1400, 2500, 3450, 1.15], 'æ': [720, 1700, 2500, 3500, 1.0], 'å': [640, 990, 2550, 3450, 1.0]
};
/* Consonants. k: s stop, f hiss, n nasal, l liquid, g glide, h breath, - silent. d: seconds. f: where the mouth resonates.
   v: how much voice. z: [centre Hz, width Hz, level] of the hiss or burst. */
var CON = {
  p: { k: 's', d: 0.075, f: [380, 850, 2300], v: 0, z: [1100, 1400, 0.55] }, b: { k: 's', d: 0.06, f: [320, 850, 2300], v: 0.2, z: [900, 1100, 0.25] },
  t: { k: 's', d: 0.075, f: [380, 1750, 2700], v: 0, z: [4300, 2600, 0.7] }, d: { k: 's', d: 0.055, f: [320, 1750, 2700], v: 0.2, z: [3700, 2400, 0.3] },
  k: { k: 's', d: 0.085, f: [380, 1900, 2450], v: 0, z: [2200, 1400, 0.85] }, g: { k: 's', d: 0.06, f: [320, 1850, 2400], v: 0.2, z: [1900, 1200, 0.4] },
  'ç': { k: 'a', d: 0.1, f: [350, 1900, 2600], v: 0, z: [3400, 1800, 0.8] }, c: { k: 'a', d: 0.085, f: [320, 1900, 2600], v: 0.2, z: [3200, 1700, 0.45] },
  f: { k: 'f', d: 0.09, f: [380, 1100, 2300], v: 0, z: [6200, 6000, 0.3] }, v: { k: 'f', d: 0.06, f: [340, 1100, 2300], v: 0.4, z: [5200, 5000, 0.1] },
  s: { k: 'f', d: 0.1, f: [380, 1700, 2600], v: 0, z: [7000, 2600, 0.8] }, z: { k: 'f', d: 0.075, f: [320, 1700, 2600], v: 0.35, z: [6600, 2600, 0.4] },
  'ş': { k: 'f', d: 0.1, f: [380, 1850, 2500], v: 0, z: [3300, 1700, 0.9] }, j: { k: 'f', d: 0.075, f: [320, 1850, 2500], v: 0.35, z: [3100, 1700, 0.45] },
  h: { k: 'h', d: 0.06, v: 0 },
  m: { k: 'n', d: 0.07, f: [280, 1000, 2200], v: 0.5 }, n: { k: 'n', d: 0.065, f: [290, 1550, 2500], v: 0.5 },
  l: { k: 'l', d: 0.06, f: [390, 1250, 2700], v: 0.7 }, r: { k: 'l', d: 0.055, f: [440, 1350, 1850], v: 0.6, trill: 1 },
  y: { k: 'g', d: 0.055, f: [330, 2150, 2850], v: 0.75 }, w: { k: 'g', d: 0.06, f: [350, 780, 2300], v: 0.75 }, 'ğ': { k: '-', d: 0 }
};
function isVowel(c) { return VOW.hasOwnProperty(c); }
function isConsonant(c) { return CON.hasOwnProperty(c); }

/* ------------------------------------------------------------------ text to syllables
   Typed cheers are read the way Turkish is spelled: one letter, one sound. */
var ACCENT = { 'á': 'a', 'à': 'a', 'â': 'a', 'ã': 'a', 'ä': 'e', 'å': 'o', 'é': 'e', 'è': 'e', 'ê': 'e', 'ë': 'e', 'í': 'i', 'ì': 'i', 'î': 'i', 'ï': 'i', 'ó': 'o', 'ò': 'o', 'ô': 'o', 'õ': 'o', 'ō': 'o',
  'ú': 'u', 'ù': 'u', 'û': 'u', 'ø': 'ö', 'œ': 'ö', 'æ': 'e', 'ñ': 'ny', 'ß': 's', 'č': 'ç', 'ć': 'ç', 'š': 'ş', 'ž': 'j', 'đ': 'c', 'ł': 'l', 'x': 'ks', 'q': 'k' };
var DIGITS = ['sı-fır', 'bir', 'i-ki', 'üç', 'dört', 'beş', 'al-tı', 'ye-di', 'se-kiz', 'do-kuz'];
var CLUSTER = /^[bcçdfgkpt][rl]$/;

function syllables(word) {
  var L = word.split(''), at = [], i, out = [];
  for (i = 0; i < L.length; i++) if (isVowel(L[i])) at.push(i);
  var from = 0;
  for (i = 0; i < at.length; i++) {
    var next = at[i + 1], cut = L.length;
    if (next !== undefined) {
      var gap = next - at[i] - 1;
      cut = gap === 0 ? next : gap === 1 ? next - 1 : (gap > 2 && CLUSTER.test(L[next - 2] + L[next - 1])) ? next - 2 : next - 1;
    }
    out.push(L.slice(from, cut).join('')); from = cut;
  }
  return out;
}

/* Text to phrases, each a list of words, each a list of syllables. */
function words(text, lang) {
  var tr = lang === 'tr', s = String(text || '');
  s = (tr ? s.toLocaleLowerCase('tr') : s.toLowerCase()).normalize('NFC');
  var phrases = [];
  s.split(/[,;:.!?¡¿|\/\n–—]+/).forEach(function (part) {
    var ph = [];
    part.replace(/['’`]/g, '').split(/[^0-9a-zà-ÿœğışžčćđłō]+/).forEach(function (tok) {
      (tok.match(/[0-9]|[^0-9]+/g) || []).forEach(function (bit) {
        if (/[0-9]/.test(bit)) { ph.push(DIGITS[+bit].split('-')); return; }
        if (!tr) bit = bit.replace(/ch/g, 'ç').replace(/sh/g, 'ş').replace(/th/g, 't').replace(/ph/g, 'f').replace(/ck/g, 'k').replace(/c(?=[eiy])/g, 's').replace(/c/g, 'k').replace(/ç/g, 'ç');
        var w = bit.split('').map(function (c) { return ACCENT[c] || c; }).join('').split('').filter(function (c) { return isVowel(c) || isConsonant(c); }).join('');
        if (!w) return;
        if (w.split('').some(isVowel)) ph.push(syllables(w));
        else w.split('').forEach(function (c) { if (c !== 'ğ') ph.push([c + 'e']); });   // initials: GS is "ge, se"
      });
    });
    if (ph.length) phrases.push(ph);
  });
  return phrases;
}

function count(ph) { return ph.reduce(function (n, w) { return n + w.length; }, 0); }

/* The two phrases that are sung. One short phrase is sung twice; a long one is split at the word nearest its middle. */
function phrases(def) {
  var p = def.say ? def.say.split(',').map(function (ph) { return ph.trim().split(/\s+/).map(function (w) { return w.split('-'); }); }) : words(def.text, def.lang);
  if (!p.length) return [];
  if (p.length > 2) {
    var best = 1, bd = 1e9, total = p.reduce(function (n, q) { return n + count(q); }, 0), run = 0;
    for (var i = 0; i < p.length - 1; i++) { run += count(p[i]); if (Math.abs(run - total / 2) < bd) { bd = Math.abs(run - total / 2); best = i + 1; } }
    p = [[].concat.apply([], p.slice(0, best)), [].concat.apply([], p.slice(best))];
  } else if (p.length === 1) {
    var one = p[0], n = count(one);
    if (n > 8 && one.length > 1) {
      var acc = 0, cut = 1, d = 1e9;
      for (var k = 0; k < one.length - 1; k++) { acc += one[k].length; if (Math.abs(acc - n / 2) < d) { d = Math.abs(acc - n / 2); cut = k + 1; } }
      p = [one.slice(0, cut), one.slice(cut)];
    } else p = [one, one];
  }
  return p.map(function (ph) { while (count(ph) > 16 && ph.length > 1) ph = ph.slice(0, -1); return ph; });
}

/* ------------------------------------------------------------------ tunes
   Short chant shapes in semitones from the team's note. The first phrase asks, the second answers and comes home. */
var UP = [[0, 0, 3, 3, 5], [0, 3, 3, 5, 5], [5, 5, 3, 3, 5], [0, 0, 0, 5, 5], [3, 3, 0, 3, 5], [0, 5, 5, 3, 5], [7, 5, 5, 3, 5], [0, 2, 3, 2, 5], [5, 3, 0, 3, 5]];
var DOWN = [[5, 5, 3, 3, 0], [3, 3, 2, 0, 0], [5, 3, 3, 0, 0], [7, 5, 3, 3, 0], [3, 5, 3, 0, 0], [0, 3, 3, -2, 0], [5, 5, 0, 0, 0]];
var CLAPS = ['x.x.xxx.', 'xx.xx.x.', 'x..x..x.', 'x.x.x.x.', 'xxx.xxx.', 'xx.x.xx.', 'x..xx.x.', 'x.xxx.x.'];
var DRUMS = ['D..D..D.', 'D...D...', 'D.D.D.D.', 'D..DD...', 'D.D..DD.'];

/* A team's cheer: its own words, or the ones the player typed, always to the team's own tune. */
function forTeam(team, custom) {
  var i = team.index || 0, def = {
    text: team.cheer[0], say: team.cheer[1] || '', lang: team.lang || '',
    bpm: 110 + (i * 7) % 19, key: 185 * Math.pow(2, ((i * 5) % 7) / 12),
    up: UP[(i * 4 + 1) % UP.length], down: DOWN[(i * 3 + 2) % DOWN.length], claps: CLAPS[(i * 3) % CLAPS.length], drum: DRUMS[(i * 2) % DRUMS.length]
  };
  var typed = String(custom || '').trim();
  if (typed && words(typed, def.lang).length) { def.text = typed; def.say = ''; def.custom = true; }
  return def;
}

/* Hold the end of the phrase, then the ends of words, until the bar is full. */
function holds(ends, bar) {
  var n = ends.length, d = [], extra = bar - n, i;
  for (i = 0; i < n; i++) d.push(1);
  function give(k, max) { while (extra > 0 && d[k] < max) { d[k]++; extra--; } }
  give(n - 1, 2);
  for (i = n - 2; i >= 0; i--) if (ends[i]) give(i, 2);
  give(n - 1, 3);
  for (i = n - 2; i >= 0; i--) give(i, 2);
  give(n - 1, 4);
  return d;
}

/* When every syllable, clap and drum beat happens, in seconds. */
function score(def) {
  var slot = 30 / def.bpm, notes = [], claps = [], drums = [], at = 0, i;
  phrases(def).forEach(function (ph, k) {
    var syl = [], ends = [], pos = 0;
    ph.forEach(function (w) { w.forEach(function (s, j) { syl.push(s); ends.push(j === w.length - 1); }); });
    var n = syl.length, bar = n <= 8 ? 8 : 16, d = holds(ends, bar), shape = k ? def.down : def.up;
    for (var j = 0; j < n; j++) {
      notes.push({ syl: syl[j], t: (at + pos) * slot, d: d[j] * slot, semi: shape[Math.round(j * (shape.length - 1) / Math.max(1, n - 1))], phrase: k, end: ends[j], last: j === n - 1 });
      pos += d[j];
    }
    at += bar;
  });
  for (i = 0; i < 8; i++) if (def.claps.charAt(i) === 'x') claps.push((at + i) * slot);
  at += 8;
  for (i = 0; i < at; i++) if (def.drum.charAt(i % 8) === 'D') drums.push(i * slot);
  return { bpm: def.bpm, slot: slot, notes: notes, claps: claps, drums: drums, length: at * slot };
}

/* ------------------------------------------------------------------ from notes to a moving mouth
   A track holds, every 4 ms: four resonances, voice, breath and hiss levels, the hiss filter and the pitch. */
function newTrack(sec) {
  var n = Math.ceil(sec / FRAME) + 2, t = { n: n }, names = ['f1', 'f2', 'f3', 'f4', 'av', 'ah', 'af', 'zf', 'zb', 'semi'];
  names.forEach(function (k) { t[k] = new Float32Array(n); });
  t.f1.fill(560); t.f2.fill(1400); t.f3.fill(2500); t.f4.fill(3450); t.zf.fill(4000); t.zb.fill(2000);
  return t;
}
function smooth(a, w) {     // moving average, run twice: soft corners without overshoot
  var n = a.length, out = new Float32Array(n), h = w >> 1;
  for (var pass = 0; pass < 2; pass++) {
    var sum = 0, i; for (i = -h; i <= h; i++) sum += a[clamp(i, 0, n - 1)];
    for (i = 0; i < n; i++) { out[i] = sum / (2 * h + 1); sum += a[Math.min(n - 1, i + h + 1)] - a[Math.max(0, i - h)]; }
    a.set(out);
  }
  return a;
}

function mouth(sc, lead) {
  var N = sc.notes, tr = newTrack(sc.length + lead + 0.4), segs = [], i, j;
  function split(s) { var v = 0; while (v < s.length && !isVowel(s.charAt(v))) v++; return { on: s.slice(0, v).split(''), v: s.charAt(v), off: s.slice(v + 1).split('') }; }
  var parts = N.map(function (q) { return split(q.syl); });
  function dur(list) { return list.reduce(function (d, c) { return d + CON[c].d; }, 0); }
  for (i = 0; i < N.length; i++) {
    // the vowel lands on the beat, so its opening consonants are sung just before it
    var p = parts[i], start = N[i].t + lead, stop = N[i].last ? start + N[i].d * 0.84 : N[i + 1].t + lead - dur(parts[i + 1].on);
    var on = dur(p.on), off = dur(p.off), room = Math.max(0.05, stop - start), sq = Math.min(1, room * 0.5 / (off || 1)), t = start - on;
    if (i === 0 || N[i - 1].last) t = Math.max(0, t);
    for (j = 0; j < p.on.length; j++) { segs.push({ c: p.on[j], t0: t, t1: t + CON[p.on[j]].d, next: p.v, note: i }); t += CON[p.on[j]].d; }
    var vEnd = stop - off * sq;
    segs.push({ v: p.v, t0: start, t1: vEnd, note: i }); t = vEnd;
    for (j = 0; j < p.off.length; j++) { segs.push({ c: p.off[j], t0: t, t1: t + CON[p.off[j]].d * sq, prev: p.v, note: i, coda: 1 }); t += CON[p.off[j]].d * sq; }
  }
  segs.forEach(function (s) {
    var a = clamp(Math.round(s.t0 / FRAME), 0, tr.n - 1), b = clamp(Math.round(s.t1 / FRAME), a, tr.n), q = N[s.note], k, len = Math.max(1, b - a), F, c;
    if (s.v) {
      F = VOW[s.v];
      for (k = a; k < b; k++) {
        var u = (k - a) / len; tr.f1[k] = F[0]; tr.f2[k] = F[1]; tr.f3[k] = F[2]; tr.f4[k] = F[3];
        tr.av[k] = F[4] * (q.end ? 1.12 : 0.95) * (1 - 0.18 * u); tr.ah[k] = 0.05; tr.semi[k] = q.semi;
      }
      return;
    }
    c = CON[s.c]; F = c.f || VOW[s.next || s.prev];
    for (k = a; k < b; k++) {
      tr.f1[k] = F[0]; tr.f2[k] = F[1]; tr.f3[k] = F[2]; tr.f4[k] = 3450; tr.semi[k] = q.semi;
      var left = (b - k) * FRAME, w = (k - a) / len;
      if (c.z) { tr.zf[k] = c.z[0]; tr.zb[k] = c.z[1]; }
      if (c.k === 's') { tr.av[k] = c.v; tr.af[k] = left <= 0.016 ? c.z[2] : 0; tr.ah[k] = !c.v && left <= 0.012 && !s.coda ? 0.35 : 0; }
      else if (c.k === 'a') { tr.av[k] = c.v; tr.af[k] = w > 0.4 ? c.z[2] : 0; }
      else if (c.k === 'f') { tr.av[k] = c.v; tr.af[k] = c.z[2] * Math.min(1, 4 * w + 0.3); }
      else if (c.k === 'h') tr.ah[k] = 0.5;
      else tr.av[k] = c.v * (c.trill && !s.coda ? 0.75 + 0.35 * Math.cos((k - a) * FRAME * 2 * Math.PI * 27) : 1);
    }
  });
  smooth(tr.f1, 9); smooth(tr.f2, 11); smooth(tr.f3, 11); smooth(tr.f4, 11); smooth(tr.av, 5); smooth(tr.ah, 5); smooth(tr.af, 3); smooth(tr.semi, 9);
  return tr;
}

/* ------------------------------------------------------------------ many voices */
function gaussFrom(rng) { return function () { var u = 0; while (!u) u = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283185307 * rng()); }; }

/* Sing one track with a stand full of different people. o: voices, breath voices, spread (s), detune (semitones), key (Hz), fall.
   Every voice has its own throat (longer or shorter), its own roughness, brightness and way with consonants, starts a
   little early or late and drifts in pitch: a crowd shouts, it does not sing with vibrato.
   scatter: each voice is somewhere else in the track and goes round it at its own pace (a murmur); extra: frames to run on past the end. */
function sing(tr, o, rng) {
  var frames = tr.n + (o.extra || 0), len = frames * HOP, L = new Float32Array(len), R = new Float32Array(len), gauss = gaussFrom(rng), total = o.voices + o.breathers, lcg = (rng() * 4294967296) >>> 0;
  var PI = Math.PI, T = 1 / RATE;
  for (var v = 0; v < total; v++) {
    var whisper = v >= o.voices, kind = rng(), oct = o.free ? 0 : kind < 0.05 ? -12 : kind > 0.92 ? 12 : 0, high = oct === 12;
    var near = !whisper && !o.free && v < (o.near || 0);      // one of the few standing right by the microphone
    var fs = (high ? 1.16 : 1) * (0.9 + rng() * 0.2), off = clamp(gauss() * o.spread * (near ? 1.6 : 1), -0.075, 0.11) + (o.late ? rng() * o.late : 0) + 0.08;
    var pace = o.scatter ? 0.8 + rng() * 0.45 : 1, at0 = o.scatter ? rng() * tr.n : 0;
    var det = gauss() * o.detune, dA = 0.12 + rng() * 0.22, dW = 0.5 + rng() * 0.8, dP = rng() * 6.28, vW = 5 + rng() * 1.2, vA = 0.01 + rng() * 0.05;
    var wA = 0.002 + rng() * 0.004, wW = 4 + rng() * 5, wP = rng() * 6.28, breath = whisper ? 1 : 0.05 + rng() * 0.14, rough = 0.008 + rng() * rng() * 0.06, fall = o.fall * (0.4 + rng());
    var shimA = 0.03 + rng() * 0.12, shim = 1, soft = rng() * 0.45, bright = 1.9 + rng() * 2.5, crisp = 0.35 + rng() * 0.65, swW = 1.5 + rng() * 3, swP = rng() * 6.28;
    var gain = (whisper ? 0.8 : 0.55 + rng() * 0.6) * (high ? 0.7 : 1) * (near ? 1.7 : 1), pan = rng(), gl = gain * Math.cos(pan * PI / 2), gr = gain * Math.sin(pan * PI / 2);
    var y11 = 0, y12 = 0, y21 = 0, y22 = 0, y31 = 0, y32 = 0, y41 = 0, y42 = 0, y51 = 0, y52 = 0, h1 = 0, h2 = 0, x1 = 0, x2 = 0, ph = rng(), prev = 0, jit = 1;
    var C5 = -Math.exp(-2 * PI * 420 * T), B5 = 2 * Math.exp(-PI * 420 * T) * Math.cos(2 * PI * 4500 * fs * T), A5 = 1 - B5 - C5;
    for (var k = 0; k < frames; k++) {
      var time = k * FRAME, q = (time * pace - off - wA * Math.sin(wW * time + wP)) / FRAME + at0;
      if (o.scatter) { q %= tr.n; if (q < 0) q += tr.n; } else if (q < 0 || q >= tr.n - 1.01) continue;
      var i0 = q | 0, fr = q - i0, i1 = o.scatter ? (i0 + 1) % tr.n : i0 + 1, swell = 1 + 0.22 * Math.sin(swW * time + swP);
      var av = whisper ? 0 : (tr.av[i0] + (tr.av[i1] - tr.av[i0]) * fr) * swell, ah = (tr.ah[i0] + (tr.ah[i1] - tr.ah[i0]) * fr), af = (tr.af[i0] + (tr.af[i1] - tr.af[i0]) * fr) * crisp;
      var noiseIn = (whisper ? tr.av[i0] * 0.5 : av * breath) + ah;
      if (av < 0.002 && noiseIn < 0.002 && af < 0.002 && Math.abs(y41) < 1e-4) continue;
      var F1 = (tr.f1[i0] + (tr.f1[i1] - tr.f1[i0]) * fr) * fs, F2 = (tr.f2[i0] + (tr.f2[i1] - tr.f2[i0]) * fr) * fs, F3 = (tr.f3[i0] + (tr.f3[i1] - tr.f3[i0]) * fr) * fs, F4 = tr.f4[i0] * fs;
      var c1 = -Math.exp(-2 * PI * 100 * T), b1 = 2 * Math.exp(-PI * 100 * T) * Math.cos(2 * PI * F1 * T), a1 = 1 - b1 - c1;
      var c2 = -Math.exp(-2 * PI * 100 * T), b2 = 2 * Math.exp(-PI * 100 * T) * Math.cos(2 * PI * F2 * T), a2 = 1 - b2 - c2;
      var c3 = -Math.exp(-2 * PI * 180 * T), b3 = 2 * Math.exp(-PI * 180 * T) * Math.cos(2 * PI * F3 * T), a3 = 1 - b3 - c3;
      var c4 = -Math.exp(-2 * PI * 260 * T), b4 = 2 * Math.exp(-PI * 260 * T) * Math.cos(2 * PI * F4 * T), a4 = 1 - b4 - c4;
      var w0 = 2 * PI * Math.min(tr.zf[i0], 10500) * T, bw = Math.min(tr.zb[i0], 8000), al = Math.sin(w0) * Math.sinh(Math.min(2, bw / tr.zf[i0] * 0.5)), nb = al / (1 + al), na1 = -2 * Math.cos(w0) / (1 + al), na2 = (1 - al) / (1 + al);
      // a shout scoops up into each note and sags at the end of the line
      var semi = tr.semi[i0] + oct + det + dA * Math.sin(dW * time + dP) + vA * Math.sin(vW * 6.283 * time + dP) - 1.6 * clamp(1 - av * 1.1, 0, 1) - (o.glide ? o.glide(q * FRAME) * fall : 0);
      var inc = o.key * Math.pow(2, semi / 12) * T, base = k * HOP;
      for (var n = 0; n < HOP; n++) {
        lcg = (Math.imul(lcg, 1664525) + 1013904223) >>> 0;
        var noise = lcg / 2147483648 - 1, dp = inc * jit; ph += dp;
        if (ph >= 1) { ph -= 1; jit = 1 + rough * noise * 2; lcg = (Math.imul(lcg, 1664525) + 1013904223) >>> 0; shim = 1 + shimA * (lcg / 2147483648 - 1); }      // no two cycles of a real voice are alike
        var saw = 1 - 2 * ph;     // the snap of the vocal folds closing, with its corner rounded off to avoid aliasing
        if (ph < dp) { var e = ph / dp; saw += e + e - e * e - 1; } else if (ph > 1 - dp) { var g = (ph - 1) / dp; saw += g * g + g + g + 1; }
        // a softer voice has less buzz in it; breath comes through while the folds are open
        var x = av * shim * (saw * (1 - soft) + soft * 1.3 * Math.sin(6.283185307 * ph)) + noiseIn * noise * (ph < 0.6 ? 0.85 : 0.4);
        var y = a1 * x + b1 * y11 + c1 * y12; y12 = y11; y11 = y;
        y = a2 * y + b2 * y21 + c2 * y22; y22 = y21; y21 = y;
        y = a3 * y + b3 * y31 + c3 * y32; y32 = y31; y31 = y;
        y = a4 * y + b4 * y41 + c4 * y42; y42 = y41; y41 = y;
        y = A5 * y + B5 * y51 + C5 * y52; y52 = y51; y51 = y;
        if (af > 0.002) { var hz = nb * (noise - x2) - na1 * h1 - na2 * h2; h2 = h1; h1 = hz; y += hz * af * 2.1; }
        x2 = x1; x1 = noise;
        // shouting is brighter than talking
        var out = y + bright * (y - prev); prev += 0.27 * (y - prev);
        L[base + n] += out * gl; R[base + n] += out * gr;
      }
    }
  }
  return [L, R];
}

/* Turn a few dozen voices into a few hundred: scattered, slightly later copies, as from further along the stand. */
function multiply(ch, rng, taps, reach) {
  var L = ch[0], R = ch[1], n = L.length, fl = new Float32Array(n), fr = new Float32Array(n), j, i;
  for (j = 0; j < taps; j++) {
    var d = Math.floor((0.006 + rng() * reach) * RATE), g = (rng() < 0.5 ? -1 : 1) * (1 - 0.5 * j / taps), a = j & 1 ? R : L, b = j & 1 ? L : R;
    for (i = d; i < n; i++) { fl[i] += a[i - d] * g; fr[i] += b[i - d] * g; }
  }
  var k = 0.5 / Math.sqrt(taps), pl = 0, pr = 0;
  for (i = 0; i < n; i++) { pl += 0.55 * (fl[i] - pl); pr += 0.55 * (fr[i] - pr); L[i] = L[i] * 0.8 + pl * k * 0.7; R[i] = R[i] * 0.8 + pr * k * 0.7; }
}

/* The bowl of the stadium: late, soft echoes. */
function stadium(ch, wet, tail) {
  var n = ch[0].length + Math.floor(tail * RATE), res = [new Float32Array(n), new Float32Array(n)];
  for (var c = 0; c < 2; c++) {
    var dry = ch[c], out = res[c], times = c ? [0.0563, 0.0647, 0.0731, 0.0859, 0.1013, 0.1171] : [0.0531, 0.0613, 0.0757, 0.0883, 0.0971, 0.1129], i, j;
    for (j = 0; j < 6; j++) {
      var d = Math.floor(times[j] * RATE), g = Math.pow(10, -3 * times[j] / 1.5), buf = new Float32Array(d), p = 0, lp = 0;
      for (i = 0; i < n; i++) { var o = buf[p]; lp += 0.42 * (o - lp); buf[p] = (i < dry.length ? dry[i] : 0) + lp * g; if (++p >= d) p = 0; out[i] += o * wet / 6; }
    }
    for (i = 0; i < dry.length; i++) out[i] += dry[i];
  }
  return res;
}

/* Forty pairs of hands that never land together. */
function clapsInto(ch, times, rng, level, hands) {
  var grains = [], i, j, n = Math.floor(0.045 * RATE), gauss = gaussFrom(rng);
  for (j = 0; j < 9; j++) {
    var g = new Float32Array(n), f = 1000 + rng() * 1500, w = 2 * Math.PI * f / RATE, al = Math.sin(w) / 1.7, b = al / (1 + al), a1 = -2 * Math.cos(w) / (1 + al), a2 = (1 - al) / (1 + al), x1 = 0, x2 = 0, y1 = 0, y2 = 0, tau = 0.004 + rng() * 0.006;
    for (i = 0; i < n; i++) { var x = (rng() * 2 - 1) * Math.exp(-i / RATE / tau), y = b * (x - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; g[i] = y; }
    grains.push(g);
  }
  times.forEach(function (t) {
    for (j = 0; j < (hands || 42); j++) {
      var g = grains[Math.floor(rng() * grains.length)], at = Math.floor((t + clamp(gauss() * 0.011, -0.03, 0.035) + 0.004) * RATE), a = level * (0.35 + rng() * 0.65), p = rng(), l = a * Math.cos(p * 1.571), r = a * Math.sin(p * 1.571);
      if (at < 0) at = 0;
      for (i = 0; i < n && at + i < ch[0].length; i++) { ch[0][at + i] += g[i] * l; ch[1][at + i] += g[i] * r; }
    }
  });
}

function drumsInto(ch, times, rng, level) {
  var n = Math.floor(0.42 * RATE);
  times.forEach(function (t, k) {
    var at = Math.floor(t * RATE), a = level * (k % 2 ? 0.8 : 1) * (0.92 + rng() * 0.16), p1 = 0, p2 = 0, p3 = 0, lp = 0;
    for (var i = 0; i < n && at + i < ch[0].length; i++) {
      var s = i / RATE, f = 62 + 58 * Math.exp(-s / 0.028);
      p1 += f / RATE; p2 += f * 1.59 / RATE; p3 += f * 2.3 / RATE; lp += 0.12 * ((rng() * 2 - 1) - lp);
      // the skin, its overtones (so that small speakers carry it) and the beater
      var y = Math.sin(6.2832 * p1) * Math.exp(-s / 0.16) + 0.55 * Math.sin(6.2832 * p2) * Math.exp(-s / 0.075) + 0.35 * Math.sin(6.2832 * p3) * Math.exp(-s / 0.05) + 1.6 * lp * Math.exp(-s / 0.012);
      ch[0][at + i] += y * a; ch[1][at + i] += y * a;
    }
  });
}

/* Thousands of people breathing, hissing and shouting out of tune: noise that swells with the singing.
   Also lifts the top end, because shouting is far brighter than talking. */
function air(ch, rng, amount) {
  var lcg = (rng() * 4294967296) >>> 0;
  for (var c = 0; c < 2; c++) {
    var a = ch[c], e = 0, l1 = 0, l2 = 0, l3 = 0, sh = 0;
    for (var i = 0; i < a.length; i++) {
      var x = a[i]; e += 0.0035 * (Math.abs(x) - e);
      lcg = (Math.imul(lcg, 1664525) + 1013904223) >>> 0;
      var n = lcg / 2147483648 - 1; l1 += 0.3 * (n - l1); l2 += 0.62 * ((n - l1) - l2); l3 += 0.09 * (n - l3);
      sh += 0.42 * (x - sh);
      a[i] = x + 1.3 * (x - sh) + e * amount * (l2 + 1.1 * l3);
    }
  }
}

/* Even out the level and round off the peaks, like a crowd heard through a broadcast microphone. */
function finish(ch, target, loop) {
  var sum = 0, n = ch[0].length, i, c;
  for (c = 0; c < 2; c++) for (i = 0; i < n; i++) sum += ch[c][i] * ch[c][i];
  var g = target / Math.sqrt(sum / (2 * n) + 1e-12), peak = 0;
  for (c = 0; c < 2; c++) { var a = ch[c], dc = 0; for (i = 0; i < n; i++) { var x = a[i] * g; dc += 0.004 * (x - dc); a[i] = Math.tanh((x - dc) * 1.1) / 1.1; var p = Math.abs(a[i]); if (p > peak) peak = p; } }
  if (peak > 0.95) for (c = 0; c < 2; c++) for (i = 0; i < n; i++) ch[c][i] *= 0.95 / peak;
  var fade = loop ? 0 : Math.floor(0.25 * RATE); for (c = 0; c < 2; c++) for (i = 0; i < fade; i++) ch[c][n - 1 - i] *= i / fade;
  return ch;
}
function rmsOf(a) { var s = 0, k = 0; for (var i = 0; i < a.length; i += 3) if (Math.abs(a[i]) > 1e-4) { s += a[i] * a[i]; k++; } return Math.sqrt(s / Math.max(1, k)); }

var LEAD = 0.0;
/* One round of a cheer: words, answer, clapping. A different `take` is a slightly different crowd. */
function render(def, take) {
  var sc = score(def), rng = makeRng((hash(def.text + def.bpm) + (take || 1) * 7919) >>> 0), tr = mouth(sc, LEAD);
  var ch = sing(tr, { voices: 46, breathers: 6, near: 3, spread: 0.03, detune: 0.7, key: def.key, fall: 0 }, rng);
  // voices are sung 80 ms late to leave room for early starters: pull them back on to the beat
  var shift = Math.floor(0.08 * RATE); for (var c = 0; c < 2; c++) { ch[c].copyWithin(0, shift); ch[c].fill(0, ch[c].length - shift); }
  multiply(ch, rng, 4, 0.09); air(ch, rng, 0.5);
  var lvl = rmsOf(ch[0]);
  clapsInto(ch, sc.claps, rng, lvl * 2.1); drumsInto(ch, sc.drums, rng, lvl * 1.5);
  var out = finish(stadium(ch, 0.6, 1.3), 0.17);
  return { rate: RATE, left: out[0], right: out[1], length: sc.length, drums: sc.drums, claps: sc.claps };
}

/* A held vowel shape for the wordless noises: [time, vowel, level, semitones] points. */
function shapeTrack(points, sec) {
  var tr = newTrack(sec), k, j = 0;
  for (k = 0; k < tr.n; k++) {
    var t = k * FRAME; while (j < points.length - 2 && t > points[j + 1][0]) j++;
    var a = points[j], b = points[j + 1], u = clamp((t - a[0]) / (b[0] - a[0]), 0, 1), A = VOW[a[1]], B = VOW[b[1]];
    tr.f1[k] = A[0] + (B[0] - A[0]) * u; tr.f2[k] = A[1] + (B[1] - A[1]) * u; tr.f3[k] = A[2] + (B[2] - A[2]) * u; tr.f4[k] = A[3];
    tr.av[k] = (a[2] + (b[2] - a[2]) * u) * A[4]; tr.ah[k] = tr.av[k] * 0.25; tr.semi[k] = a[3] + (b[3] - a[3]) * u;
  }
  return tr;
}
/* Fans whistling through their fingers: thin, high notes that slide and warble, scattered over the length of ch. */
function whistles(ch, seed, count, level) {
  var rng = typeof seed === 'function' ? seed : makeRng(seed), n = ch[0].length, k, i;
  for (k = 0; k < count; k++) {
    var dur = 0.35 + rng() * 0.75, at = Math.floor(rng() * Math.max(1, n - dur * RATE - 1)), f0 = 2100 + rng() * 1300, f1 = f0 * (0.8 + rng() * 0.5), trill = rng() < 0.4 ? 18 + rng() * 14 : 0, a = level * (0.5 + rng() * 0.5), pan = rng(), l = a * Math.cos(pan * 1.571), r = a * Math.sin(pan * 1.571), ph = 0, m = Math.floor(dur * RATE), lp = 0;
    for (i = 0; i < m && at + i < n; i++) {
      var u = i / m, f = f0 + (f1 - f0) * u * u + (trill ? 90 * Math.sin(6.2832 * trill * i / RATE) : 0), env = Math.min(1, u * 12) * Math.min(1, (1 - u) * 6) * (trill ? 0.75 + 0.25 * Math.sin(6.2832 * trill * i / RATE) : 1);
      ph += f / RATE; lp += 0.3 * ((rng() * 2 - 1) - lp);
      var y = (Math.sin(6.2832 * ph) + 0.18 * Math.sin(12.5664 * ph) + 0.25 * lp) * env;      // the note, a little of its octave, and the breath in it
      ch[0][at + i] += y * l; ch[1][at + i] += y * r;
    }
  }
  return ch;
}
/* The ground between cheers: hundreds of people talking and calling out at once, as a loop that can run for ever.
   One long string of made-up syllables; every voice is at a different place in it and goes at its own pace. */
function murmur(take) {
  var rng = makeRng(2718 + (take || 1) * 131), sec = 8, tr = newTrack(sec), V = ['a', 'e', 'i', 'o', 'u', 'ə', 'æ', 'å', 'ö'], k = 0, semi = 0, i;
  while (k < tr.n) {
    var F = VOW[V[Math.floor(rng() * V.length)]], d = Math.floor((0.11 + rng() * 0.2) / FRAME), gap = rng() < 0.3 ? Math.floor((0.12 + rng() * 0.5) / FRAME) : Math.floor(0.03 / FRAME), lvl = 0.45 + rng() * 0.55;
    semi = clamp(semi + (rng() - 0.5) * 3.5, -5, 5);
    for (i = 0; i < d && k < tr.n; i++, k++) { var u = i / d; tr.f1[k] = F[0]; tr.f2[k] = F[1]; tr.f3[k] = F[2]; tr.f4[k] = F[3]; tr.av[k] = F[4] * lvl * Math.min(1, u * 5) * Math.min(1, (1 - u) * 3); tr.ah[k] = 0.04; tr.semi[k] = semi - 2 * u; }
    for (i = 0; i < gap && k < tr.n; i++, k++) { tr.f1[k] = F[0]; tr.f2[k] = F[1]; tr.f3[k] = F[2]; tr.f4[k] = F[3]; tr.semi[k] = semi; tr.ah[k] = 0.02; }
  }
  smooth(tr.f1, 9); smooth(tr.f2, 11); smooth(tr.f3, 11); smooth(tr.av, 5); smooth(tr.semi, 9);
  var over = Math.floor(0.6 / FRAME), ch = sing(tr, { voices: 54, breathers: 14, spread: 0, detune: 3.2, key: 150, fall: 0, free: true, scatter: true, extra: over }, rng);
  air(ch, rng, 1.6);
  // far away: the top is rolled off, and the bowl of the ground smears it
  var wet = stadium(ch, 1.0, 0), n = tr.n * HOP, x = over * HOP, out = [new Float32Array(n), new Float32Array(n)], c;
  for (c = 0; c < 2; c++) {
    var a = wet[c], lp = 0, lp2 = 0;
    for (i = 0; i < a.length; i++) { lp += 0.32 * (a[i] - lp); lp2 += 0.32 * (lp - lp2); a[i] = lp2; }
    // the run-on past the end is faded in under the start, so the join cannot be heard
    for (i = 0; i < n; i++) out[c][i] = i < x ? a[i] * Math.sqrt(i / x) + a[n + i] * Math.sqrt(1 - i / x) : a[i];
  }
  finish(out, 0.11, true);
  return { rate: RATE, left: out[0], right: out[1] };
}
function roar(take) {
  var rng = makeRng(5150 + (take || 1) * 97);
  var ch = sing(shapeTrack([[0, 'o', 0, -2], [0.16, 'o', 1, 2], [0.7, 'a', 1.1, 4], [1.9, 'a', 0.9, 2], [3.4, 'e', 0.55, 1], [5.2, 'a', 0.3, 0], [6.4, 'a', 0, -3]], 7), { voices: 44, breathers: 16, spread: 0.05, late: 0.45, detune: 4.2, key: 262, fall: 0, free: true }, rng);
  multiply(ch, rng, 5, 0.16); air(ch, rng, 2.6);
  // then hands and whistles, thickest just after the shout
  var lvl = rmsOf(ch[0]), times = [], t; for (t = 0.5; t < 6.2; t += 0.012 + rng() * 0.03 + t * 0.006) times.push(t);
  clapsInto(ch, times, rng, lvl * 0.5, 2); whistles(ch, rng, 9, lvl * 0.55);
  var o = finish(stadium(ch, 1.1, 1.4), 0.2); return { rate: RATE, left: o[0], right: o[1] };
}
function ooh(take) {
  var rng = makeRng(808 + (take || 1) * 31);
  var ch = sing(shapeTrack([[0, 'u', 0, 1], [0.12, 'u', 1, 3], [0.5, 'o', 0.9, 0], [1.15, 'o', 0, -6]], 1.5), { voices: 24, breathers: 8, spread: 0.04, late: 0.16, detune: 3, key: 220, fall: 0, free: true }, rng);
  multiply(ch, rng, 4, 0.1); air(ch, rng, 1.3); var o = finish(stadium(ch, 0.9, 0.9), 0.16); return { rate: RATE, left: o[0], right: o[1] };
}

var api = { words: words, phrases: phrases, forTeam: forTeam, score: score, render: render, roar: roar, ooh: ooh, murmur: murmur, whistles: whistles, isVowel: isVowel, isConsonant: isConsonant, RATE: RATE };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.Cheers = api;
return api;
}
CheerFactory(typeof window !== 'undefined' ? window : globalThis);
