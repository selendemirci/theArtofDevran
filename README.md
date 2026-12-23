# theArtofDevran — Yüzyılların Resim Atlası

**Canlı site:** https://selendemirci.github.io/theArtofDevran/
**GitHub deposu:** https://github.com/selendemirci/theArtofDevran

CEN303 Web Mobil Programlama final projesi. Hiçbir çerçeve ya da kütüphane kullanılmadan yalnızca **HTML, CSS ve JavaScript** ile yazılmıştır.

## Sitenin amacı

theArtofDevran, XI. yüzyıldan XX. yüzyıla kadar her yüzyıl için ayrı bir **tarihî dünya haritası** sunar. Zaman çizelgesi kaydırıldığında harita, o yüzyılın sınırlarıyla yeniden çizilir. Bir devletin üzerine gelindiğinde adı ve eser sayısı görünür. Devlete tıklandığında, o yüzyılda o devletin topraklarında yapılmış ünlü resimler açılır. Her resmin altında adı, ressamı ve yılı yazar. Üzerine gelince akım, şehir ve dönem bilgileri de görünür. Eserler ayrıca sanat akımlarına göre ayrı bir sayfada gruplanmıştır.

Atlasta 10 yüzyıla dağılmış **543 eser** ve **22 akım** vardır. Avrupa'nın yanı sıra Çin, Japonya, Kore, Hindistan, İran, Osmanlı, Rusya ve Amerika kıtasından eserler de bulunur. Eserler devletlere elle bağlanmaz. Her eserin yapıldığı şehrin koordinatı kayıtlıdır ve JavaScript, o yüzyılın haritasında bu noktanın hangi devletin sınırları içinde kaldığını *nokta-çokgen içinde* (ışın atma) algoritmasıyla kendisi bulur (`js/ortak.js`, `halkaIcinde`, 613. satır).

## Sayfalar

| Sayfa | Dosya | Açıklama |
|---|---|---|
| Harita (ana sayfa) | `index.html` | Zaman çizelgesi; kütüphanesiz SVG harita (yakınlaştırma, sürükleme, üzerine gelince devlet adı); o yüzyılda eseri olan devletlerin listesi; "Şaşırt beni" düğmesi |
| Devlet sayfası | `ulke.html?yy=16&devlet=Venice` | Devletin dönem sınırlarını gösteren küçük harita; ressamlara göre sekmeler; eser galerisi; Met Müzesi'nden canlı gelen eserler |
| Akımlar | `akimlar.html` | 22 akım sekmesi; akımın açıklaması ve kronolojik galerisi |
| Ressamlar | `ressamlar.html` | Arama, sıralama ve yüzyıl süzgeci; ressama tıklayınca eserleri açılır |
| Koleksiyonum | `koleksiyonum.html` | Yıldızlanan eserler (localStorage); sıralama; koleksiyonu boşaltma |
| Eser Öner | `eser-oner.html` | JavaScript ile doğrulanan form; taslak kaydı; gönderilen öneriler listesi |

Bütün sayfalarda ortak gezinme menüsü, eser/ressam araması, gece/gündüz teması ve büyük görüntüleyici (lightbox) vardır.

## Kullanılan veri kaynakları ve API'ler

- **`data/data.json`** (projenin kendi verisi): eserler, akımlar ve yüzyıllar. `fetch` ve `async/await` ile okunur. Site dosyadan (`file://`) açıldığında `fetch` çalışmadığı için aynı verinin yedeği `data/data.js` içinde tutulur.
- **Wikipedia API** (herkese açık, anahtarsız): eser görselleri `prop=pageimages` sorgusuyla 40'lık gruplar hâlinde çekilir (`js/ortak.js`, `gorselleriGetir`, 100. satır). Bazı eserler için doğrudan Wikimedia Commons dosyası kullanılır.
- **Vikipedi açıklamaları:** büyük görüntüleyicide eserin kısa açıklaması gösterilir. Önce sayfanın Türkçe karşılığı aranır (`langlinks`). Varsa Türkçe Vikipedi'nin giriş paragrafı, yoksa İngilizcesi `prop=extracts` ile getirilir (`js/ortak.js`, `aciklamaGetir`, 154. satır).
- **historical-basemaps** (A. Ourednik, GPL-3.0): yüzyıllara ait GeoJSON sınır dosyaları, jsDelivr CDN üzerinden `fetch` ile indirilir (`js/ortak.js`, `haritayiYukle`, 569. satır).
- **The Met Koleksiyon API'si** (herkese açık, anahtarsız): devlet sayfasında, o yüzyılda o toprakların sanat geleneğine ait Met Müzesi'ndeki kamu malı resimler canlı olarak getirilir. Arama `v1.1/search` ile, ayrıntılar `v1/objects/{id}` ile alınır (`js/met.js`). Müze kısa sürede çok istek gelince geçici olarak engellediği için istekler 3'erli gruplar hâlinde ve aralıklı gönderilir. Sonuçlar oturum boyunca saklanır.
- **NASA Blue Marble** arazi görüntüsü: haritanın altında ormanları, çölleri ve dağları gösteren uydu görüntüsü; CSS filtresiyle parşömen tonuna çekilir (`js/ortak.js`, `araziKatmaniEkle`, 652. satır).
- **Google Fonts:** Cinzel, Cormorant Garamond, EB Garamond.

