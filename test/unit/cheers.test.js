// The crowd: every team has a cheer of its own, it can be sung, and typed cheers work.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Sim = require('../../src/sim.js'); globalThis.Sim = Sim;
const { TEAMS } = require('../../src/teams.js');
let Cheers; try { Cheers = require('../../src/cheers.js'); } catch (e) { Cheers = null; }
const need = () => assert.ok(Cheers, 'src/cheers.js does not exist yet');
const flat = p => p.map(ph => ph.map(w => w.join('-')).join(' ')).join(' | ');

function spectrum(x, from, n) {     // magnitude spectrum of a Hann-windowed frame
  const re = new Float64Array(n), im = new Float64Array(n);
  for (let i = 0; i < n; i++) re[i] = x[from + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n));
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; k++) {
    const a = -2 * Math.PI * k / len, c = Math.cos(a), s = Math.sin(a), u = i + k, v = u + len / 2;
    const tr = re[v] * c - im[v] * s, ti = re[v] * s + im[v] * c; re[v] = re[u] - tr; im[v] = im[u] - ti; re[u] += tr; im[u] += ti;
  }
  return Float64Array.from({ length: n / 2 }, (_, i) => Math.hypot(re[i], im[i]));
}
const band = (S, rate, n, lo, hi) => { let e = 0; for (let i = Math.floor(lo * n / rate); i < hi * n / rate; i++) e += S[i] * S[i]; return e; };

test('every team has a cheer, and no two teams share words or tune', () => {
  need();
  const words = new Set(), tunes = new Set();
  for (const t of TEAMS) {
    const d = Cheers.forTeam(t); assert.ok(d && d.text.length > 8, t.name);
    words.add(d.text.toLowerCase()); tunes.add(JSON.stringify([d.bpm, d.key, d.up, d.down, d.claps, d.drum]));
  }
  assert.equal(words.size, TEAMS.length); assert.equal(tunes.size, TEAMS.length);
});

test('every built-in cheer can be sung: known sounds, one vowel to a syllable', () => {
  need();
  for (const t of TEAMS) {
    const phrases = Cheers.phrases(Cheers.forTeam(t));
    assert.equal(phrases.length, 2, t.name);
    for (const ph of phrases) for (const w of ph) for (const s of w) {
      assert.ok([...s].every(c => Cheers.isVowel(c) || Cheers.isConsonant(c)), t.name + ': ' + s);
      assert.equal([...s].filter(Cheers.isVowel).length, 1, t.name + ': ' + s);
    }
    const n = phrases.map(ph => ph.flat().length); assert.ok(Math.max(...n) <= 8 && Math.min(...n) >= 3, t.name + ' syllables ' + n);
  }
});

test('Turkish is read the way it is spelled', () => {
  need();
  assert.equal(flat(Cheers.words('Kadıköy ayakta, Fener sahada!', 'tr')), 'ka-dı-köy a-yak-ta | fe-ner sa-ha-da');
  assert.equal(flat(Cheers.words('IŞIK', 'tr')), 'ı-şık');
});

test('typed cheers cope with initials, numbers, symbols and nothing at all', () => {
  need();
  assert.equal(flat(Cheers.words('GS', 'tr')), 'ge se');
  assert.equal(flat(Cheers.words('19', 'tr')), 'bir do-kuz');
  assert.equal(flat(Cheers.words('Haydi ⚽ gol <b>!', 'tr')).replace(/ be$/, ''), 'hay-di gol');
  assert.deepEqual(Cheers.words('!!! ...', 'tr'), []);
});

test('typing your own words keeps the team\'s tune and changes the singing', () => {
  need();
  const t = TEAMS.find(x => x.id === 'tur'), a = Cheers.forTeam(t), b = Cheers.forTeam(t, 'Haydi bastır, gol gol gol');
  assert.equal(b.text, 'Haydi bastır, gol gol gol'); assert.equal(b.bpm, a.bpm); assert.equal(b.claps, a.claps);
  assert.equal(flat(Cheers.phrases(b)), 'hay-di bas-tır | gol gol gol');
  assert.equal(Cheers.forTeam(t, '   ').text, a.text, 'an empty box means the team\'s own cheer');
  assert.equal(Cheers.forTeam(t, '?!').text, a.text, 'words with nothing to sing fall back too');
});

