/* ==========================================================
   theArtofDevran — ortak.js
   Bütün sayfalarda kullanılan yardımcılar:
   veri yükleme, görsel çözme (Wikipedia API), tema, menü,
   arama, favoriler, eser kartı, büyük görüntüleyici (lightbox)
   ve harita/coğrafya fonksiyonları.
   Not: Kullanıcıdan gelen veya dışarıdan okunan hiçbir metin
   innerHTML ile yazılmaz; hepsi textContent ile yazılır.
   ========================================================== */

const Atlas = (function () {
  "use strict";

  /* ---------- Sabitler ---------- */
  const ANAHTAR = {
    tema: "atlas-tema",
    favoriler: "atlas-favoriler",
    gorselOnbellek: "atlas-gorsel-onbellek",
    aciklamaOnbellek: "atlas-aciklama-onbellek"
  };
  const HARITA_ADRESI = "https://cdn.jsdelivr.net/gh/aourednik/historical-basemaps@master/geojson/world_";
  const WIKI_API = "https://en.wikipedia.org/w/api.php";
  const COMMONS_DOSYA = "https://commons.wikimedia.org/wiki/Special:FilePath/";
  // NASA Blue Marble Next Generation + yükselti + deniz tabanı (kamu malı).
  // Eşdikdörtgen izdüşümlü olduğu için SVG haritamızla birebir örtüşür.
  const ARAZI_GORSELI = "https://upload.wikimedia.org/wikipedia/commons/5/56/Blue_Marble_Next_Generation_%2B_topography_%2B_bathymetry.jpg";

  /* ---------- Küçük DOM yardımcısı ----------
     el("p", { className: "x" }, "metin") → <p class="x">metin</p>
     Metin her zaman textContent ile eklenir. */
  function el(etiket, ozellikler, ...cocuklar) {
    const dugum = document.createElement(etiket);
    if (ozellikler) {
      for (const [ad, deger] of Object.entries(ozellikler)) {
        if (deger === undefined || deger === null || deger === false) continue;
        if (ad === "className") dugum.className = deger;
        else if (ad === "dataset") Object.assign(dugum.dataset, deger);
        else if (ad in dugum && typeof deger !== "string") dugum[ad] = deger;
        else dugum.setAttribute(ad, deger === true ? "" : deger);
      }
    }
    for (const cocuk of cocuklar) {
      if (cocuk === null || cocuk === undefined || cocuk === false) continue;
      dugum.append(cocuk instanceof Node ? cocuk : document.createTextNode(String(cocuk)));
    }
    return dugum;
  }

  function svgEl(etiket, ozellikler) {
    const dugum = document.createElementNS("http://www.w3.org/2000/svg", etiket);
    for (const [ad, deger] of Object.entries(ozellikler || {})) dugum.setAttribute(ad, deger);
    return dugum;
  }

  /* ---------- localStorage (hata verirse sessizce devam et) ---------- */
  function oku(anahtar, varsayilan) {
    try {
      const ham = localStorage.getItem(anahtar);
      return ham === null ? varsayilan : JSON.parse(ham);
    } catch (hata) {
      return varsayilan;
    }
  }
  function yaz(anahtar, deger) {
    try {
      localStorage.setItem(anahtar, JSON.stringify(deger));
    } catch (hata) {
      /* gizli sekme vb. durumlarda depolama kapalı olabilir */
    }
  }

  /* ---------- Yüzyıl yardımcıları ---------- */
  const ROMA = { 11: "XI", 12: "XII", 13: "XIII", 14: "XIV", 15: "XV", 16: "XVI", 17: "XVII", 18: "XVIII", 19: "XIX", 20: "XX" };
  const yuzyilAdi = (no) => `${ROMA[no]}. Yüzyıl`;

  /* ---------- Veri yükleme (data.json) ---------- */
  let veriSozu = null;
  function veriyiYukle() {
    if (!veriSozu) {
      veriSozu = (async () => {
        try {
          const yanit = await fetch("data/data.json");
          if (!yanit.ok) throw new Error(`data.json okunamadı (HTTP ${yanit.status})`);
          return await yanit.json();
        } catch (hata) {
          // index.html dosyaya çift tıklanarak açıldıysa (file://) fetch çalışmaz:
          // data/data.js içindeki yedek kopyayı kullan
          if (window.ATLAS_VERI) return window.ATLAS_VERI;
          throw hata;
        }
      })();
      veriSozu.catch(() => { veriSozu = null; }); // hata olursa tekrar denenebilsin
    }
    return veriSozu;
  }

  /* ---------- Görseller: Wikipedia API (anahtarsız) ----------
     Her eserin data.json'da bir Wikipedia başlığı (wiki) var.
     Bir eserin özel bir Commons dosyası (dosya) varsa doğrudan o kullanılır. */
  async function gorselleriGetir(eserler) {
    const onbellek = oku(ANAHTAR.gorselOnbellek, {});
    const sonuc = {};
    const sorulacak = [];

    for (const eser of eserler) {
      if (eser.gorsel) {
        sonuc[eser.id] = eser.gorsel; // görseli zaten belli olan eser (ör. Met Müzesi'nden)
      } else if (!eser.wiki) {
        continue;
      } else if (eser.dosya) {
        sonuc[eser.id] = COMMONS_DOSYA + encodeURIComponent(eser.dosya) + "?width=640";
      } else if (onbellek[eser.wiki]) {
        sonuc[eser.id] = onbellek[eser.wiki];
      } else if (!sorulacak.includes(eser.wiki)) {
        sorulacak.push(eser.wiki);
      }
    }

    // API bir istekte en fazla 50 başlık kabul ediyor → 40'lık gruplar
    for (let i = 0; i < sorulacak.length; i += 40) {
      const grup = sorulacak.slice(i, i + 40);
      const adres = `${WIKI_API}?action=query&format=json&formatversion=2&origin=*&redirects=1` +
        `&prop=pageimages&piprop=thumbnail&pithumbsize=640&titles=${encodeURIComponent(grup.join("|"))}`;
      const yanit = await fetch(adres);
      if (!yanit.ok) throw new Error(`Wikipedia yanıt vermedi (HTTP ${yanit.status})`);
      const veri = await yanit.json();

      // İstenen başlık → API'nin döndürdüğü son başlık (normalleştirme + yönlendirme)
      const esle = {};
      for (const n of veri.query.normalized || []) esle[n.from] = n.to;
      const yonlendir = {};
      for (const r of veri.query.redirects || []) yonlendir[r.from] = r.to;
      const sayfalar = {};
      for (const s of veri.query.pages || []) sayfalar[s.title] = s;

      for (const baslik of grup) {
        let son = esle[baslik] || baslik;
        son = yonlendir[son] || son;
        const sayfa = sayfalar[son];
        if (sayfa && sayfa.thumbnail) onbellek[baslik] = sayfa.thumbnail.source;
      }
    }

    for (const eser of eserler) {
      if (!sonuc[eser.id] && onbellek[eser.wiki]) sonuc[eser.id] = onbellek[eser.wiki];
    }
    yaz(ANAHTAR.gorselOnbellek, onbellek);
    return sonuc;
  }

  /* ---------- Eser açıklaması: Vikipedi özeti ----------
     Önce İngilizce Vikipedi'de sayfanın Türkçe karşılığı (langlinks) aranır.
     Türkçe sayfa varsa onun giriş paragrafı, yoksa İngilizcesi getirilir. */
  async function aciklamaGetir(wikiBasligi) {
    const onbellek = oku(ANAHTAR.aciklamaOnbellek, {});
    if (onbellek[wikiBasligi]) return onbellek[wikiBasligi];

    const ortak = "action=query&format=json&formatversion=2&origin=*&redirects=1" +
      "&exintro=1&explaintext=1&exsentences=4";
    const enAdres = `${WIKI_API}?${ortak}&prop=extracts|langlinks&lllang=tr&titles=${encodeURIComponent(wikiBasligi)}`;
    const enYanit = await fetch(enAdres);
    if (!enYanit.ok) throw new Error(`Vikipedi yanıt vermedi (HTTP ${enYanit.status})`);
    const enSayfa = (await enYanit.json()).query.pages[0];

    let sonuc = null;
    const trBaslik = enSayfa.langlinks && enSayfa.langlinks[0] && enSayfa.langlinks[0].title;
    if (trBaslik) {
      const trYanit = await fetch(`https://tr.wikipedia.org/w/api.php?${ortak}&prop=extracts&titles=${encodeURIComponent(trBaslik)}`);
      if (trYanit.ok) {
        const trSayfa = (await trYanit.json()).query.pages[0];
        if (trSayfa && trSayfa.extract) {
          sonuc = { baslik: trSayfa.title, metin: trSayfa.extract, dil: "tr",
            adres: "https://tr.wikipedia.org/wiki/" + encodeURIComponent(trSayfa.title.replace(/ /g, "_")) };
        }
      }
    }
    if (!sonuc && enSayfa && enSayfa.extract) {
      sonuc = { baslik: enSayfa.title, metin: enSayfa.extract, dil: "en",
        adres: "https://en.wikipedia.org/wiki/" + encodeURIComponent(enSayfa.title.replace(/ /g, "_")) };
    }
    if (!sonuc) throw new Error("Bu eser için açıklama bulunamadı.");
    onbellek[wikiBasligi] = sonuc;
    yaz(ANAHTAR.aciklamaOnbellek, onbellek);
    return sonuc;
  }

  /* ---------- Favoriler (localStorage) ---------- */
  const favoriler = () => oku(ANAHTAR.favoriler, []);
  const favorideMi = (id) => favoriler().includes(id);
  function favoriDegistir(id) {
    const liste = favoriler();
    const yer = liste.indexOf(id);
    if (yer === -1) liste.push(id);
    else liste.splice(yer, 1);
    yaz(ANAHTAR.favoriler, liste);
    document.dispatchEvent(new CustomEvent("favoriler-degisti", { detail: { id } }));
    return yer === -1;
  }

  /* ---------- Durum mesajları (yükleniyor / hata / boş) ---------- */
  function durumGoster(kap, tur, mesaj, tekrarDene) {
    kap.replaceChildren();
    const kutu = el("div", { className: `durum durum--${tur}`, role: tur === "hata" ? "alert" : "status" });
    if (tur === "yukleniyor") kutu.append(el("span", { className: "mum", "aria-hidden": "true" }));
    kutu.append(el("p", null, mesaj));
    if (tekrarDene) {
      const dugme = el("button", { className: "dugme dugme--ikincil", type: "button" }, "Tekrar dene");
      dugme.addEventListener("click", tekrarDene);
      kutu.append(dugme);
    }
    kap.append(kutu);
  }

  /* ---------- Eser kartı ----------
     Üzerine gelince (hover / klavye odağı) ayrıntılar görünür,
     tıklayınca büyük görüntüleyici açılır. */
  function kartOlustur(eser, gorselAdresi, liste) {
    const kart = el("article", { className: "kart", dataset: { id: eser.id } });

    const cerceve = el("button", {
      className: "kart__cerceve", type: "button",
      "aria-label": `${eser.baslik} — büyük görüntüle`
    });
    const resim = el("img", {
      className: "kart__resim",
      alt: `${eser.ressam}, “${eser.baslik}” (${eser.yil})`,
      loading: "lazy", decoding: "async"
    });
    if (gorselAdresi) resim.src = gorselAdresi;
    else kart.classList.add("kart--gorselsiz");
    resim.addEventListener("error", () => kart.classList.add("kart--gorselsiz"));

    const ayrinti = el("div", { className: "kart__ayrinti" },
      el("p", { className: "kart__ayrinti-baslik" }, eser.baslik),
      el("dl", null,
        el("dt", null, "Akım"), el("dd", null, eser.uslup),
        el("dt", null, "Yer"), el("dd", null, eser.sehir),
        el("dt", null, "Dönem"), el("dd", null, yuzyilAdi(eser.yuzyil))
      ),
      el("span", { className: "kart__ipucu" }, "Büyütmek için tıkla")
    );
    cerceve.append(resim, el("span", { className: "kart__yedek", "aria-hidden": "true" }, "❦"), ayrinti);
    cerceve.addEventListener("click", () => lightboxAc(liste || [eser], eser.id));

    const favori = el("button", { className: "kart__favori", type: "button" });
    function favoriGuncelle() {
      const aktif = favorideMi(eser.id);
      favori.classList.toggle("aktif", aktif);
      favori.setAttribute("aria-pressed", String(aktif));
      favori.setAttribute("aria-label", aktif ? "Koleksiyondan çıkar" : "Koleksiyonuma ekle");
      favori.textContent = aktif ? "★" : "☆";
    }
    favoriGuncelle();
    favori.addEventListener("click", () => favoriDegistir(eser.id));
    document.addEventListener("favoriler-degisti", (olay) => {
      if (olay.detail.id === eser.id) favoriGuncelle();
    });

    const yazi = el("figcaption", { className: "kart__yazi" },
      el("h3", { className: "kart__baslik" }, eser.baslik),
      el("p", { className: "kart__ressam" }, eser.ressam),
      el("p", { className: "kart__yil" }, eser.yil),
      eser.kaynak === "met" ? el("span", { className: "kart__kaynak" }, "The Met") : null
    );

    kart.append(el("figure", null, cerceve, yazi), favori);
    return kart;
  }

  /* Bir eser listesini galeriye basar: önce yükleniyor, sonra kartlar. */
  async function galeriCiz(kap, eserler, bosMesaj) {
    if (!eserler.length) {
      durumGoster(kap, "bos", bosMesaj || "Burada henüz eser yok.");
      return;
    }
    durumGoster(kap, "yukleniyor", "Tablolar müze deposundan getiriliyor…");
    let gorseller = {};
    try {
      gorseller = await gorselleriGetir(eserler);
    } catch (hata) {
      // Görseller gelmese de bilgiler gösterilsin, kullanıcı yeniden deneyebilsin
      console.warn(hata);
    }
    kap.replaceChildren();
    const izgara = el("div", { className: "galeri" });
    const liste = eserler.map((e) => ({ ...e, gorsel: gorseller[e.id] }));
    liste.forEach((eser, i) => {
      const kart = kartOlustur(eser, eser.gorsel, liste);
      kart.style.setProperty("--sira", String(Math.min(i, 24))); // kartlar sırayla belirsin
      izgara.append(kart);
    });
    kap.append(izgara);
    if (!Object.keys(gorseller).length) {
      const uyari = el("p", { className: "not", role: "alert" },
        "Görseller şu an yüklenemedi (internet bağlantını kontrol et). Eser bilgileri yine de listelendi. ");
      const dugme = el("button", { className: "metin-dugme", type: "button" }, "Görselleri yeniden dene");
      dugme.addEventListener("click", () => galeriCiz(kap, eserler, bosMesaj));
      uyari.append(dugme);
      kap.prepend(uyari);
    }
  }

  /* ---------- Sekmeler (role="tablist") ----------
     secenekler: [{ deger, ad, sayi }]; secince(deger) çağrılır.
     Ok tuşlarıyla sekmeler arasında gezilebilir. */
  function sekmelerOlustur(kap, secenekler, secili, secince) {
    kap.replaceChildren();
    const dugmeler = secenekler.map((s) => {
      const dugme = el("button", {
        type: "button", role: "tab", className: "sekme",
        "aria-selected": String(s.deger === secili), tabIndex: s.deger === secili ? 0 : -1,
        dataset: { deger: s.deger }
      }, s.ad, s.sayi !== undefined ? el("span", { className: "sekme__sayi" }, String(s.sayi)) : null);
      dugme.addEventListener("click", () => sec(s.deger, true));
      kap.append(dugme);
      return dugme;
    });
    function sec(deger, odaklan) {
      for (const d of dugmeler) {
        const aktif = d.dataset.deger === deger;
        d.setAttribute("aria-selected", String(aktif));
        d.classList.toggle("aktif", aktif);
        d.tabIndex = aktif ? 0 : -1;
        if (aktif && odaklan) d.focus();
      }
      secince(deger);
    }
    kap.addEventListener("keydown", (olay) => {
      if (olay.key !== "ArrowRight" && olay.key !== "ArrowLeft") return;
      const sira = dugmeler.indexOf(document.activeElement);
      if (sira === -1) return;
      const yeni = (sira + (olay.key === "ArrowRight" ? 1 : -1) + dugmeler.length) % dugmeler.length;
      sec(dugmeler[yeni].dataset.deger, true);
    });
    dugmeler.forEach((d) => d.classList.toggle("aktif", d.dataset.deger === secili));
    return sec;
  }

  /* ---------- Büyük görüntüleyici (lightbox) ---------- */
  let lb = null;
  let lbListe = [];
  let lbSira = 0;
  let lbOncekiOdak = null;

  function lightboxKur() {
    if (lb) return;
    const resim = el("img", { className: "lightbox__resim", alt: "" });
    const baslik = el("h2", { className: "lightbox__baslik", id: "lightbox-baslik" });
    const ressam = el("p", { className: "lightbox__ressam" });
    const bilgi = el("dl", { className: "lightbox__bilgi" });
    const favori = el("button", { className: "dugme dugme--ikincil", type: "button" });
    const wiki = el("a", { className: "metin-dugme", target: "_blank", rel: "noopener" }, "Vikipedi'de devamını oku ↗");
    const aciklama = el("div", { className: "lightbox__aciklama", "aria-live": "polite" });
    const kapat = el("button", { className: "lightbox__kapat", type: "button", "aria-label": "Kapat" }, "×");
    const onceki = el("button", { className: "lightbox__ok lightbox__ok--sol", type: "button", "aria-label": "Önceki eser" }, "‹");
    const sonraki = el("button", { className: "lightbox__ok lightbox__ok--sag", type: "button", "aria-label": "Sonraki eser" }, "›");
    const sayac = el("p", { className: "lightbox__sayac" });

    const kutu = el("div", {
      className: "lightbox", role: "dialog", "aria-modal": "true",
      "aria-labelledby": "lightbox-baslik", hidden: true
    },
      el("div", { className: "lightbox__perde" }),
      el("div", { className: "lightbox__icerik" },
        kapat,
        el("div", { className: "lightbox__sahne" }, onceki, el("div", { className: "lightbox__cerceve" }, resim), sonraki),
        el("div", { className: "lightbox__yazi" }, baslik, ressam, bilgi, aciklama,
          el("div", { className: "lightbox__eylemler" }, favori, wiki), sayac)
      )
    );
    document.body.append(kutu);
    lb = { kutu, resim, baslik, ressam, bilgi, aciklama, favori, wiki, sayac, onceki, sonraki, kapat };

    kapat.addEventListener("click", lightboxKapat);
    kutu.querySelector(".lightbox__perde").addEventListener("click", lightboxKapat);
    onceki.addEventListener("click", () => lightboxGit(-1));
    sonraki.addEventListener("click", () => lightboxGit(1));
    favori.addEventListener("click", () => {
      favoriDegistir(lbListe[lbSira].id);
      lightboxDoldur();
    });
    document.addEventListener("keydown", (olay) => {
      if (lb.kutu.hidden) return;
      if (olay.key === "Escape") lightboxKapat();
      else if (olay.key === "ArrowLeft") lightboxGit(-1);
      else if (olay.key === "ArrowRight") lightboxGit(1);
    });
  }

  async function lightboxDoldur() {
    const eser = lbListe[lbSira];
    if (!eser.gorsel) {
      try {
        const g = await gorselleriGetir([eser]);
        eser.gorsel = g[eser.id];
      } catch (hata) { /* görselsiz devam */ }
    }
    lb.resim.src = eser.gorsel || "";
    lb.resim.alt = `${eser.ressam}, “${eser.baslik}”`;
    lb.resim.hidden = !eser.gorsel;
    lb.baslik.textContent = eser.baslik;
    lb.ressam.textContent = `${eser.ressam} · ${eser.yil}`;
    lb.bilgi.replaceChildren(
      el("dt", null, "Akım"), el("dd", null, `${eser.akim} (${eser.uslup})`),
      el("dt", null, "Yapıldığı yer"), el("dd", null, eser.sehir),
      el("dt", null, "Dönem"), el("dd", null, yuzyilAdi(eser.yuzyil))
    );
    const aktif = favorideMi(eser.id);
    lb.favori.textContent = aktif ? "★ Koleksiyonumda" : "☆ Koleksiyonuma ekle";
    lb.favori.setAttribute("aria-pressed", String(aktif));
    if (eser.kaynak === "met") {
      lb.wiki.href = eser.metAdres;
      lb.wiki.textContent = "Met Müzesi'nde gör ↗";
      metAciklamasiGoster(eser);
    } else {
      lb.wiki.href = "https://en.wikipedia.org/wiki/" + encodeURIComponent(eser.wiki.replace(/ /g, "_"));
      lb.wiki.textContent = "Vikipedi'de devamını oku ↗";
      aciklamaGoster(eser);
    }
    lb.sayac.textContent = lbListe.length > 1 ? `${lbSira + 1} / ${lbListe.length}` : "";
    lb.onceki.hidden = lb.sonraki.hidden = lbListe.length < 2;
  }

  /* Met eserlerinde açıklama müzenin kendi kayıtlarından oluşturulur */
  function metAciklamasiGoster(eser) {
    const b = eser.metBilgi || {};
    const satirlar = [
      ["Ressam", b.biyografi], ["Teknik", b.teknik], ["Boyut", b.boyut], ["Müzeye geliş", b.kredi]
    ].filter(([, deger]) => deger);
    const liste = el("dl", { className: "lightbox__met" });
    for (const [ad, deger] of satirlar) liste.append(el("dt", null, ad), el("dd", null, deger));
    lb.aciklama.replaceChildren(
      el("p", { className: "lightbox__aciklama-baslik" }, `The Met · ${b.bolum || "Koleksiyon"}`),
      satirlar.length ? liste : el("p", { className: "lightbox__aciklama-durum" }, "Müze kaydında ek bilgi yok.")
    );
  }

  async function aciklamaGoster(eser) {
    const kutu = lb.aciklama;
    kutu.replaceChildren(el("p", { className: "lightbox__aciklama-durum" }, "Açıklama Vikipedi'den getiriliyor…"));
    try {
      const a = await aciklamaGetir(eser.wiki);
      if (lbListe[lbSira] !== eser) return; // kullanıcı bu arada başka esere geçti
      kutu.replaceChildren(
        el("p", { className: "lightbox__aciklama-baslik" },
          `Vikipedi: ${a.baslik}`, a.dil === "en" ? el("span", null, " (İngilizce)") : null),
        el("p", { className: "lightbox__aciklama-metin" }, a.metin)
      );
      lb.wiki.href = a.adres;
    } catch (hata) {
      if (lbListe[lbSira] !== eser) return;
      const bulunamadi = /bulunamadı/.test(hata.message);
      kutu.replaceChildren(el("p", { className: "lightbox__aciklama-durum" },
        bulunamadi ? "Bu eser için Vikipedi'de bir açıklama bulunamadı." : "Açıklama şu an yüklenemedi."));
    }
  }

  function lightboxAc(liste, id) {
    lightboxKur();
    lbListe = liste;
    lbSira = Math.max(0, liste.findIndex((e) => e.id === id));
    lbOncekiOdak = document.activeElement;
    lb.kutu.hidden = false;
    document.body.classList.add("kilitli");
    lightboxDoldur();
    lb.kapat.focus();
  }
  function lightboxGit(yon) {
    lbSira = (lbSira + yon + lbListe.length) % lbListe.length;
    lightboxDoldur();
  }
  function lightboxKapat() {
    lb.kutu.hidden = true;
    document.body.classList.remove("kilitli");
    if (lbOncekiOdak) lbOncekiOdak.focus();
  }

  /* ---------- Tema (koyu: mum ışığı / açık: parşömen) ---------- */
  function temaUygula(tema) {
    document.documentElement.dataset.tema = tema;
    const dugme = document.querySelector(".tema-dugme");
    if (dugme) {
      const koyu = tema === "koyu";
      dugme.setAttribute("aria-pressed", String(koyu));
      dugme.setAttribute("aria-label", koyu ? "Gündüz temasına geç" : "Gece temasına geç");
      dugme.querySelector(".tema-dugme__ikon").textContent = koyu ? "☾" : "☀";
    }
  }

  /* ---------- Başlık: menü, tema, arama ---------- */
  function basligiKur() {
    // Tema: varsayılan koyu (gece, mum ışığı)
    temaUygula(oku(ANAHTAR.tema, "koyu"));
    const temaDugme = document.querySelector(".tema-dugme");
    if (temaDugme) {
      temaDugme.addEventListener("click", () => {
        const yeni = document.documentElement.dataset.tema === "koyu" ? "acik" : "koyu";
        yaz(ANAHTAR.tema, yeni);
        temaUygula(yeni);
      });
    }

    // Mobil menü
    const menuDugme = document.querySelector(".menu-dugme");
    const menu = document.getElementById("ana-menu");
    if (menuDugme && menu) {
      menuDugme.addEventListener("click", () => {
        const acik = menu.classList.toggle("acik");
        menuDugme.setAttribute("aria-expanded", String(acik));
        menuDugme.setAttribute("aria-label", acik ? "Menüyü kapat" : "Menüyü aç");
      });
      menu.addEventListener("click", (olay) => {
        if (olay.target.closest("a")) {
          menu.classList.remove("acik");
          menuDugme.setAttribute("aria-expanded", "false");
        }
      });
    }

    // Arama (eser adı veya ressam)
    const kutu = document.getElementById("site-arama");
    const sonucKutusu = document.getElementById("arama-sonuclari");
    if (!kutu || !sonucKutusu) return;
    kutu.addEventListener("input", async () => {
      const sorgu = kucult(kutu.value.trim());
      sonucKutusu.replaceChildren();
      if (sorgu.length < 2) { sonucKutusu.hidden = true; return; }
      let veri;
      try { veri = await veriyiYukle(); } catch (hata) {
        sonucKutusu.append(el("li", { className: "arama__bos" }, "Veri yüklenemedi."));
        sonucKutusu.hidden = false;
        return;
      }
      const bulunan = veri.eserler.filter((e) =>
        kucult(e.baslik).includes(sorgu) || kucult(e.ressam).includes(sorgu)).slice(0, 8);
      if (!bulunan.length) {
        sonucKutusu.append(el("li", { className: "arama__bos" }, "Sonuç bulunamadı."));
      }
      for (const eser of bulunan) {
        const dugme = el("button", { type: "button", className: "arama__sonuc" },
          el("span", { className: "arama__baslik" }, eser.baslik),
          el("span", { className: "arama__alt" }, `${eser.ressam} · ${eser.yil}`));
        dugme.addEventListener("click", () => {
          sonucKutusu.hidden = true;
          kutu.value = "";
          lightboxAc(bulunan, eser.id);
        });
        sonucKutusu.append(el("li", null, dugme));
      }
      sonucKutusu.hidden = false;
    });
    kutu.addEventListener("keydown", (olay) => {
      if (olay.key === "Escape") { sonucKutusu.hidden = true; kutu.blur(); }
    });
    document.addEventListener("click", (olay) => {
      if (!olay.target.closest(".arama")) sonucKutusu.hidden = true;
    });
  }

  /* Türkçe büyük/küçük harf ve aksan duyarsız karşılaştırma için */
  function kucult(metin) {
    return metin.toLocaleLowerCase("tr").normalize("NFD").replace(/[̀-ͯ]/g, "");
  }

  /* ==========================================================
     Harita ve coğrafya
     ========================================================== */
  const haritaOnbellek = {};
  function haritayiYukle(yil) {
    if (!haritaOnbellek[yil]) {
      haritaOnbellek[yil] = (async () => {
        const yanit = await fetch(`${HARITA_ADRESI}${yil}.geojson`);
        if (!yanit.ok) throw new Error(`Harita indirilemedi (HTTP ${yanit.status})`);
        return yanit.json();
      })();
      haritaOnbellek[yil].catch(() => { delete haritaOnbellek[yil]; });
    }
    return haritaOnbellek[yil];
  }

  // Eşdikdörtgen (equirectangular) izdüşüm: boylam/enlem → SVG koordinatı
  const HARITA_GENISLIK = 1000;
  const HARITA_YUKSEKLIK = 500;
  const izdus = (boylam, enlem) => [
    ((boylam + 180) / 360) * HARITA_GENISLIK,
    ((90 - enlem) / 180) * HARITA_YUKSEKLIK
  ];

  // GeoJSON MultiPolygon → SVG path "d" metni (yuvarlanmış, tekrarlar atılmış)
  function yolMetni(geometri) {
    const parcalar = [];
    const cokgenler = geometri.type === "Polygon" ? [geometri.coordinates] : geometri.coordinates;
    for (const cokgen of cokgenler) {
      for (const halka of cokgen) {
        let onceki = "";
        let parca = "";
        let sayi = 0;
        for (const [boylam, enlem] of halka) {
          const [x, y] = izdus(boylam, enlem);
          const nokta = `${x.toFixed(1)} ${y.toFixed(1)}`;
          if (nokta === onceki) continue;
          parca += (sayi === 0 ? "M" : "L") + nokta;
          onceki = nokta;
          sayi++;
        }
        if (sayi > 2) parcalar.push(parca + "Z");
      }
    }
    return parcalar.join("");
  }

  // Nokta çokgenin içinde mi? (ışın atma yöntemi)
  function halkaIcinde(x, y, halka) {
    let icinde = false;
    for (let i = 0, j = halka.length - 1; i < halka.length; j = i++) {
      const [xi, yi] = halka[i];
      const [xj, yj] = halka[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) icinde = !icinde;
    }
    return icinde;
  }
  function cokgenIcinde(x, y, cokgen) {
    if (!halkaIcinde(x, y, cokgen[0])) return false;
    for (let k = 1; k < cokgen.length; k++) if (halkaIcinde(x, y, cokgen[k])) return false;
    return true;
  }
  function devletiBulTam(ozellikler, boylam, enlem) {
    for (const ozellik of ozellikler) {
      const ad = ozellik.properties && ozellik.properties.NAME;
      if (!ad || !ozellik.geometry) continue;
      const cokgenler = ozellik.geometry.type === "Polygon" ? [ozellik.geometry.coordinates] : ozellik.geometry.coordinates;
      for (const cokgen of cokgenler) if (cokgenIcinde(boylam, enlem, cokgen)) return ad;
    }
    return null;
  }
  // Kıyı şehirleri kaba sınırların biraz dışında kalabilir → çevresine de bak
  function devletiBul(ozellikler, enlem, boylam) {
    const tam = devletiBulTam(ozellikler, boylam, enlem);
    if (tam) return tam;
    const yonler = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
    for (const uzaklik of [0.3, 0.6, 1, 1.5]) {
      for (const [dx, dy] of yonler) {
        const ad = devletiBulTam(ozellikler, boylam + dx * uzaklik, enlem + dy * uzaklik);
        if (ad) return ad;
      }
    }
    return null;
  }

  /* Haritanın altına gerçek uydu/arazi görüntüsünü ve gece örtüsünü ekler.
     Görsel yüklenemezse "arazisiz" sınıfı eklenir ve CSS düz renkli haritaya döner. */
  function araziKatmaniEkle(svg, kap) {
    const tanimlar = svg.querySelector("defs") || svg.appendChild(svgEl("defs"));
    // Gölgelendirme: kıyılara ve dağlara hafif kabartma hissi veren ışık süzgeci
    if (!tanimlar.querySelector("#kabartma")) {
      const suzgec = svgEl("filter", { id: "kabartma", x: "-5%", y: "-5%", width: "110%", height: "110%" });
      suzgec.append(
        svgEl("feGaussianBlur", { in: "SourceAlpha", stdDeviation: "1.2", result: "bulanik" }),
        svgEl("feOffset", { in: "bulanik", dx: "0.6", dy: "0.9", result: "golge" }),
        svgEl("feComponentTransfer", { in: "golge", result: "yumusak" }),
        svgEl("feMerge")
      );
      suzgec.querySelector("feComponentTransfer").append(svgEl("feFuncA", { type: "linear", slope: "0.55" }));
      suzgec.querySelector("feMerge").append(svgEl("feMergeNode", { in: "yumusak" }), svgEl("feMergeNode", { in: "SourceGraphic" }));
      tanimlar.append(suzgec);
    }
    const resim = svgEl("image", {
      class: "arazi", href: ARAZI_GORSELI, x: 0, y: 0, width: HARITA_GENISLIK, height: HARITA_YUKSEKLIK,
      preserveAspectRatio: "none"
    });
    resim.addEventListener("load", () => kap.classList.remove("arazisiz"));
    resim.addEventListener("error", () => kap.classList.add("arazisiz"));
    kap.classList.add("arazisiz"); // yüklenene kadar düz renkli görünüm
    const gece = svgEl("rect", { class: "gece-ortusu", x: -2000, y: -1000, width: 5000, height: 2500 });
    const ay = svgEl("rect", { class: "ay-isigi", x: -2000, y: -1000, width: 5000, height: 2500 });
    return [resim, gece, ay];
  }

  /* Bir yüzyılın eserlerini o yüzyılın haritasındaki devletlere dağıtır.
     Dönüş: { "Venice": [eser, eser], ... } */
  function eserleriDevletlereAyir(geojson, eserler) {
    const sonuc = {};
    for (const eser of eserler) {
      const ad = devletiBul(geojson.features, eser.konum[0], eser.konum[1]) || "Bilinmeyen topraklar";
      (sonuc[ad] = sonuc[ad] || []).push(eser);
    }
    return sonuc;
  }

  /* Veri setindeki İngilizce devlet adlarının Türkçesi (yoksa özgün ad kalır) */
  const DEVLET_ADLARI = {
    "Song Empire": "Song İmparatorluğu", "Duchy of Swabia": "Svabya Dükalığı",
    "Holy Roman Empire": "Kutsal Roma İmparatorluğu", "Kingdom of France": "Fransa Krallığı",
    "France": "Fransa", "England": "İngiltere", "Duchy of Benevento": "Benevento Dükalığı",
    "Byzantine Empire": "Bizans İmparatorluğu", "Kyivan Rus": "Kiev Rus Devleti",
    "Imperial Japan (Fujiwara)": "Japonya (Fujiwara Dönemi)", "Seljuk Empire": "Büyük Selçuklu Devleti",
    "Ilkhanate": "İlhanlı Devleti", "Great Khanate": "Büyük Han Ulusu (Yuan)",
    "Shogun Japan (Kamakura)": "Japonya (Kamakura Şogunluğu)", "English territory": "İngiliz Toprakları",
    "Castile": "Kastilya Krallığı", "Papal States": "Papalık Devleti",
    "Grand Duchy of Moscow": "Moskova Büyük Knezliği", "Ottoman Empire": "Osmanlı İmparatorluğu",
    "Florence": "Floransa Cumhuriyeti", "Venice": "Venedik Cumhuriyeti",
    "England and Ireland": "İngiltere ve İrlanda", "Habsburg Netherlands": "Habsburg Hollandası",
    "Spain": "İspanya", "Milan": "Milano Dükalığı", "Mughal Empire": "Babür İmparatorluğu",
    "Tuscany": "Toskana Büyük Dükalığı", "Dutch Republic": "Hollanda Cumhuriyeti",
    "Luxembourg": "Lüksemburg", "Tokugawa shogunate": "Tokugawa Şogunluğu",
    "Safavid Empire": "Safevi İmparatorluğu", "United Kingdom": "Büyük Britanya Krallığı",
    "Germany": "Almanya", "United Kingdom of Great Britain and Ireland": "Büyük Britanya ve İrlanda Birleşik Krallığı",
    "Imperial Japan": "Japon İmparatorluğu", "Russian Empire": "Rus İmparatorluğu",
    "Sweden–Norway": "İsveç-Norveç", "Austria": "Avusturya", "USSR": "Sovyetler Birliği",
    "Italy": "İtalya", "Sweden": "İsveç", "Canada": "Kanada", "British Raj": "Britanya Hindistanı",
    "Turkey": "Türkiye", "Portugal": "Portekiz", "Poland": "Polonya", "Hungary": "Macaristan",
    "Scotland": "İskoçya", "Denmark-Norway": "Danimarka-Norveç", "Ming Empire": "Ming İmparatorluğu",
    "Ming Chinese Empire": "Ming İmparatorluğu", "Qing Empire": "Qing İmparatorluğu",
    "Manchu Empire": "Mançu (Qing) İmparatorluğu", "Golden Horde": "Altın Orda",
    "Timurid Empire": "Timurlu Devleti", "Mamluke Sultanate": "Memlük Sultanlığı",
    "Abbasid Caliphate": "Abbasi Halifeliği", "Fatimid Caliphate": "Fatımi Halifeliği",
    "Mongol Empire": "Moğol İmparatorluğu", "Delhi Sultanate": "Delhi Sultanlığı",
    "Egypt": "Mısır", "Persia": "İran", "China": "Çin", "Japan": "Japonya", "Korea": "Kore",
    "United States": "Amerika Birleşik Devletleri", "United States of America": "Amerika Birleşik Devletleri",
    "Mexico": "Meksika", "Brazil": "Brezilya", "Austria Hungary": "Avusturya-Macaristan",
    "Austria-Hungary": "Avusturya-Macaristan", "Russia": "Rusya", "Morocco": "Fas",
    "Kingdom of Sicily": "Sicilya Krallığı", "Naples": "Napoli Krallığı", "Denmark": "Danimarka",
    "Norway": "Norveç", "Netherlands": "Hollanda", "Belgium": "Belçika", "Switzerland": "İsviçre",
    "Greece": "Yunanistan", "Seljuk Caliphate": "Büyük Selçuklu Devleti", "Serbia": "Sırbistan",
    "Sultanate of Rum": "Anadolu Selçuklu Devleti", "Rum Sultanate": "Anadolu Selçuklu Devleti",
    "Kingdom of England": "İngiltere Krallığı", "Kingdom of Hungary": "Macaristan Krallığı",
    "Kingdom of Poland": "Polonya Krallığı", "Kingdom of Aragon": "Aragon Krallığı", "Aragon": "Aragon Krallığı",
    "Novgorod": "Novgorod Cumhuriyeti", "Vladimir-Suzdal": "Vladimir-Suzdal Knezliği",
    "Georgia": "Gürcistan", "Kingdom of Georgia": "Gürcistan Krallığı", "Goryeo": "Goryeo (Kore)", "Joseon": "Joseon (Kore)",
    "Korea": "Kore", "New Spain": "Yeni İspanya", 
    "Timurid Emirates": "Timurlu Devleti", "Ak Koyunlu": "Akkoyunlu Devleti", "Uyghur Khaganate": "Uygur Kağanlığı",
    "Kara-Khanid Khanate": "Karahanlı Devleti", "Qocho": "Koço Uygur Devleti", "Ghurid Empire": "Gurlu Devleti",
    "Bengal": "Bengal", "Pala Empire": "Pala İmparatorluğu", "Delhi": "Delhi Sultanlığı", "Gujarat": "Gucerat Sultanlığı", "Iran": "İran", "India": "Hindistan", "Bilinmeyen topraklar": "Bilinmeyen topraklar"
  };
  const devletAdi = (ad) => DEVLET_ADLARI[ad] || ad;

  /* ---------- Sayfa açılışında ---------- */
  document.addEventListener("DOMContentLoaded", basligiKur);

  return {
    el, svgEl, oku, yaz, kucult, yuzyilAdi, ROMA,
    veriyiYukle, gorselleriGetir, aciklamaGetir, durumGoster, kartOlustur, galeriCiz, sekmelerOlustur,
    favoriler, favorideMi, favoriDegistir, lightboxAc,
    haritayiYukle, yolMetni, izdus, HARITA_GENISLIK, HARITA_YUKSEKLIK, araziKatmaniEkle,
    devletiBul, eserleriDevletlereAyir, devletAdi
  };
})();
