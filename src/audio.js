/* Floodlight Cup: sound. Everything is synthesised, so there are no audio files. Short sounds are made with Web Audio
   as they happen; the crowd's singing comes from cheers.js, worked out in a Web Worker so the game never stutters. */
(function (root) {
'use strict';

class Sound {
  constructor() {
    this.ctx = null; this.muted = false; this.master = null; this.crowdGain = null; this.crowdFilter = null; this.noise = null;
    this.ends = [null, null];          // the rendered cheer of each end of the ground, one or two takes
    this.live = [null, null, null];    // what is being sung now: home end, away end, preview
    this.jobs = {}; this.cache = {}; this.order = []; this.worker = undefined; this.token = 0; this.bigs = {}; this.previewing = false;
    this.murmurGain = null; this.murmurFilter = null; this.level = 0;      // the voices of the crowd between cheers, once they have been worked out
  }

  /* Must be called from a click or key press: browsers only start audio on a gesture. */
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(function () {}); return; }
    var AC = root.AudioContext || root.webkitAudioContext; if (!AC) return;
    try { this.ctx = new AC(); } catch (e) { this.ctx = null; return; }
    var c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : 0.9;
    // a goal is a roar, a whistle and a song at once: hold the total below clipping
    var lim = c.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = 0.003; lim.release.value = 0.2;
    this.master.connect(lim); lim.connect(c.destination);
    var len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0), last = 0;
    for (var i = 0; i < len; i++) { last = (last + 0.05 * (Math.random() * 2 - 1)) / 1.05; d[i] = last * 5; }
    this.noise = buf;
    var src = c.createBufferSource(); src.buffer = buf; src.loop = true;
    this.crowdFilter = c.createBiquadFilter(); this.crowdFilter.type = 'bandpass'; this.crowdFilter.frequency.value = 650; this.crowdFilter.Q.value = 0.45;
    this.crowdGain = c.createGain(); this.crowdGain.gain.value = 0;
    src.connect(this.crowdFilter); this.crowdFilter.connect(this.crowdGain); this.crowdGain.connect(this.master);
    try { src.start(); } catch (e) {}
  }

  setMuted(m) { this.muted = m; if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.05); }

  /* level 0..1: how loud the crowd is right now */
  crowd(level) {
    if (!this.ctx) return;
    var t = this.ctx.currentTime;
    this.level = level;
    // once the murmur of voices is ready it carries the crowd, and the hiss underneath it is only air
    var voices = !!this.murmurGain, k = voices ? 0.45 : 1;
    this.crowdGain.gain.setTargetAtTime((0.06 + level * 0.5) * k, t, 0.25);
    this.crowdFilter.frequency.setTargetAtTime(600 + level * 700, t, 0.3);
    if (voices) { this.murmurGain.gain.setTargetAtTime(0.5 + level * 1.5, t, 0.3); this.murmurFilter.frequency.setTargetAtTime(1500 + level * 3200, t, 0.3); }
  }

  _burst(freq, dur, gain, type) {
    var c = this.ctx, t = c.currentTime, src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = this.noise; f.type = type || 'highpass'; f.frequency.value = freq;
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t, Math.random()); src.stop(t + dur + 0.02);
  }

  _tone(freq, to, dur, gain, type, at) {
    var c = this.ctx, t = c.currentTime + (at || 0), o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.008); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02);
    return g;
  }

  kick(power) { if (!this.ctx) return; this._tone(170, 55, 0.11, 0.22 + power * 0.4, 'sine'); this._burst(1400, 0.05, 0.3 + power * 0.5); }
  post() { if (!this.ctx) return; this._tone(940, 900, 0.5, 0.25, 'triangle'); this._tone(1410, 1380, 0.35, 0.12, 'sine'); }
  ui() { if (!this.ctx) return; this._tone(660, 880, 0.05, 0.08, 'triangle'); }

  whistle(n) {
    if (!this.ctx) return;
    var c = this.ctx;
    for (var k = 0; k < n; k++) {
      var at = k * 0.34, dur = (k === n - 1 && n > 1) ? 0.7 : 0.24, t = c.currentTime + at;
      var o = c.createOscillator(), o2 = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain(), g = c.createGain();
      // a pea whistle: two close notes beating against each other, fluttering as the pea goes round, with the breath in it
      o.type = 'triangle'; o.frequency.value = 2760; o2.type = 'triangle'; o2.frequency.value = 2930;
      lfo.frequency.value = 38; lg.gain.value = 0.055; this._burst(2600, dur, 0.035, 'bandpass'); lfo.connect(lg); lg.connect(g.gain);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.07, t + 0.02); g.gain.setValueAtTime(0.07, t + dur - 0.04); g.gain.linearRampToValueAtTime(0.0001, t + dur);
      o.connect(g); o2.connect(g); g.connect(this.master);
      o.start(t); o2.start(t); lfo.start(t); o.stop(t + dur + 0.02); o2.stop(t + dur + 0.02); lfo.stop(t + dur + 0.02);
    }
  }

  /* A goal: the crowd erupts, then settles. side: whose fans are celebrating. */
  goal(side) {
    if (!this.ctx) return;
    this._big('roar', 0.85, side);
    var t = this.ctx.currentTime, g = this.crowdGain.gain, f = this.crowdFilter.frequency;
    g.cancelScheduledValues(t); g.setTargetAtTime(0.95, t, 0.08); g.setTargetAtTime(0.3, t + 1.6, 1.2);
    f.cancelScheduledValues(t); f.setTargetAtTime(1500, t, 0.1); f.setTargetAtTime(800, t + 1.6, 1.2);
    if (this.murmurGain) { var mg = this.murmurGain.gain; mg.cancelScheduledValues(t); mg.setTargetAtTime(2.2, t, 0.1); mg.setTargetAtTime(1, t + 2.5, 1.5); }
    if (!this.bigs.roar) this._burst(500, 1.6, 0.5, 'bandpass');
  }

  /* A near miss or a save: a short swell. */
  ooh() {
    if (!this.ctx) return;
    this._big('ooh', 0.45);
    var t = this.ctx.currentTime, g = this.crowdGain.gain;
    g.cancelScheduledValues(t); g.setTargetAtTime(0.55, t, 0.06); g.setTargetAtTime(0.2, t + 0.5, 0.5);
  }

  /* ---------------------------------------------------------------- the singing */
  _worker() {
    if (this.worker !== undefined) return this.worker;
    var self = this; this.worker = null;
    try {
      var src = '(' + root.CheerFactory + ')(self);onmessage=function(e){var d=e.data,C=self.Cheers,r=d.kind==="cheer"?C.render(d.def,d.take):C[d.kind](1);' +
        'postMessage({key:d.key,rate:r.rate,left:r.left,right:r.right,length:r.length},[r.left.buffer,r.right.buffer]);};';
      var w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
      w.onmessage = function (e) { self._done(e.data); };
      // no worker allowed here: do the outstanding work on the page instead
      w.onerror = function (e) { if (e.preventDefault) e.preventDefault(); self.worker = null; Object.keys(self.jobs).forEach(function (k) { self._local(k); }); };
      this.worker = w;
    } catch (e) { this.worker = null; }
    return this.worker;
  }
  _local(key) {
    var self = this;
    setTimeout(function () { var j = self.jobs[key]; if (!j) return; var m = j.msg, r = m.kind === 'cheer' ? root.Cheers.render(m.def, m.take) : root.Cheers[m.kind](1); r.key = key; self._done(r); }, 30);
  }
  _done(r) {
    var j = this.jobs[r.key]; if (!j) return; delete this.jobs[r.key];
    var b = this.ctx.createBuffer(2, r.left.length, r.rate); b.getChannelData(0).set(r.left); b.getChannelData(1).set(r.right); b.round = r.length || b.duration;
    j.ok(b);
  }
  /* A promise of finished audio. The same request is only ever worked out once. */
  _make(key, msg) {
    if (this.cache[key]) return this.cache[key];
    var self = this; msg.key = key;
    this.cache[key] = new Promise(function (ok) { self.jobs[key] = { ok: ok, msg: msg }; });
    this.order.push(key); if (this.order.length > 14) delete this.cache[this.order.shift()];
    var w = this._worker(); if (w) w.postMessage(msg); else this._local(key);
    return this.cache[key];
  }
  _cheer(def, take) { return this._make('c' + take + '|' + def.bpm + '|' + def.key + '|' + def.text, { kind: 'cheer', def: def, take: take }); }

  /* Get both ends of the ground ready before kick-off. */
  prepare(defs) {
    if (!this.ctx) return;
    var self = this, token = ++this.token; this.ends = [null, null];
    defs.forEach(function (d, i) { self._cheer(d, 1).then(function (b) { if (token === self.token) self.ends[i] = [b].concat(self.ends[i] || []); }); });
    ['roar', 'ooh'].forEach(function (k) { if (!self.bigs[k]) self._make(k, { kind: k }).then(function (b) { self.bigs[k] = b; }); });
    if (!this.bigs.murmur) { this.bigs.murmur = true; this._make('murmur', { kind: 'murmur' }).then(function (b) { self._murmur(b); }); }
    defs.forEach(function (d, i) { self._cheer(d, 2).then(function (b) { if (token === self.token) self.ends[i] = (self.ends[i] || []).concat([b]); }); });
  }

  /* Start the loop of crowd voices under everything else. */
  _murmur(b) {
    var c = this.ctx, src = c.createBufferSource(); src.buffer = b; src.loop = true;
    this.murmurFilter = c.createBiquadFilter(); this.murmurFilter.type = 'lowpass'; this.murmurFilter.frequency.value = 1500; this.murmurFilter.Q.value = 0.3;
    this.murmurGain = c.createGain(); this.murmurGain.gain.value = 0;
    src.connect(this.murmurFilter); this.murmurFilter.connect(this.murmurGain); this.murmurGain.connect(this.master);
    try { src.start(); } catch (e) {}
    this.crowd(this.level);
  }
  _play(slot, list, gain, pan) {
    this.hush(slot, 0.06);
    var c = this.ctx, t = c.currentTime + 0.04, g = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : null, at = 0;
    g.gain.value = gain; if (p) { p.pan.value = pan; g.connect(p); p.connect(this.master); } else g.connect(this.master);
    var src = list.map(function (b) { var s = c.createBufferSource(); s.buffer = b; s.connect(g); s.start(t + at); at += b.round; return s; });
    this.live[slot] = { gain: g, src: src };
    return src[src.length - 1];
  }
  /* One end sings its cheer `rounds` times. Home fans are on the left, away fans on the right. */
  sing(side, gain, rounds) {
    var e = this.ends[side], list = []; if (!this.ctx || !e || !e.length) return false;
    for (var i = 0; i < rounds; i++) list.push(e[i % e.length]);
    this._play(side, list, gain, side ? 0.5 : -0.5); return true;
  }
  hush(slot, sec) {
    var l = this.live[slot]; if (!l) return; this.live[slot] = null;
    var t = this.ctx.currentTime; l.gain.gain.cancelScheduledValues(t); l.gain.gain.setTargetAtTime(0, t, (sec || 0.3) / 3);
    l.src.forEach(function (s) { try { s.onended = null; s.stop(t + (sec || 0.3) + 0.05); } catch (e) {} });
  }
  _big(kind, gain, side) {
    var b = this.bigs[kind]; if (!b) return;
    var s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; g.gain.value = gain; s.connect(g);
    if (side !== undefined && this.ctx.createStereoPanner) { var p = this.ctx.createStereoPanner(); p.pan.value = side ? 0.35 : -0.35; g.connect(p); p.connect(this.master); } else g.connect(this.master);
    s.start();
  }
  /* Let the player hear a cheer from the menu. onEnd runs when it finishes or is stopped. */
  preview(def, onEnd) {
    this.stopPreview(); if (!this.ctx) return;
    var self = this, me = this.previewing = {}; this.onPreviewEnd = onEnd;
    this._cheer(def, 1).then(function (b) { if (self.previewing !== me) return; self.previewing = true; self._play(2, [b], 0.75, 0).onended = function () { self.live[2] = null; self.previewing = false; onEnd(); }; });
  }
  stopPreview() { if (!this.previewing) return; this.previewing = false; this.hush(2, 0.15); if (this.onPreviewEnd) this.onPreviewEnd(); }
}

root.Sound = Sound;
})(typeof window !== 'undefined' ? window : globalThis);