test('a typed cheer with one phrase is sung twice, and a long one is split', () => {
  need();
  const t = TEAMS.find(x => x.id === 'tur');
  assert.equal(flat(Cheers.phrases(Cheers.forTeam(t, 'Haydi Türkiye'))), 'hay-di tür-ki-ye | hay-di tür-ki-ye');
  const p = Cheers.phrases(Cheers.forTeam(t, 'Bu tribünler hiç susmaz bu akşam bizim')); assert.equal(p.length, 2);
  assert.ok(p.every(ph => ph.flat().length >= 3));
});

test('notes run in order, stay on the grid and each phrase ends on its longest note', () => {
  need();
  for (const t of TEAMS) {
    const s = Cheers.score(Cheers.forTeam(t));
    for (let i = 1; i < s.notes.length; i++) assert.ok(s.notes[i].t >= s.notes[i - 1].t + s.notes[i - 1].d - 1e-9, t.name);
    for (const n of s.notes) assert.ok(Math.abs(n.t / s.slot - Math.round(n.t / s.slot)) < 1e-6, t.name);
    for (const ph of [0, 1]) { const d = s.notes.filter(n => n.phrase === ph).map(n => n.d); assert.ok(d[d.length - 1] >= Math.max(...d) - 1e-9, t.name); }
    assert.ok(s.length > 3.5 && s.length < 9, t.name + ' lasts ' + s.length.toFixed(1)); assert.ok(s.claps.length >= 3 && s.drums.length >= 3, t.name);
  }
});

test('the rendered crowd is clean audio: right length, audible, never clipped', () => {
  need();
  for (const id of ['rma', 'fen', 'gal', 'usa']) {
    const t = TEAMS.find(x => x.id === id), d = Cheers.forTeam(t), r = Cheers.render(d, 1), s = Cheers.score(d);
    for (const ch of [r.left, r.right]) {
      let peak = 0, sum = 0; for (const v of ch) { assert.ok(Number.isFinite(v)); peak = Math.max(peak, Math.abs(v)); sum += v * v; }
      assert.ok(peak <= 0.98 && peak > 0.4, id + ' peak ' + peak); assert.ok(Math.sqrt(sum / ch.length) > 0.05, id + ' too quiet');
    }
    assert.ok(r.left.length / r.rate >= s.length && r.left.length / r.rate <= s.length + 2.5, id);
  }
});

test('the crowd sings different vowels: "i" is bright, "a" is open, "u" is dark', () => {
  need();
  const sing = v => { const r = Cheers.render({ text: v, say: 'l' + v + ', l' + v, lang: 'tr', bpm: 60, key: 200, up: [0], down: [0], claps: '........', drum: '........' }, 3), N = 16384; return { S: spectrum(r.left, Math.floor(0.8 * r.rate), N), rate: r.rate, N }; };
  const ratio = (q, a, b, c, d) => band(q.S, q.rate, q.N, a, b) / band(q.S, q.rate, q.N, c, d);
  const a = sing('a'), i = sing('i'), u = sing('u');
  assert.ok(ratio(i, 1900, 2700, 650, 1300) > 6 * ratio(a, 1900, 2700, 650, 1300), 'i is not brighter than a');
  assert.ok(ratio(a, 650, 1300, 180, 480) > 4 * ratio(u, 650, 1300, 180, 480), 'a is not more open than u');
  assert.ok(ratio(u, 1900, 2700, 180, 480) < 0.3 * ratio(i, 1900, 2700, 180, 480), 'u is not darker than i');
});

test('claps land on the beat', () => {
  need();
  const d = Object.assign({}, Cheers.forTeam(TEAMS.find(t => t.id === 'fen'))), s = Cheers.score(d), r = Cheers.render(d, 2), last = Math.max(...s.notes.map(n => n.t + n.d));
  const e = t => { let q = 0; const i0 = Math.floor(t * r.rate), n = Math.floor(0.045 * r.rate); for (let i = i0; i < i0 + n; i++) { const hp = r.left[i] - r.left[i - 1]; q += hp * hp; } return q; };
  const after = s.claps.filter(t => t > last + 0.15); assert.ok(after.length >= 2);
  for (const t of after) assert.ok(e(t - 0.01) > 1.6 * e(t - 0.075), 'no clap at ' + t.toFixed(2));
});

