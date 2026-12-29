class_name Veri
# Hikâye, görevler, geliştirmeler
const KIM := {"mira": ["Mira", Color("ffe9c4")], "cevat": ["Cevat Usta", Color("ffb45a")], "defne": ["Defne", Color("5fe3cd")], "bekci": ["Bekçi", Color("ff6a4d")], "ses": ["Boğazın sesi", Color("a9f0e2")]}
const GOREV := [
	{"ad": "Soğuk çay", "ode": 150, "adim": [
		{"t": "konus", "kim": "cevat", "soz": [["cevat", "Çayın soğudu Mira. Üç saattir suya bakıyorsun."], ["mira", "Su bana bakıyor usta. 3077 oldu, hâlâ aynı şeyi fısıldıyor."], ["cevat", "Boğaz unutmaz. Sarnıç Şirketi de tam bu yüzden suyu süzüyor: içindeki anıları toplayıp satıyor."], ["cevat", "Batı mahallesinde bir kapsül düştü. Onlardan önce al getir. Motor düğmesine bas, Pereme yanına gelir."]]},
		{"t": "topla", "yazi": "Düşen kapsülü bul", "yer": [[-120, 80]], "dusman": []},
		{"t": "vur", "yazi": "Fener dronlarını düşür", "dusman": ["drone", "drone", "drone"], "soz": [["mira", "Fenerler yandı. Demek ki Sarnıç da kapsülün peşinde."]]},
		{"t": "konus", "kim": "cevat", "yazi": "Kapsülü Cevat Usta'ya götür", "soz": [["mira", "Kapsülün içinde bir çocuk sesi var. Vapur sayıyor."], ["cevat", "O vapurlar bin yıl önce battı. Bu kayıt, suyun kendi hafızası."], ["cevat", "Yandaki klinikte Defne'yi bul. Kredin varsa sana birkaç parça da takar."]]}]},
	{"ad": "Üç yankı", "ode": 260, "adim": [
		{"t": "konus", "kim": "defne", "soz": [["defne", "Tek kapsül bir kelime eder. Bana cümle lazım."], ["mira", "Kaç kelime?"], ["defne", "Üç tane daha. Başlarında Sarnıç nöbetçileri var. Yankı dalganı kullan, devreleri sudan korkar."]]},
		{"t": "topla", "yazi": "Yankı kapsüllerini topla", "yer": [[-80, -80], [-120, -160], [-200, 0]], "dusman": ["drone", "guard", "guard"]},
		{"t": "konus", "kim": "defne", "yazi": "Kapsülleri Defne'ye götür", "soz": [["defne", "Dinle: \"Kapağı açın.\" Hepsi aynı şeyi söylüyor."], ["mira", "Hangi kapağı?"], ["defne", "Kentin altındaki sarnıcın kapağını. Bin yıldır su değil, hafıza biriktiriyor."]]}]},
	{"ad": "Akıntıya karşı", "ode": 320, "adim": [
		{"t": "konus", "kim": "cevat", "soz": [["cevat", "Sarnıç frekansı her gece değiştiriyor. Yeni anahtar, akıntıdaki ışıklı kapılarda."], ["cevat", "Akıntı dönmeden hepsinden geçmen gerek. Motorla, durmadan."]]},
		{"t": "yaris", "yazi": "Kapılardan geç", "sure": 95.0, "yer": [[14, 40], [32, 90], [14, 150], [-10, 205], [22, 150], [36, 95], [10, 0], [-14, -60], [-19, -120], [8, -200]]},
		{"t": "konus", "kim": "cevat", "yazi": "Cevat Usta'ya dön", "soz": [["cevat", "Seni kıyıdan izledim. Babam o akıntıda üç tekne batırdı."], ["mira", "Anahtar bende. Sıra rölelerde."]]}]},
	{"ad": "Sessiz röleler", "ode": 480, "adim": [
		{"t": "konus", "kim": "defne", "soz": [["defne", "Doğu yakasında üç röle var. Sarnıç'ın kapısını onlar tutuyor."], ["defne", "Yanında dur, anahtar işlesin. Başladığın an herkes yerini bilecek."], ["mira", "Zaten biliyorlar."]]},
		{"t": "hack", "yazi": "Röleyi sustur: çemberde kal", "yer": [[120, 80], [80, 0], [160, -40]], "dusman": ["guard", "drone", "guard", "drone", "heavy"]},
		{"t": "konus", "kim": "defne", "yazi": "Defne'ye haber ver", "soz": [["defne", "Kapı açıldı. Ama içeride bir şey uyandı."], ["defne", "Sarnıç'ı koruyan makine. Adı Bekçi. Gitmeden parçalarını yenile, dönüşü uzun."]]}]},
	{"ad": "Bekçi", "ode": 1000, "adim": [
		{"t": "git", "yazi": "Kuledeki meydana git", "yer": [[120, -120]], "r": 24.0},
		{"t": "patron", "yazi": "Bekçi'yi durdur", "soz": [["bekci", "KURYE. TESLİMATIN REDDEDİLDİ."], ["mira", "İmza istemiyorum. Kapağı aç."], ["bekci", "HAFIZA MÜLKTÜR. MÜLK KORUNUR."]]},
		{"t": "karar", "yazi": "Sarnıcın kapağına ulaş", "yer": [[120, -120]]}]}]
