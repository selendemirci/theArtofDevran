/* ==========================================================
   ulke.js — Seçilen yüzyılda bir devletin sayfası
   Adres örneği: ulke.html?yy=16&devlet=Venice
   ========================================================== */
(function () {
  "use strict";
  const { el, svgEl } = Atlas;

  const parametreler = new URLSearchParams(location.search);
  const yuzyil = Number(parametreler.get("yy"));
  const devlet = parametreler.get("devlet") || "";

  const baslik = document.getElementById("ulke-basligi");
  const ozgun = document.getElementById("ulke-ozgun");
  const ozet = document.getElementById("ulke-ozet");
  const yuzyilYazi = document.getElementById("ulke-yuzyil");
  const siluet = document.getElementById("ulke-silueti");
  const sekmeler = document.getElementById("ressam-sekmeleri");
  const galeri = document.getElementById("ulke-galeri");

  async function basla() {
    if (!(yuzyil >= 11 && yuzyil <= 20) || !devlet) {
      baslik.textContent = "Devlet bulunamadı";
      Atlas.durumGoster(galeri, "hata", "Adres eksik görünüyor. Haritaya dönüp bir devlet seç.");
      return;
    }

    const turkceAd = Atlas.devletAdi(devlet);
    document.title = `${turkceAd} · ${Atlas.yuzyilAdi(yuzyil)} — theArtofDevran`;
    baslik.textContent = turkceAd;
    if (turkceAd !== devlet) ozgun.textContent = devlet;
    yuzyilYazi.textContent = Atlas.yuzyilAdi(yuzyil);
    document.getElementById("kirinti-yuzyil").replaceChildren(
      el("a", { href: `index.html?yy=${yuzyil}` }, Atlas.yuzyilAdi(yuzyil)));
    document.getElementById("kirinti-devlet").textContent = turkceAd;
    document.getElementById("haritaya-don").href = `index.html?yy=${yuzyil}`;

    Atlas.durumGoster(galeri, "yukleniyor", "Dönemin haritası ve tuvaller hazırlanıyor…");
    Atlas.durumGoster(siluet, "yukleniyor", "Harita açılıyor…");

    let veri, geojson;
    try {
      veri = await Atlas.veriyiYukle();
      const bilgi = veri.yuzyillar.find((y) => y.no === yuzyil);
      geojson = await Atlas.haritayiYukle(bilgi.haritaYili);
    } catch (hata) {
      Atlas.durumGoster(galeri, "hata", "Veriler yüklenemedi. İnternet bağlantını kontrol et.", basla);
      siluet.replaceChildren();
      return;
    }

    const eserler = Atlas.eserleriDevletlereAyir(geojson, veri.eserler.filter((e) => e.yuzyil === yuzyil))[devlet] || [];
    eserler.sort((a, b) => a.yilSayi - b.yilSayi);
    siluetCiz(geojson, eserler);

    metBolumunuKur();

    if (!eserler.length) {
      ozet.textContent = "Seçkimizde bu yüzyıl için bu topraklarda yapılmış bir eser henüz yok.";
      galeri.replaceChildren(el("div", { className: "durum durum--bos" },
        el("p", null, "Buraya ait bildiğin bir tablo varsa önerebilirsin."),
        el("a", { className: "dugme", href: "eser-oner.html" }, "Eser öner")));
      return;
    }

    const ressamlar = [...new Set(eserler.map((e) => e.ressam))];
    const akimlar = [...new Set(eserler.map((e) => e.akim))];
    ozet.textContent = `Bu topraklarda ${eserler.length} eser, ${ressamlar.length} ressam ya da atölye. ` +
      `Öne çıkan akım${akimlar.length > 1 ? "lar" : ""}: ${akimlar.join(", ")}.`;

    // Ressamlara göre sekmeler: "Tümü" + her ressam
    if (ressamlar.length > 1) {
      const secenekler = [{ deger: "*", ad: "Tümü", sayi: eserler.length }].concat(
        ressamlar.map((r) => ({ deger: r, ad: r, sayi: eserler.filter((e) => e.ressam === r).length })));
      Atlas.sekmelerOlustur(sekmeler, secenekler, "*", (secilen) => {
        Atlas.galeriCiz(galeri, secilen === "*" ? eserler : eserler.filter((e) => e.ressam === secilen));
      });
    } else {
      sekmeler.hidden = true;
    }
    Atlas.galeriCiz(galeri, eserler);
  }

  /* ---------- Met Müzesi bölümü ---------- */
  function metBolumunuKur() {
    const bolum = document.getElementById("met-bolumu");
    const metGaleri = document.getElementById("met-galeri");
    const dahaDugmesi = document.getElementById("met-daha");
    const sayfa = Met.sayfalayici(devlet, yuzyil);
    if (!sayfa.destekleniyor) return; // bu bölge için Met'te karşılık tanımlı değil
    bolum.hidden = false;
    const metEserleri = [];

    async function getir(ilk) {
      dahaDugmesi.disabled = true;
      dahaDugmesi.textContent = "Getiriliyor…";
      if (ilk) Atlas.durumGoster(metGaleri, "yukleniyor", "Met Müzesi'nin deposuna bakılıyor…");
      try {
        const yeni = await sayfa.sonraki(9);
        metEserleri.push(...yeni);
        if (!metEserleri.length) {
          Atlas.durumGoster(metGaleri, "bos", "Met koleksiyonunda bu yüzyıl ve bölge için görseli olan kamu malı bir resim bulunamadı.");
        } else {
          Atlas.galeriCiz(metGaleri, metEserleri);
        }
      } catch (hata) {
        Atlas.durumGoster(metGaleri, "hata", "Met Müzesi'ne şu an ulaşılamadı. Müze kısa sürede çok istek gelince birkaç dakikalığına bekletiyor; biraz sonra tekrar dene.", () => getir(!metEserleri.length));
      }
      dahaDugmesi.disabled = false;
      dahaDugmesi.textContent = "Daha fazla eser getir";
      dahaDugmesi.hidden = sayfa.bitti() || !metEserleri.length;
    }
    dahaDugmesi.addEventListener("click", () => getir(false));
    getir(true);
  }

  /* Devletin dönem sınırlarını küçük bir harita olarak çizer */
  function siluetCiz(geojson, eserler) {
    const secilenler = geojson.features.filter((f) => f.properties.NAME === devlet && f.geometry);
    if (!secilenler.length) { siluet.replaceChildren(); return; }

    // Seçilen devletin sınır kutusu (izdüşümlü koordinatlarda)
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const f of secilenler) {
      const cokgenler = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
      for (const cokgen of cokgenler) for (const [boylam, enlem] of cokgen[0]) {
        const [x, y] = Atlas.izdus(boylam, enlem);
        minX = Math.min(minX, x); maxX = Math.max(maxX, x);
        minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      }
    }
    const pay = Math.max(maxX - minX, maxY - minY) * 0.35 + 4;
    const svg = svgEl("svg", {
      viewBox: `${minX - pay} ${minY - pay} ${maxX - minX + pay * 2} ${maxY - minY + pay * 2}`,
      role: "img", "aria-label": `${Atlas.devletAdi(devlet)} sınırları`
    });
    svg.append(svgEl("rect", { class: "deniz", x: -100, y: -100, width: 1200, height: 700 }));
    svg.append(...Atlas.araziKatmaniEkle(svg, siluet));
    // Komşular soluk, seçilen devlet vurgulu
    for (const f of geojson.features) {
      if (!f.geometry) continue;
      const secili = f.properties.NAME === devlet;
      svg.append(svgEl("path", { d: Atlas.yolMetni(f.geometry), class: secili ? "devlet devlet--secili" : "devlet devlet--komsu" }));
    }
    const olcek = (maxX - minX + pay * 2) / 100;
    for (const eser of eserler) {
      const [x, y] = Atlas.izdus(eser.konum[1], eser.konum[0]);
      const isaret = svgEl("g", { class: "sehir sehir--sabit", transform: `translate(${x} ${y}) scale(${olcek * 0.32})` });
      isaret.append(svgEl("circle", { class: "sehir__halka", r: 4 }), svgEl("circle", { class: "sehir__nokta", r: 1.3 }));
      svg.append(isaret);
    }
    siluet.replaceChildren(svg);
  }

  basla();
})();
