# Kristal Vadisi

Kristal Vadisi, tarayıcıda oynanan 5'e 5 bir MOBA'dır. Sen bir şampiyonu yönetirsin; diğer dokuz şampiyonu yapay zekâ botları oynar. Oyunu masaüstünde klavye ve fareyle ya da telefonda dokunmatik kontrollerle oynayabilirsin. Kahramanlar, canavarlar, kuleler ve doğa öğeleri ayrıntılı 3B modellerdir; oyun bütün dosyalarını yanında taşır ve internetsiz de çalışır. Ses efektleri ve müzik kod içinde üretilir.

## Hikaye

Güneş parçalandığında iki parçası vadiye düştü ve **Kalp Kristalleri** oldu. Işığa inananlar **Şafak Düzeni**'ni kurdu, gecenin sabrına güvenenler **Gece Lejyonu**'nu. Kristallerin enerjisiyle değişen ve öldükten sonra yeniden doğan savaşçılara **Uyanmışlar** denir. Şimdi kristaller çatlıyor. Rakibinin Kalp Kristali'ni ilk yok eden taraf vadinin tüm gücünü alacak.

## Oynanış

- **Harita:** Simetrik bir harita üzerinde üç koridor (üst, orta, alt) vardır. Ortadan çapraz olarak Hiçlik Nehri geçer. Koridorların arasında orman, kamplar ve çalılıklar bulunur.
- **Yapılar:** Her koridorda 3 kule ve bir **Mühür Taşı** vardır. Bunlar sırayla yıkılmak zorundadır. Mühür kırılınca o koridorda **Dev Golemler** doğar. Kristalin önünde 2 **Çekirdek Muhafızı** ve **Kalp Kristali**'nin kendisi durur.
- **Orman:** Kamplarda Bilge Golem, Kor Kurt, Gölge Kurtları, Taş Kuzgunlar, Bataklık Kurbağası ve Kaya Devi bulunur. Büyük hedefler **Kor Ejderi** ve **Hiçlik Lordu**'dur. Kor Ejderi takımına biriken bir hasar bonusu verir; 4 yığında ejder ruhu kazanılır. Hiçlik Lordu takımına güçlü bir kutsama verir ve minyonları güçlendirir.
- **İlerleme:** Seviye sınırı 15'tir. Nihai yetenek 5, 9 ve 13. seviyelerde yükselir. Mağazada 45 eşya vardır ve bunlar tariflerle üst eşyalara dönüşür. Ayrıca 6 sihirdar büyüsü, gözcü totemleri, savaş sisi, eve dönüş ve leş serisi bildirimleri bulunur.

### Şampiyonlar

| Şampiyon | Unvan | Rol |
|---|---|---|
| Taryn | Kor Büyücüsü | Büyücü |
| Korhan | Dağ Muhafızı | Tank |
| Lyra | Gölge Okçu | Nişancı |
| Kael | Rüzgar Kılıcı | Suikastçı |
| Selin | Şafak Rahibesi | Destek |
| Brakk | Savaş Lordu | Savaşçı |
| Nyx | Hiçlik Cadısı | Büyücü |
| Oren | Fırtına Avcısı | Savaşçı |
| Mira | Ayaz Kraliçesi | Büyücü |
| Doruk | Gök Mızrakçısı | Nişancı |
| Vera | Kan Dansçısı | Suikastçı |

## Çevrimiçi Oyun

Ana menüde **🌐 Çevrimiçi Oyna** seçeneği var. Bir oyuncu **Oda Kur**'a basar ve çıkan 5 haneli kodu arkadaşlarına gönderir. Diğerleri **Odaya Katıl** ekranına bu kodu yazar. Odada en fazla 10 kişi olabilir. Herkes lobide takımını, pozisyonunu, şampiyonunu ve ikinci sihirdar büyüsünü seçer. Boş kalan yerleri botlar doldurur ve maçı odayı kuran kişi başlatır.

- **Bağlantı:** Cihazlar birbirine doğrudan (WebRTC) bağlanır. PeerJS'in genel eşleştirme sunucusu yalnızca cihazları tanıştırmak için kullanılır.
- **Senkronizasyon:** Herkes aynı simülasyonu çalıştırır, ağdan yalnızca oyuncu komutları geçer. Zaman çizelgesini kurucu yönetir. Simülasyon tarayıcıdan bağımsız, deterministik bir matematik kullanır. Her 3 saniyede bir durum özeti karşılaştırılır.
- **Bağlantı kopması:** Bağlantısı kopan oyuncunun şampiyonunu bir bot devralır. Kurucu ayrılırsa maç herkes için biter.

## Kontroller

| Masaüstü | Dokunmatik |
|---|---|
| Sağ tık: yürü veya saldır | Sol joystick: hareket |
| Q W E R: yetenek (basılı tutup nişan al, bırakınca kullan) | Yetenek düğmesi: dokununca otomatik nişan alır, sürükleyince elle nişan alırsın, sabit basılı tutunca yeteneğin açıklaması görünür |
| Ctrl + Q/W/E/R: yeteneği yükselt | + düğmesi: yeteneği yükselt |
| D / F: sihirdar büyüleri, 4: gözcü totemi, B: eve dönüş | ⚔: dokununca en uygun hedefe saldırır, sürükleyince o yöndeki düşmanı nişan alır |
| P: mağaza, Tab: skor tablosu, C: istatistikler, Esc: menü | |
| Y: kamera kilidi, Boşluk: kamerayı ortala, tekerlek: yakınlaştır | |

## Geliştirme

