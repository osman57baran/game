# Apex Ada

Telefonda oynanan 3B araba oyunu: serbest sürüş, yarış ve drift. Three.js / WebGL2 üzerinde kendi fizik, dünya ve çizim kodu.

Çalıştırma: `node tools/serve.mjs . 8080` ve tarayıcıda `http://localhost:8080`.

Haritalar: `assets/maps/{ada,kanyon,kar,sehir}`. Yeniden üretmek için `node tools/build-world.mjs assets/maps/kar kar`.

Testler: `node tools/test-physics.mjs [harita]`, `node tools/test-gearbox.mjs`. Tarayıcı testleri Playwright ister: `node tools/test-game.mjs`, `node tools/test-maps.mjs`, `node tools/test-rate.mjs`, `node tools/test-controls.mjs`.

## Kaynaklar
- Araç: "Car Concept", Eric Chadwick / Darmstadt Graphics Group, CC BY 4.0 (değiştirildi)
- Ağaçlar: EZ-Tree, MIT
- Çim dokusu: OpenGameArt, CC BY 3.0
- Three.js, MIT
