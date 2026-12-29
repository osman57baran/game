# Derin Boğaz

3077 yılında, sular altındaki bir boğaz kentinde geçen özgün 3B aksiyon oyunu (Android, Godot 4.5.1, Vulkan Mobile).

## Yapı
- `scripts/` oyun kodu, `shaders/` gölgelendiriciler
- `tools/city.py` kenti ve ışık haritasını, `tools/chars.py` karakterleri, `tools/audio.py` müzik ve efektleri üretir
- `tools/bake.gd` bunları Godot kaynaklarına çevirir (`assets/bake`)

## Derleme
```
python3 tools/city.py && python3 tools/chars.py && python3 tools/audio.py
godot --headless --import && godot --headless -s tools/bake.gd
godot --headless --export-release Android DerinBogaz.apk
```
Python: numpy, scipy, scikit-image, pillow, fast-simplification. İmza için `GODOT_ANDROID_KEYSTORE_RELEASE_PATH/USER/PASSWORD` değişkenleri gerekir.

Test: `godot --headless --fixed-fps 30 -- --test=oyna` hikâyeyi baştan sona dener.

## Kaynaklar
Taş, tuğla, sıva dokuları ve küçük sokak eşyaları: Poly Haven (CC0). Yazı tipleri: Unbounded, Figtree (SIL OFL). Kent, karakterler, hikâye, müzik ve efektler bu proje için üretildi.