API anahtarı gerektiren hiçbir servis kullanılmamıştır.

## Gereksinimlerin karşılandığı yerler

### HTML
| Gereksinim | Yer |
|---|---|
| En az 3 sayfa + ortak gezinme menüsü | 6 sayfa; menü her sayfada `<nav class="ana-menu">` (`index.html`, 28. satır) |
| Anlamsal etiketler | `header` (`index.html` 17. satır), `nav`, `main`, `section`, `footer`; `ulke.html`, `akimlar.html` ve `eser-oner.html` içinde `article`/`aside`/`figure`; eser kartları `article` + `figure` (`js/ortak.js` 218 ve 266. satırlar) |
| `meta viewport` | Bütün sayfalarda (`index.html` 5. satır) |
| Doğrulama nitelikli form | `eser-oner.html`: `required`, `minlength`, `maxlength` (63. satır), `type="number" min max` (74. satır), `type="email"` (99. satır) |
| Görsellerde anlamlı `alt` | Kartlarda "Ressam, “Eser” (yıl)" biçiminde (`js/ortak.js` 226. satır) |

### CSS (`css/style.css`)
| Gereksinim | Yer |
|---|---|
| Tek harici stil dosyası | `css/style.css` |
| Flexbox | Başlık: `.site-baslik__ic` (232. satır); menü, sekmeler, araç çubukları |
| CSS Grid | Galeri: `.galeri` (941. satır); devlet kartları, form düzeni, lightbox |
| En az iki kırılma noktalı medya sorgusu | Tablet `@media (min-width: 640px)` (1427. satır), masaüstü `@media (min-width: 1024px)` (1438. satır) |
| Mobilde açılıp kapanan menü | `.ana-menu.acik` (292. satır) + `js/ortak.js` (507. satır) |
| CSS değişkenleri (`:root`) | 22. satır; açık tema `[data-tema="acik"]` (69. satır) ile değişkenler yeniden tanımlanır |
| Geçiş ve animasyon | `transition` (ör. 290. satır, menünün açılması); yükleniyor mumu `@keyframes alev` (1350. satır); harita işaretleri `@keyframes isaret-belir` (1388. satır); galeride kartların sırayla gelmesi (1407. satır) |
| `:hover` ve `:focus` | Kart üzerine gelince ayrıntılar `.kart__cerceve:hover, .kart__cerceve:focus-visible` (1027. satır), genel `:focus-visible` (162. satır), `input:focus` (337. satır) |

### JavaScript: DOM ve olaylar
| Gereksinim | Yer |
|---|---|
| Harici `.js`, satır içi olay yok | `js/` klasörü; HTML'de hiç `onclick` yok |
| `addEventListener` ile en az 3 farklı olay | `input` (zaman çizelgesi, `js/harita.js` 333. satır), `wheel` (353. satır), `pointerdown/move` (360–363. satırlar), `click` (388. satır), `keydown` (341. satır), `submit` (`js/form.js` 164. satır), `change`, `focusout`, `mouseenter/mouseleave` |
| Veriden `createElement` ile dinamik öğe | `el()` yardımcısı (`js/ortak.js` 31. satır), `kartOlustur` (217. satır); SVG harita `createElementNS` ile (50. satır) |
| Arama veya filtreleme | Site araması (`js/ortak.js` 524. satır), ressam süzgeci (`js/ressamlar.js`, `listeyiCiz`, 52. satır) |
| `classList` ile görünüm değişimi | Menü (`js/ortak.js` 508. satır), sekmeler (322. satır), favori yıldızı (248. satır); tema `data-tema` niteliğiyle (479. satır) |

