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
- Maç kuralları: kayarak yapılan faulde sarı, ikinci sarıda ya da gole giden oyuncuyu düşürünce kırmızı kart ve eksik oyuncuyla devam; avantaj; sakatlık; duraklatma menüsünden beş oyuncu değişikliği (93 takımın yedek kulübesi var); kupada berabere biten maçta uzatmalar, sonra penaltılar. Maç sonunda maçın adamı seçilir. Dördüncü zorluk seviyesi: Legend.
- 3D görünümde formalar ayrıntılı: yaka, kol ve çorap bantları, sırtta isim ve numara, göğüste takımın bu oyundaki arması ve oyunun uydurma sponsorlarından biri. Renkler ve desenler takımın kendi renkleridir; resmi forma tasarımları, marka ve sponsor logoları kullanılmaz.
- Gol tekrarları, topun arkasından atılan penaltı ve serbest vuruşlar (halka zamanlaması, baraj, falso, uçuş çizgisi).
- Her oyuncunun kendi puanı var: hız, şut, pas, dripling, savunma ve fizik sahada fark yaratır.
- Controls sayfasından klavye tuşları ve kol düğmeleri tek tek değiştirilebilir.
- Tribün, taraftarların gerçekten attığı kısa tezahüratları söyler; istersen kendi tezahüratını yazarsın.

Takım ve oyuncu isimleri düz yazı olarak kullanılır; resmi arma, forma tasarımı ya da sponsor yoktur (armalar bu oyuna özgü çizimlerdir). Oyun hiçbir kulüp, federasyon ya da oyun şirketiyle bağlantılı değildir.

Oyuncu puanları, EA SPORTS FC 27'nin herkese açık puan sayfalarında Aralık 2026'da görülen değerleri izler; kadro ekranında `~` ile başlayanlar orada bulunamadığı için tahmindir. Yedeklerin yaklaşık yarısının puanı da tahmindir (`~`); milli takım yedekleri gerçek bir aday kadro değil, o ülkenin on bir dışındaki en yüksek puanlı oyuncularıdır. Tezahüratlar kısa, bilinen taraftar sloganlarıdır; marş ve şarkı sözü ya da ezgisi kullanılmaz. Bütün sesler tarayıcıda üretilir, ses dosyası yoktur.

## Geliştirme

Tek bir HTML sayfası; kütüphane ve ses dosyası yok. Kaynak `src/` içinde, `node build.js` hepsini `index.html` içine yerleştirir. 3D çizim `src/render3d.js` (kameralar, iskelet; saf hesap, testli) ve `src/render3dgl.js` (WebGL) dosyalarındadır; 2D çizim `src/render.js` içinde durur ve isimler, göstergeler gibi üst katmanı iki görünüm de ondan alır.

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
