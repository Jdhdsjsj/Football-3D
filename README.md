# Floodlight Cup

Tarayıcıda oynanan, 11'e 11 arcade futbol oyunu. Kurulum yok: linki aç, oyna.

**Oyna:** https://jdhdsjsj.github.io/Football-3D/

- Bilgisayarda klavye ya da oyun kolu (DualSense dahil), telefonda dokunmatik tuşlar.
- Telefonda tarayıcı menüsünden "Ana ekrana ekle" dersen tam ekran bir uygulama gibi açılır ve internetsiz de çalışır.
- Kupa, hızlı maç, yetenek hareketleri, plase ve sert şutlar.
- 94 takım: Süper Lig'in 18 kulübünün tamamı dahil 54 gerçek kulüp, 32 milli takım ve bu oyun için uydurulmuş 8 kulüp. Takım seçme ekranında iki taraf yan yana durur; lig ve takım oklarla değişir, her takımın yıldızı ve hücum / orta saha / savunma puanı görünür.
- Her takımın bu oyun için çizilmiş kendi arması vardır: bir şekil, takım renklerinde bir desen. İçlerinde yazı yoktur ve hiçbiri gerçek bir kulüp armasından alınmamıştır.
- Gerçek 3D grafikler (WebGL 2): iki katlı tribünler, ışık direkleri, dört yönlü gölgeler, sallanan bayraklar ve pankartlar; gol sevincinde yakın çekim, tekrarlar saha kenarından. Duraklatma menüsünde ve takım ekranında **Graphics → 3D / Classic** ile eski 2D görünüme dönülür. WebGL 2 olmayan ya da 3D'yi akıcı çalıştıramayan cihazlarda oyun kendiliğinden Classic'e geçer.
- Sahada bir hakem ve iki yan hakem var: oyunu takip eder, faulde vuruşun yönünü gösterir, kayarak yapılan faulde sarı kart çıkarır, ofsaytta yan hakem bayrak kaldırır. Maçın gidişine karışmazlar; tekrarlar onları da gösterir.
- Lig sezonu: takımının ligi (Süper Lig 18 takım, 34 hafta), fikstür, puan durumu ve gol krallığı. Kendi maçlarını oynarsın, diğer sonuçlar takımların gücüne göre hesaplanır; istersen kendi maçını da **Simulate it** ile geçersin. Oyunda altıdan az takımı olan liglerin kulüpleri ortak bir "Continental League"de oynar; milli takımların ligi yoktur.
- Gruplu kupa: 32 takım, 8 grup, her gruptan ilk iki takım son 16'ya çıkar, oradan finale tek maçlı eleme (uzatma ve penaltılarla). Kulüpler için "Continental Cup", milli takımlar için "World Finals". Sezon ve kupa tarayıcıda kaydedilir; ana ekrandan kaldığın yerden devam edersin.
- İki kişilik maç (**Two players**): aynı bilgisayarda karşılıklı. Tek kol varsa bir taraf klavyeyle, diğeri kolla oynar; iki kol varsa herkes kendi koluyla (klavye ilk tarafta da çalışır). Takım ekranındaki **Controls** seçeneği tarafları değiştirir. Her oyuncunun adamı kendi renginde işaretlenir (sarı ve mavi), iki tarafın da değişiklik hakkı vardır. İki kişilik maçta kol titreşimi kapalıdır.
- Taktikler (**Tactics**, takım ekranında ve duraklatma menüsünde): oyun anlayışı (otobüsü çek, savunma, dengeli, hücum, topyekûn hücum), pres (geride karşıla, orta, önde bas), savunma hattı ve genişlik; penaltı, serbest vuruş ve korner kullanıcıları. Maç içinde **E** tuşu ya da kolda **L3** oyun anlayışını bir kademe değiştirir. Bilgisayarın takımları güçlerine göre kendi planıyla oynar (Easy hariç) ve maç sonuna doğru skora göre değişir: gerideyse öne çıkar, bir farkla öndeyse kapanır.
- Takım arkadaşları: top kanatta ilerideyken o kanadın beki bindirme yapar, son bölgede bir orta saha ceza sahasına geç koşu yapar (Hard ve Legend'da rakip de aynısını yapar).
- Oynanış derinliği: her oyuncunun iyi ayağı ve zayıf ayak yıldızı var; zayıf ayakla şut ve pas daha isabetsiz. Sert pas (klavyede **N**, kolda plase + pas birlikte): hızlı ve yerden gider, ilk kontrolü zayıf oyuncudan sekebilir. Topu saklama: yakın kontrol tuşu basılıyken arkadan gelen müdahale çoğunlukla boşa çıkar. Havadan gelen topa tam zamanında vurulan kafa ve vole daha sert ve isabetlidir. Roulette üç, rainbow flick dört yıldızlı top sürücü ister. Oyuncuların ayağı araştırılmadı: bilinen bazı solaklar ve sol bekler solak, diğer herkes sağ ayaklı kabul edildi.
- Türkçe spiker: maçı başlatır, golleri (atanı, asisti, skoru), kurtarışları, kartları, penaltıları, devre ve maç sonunu anlatır. Sözler ekranın sol altında yazıyla çıkar; cihazda Türkçe bir okuma sesi varsa sesli de okunur. Duraklatma menüsünde **Commentary: Voice / Text / Off**. Cümleler bu oyuna özgüdür.
- Sunum: başlama vuruşundan önce iki takımın on biri ekrana gelir; maç sonunda **Goals again** ile maçın golleri sırayla yeniden izlenir.
- Antrenman (**Training**): serbest vuruş yarışması (ceza sahası çevresindeki on ayrı noktadan, baraja ve kaleciye karşı on vuruş; kaçını attığın sayılır, en iyi sonucun saklanır; kalecinin gücü oynadığın zorluk seviyesine göredir) ve bilgisayara karşı penaltı atışları. Hangi takımlarla çalışacağını Quick match ekranında seçersin.
- Kendi oyuncun (**My player**): adını, forma numarasını, mevkisini, ayağını, ten, saç ve krampon rengini sen seçersin; 60 genel puanla başlar, 30 puanı altı özelliğe (hız, şut, pas, dripling, savunma, fizik) dağıtırsın. Seçtiğin takımın on birinde istediğin oyuncunun yerine oynar. Oynadığı her maç 1 puan, her gol ve asist 1'er puan, maçın adamı olmak 1 puan kazandırır (maç başına en çok 5); bu puanlarla özelliklerini 95'e kadar yükseltirsin. Dripling 76, 83 ve 88'e ulaştığında yetenek hareketi yıldızı 3, 4 ve 5 olur. Oyuna para girmez, puanlar yalnızca oynayarak kazanılır.
- Kendi kadron (**My squad**): oyundaki kulüplerin oyuncuları kart olarak toplanır (yaklaşık 1100 kart; bronz, gümüş, altın ve elit). 16 kartlık bir başlangıç kadrosu ve 1000 jetonla başlarsın. Jeton yalnızca oynayarak kazanılır: hangi takımla oynarsan oyna galibiyet 300, beraberlik 150, yenilgi 75, attığın her gol 20 jeton (Hard ve Legend'da daha çok, Easy'de daha az), serbest vuruş yarışmasında gol başına 10. Jetonla beş kartlık paket açarsın (bronz 300, gümüş 800, altın 2000); her paketin üstünde içinden hangi karttan yüzde kaç çıktığı yazar. Elinde olan bir kart tekrar çıkarsa jeton olarak geri döner. Kartlarından on birini kurar (kaleci yalnızca kalede oynar, diğerleri istediğin yerde), dizilişi seçer, kulübüne ad, üç harf, forma rengi, desen ve arma verirsin. Kadron takım listesinde "My squad" ligi altında durur; hızlı maçta, kupada, lig sezonunda ve gruplu kupada onunla oynarsın. Oyunda gerçek para ve satın alma yoktur.
- Menajer kariyeri (**Career**): gerçek bir kulübün başına geçersin ve istediğin kadar sezon oynarsın. Kulübün bütün kadrosu gelir: on bir, yedekler ve geri kalanlar; her oyuncunun yaşı, mevkisi ve ülkesi yazar. On biri ve yedek kulübesini sen seçersin, dizilişi değiştirirsin. Yazın ve devre arasında iki transfer dönemi var: bütçenle oyuncu alırsın, gelen teklife oyuncu satarsın ya da serbest bırakırsın (en az 16, en çok 30 oyuncu). Oyuncular her yaz bir yaş büyür: gençler gelişir (oynayan genç daha hızlı), yaşlılar geriler ve emekli olur; her yaz altyapıdan iki genç gelir. Yönetim sezon başında bir hedef koyar (şampiyonluk, ilk dört, üst yarı ya da son üçten uzak durmak) ve güveni maç maç değişir. İyi gidersen daha büyük kulüplerden teklif gelir; tam bir ligde son üçe kalırsan kovulursun ve seni isteyen kulüplerden birini seçersin (oyunda alt lig olmadığı için küme düşme yerine böyle). En güçlü 32 kulüp, sonraki sezonlarda da ligde ilk dörde girenler Continental Cup'a katılır. Kırmızı kart ya da beşinci sarı bir maç ceza, sakatlık birkaç maç demektir. Kendi maçını oynar ya da **Simulate** ile hesaplatırsın. Altyapı oyuncuları ve emekli olanların yerine gelen gençler uydurmadır; kulüplerin on bir ve yedek dışındaki oyuncularının puanları tahmindir (`~`).
- Maç kuralları: kayarak yapılan faulde sarı, ikinci sarıda ya da gole giden oyuncuyu düşürünce kırmızı kart ve eksik oyuncuyla devam; avantaj; sakatlık; duraklatma menüsünden beş oyuncu değişikliği (93 takımın yedek kulübesi var); kupada berabere biten maçta uzatmalar, sonra penaltılar. Maç sonunda maçın adamı seçilir. Dördüncü zorluk seviyesi: Legend.
- 3D görünümde formalar ayrıntılı: yaka, kol ve çorap bantları, sırtta isim ve numara, göğüste takımın bu oyundaki arması ve oyunun uydurma sponsorlarından biri. Renkler ve desenler takımın kendi renkleridir; resmi forma tasarımları, marka ve sponsor logoları kullanılmaz.
- Gol tekrarları, topun arkasından atılan penaltı ve serbest vuruşlar (halka zamanlaması, baraj, falso, uçuş çizgisi).
- Her oyuncunun kendi puanı var: hız, şut, pas, dripling, savunma ve fizik sahada fark yaratır.
- Controls sayfasından klavye tuşları ve kol düğmeleri tek tek değiştirilebilir.
- Tribün, taraftarların gerçekten attığı kısa tezahüratları söyler; istersen kendi tezahüratını yazarsın.

Takım ve oyuncu isimleri düz yazı olarak kullanılır; resmi arma, forma tasarımı ya da sponsor yoktur (armalar bu oyuna özgü çizimlerdir). Oyun hiçbir kulüp, federasyon ya da oyun şirketiyle bağlantılı değildir.

Oyuncuların yaşı, mevkisi ve ülkesi ile kulüplerin geniş kadroları, kulüplerin herkese açık kadro sayfalarında (starting11.com) Aralık 2026'da görülen bilgilerdir; 968 oyuncunun 22'sinin yaşı orada bulunamadı ve 26 kabul edildi.

Oyuncu puanları, EA SPORTS FC 27'nin herkese açık puan sayfalarında Aralık 2026'da görülen değerleri izler; kadro ekranında `~` ile başlayanlar orada bulunamadığı için tahmindir. Yedeklerin yaklaşık yarısının puanı da tahmindir (`~`); milli takım yedekleri gerçek bir aday kadro değil, o ülkenin on bir dışındaki en yüksek puanlı oyuncularıdır. Tezahüratlar kısa, bilinen taraftar sloganlarıdır; marş ve şarkı sözü ya da ezgisi kullanılmaz. Bütün sesler tarayıcıda üretilir, ses dosyası yoktur.

## Geliştirme

Tek bir HTML sayfası; kütüphane ve ses dosyası yok. Kaynak `src/` içinde, `node build.js` hepsini `index.html` içine yerleştirir. 3D çizim `src/render3d.js` (kameralar, iskelet; saf hesap, testli) ve `src/render3dgl.js` (WebGL) dosyalarındadır; Menajer kariyerinin kuralları `src/career.js` içindedir (saf hesap, testli); oyuncuların yaşı, mevkisi, ülkesi ve kadroların geri kalanı `src/people.js` dosyasındadır ve `tools/people.js` ile üretilir. 2D çizim `src/render.js` içinde durur ve isimler, göstergeler gibi üst katmanı iki görünüm de ondan alır. Maç motoru `src/sim.js`; sezon ve kupa `src/season.js`; spiker `src/commentary.js`; antrenman ve kendi oyuncun `src/modes.js`; kartlar, paketler ve kendi kadron `src/cards.js` (hepsi saf hesap, testli); menüler ve ekranlar `src/ui.js`.

```
node build.js                      # index.html üretir
node --test test/unit/*.test.js    # motor testleri
node test/rules.test.js            # kural kontrolleri
node test/sim.test.js 16 180       # bilgisayar maçları
node test/human.test.js            # zorluk dengesi
node test/e2e.js                   # tarayıcı kontrolleri (Chrome + Playwright gerekir)
```

---

Floodlight Cup is an original 11v11 arcade football game for the browser. Team and player names appear as plain text only, with no official badges, kits or sponsors; every team's badge is an original drawing made for this game. It is not affiliated with any club, federation or game publisher.