```bash
cd moba
npm install
npm run dev        # geliştirme sunucusu
npm run build      # tür denetimi ve üretim derlemesi (dist/)
npm test           # simülasyon testleri ve iki tam bot maçı
```

### Grafik kalitesi

| Ayar | İçerik |
|---|---|
| Ultra | Işık parlaması (bloom), 4K gölge haritası (bilgisayarda varsayılan) |
| Yüksek | Gerçek zamanlı gölgeler, tüm bitki örtüsü (telefonda varsayılan) |
| Düşük | Gölgesiz, seyrek orman, düşük çözünürlük |

Kare hızı düşerse çözünürlük kendiliğinden azalır; en düşük çözünürlük de yetmezse gölgeler kapanır.

### Modelleri yeniden üretmek

Oyunu derlemek için bu adım gerekmez; üretilmiş dosyalar `public/` içindedir. Üretim için Blender'ın Python paketi (`bpy`) ve MakeHuman verisi gerekir.

```bash
cd tools/karakter
MH_DATA=/yol/mpfb2/... KAYKIT=/yol/... PY=/yol/venv/bin/python ./hepsi.sh   # bütün modeller, hareketler ve dokular
python sampiyonlar.py --taslak kael                                          # tek şampiyon, hızlı taslak
cd ../.. && npx vite --port 5199 & node tools/portre.cjs                      # portreler (Playwright gerekir)
```

`sampiyonlar.py` kahramanları, `yaratiklar.py` minyon, canavar ve yapıları, `cevre.py` doğayı, `zemin.py` zemin dokularını, `animasyon.py` hareketleri üretir. `tools/onizleme.html` modelleri tarayıcıda gösterir.

### Kullanılan kaynaklar

- **Beden temeli:** [MakeHuman / MPFB](https://github.com/makehumancommunity/mpfb2) temel bedeni ve biçim hedefleri (CC0). Zırh, kıyafet, saç, silah ve dokular bu projeye özeldir.
- **Hareketler:** [KayKit Character Pack: Adventurers](https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0), Kay Lousberg (CC0). Klipler oyunun iskeletine uyarlandı; yay çekme ve silah taşıma pozları eklendi.

## Android APK

Oyun, [Capacitor](https://capacitorjs.com) ile yerel bir Android uygulamasına sarılır. Uygulama yatay ekranda ve tam ekran açılır, oyun sırasında ekran kararmaz. Telefonun geri tuşu oyun menüsünü açar. Uygulama arka plana alınınca oyun duraklar.

Gereken araçlar: Node 24+, JDK 21 ve Android SDK (`ANDROID_HOME` ya da `android/local.properties` içinde `sdk.dir`).

```bash
cd moba
npm run apk
# çıktı: android/app/build/outputs/apk/debug/app-debug.apk
```

### Otomatik güncelleme

Uygulama her açılışta bu repodaki `yayin/surum.json` dosyasına bakar (önce `main`, sonra geliştirme dalı). Yeni sürüm varsa yalnızca değişen dosyaları arka planda indirir ve SHA-256 özetleriyle doğrular. Oyuncu **Şimdi geç**'e basarsa hemen, basmazsa bir sonraki açılışta yeni sürüme geçilir. Yeni sürüm açılamazsa önceki sürüme dönülür. İnternet yoksa oyun eldeki sürümle açılır.

```bash
npm run yayinla -- "Bu sürümde ne değişti"
git add surum.json yayin && git commit && git push
```

Android tarafı (`android/`, Capacitor eklentileri) değişirse bu yol yetmez: `versionCode` ile `surum.json` içindeki `enAzUygulama` artırılıp yeni APK dağıtılmalıdır.

## Mimari

```
src/
  core/      matematik, tohumlu rastgele sayı üreteci
  data/      harita yerleşimi, denge değerleri, eşyalar, şampiyonlar
  sim/       ekrandan bağımsız, deterministik oyun simülasyonu (30 Hz)
    World, Unit/Champion/Minion/Structure/Monster, combat, movement,
    spawner, vision, championSystem (yetenekler, mağaza, sihirdar büyüleri),
    kit (yetenek yapı taşları), nav (A* yol bulma), ai (minyon, kule,
    canavar ve bot beyni)
  render/    Three.js sahnesi, model yükleme, iskelet hareketleri, arazi,
             su ve savaş sisi gölgelendiricileri, efektler, kahraman vitrini
  net/       çevrimiçi oturum (PeerJS/WebRTC, kurucu yönetimli kilitli adım)
  ui/        HUD, mağaza, mini harita, menüler, çevrimiçi lobi, stil
  input/     fare, klavye ve dokunmatik kontroller
  audio/     WebAudio ile üretilen ses efektleri ve müzik
  game/      oyun döngüsü (sabit adım ve ara değerleme), olay dağıtımı
```

- **Simülasyon:** Simülasyon görüntüye hiç bağlı değildir. Sabit adımla ilerler ve aynı tohumla aynı maçı üretir. Görüntü katmanı simülasyonu yalnızca okur ve olay kuyruğunu (hasar, ölüm, efekt, ses vb.) boşaltır.
- **Yetenekler ve eşyalar:** Yetenekler veri ve küçük betiklerden oluşur. Betikler `kit` yardımcılarıyla (beceri atışı, alan, atılma, sersemletme, kalkan…) yazılır. Pasifler ve eşyalar aynı kanca (`Hooks`) arayüzünü kullanır.
- **Testler:** Testler haritanın erişilebilirliğini, veri bütünlüğünü ve her yeteneğin hatasız kullanılabildiğini doğrular. Ayrıca iki tam botlu maç oynatır ve her maçın bir kazananla bittiğini kontrol eder.