### JavaScript: veri
| Gereksinim | Yer |
|---|---|
| `fetch` + `async/await` | `veriyiYukle` (`js/ortak.js` 78. satır), `gorselleriGetir` (100. satır), `haritayiYukle` (569. satır), Met API'si (`js/met.js`, `jsonGetir`, 47. satır) |
| Yükleniyor ve hata durumları | `durumGoster` (`js/ortak.js` 201. satır): titreyen mum animasyonlu "yükleniyor" mesajı ve "Tekrar dene" düğmeli hata mesajı; harita için ayrıca `haritaDurumu` (`js/harita.js` 253. satır) |
| `localStorage` | `oku`/`yaz` yardımcıları (`js/ortak.js` 56–64. satırlar); favoriler (`favoriDegistir`, 190. satır), tema tercihi (498. satır), son seçilen yüzyıl (`js/harita.js` 161. satır), form taslağı (`js/form.js`, `taslagiKaydet`, 79. satır), gönderilen öneriler (185. satır), görsel önbelleği |

### JavaScript: form (`js/form.js`)
| Gereksinim | Yer |
|---|---|
| Gönderimde doğrulama (`preventDefault`) | 164–165. satırlar |
| Hata mesajı ilgili alanın yanında | `alaniDogrula` (61. satır); her alanın altında bir `.alan__hata` |
| Başarılı gönderimde geri bildirim | Teşekkür mesajı (`geriBildirimGoster`, 102. satır) ve "Önerilerin" listesi (`onerileriCiz`, 108. satır) |

### Güvenli kodlama
Kullanıcı girdisi ve dışarıdan gelen bütün metinler ekrana `textContent` (ya da `createTextNode`) ile yazılır. Projede `innerHTML` kullanılmamıştır. API anahtarı yoktur.

## Klasör yapısı

```
├── index.html, ulke.html, akimlar.html, ressamlar.html, koleksiyonum.html, eser-oner.html
├── css/style.css
├── js/ortak.js        (ortak yardımcılar, veri, görseller, kart, lightbox, harita fonksiyonları)
├── js/harita.js       (ana sayfa haritası)
├── js/met.js          (Met Müzesi API'si)
├── js/ulke.js, js/akimlar.js, js/ressamlar.js, js/koleksiyon.js, js/form.js
├── data/data.json, data/data.js
└── img/               (logo, favicon, pusula)
```

## Yerelde çalıştırma

Önerilen yol: VS Code'da **Live Server** eklentisiyle `index.html`'i açmak. Dosya doğrudan açıldığında (`file://`) `fetch`, `data.json`'u okuyamaz. Bu durumda site `data/data.js` içindeki yedek kopyaya geçer, böylece `index.html`'e çift tıklayınca da çalışır. Zip'ten çıkarmadan açıldığında CSS ve JS dosyaları bulunamaz, bu yüzden önce zip'i bir klasöre çıkarmak gerekir. Harita sınırları ve görseller internetten geldiği için bağlantı gerekir.

## Ekran görüntüleri

**Masaüstü**

![Masaüstü: harita sayfası](img/ekran/masaustu-harita.jpg)

![Masaüstü: o yüzyılda eseri olan devletler](img/ekran/masaustu-devletler.jpg)

**Telefon**

<p>
  <img src="img/ekran/telefon-harita.jpg" alt="Telefon: harita sayfası" width="280">
  <img src="img/ekran/telefon-menu.jpg" alt="Telefon: açık hamburger menü" width="280">
</p>

## Yapay zekâ kullanımı beyanı

Bu projede yapay zekâ aracı olarak **Claude (Anthropic)** kullandım. Ders kuralı gereği hangi işte ve nasıl kullandığımı aşağıda belirtiyorum.

### Projede benim yaptıklarım

**Fikir.** Projenin çıkış noktası benim fikrim: tarih ile sanatı tek bir sitede buluşturmak. Dünya haritası yüzyıla göre değişecek, bir bölge seçildiğinde o toprakların ünlü resimleri açılacaktı. Başlangıçta şu ilkeleri koydum:
- En az 10 farklı yüzyıl haritası olmalı (XI–XX. yüzyıllar).
- Her resmin altında adı, ressamı ve yılı yazmalı, üzerine gelince ayrıntılar görünmeli.
- Eserler ayrıca sanat akımlarına göre ayrı bir bölümde gruplanmalı.

Siteye **theArtofDevran** adını verdim.

**Sayfa yapısı ve özellikler.** Sitenin hangi sayfalardan oluşacağına ve sayfalar arasında nasıl gezinileceğine ben karar verdim. Haritada seçilen devlet için ayrı bir sayfa açılmasını, yüzyıl seçiminin bir zaman çizelgesi kaydıracıyla yapılmasını istedim. Akımlar, Ressamlar, Koleksiyonum (favoriler) ve Eser Öner (form) sayfalarını da ben seçtim. Kullanıcıya sunulacak özellikleri belirledim: resmi büyük görüntüleme, gece/gündüz teması, eser ve ressam araması, rastgele bir eser açan "Şaşırt beni" düğmesi. Büyük görüntüleyicide eserin kısa açıklamasının da gösterilmesine karar verdim.

