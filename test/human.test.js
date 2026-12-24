// Drives the human-controlled side: once with random button mashing (crash hunting), once with a simple
// scripted player (is the game winnable, and does difficulty matter?).
const Sim = require('../src/sim.js'); globalThis.Sim = Sim;
const { TEAMS } = require('../src/teams.js');
const hyp = Math.hypot;
function run(o, driver) {
  const m = new Sim.Match(o); let steps = 0, bad = 0, ev = {};
  while (m.state !== 'full' && steps < 60 * 60 * 30) {
    driver(m, steps); m.input.switchP = m.input.pass; m.input.slide = m.input.through; m.step(1 / 60); steps++;
    if (m.state === 'break') m.resume();
    for (const e of m.events) ev[e.type] = (ev[e.type] || 0) + 1; m.events.length = 0;
    if (steps % 20 === 0) { for (const p of m.players) if (!isFinite(p.x + p.y + p.vx + p.vy + p.face)) bad++; const b = m.ball; if (!isFinite(b.x + b.y + b.z + b.vx + b.vy + b.vz)) bad++; }
  }
  if (m.state !== 'full') bad += 1000;
  return { m, bad, ev, steps };
}
function masher(seed) {
  const r = Sim.makeRng(seed); let hold = 0, down = false;
  return (m, n) => {
    const i = m.input;
    if (n % 20 === 0) { i.mx = Math.round(r() * 2 - 1); i.my = Math.round(r() * 2 - 1); i.sprint = r() < 0.5; }
    if (r() < 0.03) i.pass = true; if (r() < 0.015) i.through = true; if (r() < 0.012) i.lob = true; if (r() < 0.01) i.flick = [Math.cos(n), Math.sin(n)];
    if (n % 90 === 0) { i.rush = r() < 0.15; i.slow = r() < 0.2; i.sprintAmt = r(); }
    if (!down && r() < 0.03) { i.shootDown = true; down = true; hold = Math.floor(r() * 50); }
    else if (down && --hold <= 0) { i.shootUp = true; down = false; }
  };
}
// Two scripted players. "novice" runs at goal and shoots; "decent" also looks for a safe pass when closed down.
function bot(me, smart) {
  let down = false, hold = 0, sw = 0, pens = 0;
  return (m, n) => {
    const i = m.input, t = m.teams[me], c = t.ctrl, b = m.ball, opp = m.teams[1 - me]; i.mx = i.my = 0; i.sprint = true;
    if (!c) return;
    const d = t.dir, gx = d * 52.5;
    // a penalty: aim towards a corner, press when the ring is fairly small, hold for middling power
    const spot = () => { const pen = m.pen(); if (!pen || !pen.human) { down = false; return; } const want = (pens % 2 ? 2.6 : -2.6);
      if (down) { if (--hold <= 0) { i.shootUp = true; down = false; pens++; } } else if (Math.abs(pen.lat - want) > 0.2) i.mx = Math.sign(want - pen.lat); else if (pen.ring < 0.4) { i.shootDown = true; down = true; hold = 26; } };
    if (m.state === 'shootout') { spot(); return; }
    if (m.state === 'restart') { const r = m.restart; if (r && r.ready && r.team === me) { if (r.type === 'penalty') spot(); else { i.mx = d; i.pass = n % 30 === 0; } } return; }
    if (m.state !== 'play') { down = false; return; }
    if (b.owner === c) {
      const dG = hyp(gx - c.x, c.y);
      let nd = 99, ahead = 99; for (const o of opp.players) { const dd = hyp(o.x - c.x, o.y - c.y); nd = Math.min(nd, dd); if ((o.x - c.x) * d > 0 && Math.abs(o.y - c.y) < 3) ahead = Math.min(ahead, dd); }
      i.mx = d; i.my = Math.abs(c.y) > 6 ? -Math.sign(c.y) * 0.5 : 0;
      if (ahead < 5) i.my = c.y > 0 ? -1 : 1;
      if (down) { const gk = opp.players[0]; i.my = gk.y > 0 ? -1 : 1; if (--hold <= 0) { i.shootUp = true; down = false; } }
      else if (dG < 19 && c.x * d > 0) { i.shootDown = true; down = true; hold = 24; }
      else if (nd < (smart ? 4.5 : 3) && n % 10 === 0) {
        if (smart) {
          let best = null, bs = -1e9;
          for (const q of t.out) { if (q === c) continue; const dist = hyp(q.x - c.x, q.y - c.y); if (dist < 6 || dist > 34) continue; let open = 10; for (const o of opp.players) open = Math.min(open, hyp(o.x - q.x, o.y - q.y)); const sc = (q.x - c.x) * d * 0.6 + open * 1.5 - m._laneRisk(q, opp) * 30; if (sc > bs) { bs = sc; best = q; } }
          if (best) { const dx = best.x - c.x, dy = best.y - c.y, dd = hyp(dx, dy); i.mx = dx / dd; i.my = dy / dd; i.pass = true; }
        } else { i.mx = d; i.my = 0; i.pass = true; }
      }
    } else if (b.owner && b.owner.team === me) { down = false; }
    else {
      down = false;
      const px = b.owner ? b.x + b.owner.vx * 0.3 : (c.ix || b.x), py = b.owner ? b.y + b.owner.vy * 0.3 : (c.iy || b.y);
      const dx = px - c.x, dy = py - c.y, dd = hyp(dx, dy) || 1; i.mx = dx / dd; i.my = dy / dd;
      if (b.owner && b.owner.team !== me) { if (dd < 1.4 && n % 6 === 0) i.shootDown = true; if (++sw > 90 && dd > 9) { i.pass = true; sw = 0; } }
    }
  };
}
let bad = 0;
// 1) crash hunting
for (let k = 0; k < 10; k++) {
  const r = run({ home: TEAMS[k % 8], away: TEAMS[(k + 3) % 8], human: k % 2, halfSeconds: 120, difficulty: ['easy', 'normal', 'hard'][k % 3], knockout: true, seed: 500 + k, offside: k % 4 !== 3 }, masher(900 + k));
  bad += r.bad;
  if (k < 3) console.log('masher', k, r.m.teams[0].score + '-' + r.m.teams[1].score, r.m.pens ? 'pens ' + r.m.pens.join('-') : '', JSON.stringify(r.ev));
}
console.log('masher bad samples:', bad);
// 2) Winnable by people? The scripted player reacts instantly and aims perfectly, which nobody does, so he is slowed down by a
//    human reaction time and his aim is made unsteady. Tuning against instant players once hid that every level was far too hard.
function person(me, seed, delay) {
  const drv = bot(me, true), q = [], r = Sim.makeRng(seed), E = ['pass', 'through', 'lob', 'shootDown', 'shootUp']; let wob = 0;
  return (m, n) => {
    const i = m.input; drv(m, n); if (n % 25 === 0) wob = (r() - 0.5) * 0.6;
    const c = Math.cos(wob), s = Math.sin(wob), f = { mx: i.mx * c - i.my * s, my: i.mx * s + i.my * c, sprint: i.sprint }; for (const e of E) { f[e] = i[e]; i[e] = false; } q.push(f);
    const o = q.length > delay ? q.shift() : { mx: 0, my: 0, sprint: false }; i.mx = o.mx; i.my = o.my; i.sprint = o.sprint; for (const e of E) i[e] = !!o[e];
  };
}
const got = {};
for (const [who, delay] of [['beginner', 15], ['casual', 10], ['quick', 4]]) for (const diff of ['easy', 'normal', 'hard']) {
  let gf = 0, ga = 0, w = 0, dr = 0, l = 0, sh = 0, sa = 0, pk = 0, pa = 0, tk = 0; const N = 24;
  for (let k = 0; k < N; k++) {
    const me = k % 2, r = run({ home: TEAMS[(k * 5 + 8) % 42], away: TEAMS[(k * 5 + 11) % 42], human: me, halfSeconds: 180, difficulty: diff, seed: 40 + k * 13 }, person(me, 77 + k, delay));
    bad += r.bad; const a = r.m.teams[me], o = r.m.teams[1 - me]; gf += a.score; ga += o.score; sh += a.stats.shots; sa += o.stats.shots; pk += a.stats.passOk; pa += a.stats.passes; tk += a.stats.tackles;
    if (a.score > o.score) w++; else if (a.score === o.score) dr++; else l++;
  }
  got[who + ' ' + diff] = [w, dr, l]; console.log(`${who} on ${diff}: W${w} D${dr} L${l}  goals ${(gf / N).toFixed(1)}-${(ga / N).toFixed(1)}  shots ${(sh / N).toFixed(1)} v ${(sa / N).toFixed(1)}  passes completed ${(pk / pa * 100).toFixed(0)}%  tackles won ${(tk / N).toFixed(1)}`);
}
const need = (name, ok) => { console.log((ok ? 'PASS ' : 'FAIL ') + name); if (!ok) bad++; };
need('a beginner wins more than he loses on Easy', got['beginner easy'][0] > got['beginner easy'][2]);
need('a casual player gets something from at least a third of his matches on Normal', got['casual normal'][0] + got['casual normal'][1] >= 8);
need('a quick player is tested on Hard, but not hopeless', got['quick hard'][0] + got['quick hard'][1] >= 8 && got['quick hard'][2] >= 3);
for (const who of ['beginner', 'casual', 'quick']) need('each level is harder than the last for a ' + who + ' player', got[who + ' easy'][0] >= got[who + ' normal'][0] && got[who + ' normal'][0] >= got[who + ' hard'][0]);
// 3) hands off the controls entirely: the side should still defend like an AI team
{ let ga = 0, sa = 0; const N = 8; for (let k = 0; k < N; k++) { const r = run({ home: TEAMS[k % 8], away: TEAMS[(k + 5) % 8], human: 0, halfSeconds: 180, difficulty: 'normal', seed: 7 + k }, () => {}); ga += r.m.teams[1].score; sa += r.m.teams[1].stats.shots; bad += r.bad; } console.log('idle player on normal: conceded', (ga / N).toFixed(1), 'from', (sa / N).toFixed(1), 'shots per match'); }
console.log('total bad', bad); process.exit(bad ? 1 : 0);
