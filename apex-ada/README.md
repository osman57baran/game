# Apex Ada

Telefonda oynanan 3B araba oyunu: serbest sürüş, yarış ve drift. Three.js / WebGL2 üzerinde kendi fizik, dünya ve çizim kodu.

Çalıştırma: `node tools/serve.mjs . 8080` ve tarayıcıda `http://localhost:8080`.

Haritalar: `assets/maps/{ada,kanyon,kar,sehir,spa,monza,silverstone}`. Yeniden üretmek için `node tools/build-world.mjs assets/maps/kar kar`.

Gerçek pistlerin çizgisi `tools/tracks.json` içinde; TUM veritabanından `node tools/fit-track.mjs <tracks klasörü> > tools/tracks.json` ile üretilir. Yükselti profilleri ve çevre yaklaşıktır.

Araçlar: yol araçlarının gövdeleri `assets/cars/*.bin` içinde; TORCS modellerinden `node tools/build-cars.mjs <torcs cars klasörü> assets/cars <c1|c2|c4|c6|c7|c8>` ile üretilir. Tekerlekler `assets/wheel_*.glb` (`tools/build-car.mjs` + `tools/strip-wheels.mjs`). Formula gövdesi `js/bodies.js` içinde kodla üretilir.

Gökyüzü ve zemin dokuları Poly Haven dosyalarından `python tools/photos.py <indirilenler> assets` ile üretilir.

Testler: `node tools/test-physics.mjs [harita]`, `node tools/test-gearbox.mjs`. Tarayıcı testleri Playwright ister: `node tools/test-game.mjs`, `node tools/test-maps.mjs`, `node tools/test-rate.mjs`, `node tools/test-controls.mjs`, `node tools/test-ters.mjs`.

## Kaynaklar
- Yol aracı gövdeleri (`assets/cars/`): TORCS 1.3.7 araç modelleri; Eric Espié, Jean-Christophe Durieu, Bernhard Wymann, Olaf Saßnick ve TORCS katkıcıları. Free Art License 1.3 (https://artlibre.org/licence/lal/en/); değiştirildi: ölçek, normaller, boya maskesi, logolar silindi. Bu klasördeki dosyalar aynı lisansla dağıtılır
- Gökyüzü fotoğrafları ve asfalt, çim, kaya, toprak, çakıl dokuları: Poly Haven, CC0
- Tekerlekler: "Car Concept", Eric Chadwick / Darmstadt Graphics Group, CC BY 4.0 (değiştirildi)
- Ağaçlar: EZ-Tree, MIT
- Çim dokusu: OpenGameArt, CC BY 3.0
- Pist orta çizgileri: TUMFTM racetrack-database, LGPL-3.0; kaynak veri © OpenStreetMap katkıcıları, ODbL. `tools/tracks.json` bu verinin döndürülmüş ve taşınmış halidir
- Three.js, MIT
