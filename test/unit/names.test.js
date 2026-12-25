// Player names: the squads, names typed or pasted by the player, and laying the labels out above heads.
const { test } = require('node:test'); const assert = require('node:assert/strict');
const Sim = require('../../src/sim.js'); globalThis.Sim = Sim;
const Teams = require('../../src/teams.js'), { TEAMS } = Teams; globalThis.Teams = Teams;
const { Labels } = require('../../src/render.js');
const by = id => TEAMS.find(t => t.id === id);

const real = TEAMS.filter(t => t.group !== 'club'), norm = n => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
test('every team has eleven players with names of their own, a number each, and a shape to play in', () => {
  for (const t of TEAMS) { assert.equal(t.players.length, 11); assert.ok(Sim.FORMATIONS[t.formation], t.name); assert.equal(new Set(t.players.map(p => p.name)).size, 11, t.name + ' repeats a name'); assert.equal(new Set(t.players.map(p => p.num)).size, 11, t.name + ' repeats a number');
    for (const p of t.players) { assert.ok(/^\p{Lu}[\p{L}'. -]+$/u.test(p.name), t.name + ': ' + p.name); assert.ok(p.name.length <= 14, p.name + ' is too long to sit above a head'); assert.ok(Number.isInteger(p.num) && p.num >= 1 && p.num <= 99, t.name + ' ' + p.name + ' wears ' + p.num); } }
});
test('real teams field real players', () => {
  const has = (id, num, name) => { const p = by(id).players.find(q => q.num === num); assert.ok(p && p.name === name, id + ' ' + num + ' is ' + (p && p.name)); };
  has('fen', 31, 'Ederson'); has('fen', 37, 'Škriniar'); has('gal', 45, 'Osimhen'); has('gal', 1, 'Çakır'); has('bes', 10, 'Kökçü'); has('tra', 24, 'Onana'); has('rma', 10, 'Mbappé'); has('rma', 15, 'Güler'); has('bar', 10, 'Yamal'); has('mci', 9, 'Haaland'); has('bay', 9, 'Kane'); has('juv', 10, 'Yıldız'); has('sam', 1, 'Kocuk'); has('ibf', 14, 'Shomurodov'); has('goz', 9, 'Juan'); has('cor', 4, 'Söyüncü'); has('amd', 40, 'Lafont'); has('tot', 16, 'Tonali'); has('nap', 11, 'De Bruyne'); has('mia', 10, 'Messi'); has('nas', 7, 'Ronaldo'); has('aja', 1, 'Ter Stegen'); has('hil', 11, 'Watkins');
  for (const [id, names] of [['tur', ['Çalhanoğlu', 'Güler', 'Demiral']], ['arg', ['Messi']], ['por', ['Ronaldo']], ['fra', ['Mbappé']], ['eng', ['Kane', 'Bellingham']], ['esp', ['Yamal', 'Rodri']], ['nor', ['Haaland', 'Ødegaard']], ['pol', ['Lewandowski']], ['nga', ['Osimhen', 'Lookman']], ['kor', ['Son']], ['swe', ['Isak', 'Gyökeres']], ['uru', ['Valverde']], ['col', ['Luis Díaz']]]) for (const n of names) assert.ok(by(id).players.some(p => p.name === n), id + ' has no ' + n);
  assert.equal(Teams.asOf, 'December 2026');
});
test('national teams wear 1 to 11, and the keeper is always first on the sheet', () => {
  for (const t of real.filter(t => t.group === 'nation')) assert.deepEqual(t.players.map(p => p.num).sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], t.name);
  for (const t of real) assert.equal(Sim.FORMATIONS[t.formation][0][0], 'GK');
});
test('every club line-up matches the squad that was looked up: the right number on the right player', () => {
  if (!require('fs').existsSync(__dirname + '/../../research/squads.txt')) return;      // the looked-up squads are kept out of the public repository
  const lines = require('fs').readFileSync(__dirname + '/../../research/squads.txt', 'utf8').split('\n'), squads = {}, gk = {}; let id = null;
  for (const line of lines) { const h = /^## (\w+) /.exec(line); if (h) { id = h[1]; squads[id] = {}; gk[id] = null; continue; } if (line[0] === '#' || !id || !/^\d/.test(line)) continue; if (gk[id] === null) gk[id] = {}; const first = Object.keys(squads[id]).length === 0; for (const tok of line.split(';')) { const m = /^\s*(\d+) (.+)$/.exec(tok); if (m) { squads[id][m[1]] = norm(m[2]); if (first) gk[id][m[1]] = 1; } } }
  // the clubs added later are in a second file, one player to a line: "number Name|rating"
  const f2 = __dirname + '/../../research/teams2.txt';
  if (require('fs').existsSync(f2)) { let cur = null; for (const line of require('fs').readFileSync(f2, 'utf8').split('\n')) { const h = /^## (\w+) (\S+)( nation)?/.exec(line); if (h) { cur = h[3] ? null : h[1]; if (cur) { squads[cur] = {}; gk[cur] = null; } continue; } const m = /^(\d+) ([^|]+)\|/.exec(line); if (cur && m) { squads[cur][+m[1]] = norm(m[2]); if (gk[cur] === null) { gk[cur] = {}; gk[cur][+m[1]] = true; } } } }
  for (const t of real.filter(t => t.group === 'real')) { assert.ok(squads[t.id], 'no research for ' + t.id); t.players.forEach((p, k) => { const found = squads[t.id][p.num]; assert.ok(found, t.name + ': nobody wears ' + p.num + ' (' + p.name + ')'); assert.ok(norm(p.name).split(' ').some(w => w.length > 2 && found.includes(w)), t.name + ' ' + p.num + ': ' + p.name + ' but the squad list says ' + found); assert.equal(!!gk[t.id][p.num], k === 0, t.name + ': ' + p.name + (k ? ' is a goalkeeper playing outfield' : ' is not a goalkeeper')); }); }
});
test('names suit the team: Türkiye has Turkish names', () => { const tr = by('tur').players.map(p => p.name); assert.ok(tr.filter(n => /[çğıöşü]/i.test(n)).length >= 4, tr.join(' ')); });
test('names the player typed replace the made-up ones, and blanks fall back', () => {
  const t = by('fen'), own = Teams.withNames(t, ['Ali', '', '  Can   Er ', null]); assert.equal(own.players[0].name, 'Ali'); assert.equal(own.players[1].name, t.players[1].name); assert.equal(own.players[2].name, 'Can Er'); assert.equal(own.players[3].name, t.players[3].name);
  assert.equal(own.players[0].num, t.players[0].num); assert.equal(own.id, 'fen'); assert.notEqual(t.players[0].name, 'Ali', 'the original must not change'); assert.equal(Teams.withNames(t, undefined), t);
  const m = new Sim.Match({ home: own, away: by('gal'), seed: 1 }); assert.equal(m.teams[0].players[0].name, 'Ali');
});
test('a pasted line-up is understood however it is written', () => {
  const want = ['Ali', 'Veli', 'Can Er', 'Öz']; for (const s of ['Ali\nVeli\nCan Er\nÖz', '1. Ali\n4) Veli\n23 - Can Er\nÖz 10', 'Ali, Veli, Can Er, Öz', '• Ali\r\n• Veli\r\n\r\n• Can Er (C)\r\n• Öz', 'Ali; Veli; Can Er; Öz', '1\tAli\n2\tVeli\n3\tCan Er\n4\tÖz']) assert.deepEqual(Teams.parseNames(s), want, JSON.stringify(s));
  assert.deepEqual(Teams.parseNames('Mehmet Abdurrahman Karaosmanoğlu'), ['Karaosmanoğlu']); assert.equal(Teams.parseNames('a\nb\nc\nd\ne\nf\ng\nh\ni\nj\nk\nl\nm').length, 11); assert.deepEqual(Teams.parseNames(' \n '), []);
});

const box = (l, i) => ({ l: l.x - l.w / 2, r: l.x + l.w / 2, t: l.y + l.dy - l.h, b: l.y + l.dy });
const clash = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
test('labels never cover one another, and the important ones always show', () => {
  const r = Sim.makeRng(9);
  for (let k = 0; k < 300; k++) { const L = []; for (let i = 0; i < 22; i++) L.push({ x: 200 + r() * 500, y: 100 + r() * 260, w: 30 + r() * 45, h: 12, pri: i, dy: 0, show: false }); Labels.place(L, 1280, 720);
    const on = L.filter(l => l.show).map(box); for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) assert.ok(!clash(on[i], on[j]), 'two labels overlap'); assert.ok(L[21].show && L[21].dy === 0, 'the most important one was moved or hidden'); }
});
test('two players side by side both keep their names, one raised above the other', () => { const L = [{ x: 300, y: 200, w: 60, h: 12, pri: 2, dy: 0 }, { x: 320, y: 201, w: 60, h: 12, pri: 1, dy: 0 }]; Labels.place(L, 1280, 720); assert.ok(L[0].show && L[1].show); assert.ok(L[1].dy < 0); });
test('labels off the screen are not drawn', () => { const L = [{ x: -90, y: 200, w: 60, h: 12, pri: 2, dy: 0 }, { x: 400, y: -5, w: 60, h: 12, pri: 2, dy: 0 }]; Labels.place(L, 1280, 720); assert.ok(!L[0].show && !L[1].show); });
test('a name makes way for something that must stay clear, such as the power bar', () => { const bar = { x: 300, y: 190, w: 50, h: 10, pri: 3000, dy: 0 }, l = { x: 305, y: 192, w: 60, h: 12, pri: 5, dy: 0 }; Labels.place([l, bar], 1280, 720); assert.ok(bar.show && bar.dy === 0); assert.ok(!l.show || l.dy <= -l.h); });
