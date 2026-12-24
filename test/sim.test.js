// Runs full AI v AI matches and reports stability and balance.
const Sim = require('../src/sim.js');
globalThis.Sim = Sim;
const { TEAMS } = require('../src/teams.js');
const N = +process.argv[2] || 12, HALF = +process.argv[3] || 180;
let tot = { goals: 0, shots: 0, on: 0, pass: 0, passOk: 0, fouls: 0, corners: 0, offs: 0, saves: 0, tack: 0 }, restarts = {}, bad = 0, maxStall = 0;
const t0 = Date.now();
for (let n = 0; n < N; n++) {
  const a = TEAMS[n % 8], b = TEAMS[(n * 3 + 1) % 8 === n % 8 ? (n + 1) % 8 : (n * 3 + 1) % 8];
  const m = new Sim.Match({ home: a, away: b, halfSeconds: HALF, seed: 1000 + n * 77, knockout: n % 3 === 0 });
  let steps = 0, stall = 0, lastState = '';
  while (m.state !== 'full' && steps < 60 * 60 * 30) {
    m.step(1 / 60); steps++;
    if (m.state === 'break') m.resume();
    for (const e of m.events) if (e.type === 'restart') restarts[e.kind] = (restarts[e.kind] || 0) + 1;
    m.events.length = 0;
    if (m.state === 'restart') { stall += 1 / 60; if (stall > maxStall) maxStall = stall; } else stall = 0;
    if (steps % 30 === 0) {
      for (const p of m.players) if (!isFinite(p.x) || !isFinite(p.y) || Math.abs(p.x) > 60 || Math.abs(p.y) > 40) { bad++; }
      const bl = m.ball; if (!isFinite(bl.x) || !isFinite(bl.y) || !isFinite(bl.z) || Math.abs(bl.x) > 70 || Math.abs(bl.y) > 50) bad++;
    }
  }
  if (m.state !== 'full') { console.log('MATCH DID NOT FINISH', n, m.state, m.clock); bad++; }
  const s0 = m.teams[0].stats, s1 = m.teams[1].stats;
  tot.goals += m.teams[0].score + m.teams[1].score;
  for (const s of [s0, s1]) { tot.shots += s.shots; tot.on += s.onTarget; tot.pass += s.passes; tot.passOk += s.passOk; tot.fouls += s.fouls; tot.corners += s.corners; tot.offs += s.offsides; tot.saves += s.saves; tot.tack += s.tackles; }
  const poss = Math.round(s0.poss / (s0.poss + s1.poss) * 100);
  console.log(`${a.short} ${m.teams[0].score}-${m.teams[1].score} ${b.short}${m.pens ? ' (pens ' + m.pens.join('-') + ')' : ''}  shots ${s0.shots}/${s1.shots} on ${s0.onTarget}/${s1.onTarget} poss ${poss}% passes ${s0.passOk}/${s0.passes} ${s1.passOk}/${s1.passes}  simSec ${(steps / 60).toFixed(0)}`);
}
const per = k => (tot[k] / N).toFixed(1);
console.log(`\nper match: goals ${per('goals')} shots ${per('shots')} onTarget ${per('on')} saves ${per('saves')} passes ${per('pass')} (${(tot.passOk / tot.pass * 100).toFixed(0)}% ok) tackles ${per('tack')} fouls ${per('fouls')} corners ${per('corners')} offsides ${per('offs')}`);
console.log('restarts/match', Object.fromEntries(Object.entries(restarts).map(([k, v]) => [k, +(v / N).toFixed(1)])));
console.log('bad samples', bad, 'longest restart wait', maxStall.toFixed(1), 's', 'wall', Date.now() - t0, 'ms');
process.exit(bad ? 1 : 0);