**İçerik kapsamı.** Haritadaki sınırların bugünkü ülkelere göre değil, o yüzyılın tarihî devletlerine göre olmasını istedim. İlk sürümde eser sayısı az olduğu için önce Met Müzesi'nin koleksiyonundan veri çekilmesini, ardından atlasın en az 500 eser içermesini istedim. Met'ten gelen eserlerin de rastgele değil, seçilen devletin bölgesine ve yüzyılına göre gelmesini istedim.

**Görsel tasarım.** Sitenin bütün görsel yönünü ben belirledim. İstediğim hava; parşömen üzerine çizilmiş antik bir harita, ortaçağ ve arkadan halk müziği çalıyormuş hissi veren bir taverna atmosferiydi. Yazı tipi için ITC Braganza tarzında, tarihî ve asil görünen bir yazı istedim; bu yüzden Cinzel, Cormorant Garamond ve EB Garamond kullanıldı. Varsayılan temanın, "gece ışıkları yanmış" antik bir görünümde koyu tema olmasını istedim. Haritada devletlerin tek tonlu olmasını ve üzerine gelince renklenmesini seçtim. Sitenin renklerine sonradan bordo ve koyu yeşil eklenmesini istedim.

**Test ve yönlendirme.** Geliştirme boyunca siteyi tarayıcıda kullanıp neyin değişeceğine karar verdim. Başlıca değişiklikler:
- **Harita:** Önce ormanları ve arazi şekillerini gösteren, gece ve gündüz efektli gerçekçi bir harita istedim. Bunu fazla modern bulunca, parşömen görünümünü koruyup gerçek arazi renklerini de gösteren bir ara çözüm istedim.
- **Şehir işaretleri:** Eser sayısı artınca parlayan işaretler birbirine karıştı ve ayırt edilemedi. Bunların yerine antik haritalara uygun, sade mürekkep işaretler istedim.
- **Kaydırıcı:** Yüzyıllar arasında geçerken imlecin sert atladığını fark ettim. Geçişin yumuşak olmasını ve haritaya animasyon eklenmesini istedim.
- **Arka plan:** Dokulu bir zemin istedim. Önce Yüzüklerin Efendisi, Skyrim ve Bannerlord havasında, sonra Osmanlı tarzı, sonra daha yumuşak ve etnik desenler denedim. Mor renk eklemeyi de denedim. Sonunda deseni kaldırıp moru azaltarak sade bir zeminde karar kıldım.
- **Metinler:** Sitenin bir ders projesi gibi değil, gerçek bir sanat atlası gibi görünmesi için "proje" izlenimi veren bütün yazıların kaldırılmasını istedim.

**Sürüm seçimi.** Daha sade bir sürüm de hazırlatıp iki sürümü karşılaştırdım. Bu tam sürümü teslim etmeye karar verdim.

**Yayına alma.** GitHub deposunu kurdum, commit'leri gün gün kendim attım ve siteyi GitHub Pages ile yayına aldım.

### Yapay zekânın kullanıldığı yerler

- **Kod:** HTML sayfaları, `css/style.css` ve `js/` klasöründeki JavaScript dosyaları, yukarıdaki kararlarıma ve geri bildirimlerime göre Claude tarafından yazıldı. Bunlara harita çizimi, ışın atma algoritması, API bağlantıları, form doğrulama ve localStorage da dahildir.
- **Veri:** `data/data.json` içindeki eser listesi (ressam, yıl, şehir koordinatı, akım ve açıklamalar) Claude ile hazırlandı.
- **Araştırma ve hata ayıklama:** Wikipedia, Met Müzesi ve historical-basemaps servislerinin nasıl kullanılacağının araştırılması ve çıkan hataların düzeltilmesi.
- **README:** Bu dosyanın taslağı ve gereksinim tablolarındaki satır numaraları.

## Atıflar

- Tarihî sınırlar: [historical-basemaps](https://github.com/aourednik/historical-basemaps), André Ourednik, GPL-3.0
- Arazi görüntüsü: NASA Blue Marble Next Generation + topography + bathymetry (kamu malı, Wikimedia Commons üzerinden)
- Görseller: Wikipedia ve Wikimedia Commons üzerindeki kamu malı eser reprodüksiyonları
- Ek eserler: The Metropolitan Museum of Art Open Access (CC0)
