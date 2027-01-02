# Street Drive 3D

Tarayıcıda çalışan, açık dünya 3D sürüş oyunu. Three.js ve Rapier.js proje içindedir (`vendor/`), derleme adımı yoktur.

## Çalıştırma

ES modülleri `file://` üzerinden açılmaz, bu yüzden yerel bir sunucu gerekir:

```
cd street-drive-3d
python3 -m http.server 8000
```

Sonra tarayıcıda `http://localhost:8000` adresini aç. WebGL 2 destekleyen güncel bir tarayıcı gerekir.

## Kontroller

| Tuş | İşlev |
| --- | --- |
| W A S D / ok tuşları | Gaz, fren ve geri, direksiyon (yürürken: hareket) |
| Space | El freni (yürürken: zıpla) |
| Shift | Yürürken koş |
| F | Araca bin / in |
| E | Etkileşim |
| B | Kapılar, camlar, kaput, bagaj, sunroof (1-9 ile aç/kapat); yayayken hareketler |
| J / K / U | Sol sinyal / sağ sinyal / dörtlüler |
| I / G / L / H | Motor / silecek / far / korna |
| P / M | Telefon / harita |
| O | Fotoğraf modu |
| C / V | Kamera / arkaya bak |
| X / Z / T | Vites artır / azalt / otomatik-manuel |
| Y | Yol bilgisayarı sayfaları |
| N | Sürüş modu |
| Motorda W + ↓ / S + ↑ | Ön tekeri / arka tekeri kaldır |
| R / Esc | Yola dön / duraklat |

Telefonda ekrandaki direksiyon, pedallar ve düğmeler, bilgisayarda oyun kolu da çalışır.

## Yapı

Kaynak `js/` altında küçük modüllerdir. Yayınlanan sürümde bunlar birkaç dosyada birleştirilir; telefon iki yüz yerine yirmi dosya indirir.

- `js/main.js`, `game.js`: açılış ve ana döngü
- `js/terrain.js`, `roads.js`, `city.js`, `places.js`, `vegetation.js`, `world.js`: dünya ve mekânlar
- `cars/`: 52 otomobilin ve 22 motosikletin sıkıştırılmış modelleri (gövde ve jant) ve trafik için sade kopyaları
- `js/carData.js`: modellerden ölçülen boyutlar, menteşeler, göstergeler ve plaka yerleri
- `js/carAssets.js`, `carModel.js`, `bolton.js`, `trafficModels.js`: modelleri yükleme, boya ve malzemeler, parça takma, trafik araçları
- `js/vehicle.js`, `vehiclePhysics.js`, `maintenance.js`, `traffic.js`: sürüş, fizik, bakım ve trafik
- `js/setup.js`, `tuneui.js`: parça ve ayarların etkisi, dinamometre, ayar ekranı
- `js/tyres.js`: lastik sıcaklığı, basıncı, aşınması ve patlaması
- `js/lastik/`: lastiklerin ve kendi jantlarımızın görünüşü. `doku.js` sekiz lastik tipinin diş ve yanak resmini çizer, `sekil.js` lastiğin gövdesini, `jant.js` 14 jant tasarımını arabanın ölçüsüne göre kurar; `index.js` fabrika lastiğini tekerden ayırır, `egri.js` modelde eğik duran tekerleri düzeltir, `motor.js` ve `zincir.js` motosiklet tekerleri içindir. Menüdeki küçük resimler `css/jant.webp`
- `js/trip.js`, `cluster.js`: yol bilgisayarı, araç teşhisi ve dijital göstergeler
- `js/human.js`, `walker.js`, `pedestrians.js`: karakter ve yayalar
- `js/properties.js`, `career.js`, `shops.js`, `phone.js`: mülk, kariyer, mekân ekranları ve telefon
- `js/missions.js`, `jobs.js`: görevler
- `js/photo.js`, `studio.js`: fotoğraf modu
- `js/weather.js`, `postfx.js`, `materials.js`, `textures.js`: hava, mevsim, ışık ve görüntü
- `js/garage.js`, `customization.js`, `navigation.js`, `ui.js`, `hudExtras.js`, `saveSystem.js`: garaj, arayüz ve kayıt
- `js/admin.js`: yönetici modu
- `js/online.js`: hesap sunucusunun adresi (Claude sayfasında boş)
- `js/cloud.js`: sunucuyla konuşma, oturum, Claude sayfasının kayıt bağlantısı
- `js/sync.js`: saniyelik değişiklik takibi, toplu gönderim, tekrar ve çakışma koruması
- `js/gate.js`: giriş, hesap açma, şifre kurtarma ekranı
- `js/accountui.js`, `js/serverui.js`: hesap sayfası ve yönetici sunucu paneli
- `js/business.js`: beş şirketin kuralları (galeri, servis, kiralama, taşımacılık, fabrika)
- `js/bizui.js`: şirket ekranları, müzayede ve sigorta ekranı, telefon uygulamaları
- `js/estates.js`, `sites.js`: şirket binaları; içindeki araçlar, çalışanlar, makineler ve yoldaki kamyonlar
- `js/auction.js`, `insurance.js`: müzayede ve sigorta
- `js/trailer.js`: aracın arkasındaki römorkun fiziği
- `js/bank.js`: tek para kasası ve günlük hesap
- `js/sound/`: ses. `takes.js` hangi aracın hangi gerçek kaydı kullandığı ve kayıtların zaman çizelgesi; `real.js` kaydı aracın ve takılan parçaların egzozuna göre süzer; `voice.js` döngüleri devre ve gaza göre karıştırır; `world.js` lastik, yol, hava, kapı, korna, siren ve çarpışma kayıtları; `engines.js` her aracın motoru ve fabrika egzozu; `parts.js` Egzoz Merkezi parçalarının etkisi; `duct.js` boru akustiği; `worker.js` ağır işi oyunun yanında yapar; `synth.js` kayıt yüklenemezse devreye giren hesaplanmış ses
- `sound/`: gerçek kayıtlar (47 motor kaydı, egzoz patlamaları, çevre sesleri); birkaçı bir dosyada, yerleri `takes.js` içindeki `PACK` tablosunda. Yayında bu klasör de yüklenmelidir
- `js/exhaustui.js`: Egzoz Merkezi ekranı; `js/flames.js`: egzozdan çıkan alev
- `js/emblem.js`: araç amblemleri. 74 aracın her birine ayrı fabrika amblemi, renk ve kaplama seçenekleri, Modifiye > Logo ekranı; `js/emblemData.js`: her araçta amblemin yeri ve boyu (ön, arka, jant göbeği, direksiyon, motosiklette depo)
- `js/wear.js`, `js/closet.js`, `js/styleui.js`: kıyafet kataloğu, deneme odası ve ekranları; `js/poses.js`: hareketler
- `js/raceway.js`, `circuit.js`, `cones.js`, `trackui.js`: Meridian Raceway, yarış, tur ve drift kuralları
- `js/team.js`, `school.js`, `townui.js`: yarış takımı, sürücü kursu, marina ekranları
- `js/police.js`, `roadside.js`: trafik denetimi ve yol yardım
- `js/events.js`, `runs.js`, `club.js`, `eventsui.js`: şehir etkinlikleri, düello ve konvoy, kulüpler
- `js/marina.js`, `boats.js`, `boatModels.js`: marina, tekneler, deniz parkuru ve gezi turu
- `js/economy.js`, `districts.js`: araç piyasası, 72 şehir sakini, dükkânlar, bölgeler ve haberler
- `js/marketui.js`, `companyui.js`: piyasa ve oto pazarı ekranları, şirket kurma ve yönetim paneli
- `js/autopark.js`: yeni binalar, dükkânlar ve değişen tabelalar
- `js/showcase.js`: aracın çevresinde gezme, açma, çalıştırma, deneme sürüşü
- `js/interiors.js`: altı evin içi, yemek, uyku, televizyon
- `js/realmarket.js`, `deals.js`: gerçek oyuncular arasındaki araç pazarı (web sitesi sürümü)
- `js/drivemode.js`, `loudhailer.js`: sürüş modları, polis megafonu
- `js/exhaust.js`: her aracın egzoz çıkışlarının modelden ölçülmüş yeri ve dumanı
- `js/mirrors.js`: sol, sağ ve iç ayna. Dış aynanın camı kapı modelinden bulunur, görüntü sürücünün göz noktasına göre gerçek zamanlı çizilir; ayarlar araçla birlikte kaydedilir
- `js/windscreen.js`: ön cam. Her aracın cam yüzeyi ve silecek lastiği modelden okunur; damlalar camın dış yüzünde yaşar, rüzgârla yukarı sürüklenir, silecek geçtiği yeri siler. Cam suyu, kuruma, buğu ve buğu çözme de burada
- `js/intro.js`, `film/`: açılış filmi (61 sn); oyunun kendi araçları, sürücüleri, yolları ve fiziğiyle çekildi: start, kara dumanlı Golf 8 R kalkışı, tek teker, viraja yatan motosikletler, drift, Kapadokya, İstanbul ve havalimanında 47 aracın tamamı. Görünen aracın adı `index.html` içindeki zaman çizelgesinden gelir
- `js/config.js`: araçlar, fiyatlar, yükseltmeler ve kalite ayarları

