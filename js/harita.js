/* ==========================================================
   harita.js — Ana sayfa: yüzyıla göre değişen tarihî dünya haritası
   - Zaman çizelgesi (input range) ile yüzyıl seçilir
   - Harita GeoJSON olarak fetch ile indirilir, SVG'ye kütüphanesiz çizilir
   - Devletin üzerine gelince adı görünür, tıklayınca ulke.html açılır
   ========================================================== */
(function () {
  "use strict";
  const { el, svgEl } = Atlas;

  const kaydirici = document.getElementById("yuzyil-kaydirici");
  const etiketler = document.getElementById("yuzyil-etiketleri");
  const yuzyilYazi = document.getElementById("yuzyil-yazi");
  const haritaYiliYazi = document.getElementById("harita-yili");
  const haritaKabi = document.getElementById("harita");
  const ipucu = document.getElementById("harita-ipucu");
  const devletlerKabi = document.getElementById("devletler");
  const sasirtDugme = document.getElementById("sasirt-dugme");

  const SON_YUZYIL = "atlas-son-yuzyil";
  const DUNYA = { x: 0, y: 14, w: 1000, h: 403 };
  const AVRUPA = { x: 418, y: 50, w: 256, h: 103 };

  let veri = null;
  let svg = null;
  let katman = null;     // devlet yollarının grubu
  let mumKatmani = null; // eser noktalarının grubu
  let gorunum = { ...DUNYA };
  let aktifYuzyil = 15;
  let dagilim = {};      // { devletAdı: [eser, ...] }
  let cizimSirasi = 0;   // hızlı kaydırmada eski isteklerin sonucunu yok saymak için

  /* ---------- Başlangıç ---------- */
  async function basla() {
    const adresYuzyili = Number(new URLSearchParams(location.search).get("yy"));
    const kayitli = Atlas.oku(SON_YUZYIL, 15);
    aktifYuzyil = adresYuzyili >= 11 && adresYuzyili <= 20 ? adresYuzyili : kayitli;
    kaydirici.value = aktifYuzyil;
    ilerlemeyiGuncelle();

    etiketleriOlustur();
    svgOlustur();
    olaylariBagla();

    try {
      veri = await Atlas.veriyiYukle();
    } catch (hata) {
      Atlas.durumGoster(devletlerKabi, "hata", "Eser verisi (data.json) yüklenemedi. Siteyi bir sunucu üzerinden (ör. Live Server) açtığından emin ol.", basla);
      return;
    }
    yuzyiliCiz(aktifYuzyil);
  }

  /* Başlıktaki yüzyıl adı kayarak değişsin */
  function basligiDegistir(bilgi) {
    if (yuzyilYazi.textContent === bilgi.ad) return;
    yuzyilYazi.classList.remove("degisiyor");
    void yuzyilYazi.offsetWidth;
    yuzyilYazi.textContent = bilgi.ad;
    haritaYiliYazi.textContent = `· ${bilgi.haritaYili} haritası`;
    yuzyilYazi.classList.add("degisiyor");
  }

  function etiketleriIsaretle(no) {
    etiketler.querySelectorAll(".zaman-etiketi").forEach((d) => d.classList.toggle("aktif", Number(d.dataset.no) === no));
  }

  /* ---------- Yumuşak zaman çizelgesi ----------
     Kaydırıcı 0,01 adımla akıcı hareket eder; bırakınca en yakın yüzyıla
     kayarak oturur. Harita yalnızca en yakın yüzyıl değişince yeniden çizilir. */
  let kaydirmaAnimasyonu = null;
  let cizimZamanlayici = null;

  function ilerlemeyiGuncelle() {
    const oran = (Number(kaydirici.value) - 11) / 9;
    kaydirici.style.setProperty("--ilerleme", `${(oran * 100).toFixed(2)}%`);
  }

  function enYakinaGore(yumusak) {
    const no = Math.round(Number(kaydirici.value));
    etiketleriIsaretle(no);
    clearTimeout(cizimZamanlayici);
    if (no !== aktifYuzyil && veri) {
      // Sürüklerken her geçişte değil, kısa bir duraksamada çiz
      cizimZamanlayici = setTimeout(() => yuzyiliCiz(no), yumusak ? 90 : 0);
    }
  }

  function kaydiriciyiGotur(hedef) {
    cancelAnimationFrame(kaydirmaAnimasyonu);
    const baslangic = Number(kaydirici.value);
    const fark = hedef - baslangic;
    const sure = Math.min(650, 180 + Math.abs(fark) * 90);
    const t0 = performance.now();
    const azalan = (t) => 1 - Math.pow(1 - t, 3); // ease-out
    function adim(simdi) {
      const t = Math.min(1, (simdi - t0) / sure);
      kaydirici.value = baslangic + fark * azalan(t);
      ilerlemeyiGuncelle();
      enYakinaGore(true);
      if (t < 1) kaydirmaAnimasyonu = requestAnimationFrame(adim);
      else { kaydirici.value = hedef; ilerlemeyiGuncelle(); enYakinaGore(false); }
    }
    kaydirmaAnimasyonu = requestAnimationFrame(adim);
  }

  function etiketleriOlustur() {
    etiketler.replaceChildren();
    for (let no = 11; no <= 20; no++) {
      const dugme = el("button", { type: "button", className: "zaman-etiketi", dataset: { no: String(no) }, tabIndex: -1 }, Atlas.ROMA[no]);
      dugme.addEventListener("click", () => {
        kaydiriciyiGotur(no);
      });
      etiketler.append(el("li", null, dugme));
    }
  }

  /* ---------- SVG iskeleti ---------- */
  function svgOlustur() {
    svg = svgEl("svg", {
      viewBox: `${DUNYA.x} ${DUNYA.y} ${DUNYA.w} ${DUNYA.h}`,
      role: "img",
      "aria-label": "Seçilen yüzyılın tarihî dünya haritası",
      preserveAspectRatio: "xMidYMid meet"
    });
    const tanimlar = svgEl("defs");
    const parilti = svgEl("radialGradient", { id: "mum-parlak" });
    parilti.append(
      svgEl("stop", { offset: "0%", style: "stop-color: var(--mum-ic)" }),
      svgEl("stop", { offset: "45%", style: "stop-color: var(--mum); stop-opacity: 0.85" }),
      svgEl("stop", { offset: "100%", style: "stop-color: var(--mum); stop-opacity: 0" })
    );
    tanimlar.append(parilti);
    svg.append(tanimlar);

    svg.append(svgEl("rect", { class: "deniz", x: -2000, y: -1000, width: 5000, height: 2500 }));
    svg.append(...Atlas.araziKatmaniEkle(svg, haritaKabi));

    // Enlem-boylam çizgileri (eski atlas havası)
    const izgara = svgEl("g", { class: "izgara" });
    for (let boylam = -150; boylam <= 150; boylam += 30) {
      const [x] = Atlas.izdus(boylam, 0);
      izgara.append(svgEl("line", { x1: x, y1: 0, x2: x, y2: 500 }));
    }
    for (let enlem = -60; enlem <= 75; enlem += 15) {
      const [, y] = Atlas.izdus(0, enlem);
      izgara.append(svgEl("line", { x1: 0, y1: y, x2: 1000, y2: y }));
    }
    svg.append(izgara);

    katman = svgEl("g", { class: "devletler" });
    mumKatmani = svgEl("g", { class: "mumlar" });
    svg.append(katman, mumKatmani);
    haritaKabi.append(svg);
  }

  /* ---------- Bir yüzyılı çiz ---------- */
  async function yuzyiliCiz(no) {
    const sira = ++cizimSirasi;
    aktifYuzyil = no;
    Atlas.yaz(SON_YUZYIL, no);
    const bilgi = veri.yuzyillar.find((y) => y.no === no);
    basligiDegistir(bilgi);
    etiketleriIsaretle(no);
    kaydirici.setAttribute("aria-valuetext", bilgi.ad);

    // Harita önbellekte değilse ve yükleme uzarsa "yükleniyor" katmanını göster
    const yuklemeZamanlayici = setTimeout(() => haritaKabi.classList.add("yukleniyor"), 250);
    haritaDurumu(null);
    // Eski yüzyıl yavaşça solsun (yeni harita hazırlanırken)
    const solma = new Promise((coz) => {
      if (!katman.childElementCount) return coz();
      haritaKabi.classList.add("geciyor");
      setTimeout(coz, 280);
    });
    let geojson;
    try {
      [geojson] = await Promise.all([Atlas.haritayiYukle(bilgi.haritaYili), solma]);
    } catch (hata) {
      clearTimeout(yuklemeZamanlayici);
      if (sira !== cizimSirasi) return;
      haritaKabi.classList.remove("yukleniyor", "geciyor");
      haritaDurumu("Harita parşömeni getirilemedi. İnternet bağlantını kontrol edip tekrar dene.", () => yuzyiliCiz(no));
      return;
    }
    clearTimeout(yuklemeZamanlayici);
    if (sira !== cizimSirasi) return; // kullanıcı bu arada başka yüzyıla geçti

    const eserler = veri.eserler.filter((e) => e.yuzyil === no);
    dagilim = Atlas.eserleriDevletlereAyir(geojson, eserler);

    // Devletleri çiz
    const parca = document.createDocumentFragment();
    for (const ozellik of geojson.features) {
      if (!ozellik.geometry) continue;
      const ad = ozellik.properties.NAME;
      const d = Atlas.yolMetni(ozellik.geometry);
      if (!d) continue;
      const yol = svgEl("path", { d, class: "devlet" });
      if (ad) {
        yol.dataset.ad = ad;
        if (dagilim[ad]) yol.classList.add("devlet--eserli");
      } else {
        yol.classList.add("devlet--adsiz");
      }
      parca.append(yol);
    }
    katman.replaceChildren(parca);

    // Eserlerin yapıldığı şehirlere eski atlaslardaki gibi mürekkep şehir işareti koy:
    // dış halka + ortada nokta (⊙); birden fazla eser varsa yanında küçük bir sayı
    mumKatmani.replaceChildren();
    const sehirler = {};
    for (const eser of eserler) {
      const anahtar = eser.konum.join(",");
      (sehirler[anahtar] = sehirler[anahtar] || []).push(eser);
    }
    const devletiOlan = {};
    for (const [ad, liste] of Object.entries(dagilim)) for (const e of liste) devletiOlan[e.id] = ad;
    // Kalabalık şehirler altta değil üstte dursun diye azdan çoğa sırala
    const gruplar = Object.values(sehirler).sort((a, b) => a.length - b.length);
    for (const grup of gruplar) {
      const [x, y] = Atlas.izdus(grup[0].konum[1], grup[0].konum[0]);
      const yaricap = 4 + Math.sqrt(grup.length) * 0.9; // ekran pikseli cinsinden
      const isaret = svgEl("g", { class: "sehir", tabindex: "-1" });
      isaret.dataset.x = x;
      isaret.dataset.y = y;
      isaret.dataset.sehir = grup[0].sehir;
      isaret.dataset.sayi = String(grup.length);
      isaret.dataset.devlet = devletiOlan[grup[0].id] || "";
      isaret.append(
        svgEl("circle", { class: "sehir__halka", r: yaricap }),
        svgEl("circle", { class: "sehir__nokta", r: 1.6 })
      );
      if (grup.length > 1) {
        const sayi = svgEl("text", { class: "sehir__sayi", x: yaricap + 1.5, y: -yaricap * 0.4 });
        sayi.textContent = String(grup.length);
        isaret.append(sayi);
      }
      mumKatmani.append(isaret);
    }
    mumlariOlcekle();
    haritaKabi.classList.remove("yukleniyor");
    // Yeni yüzyıl belirsin: önce sınırlar, ardından şehir işaretleri tek tek düşsün
    requestAnimationFrame(() => haritaKabi.classList.remove("geciyor"));
    mumKatmani.querySelectorAll(".sehir").forEach((g, i) => g.style.setProperty("--gecikme", `${Math.min(i, 40) * 18}ms`));
    mumKatmani.classList.remove("beliriyor");
    void mumKatmani.getBoundingClientRect(); // animasyonu yeniden başlatmak için
    mumKatmani.classList.add("beliriyor");
    devletListesiniCiz();
  }

  function haritaDurumu(mesaj, tekrar) {
    let kutu = haritaKabi.querySelector(".harita__durum");
    if (!mesaj) { if (kutu) kutu.remove(); return; }
    if (!kutu) { kutu = el("div", { className: "harita__durum" }); haritaKabi.append(kutu); }
    Atlas.durumGoster(kutu, "hata", mesaj, tekrar);
  }

  /* ---------- Devlet listesi (dokunmatik ve klavye için de erişilebilir) ---------- */
  function devletListesiniCiz() {
    const adlar = Object.keys(dagilim).sort((a, b) => dagilim[b].length - dagilim[a].length);
    if (!adlar.length) {
      Atlas.durumGoster(devletlerKabi, "bos", "Bu yüzyıl için henüz eser eklenmedi.");
      return;
    }
    const liste = el("ul", { className: "devlet-izgarasi" });
    for (const ad of adlar) {
      const bag = el("a", { className: "devlet-karti", href: ulkeAdresi(ad) },
        el("span", { className: "devlet-karti__ad" }, Atlas.devletAdi(ad)),
        el("span", { className: "devlet-karti__sayi" }, `${dagilim[ad].length} eser`),
        el("span", { className: "devlet-karti__ressamlar" },
          [...new Set(dagilim[ad].map((e) => e.ressam))].slice(0, 3).join(", "))
      );
      bag.addEventListener("mouseenter", () => devletiVurgula(ad, true));
      bag.addEventListener("mouseleave", () => devletiVurgula(ad, false));
      bag.addEventListener("focus", () => devletiVurgula(ad, true));
      bag.addEventListener("blur", () => devletiVurgula(ad, false));
      liste.append(el("li", null, bag));
    }
    devletlerKabi.replaceChildren(liste);
  }

  function devletiVurgula(ad, acik) {
    katman.querySelectorAll(".devlet").forEach((yol) => {
      if (yol.dataset.ad === ad) yol.classList.toggle("vurgulu", acik);
    });
  }

  const ulkeAdresi = (ad) => `ulke.html?yy=${aktifYuzyil}&devlet=${encodeURIComponent(ad)}`;

  /* ---------- Yakınlaştırma / gezinme ---------- */
  function gorunumUygula() {
    gorunum.w = Math.min(Math.max(gorunum.w, 40), 1000);
    gorunum.h = gorunum.w * (DUNYA.h / DUNYA.w);
    gorunum.x = Math.min(Math.max(gorunum.x, -gorunum.w * 0.3), 1000 - gorunum.w * 0.7);
    gorunum.y = Math.min(Math.max(gorunum.y, -gorunum.h * 0.3), 500 - gorunum.h * 0.7);
    svg.setAttribute("viewBox", `${gorunum.x} ${gorunum.y} ${gorunum.w} ${gorunum.h}`);
    mumlariOlcekle();
  }

  // Şehir işaretleri ekranda hep aynı boyutta kalsın: yakınlaştıkça haritaya göre küçülürler,
  // böylece birbirine giren şehirler ayrışır. Sayılar yalnızca yakınlaşınca görünür.
  function mumlariOlcekle() {
    // 1 harita birimi = kaç ekran pikseli? İşaretler piksel cinsinden çizildiği için tersini uygula
    const olcek = gorunum.w / Math.max(1, haritaKabi.clientWidth);
    mumKatmani.querySelectorAll(".sehir").forEach((g) => {
      g.setAttribute("transform", `translate(${g.dataset.x} ${g.dataset.y}) scale(${olcek})`);
    });
    svg.classList.toggle("yakin", gorunum.w < 450);
  }

  function svgNoktasi(istemciX, istemciY) {
    const nokta = svg.createSVGPoint();
    nokta.x = istemciX;
    nokta.y = istemciY;
    return nokta.matrixTransform(svg.getScreenCTM().inverse());
  }

  function yakinlas(carpan, merkez) {
    const m = merkez || { x: gorunum.x + gorunum.w / 2, y: gorunum.y + gorunum.h / 2 };
    const yeniG = Math.min(Math.max(gorunum.w * carpan, 40), 1000);
    const oran = yeniG / gorunum.w;
    gorunum.x = m.x - (m.x - gorunum.x) * oran;
    gorunum.y = m.y - (m.y - gorunum.y) * oran;
    gorunum.w = yeniG;
    gorunumUygula();
  }

  /* ---------- Olaylar ---------- */
  function olaylariBagla() {
    // 1) input: zaman çizelgesi
    kaydirici.addEventListener("input", () => {
      cancelAnimationFrame(kaydirmaAnimasyonu);
      ilerlemeyiGuncelle();
      enYakinaGore(true);
    });
    // Bırakınca en yakın yüzyıla kayarak otur
    kaydirici.addEventListener("change", () => kaydiriciyiGotur(Math.round(Number(kaydirici.value))));
    // Klavyede ok tuşları bir yüzyıl atlasın (0,01 adım klavye için çok küçük)
    kaydirici.addEventListener("keydown", (olay) => {
      const yon = { ArrowRight: 1, ArrowUp: 1, PageUp: 1, ArrowLeft: -1, ArrowDown: -1, PageDown: -1 }[olay.key];
      let hedef = null;
      if (yon) hedef = Math.min(20, Math.max(11, Math.round(Number(kaydirici.value)) + yon));
      else if (olay.key === "Home") hedef = 11;
      else if (olay.key === "End") hedef = 20;
      if (hedef === null) return;
      olay.preventDefault();
      kaydiriciyiGotur(hedef);
    });

    // 2) wheel: fareyle yakınlaştırma
    svg.addEventListener("wheel", (olay) => {
      olay.preventDefault();
      yakinlas(olay.deltaY > 0 ? 1.2 : 1 / 1.2, svgNoktasi(olay.clientX, olay.clientY));
    }, { passive: false });

    // 3) pointer: sürükleyerek gezinme
    let surukleme = null;
    svg.addEventListener("pointerdown", (olay) => {
      surukleme = { x: olay.clientX, y: olay.clientY, gx: gorunum.x, gy: gorunum.y, hareket: 0 };
    });
    svg.addEventListener("pointermove", (olay) => {
      if (surukleme && olay.buttons) {
        const olcek = 1 / svg.getScreenCTM().a;
        const dx = olay.clientX - surukleme.x;
        const dy = olay.clientY - surukleme.y;
        surukleme.hareket = Math.max(surukleme.hareket, Math.abs(dx) + Math.abs(dy));
        if (surukleme.hareket > 4) {
          svg.setPointerCapture(olay.pointerId);
          haritaKabi.classList.add("surukleniyor");
          gorunum.x = surukleme.gx - dx * olcek;
          gorunum.y = surukleme.gy - dy * olcek;
          gorunumUygula();
          ipucu.hidden = true;
          return;
        }
      }
      ipucuGoster(olay);
    });
    const birak = () => { haritaKabi.classList.remove("surukleniyor"); setTimeout(() => { surukleme = null; }, 0); };
    svg.addEventListener("pointerup", birak);
    svg.addEventListener("pointercancel", birak);
    svg.addEventListener("pointerleave", () => { ipucu.hidden = true; });
    window.addEventListener("resize", mumlariOlcekle);

    // 4) click: devlete tıklayınca ülke sayfasına git
    svg.addEventListener("click", (olay) => {
      if (surukleme && surukleme.hareket > 4) return; // sürükleme bir tıklama değildir
      const isaret = olay.target.closest(".sehir");
      if (isaret && isaret.dataset.devlet) { location.href = ulkeAdresi(isaret.dataset.devlet); return; }
      const yol = olay.target.closest(".devlet");
      if (yol && yol.dataset.ad) location.href = ulkeAdresi(yol.dataset.ad);
    });

    document.getElementById("yakinlas").addEventListener("click", () => yakinlas(1 / 1.5));
    document.getElementById("uzaklas").addEventListener("click", () => yakinlas(1.5));
    document.getElementById("avrupa").addEventListener("click", () => { gorunum = { ...AVRUPA }; gorunumUygula(); });
    document.getElementById("dunya").addEventListener("click", () => { gorunum = { ...DUNYA }; gorunumUygula(); });

    sasirtDugme.addEventListener("click", sasirt);
  }

  function ipucuGoster(olay) {
    const isaret = olay.target.closest && olay.target.closest(".sehir");
    if (isaret) {
      const devlet = isaret.dataset.devlet;
      ipucu.replaceChildren(
        el("strong", null, isaret.dataset.sehir),
        el("span", null, `${isaret.dataset.sayi} eser${devlet ? " · " + Atlas.devletAdi(devlet) : ""}`)
      );
      ipucuKonumla(olay);
      return;
    }
    const yol = olay.target.closest && olay.target.closest(".devlet");
    if (!yol || !yol.dataset.ad) { ipucu.hidden = true; return; }
    const ad = yol.dataset.ad;
    const sayi = dagilim[ad] ? dagilim[ad].length : 0;
    ipucu.replaceChildren(
      el("strong", null, Atlas.devletAdi(ad)),
      el("span", null, sayi ? `${sayi} eser · görmek için tıkla` : "Bu yüzyıl için eser yok")
    );
    ipucuKonumla(olay);
  }

  function ipucuKonumla(olay) {
    const kutu = haritaKabi.getBoundingClientRect();
    ipucu.style.left = `${olay.clientX - kutu.left + 14}px`;
    ipucu.style.top = `${olay.clientY - kutu.top + 14}px`;
    ipucu.hidden = false;
  }

  /* ---------- Şaşırt beni: rastgele bir yüzyıl ve eser ---------- */
  async function sasirt() {
    if (!veri) return;
    const eser = veri.eserler[Math.floor(Math.random() * veri.eserler.length)];
    cancelAnimationFrame(kaydirmaAnimasyonu);
    kaydiriciyiGotur(eser.yuzyil);
    clearTimeout(cizimZamanlayici);
    await yuzyiliCiz(eser.yuzyil);
    const devlet = Object.keys(dagilim).find((ad) => dagilim[ad].some((e) => e.id === eser.id));
    if (devlet) {
      devletiVurgula(devlet, true);
      setTimeout(() => devletiVurgula(devlet, false), 2500);
    }
    Atlas.lightboxAc([eser], eser.id);
  }

  basla();
})();
