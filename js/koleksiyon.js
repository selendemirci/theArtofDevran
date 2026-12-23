/* ==========================================================
   koleksiyon.js — localStorage'daki favori eserleri gösterir
   ========================================================== */
(function () {
  "use strict";

  const galeri = document.getElementById("koleksiyon-galeri");
  const sayac = document.getElementById("koleksiyon-sayac");
  const siralama = document.getElementById("koleksiyon-sirala");
  const temizle = document.getElementById("koleksiyonu-temizle");
  const SIRALAMA_ANAHTARI = "atlas-koleksiyon-siralama";

  let veri = null;

  async function basla() {
    try {
      veri = await Atlas.veriyiYukle();
    } catch (hata) {
      Atlas.durumGoster(galeri, "hata", "Koleksiyon yüklenemedi.", basla);
      return;
    }
    siralama.value = Atlas.oku(SIRALAMA_ANAHTARI, "eklenme");
    siralama.addEventListener("change", () => {
      Atlas.yaz(SIRALAMA_ANAHTARI, siralama.value);
      ciz();
    });
    temizle.addEventListener("click", () => {
      // Tarayıcı onay penceresi yerine düğmenin kendisiyle iki adımlı onay
      if (!temizle.classList.contains("onay-bekliyor")) {
        temizle.classList.add("onay-bekliyor");
        temizle.textContent = "Emin misin? Tekrar bas";
        setTimeout(() => {
          temizle.classList.remove("onay-bekliyor");
          temizle.textContent = "Duvarı boşalt";
        }, 3000);
        return;
      }
      for (const id of Atlas.favoriler()) Atlas.favoriDegistir(id);
      temizle.classList.remove("onay-bekliyor");
      temizle.textContent = "Duvarı boşalt";
    });
    // Kartlardaki yıldızdan çıkarılınca listeyi güncelle
    document.addEventListener("favoriler-degisti", ciz);
    ciz();
  }

  const metOnbellek = {}; // Met eserlerini bir kez getirip burada tut

  async function ciz() {
    const kimlikler = Atlas.favoriler();
    const eksikMet = kimlikler.filter((id) => id.startsWith("met-") && !metOnbellek[id]);
    if (eksikMet.length) {
      Atlas.durumGoster(galeri, "yukleniyor", "Met Müzesi'nden aldığın eserler getiriliyor…");
      await Promise.all(eksikMet.map(async (id) => {
        try { metOnbellek[id] = await Met.eserGetir(id); } catch (hata) { /* ulaşılamazsa atla */ }
      }));
    }
    let eserler = kimlikler.map((id) => metOnbellek[id] || veri.eserler.find((e) => e.id === id)).filter(Boolean);
    if (siralama.value === "yil") eserler.sort((a, b) => a.yilSayi - b.yilSayi);
    else if (siralama.value === "ressam") eserler.sort((a, b) => a.ressam.localeCompare(b.ressam, "tr"));

    sayac.textContent = String(eserler.length);
    temizle.disabled = !eserler.length;
    siralama.disabled = eserler.length < 2;

    if (!eserler.length) {
      galeri.replaceChildren(Atlas.el("div", { className: "durum durum--bos" },
        Atlas.el("p", null, "Duvarın şimdilik boş. Haritada gezinirken beğendiğin tabloların yıldızına bas."),
        Atlas.el("a", { className: "dugme", href: "index.html" }, "Haritaya git")));
      return;
    }
    Atlas.galeriCiz(galeri, eserler);
  }

  basla();
})();
