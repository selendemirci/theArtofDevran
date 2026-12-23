/* ==========================================================
   ressamlar.js — Ressam listesi: arama, sıralama, yüzyıl süzgeci
   Bir ressama tıklayınca eserleri listenin içinde açılır.
   ========================================================== */
(function () {
  "use strict";
  const { el } = Atlas;

  const form = document.getElementById("ressam-suzgec");
  const aramaKutusu = document.getElementById("ressam-ara");
  const siralama = document.getElementById("ressam-sirala");
  const yuzyilSecimi = document.getElementById("ressam-yuzyil");
  const liste = document.getElementById("ressam-listesi");
  const sayac = document.getElementById("ressam-sayac");

  let ressamlar = [];
  let acikRessam = null;

  async function basla() {
    let veri;
    try {
      veri = await Atlas.veriyiYukle();
    } catch (hata) {
      Atlas.durumGoster(liste, "hata", "Ressam listesi yüklenemedi.", basla);
      return;
    }

    // Eserleri ressama göre grupla
    const gruplar = new Map();
    for (const eser of veri.eserler) {
      if (!gruplar.has(eser.ressam)) gruplar.set(eser.ressam, []);
      gruplar.get(eser.ressam).push(eser);
    }
    ressamlar = [...gruplar].map(([ad, eserler]) => ({
      ad,
      eserler: eserler.sort((a, b) => a.yilSayi - b.yilSayi),
      ilkYil: Math.min(...eserler.map((e) => e.yilSayi)),
      yuzyillar: [...new Set(eserler.map((e) => e.yuzyil))].sort((a, b) => a - b),
      akimlar: [...new Set(eserler.map((e) => e.akim))],
      sehirler: [...new Set(eserler.map((e) => e.sehir))]
    }));

    for (const y of veri.yuzyillar) yuzyilSecimi.append(el("option", { value: String(y.no) }, y.ad));

    form.addEventListener("submit", (olay) => olay.preventDefault());
    aramaKutusu.addEventListener("input", listeyiCiz);
    siralama.addEventListener("change", listeyiCiz);
    yuzyilSecimi.addEventListener("change", listeyiCiz);
    listeyiCiz();
  }

  function listeyiCiz() {
    const sorgu = Atlas.kucult(aramaKutusu.value.trim());
    const yuzyil = Number(yuzyilSecimi.value);
    let sonuc = ressamlar.filter((r) =>
      (!sorgu || Atlas.kucult(r.ad).includes(sorgu)) && (!yuzyil || r.yuzyillar.includes(yuzyil)));

    if (siralama.value === "alfabetik") sonuc.sort((a, b) => a.ad.localeCompare(b.ad, "tr"));
    else if (siralama.value === "eser") sonuc.sort((a, b) => b.eserler.length - a.eserler.length || a.ilkYil - b.ilkYil);
    else sonuc.sort((a, b) => a.ilkYil - b.ilkYil);

    acikRessam = null; // liste yeniden çiziliyor, açık panel kalmıyor
    sayac.textContent = `${sonuc.length} ressam / atölye listeleniyor`;
    liste.replaceChildren();
    if (!sonuc.length) {
      liste.append(el("li", { className: "durum durum--bos" }, "Aramana uyan bir ressam bulunamadı."));
      return;
    }

    for (const ressam of sonuc) {
      const panelId = `panel-${Atlas.kucult(ressam.ad).replace(/[^a-z0-9]+/g, "-")}`;
      const panel = el("div", { className: "ressam__panel", id: panelId, hidden: true });
      const dugme = el("button", {
        type: "button", className: "ressam__dugme", "aria-expanded": "false", "aria-controls": panelId
      },
        el("span", { className: "ressam__ad" }, ressam.ad),
        el("span", { className: "ressam__bilgi" },
          `${ressam.yuzyillar.map((n) => Atlas.ROMA[n]).join(", ")}. yy · ${ressam.akimlar.join(", ")} · ${ressam.sehirler.join(", ")}`),
        el("span", { className: "ressam__sayi" }, `${ressam.eserler.length} eser`)
      );
      const satir = el("li", { className: "ressam" }, dugme, panel);

      dugme.addEventListener("click", () => {
        const acilacak = dugme.getAttribute("aria-expanded") !== "true";
        // Aynı anda tek ressam açık kalsın
        if (acikRessam && acikRessam !== satir) panelKapat(acikRessam);
        if (acilacak) {
          dugme.setAttribute("aria-expanded", "true");
          satir.classList.add("acik");
          panel.hidden = false;
          Atlas.galeriCiz(panel, ressam.eserler);
          acikRessam = satir;
        } else {
          panelKapat(satir);
        }
      });
      liste.append(satir);
    }
  }

  function panelKapat(satir) {
    satir.classList.remove("acik");
    satir.querySelector(".ressam__dugme").setAttribute("aria-expanded", "false");
    const panel = satir.querySelector(".ressam__panel");
    panel.hidden = true;
    panel.replaceChildren();
    if (acikRessam === satir) acikRessam = null;
  }

  basla();
})();
