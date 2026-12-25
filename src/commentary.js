/* Floodlight Cup: the commentator. He is given what happens in a match, one event at a time, and says a line about some of it, in
   Turkish. The lines are this game's own. A name is always said bare, with nothing hung on the end of it, so that no name is ever
   bent the wrong way. Nothing here draws or makes a sound: the game shows the line and may read it out. */
(function (root) {
'use strict';

/* {name} scorer or offender, {team} his side, {home} {away} the two sides, {a} {b} the score, {min} the minute, {w} the winner. */
var L = {
  start: ['Ve maç başlıyor! {home} ile {away} karşı karşıya.', 'İlk düdük geldi. {home} - {away} maçında top oyunda.', 'Tribünler hazır, takımlar hazır. {home} - {away} başlıyor!'],
  second: ['İkinci yarı başladı.', 'Takımlar yeniden sahada, ikinci yarı başlıyor.', 'İkinci kırk beş dakika başladı.'],
  goal: ['GOOOL! {name}! {team} {min}. dakikada golü buldu. Skor {a}-{b}.', 'Gol! {name} affetmiyor! {home} {a}, {away} {b}.', 'Ağlar havalandı! Golün sahibi {name}. Skor {a}-{b}.', '{name}! Top ağlarda! {team} seviniyor, skor {a}-{b}.',
    'Ve gol! {name} işini bitirdi. {home} {a}, {away} {b}.'],
  level: ['Beraberlik geldi! {name} skoru eşitledi: {a}-{b}.', 'Gol ve beraberlik! {name} dengeyi sağladı, {a}-{b}.'],
  late: ['Son dakikalarda inanılmaz bir gol! {name}! Skor {a}-{b}.', 'Son dakika golü! {name} tribünleri ayağa kaldırdı, {a}-{b}.'],
  hat: ['Hat-trick! {name} bugün durdurulamıyor! Skor {a}-{b}.', 'Hat-trick tamam! {name} üçüncü golünü attı, {a}-{b}.'],
  own: ['Talihsiz bir an: {name} topu kendi kalesine gönderdi. Skor {a}-{b}.', 'Kendi kalesine! {name} için şanssız bir pozisyon, {a}-{b}.'],
  save: ['Kaleci harika kurtardı!', 'Top kalecide kaldı.', 'Müthiş bir kurtarış!', 'Kaleci gole izin vermedi.', 'Kaleci yerinde, tehlike geçti.'],
  post: ['Direk! Top direkten döndü!', 'Direk oyunda! Az kalsın gol oluyordu.', 'Direğe çarptı top, şanssızlık!'],
  foul: ['Hakem faul verdi.', 'Düdük geldi, faul.', 'Faul. Oyun durdu.'],
  card: ['Sarı kart: {name}.', 'Hakem kartına başvurdu. Sarı kart, {name}.', 'Sert müdahale, sarı kart çıktı: {name}.'],
  penalty: ['Penaltı! Hakem beyaz noktayı gösterdi!', 'Penaltı kararı! {team} için büyük tehlike.', 'Hakem tereddüt etmedi: penaltı!'],
  red2: ['İkinci sarı karttan kırmızı! {name} oyun dışı, {team} eksik kaldı.', 'İkinci sarı ve kırmızı kart: {name}. {team} bir kişi eksik.'],
  red: ['Kırmızı kart! {name} oyundan atıldı. {team} artık bir kişi eksik.', 'Hakem kırmızı kartını gösterdi! {name} soyunma odasına gidiyor.'],
  offside: ['Ofsayt. Bayrak kalktı.', 'Yardımcı hakem ofsaytı gördü.', 'Ofsayt var, atak kesildi.'],
  corner: ['Köşe vuruşu, {team} kullanacak.', '{team} korner kazandı.', 'Top kornerde. {team} ceza sahasına yığıldı.'],
  half: ['İlk yarı bitti. {home} {a}, {away} {b}.', 'Devre arası: {home} {a}, {away} {b}.'],
  win: ['Maç sona erdi! {w} sahadan {a}-{b} galip ayrılıyor.', 'Son düdük! Kazanan {w}. Skor {a}-{b}.', 'Bitti! {w} üç puanı aldı: {a}-{b}.'],
  draw: ['Maç bitti, puanlar paylaşıldı: {a}-{b}.', 'Son düdük geldi. Maç {a}-{b} berabere bitti.'],
  winpens: ['Penaltılar sonunda kazanan {w}!', 'Penaltı atışları bitti: turu geçen taraf {w}!'],
  extra: ['Normal süre berabere bitti, uzatmalara gidiyoruz.', 'Doksan dakika yetmedi. Uzatmalar oynanacak.'],
  pens: ['Uzatmalar da eşitliği bozmadı. Penaltılar!', 'Kazananı penaltı atışları belirleyecek.'],
  penGoal: ['{name} penaltıyı gole çevirdi.', 'Gol! {name} soğukkanlı vurdu.', '{name} şaşırmadı, penaltı gol.'],
  penSaved: ['Kaleci penaltıyı kurtardı! {name} gol yapamadı.', 'Kurtardı! {name} kaleciyi geçemedi.'],
  penMissed: ['{name} penaltıyı dışarı attı!', 'Kaçtı! {name} kaleyi bulamadı.'],
  sub: ['Oyuncu değişikliği: {on} oyuna giriyor, çıkan isim {off}.', '{team} değişiklik yaptı: {off} çıkıyor, {on} giriyor.'],
  injury: ['{name} yerde kaldı, sakatlık var gibi.', '{name} canı yanmış görünüyor, oyun durdu.'],
  advantage: ['Hakem avantaja bıraktı, oyun devam.', 'Avantaj! Düdük yok, devam.'],
  header: ['Ne kafa vuruşu!', 'Tam zamanında yükseldi, harika kafa!'],
  volley: ['Gelişine, harika bir vole!', 'Yere düşmeden vurdu, ne vole ama!'],
  tackle: ['Yerinde bir müdahale.', 'Topu temiz kaptı.', 'Güzel savunma.'],
  beat: ['Rakibini geçti!', 'Güzel çalım.', 'Adamını ekarte etti.']
};
var PRI = { goal: 3, level: 3, late: 3, hat: 3, own: 3, red: 3, red2: 3, win: 3, draw: 3, winpens: 3, penalty: 3, start: 2, second: 2, half: 2, extra: 2, pens: 2, save: 2, post: 2, penGoal: 2, penSaved: 2, penMissed: 2, card: 2, sub: 2, header: 2, volley: 2 };
var ODDS = { tackle: 0.14, beat: 0.2, foul: 0.7, advantage: 0.8 };      // small things are only sometimes worth a word
var GAP = { 1: 4.5, 2: 2.2, 3: 0 };      // seconds of quiet a line of each weight wants before it

/* Which kind of line an event calls for, and with what names; null for the many events that go without comment. */
function about(e, c) {
  var side = function (i) { return i === 0 ? c.home : i === 1 ? c.away : ''; }, o = { home: c.home, away: c.away, a: c.score[0], b: c.score[1], min: c.minute, name: e.name || '', team: side(e.team) };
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
    var text = fill(list[k], w.o); if (w.o.assist && w.key !== 'own' && this.rng() < 0.75) text += ' Asist: ' + w.o.assist + '.';
    return { text: text, pri: pri, key: w.key };
  }
};

var api = { Booth: Booth, LINES: L, about: about };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.Commentary = api;
})(typeof window !== 'undefined' ? window : globalThis);
