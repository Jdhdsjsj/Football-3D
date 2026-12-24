/* Floodlight Cup: the teams. Eight invented clubs, sixteen national teams, then eighteen real clubs.
   The order matters: saved cups point at teams by their place in this list, so new teams only ever go on the end.
   Real clubs and countries appear by name, in plain kits of their colours: no badges, no kit designs, no sponsors.
   Their players are the real ones: each club's usual eleven of the 2026-27 season with their shirt numbers, and each
   country's usual eleven from the autumn 2026 internationals wearing 1 to 11. The figures on the pitch stay generic
   drawings, not likenesses. The player can type any names they like instead. Every cheer was written for this game;
   none is a real fan song.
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
  { id: 'esp', cheer: ["¡Vamos, España, a por el gol!", "ba-mos es-pa-nya, a por el gol"], name: 'Spain', short: 'ESP', kit: kit('#c8102e', YEL, NAVY, NAVY), alt: kit(W, '#c8102e', W, W), gk: '#35d0ff' },
  { id: 'arg', cheer: ["¡Argentina, tu gente te empuja!", "ar-hen-ti-na, tu hen-te tem-pu-ha"], name: 'Argentina', short: 'ARG', kit: kit('#79bfea', W, K, W, 'stripes'), alt: kit(NAVY, '#79bfea', NAVY, NAVY), gk: '#b8f02a' },
  { id: 'fra', cheer: ["Allez la France, on saute, on danse !", "a-le la frans, on sot on dans"], name: 'France', short: 'FRA', kit: kit('#21409a', W, W, RED), alt: kit(W, '#21409a', '#21409a', W), gk: '#ffd21a' },
  { id: 'eng', cheer: ["England, England, hear the noise!", "ing-lənd ing-lənd, hir də noyz"], name: 'England', short: 'ENG', kit: kit(W, RED, NAVY, W), alt: kit(RED, W, RED, RED), gk: '#3ee08a' },
  { id: 'mar', cheer: ["Yalla, yalla, ya Maghrib!", "yal-la yal-la, ya mag-rib"], name: 'Morocco', short: 'MAR', kit: kit('#c1272d', GRN, '#c1272d', GRN), alt: kit(W, GRN, W, W, 'sash'), gk: '#ffd21a' },
  { id: 'por', cheer: ["Portugal, força, mais um golo!", "por-tu-gal for-sa, may-zum go-lu"], name: 'Portugal', short: 'POR', kit: kit('#a3122b', YEL, GRN, '#a3122b'), alt: kit(W, '#a3122b', W, W), gk: '#35d0ff' },
  { id: 'bra', cheer: ["Samba no pé, Brasil, é gol!", "sam-ba nu pe, bra-ziw e gow"], name: 'Brazil', short: 'BRA', kit: kit('#f7d417', '#1f8a43', '#2053b4', W), alt: kit('#2053b4', '#f7d417', W, '#2053b4'), gk: '#9b5cff' },
  { id: 'bel', cheer: ["Allez, België, tous ensemble!", "a-le bel-hi-yə, tu-zan-sam-blə"], name: 'Belgium', short: 'BEL', kit: kit(RED, K, K, YEL), alt: kit(YEL, K, K, YEL), gk: '#3ee08a' },
  { id: 'ned', cheer: ["Kom op, Oranje, kleur het veld!", "kom op o-ran-yə, klör het velt"], name: 'Netherlands', short: 'NED', kit: kit('#f36c21', K, '#f36c21', '#f36c21'), alt: kit(NAVY, '#f36c21', NAVY, NAVY), gk: '#35d0ff' },
  { id: 'ger', cheer: ["Deutschland, los, das Tor ist groß!", "doyç-lant los, das tor ist gros"], name: 'Germany', short: 'GER', kit: kit(W, K, K, W), alt: kit(K, RED, K, K), gk: '#ff7a1a' },
  { id: 'ita', cheer: ["Azzurri, avanti, cantiamo in tanti!", "a-dzu-ri a-van-ti, kan-tya-mo in tan-ti"], name: 'Italy', short: 'ITA', kit: kit('#2565c7', W, W, '#2565c7'), alt: kit(W, '#2565c7', '#2565c7', W), gk: '#ffd21a' },
  { id: 'cro', cheer: ["Vatreni, naprijed, svi na noge!", "va-tre-ni na-pri-yed, svi na no-ge"], name: 'Croatia', short: 'CRO', kit: kit(W, RED, W, '#21409a', 'stripes'), alt: kit(NAVY, RED, NAVY, NAVY), gk: '#3ee08a' },
  { id: 'usa', cheer: ["U-S-A, all the way!", "yu es ey, ol də wey"], name: 'USA', short: 'USA', kit: kit(NAVY, RED, W, NAVY), alt: kit(W, NAVY, NAVY, W), gk: '#ff7a1a' },
  { id: 'jpn', cheer: ["Ganbare Nippon, mō itten!", "gan-ba-re nip-pon, mo it-ten"], name: 'Japan', short: 'JPN', kit: kit('#223a8f', W, '#223a8f', '#223a8f'), alt: kit(W, RED, W, W), gk: '#ffd21a' },
  { id: 'sen', cheer: ["Allez les Lions, faites trembler le sol !", "a-le le lyon, fet tran-ble lə sol"], name: 'Senegal', short: 'SEN', kit: kit(W, GRN, W, W), alt: kit(YEL, GRN, YEL, YEL), gk: '#f04fa0' },
  { id: 'tur', cheer: ["Kırmızı beyaz, durmak olmaz!"], name: 'Türkiye', short: 'TUR', lang: 'tr', kit: kit('#d81e2c', W, '#d81e2c', '#d81e2c'), alt: kit(W, '#d81e2c', W, W), gk: '#35d0ff' }
];
/* Real clubs, in the order of UEFA's five-year club coefficient table in December 2026; overall ratings step down in that order. */
var CLUBS = [
  { id: 'bay', cheer: ["Ganz München bebt, der Süden lebt!", "gants mün-hən bept, der zü-dən lept"], name: 'Bayern München', short: 'BAY', lang: 'de', kit: kit('#d8122c', W, '#d8122c', '#d8122c'), alt: kit(W, '#d8122c', W, W), gk: '#3ee08a' },
  { id: 'ars', cheer: ["Loud and proud, the Gunners' crowd!", "lawd ənd prawd, də ga-nəz krawd"], name: 'Arsenal', short: 'ARS', kit: kit('#e0202b', W, W, '#e0202b', 'plain', W), alt: kit('#f3d43b', NAVY, NAVY, '#f3d43b'), gk: '#35d0ff' },
  { id: 'rma', cheer: ["¡Madrid de noche, Madrid de gol!", "ma-drid de no-çe, ma-drid de gol"], name: 'Real Madrid', short: 'RMA', lang: 'es', kit: kit(W, '#c9a227', W, W), alt: kit('#1d2456', '#c9a227', '#1d2456', '#1d2456'), gk: '#b8f02a' },
  { id: 'par', cheer: ["Paris debout, le but est à nous !", "pa-ri də-bu, lə bü-te-ta nu"], name: 'Paris Saint-Germain', short: 'PAR', lang: 'fr', kit: kit('#14224f', RED, '#14224f', '#14224f'), alt: kit(W, RED, W, W), gk: '#ffd21a' },
  { id: 'int', cheer: ["Nero e blu, spingi di più!", "ne-ro e blu, spin-ci di pyu"], name: 'Inter', short: 'INT', lang: 'it', kit: kit('#1557b8', '#101216', '#101216', '#101216', 'stripes'), alt: kit(W, '#1557b8', W, W), gk: '#b8f02a' },
  { id: 'bar', cheer: ["Amunt, Barça, que tremoli el camp!", "a-mun bar-sa, kə trə-må-li əl kam"], name: 'Barcelona', short: 'BAR', lang: 'ca', kit: kit('#1d3f94', '#a41440', '#1d3f94', '#1d3f94', 'stripes'), alt: kit('#f2cf2e', '#a41440', '#f2cf2e', '#f2cf2e'), gk: '#3ee08a' },
  { id: 'mci', cheer: ["Light it up, City, light it up!", "layt it ap si-ti, layt it ap"], name: 'Manchester City', short: 'MCI', kit: kit('#7cc3ee', W, W, '#7cc3ee'), alt: kit('#20222b', '#7cc3ee', '#20222b', '#20222b'), gk: '#ff7a1a' },
  { id: 'liv', cheer: ["Mersey red, full steam ahead!", "mör-zi red, ful stim ə-hed"], name: 'Liverpool', short: 'LIV', kit: kit('#c8102e', W, '#c8102e', '#c8102e'), alt: kit(W, '#c8102e', K, W), gk: '#b8f02a' },
  { id: 'dor', cheer: ["Die Wand steht auf, Dortmund, lauf!", "di vant şteyt awf, dort-munt lawf"], name: 'Borussia Dortmund', short: 'DOR', lang: 'de', kit: kit('#fbd914', K, K, '#fbd914'), alt: kit(K, '#fbd914', K, K), gk: '#35d0ff' },
  { id: 'atl', cheer: ["¡Rojo y blanco, corazón y garra!", "ro-ho i blan-ko, ko-ra-son i ga-ra"], name: 'Atlético Madrid', short: 'ATL', lang: 'es', kit: kit('#d0202e', W, '#243a83', '#d0202e', 'stripes'), alt: kit(NAVY, '#d0202e', NAVY, NAVY), gk: '#ffd21a' },
  { id: 'che', cheer: ["Stand up, Chelsea, paint it blue!", "stænd ap çel-si, peynt it blu"], name: 'Chelsea', short: 'CHE', kit: kit('#1a4bb5', W, '#1a4bb5', W), alt: kit('#ffce2e', '#1a4bb5', '#1a4bb5', '#ffce2e'), gk: '#ff7a1a' },
  { id: 'mun', cheer: ["Red shirts forward, United, go!", "red şörts for-wəd, yu-nay-tid gow"], name: 'Manchester United', short: 'MUN', kit: kit('#da1f2c', K, W, K), alt: kit(W, '#da1f2c', K, W), gk: '#35d0ff' },
  { id: 'fen', cheer: ["Kadıköy ayakta, Fener sahada!"], name: 'Fenerbahçe', short: 'FEN', lang: 'tr', kit: kit('#f7d117', '#17265c', '#17265c', '#f7d117', 'stripes'), alt: kit(W, '#17265c', W, W), gk: '#3ee08a' },
  { id: 'mil', cheer: ["Rosso e nero, cuore vero!", "ros-so e ne-ro, kwo-re ve-ro"], name: 'Milan', short: 'MIL', lang: 'it', kit: kit('#cf1e2b', '#121318', W, '#121318', 'stripes'), alt: kit(W, '#cf1e2b', W, W), gk: '#ffd21a' },
  { id: 'juv', cheer: ["Bianco e nero, un solo pensiero!", "byan-ko e ne-ro, un so-lo pen-sye-ro"], name: 'Juventus', short: 'JUV', lang: 'it', kit: kit(W, '#121318', W, W, 'stripes'), alt: kit('#2b56b8', YEL, '#2b56b8', '#2b56b8'), gk: '#ff7a1a' },
  { id: 'gal', cheer: ["Aslanlar geldi, sahne Cimbom'un!"], name: 'Galatasaray', short: 'GAL', lang: 'tr', kit: kit('#a3161f', '#f7b21c', '#a3161f', '#a3161f', 'halves'), alt: kit(W, '#a3161f', W, W), gk: '#35d0ff' },
  { id: 'bes', cheer: ["Kanat aç Kartal, gol senin!"], name: 'Beşiktaş', short: 'BEŞ', lang: 'tr', kit: kit(K, W, K, W, 'stripes'), alt: kit('#c4161c', K, K, '#c4161c'), gk: '#ffd21a' },
  { id: 'tra', cheer: ["Karadeniz coşar, Trabzon koşar!"], name: 'Trabzonspor', short: 'TRA', lang: 'tr', kit: kit('#7d1a35', '#5fb2e6', '#5fb2e6', '#7d1a35', 'stripes'), alt: kit(W, '#7d1a35', W, W), gk: '#ffd21a' }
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
function squads(list, group, overall, seed) {
  list.forEach(function (t, i) {
    var o = overall[i], v = TILT[i % 4], rng = root.Sim.makeRng(i * 131 + seed), xi = XI[t.id].split('|');
    t.rating = { att: o + v[0], mid: o + v[1], def: o + v[2], gk: o + v[3] };
    t.formation = xi[0]; t.group = group;
    t.players = xi[1].split(', ').map(function (e) { var k = e.indexOf(' '); return { name: e.slice(k + 1), num: +e.slice(0, k), look: Math.floor(rng() * 20) }; });
  });
}
squads(NATIONS, 'nation', OVERALL, 7);
squads(CLUBS, 'real', OVERALL_CLUBS, 4001);

/* A name as it goes above a head: tidied up, and only the last part of it if the whole is too long. */
function tidy(n) { n = String(n || '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim(); if (n.length > 14) n = n.split(' ').pop(); return n.slice(0, 14); }
/* The same team with the player's own names in it. Blank ones keep the name the team came with. */
function withNames(t, names) {
  if (!names || !names.some(function (n) { return tidy(n); })) return t;
  var out = {}; for (var k in t) out[k] = t[k];
  out.players = t.players.map(function (p, i) { return { name: tidy(names[i]) || p.name, num: p.num, look: p.look }; });
  return out;
}
/* A pasted line-up, one name to a line or separated by commas, with or without shirt numbers. */
function parseNames(text) {
  return String(text).split(/[\r\n;,]+/).map(function (n) { return tidy(n.replace(/\([^)]*\)/g, ' ').replace(/^[\s\d.):#•*–-]+/, '').replace(/[\s\d.):#–-]+$/, '')); }).filter(Boolean).slice(0, 11);
}
var ALL = TEAMS.concat(NATIONS, CLUBS);
ALL.forEach(function (t, i) { t.index = i; });

function rgb(h) { return [parseInt(h.substr(1, 2), 16), parseInt(h.substr(3, 2), 16), parseInt(h.substr(5, 2), 16)]; }
function dist(a, b) { var x = rgb(a), y = rgb(b); return Math.sqrt((x[0] - y[0]) * (x[0] - y[0]) + (x[1] - y[1]) * (x[1] - y[1]) + (x[2] - y[2]) * (x[2] - y[2])); }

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
  return out;
}

var api = { TEAMS: ALL, kitsFor: kitsFor, withNames: withNames, parseNames: parseNames, asOf: AS_OF };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.Teams = api;
})(typeof window !== 'undefined' ? window : globalThis);