test('the same team always sings the same cheer, and a second take is a little different', () => {
  need();
  const d = Cheers.forTeam(TEAMS[24]), a = Cheers.render(d, 1).left, b = Cheers.render(d, 1).left, c = Cheers.render(d, 2).left;
  assert.deepEqual(a.slice(20000, 20050), b.slice(20000, 20050)); assert.notDeepEqual(a.slice(20000, 20050), c.slice(20000, 20050));
});

test('there is a goal roar and a gasp for near misses', () => {
  need();
  for (const f of ['roar', 'ooh']) { const r = Cheers[f](1); let p = 0; for (const v of r.left) { assert.ok(Number.isFinite(v)); p = Math.max(p, Math.abs(v)); } assert.ok(p > 0.4 && p <= 0.98, f); }
});

const rms = (a, i0, i1) => { let s = 0; for (let i = i0; i < i1; i++) s += a[i] * a[i]; return Math.sqrt(s / (i1 - i0)); };

test('between cheers the ground murmurs with voices, in a loop with no click at the join', () => {
  need(); assert.equal(typeof Cheers.murmur, 'function', 'no murmur yet'); const m = Cheers.murmur(1), a = m.left, n = a.length, sec = n / m.rate;
  assert.ok(sec > 6 && sec < 12, sec + ' s'); let peak = 0; for (const v of a) { assert.ok(Number.isFinite(v)); peak = Math.max(peak, Math.abs(v)); } assert.ok(peak <= 0.98 && peak > 0.15, 'peak ' + peak);
  const all = rms(a, 0, n), w = Math.floor(0.2 * m.rate); assert.ok(rms(a, 0, w) > all * 0.5 && rms(a, n - w, n) > all * 0.5, 'it must not fade out at the ends');
  let usual = 0; for (let i = 1000; i < 9000; i++) usual = Math.max(usual, Math.abs(a[i + 1] - a[i])); assert.ok(Math.abs(a[0] - a[n - 1]) <= usual * 1.5, 'a jump of ' + Math.abs(a[0] - a[n - 1]).toFixed(3) + ' at the join');
  // voices, not hiss: far more of it below 2.5 kHz than above
  let lo = 0, hi = 0, lp = 0; const k = 1 - Math.exp(-2 * Math.PI * 2500 / m.rate); for (let i = 0; i < n; i++) { lp += k * (a[i] - lp); lo += lp * lp; hi += (a[i] - lp) * (a[i] - lp); } assert.ok(lo > hi * 3, 'low ' + lo.toFixed(1) + ' high ' + hi.toFixed(1));
  // it never falls silent, and it is not one steady drone either
  const parts = []; for (let i = 0; i + w <= n; i += w) parts.push(rms(a, i, i + w)); assert.ok(Math.min(...parts) > all * 0.35 && Math.max(...parts) < all * 2.2, 'from ' + Math.min(...parts).toFixed(3) + ' to ' + Math.max(...parts).toFixed(3));
  const b = Cheers.murmur(2).left; let diff = 0; for (let i = 0; i < n; i += 50) diff += Math.abs(a[i] - b[i]); assert.ok(diff > 1, 'a second take should differ');
});
test('fans whistle: thin, high sounds scattered over a few seconds, and a goal is cheered for a good while', () => {
  need(); assert.equal(typeof Cheers.whistles, 'function', 'no whistles yet'); const rate = Cheers.RATE, n = rate * 3, ch = [new Float32Array(n), new Float32Array(n)]; Cheers.whistles(ch, 5, 6, 0.1);
  let loud = 0, cross = 0, peak = 0; for (let i = 1; i < n; i++) { const a = ch[0][i] + ch[1][i], b = ch[0][i - 1] + ch[1][i - 1]; peak = Math.max(peak, Math.abs(a)); if (Math.abs(a) > 0.004) loud++; if ((a > 0) !== (b > 0)) cross++; }
  assert.ok(peak > 0.03 && peak < 0.5, 'peak ' + peak); assert.ok(loud > rate * 0.5, 'whistling for only ' + (loud / rate).toFixed(2) + ' s');
  const hz = cross / 2 / (loud / rate); assert.ok(hz > 1700 && hz < 4200, 'pitched at about ' + Math.round(hz) + ' Hz');
  const r = Cheers.roar(1); assert.ok(r.left.length / r.rate >= 7, 'the roar lasts ' + (r.left.length / r.rate).toFixed(1) + ' s');
});