## Otomobiller

Volkswagen Passat 2.0 TSI, Golf 8 R, Golf 8 R Black Edition; Fiat Punto GT; Opel Astra GTC; Mini Cooper S (1968); Fiat 500 (1968); Volkswagen Beetle (1967); Mazda MX-5 (NA); Honda Civic Sedan (2016); Alfa Romeo Giulia Sprint GT (1965); Datsun 280Z; Nissan Skyline 2000 GT-R Kenmeri (1973); Toyota AE86 Sprinter Trueno; Nissan Skyline R34 GT-R; Honda NSX (1990); BMW M3 E46, M3 E92, M340i xDrive, M4 CSL, M5 G90; Mercedes CLS 63, G 63, Maybach GLS 600, S-Class Brabus 850, 300 SL (1955); Audi RS7, RS6-R; Porsche 911 Turbo (930), Cayenne Turbo Coupé, 718 Spyder RS; Chevrolet Corvette C7 Stingray; McLaren 570S. Sonradan eklenenler: GAZ 3102 Volga, Peugeot 504, Fiat 850 Spider, Nissan 180SX, Honda S800 (1967), Triumph TR6, Mercedes-Benz E 350 (W212), Ford Mustang Mach 1 (1970), Nissan Skyline 2000 GT-R (Hakosuka), Mercedes-Benz 190E 2.5-16 Evolution II, Porsche 959 (yapımcı ve lisans listesi `js/credits.js` içinde; 959 CC BY-SA 4.0, öbürleri CC BY 4.0). Corvette, AE86 (TinoD2), M3 E46, 570S ve Mini (mmcworks), Skyline R34 ve 300 SL (Lexyc16), 911 Turbo, Punto GT (Lionsharp Studios) ve Astra GTC (comrade1280), Fiat 500 (mk2design), Beetle (soujagah), MX-5 (Lexyc16), Civic (Aldios), Giulia Sprint GT (mmcworks), 280Z ve Kenmeri (TinoD2), Objaverse arşivindeki CC BY 4.0 lisanslı modellerden yapıldı; kokpitleri bu oyun için yeniden modellendi. Öbür modeller kullanıcının verdiği arşivlerden gelir. Oyunu herkese açık paylaşmadan önce her modelin lisansını kaynağında kontrol et.

## Motosikletler

Yirmi bir motosiklet, on iki sınıf: moped (Piaggio Bravo), cub (SYM E-SR 110), scooter (Yamaha Vino 125), enduro (Yamaha DT 125), adventure (AKT TT DS 200), sport (Yamaha R3), motokros (Kawasaki KX 300), naked (Yamaha MT-07, KTM 1290 Super Duke R), cruiser (Harley-Davidson Night Rod), touring (Harley-Davidson Road King), supersport (Ducati Panigale V4) ve elektrikli (SPY Hypersport). Sonradan eklenenler: Yamaha YBR 125, Vespa 150, Classic 125, Scrambler 500, Crossover 750, Triple 900, Classic 1100, Fat Cruiser 1340.