const SON := {"soz": [["ses", "Bin yıldır sayıyorum. Vapurları, martıları, veda edenleri."], ["ses", "Beni açarsan herkes hatırlar. İyi olanı da, acıyı da."], ["mira", "Ya kapalı bırakırsam?"], ["ses", "O zaman yalnız sen bilirsin. Ve ben susarım."]],
	"a":
		["Kapağı aç", "Hatırlayan kent", "O gece musluklardan masallar aktı. Biri hiç tanımadığı dedesinin sesini duydu, biri bin yıllık bir özür işitti. Sarnıç Şirketi sabaha kalmadı. Kent ağladı, sonra çay koydu."],
	"b":
		["Sessizliği seç", "Tek tanık", "Kapak kapalı kaldı. Su sustu, Sarnıç'ın satacak anısı bitti. Mira her sabah iskeleye iniyor ve bin yılı alçak sesle anlatıyor. Bazen bir martı duruyor, dinliyor."]}
const PARCA := [["can", "Mercan kalp", "Can +30"], ["guc", "Zıpkın bobini", "Hasar +%25"], ["isi", "Tuzlu soğutucu", "Zıpkın geç ısınır"], ["atil", "Yay tendon", "Atılma çabuk dolar"], ["yanki", "Derin yankı", "Dalga geniş ve çabuk"], ["motor", "Pereme motoru", "Azami hız +%14"]]
const ANI := ["\"Düdük üç kez çalarsa eve dön demekti.\"", "\"Simidin yarısı benim, yarısı martının.\"", "\"Su yükseldiğinde piyanoyu üst kata taşıdık. Sonra bir üst kata daha.\"", "\"Kubbeyi yaptıklarında yağmuru özledik. Kırılınca kimse şemsiye bulamadı.\"", "\"Ay çatladığı gece herkes sokaktaydı. Kimse konuşmadı.\"", "\"Annem denizi kavanozda saklardı.\"", "\"Bu sokağın adını üç kez değiştirdiler. Kediler eskisini biliyor.\"", "\"Sarnıç bana düğünümü sattı. Geri alamadım, çok pahalıydı.\"", "\"Robotlar da üşür mü, diye sordu kızım. Fenere atkı ördük.\"", "\"Lodos esince kapıları açın, haber getirir.\"", "\"Son balıkçı oltasını bıraktı, yerine bir mikrofon sarkıttı.\"", "\"Bunu dinliyorsan, su hâlâ hatırlıyor.\""]
