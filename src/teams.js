/* Floodlight Cup: the teams. Eight invented clubs, sixteen national teams and eighteen real clubs came first; thirty-six more
   clubs (the rest of the Süper Lig among them) and sixteen more national teams were added on the end in December 2026.
   The order matters: saved cups point at teams by their place in this list, so new teams only ever go on the end.
   Real clubs and countries appear by name, in plain kits of their colours: no badges, no kit designs, no sponsors.
   Their players are the real ones: each club's usual eleven of the 2026-27 season with their shirt numbers, and each
   country's usual eleven from the autumn 2026 internationals wearing 1 to 11. The figures on the pitch stay generic
   drawings, not likenesses. The player can type any names they like instead. The invented clubs' cheers were written for
   this game; the real teams shout a short, well-known rallying cry of their fans (never a song's words or tune).
   A cheer is [words on the banner, how the crowd says them]. The second part is only needed where the spelling is not
   phonetic. It uses Turkish letter values, one vowel to a syllable: c as in jam, ç as in chip, ş as in ship, y as in yes. */
(function (root) {
'use strict';

var NUMS = [1, 2, 4, 5, 3, 7, 6, 8, 11, 9, 10];
var A = ['Var', 'Kel', 'Dor', 'Mar', 'Tan', 'Oss', 'Bel', 'Rin', 'Hal', 'Jor', 'Sev', 'Lun', 'Cas', 'Bro', 'Fen', 'Gal', 'Nor', 'Pry', 'Quin', 'Ras', 'Tol', 'Ulm', 'Vey', 'Wim', 'Yar', 'Zel', 'Ard', 'Eck', 'Ib', 'Okk'];
var B = ['en', 'ov', 'ik', 'ar', 'ell', 'ano', 'ert', 'is', 'ade', 'um', 'or', 'ax', 'ley', 'mund', 'ric', 'ski', 'ton', 'vik', 'wen', 'zo', 'ino', 'ara', 'eth'];

function names(seed) {
  var rng = root.Sim.makeRng(seed * 7919 + 13), used = {}, out = [];
  while (out.length < 11) {
    var n = A[Math.floor(rng() * A.length)] + B[Math.floor(rng() * B.length)];
    if (used[n]) continue; used[n] = 1;
    out.push({ name: n, num: NUMS[out.length], look: Math.floor(rng() * 20) });
  }
  return out;
}

/* kit: shirt, trim (second shirt colour), shorts, socks, pattern. alt is the change shirt for colour clashes. */
var TEAMS = [
  { id: 'hbc', cheer: ["Raise the anchor, City, sail!", "reyz di æn-kər, si-ti seyl"], name: 'Harbor City', short: 'HBC', formation: '4-3-3', rating: { att: 84, mid: 82, def: 80, gk: 82 },
    kit: { shirt: '#1b3f9c', trim: '#f4f6fb', shorts: '#f4f6fb', socks: '#1b3f9c', pattern: 'plain' }, alt: { shirt: '#f4f6fb', trim: '#1b3f9c', shorts: '#1b3f9c', socks: '#f4f6fb', pattern: 'sash' }, gk: '#ff7a1a' },
  { id: 'red', cheer: ["Red on the moor, give us one more!", "red on də mor, giv as wan mor"], name: 'Redmoor Athletic', short: 'RED', formation: '4-4-2', rating: { att: 82, mid: 80, def: 84, gk: 80 },
    kit: { shirt: '#d0222e', trim: '#16171c', shorts: '#16171c', socks: '#d0222e', pattern: 'stripes' }, alt: { shirt: '#e9eaee', trim: '#d0222e', shorts: '#e9eaee', socks: '#e9eaee', pattern: 'plain' }, gk: '#b8f02a' },
  { id: 'ngr', cheer: ["Open the gate, Rovers can't wait!", "ow-pən də geyt, row-vəz kænt weyt"], name: 'Northgate Rovers', short: 'NGR', formation: '4-4-2', rating: { att: 78, mid: 79, def: 77, gk: 78 },
    kit: { shirt: '#f3f2ea', trim: '#0f7a43', shorts: '#f3f2ea', socks: '#0f7a43', pattern: 'hoops' }, alt: { shirt: '#103a2a', trim: '#f3f2ea', shorts: '#103a2a', socks: '#103a2a', pattern: 'plain' }, gk: '#ffd21a' },
  { id: 'sol', cheer: ["Here comes the heat, on your feet!", "hir kamz də hit, on yor fit"], name: 'Solara', short: 'SOL', formation: '4-2-3-1', rating: { att: 81, mid: 77, def: 74, gk: 76 },
    kit: { shirt: '#f58a14', trim: '#1a1a1f', shorts: '#1a1a1f', socks: '#f58a14', pattern: 'plain' }, alt: { shirt: '#1a1a1f', trim: '#f58a14', shorts: '#1a1a1f', socks: '#1a1a1f', pattern: 'sash' }, gk: '#35d0ff' },
  { id: 'irv', cheer: ["Strike the iron, hear it ring!", "strayk di ay-ən, hir it ring"], name: 'Ironvale United', short: 'IRV', formation: '3-5-2', rating: { att: 76, mid: 79, def: 81, gk: 83 },
    kit: { shirt: '#6ec1ee', trim: '#16284f', shorts: '#16284f', socks: '#6ec1ee', pattern: 'halves' }, alt: { shirt: '#f1e6c8', trim: '#16284f', shorts: '#16284f', socks: '#f1e6c8', pattern: 'plain' }, gk: '#f04fa0' },
  { id: 'kes', cheer: ["Wings out wide, Kestrels glide!", "wingz awt wayd, kes-trəlz glayd"], name: 'Kestrel Park', short: 'KES', formation: '4-3-3', rating: { att: 75, mid: 75, def: 73, gk: 74 },
    kit: { shirt: '#6a2da8', trim: '#f2c230', shorts: '#6a2da8', socks: '#f2c230', pattern: 'sash' }, alt: { shirt: '#f2c230', trim: '#6a2da8', shorts: '#6a2da8', socks: '#f2c230', pattern: 'plain' }, gk: '#3ee08a' },
  { id: 'gsm', cheer: ["Gold on the tide, Mariners' pride!", "gold on də tayd, mæ-ri-nəz prayd"], name: 'Goldsand Mariners', short: 'GSM', formation: '4-3-3', rating: { att: 86, mid: 85, def: 79, gk: 80 },
    kit: { shirt: '#f4cf1f', trim: '#12489a', shorts: '#12489a', socks: '#f4cf1f', pattern: 'plain' }, alt: { shirt: '#12489a', trim: '#f4cf1f', shorts: '#12489a', socks: '#12489a', pattern: 'plain' }, gk: '#9b5cff' },
  { id: 'bpw', cheer: ["Out of the pines, hold the line!", "awt əv də paynz, hold də layn"], name: 'Blackpine Wanderers', short: 'BPW', formation: '4-4-2', rating: { att: 77, mid: 74, def: 79, gk: 76 },
    kit: { shirt: '#1b1c22', trim: '#d9dbe2', shorts: '#1b1c22', socks: '#1b1c22', pattern: 'stripes' }, alt: { shirt: '#d9dbe2', trim: '#1b1c22', shorts: '#d9dbe2', socks: '#d9dbe2', pattern: 'hoops' }, gk: '#ff4d3d' }
];
TEAMS.forEach(function (t, i) { t.players = names(i + 1); t.group = 'club'; });

var W = '#f5f7fb', K = '#16171c', NAVY = '#1c2a5a', RED = '#d4202c', GRN = '#0f7a43', YEL = '#f6c21a';
function kit(shirt, trim, shorts, socks, pattern, sleeve) { return { shirt: shirt, trim: trim, shorts: shorts, socks: socks, pattern: pattern || 'plain', sleeve: sleeve || shirt }; }
/* Listed in the order of FIFA's November 2026 men's ranking; overall ratings step down in that order. */
var NATIONS = [
  { id: 'esp', cheer: ["¡Vamos España, vamos España!", "ba-mos es-pa-nya, ba-mos es-pa-nya"], name: 'Spain', short: 'ESP', kit: kit('#c8102e', YEL, NAVY, NAVY), alt: kit(W, '#c8102e', W, W), gk: '#35d0ff' },
  { id: 'arg', cheer: ["¡Argentina, Argentina!", "ar-hen-ti-na, ar-hen-ti-na"], name: 'Argentina', short: 'ARG', kit: kit('#79bfea', W, K, W, 'stripes'), alt: kit(NAVY, '#79bfea', NAVY, NAVY), gk: '#b8f02a' },
  { id: 'fra', cheer: ["Allez les Bleus, allez les Bleus !", "a-le le blö, a-le le blö"], name: 'France', short: 'FRA', kit: kit('#21409a', W, W, RED), alt: kit(W, '#21409a', '#21409a', W), gk: '#ffd21a' },
  { id: 'eng', cheer: ["Come on England, come on England!", "kam on ing-lənd, kam on ing-lənd"], name: 'England', short: 'ENG', kit: kit(W, RED, NAVY, W), alt: kit(RED, W, RED, RED), gk: '#3ee08a' },
  { id: 'mar', cheer: ["Dima Maghrib, dima Maghrib!", "di-ma mag-rib, di-ma mag-rib"], name: 'Morocco', short: 'MAR', kit: kit('#c1272d', GRN, '#c1272d', GRN), alt: kit(W, GRN, W, W, 'sash'), gk: '#ffd21a' },
  { id: 'por', cheer: ["Força Portugal, força Portugal!", "for-sa por-tu-gal, for-sa por-tu-gal"], name: 'Portugal', short: 'POR', kit: kit('#a3122b', YEL, GRN, '#a3122b'), alt: kit(W, '#a3122b', W, W), gk: '#35d0ff' },
  { id: 'bra', cheer: ["Brasil, Brasil, Brasil, Brasil!", "bra-ziw bra-ziw, bra-ziw bra-ziw"], name: 'Brazil', short: 'BRA', kit: kit('#f7d417', '#1f8a43', '#2053b4', W), alt: kit('#2053b4', '#f7d417', W, '#2053b4'), gk: '#9b5cff' },
  { id: 'bel', cheer: ["Allez la Belgique, allez la Belgique !", "a-le la bel-jik, a-le la bel-jik"], name: 'Belgium', short: 'BEL', kit: kit(RED, K, K, YEL), alt: kit(W, RED, W, W), gk: '#3ee08a' },
  { id: 'ned', cheer: ["Hup Holland, hup Holland!", "hüp ho-lant, hüp ho-lant"], name: 'Netherlands', short: 'NED', kit: kit('#f36c21', K, '#f36c21', '#f36c21'), alt: kit(NAVY, '#f36c21', NAVY, NAVY), gk: '#35d0ff' },
  { id: 'ger', cheer: ["Deutschland, Deutschland, Deutschland, Deutschland!", "doyç-lant doyç-lant, doyç-lant doyç-lant"], name: 'Germany', short: 'GER', kit: kit(W, K, K, W), alt: kit(K, RED, K, K), gk: '#ff7a1a' },
  { id: 'ita', cheer: ["Italia, Italia, forza Azzurri!", "i-ta-lya, i-ta-lya, for-tsa a-dzu-ri"], name: 'Italy', short: 'ITA', kit: kit('#2565c7', W, W, '#2565c7'), alt: kit(W, '#2565c7', '#2565c7', W), gk: '#ffd21a' },
  { id: 'cro', cheer: ["Hrvatska, Hrvatska!", "hır-vat-ska, hır-vat-ska"], name: 'Croatia', short: 'CRO', kit: kit(W, RED, W, '#21409a', 'stripes'), alt: kit(NAVY, RED, NAVY, NAVY), gk: '#3ee08a' },
  { id: 'usa', cheer: ["U-S-A! U-S-A!", "yu es ey, yu es ey"], name: 'USA', short: 'USA', kit: kit(NAVY, RED, W, NAVY), alt: kit(W, NAVY, NAVY, W), gk: '#ff7a1a' },
  { id: 'jpn', cheer: ["Nippon, Nippon, Nippon, Nippon!", "nip-pon nip-pon, nip-pon nip-pon"], name: 'Japan', short: 'JPN', kit: kit('#223a8f', W, '#223a8f', '#223a8f'), alt: kit(W, RED, W, W), gk: '#ffd21a' },
  { id: 'sen', cheer: ["Allez les Lions, allez les Lions !", "a-le le lyon, a-le le lyon"], name: 'Senegal', short: 'SEN', kit: kit(W, GRN, W, W), alt: kit(YEL, GRN, YEL, YEL), gk: '#f04fa0' },
  { id: 'tur', cheer: ["Türkiye, Türkiye!"], name: 'Türkiye', short: 'TUR', lang: 'tr', kit: kit('#d81e2c', W, '#d81e2c', '#d81e2c'), alt: kit(W, '#d81e2c', W, W), gk: '#35d0ff' }
];
/* Real clubs, in the order of UEFA's five-year club coefficient table in December 2026; overall ratings step down in that order. */
var CLUBS = [
  { id: 'bay', cheer: ["Mia san mia, mia san mia!", "mi-a zan mi-a, mi-a zan mi-a"], name: 'Bayern München', short: 'BAY', lang: 'de', kit: kit('#d8122c', W, '#d8122c', '#d8122c'), alt: kit(W, '#d8122c', W, W), gk: '#3ee08a' },
  { id: 'ars', cheer: ["Arsenal, Arsenal, come on you Gunners!", "a-sə-nəl, a-sə-nəl, kam on yu ga-nəz"], name: 'Arsenal', short: 'ARS', kit: kit('#e0202b', W, W, '#e0202b', 'plain', W), alt: kit('#f3d43b', NAVY, NAVY, '#f3d43b'), gk: '#35d0ff' },
  { id: 'rma', cheer: ["¡Hala Madrid, hala Madrid!", "a-la ma-drid, a-la ma-drid"], name: 'Real Madrid', short: 'RMA', lang: 'es', kit: kit(W, '#c9a227', W, W), alt: kit('#1d2456', '#c9a227', '#1d2456', '#1d2456'), gk: '#b8f02a' },
  { id: 'par', cheer: ["Ici c'est Paris, ici c'est Paris !", "i-si se pa-ri, i-si se pa-ri"], name: 'Paris Saint-Germain', short: 'PAR', lang: 'fr', kit: kit('#14224f', RED, '#14224f', '#14224f'), alt: kit(W, RED, W, W), gk: '#ffd21a' },
  { id: 'int', cheer: ["Inter, Inter, forza Inter!", "in-ter, in-ter, for-tsa in-ter"], name: 'Inter', short: 'INT', lang: 'it', kit: kit('#1557b8', '#101216', '#101216', '#101216', 'stripes'), alt: kit(W, '#1557b8', W, W), gk: '#b8f02a' },
  { id: 'bar', cheer: ["Visca el Barça, visca Catalunya!", "bis-kəl bar-sa, bis-ka ka-ta-lu-nya"], name: 'Barcelona', short: 'BAR', lang: 'ca', kit: kit('#1d3f94', '#a41440', '#1d3f94', '#1d3f94', 'stripes'), alt: kit('#f2cf2e', '#a41440', '#f2cf2e', '#f2cf2e'), gk: '#3ee08a' },
  { id: 'mci', cheer: ["Come on City, come on City!", "kam on si-ti, kam on si-ti"], name: 'Manchester City', short: 'MCI', kit: kit('#7cc3ee', W, W, '#7cc3ee'), alt: kit('#20222b', '#7cc3ee', '#20222b', '#20222b'), gk: '#ff7a1a' },
  { id: 'liv', cheer: ["Liverpool, Liverpool, come on you Reds!", "li-və-pul, li-və-pul, kam on yu redz"], name: 'Liverpool', short: 'LIV', kit: kit('#c8102e', W, '#c8102e', '#c8102e'), alt: kit(W, '#c8102e', K, W), gk: '#b8f02a' },
  { id: 'dor', cheer: ["Borussia, Borussia, BVB!", "bo-ru-sya, bo-ru-sya, be faw be"], name: 'Borussia Dortmund', short: 'DOR', lang: 'de', kit: kit('#fbd914', K, K, '#fbd914'), alt: kit(K, '#fbd914', K, K), gk: '#35d0ff' },
  { id: 'atl', cheer: ["¡Aúpa Atleti, aúpa Atleti!", "a-u-pa at-le-ti, a-u-pa at-le-ti"], name: 'Atlético Madrid', short: 'ATL', lang: 'es', kit: kit('#d0202e', W, '#243a83', '#d0202e', 'stripes'), alt: kit(NAVY, '#d0202e', NAVY, NAVY), gk: '#ffd21a' },
  { id: 'che', cheer: ["Chelsea, Chelsea, come on Chelsea!", "çel-si, çel-si, kam on çel-si"], name: 'Chelsea', short: 'CHE', kit: kit('#1a4bb5', W, '#1a4bb5', W), alt: kit('#ffce2e', '#1a4bb5', '#1a4bb5', '#ffce2e'), gk: '#ff7a1a' },
  { id: 'mun', cheer: ["United, United, come on United!", "yu-nay-tid, yu-nay-tid, kam on yu-nay-tid"], name: 'Manchester United', short: 'MUN', kit: kit('#da1f2c', K, W, K), alt: kit(W, '#da1f2c', K, W), gk: '#35d0ff' },
  { id: 'fen', cheer: ["En büyük Fener, başka büyük yok!"], name: 'Fenerbahçe', short: 'FEN', lang: 'tr', kit: kit('#f7d117', '#17265c', '#17265c', '#f7d117', 'stripes'), alt: kit(W, '#17265c', W, W), gk: '#3ee08a' },
  { id: 'mil', cheer: ["Milan, Milan, forza Milan!", "mi-lan, mi-lan, for-tsa mi-lan"], name: 'Milan', short: 'MIL', lang: 'it', kit: kit('#cf1e2b', '#121318', W, '#121318', 'stripes'), alt: kit(W, '#cf1e2b', W, W), gk: '#ffd21a' },
  { id: 'juv', cheer: ["Forza Juve, fino alla fine!", "for-tsa yu-ve, fi-no al-la fi-ne"], name: 'Juventus', short: 'JUV', lang: 'it', kit: kit(W, '#121318', W, W, 'stripes'), alt: kit('#2b56b8', YEL, '#2b56b8', '#2b56b8'), gk: '#ff7a1a' },
  { id: 'gal', cheer: ["Galatasaray, Cim Bom Bom!"], name: 'Galatasaray', short: 'GAL', lang: 'tr', kit: kit('#a3161f', '#f7b21c', '#a3161f', '#a3161f', 'halves'), alt: kit(W, '#a3161f', W, W), gk: '#35d0ff' },
  { id: 'bes', cheer: ["Kartal gol gol gol, Kartal gol!"], name: 'Beşiktaş', short: 'BEŞ', lang: 'tr', kit: kit(K, W, K, W, 'stripes'), alt: kit('#c4161c', K, K, '#c4161c'), gk: '#ffd21a' },
  { id: 'tra', cheer: ["Bize her yer Trabzon, bize her yer Trabzon!"], name: 'Trabzonspor', short: 'TRA', lang: 'tr', kit: kit('#7d1a35', '#5fb2e6', '#5fb2e6', '#7d1a35', 'stripes'), alt: kit(W, '#7d1a35', W, W), gk: '#ffd21a' }
];
var OVERALL = [88, 87, 87, 86, 85, 85, 85, 84, 84, 83, 82, 82, 81, 81, 80, 80];
var OVERALL_CLUBS = [89, 88, 88, 88, 87, 87, 86, 86, 85, 85, 84, 83, 83, 82, 82, 81, 79, 78];
var TILT = [[1, 0, -1, 0], [0, 1, 0, -1], [-1, 0, 1, 0], [0, -1, 0, 1]];
/* Line-ups as of December 2026: shape, then shirt number and name from the goalkeeper forward, right to left in each line.
   Clubs: the most-used players of 2026-27 so far (starting11.com squad pages, 18 to 22 December 2026), with a few first
   choices back from injury. Countries: the most-used and latest elevens of autumn 2026, numbered 1 to 11. */
var AS_OF = 'December 2026';
var XI = {
  esp: "4-2-3-1|1 Unai Simón, 2 Pubill, 4 Cubarsí, 5 Laporte, 3 Cucurella, 6 Rodri, 8 Fabián Ruiz, 7 Yamal, 10 Pedri, 11 Baena, 9 Oyarzabal",
  arg: "4-3-3|1 Emi Martínez, 2 Giay, 4 Romero, 6 Lisandro, 3 Tagliafico, 5 Enzo, 7 De Paul, 8 Mac Allister, 10 Messi, 9 Lautaro, 11 Álvarez",
  fra: "4-2-3-1|1 Maignan, 2 Koundé, 4 Saliba, 5 Upamecano, 3 Truffert, 6 Koné, 8 Rabiot, 7 Dembélé, 11 Olise, 9 Barcola, 10 Mbappé",
  eng: "4-2-3-1|1 Pickford, 2 Konsa, 5 Quansah, 6 Guéhi, 3 O'Reilly, 4 Rice, 8 Anderson, 7 Rogers, 10 Bellingham, 11 Gordon, 9 Kane",
  mar: "4-2-3-1|1 Bounou, 2 Hakimi, 5 Diop, 4 Riad, 3 Mazraoui, 6 El Aynaoui, 8 Bouaddi, 10 Brahim Díaz, 7 El Khannouss, 11 Ounahi, 9 Saibari",
  por: "4-2-3-1|1 Diogo Costa, 2 Cancelo, 4 Rúben Dias, 5 Veiga, 3 Nuno Mendes, 6 Vitinha, 8 João Neves, 11 Pedro Neto, 10 B. Fernandes, 9 João Félix, 7 Ronaldo",
  bra: "4-2-3-1|1 Alisson, 2 Danilo, 4 Marquinhos, 3 Gabriel, 6 D. Santos, 5 Casemiro, 8 Guimarães, 9 Rayan, 10 Paquetá, 7 Vinícius, 11 Raphinha",
  bel: "4-2-3-1|1 Courtois, 2 Castagne, 4 Ngoy, 5 Mechele, 3 De Cuyper, 8 Tielemans, 6 Raskin, 11 Trossard, 7 De Bruyne, 10 Doku, 9 De Ketelaere",
  ned: "4-3-3|1 Verbruggen, 2 Dumfries, 3 Van Hecke, 4 Van Dijk, 5 Van de Ven, 6 De Jong, 10 Reijnders, 8 Gravenberch, 7 Summerville, 9 Malen, 11 Gakpo",
  ger: "4-3-3|1 Neuer, 2 Treu, 4 Tah, 5 Schlotterbeck, 3 Brown, 8 Pavlović, 6 Kimmich, 7 Nmecha, 11 Sané, 9 Havertz, 10 Wirtz",
  ita: "4-4-2|1 Donnarumma, 2 Kayode, 4 Scalvini, 5 Bastoni, 3 Calafiori, 7 Frattesi, 8 Barella, 6 Tonali, 10 Fagioli, 9 Esposito, 11 Kean",
  cro: "4-2-3-1|1 Livaković, 2 Stanišić, 5 Vušković, 6 Šutalo, 3 Gvardiol, 10 Modrić, 8 Kovačić, 7 Baturina, 11 Sučić, 4 Perišić, 9 Beljo",
  usa: "3-5-2|1 Freese, 2 Freeman, 5 Richards, 4 Ream, 7 Dest, 8 McKennie, 6 Adams, 11 Tillman, 3 Robinson, 9 Balogun, 10 Pulisic",
  jpn: "3-5-2|1 Suzuki, 2 Seko, 5 Itakura, 4 Ito, 7 Doan, 8 Tanaka, 6 Sano, 10 Kamada, 3 Nakamura, 11 Maeda, 9 Ueda",
  sen: "4-2-3-1|1 Y. Diouf, 2 Diatta, 4 M. Sarr, 5 Niakhaté, 3 E. Diouf, 6 P. Gueye, 8 I. Gueye, 7 I. Sarr, 11 Camara, 10 Mané, 9 Jackson",
  tur: "4-2-3-1|1 Çakır, 2 Çelik, 3 Demiral, 4 Bardakcı, 5 Kadıoğlu, 10 Çalhanoğlu, 6 Kökçü, 8 Güler, 11 Yıldız, 7 Aktürkoğlu, 9 Barış Alper",
  bay: "4-2-3-1|1 Neuer, 27 Laimer, 2 Upamecano, 4 Tah, 44 Stanišić, 6 Kimmich, 45 Pavlović, 17 Olise, 10 Musiala, 14 Luis Díaz, 9 Kane",
  ars: "4-3-3|1 Raya, 4 White, 15 Konsa, 6 Gabriel, 33 Calafiori, 41 Rice, 39 Guimarães, 8 Ødegaard, 7 Saka, 29 Havertz, 20 Madueke",
  rma: "4-3-3|1 Courtois, 8 Valverde, 16 Konaté, 4 Huijsen, 17 Cucurella, 14 Tchouaméni, 15 Güler, 5 Bellingham, 25 Diomande, 10 Mbappé, 7 Vinícius",
  par: "4-3-3|39 Safonov, 2 Hakimi, 5 Marquinhos, 51 Pacho, 25 Nuno Mendes, 17 Vitinha, 33 Zaïre-Emery, 87 João Neves, 14 Doué, 10 Dembélé, 7 Kvaratskhelia",
  int: "3-5-2|1 J. Martínez, 31 Bisseck, 25 Akanji, 95 Bastoni, 17 Diouf, 23 Barella, 20 Çalhanoğlu, 8 Sučić, 32 Dimarco, 9 Thuram, 10 Lautaro",
  bar: "4-2-3-1|1 Joan García, 23 Koundé, 5 Cubarsí, 18 G. Martín, 2 Cancelo, 16 Rodri, 8 Pedri, 10 Yamal, 7 Fermín, 17 Gordon, 11 Raphinha",
  mci: "4-2-3-1|1 Donnarumma, 45 Khusanov, 3 Dias, 6 Guéhi, 24 Gvardiol, 5 Anderson, 17 Fernández, 47 Foden, 10 Cherki, 11 Doku, 9 Haaland",
  liv: "4-2-3-1|1 Alisson, 33 Araújo, 5 Jacquet, 4 Van Dijk, 6 Kerkez, 10 Mac Allister, 8 Szoboszlai, 29 Barcola, 7 Wirtz, 18 Gakpo, 9 Isak",
  dor: "3-5-2|1 Kobel, 22 Gadou, 3 Anton, 4 Schlotterbeck, 26 Ryerson, 8 Nmecha, 25 Veerman, 7 Jobe, 24 Svensson, 9 Guirassy, 14 Beier",
  atl: "4-4-2|13 Oblak, 14 Llorente, 18 Pubill, 17 Hancko, 22 Grimaldo, 20 G. Simeone, 8 Barrios, 6 Koke, 10 Baena, 7 Kang-in, 19 Álvarez",
  che: "4-2-3-1|1 Martínez, 27 Gusto, 34 Acheampong, 6 Colwill, 29 Chavarría, 25 Caicedo, 45 Lavia, 7 Neto, 10 Palmer, 17 Rogers, 9 João Pedro",
  mun: "4-2-3-1|1 Lammens, 15 Yoro, 5 Maguire, 6 L. Martínez, 2 Dalot, 18 Tielemans, 37 Mainoo, 19 Mbeumo, 8 B. Fernandes, 16 Amad, 10 Cunha",
  fen: "4-2-3-1|31 Ederson, 27 Semedo, 37 Škriniar, 15 Aké, 3 Brown, 91 Kanté, 6 Guendouzi, 70 Aydın, 11 Greenwood, 7 Aktürkoğlu, 19 Muriqi",
  mil: "3-5-2|16 Maignan, 5 De Winter, 34 Gila, 31 Pavlović, 22 Moreira, 80 Musah, 14 Modrić, 12 Rabiot, 33 Bartesaghi, 9 Ramos, 11 Pulisic",
  juv: "3-5-2|25 Vicario, 15 Kalulu, 3 Bremer, 26 Lucumí, 2 Çelik, 22 McKennie, 12 Douglas Luiz, 8 Koopmeiners, 20 Cambiaso, 9 Kolo Muani, 10 Yıldız",
  gal: "4-2-3-1|1 Çakır, 7 Sallai, 6 Sánchez, 42 Bardakcı, 4 Jakobs, 34 Torreira, 8 Sara, 11 Akgün, 83 Batrakov, 53 Barış Alper, 45 Osimhen",
  bes: "4-2-3-1|1 Nübel, 62 Murillo, 12 Agbadou, 53 Topçu, 33 R. Yılmaz, 6 Özcan, 10 Kökçü, 18 Černý, 15 Olaitan, 19 Trossard, 28 Vlahović",
  tra: "4-2-3-1|24 Onana, 20 Pina, 15 Savić, 27 Nwaiwu, 55 Cabral, 6 Fabinho, 57 Kabasakal, 10 Salah, 7 Muçi, 70 Saviolo, 30 Onuachu"
};
/* Each real player's own rating, in line-up order: overall, then pace, shooting, passing, dribbling, defending and physical
   (for a keeper: diving, handling, kicking, reflexes, speed, positioning). They follow the public player ratings of
   EA SPORTS FC 27 as read in December 2026; '~' and a number is my own estimate of an overall that was not found there.
   Made by tools/ratings.js. */
var RATED = {
  esp: '85 84 81 76 85 49 82,81 79 56 71 74 81 82,86 78 44 69 77 85 81,84 53 52 76 70 85 79,86 75 64 79 78 84 78,90 62 78 86 81 85 81,86 60 77 83 82 77 73,90 86 84 87 93 38 61,90 76 75 89 91 77 75,83 78 75 83 82 66 68,84 71 86 81 84 45 74',
  arg: '85 83 81 82 85 50 85,~76,82 64 48 62 64 83 81,82 66 59 76 75 82 75,78 68 56 70 75 77 76,86 68 78 86 83 74 76,83 75 77 83 83 75 83,84 61 81 83 82 77 74,89 76 87 89 90 33 63,87 80 88 76 85 51 74,86 86 86 82 87 58 77',
  fra: '87 83 86 81 89 64 84,85 82 53 74 78 83 83,88 77 41 68 73 90 82,87 80 45 65 75 86 83,80 83 57 73 75 76 73,81 74 74 77 83 77 83,85 81 79 81 81 78 85,90 90 89 83 93 55 70,90 83 82 89 91 47 69,85 92 76 78 84 39 67,91 96 91 80 92 29 76',
  eng: '85 84 80 89 87 57 82,84 71 55 72 75 86 80,77 80 48 62 69 77 76,85 69 46 70 72 85 82,83 83 70 78 79 81 81,88 72 75 86 81 85 84,84 68 71 83 82 81 78,84 76 82 82 84 67 78,90 79 86 83 88 79 85,82 91 78 77 82 50 71,90 62 94 83 82 49 83',
  mar: '82 80 82 76 86 38 81,88 92 79 81 82 82 81,75 57 37 55 57 75 78,74 61 32 63 63 74 73,80 74 64 76 78 78 71,77 64 63 76 76 72 75,80 75 56 74 79 75 76,81 80 73 78 84 33 63,78 81 66 76 83 38 56,79 77 73 78 82 68 72,83 83 78 77 83 55 82',
  por: '86 85 84 86 84 35 84,83 84 72 84 85 77 72,87 58 44 69 69 87 83,78 78 60 73 72 77 82,89 94 77 80 86 84 80,90 72 81 88 91 75 70,88 72 75 84 87 86 82,81 91 76 77 82 40 70,89 67 85 92 85 68 75,83 81 81 79 84 45 71,84 67 88 75 78 33 75',
  bra: '87 85 87 82 86 50 86,~80,87 74 56 75 73 89 78,89 64 44 64 66 91 84,~79,83 35 74 80 69 83 78,86 59 75 85 84 80 80,79 85 78 74 80 35 74,~82,89 93 85 80 91 31 71,88 91 86 85 87 54 76',
  bel: '90 87 89 78 90 46 90,75 66 56 70 72 73 71,77 79 49 63 71 77 78,78 39 40 57 59 81 79,78 76 73 80 77 73 72,85 53 79 85 80 76 70,79 73 69 76 78 75 74,82 76 82 79 85 30 59,85 59 82 89 84 66 67,84 91 75 78 88 40 72,81 73 78 81 82 57 67',
  ned: '81 80 77 81 84 50 81,83 82 70 74 79 78 87,81 54 47 75 70 82 80,88 70 60 72 70 89 85,81 90 60 65 72 80 81,86 77 70 85 84 77 77,84 75 78 81 83 71 76,85 79 76 81 83 80 80,78 89 74 70 82 36 54,83 86 83 73 85 38 68,82 77 83 80 81 47 74',
  ger: '81 80 80 87 78 31 82,~76,87 62 38 60 63 87 86,87 81 60 76 74 86 84,81 90 60 76 83 73 59,83 66 68 82 82 79 79,88 71 73 90 84 81 79,85 83 78 78 84 82 88,80 84 79 78 83 29 65,81 69 79 77 80 48 72,86 77 79 86 88 54 61',
  ita: '89 90 83 72 90 46 88,81 81 49 72 76 78 80,79 73 36 59 62 80 80,86 74 47 76 78 86 82,82 71 68 76 77 80 78,80 80 77 77 80 73 74,87 77 78 84 86 81 72,85 79 74 82 80 81 84,76 78 65 79 80 71 60,77 59 78 71 73 38 75,82 85 82 59 81 41 74',
  cro: '78 78 75 70 80 56 78,80 76 46 69 71 81 75,81 54 62 62 65 83 82,76 72 32 63 71 75 78,85 78 70 76 77 85 82,85 65 75 87 86 73 59,81 57 74 80 81 73 68,79 76 72 79 83 62 58,78 73 71 77 81 64 78,81 74 80 81 79 68 77,78 63 80 55 72 31 76',
  usa: '~74,~73,80 65 27 60 66 81 78,~74,79 87 60 75 83 72 75,80 78 74 79 79 79 81,79 77 60 73 76 79 75,79 67 77 77 80 67 76,80 88 57 74 76 76 76,80 84 80 63 78 24 71,83 87 83 81 84 47 60',
  jpn: '76 76 75 76 76 56 74,74 64 42 66 70 74 78,76 65 56 62 73 76 75,78 74 57 71 72 80 72,80 76 71 77 84 44 64,76 67 70 74 77 72 68,81 81 59 68 81 83 76,79 68 75 79 80 67 66,76 85 74 70 77 41 75,78 92 77 70 76 64 77,78 74 78 62 73 30 73',
  sen: '76 79 73 74 78 50 72,~76,77 68 38 58 57 78 75,81 68 49 65 64 82 81,78 79 67 73 75 74 75,80 72 73 75 78 78 82,79 58 60 72 72 80 69,81 87 80 76 80 40 69,80 79 69 82 79 71 72,82 81 81 78 85 44 75,79 76 77 69 79 40 76',
  tur: '80 80 76 81 82 54 80,79 74 59 72 73 76 77,80 72 41 53 61 80 83,79 55 50 70 69 79 85,80 79 68 76 80 76 67,85 68 81 85 82 81 68,82 72 80 84 80 70 80,83 77 79 85 84 55 57,84 85 81 79 85 59 70,79 86 76 75 79 42 58,80 93 75 72 80 69 86',
  bay: '81 80 80 87 78 31 82,85 86 69 78 77 81 77,87 80 45 65 75 86 83,87 62 38 60 63 87 86,80 76 46 69 71 81 75,88 71 73 90 84 81 79,83 66 68 82 82 79 79,90 83 82 89 91 47 69,87 79 81 79 90 62 65,88 82 82 83 87 44 74,90 62 94 83 82 49 83',
  ars: '88 87 86 88 88 58 86,81 68 49 75 75 81 77,84 71 55 72 75 86 80,89 64 44 64 66 91 84,82 71 68 76 77 80 78,88 72 75 86 81 85 84,86 59 75 85 84 80 80,86 65 78 88 87 66 63,87 79 82 85 87 60 73,81 69 79 77 80 48 72,80 88 75 74 83 45 69',
  rma: '90 87 89 78 90 46 90,87 90 84 83 81 81 85,84 77 34 65 68 84 85,81 72 55 72 72 82 77,86 75 64 79 78 84 78,84 74 70 79 77 83 82,83 77 79 85 84 55 57,90 79 86 83 88 79 85,84 93 77 75 87 47 70,91 96 91 80 92 29 76,89 93 85 80 91 31 71',
  par: '83 82 76 80 86 50 83,88 92 79 81 82 82 81,87 74 56 75 73 89 78,89 80 34 63 65 90 86,89 94 77 80 86 84 80,90 72 81 88 91 75 70,83 79 71 78 81 79 85,88 72 75 84 87 86 82,86 83 81 79 90 55 80,90 90 89 83 93 55 70,89 86 85 84 90 59 81',
  int: '~80,78 78 57 64 72 77 80,83 75 48 70 74 84 81,86 74 47 76 78 86 82,~77,87 77 78 84 86 81 72,85 68 81 85 82 81 68,78 73 71 77 81 64 78,86 81 78 85 81 80 74,85 86 83 75 81 50 81,87 80 88 76 85 51 74',
  bar: '86 85 85 80 88 46 84,85 82 53 74 78 83 83,86 78 44 69 77 85 81,79 74 53 75 70 80 79,83 84 72 84 85 77 72,90 62 78 86 81 85 81,90 76 75 89 91 77 75,90 86 84 87 93 38 61,85 81 84 80 84 63 72,82 91 78 77 82 50 71,88 91 86 85 87 54 76',
  mci: '89 90 83 72 90 46 88,82 88 39 64 68 83 80,87 58 44 69 69 87 83,85 69 46 70 72 85 82,85 78 70 76 77 85 82,84 68 71 83 82 81 78,86 68 78 86 83 74 76,84 77 82 82 88 57 53,86 74 79 85 91 41 67,84 91 75 78 88 40 72,91 87 92 71 80 47 89',
  liv: '87 85 87 82 86 50 86,80 79 54 64 59 78 81,77 64 38 61 62 77 77,88 70 60 72 70 89 85,81 84 59 75 78 76 79,84 61 81 83 82 77 74,86 82 83 86 84 74 77,85 92 76 78 84 39 67,86 77 79 86 88 54 61,82 77 83 80 81 47 74,86 81 87 72 82 39 72',
  dor: '87 88 85 64 88 44 86,68 73 34 49 51 67 72,84 69 47 68 67 85 85,87 81 60 76 74 86 84,82 75 63 76 77 78 82,85 83 78 78 84 82 88,82 48 74 84 77 66 71,77 70 69 73 76 80 83,79 75 60 76 77 75 75,85 72 85 75 81 45 83,81 86 80 74 81 56 65',
  atl: '88 85 90 79 87 46 86,85 91 79 80 82 79 83,81 79 56 71 74 81 82,83 77 67 74 75 83 84,85 73 77 87 85 72 65,82 92 76 75 80 57 83,83 80 71 78 83 75 78,81 50 72 84 77 76 77,83 78 75 83 82 66 68,80 72 76 81 83 52 63,86 86 86 82 87 58 77',
  che: '~82,79 82 55 75 79 75 73,75 75 50 67 69 75 73,80 68 43 71 71 81 78,79 86 70 74 75 74 77,86 69 68 77 81 84 82,78 66 52 74 78 77 72,81 91 76 77 82 40 70,85 75 83 85 85 50 64,84 76 82 82 84 67 78,83 77 83 74 84 38 74',
  mun: '82 80 83 77 83 45 82,~81,82 35 57 69 65 83 83,82 66 59 76 75 82 75,78 78 63 73 74 74 78,85 53 79 85 80 76 70,81 66 70 77 83 78 75,84 89 83 78 86 49 75,89 67 85 92 85 68 75,79 83 75 74 83 54 53,84 77 86 79 84 44 73',
  fen: '82 80 81 90 81 64 83,77 80 63 71 78 73 73,81 54 52 60 65 83 82,80 66 53 71 74 82 71,73 87 54 68 73 65 80,83 74 65 73 80 83 79,81 72 73 79 80 77 79,74 84 70 68 76 56 67,83 83 85 78 84 37 63,79 86 76 75 79 42 58,81 62 83 66 71 33 83',
  mil: '87 83 86 81 89 64 84,75 73 40 60 67 76 77,81 85 53 68 75 81 79,78 72 50 60 70 76 86,79 89 69 70 83 64 69,~76,85 65 75 87 86 73 59,85 81 79 81 81 78 85,~75,80 72 79 65 76 47 79,83 87 83 81 84 47 60',
  juv: '80 79 77 77 82 48 79,81 79 53 68 72 83 79,86 85 52 59 68 87 85,76 74 39 64 61 76 82,79 74 59 72 73 76 77,80 78 74 79 79 79 81,78 62 75 81 79 75 68,78 66 74 82 77 74 71,80 80 72 78 80 74 72,77 88 77 68 77 38 63,84 85 81 79 85 59 70',
  gal: '80 80 76 81 82 54 80,78 80 70 72 76 75 77,80 81 57 62 72 80 86,79 55 50 70 69 79 85,75 89 58 64 74 71 75,81 72 72 78 75 78 76,80 79 75 83 81 68 76,79 85 75 75 81 46 58,~78,80 93 75 72 80 69 86,85 89 84 65 78 51 86',
  bes: '80 81 75 79 82 48 77,74 80 58 70 72 69 76,77 80 50 63 65 76 81,74 73 33 57 65 75 76,72 86 56 66 74 66 59,74 63 59 67 72 75 78,82 72 80 84 80 70 80,77 85 72 71 77 39 65,71 80 67 69 71 61 78,82 76 82 79 85 30 59,81 77 84 69 75 35 84',
  tra: '78 80 74 80 80 56 76,72 83 59 66 72 66 66,76 54 35 56 56 78 75,72 65 33 53 54 72 76,71 85 61 69 70 63 69,82 51 69 77 75 81 84,68 68 51 65 68 64 68,87 84 83 83 86 45 72,75 76 73 75 77 32 57,69 83 64 62 69 29 60,77 59 78 61 67 45 84'
};
function rate(text) {
  if (text[0] === '~') return { ovr: +text.slice(1), est: true };
  var n = text.split(' ').map(Number); return { ovr: n[0], pac: n[1], sho: n[2], pas: n[3], dri: n[4], def: n[5], phy: n[6] };
}
function squads(list, group, overall, seed) {
  list.forEach(function (t, i) {
    var o = overall[i] || 75, v = TILT[i % 4], rng = root.Sim.makeRng(i * 131 + seed), xi = XI[t.id].split('|');
    t.rating = { att: o + v[0], mid: o + v[1], def: o + v[2], gk: o + v[3] };
    t.formation = xi[0]; t.group = group;
    t.players = xi[1].split(', ').map(function (e) { var k = e.indexOf(' '); return { name: e.slice(k + 1), num: +e.slice(0, k), look: Math.floor(rng() * 20) }; });
    // the side is as strong as the men in it
    var rows = (RATED[t.id] || '').split(','), form = root.Sim.FORMATIONS[t.formation], sum = {}, cnt = {};
    if (rows.length === 11 && form) {
      t.players.forEach(function (p, k) { p.r = rate(rows[k]); var role = form[k][0]; sum[role] = (sum[role] || 0) + p.r.ovr; cnt[role] = (cnt[role] || 0) + 1; });
      t.rating = { att: Math.round(sum.FWD / cnt.FWD), mid: Math.round(sum.MID / cnt.MID), def: Math.round(sum.DEF / cnt.DEF), gk: sum.GK };
    }
  });
}
squads(NATIONS, 'nation', OVERALL, 7);
squads(CLUBS, 'real', OVERALL_CLUBS, 4001);

/* ---------------------------------------------------------------- the teams added in December 2026
   Clubs: the most-used eleven of 2026-27 so far with their shirt numbers (starting11.com club and squad pages, November and
   December 2026). Countries: the most-used eleven of autumn 2026 from the same site, set out in a balanced shape and numbered
   1 to 11. Ratings as above; where a player was not on the pages read, his overall is my estimate ('~'). */
var CLUBS2 = [
  { id: 'ibf', lg: 'tr', name: 'Başakşehir', short: 'BAS', lang: 'tr', cheer: ["Başakşehir, Başakşehir!"], kit: kit('#f07d1a', NAVY, NAVY, '#f07d1a'), alt: kit(NAVY, '#f07d1a', NAVY, NAVY), gk: '#3ee08a' },
  { id: 'sam', lg: 'tr', name: 'Samsunspor', short: 'SAM', lang: 'tr', cheer: ["Samsunspor, Samsunspor!"], kit: kit(RED, W, W, RED), alt: kit(W, RED, W, W), gk: '#ffd21a' },
  { id: 'goz', lg: 'tr', name: 'Göztepe', short: 'GOZ', lang: 'tr', cheer: ["Göz Göz Göztepe, Göz Göz Göztepe!"], kit: kit(YEL, RED, RED, YEL, 'stripes'), alt: kit(W, RED, W, W), gk: '#35d0ff' },
  { id: 'kas', lg: 'tr', name: 'Kasımpaşa', short: 'KAS', lang: 'tr', cheer: ["Paşa, Paşa, Kasımpaşa!"], kit: kit(NAVY, W, NAVY, NAVY), alt: kit(W, NAVY, W, W), gk: '#ff7a1a' },
  { id: 'koc', lg: 'tr', name: 'Kocaelispor', short: 'KOC', lang: 'tr', cheer: ["Kocaeli, Kocaeli!"], kit: kit(GRN, K, K, GRN, 'stripes'), alt: kit(W, GRN, W, W), gk: '#ffd21a' },
  { id: 'kon', lg: 'tr', name: 'Konyaspor', short: 'KON', lang: 'tr', cheer: ["Konya, Konya, Konyaspor!"], kit: kit(W, GRN, W, W, 'stripes'), alt: kit(GRN, W, GRN, GRN), gk: '#9b5cff' },
  { id: 'riz', lg: 'tr', name: 'Rizespor', short: 'RIZ', lang: 'tr', cheer: ["Rize, Rize, Rizespor!"], kit: kit(GRN, '#1d5fbf', '#1d5fbf', GRN, 'halves'), alt: kit(W, GRN, W, W), gk: '#ff7a1a' },
  { id: 'gen', lg: 'tr', name: 'Gençlerbirliği', short: 'GEN', lang: 'tr', cheer: ["Gençlerbirliği, Gençlerbirliği!"], kit: kit(RED, K, K, RED, 'stripes'), alt: kit(W, RED, W, W), gk: '#b8f02a' },
  { id: 'ala', lg: 'tr', name: 'Alanyaspor', short: 'ALA', lang: 'tr', cheer: ["Alanya, Alanya!"], kit: kit('#f28c1e', GRN, GRN, '#f28c1e', 'stripes'), alt: kit(W, '#f28c1e', W, W), gk: '#35d0ff' },
  { id: 'gfk', lg: 'tr', name: 'Gaziantep FK', short: 'GFK', lang: 'tr', cheer: ["Gaziantep, Gaziantep!"], kit: kit('#c8102e', K, K, '#c8102e', 'plain', K), alt: kit(W, '#c8102e', W, W), gk: '#ffd21a' },
  { id: 'eyp', lg: 'tr', name: 'Eyüpspor', short: 'EYP', lang: 'tr', cheer: ["Eyüp, Eyüp, Eyüpspor!"], kit: kit('#6a2c91', YEL, '#6a2c91', '#6a2c91'), alt: kit(YEL, '#6a2c91', YEL, YEL), gk: '#3ee08a' },
  { id: 'amd', lg: 'tr', name: 'Amed', short: 'AMD', lang: 'tr', cheer: ["Amedspor, Amedspor!"], kit: kit(GRN, RED, GRN, GRN, 'halves'), alt: kit(W, GRN, W, W), gk: '#ffd21a' },
  { id: 'cor', lg: 'tr', name: 'Çorum FK', short: 'COR', lang: 'tr', cheer: ["Haydi Çorum, haydi Çorum!"], kit: kit(K, RED, K, K, 'plain', RED), alt: kit(RED, K, RED, RED), gk: '#b8f02a' },
  { id: 'erz', lg: 'tr', name: 'Erzurumspor FK', short: 'ERZ', lang: 'tr', cheer: ["Dadaşlar, Dadaşlar!"], kit: kit('#1d5fbf', W, '#1d5fbf', '#1d5fbf'), alt: kit(W, '#1d5fbf', W, W), gk: '#ff7a1a' },
  { id: 'tot', lg: 'en', name: 'Tottenham Hotspur', short: 'TOT', cheer: ["Come on you Spurs, come on you Spurs!", "kam on yu spörz, kam on yu spörz"], kit: kit(W, NAVY, NAVY, W), alt: kit(NAVY, W, NAVY, NAVY), gk: '#ffd21a' },
  { id: 'avl', lg: 'en', name: 'Aston Villa', short: 'AVL', cheer: ["Villa, Villa, Villa, Villa!", "vi-la vi-la, vi-la vi-la"], kit: kit('#7b1e3c', '#95bfe5', W, '#95bfe5', 'plain', '#95bfe5'), alt: kit(W, '#7b1e3c', W, W), gk: '#b8f02a' },
  { id: 'new', lg: 'en', name: 'Newcastle United', short: 'NEW', cheer: ["Toon, Toon, Toon, black and white army!", "tun tun tun, blæk ən wayt a-mi"], kit: kit(W, K, K, K, 'stripes'), alt: kit(NAVY, '#5fb2e6', NAVY, NAVY), gk: '#ff7a1a' },
  { id: 'ath', lg: 'es', name: 'Athletic Club', short: 'ATH', lang: 'es', cheer: ["¡Athletic, Athletic, eup!", "at-le-tik, at-le-tik e-up"], kit: kit('#e0202b', W, K, K, 'stripes'), alt: kit(GRN, W, GRN, GRN), gk: '#ffd21a' },
  { id: 'vil', lg: 'es', name: 'Villarreal', short: 'VIL', lang: 'es', cheer: ["¡Villarreal, Villarreal!", "bi-ya-re-al, bi-ya-re-al"], kit: kit('#f7d117', NAVY, '#f7d117', '#f7d117'), alt: kit(NAVY, '#f7d117', NAVY, NAVY), gk: '#3ee08a' },
  { id: 'bet', lg: 'es', name: 'Real Betis', short: 'BET', lang: 'es', cheer: ["¡Viva el Betis, manque pierda!", "bi-ba el be-tis, man-ke pyer-da"], kit: kit('#0b9a4a', W, W, '#0b9a4a', 'stripes'), alt: kit(W, '#0b9a4a', W, W), gk: '#ff7a1a' },
  { id: 'nap', lg: 'it', name: 'Napoli', short: 'NAP', lang: 'it', cheer: ["Forza Napoli, forza Napoli!", "for-tsa na-po-li, for-tsa na-po-li"], kit: kit('#12a0d7', W, W, '#12a0d7'), alt: kit(W, '#12a0d7', W, W), gk: '#ffd21a' },
  { id: 'rom', lg: 'it', name: 'Roma', short: 'ROM', lang: 'it', cheer: ["Forza Roma, forza Roma!", "for-tsa ro-ma, for-tsa ro-ma"], kit: kit('#8e1f2f', '#f0a81c', '#8e1f2f', '#8e1f2f'), alt: kit(W, '#8e1f2f', W, W), gk: '#3ee08a' },
  { id: 'ata', lg: 'it', name: 'Atalanta', short: 'ATA', lang: 'it', cheer: ["Forza Atalanta, forza Atalanta!", "for-tsa a-ta-lan-ta, for-tsa a-ta-lan-ta"], kit: kit('#1e5aa8', K, K, K, 'stripes'), alt: kit(W, '#1e5aa8', W, W), gk: '#ff7a1a' },
  { id: 'lev', lg: 'de', name: 'Bayer Leverkusen', short: 'LEV', lang: 'de', cheer: ["Leverkusen, Leverkusen!", "le-vər-ku-zən, le-vər-ku-zən"], kit: kit(K, '#e32219', K, K), alt: kit(W, '#e32219', W, W), gk: '#b8f02a' },
  { id: 'rbl', lg: 'de', name: 'RB Leipzig', short: 'RBL', lang: 'de', cheer: ["Leipzig, Leipzig, auf geht's Leipzig!", "layp-tsih layp-tsih, awf geyts layp-tsih"], kit: kit(W, '#dd0741', '#dd0741', W), alt: kit(NAVY, '#dd0741', NAVY, NAVY), gk: '#ffd21a' },
  { id: 'oma', lg: 'fr', name: 'Marseille', short: 'OLM', lang: 'fr', cheer: ["Allez l'OM, allez l'OM !", "a-le lo em, a-le lo em"], kit: kit(W, '#2faee0', W, W), alt: kit(NAVY, '#2faee0', NAVY, NAVY), gk: '#ff7a1a' },
  { id: 'mon', lg: 'fr', name: 'Monaco', short: 'MON', lang: 'fr', cheer: ["Allez Monaco, allez Monaco !", "a-le mo-na-ko, a-le mo-na-ko"], kit: kit('#e2231a', W, '#e2231a', W, 'halves'), alt: kit(NAVY, YEL, NAVY, NAVY), gk: '#3ee08a' },
  { id: 'ben', lg: 'pt', name: 'Benfica', short: 'BEN', lang: 'pt', cheer: ["Benfica, Benfica!", "ben-fi-ka, ben-fi-ka"], kit: kit('#e31b23', W, W, '#e31b23'), alt: kit(K, '#e31b23', K, K), gk: '#ffd21a' },
  { id: 'pto', lg: 'pt', name: 'Porto', short: 'FCP', lang: 'pt', cheer: ["Porto, Porto, Porto, Porto!", "por-tu por-tu, por-tu por-tu"], kit: kit('#0057a8', W, '#0057a8', W, 'stripes'), alt: kit('#f28c1e', NAVY, '#f28c1e', '#f28c1e'), gk: '#b8f02a' },
  { id: 'spo', lg: 'pt', name: 'Sporting CP', short: 'SCP', lang: 'pt', cheer: ["Força Sporting, força Sporting!", "for-sa spor-ting, for-sa spor-ting"], kit: kit('#0a8f4f', W, K, '#0a8f4f', 'hoops'), alt: kit(K, '#0a8f4f', K, K), gk: '#ffd21a' },
  { id: 'aja', lg: 'nl', name: 'Ajax', short: 'AJX', lang: 'nl', cheer: ["Ajax, Ajax, Ajax, Ajax!", "a-yaks a-yaks, a-yaks a-yaks"], kit: kit('#d2122e', W, W, W, 'plain', W), alt: kit(NAVY, '#d2122e', NAVY, NAVY), gk: '#3ee08a' },
  { id: 'psv', lg: 'nl', name: 'PSV', short: 'PSV', lang: 'nl', cheer: ["PSV, PSV!", "pe es fe, pe es fe"], kit: kit('#e2001a', W, K, W, 'stripes'), alt: kit('#5fb2e6', W, '#5fb2e6', '#5fb2e6'), gk: '#ffd21a' },
  { id: 'cel', lg: 'row', name: 'Celtic', short: 'CEL', cheer: ["Come on you Bhoys in green!", "kam on yu boyz in grin"], kit: kit(W, '#018749', W, W, 'hoops'), alt: kit(K, '#018749', K, K), gk: '#ffd21a' },
  { id: 'hil', lg: 'row', name: 'Al Hilal', short: 'HIL', cheer: ["Al Hilal, Al Hilal!", "al hi-lal, al hi-lal"], kit: kit('#1d5fbf', W, '#1d5fbf', '#1d5fbf'), alt: kit(W, '#1d5fbf', W, W), gk: '#b8f02a' },
  { id: 'nas', lg: 'row', name: 'Al Nassr', short: 'NAS', cheer: ["Al Nassr, Al Nassr!", "an na-sır, an na-sır"], kit: kit('#f7d117', '#1b3a8c', '#1b3a8c', '#f7d117'), alt: kit('#1b3a8c', '#f7d117', '#1b3a8c', '#1b3a8c'), gk: '#3ee08a' },
  { id: 'mia', lg: 'row', name: 'Inter Miami', short: 'MIA', cheer: ["Vamos, vamos, Miami!", "ba-mos ba-mos, ma-ya-mi"], kit: kit('#f5b5c8', K, '#f5b5c8', '#f5b5c8'), alt: kit(K, '#f5b5c8', K, K), gk: '#b8f02a' }
];
var NATIONS2 = [
  { id: 'nor', lg: 'eu', name: 'Norway', short: 'NOR', cheer: ["Heia Norge, heia Norge!", "he-ya nor-ge, he-ya nor-ge"], kit: kit('#c8102e', NAVY, W, NAVY), alt: kit(W, '#c8102e', W, W), gk: '#ffd21a' },
  { id: 'sui', lg: 'eu', name: 'Switzerland', short: 'SUI', lang: 'de', cheer: ["Hopp, hopp, Schwiiz!", "hop hop şvits"], kit: kit('#d52b1e', W, W, '#d52b1e'), alt: kit(W, '#d52b1e', W, W), gk: '#35d0ff' },
  { id: 'aut', lg: 'eu', name: 'Austria', short: 'AUT', lang: 'de', cheer: ["Immer wieder Österreich!", "i-mər vi-dər ös-tə-rayh"], kit: kit('#c8102e', W, W, '#c8102e'), alt: kit(W, '#c8102e', W, W), gk: '#3ee08a' },
  { id: 'swe', lg: 'eu', name: 'Sweden', short: 'SWE', cheer: ["Heja Sverige, heja Sverige!", "he-ya sver-ye, he-ya sver-ye"], kit: kit('#fecb00', '#005293', '#005293', '#fecb00'), alt: kit('#005293', '#fecb00', '#005293', '#005293'), gk: '#ff7a1a' },
  { id: 'den', lg: 'eu', name: 'Denmark', short: 'DEN', cheer: ["Kom så Danmark, kom så Danmark!", "kom so dan-mark, kom so dan-mark"], kit: kit('#c8102e', W, W, '#c8102e'), alt: kit(W, '#c8102e', W, W), gk: '#b8f02a' },
  { id: 'pol', lg: 'eu', name: 'Poland', short: 'POL', lang: 'pl', cheer: ["Polska, biało-czerwoni!", "pol-ska bya-wo, çer-vo-ni"], kit: kit(W, '#dc143c', '#dc143c', W), alt: kit('#dc143c', W, '#dc143c', '#dc143c'), gk: '#ffd21a' },
  { id: 'sco', lg: 'eu', name: 'Scotland', short: 'SCO', cheer: ["Come on Scotland, come on Scotland!", "kam on skot-lənd, kam on skot-lənd"], kit: kit('#0b1f4b', W, W, '#0b1f4b'), alt: kit(W, '#0b1f4b', W, W), gk: '#ffd21a' },
  { id: 'uru', lg: 'am', name: 'Uruguay', short: 'URU', lang: 'es', cheer: ["¡Uruguay, Uruguay!", "u-ru-gway, u-ru-gway"], kit: kit('#6cb4e4', K, K, K), alt: kit(NAVY, '#6cb4e4', NAVY, NAVY), gk: '#ff7a1a' },
  { id: 'col', lg: 'am', name: 'Colombia', short: 'COL', lang: 'es', cheer: ["¡Vamos Colombia, vamos Colombia!", "ba-mos ko-lom-bya, ba-mos ko-lom-bya"], kit: kit('#fcd116', NAVY, NAVY, RED), alt: kit(NAVY, '#fcd116', NAVY, NAVY), gk: '#3ee08a' },
  { id: 'mex', lg: 'am', name: 'Mexico', short: 'MEX', lang: 'es', cheer: ["¡México, México!", "me-hi-ko, me-hi-ko"], kit: kit('#006847', W, W, RED), alt: kit(W, '#006847', W, W), gk: '#ff7a1a' },
  { id: 'ecu', lg: 'am', name: 'Ecuador', short: 'ECU', lang: 'es', cheer: ["¡Sí se puede, sí se puede!", "si se pwe-de, si se pwe-de"], kit: kit('#ffd100', '#0b3d91', '#0b3d91', RED), alt: kit('#0b3d91', '#ffd100', '#0b3d91', '#0b3d91'), gk: '#3ee08a' },
  { id: 'civ', lg: 'aa', name: 'Ivory Coast', short: 'CIV', lang: 'fr', cheer: ["Allez les Éléphants !", "a-le le ze-le-fan"], kit: kit('#f77f00', GRN, '#f77f00', '#f77f00'), alt: kit(W, '#f77f00', W, W), gk: '#35d0ff' },
  { id: 'alg', lg: 'aa', name: 'Algeria', short: 'ALG', lang: 'fr', cheer: ["One, two, three, viva l'Algérie !", "wan tu tri, vi-va lal-je-ri"], kit: kit(W, '#006233', W, W), alt: kit('#006233', W, '#006233', '#006233'), gk: '#ffd21a' },
  { id: 'nga', lg: 'aa', name: 'Nigeria', short: 'NGA', cheer: ["Nigeria, Nigeria!", "nay-ci-ri-ya, nay-ci-ri-ya"], kit: kit('#008751', W, '#008751', '#008751'), alt: kit(W, '#008751', W, W), gk: '#ff7a1a' },
  { id: 'kor', lg: 'aa', name: 'South Korea', short: 'KOR', cheer: ["Dae-han-min-guk!", "te-han-min-guk"], kit: kit('#cd2e3a', K, K, '#cd2e3a'), alt: kit(W, '#cd2e3a', W, W), gk: '#b8f02a' },
  { id: 'can', lg: 'am', name: 'Canada', short: 'CAN', cheer: ["Canada, Canada!", "kæ-nə-də, kæ-nə-də"], kit: kit('#d52b1e', W, '#d52b1e', '#d52b1e'), alt: kit(W, '#d52b1e', W, W), gk: '#ffd21a' }
];
/* teams2:begin  (made by tools/teams2.js from the research notes; do not edit by hand) */
var XI2 = {
  ibf: "4-2-3-1|16 Şengezer, 33 Karbownik, 23 Bayram, 3 Opoku, 38 Kharebashvili, 8 Kemen, 18 Kałuziński, 70 Olsen, 14 Shomurodov, 77 Brnić, 9 Selke",
  sam: "4-2-3-1|1 Kocuk, 2 Mendes, 34 Guarino, 3 Drapiński, 17 Tómasson, 4 Watt, 42 Sekongo, 10 Coulibaly, 77 Sousa, 11 Kılınç, 18 Bayo",
  goz: "3-5-2|1 Özçimen, 26 Bokele, 4 Altıkardeş, 19 Sundberg, 2 Kurtulan, 5 Rhaldney, 20 Dismas, 8 Antunes, 12 Akonnor, 9 Juan, 7 Henrique",
  kas: "4-2-3-1|1 Gianniotis, 2 Winck, 27 Ilie, 4 Arous, 45 Karapo, 26 Demirbay, 51 Mendes, 17 Rak-Sakyi, 10 Hajradinović, 7 Kol, 9 Benedyczak",
  koc: "4-3-3|83 Öztaşdelen, 2 Dijksteel, 5 Ortakaya, 6 Maglica, 99 Rivas, 20 Susoho, 10 Kutlu, 22 U. Yıldız, 11 Sousa, 97 Ayé, 32 Baku",
  kon: "4-2-3-1|13 Güngördü, 17 Andzouana, 5 Yazğılı, 22 Baniya, 26 Masuaku, 77 İbrahimoğlu, 8 Jevtović, 9 Türüç, 7 Gonçalves, 91 Dompé, 11 Muleka",
  riz: "4-2-3-1|75 Fofana, 54 Pala, 93 Sagnan, 4 Mocsi, 17 Ariss, 14 Antalyalı, 20 Laçi, 11 Mebude, 10 Olawoyin, 23 Kutucu, 9 Sowe",
  gen: "4-2-3-1|70 Eğribayat, 13 Pereira, 90 Baltacı, 6 Goutas, 2 Kelven, 42 Diabate, 35 Ülgün, 10 Tongya, 14 Traoré, 7 Gouveia, 9 Mendes",
  amd: "4-2-3-1|40 Lafont, 21 Yeşil, 4 Bates, 5 Dellova, 77 Meraş, 22 Raveloson, 33 Soyalp, 11 Ballet, 91 Sabia, 7 Krasniqi, 16 Orban",
  cor: "3-5-2|1 Felipe, 6 Smolčić, 4 Söyüncü, 5 Penetra, 89 Kyziridis, 20 Ramadani, 10 Diomandé, 25 Sazdağı, 24 Borza, 19 Ramírez, 11 Ünder",
  erz: "3-5-2|1 Taşkıran, 5 Mujakić, 4 Gerxhaliu, 22 Yumlu, 53 Ovacıklı, 6 Baiye, 42 Owusu, 99 Fettahoğlu, 15 Giorbelidze, 10 Tozlu, 7 Cardoso",
  ala: "3-5-2|48 Victor, 20 Aksoy, 5 Aliti, 3 Lima, 94 Hadërgjonaj, 42 Makouta, 55 Gezek, 7 Kaya, 11 Ruan, 16 Hwang, 17 Usluoğlu",
  gfk: "4-2-3-1|25 Tobiasz, 2 Pérez, 14 Abena, 4 Kızıldağ, 18 Sorescu, 8 Gidado, 3 Camara, 6 Meleke, 44 Maxim, 10 Kozłowski, 28 Dervişoğlu",
  eyp: "4-2-3-1|1 Bilgin, 7 Ülvan, 33 Jules, 4 Yaşar, 8 Costa, 15 Yao, 88 Massanga, 77 Michalak, 98 Boutobba, 29 Abdullahi, 9 Barası",
  tot: "4-2-3-1|31 Kinský, 23 Porro, 6 Van Hecke, 37 Van de Ven, 3 Robertson, 16 Tonali, 18 M. Fernandes, 20 Kudus, 22 Marmoush, 11 Tel, 19 Solanke",
  avl: "4-2-3-1|1 Suzuki, 2 Cash, 3 Lindelöf, 14 Pau Torres, 22 Maatsen, 8 Kamara, 35 João Gomes, 7 McGinn, 44 Manzambi, 10 Buendía, 11 Jackson",
  new: "3-5-2|21 Horníček, 12 Thiaw, 4 Botman, 33 Burn, 37 Dedić, 67 Miley, 6 González, 28 Willock, 3 Hall, 23 Murphy, 11 Barnes",
  ath: "4-2-3-1|1 Unai Simón, 15 Rincón, 4 Paredes, 14 Laporte, 17 Yuri, 16 Galarreta, 24 Gerenabarrena, 7 Berenguer, 23 Navarro, 10 N. Williams, 9 I. Williams",
  vil: "4-4-2|25 Gulácsi, 3 Freeman, 15 Mouriño, 12 Veiga, 23 Cardona, 17 Buchanan, 18 Gueye, 14 Comesaña, 10 Moleiro, 9 Mikautadze, 22 Ayoze",
  bet: "4-2-3-1|1 Vallés, 2 Bellerín, 5 Bartra, 4 Natan, 11 Fran García, 21 Roca, 8 Fornals, 7 Antony, 22 Isco, 10 Abde, 9 Cucho",
  nap: "3-5-2|32 V. Milinković, 22 Di Lorenzo, 13 Rrahmani, 16 Marín, 21 Politano, 99 Anguissa, 6 Gilmour, 8 McTominay, 70 Lang, 11 De Bruyne, 19 Højlund",
  rom: "3-5-2|99 Svilar, 23 Mancini, 5 Ndicka, 22 Hermoso, 20 Molina, 17 Koné, 4 Cristante, 18 Soulé, 43 Wesley, 21 Dybala, 14 Malen",
  ata: "3-5-2|29 Carnesecchi, 31 Kristensen, 42 Scalvini, 23 Kolašinac, 77 Zappacosta, 8 Pašalić, 13 Éderson, 99 Elmas, 59 Zalewski, 17 De Ketelaere, 90 Krstović",
  lev: "4-2-3-1|1 Flekken, 4 Quansah, 12 Tapsoba, 2 Medina, 3 Gutiérrez, 24 Aleix García, 6 E. Fernández, 30 Maza, 10 Tillman, 9 Moreira, 14 Schick",
  rbl: "4-2-3-1|26 Vandevoordt, 17 Baku, 4 Orbán, 23 Lukeba, 22 Raum, 21 El Aynaoui, 6 Banzuzi, 10 Gruda, 28 Nkunku, 7 Nusa, 40 Rômulo",
  oma: "4-2-3-1|1 De Lange, 2 Weah, 4 Egan-Riley, 5 Aguerd, 12 Emerson, 6 Højbjerg, 10 Nnadi, 8 Abdelli, 7 Harit, 11 Paixão, 9 Gouiri",
  mon: "3-5-2|1 Hrádecký, 4 Teze, 15 Dier, 72 Sané, 2 Vanderson, 8 Camara, 6 Zakaria, 10 Golovin, 20 Nazinho, 11 Abline, 29 Brunner",
  ben: "4-2-3-1|24 Soares, 6 Bah, 44 T. Araújo, 2 Lenglet, 26 Dahl, 36 Palhinha, 10 Sudakov, 25 Prestianni, 27 Rafa, 21 Schjelderup, 14 Pavlidis",
  pto: "4-3-3|99 Diogo Costa, 20 Alberto Costa, 5 Bednarek, 4 Kiwior, 12 Sanusi, 13 Rosario, 8 Froholdt, 10 Gabri Veiga, 11 Pepê, 19 André Silva, 7 William",
  spo: "4-2-3-1|1 Rui Silva, 22 Fresneda, 72 Quaresma, 25 Inácio, 20 M. Araújo, 5 Altimira, 4 Andersen, 10 Catamo, 77 Doumbia, 58 F. Gonçalves, 97 L. Suárez",
  aja: "4-3-3|1 Ter Stegen, 2 Rosa, 30 Bouwman, 15 Baas, 5 Wijndal, 24 Mokio, 18 Klaassen, 8 Brandt, 23 Berghuis, 99 Arokodare, 10 Gloukh",
  psv: "4-3-3|32 Kovář, 8 Dest, 4 Obispo, 2 Geertruida, 18 Kostić, 24 Sano, 17 Mauro Júnior, 21 Mijnans, 7 Van Bommel, 20 Til, 5 Perišić",
  cel: "4-2-3-1|1 Sinisalo, 51 Donovan, 20 Carter-Vickers, 5 Scales, 63 Tierney, 42 McGregor, 8 Nygren, 13 Yang, 22 Baur, 11 Durán, 9 Høgh",
  hil: "4-2-3-1|37 Bounou, 2 Mahzari, 3 Koulibaly, 87 Tambakti, 19 Theo Hernández, 8 Rúben Neves, 28 Kanno, 38 Summerville, 22 S. Milinković, 7 Martinelli, 11 Watkins",
  nas: "4-2-3-1|24 Bento, 12 Boushal, 3 Simakan, 5 Al Amri, 26 I. Martínez, 17 Al Khaibari, 11 Samú Costa, 20 Ângelo, 79 João Félix, 10 Mané, 7 Ronaldo",
  mia: "3-5-2|97 St. Clair, 17 Fray, 16 Micael, 2 Luján, 8 Segovia, 7 De Paul, 5 Casemiro, 42 Bright, 19 Berterame, 10 Messi, 9 Suárez",
  nor: "4-2-3-1|1 Nyland, 2 Ryerson, 4 Ajer, 5 Heggem, 3 Wolfe, 6 Berge, 8 Berg, 7 Aursnes, 10 Ødegaard, 11 Nusa, 9 Haaland",
  sui: "3-5-2|1 Kobel, 2 Elvedi, 5 Akanji, 4 Rodríguez, 7 Ndoye, 8 Freuler, 6 Xhaka, 11 Zakaria, 3 Aebischer, 9 Embolo, 10 Rieder",
  aut: "3-5-2|1 A. Schlager, 2 Posch, 5 Danso, 4 Lienhart, 7 Laimer, 8 X. Schlager, 6 Seiwald, 11 Schmid, 3 Mwene, 9 Gregoritsch, 10 Baumgartner",
  swe: "3-5-2|1 Johansson, 2 Lagerbielke, 5 Lindelöf, 4 Stroud, 7 Bernhardsson, 8 Ayari, 6 Karlström, 11 Bergvall, 3 Gudmundsson, 9 Gyökeres, 10 Isak",
  den: "4-3-3|1 Hermansen, 2 Kristensen, 4 Andersen, 5 Provstgaard, 3 Mæhle, 6 Hjulmand, 8 Højbjerg, 10 Damsgaard, 7 Isaksen, 9 Højlund, 11 Daramy",
  pol: "4-4-2|1 Bułka, 2 Cash, 4 Bednarek, 5 Kiwior, 3 Potulski, 7 Szymański, 8 Zieliński, 6 Nowak, 10 Zalewski, 9 Lewandowski, 11 Świderski",
  sco: "4-2-3-1|1 Gunn, 2 Hickey, 4 Hendry, 5 McKenna, 3 Robertson, 6 Gilmour, 8 Ferguson, 7 Doak, 10 McTominay, 11 McGinn, 9 McBurnie",
  uru: "4-4-2|1 Muslera, 2 Varela, 4 Cáceres, 5 Olivera, 3 Sanabria, 7 Canobbio, 8 Valverde, 6 Bentancur, 10 M. Araújo, 9 Núñez, 11 Viñas",
  col: "4-2-3-1|1 Vargas, 2 Muñoz, 4 D. Sánchez, 5 Lucumí, 3 Mojica, 6 Lerma, 8 Puerta, 7 Arias, 10 James, 11 Luis Díaz, 9 L. Suárez",
  mex: "3-5-2|1 Rangel, 2 Reyes, 5 Montes, 4 Vásquez, 7 J. Sánchez, 8 Alvarado, 6 Romo, 11 Lira, 3 Gallardo, 9 Jiménez, 10 Quiñones",
  ecu: "3-5-2|1 Galíndez, 2 Ordóñez, 5 Pacho, 4 Hincapié, 7 Yeboah, 8 Vite, 6 Caicedo, 11 Franco, 3 Angulo, 9 Valencia, 10 Plata",
  civ: "3-5-2|1 Fofana, 2 Singo, 5 Kossounou, 4 Agbadou, 7 Doué, 8 Kessié, 6 Sangaré, 11 Diomande, 3 Konan, 9 Bonny, 10 Pépé",
  alg: "4-2-3-1|1 Mastil, 2 Belghali, 4 Mandi, 5 Bensebaïni, 3 Hadjam, 6 Bentaleb, 8 Chaïbi, 7 Mahrez, 10 Maza, 11 Aït-Nouri, 9 Gouiri",
  nga: "4-3-3|1 Nwabali, 2 Aina, 4 Ajayi, 5 Bassey, 3 Onyemaechi, 6 Ndidi, 8 Iwobi, 10 Bewene, 7 Adams, 9 Osimhen, 11 Lookman",
  kor: "3-5-2|1 Kim Seung-gyu, 2 Lee Han-beom, 5 Kim Min-jae, 4 Lee Gi-hyuk, 7 Seol, 8 Hwang In-beom, 6 Paik, 11 Lee Jae-sung, 3 Lee Kang-in, 9 Oh, 10 Son",
  can: "4-4-2|1 Crépeau, 2 Johnston, 4 Cornelius, 5 De Fougerolles, 3 Laryea, 7 Buchanan, 8 Eustáquio, 6 Saliba, 10 Millar, 9 David, 11 Oluwaseyi"
};
var RATED2 = {
  ibf: '72 74 71 69 73 35 71,70 83 45 67 75 62 59,73 56 42 60 70 74 73,72 59 43 54 59 72 81,~68,71 77 67 65 72 67 81,68 66 56 67 67 62 64,73 83 74 70 74 39 69,76 79 75 68 76 40 72,69 76 66 64 71 42 52,72 70 72 53 65 37 79',
  sam: '72 75 71 66 75 33 70,69 84 40 60 73 62 67,68 58 34 50 49 68 75,68 65 42 57 54 68 74,70 80 58 65 67 64 75,72 67 61 71 72 65 68,68 77 70 62 73 54 62,69 78 58 61 76 42 66,71 78 68 69 73 55 57,70 74 67 66 72 51 61,~71',
  goz: '63 64 61 62 68 27 59,70 73 47 55 57 70 71,67 64 43 54 65 67 71,66 62 41 48 51 64 75,69 76 60 64 69 62 71,70 61 46 64 63 67 74,~67,68 69 62 65 72 51 65,~66,72 82 69 67 76 34 58,70 64 68 49 65 29 66',
  kas: '70 71 67 65 71 38 69,71 73 62 68 69 66 74,70 70 29 49 55 69 78,63 59 32 43 44 65 65,60 58 33 50 48 61 60,73 53 69 77 73 67 65,60 66 42 55 60 56 61,~70,73 71 73 76 74 56 66,63 77 60 57 63 22 65,72 84 70 66 69 32 70',
  koc: '53 55 50 49 55 26 53,70 73 38 56 68 69 74,62 63 37 53 54 62 67,70 43 53 46 43 68 82,65 76 61 60 66 34 56,63 60 47 60 65 60 63,70 75 64 64 67 69 75,60 59 45 54 58 59 59,66 71 67 61 66 34 56,~70,66 90 61 54 71 27 61',
  kon: '68 70 67 63 68 26 66,66 81 59 61 70 57 70,66 50 34 42 50 65 71,68 64 31 42 54 67 77,75 79 62 74 78 68 78,65 70 56 64 69 60 66,67 37 60 60 59 66 76,71 69 70 74 72 58 68,72 82 69 70 72 61 69,~72,70 81 69 59 71 36 75',
  riz: '72 72 71 70 74 41 71,66 74 52 63 65 60 64,70 64 32 56 56 70 74,67 63 34 42 49 66 74,70 77 49 62 67 68 68,66 67 64 65 65 64 72,71 72 67 71 73 68 78,65 75 64 57 68 24 57,70 82 65 65 73 61 68,67 76 72 61 68 41 69,70 74 68 59 70 31 78',
  gen: '71 71 70 73 71 47 70,69 70 57 65 67 66 70,66 63 33 50 59 66 70,71 40 45 48 53 72 77,67 66 25 53 53 67 71,65 72 48 58 61 62 62,66 65 55 63 64 60 67,66 71 57 66 67 56 63,68 84 68 60 69 26 61,73 81 68 67 75 44 56,~68',
  amd: '74 71 70 69 79 47 75,67 52 36 44 51 67 74,67 37 29 47 47 67 77,69 66 29 48 52 70 69,66 71 44 58 64 62 69,71 73 68 65 72 69 76,66 69 61 68 69 54 63,65 77 63 57 68 25 72,~68,68 79 66 62 69 25 61,73 75 78 65 75 19 57',
  cor: '69 71 64 63 75 44 71,72 68 28 49 58 73 75,74 69 47 57 64 73 79,73 66 36 59 59 74 76,75 83 73 73 76 25 65,70 45 58 60 65 68 74,73 76 68 71 78 68 71,69 69 64 68 67 65 62,70 88 61 64 66 63 70,74 78 73 61 70 36 73,73 74 72 74 73 36 54',
  erz: '68 68 68 62 69 54 66,66 71 28 50 55 64 77,66 41 28 41 41 67 63,65 36 37 45 47 64 75,65 63 39 60 61 63 63,68 52 45 62 63 64 73,74 54 54 68 70 70 70,67 68 68 61 70 25 46,65 76 48 58 66 61 65,69 61 67 62 71 47 57,71 74 68 67 72 39 62',
  ala: '69 70 67 65 68 49 66,67 34 42 54 60 68 72,68 61 46 57 60 66 80,68 64 31 41 44 69 68,71 75 59 68 69 64 68,71 65 66 67 72 66 80,64 42 55 62 65 61 61,66 77 65 63 66 29 54,65 74 62 58 68 28 57,70 77 72 64 72 42 72,52 46 55 42 48 18 50',
  gfk: '66 64 63 64 67 28 66,70 82 46 59 64 64 74,68 69 41 55 57 65 81,68 61 37 48 52 70 71,69 86 70 64 68 61 69,~66,68 69 57 67 68 61 62,68 74 27 53 63 66 80,74 63 73 76 76 34 59,72 65 65 68 75 64 70,65 70 63 62 71 39 62',
  eyp: '64 68 63 58 67 33 65,60 58 38 51 62 58 59,63 72 40 55 58 61 74,63 54 22 46 38 62 72,~66,62 74 58 61 63 61 68,~66,67 91 54 61 71 39 55,69 77 68 67 73 22 41,58 75 58 42 60 18 53,64 75 64 52 65 21 61',
  tot: '77 77 76 76 78 45 76,83 76 73 82 79 78 75,81 54 47 75 70 82 80,81 90 60 65 72 80 81,80 72 62 78 76 77 73,85 79 74 82 80 81 84,80 67 73 79 80 75 73,81 88 76 74 86 60 74,82 87 83 76 83 34 69,78 86 80 70 79 29 64,79 70 79 66 76 42 75',
  avl: '76 76 75 76 76 56 74,81 70 67 75 76 78 76,77 50 51 71 68 77 71,81 66 41 75 69 83 74,79 87 65 75 81 73 63,84 64 56 78 78 83 78,78 54 66 74 75 76 76,83 69 80 81 82 78 84,80 71 74 73 83 70 71,80 65 78 81 84 66 60,79 76 77 69 79 40 76',
  new: '77 76 76 74 78 28 76,81 70 47 70 71 82 80,81 56 37 62 65 82 80,79 42 36 66 63 79 84,76 83 62 72 80 68 78,77 68 66 76 75 76 69,~76,76 75 72 74 78 72 68,83 78 64 81 82 80 68,79 76 77 78 79 60 66,80 82 81 75 81 43 66',
  ath: '85 84 81 76 85 49 82,75 83 64 69 72 69 75,78 64 42 53 57 79 77,84 53 52 76 70 85 79,79 77 68 75 74 77 81,79 50 65 79 80 75 70,70 71 57 67 70 63 69,79 81 78 77 80 67 68,76 84 71 70 78 45 66,84 93 77 79 86 37 67,80 92 79 74 77 47 83',
  vil: '82 81 81 71 81 43 85,73 82 66 69 71 69 74,78 78 41 65 73 79 82,78 78 60 73 72 77 82,79 82 56 75 76 75 75,76 90 70 68 77 67 73,80 72 73 75 78 78 82,79 59 72 74 75 77 77,82 86 76 77 84 51 68,79 83 80 74 82 41 74,80 81 81 78 81 59 66',
  bet: '77 77 76 77 79 41 77,76 78 54 70 74 72 65,79 67 59 70 71 80 76,79 66 33 59 66 79 80,77 87 50 69 75 71 74,78 55 66 75 74 76 73,81 66 75 83 80 74 72,81 85 81 79 82 48 71,83 57 78 85 86 59 60,81 89 75 73 84 37 70,79 81 78 75 81 45 78',
  nap: '80 79 80 80 80 43 81,82 83 71 73 72 79 80,83 75 51 61 64 84 80,76 70 28 63 63 77 76,80 79 77 78 84 56 52,82 72 77 76 81 79 81,75 55 59 76 77 71 52,86 80 83 77 82 80 86,79 80 77 73 84 50 68,85 59 82 89 84 66 67,78 83 78 65 73 42 79',
  rom: '85 79 81 78 86 58 85,84 69 50 61 66 85 82,83 74 53 69 70 83 84,81 71 49 72 69 82 80,77 80 72 73 74 73 70,81 74 74 77 83 77 83,81 54 74 79 76 79 82,80 82 76 79 81 48 66,80 90 63 75 81 75 77,85 77 84 85 86 42 62,83 86 83 73 85 38 68',
  ata: '86 84 85 76 87 30 86,74 55 26 50 58 75 78,79 73 36 59 62 80 80,78 65 62 68 69 78 80,79 73 73 78 77 75 67,79 63 76 78 77 66 75,82 81 73 78 80 80 81,76 68 70 73 79 65 69,78 88 66 74 78 65 64,81 73 78 81 82 57 67,76 60 78 58 72 27 73',
  lev: '77 78 75 81 77 32 76,77 80 48 62 69 77 76,82 74 58 73 72 82 80,79 73 44 70 72 79 81,80 79 71 79 78 76 67,84 76 75 85 85 75 69,75 61 47 67 72 73 78,80 74 69 77 85 64 66,79 67 77 77 80 67 76,78 89 71 70 78 50 70,83 70 83 71 81 38 78',
  rbl: '78 80 77 82 78 55 76,79 83 72 75 80 75 76,83 54 40 56 56 86 83,81 79 43 70 74 82 76,83 83 62 82 81 76 79,77 64 63 76 76 72 75,73 69 63 69 71 66 74,77 83 72 74 82 32 64,80 75 83 79 82 41 56,78 85 73 70 85 42 64,78 72 78 69 77 37 81',
  oma: '74 73 72 74 73 56 74,78 87 75 72 77 68 67,75 80 32 61 66 74 79,80 75 50 66 65 81 81,77 71 63 75 76 74 71,80 49 71 75 74 76 82,70 69 52 66 61 69 71,75 59 72 76 77 59 71,74 75 64 71 79 59 57,79 87 78 75 80 32 70,80 77 82 77 81 45 71',
  mon: '79 81 77 64 81 40 79,78 76 55 71 73 76 78,77 46 62 66 62 77 80,70 65 39 50 50 71 73,77 78 62 74 77 72 71,80 79 69 82 79 71 72,81 80 67 74 77 80 85,78 72 75 78 82 59 66,72 75 33 61 68 67 65,76 86 76 67 81 33 65,66 65 67 54 68 27 59',
  ben: '70 69 67 83 72 59 68,78 88 65 72 75 73 80,78 82 30 69 72 77 79,77 53 45 69 66 77 75,75 83 52 68 76 68 70,82 50 68 74 72 83 84,78 80 76 77 80 60 72,75 87 64 65 81 44 53,80 86 75 77 84 48 57,80 81 75 75 82 42 59,82 79 82 72 80 47 82',
  pto: '86 85 84 86 84 35 84,78 83 63 73 70 74 76,82 50 22 63 70 83 83,82 71 42 72 76 83 78,74 86 37 58 66 71 72,78 63 64 70 74 76 82,82 79 76 76 81 78 80,80 76 77 79 80 62 73,77 86 67 70 82 52 61,77 71 77 70 77 46 75,77 84 73 73 79 30 56',
  spo: '81 82 78 77 84 31 81,76 81 51 61 75 72 72,78 81 54 68 74 78 75,80 76 37 71 73 81 81,81 85 69 76 81 71 75,77 69 65 71 73 76 77,74 66 55 65 66 71 84,79 92 74 69 82 64 62,73 73 68 70 73 67 77,66 72 57 63 70 39 44,82 83 82 69 80 42 78',
  aja: '82 81 82 85 82 44 81,72 78 42 62 67 69 70,68 57 51 56 61 68 70,78 73 41 72 74 79 73,71 78 54 69 69 65 71,71 67 50 64 72 69 70,76 41 77 72 70 74 75,82 69 77 83 84 45 69,76 62 75 84 76 42 66,75 76 74 56 65 31 82,77 72 74 73 82 34 49',
  psv: '77 76 76 78 77 30 77,79 87 60 75 83 72 75,74 65 43 60 66 73 73,78 70 62 70 75 78 77,77 80 71 80 76 71 70,77 67 62 75 81 70 68,81 83 66 76 82 76 60,77 52 71 77 77 65 73,74 86 70 65 76 25 68,78 79 77 74 74 65 76,81 74 80 81 79 68 77',
  cel: '71 71 69 69 73 27 69,68 73 48 61 64 64 69,78 77 33 59 71 77 84,75 66 56 66 64 74 83,77 76 61 75 75 75 72,77 74 75 75 79 71 77,75 73 75 76 73 63 73,73 82 70 69 74 40 69,72 76 58 68 75 58 52,70 77 67 65 70 37 67,74 82 72 57 69 33 83',
  hil: '82 80 82 76 86 38 81,65 78 47 54 58 61 72,82 72 48 62 66 82 83,74 83 36 59 64 76 74,82 89 78 78 82 76 83,85 60 75 87 79 78 80,74 73 72 73 74 70 76,78 89 74 70 82 36 54,84 61 79 81 80 77 89,80 88 76 74 82 46 69,83 78 82 72 78 51 76',
  nas: '80 80 71 78 83 39 81,71 84 45 58 68 66 74,82 78 43 66 70 83 83,73 68 36 53 51 71 81,83 70 56 72 67 82 83,69 73 43 62 64 66 74,78 63 66 69 70 77 80,76 85 66 74 82 63 63,83 81 81 79 84 45 71,82 81 81 78 85 44 75,84 67 88 75 78 33 75',
  mia: '73 73 68 61 75 27 73,66 74 41 54 63 64 69,69 73 27 53 57 67 78,68 62 34 56 59 67 76,71 71 67 67 72 59 67,83 75 77 83 83 75 83,83 35 74 80 69 83 78,71 70 36 61 62 70 70,77 76 77 69 76 34 73,89 76 87 89 90 33 63,78 51 81 74 76 41 75',
  nor: '74 73 73 75 74 45 73,82 75 63 76 77 78 82,77 67 56 65 68 76 79,75 69 48 61 66 74 82,73 75 53 66 69 67 73,79 55 64 75 70 75 84,79 74 69 78 73 74 83,81 75 72 78 80 77 82,86 65 78 88 87 66 63,78 85 73 70 85 42 64,91 87 92 71 80 47 89',
  sui: '87 88 85 64 88 44 86,78 70 39 62 64 79 78,83 75 48 70 74 84 81,~76,77 88 72 70 79 62 65,81 48 72 77 77 78 71,85 45 75 85 74 78 81,81 80 67 74 77 80 85,74 59 67 72 75 74 70,~78,76 75 71 73 76 55 67',
  aut: '72 71 70 69 75 46 72,77 70 55 68 67 79 74,79 69 32 57 62 78 81,79 65 28 59 64 80 77,85 86 69 78 77 81 77,78 66 69 72 76 74 78,81 78 62 77 74 80 79,78 81 66 78 83 56 58,75 75 55 69 75 69 69,76 51 78 68 69 42 75,82 73 79 77 83 57 68',
  swe: '74 75 71 70 77 40 73,75 52 37 61 64 74 78,77 50 51 71 68 77 71,74 86 67 69 71 68 76,73 85 72 65 73 49 71,79 69 76 77 80 74 64,75 68 60 72 71 71 78,78 74 68 77 78 72 71,78 87 64 73 77 72 75,86 81 87 72 78 44 87,86 81 87 72 82 39 72',
  den: '74 75 73 75 75 49 73,79 68 67 70 72 79 80,79 39 57 71 65 80 83,~74,76 80 56 69 73 72 75,83 70 76 78 77 80 84,80 49 71 75 74 76 82,80 66 73 82 81 66 65,76 88 72 69 77 41 54,78 83 78 65 73 42 79,~73',
  pol: '77 78 76 71 77 27 79,81 70 67 75 76 78 76,82 50 22 63 70 83 83,82 71 42 72 76 83 78,71 68 29 47 53 71 74,77 77 74 79 76 61 66,82 77 77 81 83 70 63,75 68 70 76 76 45 65,78 88 66 74 78 65 64,84 67 85 79 80 44 80,71 66 72 63 70 31 69',
  sco: '71 72 71 69 71 47 70,75 69 56 70 74 74 64,73 75 56 64 64 69 85,75 60 32 51 56 76 80,80 72 62 78 76 77 73,75 55 59 76 77 71 52,77 68 79 74 77 73 76,71 88 66 67 75 28 52,86 80 83 77 82 80 86,83 69 80 81 82 78 84,75 59 76 66 71 36 84',
  uru: '78 79 74 71 79 43 80,~74,75 60 41 54 61 78 78,77 73 51 69 72 77 70,75 76 62 69 73 70 69,~75,87 90 84 83 81 81 85,79 59 68 77 76 78 72,81 85 69 76 81 71 75,77 86 76 72 74 49 82,76 77 73 64 76 47 85',
  col: '76 73 74 76 72 46 78,82 76 70 73 77 80 77,80 81 57 62 72 80 86,76 74 39 64 61 76 82,76 86 65 74 74 70 72,76 66 70 69 73 76 76,74 63 64 72 74 69 78,~79,~77,88 82 82 83 87 44 74,82 83 82 69 80 42 78',
  mex: '77 75 74 75 79 32 78,76 82 65 66 70 76 77,~77,75 53 35 60 62 77 74,73 84 50 63 71 69 78,78 81 70 78 75 65 68,76 68 66 71 67 71 82,77 79 60 65 70 78 76,77 83 68 71 76 72 74,78 54 79 73 73 46 75,84 91 83 70 81 37 82',
  ecu: '74 74 73 70 74 32 76,76 72 26 55 57 75 80,89 80 34 63 65 90 86,84 83 48 71 72 84 81,73 92 70 67 79 30 54,76 80 61 73 75 73 67,86 69 68 77 81 84 82,~74,73 78 69 69 74 38 59,73 80 73 66 72 48 75,~76',
  civ: '72 72 71 70 74 41 71,78 82 61 68 74 77 84,79 77 35 62 65 80 79,77 80 50 63 65 76 81,78 72 52 71 72 76 78,~80,78 58 66 73 72 77 82,84 93 77 75 87 47 70,~72,78 87 76 73 78 33 75,81 87 80 75 84 37 69',
  alg: '61 62 59 59 63 18 61,70 80 63 65 71 66 62,79 55 46 71 68 80 75,79 73 70 70 77 79 78,69 79 54 59 69 65 75,77 50 72 77 79 71 73,76 70 68 79 77 70 72,~83,80 74 69 77 85 64 66,81 84 52 76 84 77 69,80 77 82 77 81 45 71',
  nga: '~73,79 87 62 71 74 77 75,70 67 48 52 59 69 78,78 77 44 63 68 77 85,71 80 47 64 67 68 72,75 64 65 71 72 73 80,80 68 77 79 82 63 72,~68,75 76 76 60 70 30 78,85 89 84 65 78 51 86,83 86 83 73 84 32 68',
  kor: '~72,72 68 35 57 62 72 75,83 73 32 58 63 84 82,73 82 56 64 70 72 79,~72,76 62 70 76 77 63 65,72 64 67 70 74 66 75,76 65 71 73 78 66 66,80 72 76 81 83 52 63,75 78 75 55 69 43 82,81 81 81 79 80 41 74',
  can: '73 72 71 68 74 45 72,78 82 59 73 72 73 80,74 66 45 55 59 71 84,66 63 32 45 52 67 67,72 90 61 63 73 64 71,76 90 70 68 77 67 73,74 66 67 73 72 72 73,71 66 66 69 76 58 64,72 85 66 66 75 52 59,80 79 79 71 79 38 73,71 85 72 56 66 31 69'
};
/* teams2:end */
(function () { for (var k in XI2) { XI[k] = XI2[k]; RATED[k] = RATED2[k]; } })();
squads(CLUBS2, 'real', [], 9101);
squads(NATIONS2, 'nation', [], 9301);

/* A name as it goes above a head: tidied up, and only the last part of it if the whole is too long. */
function tidy(n) { n = String(n || '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim(); if (n.length > 14) n = n.split(' ').pop(); return n.slice(0, 14); }
/* The same team with the player's own names in it. Blank ones keep the name the team came with. */
function withNames(t, names) {
  if (!names || !names.some(function (n) { return tidy(n); })) return t;
  var out = {}; for (var k in t) out[k] = t[k];
  out.players = t.players.map(function (p, i) { return { name: tidy(names[i]) || p.name, num: p.num, look: p.look, r: p.r }; });
  return out;
}
/* A pasted line-up, one name to a line or separated by commas, with or without shirt numbers. */
function parseNames(text) {
  return String(text).split(/[\r\n;,]+/).map(function (n) { return tidy(n.replace(/\([^)]*\)/g, ' ').replace(/^[\s\d.):#•*–-]+/, '').replace(/[\s\d.):#–-]+$/, '')); }).filter(Boolean).slice(0, 11);
}
var ALL = TEAMS.concat(NATIONS, CLUBS, CLUBS2, NATIONS2);
/* bench:begin (written by tools/bench.js; do not edit by hand) */
var BENCH = {
  fen: "34 Günok GK, 22 Mercan DEF, 21 Oppong DEF, 17 Kahveci MID, 5 Yüksek MID, 10 Asensio MID, 9 Lukaku FWD",
  gal: "19 Güvenç GK, 17 Elmalı DEF, 90 Singo DEF, 99 Lemina MID, 21 Gül FWD, 27 Leão FWD, 10 Sané FWD",
  bes: "80 Alemdar GK, 35 Djaló DEF, 11 Ouattara DEF, 22 Bulut DEF, 29 Fakili MID, 4 Ndidi MID, 9 Hyeon-Gyu FWD",
  tra: "1 Yıldırım GK, 39 Özkacar DEF, 11 Tufan MID, 3 Mendy MID, 8 Bouchouari MID, 19 Eskihellaç FWD, 58 Şimşir FWD",
  rma: "13 Lunin GK, 22 Rüdiger DEF, 24 Dumfries DEF, 18 Carreras DEF, 20 Bernardo MID, 6 Camavinga MID, 9 Endrick FWD",
  bar: "25 Livaković GK, 12 Espart DEF, 15 Christensen DEF, 20 Olmo MID, 22 Bernal MID, 6 Gavi MID, 14 Adeyemi FWD",
  atl: "1 Musso GK, 21 Romero DEF, 24 Le Normand DEF, 5 Cardoso MID, 23 Hjulmand MID, 11 Lookman FWD, 15 David FWD",
  bay: "40 Urbig GK, 3 Min-Jae DEF, 19 Davies DEF, 11 Brown MID, 42 Karl MID, 8 Bischof MID, 7 Gnabry FWD",
  dor: "33 Meyer GK, 5 Bensebaïni DEF, 39 Mané DEF, 19 Karetsas MID, 17 Chukwuemeka MID, 21 Fábio FWD, 18 Nwaneri FWD",
  par: "12 Chevalier GK, 6 Zabarnyi DEF, 21 Hernández DEF, 11 Akliouche MID, 8 Ruiz MID, 9 Torres FWD, 24 Mayulu FWD",
  int: "49 Provedel GK, 30 Augusto DEF, 28 Pavard DEF, 7 Zieliński MID, 22 Mkhitaryan MID, 94 Esposito FWD, 99 Spence FWD",
  mil: "96 Torriani GK, 2 Estupiñán DEF, 13 Bocoum DEF, 70 Cissè MID, 30 Jashari MID, 20 Hutchinson FWD, 21 Chukwueze FWD",
  juv: "33 Neto GK, 4 Gatti DEF, 29 Sarr MID, 31 González MID, 17 Alajbegović FWD, 27 Woltemade FWD, 7 Conceição FWD",
  ars: "13 Kepa GK, 49 Lewis-Skelly DEF, 12 Timber DEF, 5 Hincapié DEF, 17 Tzolis MID, 10 Eze MID, 14 Gyökeres FWD",
  mci: "28 Rulli GK, 27 M. Nunes DEF, 33 O'Reilly DEF, 82 Lewis DEF, 32 Bouaddi MID, 42 Semenyo MID, 7 Ndiaye FWD",
  liv: "25 Mamardashvili GK, 21 Tsimikas DEF, 30 Frimpong DEF, 42 Nyoni MID, 38 Gravenberch MID, 73 Ngumoha FWD, 23 Muñoz FWD",
  che: "39 Penders GK, 5 Lacroix DEF, 3 Fofana DEF, 21 Hato DEF, 14 Henderson MID, 41 Estêvão MID, 18 Welbeck FWD",
  mun: "12 Darlow GK, 23 Shaw DEF, 3 Mazraoui DEF, 26 Heaven DEF, 17 Santos MID, 7 Mount MID, 9 Rashford FWD",
  esp: "12 Martínez GK, 13 Grimaldo DEF, 14 Huijsen DEF, 15 García DEF, 16 Merino MID, 17 Fermín MID, 18 Torres FWD",
  tur: "12 Günok GK, 13 Söyüncü DEF, 14 Topçu DEF, 15 Kabak DEF, 16 Özcan MID, 17 Kabasakal MID, 18 Gül FWD",
  arg: "12 Musso GK 82, 13 Medina DEF, 14 Vega DEF, 15 Perrone MID, 16 Nico Paz FWD, 17 Prestianni FWD",
  fra: "12 Samba GK 81, 13 Gusto DEF, 14 Jacquet DEF, 15 Cherki MID, 16 da Cunha MID, 17 Doué FWD",
  eng: "12 Henderson GK 82, 13 James DEF 84, 14 Trent DEF 84, 15 Palmer MID 85, 16 Eze MID 84, 17 Foden MID 84, 18 Saka FWD 87",
  mar: "12 Bono GK, 13 Maamar DEF, 14 Aguerd DEF, 15 Salah-Eddine DEF, 16 Ezzalzouli MID",
  por: "12 Rui Silva GK 81, 13 Matheus Nunes DEF 83, 14 Rúben Neves MID 85, 15 Bernardo Silva MID 84, 16 Trincão MID 83, 17 Gonçalves MID 82, 18 Rafael Leão FWD 83",
  bra: "12 Lucas Perri GK, 13 Vanderson DEF, 14 Jonathan Jesus DEF, 15 João Gomes MID, 16 Estêvão FWD, 17 Endrick FWD",
  bel: "12 Lammens GK 82, 13 Saelemaekers DEF 80, 14 Onana MID 81, 15 Vanaken MID 81, 16 Lukaku FWD 82, 17 Carrasco FWD 82, 18 Openda FWD 80",
  ger: "12 ter Stegen GK, 13 Thiaw DEF, 14 Mittelstädt DEF, 15 Gruda MID, 16 Scherhant MID",
  cro: "12 Kotarski GK 75, 13 Kramarić MID 81, 14 Vlašić MID 80, 15 Pašalić MID 79, 16 Budimir FWD 82, 17 Livaja FWD 77, 18 Musa FWD 77",
  jpn: "12 Kokubo GK 74, 13 Sugawara DEF, 14 Watanabe DEF, 15 Sakamoto MID, 16 Soma MID, 17 Goto FWD",
  ita: "12 Carnesecchi GK, 13 Ahanor DEF, 14 Coppola DEF, 15 Di Lorenzo DEF, 16 Romano MID, 17 Mandragora MID, 18 Raspadori FWD",
  tot: "12 Dúbravka GK 77, 13 Senesi DEF 82, 14 Udogie DEF 79, 15 Maddison MID 82, 17 Kulusevski MID 81, 21 Simons MID 81",
  avl: "40 Bizot GK, 12 Ruggeri DEF 78, 13 Wan-Bissaka DEF 78, 15 Onana MID 81, 16 Barkley MID 77, 17 Bailey MID 77",
  new: "13 Pope GK 78, 14 Livramento DEF 81, 15 Schär DEF 81, 16 Joelinton MID 80, 17 Wissa FWD 80, 18 Elanga FWD 79",
  ath: "12 Padilla GK 69, 13 Vivian DEF 82, 18 Yeray DEF 80, 19 Sancet MID 82, 20 Jauregizar MID 79, 21 Prados MID 77, 22 Guruzeta FWD 78",
  vil: "13 Júnior GK 78, 16 Romero DEF 80, 19 Foyth DEF 79, 20 Costa DEF 76, 21 Moreno FWD 81, 24 Pépé FWD 81, 26 Akhomach FWD 75",
  bet: "12 Conde GK 76, 13 Llorente DEF 79, 14 Lo Celso MID 80, 15 Ruibal MID 77, 16 Fidalgo MID 77, 17 Riquelme MID 76, 18 Parrott FWD 78",
  nap: "12 Meret GK 81, 14 Buongiorno DEF 81, 15 Spinazzola DEF 80, 17 Beukema DEF 78, 18 Olivera DEF 77, 20 Lobotka MID 83, 23 Neres FWD 81",
  rom: "12 Gollini GK 74, 13 Koulierakis DEF 76, 15 Pellegrini MID 78, 16 Mora MID 77, 19 Rensch MID 75, 24 Castro FWD 77",
  lev: "13 Blaswich GK 74, 15 Andrich DEF 78, 16 Badé DEF 77, 17 Palacios MID 83, 18 Tella MID 78, 19 Terrier MID 77, 20 Kofane FWD 77",
  rbl: "12 Nyland GK 74, 13 Henrichs DEF 78, 14 Baumgartner MID 82, 15 Seiwald MID 81, 16 Reitz MID 77, 18 Ouédraogo MID 76, 19 Vermeeren MID 76",
  oma: "13 Van Neck GK 63, 14 Meïté DEF 75, 15 Timber MID 79, 16 Kondogbia MID 76, 17 Gomes MID 75, 18 Maupay FWD 74",
  mon: "12 Köhn GK 77, 13 Salisu DEF 76, 14 Minamino MID 77, 16 Fati MID 77, 17 Balogun FWD 80, 18 Biereth FWD 76",
  ben: "12 Trubin GK 80, 13 Aursnes MID 81, 15 Ríos MID 78, 16 Barreiro MID 77, 17 Kamiński MID 77, 18 Lukébakio FWD 80, 19 Durán FWD 78",
  pto: "14 Ramos GK 73, 15 Moura DEF 76, 16 Fernandes DEF 76, 17 Varela MID 80, 18 Hwang MID 76, 21 Samu FWD 80, 22 Sainz FWD 76",
  spo: "12 Virgínia GK 72, 13 Debast DEF 78, 14 Zalazar MID 82, 15 Gonçalves MID 82, 16 Bragança MID 77, 17 Santos MID 75, 18 Ioannidis FWD 76",
  aja: "12 Paes GK 71, 13 Henrique DEF 77, 14 Blind DEF 75, 16 Regeer MID 73, 17 Leonardo FWD 78, 19 Dolberg FWD 77, 20 Carrizo FWD 74",
  psv: "12 Olij GK 75, 13 Schouten DEF 80, 14 Yarek DEF 77, 15 Flamingo DEF 76, 16 Wanner MID 76, 19 Pepi FWD 78, 22 Pléa FWD 77",
  cel: "12 Doohan GK 61, 14 Johnston DEF 78, 15 Trusty DEF 74, 16 Hatate MID 74, 17 Ox-Chamberlain MID 73, 18 Jota FWD 76, 19 Hassan FWD 73",
  hil: "12 Al Owais GK 69, 13 Lajami DEF 69, 14 Al Dawsari MID 80, 15 Mandash MID 70, 16 Benzema FWD 82, 17 Meïté FWD 72",
  nas: "13 Al Aqidi GK 71, 14 Al Ghannam DEF 71, 15 Yahya DEF 70, 16 Al Sharari DEF 65, 18 Coman MID 83, 19 Al Hassan MID 65, 21 Al Hamdan FWD 66",
  mia: "12 Barraza GK 64, 13 Reguilón DEF 72, 14 Mura DEF 71, 15 Allen DEF 68, 18 Falcón DEF 68, 20 Allende MID 71, 21 Ayala MID 68",
  sam: "12 Bayazıt GK 69, 13 Borevković DEF 70, 14 Makoumbou MID 72, 15 Kayan MID 68, 16 Mouandilmadji FWD 71, 19 Kaya FWD 68, 20 Tavşan FWD 68",
  kas: "25 Yanar GK, 5 Jessen DEF, 14 Mouanga DEF, 16 Baldursson MID, 19 Rafferty MID, 11 Diarra MID, 50 Yalçın FWD",
  goz: "25 Gugeshashvili GK, 13 Yıldırım DEF, 3 Godói DEF, 6 Matos MID, 18 Anjorin MID, 39 Janderson FWD, 22 Armstrong FWD",
  koc: "23 Piri GK, 4 Zoukrou DEF, 21 Haïdara DEF, 14 Show MID, 75 Bingöl MID, 7 Agyei FWD, 26 Altunbaş FWD",
  kon: "1 Ertaş GK, 4 Demirbağ DEF, 15 Awaziem DEF, 2 Oğuz DEF, 66 Tóth MID, 94 Destan FWD, 19 Colley FWD",
  riz: "30 Görgen GK, 21 Bakayoko DEF, 5 Sanuç DEF, 99 Bulut MID, 6 Diakité MID, 29 Borrelli FWD, 79 Doicaru FWD",
  ala: "23 Bayram GK, 4 Özyurt DEF, 58 Maestro MID, 10 Hagi MID, 22 Fernandes MID, 88 Özdemir MID, 19 Cédric FWD",
  ibf: "98 Dilmen GK, 27 Ba DEF, 42 Şahiner DEF, 21 Operi DEF, 20 Güneş MID, 91 Yıldırım FWD, 11 Fayzullaev FWD",
  eyp: "31 Moldovan GK, 5 El Yamiq DEF, 21 Giordano DEF, 28 İlter MID, 70 Demir MID, 11 Pintor FWD",
  ata: "57 Sportiello GK, 16 Bellanova DEF, 47 Bernasconi DEF, 70 Gaetano MID, 11 Rowe MID, 19 Kessié MID, 9 Scamacca FWD",
  gfk: "35 Dadakdeniz GK, 23 Çalhanoğlu DEF, 5 Sarıkaya DEF, 21 Sylla DEF, 7 Bacuna MID, 61 Özçiçek MID, 9 Stewart FWD",
  amd: "71 Bozan GK, 12 Sor MID, 13 Lutin MID, 14 Khalil MID, 6 Üstündağ MID, 17 Gül MID, 45 Diagne FWD",
  cor: "12 Erentürk GK, 13 Saatçı DEF, 15 Şengül DEF, 16 Fredy MID, 14 Özdemir MID, 17 Karlsbakk MID, 18 Mahmic MID",
  erz: "31 Orbanić GK, 3 Kırtay DEF, 23 Bayrak DEF, 25 Kara DEF, 36 Ebosele DEF, 8 Akgün MID, 12 Kerk FWD",
  ned: "12 Roefs GK 81, 13 Timber DEF 84, 14 De Ligt DEF 82, 15 De Vrij DEF 82, 16 Frimpong DEF 81, 17 Veerman MID 82, 18 Simons MID 81",
  usa: "12 Turner GK, 13 Carter-Vickers DEF 78, 14 Cardoso MID 80, 15 Weah MID 78, 16 Pepi FWD 78, 17 Zendejas FWD 78",
  sen: "12 Mendy GK 81, 13 Koulibaly DEF 82, 14 Ndiaye MID 82, 15 Diarra MID 77, 16 Ciss MID 77, 17 Diao MID 76, 18 Dia FWD 78",
  sui: "12 Sommer GK 84, 13 Schär DEF 81, 14 Manzambi MID 80, 15 Sow MID 76, 16 Vargas FWD 78, 17 Okafor FWD 77",
  aut: "12 Pentz GK 72, 13 Baidoo DEF 78, 14 Friedl DEF 77, 15 Sabitzer MID 81, 16 Chukwuemeka MID 78, 17 Wimmer MID 77, 18 Grillitsch MID 77",
  swe: "12 Törnqvist GK 73, 13 Hien DEF 79, 14 Svensson DEF 79, 15 Starfelt DEF 78, 16 Kulusevski MID 81, 17 Larsson MID 77, 18 Elanga FWD 79",
  den: "12 Rønnow GK 78, 13 Christensen DEF 79, 14 Froholdt MID 82, 15 Jensen MID 80, 16 Stage MID 79, 17 Nørgaard MID 79, 18 Dreyer FWD 79",
  pol: "12 Grabara GK 81, 13 Frankowski DEF 76, 14 Kędziora DEF 74, 15 Walukiewicz DEF 74, 16 Moder MID 74, 17 Pietuszewski MID 74, 18 Milik FWD 76",
  sco: "12 Kelly GK, 13 Tierney DEF 77, 14 Christie MID 78, 15 McGregor MID 77, 16 Holsgrove MID 75, 17 Adams FWD 77, 18 Shankland FWD 77",
  uru: "12 Cardozo GK 74, 13 Giménez DEF 82, 14 R. Araújo DEF 80, 15 Zalazar MID 82, 16 Torreira MID 81, 17 Arambarri MID 80, 18 Nández MID 78",
  col: "12 Montero GK 76, 13 Ríos MID 78, 14 Hernández FWD 79, 15 Zapata FWD 79, 16 Durán FWD 78, 17 Villa FWD 77, 18 Martínez FWD 77",
  mex: "12 Acevedo GK 74, 13 Pineda MID 78, 14 Ruiz MID 77, 15 Fidalgo MID 77, 16 Álvarez MID 77, 17 Giménez FWD 78, 18 Vega FWD 77",
  ecu: "12 Valle GK 73, 13 Estupiñán DEF 78, 14 Mercado MID 74, 15 Páez MID 74, 16 Sornoza MID 73",
  civ: "12 Lafont GK 74, 13 Ndicka DEF 83, 14 Amad MID 79, 15 Boga MID 78, 16 Amani MID 78, 17 Guessand FWD 78",
  alg: "12 Zidane GK 68, 13 Zorgane MID 79, 14 Aouar MID 78, 15 Benrahma MID 77, 16 Kebbal MID 77, 17 Amoura FWD 79, 18 Hadj Moussa FWD 77",
  nga: "12 Okoye GK 76, 13 Onyedika MID 78, 14 Tella MID 78, 15 Chukwueze MID 78, 16 Ejuke MID 76, 17 Simon MID 76, 18 Onuachu FWD 77",
  kor: "12 Lee Chang-geun GK 74, 13 Castrop MID 75, 14 L. Dong-gyeong MID 75, 15 Park Jin-seob MID 73, 16 Kim Jin-gyu MID 73, 17 Kim Dae-won MID 73, 18 Yang Hyun-jun FWD 73",
  can: "12 Borjan GK 77, 13 Davies DEF 82, 14 Bombito DEF 74, 15 Koné MID 75, 16 Osorio MID 73, 17 Ahmed MID 72, 18 Larin FWD 75",
  nor: "12 Tangvik GK 71, 13 Tripić MID 78, 14 Sørloth FWD 83, 15 Schjelderup FWD 80, 16 King FWD 78, 17 Strand Larsen FWD 77",
  gen: "23 Akkan GK, 15 Çelik DEF, 88 Üzüm DEF, 77 Dursun DEF, 19 Niasse MID, 83 Luís MID, 20 Koïta FWD"
};
/* bench:end */
/* Every side's bench. An invented club gets invented names; a real one the men named above, each rated a little below the weakest
   starter in his line, since only the eleven's own ratings were looked up. A side with no entry simply has nobody to bring on. */
var BENCH_ROLES = ['GK', 'DEF', 'DEF', 'MID', 'MID', 'FWD', 'FWD'];
ALL.forEach(function (t, i) {
  var rng = root.Sim.makeRng(7001 + i * 53), have = {}, form = root.Sim.FORMATIONS[t.formation] || [], low = {};
  t.players.forEach(function (p, k) { have[p.name] = 1; var role = form[k] ? form[k][0] : 'MID', o = p.r ? p.r.ovr : 0; if (o && (!low[role] || o < low[role])) low[role] = o; });
  if (t.group === 'club') {
    t.bench = [];
    while (t.bench.length < 7) { var n = A[Math.floor(rng() * A.length)] + B[Math.floor(rng() * B.length)]; if (have[n]) continue; have[n] = 1; t.bench.push({ name: n, num: 12 + t.bench.length, pos: BENCH_ROLES[t.bench.length], look: Math.floor(rng() * 20) }); }
    return;
  }
  t.bench = (BENCH[t.id] || '').split(', ').filter(Boolean).map(function (e) {
    var w = e.split(' '), own = /^\d+$/.test(w[w.length - 1]) ? +w.pop() : 0, pos = w.pop(), num = +w.shift(), base = low[pos] || low.MID || 72;      // his own rating if it was looked up, else a guess from the eleven
    return { name: tidy(w.join(' ')), num: num, pos: pos, look: Math.floor(rng() * 20), r: own ? { ovr: own } : { ovr: Math.max(56, base - (pos === 'GK' ? 4 : 1)), est: true } };
  });
});
ALL.forEach(function (t, i) { t.index = i; });

/* Leagues, for picking a team the way a football game does: first the league, then the team. A country's clubs go under its
   league; national teams go by part of the world. */
var LEAGUES = [
  { id: 'tr', name: 'Süper Lig' }, { id: 'en', name: 'Premier League' }, { id: 'es', name: 'La Liga' }, { id: 'it', name: 'Serie A' }, { id: 'de', name: 'Bundesliga' },
  { id: 'fr', name: 'Ligue 1' }, { id: 'pt', name: 'Liga Portugal' }, { id: 'nl', name: 'Eredivisie' }, { id: 'row', name: 'Rest of the world' },
  { id: 'eu', name: 'Nations: Europe' }, { id: 'am', name: 'Nations: Americas' }, { id: 'aa', name: 'Nations: Africa and Asia' }, { id: 'fc', name: 'Floodlight clubs' }
];
var LG = { bay: 'de', dor: 'de', ars: 'en', mci: 'en', liv: 'en', che: 'en', mun: 'en', rma: 'es', bar: 'es', atl: 'es', par: 'fr', int: 'it', mil: 'it', juv: 'it', fen: 'tr', gal: 'tr', bes: 'tr', tra: 'tr',
  esp: 'eu', fra: 'eu', eng: 'eu', por: 'eu', bel: 'eu', ned: 'eu', ger: 'eu', ita: 'eu', cro: 'eu', tur: 'eu', arg: 'am', bra: 'am', usa: 'am', mar: 'aa', sen: 'aa', jpn: 'aa' };
ALL.forEach(function (t) { if (!t.lg) t.lg = LG[t.id] || 'fc'; });
/* How good a side is in one number, and in stars the way football games show it. */
function overallOf(t) { return Math.round((t.rating.att + t.rating.mid + t.rating.def) / 3); }
function stars(t) { var o = overallOf(t), cut = [83, 79, 75, 71, 69, 67, 65, 63, 60]; for (var i = 0; i < cut.length; i++) if (o >= cut[i]) return 5 - i * 0.5; return 0.5; }
/* The teams of a league, strongest first (their places in the full list). */
function inLeague(id) {
  var out = []; ALL.forEach(function (t, i) { if (t.lg === id) out.push(i); });
  return out.sort(function (a, b) { return overallOf(ALL[b]) - overallOf(ALL[a]) || (ALL[a].name < ALL[b].name ? -1 : 1); });
}

function rgb(h) { return [parseInt(h.substr(1, 2), 16), parseInt(h.substr(3, 2), 16), parseInt(h.substr(5, 2), 16)]; }
function dist(a, b) { var x = rgb(a), y = rgb(b); return Math.sqrt((x[0] - y[0]) * (x[0] - y[0]) + (x[1] - y[1]) * (x[1] - y[1]) + (x[2] - y[2]) * (x[2] - y[2])); }

var REF_COLS = ['#17191f', '#f4ee3c', '#2fd3c0', '#7a3cff', '#ff5fa2', '#ff7a1a', '#f1f3f8'];      // what the officials may wear, in order of preference
var GK_COLS = ['#ff7a1a', '#b8f02a', '#35d0ff', '#f04fa0', '#ffd21a', '#9b5cff', '#3ee08a', '#ff4d3d', '#e9edf5', '#20232c'];

/* Two patterned shirts made of the same two colours look alike whichever colour comes first (black and white v white and black). */
function sameStripes(a, b) {
  var near = function (c) { return dist(c, b.shirt) < 60 || dist(c, b.trim) < 60; };
  return a.pattern !== 'plain' && b.pattern !== 'plain' && near(a.shirt) && near(a.trim);
}

/* Pick the pair of shirts that is easiest to tell apart, then keeper colours unlike every shirt on the pitch. */
function kitsFor(home, away) {
  // first choice kits if they differ enough; otherwise the first change-kit pairing that does; otherwise the best there is
  var pairs = [[home.kit, away.kit], [home.kit, away.alt], [home.alt, away.kit], [home.alt, away.alt]], best = null, bd = -1;
  for (var i = 0; i < 4; i++) {
    var d = dist(pairs[i][0].shirt, pairs[i][1].shirt);
    if (sameStripes(pairs[i][0], pairs[i][1])) d = Math.min(d, 60);
    if (d >= 190) { best = pairs[i]; bd = d; break; }
    if (d > bd) { bd = d; best = pairs[i]; }
  }
  var out = [], used = [best[0].shirt, best[1].shirt, '#2b8a48'];
  var prefer = [home.gk, away.gk];
  for (var t = 0; t < 2; t++) {
    var pick = prefer[t], ok = function (c) { for (var j = 0; j < used.length; j++) if (dist(c, used[j]) < 150) return false; return true; };
    if (!ok(pick)) { var bs = -1; for (var g = 0; g < GK_COLS.length; g++) { var m = 1e9; for (var j = 0; j < used.length; j++) m = Math.min(m, dist(GK_COLS[g], used[j])); if (m > bs) { bs = m; pick = GK_COLS[g]; } } }
    used.push(pick);
    var k = best[t];
    out.push({ shirt: k.shirt, trim: k.trim, shorts: k.shorts, socks: k.socks, pattern: k.pattern, sleeve: k.sleeve || k.shirt, gk: pick });
  }
  // the referee and his assistants: black if nobody on the pitch is near it, otherwise the colour furthest from every shirt and keeper
  var rc = REF_COLS[0], rb = -1;
  for (var c = 0; c < REF_COLS.length; c++) {
    var md = 1e9, tr = 1e9; for (t = 0; t < 2; t++) md = Math.min(md, dist(REF_COLS[c], out[t].shirt), dist(REF_COLS[c], out[t].gk));
    for (t = 0; t < 2; t++) if (best[t].pattern !== 'plain') tr = Math.min(tr, dist(REF_COLS[c], best[t].trim));      // the second colour of a striped shirt counts too, a little less
    if (md >= 135 && tr >= 75) { rc = REF_COLS[c]; break; }
    if (md > rb) { rb = md; rc = REF_COLS[c]; }
  }
  out.push({ shirt: rc, trim: rc === '#17191f' ? '#f4ee3c' : '#17191f', shorts: '#15161c', socks: '#15161c', pattern: 'plain', sleeve: rc, gk: rc });
  return out;
}

var api = { BENCH: BENCH, TEAMS: ALL, LEAGUES: LEAGUES, inLeague: inLeague, overall: overallOf, stars: stars, kitsFor: kitsFor, withNames: withNames, parseNames: parseNames, asOf: AS_OF };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.Teams = api;
})(typeof window !== 'undefined' ? window : globalThis);