- **Fizik (`motoPhysics.js`):** otomobil fiziğinden ayrıdır. Tek ön, tek arka tekerlek; makine ters sarkaç gibi devrilmek ister, sürücü gidonla toplar. Yatmak için gidon önce ters yöne kırılır. Temas noktası lastiğin sırtında yana kayar, fazla yatışta kenar tutuşu düşer, peg ve egzoz yere sürter. Ön kalkar, arka kalkar, sürücü düşebilir. Yan rüzgâr iter. Sabit adım 1/120 saniye.
- **Motor ve vites:** elle debriyaj (Q, LB ya da ekrandaki kol), boş vites, stop etme, motor freni, devir kesici, quickshifter, scooterda CVT, cub'da yarı otomatik, elektriklide tek vites ve geri kazanım.
- **Elektronik (`motoElektronik.js`, `motoData.js`):** ABS, viraj ABS, çekiş kontrolü, ön kaldırma kontrolü, motor freni kontrolü, stabilite, kombine fren, elektronik süspansiyon, hız sabitleyici. Yalnız fabrikada olan modelde vardır. Modlar: Yağmur, Şehir, Tur, Spor, Pist, Kişisel.
- **Sürücü (`rider.js`):** kollar ve bacaklar gidona, pege ve yere uzanacak şekilde her karede çözülür. Sınıfa göre oturuş, gövdeyle viraja girme, hızda eğilme, bozuk zeminde peglerde ayağa kalkma, durunca ayak basma, gaz bileği, fren ve debriyaj parmakları, vites ve arka fren ayağı (`figure.js`, `avatar.js`).
- **Göstergeler (`motoDash.js`):** renkli ekran, sıvı kristal, kadranlı ve sade olmak üzere dört çeşit; modele göre. Sürüş ekranının motosiklet sayfaları `surusmotor.js` içindedir (yatış göstergesi, lastik yükü).
- **Model (`bikeModel.js`, `bikeData.js`):** çatal, salıncak, manetler, yan ayak ve gidon aynaları ayrı parçadır. Üçüncü görüş kask kamerasıdır ve viraja hafifçe bakar.
- **Ayarlar:** debriyaj (otomatik, elle), yön hassasiyeti, titreşim.

## Grand Oto Galeri

Batı caddesinde, oto pazarının karşısında. Arabayla içinden geçilir; BMW, Mercedes-Benz, Audi, Porsche, Volkswagen ve motosiklet standları vardır. Araç başında pazarlık, ekspertiz, test sürüşü, takas ve satış yapılır. Kod: `js/gallery.js`, `js/galleryhall.js`, `js/galleryui.js`.

## Şirketler

Haritadaki binaya git ve E'ye bas; satın aldıktan sonra telefondaki Şirketler uygulamasından da yönetilir.

- **Prestige Autohaus** (galeri): sıfır ve ikinci el araç al, ekspertiz yaptır, fiyat koy, müşteriyle pazarlık et
- **Apex Service Centre** (servis): arızayı teşhis et, ustalar liftte onarsın
- **City Rent** (kiralama): filo kur, günlük fiyat belirle, dönen araca bakım yap
- **Kervan Logistics** (taşımacılık): kamyon ve şoförler haritada gerçekten yol alır; tek araçlık işi römorkla kendin de taşıyabilirsin
- **Meridian Motor Works** (fabrika): malzeme al, altı istasyonlu hatta üret, araçları galerine ya da toptancıya gönder

Ayrıca **Grand Müzayede Salonu** (canlı açık artırma, kendi aracını satma) ve **Meridian Sigorta** (üç paket, hasar dosyası) vardır. Zaman oyunun saatine bağlıdır; şirketler sen sürerken de çalışır.

## Yaşayan otomobil dünyası

- **Piyasa:** her modelin fiyatı talebe, arza, mevsime, ilgiye ve şehrin ekonomisine göre her gün değişir. Kullanılmış aracın değeri; kilometre, durum, bakım geçmişi, kaza, yükseltme ve nadirliğe bağlıdır. Telefonda Araç Piyasası.
- **Şehir sakinleri:** 72 kişinin işi, bütçesi, zevki ve aracı var. Gerektiğinde araç alır, satar, galerine gelir, pazarlık eder, servise uğrar. Oto pazarında araçlarını satarlar, senin ilanına teklif verirler.
- **Şirket:** adını, logosunu ve renklerini seç, şirketini kur. Seviyesi ciro, müşteri ve yatırımla artar ve daha büyük binaları açar: genel merkez, Maison Noir lüks galerisi, Autohaus West şubesi, Depo 24 ve Automobile Collection müzesi.
- **Yönetim paneli:** günlük gelir ve gider, stok, çalışanlar, bekleyen teklifler, finans ve piyasa tek yerde.
- **Sen yokken:** işler sınırlı hızda sürer. Dönüşte bir özet gelir. Uzak kalmak sınırsız para getirmez, stok ve masraflar da işler.
- **Oyuncu pazarı (yalnızca web sitesi sürümü):** sabit fiyatlı ilan ya da açık artırma, teklif, kabul ve ret, sahiplik geçmişi. Araç ilana girince satıcının kaydından çıkar, teklifin parası ayrılır. Her işlem sunucuda tek seferde yapılır; bir araç iki kişiye satılamaz, aynı istek iki kez sayılmaz. Satışta %3 pazara kalır.

## Türkiye

Oyunun şehri Meridian kurgusaldır ve haritada Antalya'nın yanındadır. Oradan yola çıkıp Türkiye'yi gezebilirsin.

