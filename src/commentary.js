/* Floodlight Cup: the commentator. He is given what happens in a match, one event at a time, and says a line about some of it, in
   English. The lines are this game's own. Nothing here draws or makes a sound: the game shows the line and may read it out. */
(function (root) {
'use strict';

/* {name} scorer or offender, {team} his side, {home} {away} the two sides, {a} {b} the score, {min} the minute, {after} how long that is in words, {w} the winner. */
var L = {
  start: ['And we are under way! {home} against {away}.', 'There goes the first whistle. {home} against {away} is on.', 'The stands are full and the teams are ready. {home} against {away} begins!'],
  second: ['The second half is under way.', 'The teams are back out, and the second half begins.', 'Forty-five more minutes. Off we go again.'],
  goal: ['GOAL! {name}! {team} score {after}. It is {a}-{b}.', 'Goal! {name} makes no mistake! {home} {a}, {away} {b}.', 'The net bulges! {name} with the goal. It is {a}-{b}.', '{name}! It is in! {team} celebrate, and it is {a}-{b}.',
    'And it is a goal! {name} finishes it off. {home} {a}, {away} {b}.'],
  level: ['The equaliser! {name} makes it {a}-{b}.', 'Goal, and we are level! {name} puts things right: {a}-{b}.'],
  late: ['A late, late goal! {name}! It is {a}-{b}.', 'In the dying minutes! {name} lifts the roof off: {a}-{b}.'],
  hat: ['Hat-trick! Nobody can stop {name} today! It is {a}-{b}.', 'That is the hat-trick! A third goal for {name}: {a}-{b}.'],
  own: ['Oh, how unlucky: {name} has put it into his own net. It is {a}-{b}.', 'An own goal! A moment to forget for {name}: {a}-{b}.'],
  save: ['What a save by the keeper!', 'The keeper holds on to it.', 'A tremendous stop!', 'The keeper says no.', 'The keeper is equal to it, and the danger is gone.'],
  post: ['Off the post! It comes back out!', 'The woodwork! That was so nearly a goal.', 'It hits the post. No luck there!'],
  foul: ['The referee gives a foul.', 'There goes the whistle: foul.', 'A foul. Play stops.'],
  card: ['Yellow card: {name}.', 'The referee reaches for his pocket. A yellow card for {name}.', 'A hard challenge, and out comes the yellow card: {name}.'],
  penalty: ['Penalty! The referee points to the spot!', 'A penalty is given! A huge chance for {team}.', 'The referee does not hesitate: penalty!'],
  red2: ['A second yellow, and that is a red card! {name} is off, and {team} are a man short.', 'Second yellow card and a red: {name}. {team} must go on a man short.'],
  red: ['Red card! {name} is sent off. {team} are a man short now.', 'The referee shows the red card! {name} heads for the dressing room.'],
  offside: ['Offside. The flag is up.', 'The assistant has spotted the offside.', 'Offside, and the attack is over.'],
  corner: ['Corner kick to {team}.', '{team} win a corner.', 'It is a corner. {team} pack the penalty area.'],
  half: ['Half-time. {home} {a}, {away} {b}.', 'That is the break: {home} {a}, {away} {b}.'],
  win: ['It is all over! {w} win it, {a}-{b}.', 'The final whistle! {w} are the winners. It ends {a}-{b}.', 'Finished! {w} have done it: {a}-{b}.'],
  draw: ['It is over, and the points are shared: {a}-{b}.', 'The final whistle. It ends level at {a}-{b}.'],
  winpens: ['{w} win it on penalties!', 'The penalty shoot-out is over: {w} go through!'],
  extra: ['Level after ninety minutes, so we go to extra time.', 'Ninety minutes were not enough. Extra time it is.'],
  pens: ['Extra time could not separate them either. Penalties!', 'It will be settled from the penalty spot.'],
  penGoal: ['{name} scores from the spot.', 'Goal! {name} keeps his cool.', '{name} makes no mistake: the penalty is in.'],
  penSaved: ['The keeper saves the penalty! No goal for {name}.', 'Saved! {name} cannot beat the keeper.'],
  penMissed: ['{name} puts the penalty wide!', 'Missed! {name} cannot find the target.'],
  sub: ['A change: {on} comes on, and {off} goes off.', '{team} make a change: {off} off, {on} on.'],
  injury: ['{name} stays down. That looks like an injury.', '{name} is in some pain, and play has stopped.'],
  advantage: ['The referee plays the advantage. On we go.', 'Advantage! No whistle, play on.'],
  header: ['What a header!', 'He rose at just the right moment. A fine header!'],
  volley: ['First time, a wonderful volley!', 'He hit it before it touched the ground. What a volley!'],
  tackle: ['A well-timed challenge.', 'He wins the ball cleanly.', 'Good defending.'],
  beat: ['He goes past his man!', 'A lovely piece of skill.', 'He leaves his marker behind.']
};
var PRI = { goal: 3, level: 3, late: 3, hat: 3, own: 3, red: 3, red2: 3, win: 3, draw: 3, winpens: 3, penalty: 3, start: 2, second: 2, half: 2, extra: 2, pens: 2, save: 2, post: 2, penGoal: 2, penSaved: 2, penMissed: 2, card: 2, sub: 2, header: 2, volley: 2 };
var ODDS = { tackle: 0.14, beat: 0.2, foul: 0.7, advantage: 0.8 };      // small things are only sometimes worth a word
var GAP = { 1: 4.5, 2: 2.2, 3: 0 };      // seconds of quiet a line of each weight wants before it

/* Which kind of line an event calls for, and with what names; null for the many events that go without comment. */
function about(e, c) {
  var side = function (i) { return i === 0 ? c.home : i === 1 ? c.away : ''; }, o = { home: c.home, away: c.away, a: c.score[0], b: c.score[1], min: c.minute, after: c.minute <= 1 ? 'after a minute' : 'after ' + c.minute + ' minutes', name: e.name || '', team: side(e.team) };
  switch (e.type) {
    case 'start': case 'second': case 'half': case 'extra': case 'pens': case 'save': case 'post': case 'advantage': case 'tackle': case 'beat': return { key: e.type, o: o };
    case 'goal':
      var mine = 0; (c.goals || []).forEach(function (g) { if (!g.og && g.name === e.name && g.team === e.team) mine++; });
      var last = (c.goals || [])[(c.goals || []).length - 1]; if (last && last.assist && !e.og) o.assist = last.assist;
      return { key: e.og ? 'own' : mine >= 3 ? 'hat' : c.minute >= 85 ? 'late' : c.score[0] === c.score[1] ? 'level' : 'goal', o: o };
    case 'foul': return e.red ? null : { key: e.pen ? 'penalty' : e.card ? 'card' : 'foul', o: e.pen ? Object.assign(o, { team: side(1 - e.team) }) : o };      // a red card has its own event
    case 'red': return { key: e.second ? 'red2' : 'red', o: o };
    case 'offside': return { key: 'offside', o: o };
    case 'restart': return e.kind === 'corner' ? { key: 'corner', o: o } : null;
    case 'full': o.w = side(c.winner); return { key: c.winner < 0 ? 'draw' : c.pens ? 'winpens' : 'win', o: o };
    case 'pen': return { key: e.result === 'goal' ? 'penGoal' : e.result === 'saved' ? 'penSaved' : 'penMissed', o: o };
    case 'sub': o.on = e.on; o.off = e.off; return { key: 'sub', o: o };
    case 'injury': return { key: 'injury', o: o };
    case 'timed': return { key: e.kind === 'header' ? 'header' : 'volley', o: o };
  }
  return null;
}
function fill(tpl, o) { return tpl.replace(/\{(\w+)\}/g, function (m, k) { return o[k] === undefined || o[k] === null ? '' : String(o[k]); }).replace(/\s+/g, ' ').trim(); }

/* One commentator for one match. rng: the dice he picks his words with. */
function Booth(o) { this.rng = (o && o.rng) || Math.random; this.at = -99; this.pri = 0; this.was = {}; }
Booth.prototype = {
  /* e: an event of the match (or { type: 'start' } and { type: 'second' } from the game itself); c: { home, away, score, minute, goals,
     winner, pens }; now: the match time in seconds. Gives { text, pri, key } if he has something to say now, else null. */
  say: function (e, c, now) {
    var w = about(e, c); if (!w) return null;
    var pri = PRI[w.key] || 1, quiet = now - this.at;
    if (ODDS[w.key] !== undefined && this.rng() > ODDS[w.key]) return null;
    if (pri < 3 && quiet < (pri > this.pri ? Math.min(GAP[pri], 1.2) : GAP[pri])) return null;      // something bigger than what was just said waits less
    var list = L[w.key], k = Math.floor(this.rng() * list.length); if (list.length > 1 && k === this.was[w.key]) k = (k + 1) % list.length;
    this.was[w.key] = k; this.at = now; this.pri = pri;
    var text = fill(list[k], w.o); if (w.o.assist && w.key !== 'own' && this.rng() < 0.75) text += ' Assist: ' + w.o.assist + '.';
    return { text: text, pri: pri, key: w.key };
  }
};

var api = { Booth: Booth, LINES: L, about: about };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.Commentary = api;
})(typeof window !== 'undefined' ? window : globalThis);
