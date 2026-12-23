/* ==========================================================
   akimlar.js — Eserleri dönem akımlarına göre sekmelerle gösterir
   Seçili akım adres çubuğunda (#Barok gibi) tutulur, paylaşılabilir.
   ========================================================== */
(function () {
  "use strict";

  const sekmeler = document.getElementById("akim-sekmeleri");
  const baslik = document.getElementById("akim-basligi");
  const donem = document.getElementById("akim-donem");
  const aciklama = document.getElementById("akim-aciklama");
  const galeri = document.getElementById("akim-galeri");

  async function basla() {
    let veri;
    try {
      veri = await Atlas.veriyiYukle();
    } catch (hata) {
      Atlas.durumGoster(galeri, "hata", "Akım bilgileri yüklenemedi.", basla);
      return;
    }

    const secenekler = veri.akimlar.map((a) => ({
      deger: a.ad, ad: a.ad, sayi: veri.eserler.filter((e) => e.akim === a.ad).length
    }));
    const adrestekiAkim = decodeURIComponent(location.hash.slice(1));
    const ilk = secenekler.some((s) => s.deger === adrestekiAkim) ? adrestekiAkim : secenekler[0].deger;

    function goster(akimAdi) {
      const akim = veri.akimlar.find((a) => a.ad === akimAdi);
      baslik.textContent = akim.ad;
      donem.textContent = akim.donem;
      aciklama.textContent = akim.aciklama;
      history.replaceState(null, "", `#${encodeURIComponent(akim.ad)}`);
      const eserler = veri.eserler.filter((e) => e.akim === akim.ad).sort((a, b) => a.yilSayi - b.yilSayi);
      Atlas.galeriCiz(galeri, eserler, "Bu akımda henüz eser yok.");
    }

    Atlas.sekmelerOlustur(sekmeler, secenekler, ilk, goster);
    goster(ilk);
  }

  basla();
})();