- **Harita:** yakınlaştırılıp gezilen gerçek Türkiye haritası. 81 il, 973 ilçe (51'i il merkezi), aralarında 1.323 yol ve 4 feribot, 89 stadyum, havalimanları, köprüler, tüneller ve gezilecek yerler. İlçeler yakınlaşınca görünür, listeden de seçilir. Bir yer seçince yol numaraları, uzunluk, tünel sayısı, en yüksek nokta ve yol üstündeki yerler gösterilir.
- **Şehirler ve ilçeler:** 81 il merkezi ve 809 ilçe merkezi OpenStreetMap yol verisinden kurulur; büyükşehirlerin içinde kalan 113 ilçe (Kadıköy, Çankaya gibi) şehir haritasında yer olarak durur. Ana caddeler, kıyı, nehirler, tepeler, semt adları ve simge yapılar gerçek yerlerinde ve yönlerindedir; şehir içi mesafeler oyuna sığsın diye kısaltılmıştır. Ara sokaklar ve evler oyunun kendi üretimidir, tek tek gerçek evler değildir. Ana yolu ağaç gibi dağılan 42 küçük ilçeye bir çevre sokak eklenmiştir.
- **Ünlü yerler:** 120'den fazla yer kendi ilinde, gerçek yönünde durur (`js/tr/city/unlu.js`). Şehirden uzak olanlar o yöne giden yolun kenarındadır. 20 tanesi gerçek 3B tarama ya da modeldir (`lm/`, `js/tr/model.js`), kalanı oyunun kendi çizimidir (`js/tr/anit.js`). Haritada yıldızla görünür; yanına ilk kez varınca kaydedilir.
- **Yöresel evler:** eski mahalleler ve köyler ilin kendi mimarisiyle kurulur: Safranbolu tipi, Karadeniz ahşabı, Mardin taşı, Diyarbakır bazaltı, Kapadokya taşı, Bodrum beyazı, kerpiç (`js/tr/yore.js`, `js/tr/cephe.js`).
- **Stadyumlar:** haritada 89, şehirlerde kurulu 88 tane (Eryaman yalnızca haritada). Her ilde en az bir tane var. Yeri, yönü, büyüklüğü ve renkleri verilere dayanır; tribünleri oyunun kendi çizimidir, birebir mimari kopya değildir. Kapıları araba geçecek genişliktedir. Üç akşamda bir 18.30 ile 22.00 arası maç oynanır: ışıklar, seyirci, uğultu.
- **Şehirler arası yollar gerçek uzunluğundadır:** gerçek güzergâh 2.880 metrelik 13.202 parçaya bölünür (`maps/yol-*.json`), parçalar arasında fark edilmeden sürülür. Virajlar, iniş çıkışlar, iki yandaki dağ ve vadiler, kıyılar, tüneller, köprüler, nehirler ve köyler yerindedir. En sert viraj yarıçapı 110 metredir. Bir şehre uğramadan geçerken yolların ortak kısmı iki kez sürülmez, yol ayrımından dönülür.
- **Yol üstündeki küçük merkezler:** bir hedef seçiliyse çevre yolundan geçilir; hedef orasıysa içine girilir.
- **Kesintisiz sürüş:** Meridian'ın doğusundaki otoyoldan çıkıp Türkiye'nin 81 iline ve ilçelerine haritadan seçmeden, yükleme ekranı görmeden gidilir. Sürerken bir sonraki yol ya da şehir arka planda küçük parçalar halinde kurulur, şimdikinin yanına yerleştirilir ve sınırda araba, kamera, trafik öbür tarafa geçer. Harita yalnızca navigasyon içindir. Yollar 3 km'ye sıkıştırılmıştır; saat, yakıt ve kilometre gerçek mesafeye göre ilerler. Otoyollarda HGS ücreti, yol kenarında dinlenme tesisi vardır. İstenirse "Yolu atla" süreyi, yakıtı ve geçişleri hesaptan düşer.
- **Kavşaklar:** her komşu ilin kendi çıkışı vardır. Gerçekte tek yoldan çıkılan yerlerde yol, şehir sınırından önce çatallanır; hangi kola girersen oraya gidersin.
- **Şehirler arası yük:** ücret mesafeye göredir, geç kalınca yarısı ödenir, yol atlanırsa iptal olur.
- **Şehir içi işler:** kurye, taksi ve kısa nakliye her şehirde vardır. Yarışlar, ev, şirket ve galeriler Meridian'dadır.
- **İklim:** yedi bölgenin sıcaklığı, yağışı, sisi ve karı ayrıdır; mevsimlerle değişir.
- **Para:** bütün tutarlar TL olarak gösterilir. Fiyatlar `js/tr/prices.js` dosyasındaki tek oranla ayarlanır, internetten veri çekilmez.

Bellekte bir harita, sınıra yaklaşınca iki harita durur (`js/tr/akis.js`, `js/tr/seam.js`). Şehirlerin kenar yükseklikleri yolun yanında, `maps/yol-*.json` içindedir; yollar iki ucunda bu zemine oturur. Şehrin planı `maps/il-*.json` dosyasından `js/tr/city/gercek.js` ile kurulur; il merkezlerinde dosya okunamazsa `js/tr/city/` altındaki eski çizim açılır. Yolun parçalarını `js/tr/parca.js` kurar; ilçe ve yol listesi `js/tr/agveri.js` dosyasındadır.

`maps/` klasöründeki harita verisi OpenStreetMap'ten türetilmiştir ve **ODbL 1.0** lisansı altındadır (`maps/LISANS.txt`). Oyunu yayımlarken "© OpenStreetMap contributors" yazısı kalmalı ve bu dosyalar aynı lisansla paylaşılabilir olmalıdır.

| Dosya | Görevi |
| --- | --- |
| `atlas.js` | İller, yollar, mesafeler, bölgeler |
| `natmap.js` | Türkiye haritası ekranı |
| `corridor.js` | Şehirler arası yollar |
| `stadium.js` | Stadyumlar ve maç akşamları |
| `land.js`, `kit.js`, `plan.js` | Arazi, yol ağı ve plan dili |
| `town.js`, `build.js`, `landmarks.js`, `boards.js`, `gates.js` | Evler, simge yapılar, levhalar, gişeler |
| `corridor.js` | İki il arasındaki yol |
| `akis.js`, `seam.js` | Haritalar arasında kesintisiz geçiş |
| `travel.js`, `trui.js` | Yolculuk ve ekranları |
| `anit.js`, `model.js`, `city/unlu.js` | Ünlü yerler |
| `yore.js`, `cephe.js` | Yöresel evler |
| `belediyearac.js`, `fleet.js`, `townjobs.js`, `prices.js` | Belediye araçları, trafik araçları, işler, TL |

## Yarış, şehir ve deniz

- **Meridian Raceway:** üç parkur (1.39, 0.91 ve 1.25 km), drift alanı, 201 m drag şeridi, eğitim alanı, pit ve tribün. Pist lisansı, üç zorluk, pit stop, tur rekorları.
- **Yarış takımı:** pist sayfasından kurulur; pilot, sponsor, dört geliştirme dalı, sekiz yarışlık sezon ve üst lig.
- **Sürücü kursu:** yol ve deniz soruları, slalom, acil fren ve park sınavı, ehliyet puanı geri kazanma.
- **Trafik denetimi:** hız kamerası, kırmızı ışık, devriye, yol kenarı durdurma, hatalı park. Cezalar telefondaki e-Meridian uygulamasına düşer: ilk 12 saat %25 indirimli, 48 oyun saati içinde ödenmezse iki katı, sonraki 48 saatte de ödenmezse hesaptan çekilir. Ayarlardan kapatılabilir.
- **Yol yardım:** telefondan yakıt, lastik, onarım ya da çekici çağrılır; araç yoldan gerçekten gelir.
- **Etkinlikler:** yol çalışması, yolda kalan sürücü, denetim noktası, düello, araç buluşması, pazar, hafta sonu festivali, fotoğraf yarışması. Haritada ve telefonda görünür.
- **Kulüpler:** üç hazır kulüp ya da kendi kulübün; hedefler, seviye, sıralama ve konvoy.
- **Marina:** üç tekne, kaptan belgesi, deniz parkuru, gezi turu. Teknede W ve S gaz, A ve D dümen, E karaya çıkar.

Oyuncular aynı yolda birlikte sürmez; konvoy ve kulüp üyeleri bilgisayar sürücüleridir. Web sitesi sürümünde araç buluşmalarında son bir haftada oynamış gerçek oyuncuların araçları da durur.

## Lastik ve ayar

Lastik tipi seçilince lastiğin kendisi değişir: yaz, dört mevsim, kış, yağmur, spor, drift, yarış ve arazi lastiklerinin diş deseni, omuzu ve yanak yazısı ayrıdır (motosikletlerde de). Jantlar oyunun kendi 14 tasarımıdır: yıldız, çift kol, çatal, örgü, türbin, kar tanesi, hançer, telli, sac, retro, ışın, aero, petek, pervane.

Her lastiğin kendi sıcaklığı, basıncı ve dişi vardır; soğuk, aşırı sıcak, yanlış basınçlı ya da aşınmış lastik daha az tutar. Sert çarpma lastiği patlatabilir: dur ve E'ye bas (ya da telefondan Aracım) ve yedek lastiği tak. Garajdaki **Performans** bölümü on iki parçayı, **Ayar** bölümü on üç ayarı ve hazır ayarları (Sokak, Pist, Drift, Arazi, Uzun yol) içerir; tablo fabrika hâli ile şimdiki değerleri yan yana gösterir.

## Karakter

Yeni oyunda önce karakter oluşturulur: yüz, göz, kaş, ten, saç, sakal, boy, kilo ve ilk kıyafetler. Sonradan:

- **Gardırop** (garajın üst çubuğunda): sahip olduğun kıyafetleri giy, sekiz kombin sakla, yüzü ve vücudu değiştir, portre çek
- **Stil sokağı** (AVM'nin yanında): butik, ayakkabıcı, berber, kuaför, dövmeci; AVM'nin içinde de mağazalar ve yemek katı var
- Yayayken **B**: el sallama, selam, kol bağlama, özçekim, dans, araca yaslanma ve diğer hareketler; bankta **E** ile oturulur
- Fotoğraf modunda yayayken poz ve ifade seçilir

Figür kodla modellenir (`js/sculpt.js`, `js/avatar.js`), kumaş, ten ve saç `js/figure.js` içindeki gölgelendiricide boyanır. Eski kayıtlar yeni gardıroba kendiliğinden çevrilir.

## Başlangıç

Herkes Fiat Punto GT ve 3.000 birim (105.000 ₺) ile başlar (`START`, `js/config.js`). "İlk adımlar" bölümündeki on kısa görev ilk parayı kazandırır. Web sitesi sürümünde başlangıç ve ödüller sunucuda da denetlenir (`server/008_start.sql`).

## Yönetici modu

Yetki oyunun dosyalarında değil, sunucudadır. Web sitesi sürümünde veritabanındaki `role` alanı, Claude sayfasında sayfanın sahibi olmak yetki verir. Şifre ya da gizli düğme yoktur. İki Golf 8 R'yi yalnızca yönetici alabilir. Para, seviye, araç, mülk, hava, saat, ışınlanma ve hile düğmeleri Ayarlar > Yönetici modu ekranındadır. Tarayıcıda rolü değiştirmek bu ekranı açar ama sunucu bu yolla yapılan kaydı reddeder.

## Egzoz

Duman her araçta gerçek egzoz çıkışlarından gelir. M3, M4, M5, CLS, Cayenne, RS6, S Brabus ve iki Golf dört borudan, M340i, RS7, GLS ve Spyder iki borudan üfler. G 63'ün boruları arka kapıların altında, iki yandadır. Passat'ın boruları tamponun altında gizlidir ve aşağı bakar; üstteki krom çerçeveler gerçekte de kapalıdır. Çalıştırınca bulut, gazda üfleme, rölantide ince buhar çıkar; soğuk havada ve soğuk motorda daha belirgindir.

## Kara duman

Garaj > Dış görünüm > Kara duman: her araca üç seviyede takılır.

Şehir ve dokular çalışma anında kodla üretilir. Sesler `sound/` klasöründeki gerçek kayıtlardır.

## Motor sesi ve Egzoz Merkezi

- **Ses:** gerçek araçların kayıtlarından yapılır. Her kaydın devri baştan sona ölçüldü, kayıt motor çevrimlerine ayrıldı ve rölantiden kırmızı çizgiye kadar gazda ve gazsız kesintisiz döngülere dönüştürüldü. Golf R ve Passat kendi motorlarının (2.0 TFSI), 190E Evo II 190E 16V'nin, Civic Civic Si'nin, TR6 TR6'nın, Mini ve eski Peugeot ile Volga MGB'nin, AMG'ler S 63 AMG'nin, Mustang Mustang'in, Trans Am Camaro ile Firebird'ün, Zonda bir Lamborghini V12'nin, M3 E92 Maserati V8'in, üç silindirli motosiklet Triumph Rocket 3'ün, Vespa Vespa'nın kaydını kullanır; aynı kaydı paylaşan en fazla dört araç vardır, her aracın kendi egzozu tınıyı ayırır. Kayıtlar arasındaki parlaklık sıçramaları, tıkırtılar ve ıslıklar ayıklandı. Kaydın çıkmadığı en yüksek devirler aynı kaydın hızlandırılmış ve tınısı düzeltilmiş hâlidir. Tam liste: `js/sound/takes.js`, kaydedenler: `ASSET_CREDITS.md`.
- **Diğer sesler:** lastik ciyaklaması, patinaj, çakıl, yol, rüzgâr, yağmur, deniz, kuş, cırcır böceği, şehir, tribün, korna, polis sireni, marş, kapı, çarpışma, cam, gök gürültüsü, sinyal, el freni, vites ve adım sesleri de kayıttır.
- **Garaj → Egzoz Merkezi:** manifold, katalizör, orta boru (X ve H boru dahil), susturucu (klapeli Varex dahil), boru çapı, uç şekli ve rengi, ses rengi, dB killer, patlama (makineli ve alevli dahil), turbo sesi (dump valf, flutter) ve kara duman. "Dinle" düğmesi satın almadan önce sesi çalar. Bütün benzinli arabalar ve motosikletlerde vardır.

## Sürüş modları

Göstergenin yanındaki düğme, **N** tuşu ya da araç kontrolleri menüsü. Seçim her araç için ayrı saklanır; gösterge ve kokpit ekranları da modu gösterir.

- **Normal:** aracın fabrika ayarı
- **Spor:** daha keskin gaz, hızlı vites, daha sert süspansiyon
- **Spor+:** devri yüksek tutar, küçük kaymalara izin verir, en gür ses
- **Dinamik:** sürüşünü okur; sakinken erken vites atıp az yakar, sertleşince Spor+ gibi davranır
- **Drift:** gücü arkaya verir, çekiş kontrolünü kapatır, direksiyon açısını artırır

## Polis

Kural ihlalini gören devriye sirenini açıp arkana takılır ve megafondan seslenir. Durursan cezayı yazar, durmazsan kaçma cezası eklenir. Megafon kayıtları açık konuşma modelleriyle üretildi: Türkçe Piper "fettah" (CC0), İngilizce Piper "libritts_r" (CC BY 4.0).

## Ağaçlar, çimen ve çiçekler

Ağaçlar gerçek 3D modellerdir (`lm/agac.json`, `js/bitki/turler.js`): meşe, çınar, kayın, kavak, çam, köknar, servi ve palmiye; yanlarında zakkum ve defne çalıları (`js/bitki/cali.js`). Yakındaki ağaç tam ayrıntılı, biraz ötedeki sade, uzaktaki aynı modelin resmidir; bütün uzak orman tek çizimdir. Türler bölgeye ve yüksekliğe göre seçilir: kıyıda palmiye ve servi, yüksekte köknar, bozkırda kavak. Sonbaharda sararır, kışın yaprak döker.

Çimen ve kır çiçekleri de resim değil, bükülen gerçek yapraklardır (`js/bitki/cim.js`) ve bütün grafik ayarlarında vardır; telefonda sayıları azalır. Rüzgârda sallanır, bozkırda sararır, karda kısalır. Çiçekler (gelincik, papatya, hardal, mor çiçek) ilkbahar ve yazın açar. Arabanın altında çimen yatar, kabine girmez.

Yolun üstünde ağaç durmaz: dikilen her ağacın asfalta uzaklığı ölçülür, yola ve benzinlik, otopark, dükkân girişlerine denk gelenler dikilmez, yol kenarındakilerin dalları şeride taşmayacak kadar budanır. Model dosyası gelmezse oyunun kendi çizdiği ağaçlar kullanılır.

## Yol olayları

Serbest sürüşte yolun ilerisinde kendiliğinden olaylar çıkar (`js/yol/`). Sıklığı Ayarlar > Yol olayları'ndan değişir: Yok, Az, Normal, Çok.

- **Yol çalışması:** sağ şerit kapanır; levhalar, bariyerler, yön oklu kamyon, ekskavatör ya da silindir, kepçe ve işçiler durur. Tek şeritli yolda iki yön geçici ışıkla sırayla geçer.
- **Yoğun trafik:** dur kalk ilerleyen uzun bir kuyruk. İçinde bir süre ilerleyince açılır.
- **Kaza:** ezilmiş araçlar, polis ve dumanla başlar. Ambulans senin yolundan gelir, ekip sedyeyle çalışır, yanan araca itfaiye su sıkar, sonra çekici aracı kasasına alıp götürür.
- **Yol verme:** ambulans, itfaiye ve polis arkadan gelince ekranda uyarı çıkar. Trafik sağa çekilir. Sen de çekilirsen ödül alırsın; uzun süre önünde kalırsan ceza gelir.
- **Sollama:** tek şeritli yolda diğer sürücüler yavaş araçları, traktörü ve seni sollar. Karşıdan gelen yokken sollarsan ödül artar; karşıdan gelen varken sollarsan "Tehlikeli sollama" yazar ve seri sıfırlanır.

| Dosya | Ne yapar |
| --- | --- |
| `yol.js` | Olayları seçer, yer bulur, trafiğe kuralları söyler |
| `sahne.js`, `tabela.js` | Çalışma ve kaza sahneleri, levhalar |
| `acil.js` | Ambulans, itfaiye, polis, çekici |
| `solla.js` | Sollama |

## Oto yıkama

Araç sürdükçe tozlanır, ıslak yolda ve toprakta çamurlanır. Her benzinlikte bir, her şehirde üç peronlu bir yıkama merkezi vardır (haritada pembe **Y**). Perona girip durunca `E` ile yıkama başlar.

1. Makineye para at: her atışta 60 saniye eklenir. Süre yalnız püskürtürken işler.
2. Sıcak su çamuru gevşetir, köpük ve pembe köpük kiri yumuşatır, fırça söker, durulama temizler, wax korur ve parlatır.
3. Fareyle ya da parmağınla nereye tutarsan orası temizlenir. `A` `D` ya da yandaki oklarla aracın çevresinde yürürsün.

Kuru fırça boyayı çizer. Wax yalnız temiz boyaya tutunur ve aracın daha geç kirlenmesini sağlar. Motosikletler de yıkanır.

| Dosya (`js/yikama/`) | Ne yapar |
| --- | --- |
| `alan.js` | Peronlar, para makinesi, tabelalar |
| `kat.js` | Aracın üstündeki kir, köpük ve wax katmanı |
| `lans.js` | Lans, fırça, su ve köpük topakları |
| `yikama.js` | Yıkama modu |

## Kendi oto yıkama dükkânın

Her il ve ilçede, Meridian'da da, üç peronlu bir yıkama merkezi vardır (`js/yikama/alan.js`, `centre`). Kasadaki mor halkadan ya da şirket ekranından satın alınır (`js/yikama/isletme.js`, `BIZ.wash`); çatısına senin tabelan asılır. Müşteriler arabalarıyla gelir, yan taraftaki yerlerde sıra bekler, boşalan perona girer. Soldaki peron sana kalır; kendi dükkânında su ve köpük sana bedavadır.

Perondaki arabanın yanında etkileşim tuşuna basınca siparişi sen alırsın (`js/yikama/dukkan.js`): ekranda istenen adımlar (sıcak su, köpük, pembe köpük, fırça, durulama, wax, kurulama) ve ne kadarının bittiği görünür. "Teslim et" deyince müşteri temizliğe ve yapılan adımlara göre öder, iyi ve hızlı işe bahşiş bırakır. Köpüklü ya da çamurlu arabaya bez sürmek boyayı çizer. Yıkamacı işe alırsan sen yokken de çalışırlar. Başka illerdeki merkezleri şube olarak alabilirsin.

Yıkamanın son adımı bezle kurulamadır ve kendi arabanda da vardır: durulanan arabada su damlaları kalır, bezin geçtiği yer kurur; kurulamadan çıkarsan rüzgârda yavaş yavaş kurur.

## Servis

Tamirhanede yapılacak işleri seç; her işin ücreti ve süresi var. Beklersen oyun saati ilerler, bırakırsan ikame araçla devam edersin ve araç hazır olunca garajına gelir. Fren, şanzıman ve süspansiyon da aşınır ve sürüşü gerçekten etkiler.

## Görüntü ayarları

Ayarlar > Grafik. Hazır ayar (Oto, En hafif, Düşük, Orta, Yüksek, Ultra) aşağıdakilerin hepsini belirler; her biri tek tek de değiştirilebilir ve hemen işler:
çizim çözünürlüğü, gölge, doku, görüş mesafesi, yansıma, kenar yumuşatma, yaya ve trafik yoğunluğu. Seçimler tablet/telefon ve bilgisayar için ayrı saklanır.

- **Uyarlanan çözünürlük:** kare hızı 50'nin altında kalırsa daha az piksel çizer, işe yaramazsa tam boyuta döner. Bellek ayırmaz, bu yüzden geçişte takılmaz.
- **Performans paneli:** kare hızı, ortalama, en düşük %1, kare süresi, çizim çağrısı, üçgen, araç, yaya ve (tarayıcı verirse) bellek.

### Telefon

`js/mobile.js`: eğerek direksiyon, gaz kilidi, tuş boyu, tam ekran ve yatay açılış, ekranın sönmemesi, 30/60 kare sınırı (Oto: telefon yetişemiyorsa düzenli 30). "En hafif" ayar eski telefonlar içindir.

### Akıcılık nasıl sağlanıyor

- `bundle.js`: aynı malzemeyi kullanan parçalar tek çizim çağrısında gider, görünmeyenler atlanır. `cull.js`: uzaktaki çok küçük eşyalar çizilmez.
- Harita, yol ve sokak eşyası sürüş sırasında kısa parçalar hâlinde kurulur (`tr/maps.js`, `tr/land.js`).

- `golge.js`: uzaktaki evlerin, duvarların ve ağaçların uzun gölgeleri. Oyuncunun çevresindeki ince gölge haritasının bittiği yerde başlar, 240-420 metreye uzanır, yalnızca duran şeyleri içerir ve birkaç on metrede bir yenilenir. Orta, yüksek ve ultra ayarda açıktır.
- `warm.js`: gölgelendiriciler, dokular ve şekiller yükleme ekranında ekran kartına verilir. Sonradan gelenler kareler arasında küçük parçalarla gider.
- `carworker.js` + `carfile.js`: araba dosyaları ayrı bir iş parçacığında açılır. İzin yoksa sayfa işi parça parça kendisi yapar.
- `warm.js` SkyLight: gökyüzü ışığı her karede küçük bir parça olarak yenilenir.
- `world.js`: fizik kütüphanesinin her adımda 3.200 çarpışma gövdesini iki kez dolaşan (burada gereksiz) denetimi kapalıdır.
- `textures.js` freeCanvases: ekran kartına geçen dokuların ikinci kopyası bellekte tutulmaz.

### Işık, sokak ve kameralar

- **Gökyüzü (`weather.js`):** alçak güneşte gökyüzünün güneş tarafı sıcak, karşı tarafı pembe-mavi olur. Gece, şehrin üstünde hafif bir ışık halesi durur; bu hale araç boyasına da yansır.
- **Sokak hayatı (`tr/sokak.js`):** çay masaları, şemsiyeler, simit arabası, büfe, taksi durağı, manav, çiçekçi, ATM, konteyner, kurye motosikleti, kediler, sokak köpekleri, klimalar, balkonda çamaşır, bayrak ipleri ve sahilde çay bahçesi. Hepsi tek çizimde çoğaltılan nesnelerdir.
- **Vitrinler (`textures.js`):** 16 dükkânın içi ayrı ayrı çizilir. Tabeladaki işle vitrindeki ürünler birbirini tutar.
- **Far huzmesi (`beams.js`):** yağmurda, siste ve karda görünür, açık havada görünmez.
- **Kameralar:** takip, uzak, kokpit, kaput ve sinematik (yol kenarında duran, araç geçtikçe yer değiştiren kamera). Hızlı virajda takip kamerası en fazla 2,4 derece yatar.

## Takvim, hava ve belediye

- **Takvim ve iklim (`iklim.js`):** oyun 15 Haziran 2026 Pazartesi başlar. Her gece tarih 1, 8, 15 ya da 29 gün ilerler (Ayarlar, Dünya); bu sayılar haftanın gününü bozmaz. Güneşin doğuşu, batışı ve yüksekliği tarihe, enleme ve boylama göre hesaplanır. Sıcaklık bölgenin aylık ortalamasından, rakımdan, saatten ve buluttan çıkar.
- **Hava rastgele seçilmez:** yer ve zamana bağlı yavaş dalgalardan okunur. Bu yüzden her şehrin havası ayrıdır, cepheler batıdan doğuya geçer, komşu durumlar sırayla gelir (bulutlu, karla karışık, hafif kar, yoğun kar) ve telefondaki tahmin gerçekten çıkar. 11 durum vardır.
- **Zemin (`zemin.js`):** çatı, ana yol, ara sokak, kaldırım ve yol kenarı karı ayrı ayrı santimetre olarak tutulur; buz, tuz ve düşen yaprak da. Trafik, güneş, sıcaklık ve tuz eritir. Seviye 0-5 bu değerlerden çıkar. Gölgelendirici, lastikler ve trafik aynı kaydı okur. Her şehrin zemini kayıtta saklanır.
- **Yol kenarı yığınları (`karyigin.js`)** tek parça şerittir, yüksekliği gölgelendiricide değişir.
- **Belediye (`belediye.js`, `tr/belediyearac.js`):** kar küreme, greyder, tuzlama, süpürge, yıkama, çöp, yol bakım, ağaç ve park aracı. Trafiğin üyesidirler, garajdan çıkarlar, önce ana yolları temizlerler. Temizledikleri yer 768 x 768 karelik bir haritaya yazılır; ekran kartına yalnız değişen satırlar gider. Diğer sürücüler yavaşlayıp yol verir. Görevler kaydedilir.
- **Gerçek modeller (`cars/h-*.json`, `tr/gercekarac.js`):** kar küreme, küçük kar küreme, greyder (gerçek makineden taranmış), tuzlama, çöp (iki çeşit), süpürge, yıkama, sepetli araç, belediye otobüsü, halk otobüsü, şehirler arası otobüs, minibüs, panelvan, ambulans, damperli kamyon ve TIR çekicisi. Hepsi CC BY 4.0, yapanları ASSET_CREDITS.md içinde. Her biri ilk gerektiğinde indirilir, o ana kadar basit çizim durur. Küreme bıçağı, tuz yığını, serpme diski ve ok tabelası ayrı parçalardır, hareket ederler.
- **Kapanan yollar:** şehirde en dik ara yollar, şehirler arasında kar kalınlığı fazla olan geçitler. Kapalı geçitten yalnız zincirle ya da kış lastiği ve dört çekerle geçilir.
- **Telefon:** Hava Durumu (saatlik ve 7 günlük), Belediye, Takvim ve saatli kilit ekranı (`skyapps.js`). Yönetici panelinde ay, sıcaklık, kar seviyesi, buz ve yol temizleme düğmeleri vardır.

## Araç fiziği ve sürüş elektroniği

- **Zemin (`yuzey.js`):** her tekerleğin altı ayrı okunur. Kuru, ıslak, su birikintisi, kar, buz, çamur, toprak, çakıl, kum. Kar, buz, tuz ve su için hava sistemiyle aynı kayıt (`zemin.js`) ve yol çiziminin kullandığı aynı desen kullanılır: buz lekesi nerede görünüyorsa tekerlek orada kayar.
- **Elektronik (`elektronik.js`):** ABS (dört tekerlek ayrı), EBD, ESP/ESC (tek tekerlek freni ve güç kesme), TCS, HSA, Auto Hold, HDC, diferansiyel kilitleri, akslar arası kavrama, motor freni koruması, fren diski sıcaklığı. Hiçbiri tutuş eklemez. Yalnız fren torku, motor torku ve kavrama üzerinden çalışırlar, sınırı lastik koyar.
- **Donanım tablosu (`EQUIP`):** her araçta fabrikada ne varsa o vardır. 1955 model 300 SL ve 1968 Mini'de ABS, ESP yoktur.
- **Asistanlar (`asistan.js`):** hız sabitleyici, uyarlanabilir hız sabitleyici, takip mesafesi uyarısı, acil frenleme. Görev, yarış ve polis takibinde acil frenleme karışmaz.
- **Sürüş modları (`drivemode.js`):** Eko, Konfor, Normal, Spor, Spor+, Yarış, Dinamik, Drift, Kar, Arazi, Özel. Araç hangisine uygunsa o görünür.
- **Lastikler:** Yaz, Dört mevsim, Kış, Spor, Arazi, Yağmur, Drift, Yarış ve kar zinciri. Diş derinliği, sıcaklık, basınç ve aşınma tutuşa yansır.
- **Sürüş ekranı (`surusekrani.js`) ve lambalar (`lambalar.js`):** `1` tuşu, mod düğmesi ya da araç kontrolleri. Canlı sayfa kokpit ekranında da görünür.
- **Yönetici sürüş testi:** zemin, çekiş türü ve elektronik elle seçilir, kaydedilmez.
- **Sabit adım:** fizik saniyede 120 adım çalışır. Aynı sürüş 30, 60, 120 ve 144 karede ölçüldü, 85 metrelik yolda fark 0,2 m. Duran araç yarım saniye sonra hesaplanmaz, dokunulunca uyanır.
- **"Sürüş yardımı" ayarı:** direksiyon ve pedalda usta eli gibidir (karşı direksiyon, gazı ve freni yumuşatma). Eskiden aracı döndüren görünmez kuvvet kaldırıldı. Drift yardımı durur, yolun tutuşuyla sınırlıdır.

## Çevrimiçi

Oyunun kendi sitesinde, hesabıyla girenler birbirini görür. Claude sayfasında hesap olmadığı için bu bölüm orada kapalıdır ve sayfa bunu söyler.

- Her şehir ve her yol ayrı sunucudur, bir sunucuda 8 kişi olur; dolunca 2. sunucu açılır. **Büyük Pazar** bütün şehirlerin ortak sunucusudur: telefondaki Çevrimiçi uygulamasından gidilir, dönüşte gelinen yere bırakır.
- Görünenler: diğer oyuncunun aracı (rengiyle), motordaki ya da yürüyen oyuncu, adı, haritadaki yeri. Serbest yazışma yoktur, yalnız hazır sözler vardır. Trafik ve hava herkeste kendine göredir; diğer oyuncular katı değildir, çarpılmaz.
- Büyük Pazar’ın salonunda oyuncuların gerçek ilanları durur (en yeni 14). Alım satım yine yalnız sunucudaki pazar işlevleriyle olur; canlı hattan para ya da araç geçmez.
- Canlı hat Supabase Realtime’dır. `server/010_online.sql` yalnız giriş yapmış ve askıda olmayan oyuncuları içeri alır. Gelen her veri denetlenir. Bir oyuncunun yazdığı ad ve konum sunucuda doğrulanmaz, o yüzden yalnız görüntüde kullanılır.
- Ücretsiz planın sınırı aynı anda 200 bağlantı, saniyede 100 mesaj, ayda 2 milyon mesajdır. Oyun yakınlarda biri yoksa çok seyrek konuşur, kalabalıkta hızını kendi düşürür.

| Dosya | İş |
| --- | --- |
| `js/live/line.js` | Sunucuyla canlı hat, kopunca yeniden bağlanma |
| `js/live/live.js` | Sunucu seçimi, hareketin gönderilmesi ve tahmini, Büyük Pazar yolculuğu |
| `js/live/cast.js`, `tag.js` | Diğer oyuncuların çizimi ve ad etiketleri |
| `js/live/pazar.js` | Büyük Pazar binası, fiyat etiketleri, pano |
| `js/live/liveui.js` | Telefondaki Çevrimiçi sayfası |

## Hesap ve kayıt

Her para hareketi numaralı bir işlem olarak not edilir (`SaveSystem.op`). `Sync` saniyede bir kaydı tarar. Değişen bölümler bu cihaza yazılır ve toplu gönderilir: satın alma, mülk, görev ve seviye 1,5 saniye içinde, diğer ilerleme 6, konum ve yakıt 15 saniyede bir. Bağlantı yoksa her şey cihazda kalır ve sonra gönderilir. Her paketin bir numarası vardır, iki kez gönderilen paket bir kez sayılır.

- Web sitesi sürümü: Supabase Auth ve PostgreSQL. Sunucu dosyaları ayrı pakettedir (`sunucu/`).
- Claude sayfası: kayıt, ziyaretçinin kendi alanında (`data/users/<kimlik>/save`) tutulur. Şifre yoktur. Son yedi günün birer kopyası saklanır. Bu sayfada para denetimi yoktur, çünkü herkes yalnızca kendi dünyasını görür.
- Sunucuya ulaşılamazsa oyun bu cihazdaki kayıtla çalışır.
