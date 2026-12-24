# Floodlight Cup

Tarayıcıda oynanan, 11'e 11 arcade futbol oyunu. Kurulum yok: linki aç, oyna.

**Oyna:** https://jdhdsjsj.github.io/Football-3D/

- Bilgisayarda klavye ya da oyun kolu (DualSense dahil), telefonda dokunmatik tuşlar.
- Telefonda tarayıcı menüsünden "Ana ekrana ekle" dersen tam ekran bir uygulama gibi açılır ve internetsiz de çalışır.
- Kupa, hızlı maç, gerçek kulüp ve milli takım isimleri, yetenek hareketleri, plase ve sert şutlar, tezahüratlar.

Takım ve oyuncu isimleri düz yazı olarak kullanılır; resmi arma, forma tasarımı ya da sponsor yoktur. Oyun hiçbir kulüp, federasyon ya da oyun şirketiyle bağlantılı değildir.

## Geliştirme

Tek bir HTML sayfası; kütüphane ve ses dosyası yok. Kaynak `src/` içinde, `node build.js` hepsini `index.html` içine yerleştirir.

```
node build.js                      # index.html üretir
node --test test/unit/*.test.js    # motor testleri
node test/rules.test.js            # kural kontrolleri
node test/sim.test.js 16 180       # bilgisayar maçları
node test/human.test.js            # zorluk dengesi
node test/e2e.js                   # tarayıcı kontrolleri (Chrome + Playwright gerekir)
```

---

Floodlight Cup is an original 11v11 arcade football game for the browser. Team and player names appear as plain text only, with no official badges, kits or sponsors. It is not affiliated with any club, federation or game publisher.
