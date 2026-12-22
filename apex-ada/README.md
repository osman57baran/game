# Apex Ada

Telefonda oynanan 3B araba oyunu: serbest sürüş, yarış ve drift. Three.js / WebGL2 üzerinde kendi fizik, dünya ve çizim kodu.

Çalıştırma: `node tools/serve.mjs . 8080` ve tarayıcıda `http://localhost:8080`.

Haritalar: `assets/maps/{ada,kanyon,kar,sehir,spa,monza,silverstone}`. Yeniden üretmek için `node tools/build-world.mjs assets/maps/kar kar`.

Gerçek pistlerin çizgisi `tools/tracks.json` içinde; TUM veritabanından `node tools/fit-track.mjs <tracks klasörü> > tools/tracks.json` ile üretilir. Yükselti profilleri ve çevre yaklaşıktır.

Araçlar: ilk üçü `assets/car_*.glb` gövdesini kullanır; Panter, Pire, Yayla ve Formula gövdeleri `js/bodies.js` içinde kodla üretilir.

Testler: `node tools/test-physics.mjs [harita]`, `node tools/test-gearbox.mjs`. Tarayıcı testleri Playwright ister: `node tools/test-game.mjs`, `node tools/test-maps.mjs`, `node tools/test-rate.mjs`, `node tools/test-controls.mjs`.

## Kaynaklar
- Araç: "Car Concept", Eric Chadwick / Darmstadt Graphics Group, CC BY 4.0 (değiştirildi)
- Ağaçlar: EZ-Tree, MIT
- Çim dokusu: OpenGameArt, CC BY 3.0
- Pist orta çizgileri: TUMFTM racetrack-database, LGPL-3.0; kaynak veri © OpenStreetMap katkıcıları, ODbL. `tools/tracks.json` bu verinin döndürülmüş ve taşınmış halidir
- Three.js, MIT
