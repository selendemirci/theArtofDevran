/* ==========================================================
   form.js — Eser öner formu
   - Gönderimde JavaScript ile doğrulama (preventDefault)
   - Hata mesajları ilgili alanın hemen altında
   - Yazılanlar taslak olarak localStorage'da tutulur
   - Başarılı gönderimde geri bildirim + öneri listesine ekleme
   ========================================================== */
(function () {
  "use strict";
  const { el } = Atlas;

  const form = document.getElementById("oneri-formu");
  const geriBildirim = document.getElementById("form-geri-bildirim");
  const yilAlani = document.getElementById("eser-yili");
  const yuzyilAlani = document.getElementById("eser-yuzyil");
  const nedenAlani = document.getElementById("eser-neden");
  const nedenSayac = document.getElementById("eser-neden-sayac");
  const akimSecimi = document.getElementById("eser-akim");
  const oneriListesi = document.getElementById("oneri-listesi");

  const TASLAK = "atlas-oneri-taslak";
  const ONERILER = "atlas-oneriler";
  const EPOSTA_DESENI = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  /* Her alan için kural: geçerliyse "" döner, değilse hata mesajı */
  const kurallar = {
    eserAdi(deger) {
      if (!deger.trim()) return "Eserin adını yazmalısın.";
      if (deger.trim().length < 2) return "Eser adı en az 2 karakter olmalı.";
      return "";
    },
    ressam(deger) {
      if (!deger.trim()) return "Ressamın adını yazmalısın (bilinmiyorsa “Bilinmeyen usta” yazabilirsin).";
      if (deger.trim().length < 2) return "Ressam adı en az 2 karakter olmalı.";
      if (/\d/.test(deger)) return "Ressam adında rakam olmamalı.";
      return "";
    },
    yil(deger) {
      if (!deger) return "Eserin yapıldığı yılı yaz.";
      const yil = Number(deger);
      if (!Number.isInteger(yil)) return "Yıl tam sayı olmalı.";
      if (yil < 1001 || yil > 2000) return "Atlas 1001–2000 yılları arasını (XI.–XX. yüzyıl) kapsıyor.";
      return "";
    },
    neden(deger) {
      const uzunluk = deger.trim().length;
      if (!uzunluk) return "Bu eserin neden eklenmesi gerektiğini kısaca anlat.";
      if (uzunluk < 20) return `Biraz daha anlat: en az 20 karakter (şu an ${uzunluk}).`;
      return "";
    },
    eposta(deger) {
      if (!deger.trim()) return "E-posta adresini yazmalısın.";
      if (!EPOSTA_DESENI.test(deger.trim())) return "Geçerli bir e-posta adresi yaz (ör. ad@ornek.com).";
      return "";
    },
    onay(_, alan) {
      return alan.checked ? "" : "Devam etmek için bu kutuyu işaretlemelisin.";
    }
  };

  function alaniDogrula(alan) {
    const kural = kurallar[alan.name];
    if (!kural) return true;
    const hata = kural(alan.value, alan);
    const hataKutusu = document.getElementById(`${alan.id}-hata`);
    hataKutusu.textContent = hata;
    alan.setAttribute("aria-invalid", hata ? "true" : "false");
    alan.closest(".alan").classList.toggle("alan--hatali", Boolean(hata));
    return !hata;
  }

  /* Yıl → yüzyıl (1453 → XV. Yüzyıl) */
  function yuzyiliGuncelle() {
    const yil = Number(yilAlani.value);
    const no = Math.ceil(yil / 100);
    yuzyilAlani.value = yil >= 1001 && yil <= 2000 ? Atlas.yuzyilAdi(no) : "";
  }

  function taslagiKaydet() {
    const taslak = {};
    for (const alan of form.elements) {
      if (!alan.name || alan.name === "yuzyil") continue;
      taslak[alan.name] = alan.type === "checkbox" ? alan.checked : alan.value;
    }
    Atlas.yaz(TASLAK, taslak);
  }

  function taslagiYukle() {
    const taslak = Atlas.oku(TASLAK, null);
    if (!taslak) return;
    for (const [ad, deger] of Object.entries(taslak)) {
      const alan = form.elements[ad];
      if (!alan) continue;
      if (alan.type === "checkbox") alan.checked = Boolean(deger);
      else alan.value = deger;
    }
    yuzyiliGuncelle();
    nedenSayac.textContent = `${nedenAlani.value.length} / 600`;
    geriBildirimGoster("Yarım kalan taslağın geri yüklendi.", "bilgi");
  }

  function geriBildirimGoster(mesaj, tur) {
    geriBildirim.textContent = mesaj;
    geriBildirim.className = `form-geri-bildirim form-geri-bildirim--${tur}`;
    geriBildirim.hidden = false;
  }

  function onerileriCiz() {
    const oneriler = Atlas.oku(ONERILER, []);
    oneriListesi.replaceChildren();
    if (!oneriler.length) {
      oneriListesi.append(el("li", { className: "oneri-listesi__bos" }, "Henüz bir öneri göndermedin."));
      return;
    }
    oneriler.slice().reverse().forEach((oneri) => {
      const sil = el("button", { type: "button", className: "metin-dugme", "aria-label": `${oneri.eserAdi} önerisini sil` }, "Sil");
      sil.addEventListener("click", () => {
        Atlas.yaz(ONERILER, Atlas.oku(ONERILER, []).filter((o) => o.tarih !== oneri.tarih));
        onerileriCiz();
      });
      // Kullanıcının yazdıkları yalnızca textContent ile ekrana basılıyor
      oneriListesi.append(el("li", { className: "oneri" },
        el("p", { className: "oneri__baslik" }, oneri.eserAdi),
        el("p", { className: "oneri__alt" }, `${oneri.ressam} · ${oneri.yil}${oneri.akim ? " · " + oneri.akim : ""}`),
        el("p", { className: "oneri__neden" }, oneri.neden),
        el("p", { className: "oneri__tarih" },
          new Date(oneri.tarih).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" }), " · ", sil)
      ));
    });
  }

  async function akimlariDoldur() {
    try {
      const veri = await Atlas.veriyiYukle();
      for (const akim of veri.akimlar) akimSecimi.append(el("option", { value: akim.ad }, akim.ad));
      const taslak = Atlas.oku(TASLAK, null);
      if (taslak && taslak.akim) akimSecimi.value = taslak.akim;
    } catch (hata) {
      /* akım listesi gelmezse "Emin değilim" seçeneği yeterli */
    }
  }

  /* ---------- Olaylar ---------- */
  form.addEventListener("input", (olay) => {
    const alan = olay.target;
    if (alan === yilAlani) yuzyiliGuncelle();
    if (alan === nedenAlani) nedenSayac.textContent = `${nedenAlani.value.length} / 600`;
    // Daha önce hata gösterilmiş alanı yazarken anında yeniden kontrol et
    if (alan.getAttribute("aria-invalid") === "true") alaniDogrula(alan);
    taslagiKaydet();
  });

  form.addEventListener("change", (olay) => {
    if (olay.target.type === "checkbox") alaniDogrula(olay.target);
    taslagiKaydet();
  });

  // Alandan çıkınca (doluysa) kontrol et
  form.addEventListener("focusout", (olay) => {
    const alan = olay.target;
    if (alan.name && alan.value && kurallar[alan.name]) alaniDogrula(alan);
  });

  form.addEventListener("submit", (olay) => {
    olay.preventDefault(); // sayfa yenilenmesin, doğrulamayı biz yapalım
    const alanlar = [...form.elements].filter((a) => kurallar[a.name]);
    const gecersizler = alanlar.filter((a) => !alaniDogrula(a));
    if (gecersizler.length) {
      geriBildirimGoster(`Formda ${gecersizler.length} alan düzeltilmeli.`, "hata");
      gecersizler[0].focus();
      return;
    }

    const oneri = {
      eserAdi: form.elements.eserAdi.value.trim(),
      ressam: form.elements.ressam.value.trim(),
      yil: Number(form.elements.yil.value),
      akim: akimSecimi.value,
      neden: nedenAlani.value.trim(),
      eposta: form.elements.eposta.value.trim(),
      tarih: new Date().toISOString()
    };
    const oneriler = Atlas.oku(ONERILER, []);
    oneriler.push(oneri);
    Atlas.yaz(ONERILER, oneriler);

    form.reset();
    try { localStorage.removeItem(TASLAK); } catch (hata) { /* yoksay */ }
    alanlar.forEach((a) => { a.removeAttribute("aria-invalid"); a.closest(".alan").classList.remove("alan--hatali"); });
    nedenSayac.textContent = "0 / 600";
    yuzyilAlani.value = "";
    geriBildirimGoster(`Teşekkürler! “${oneri.eserAdi}” önerin kaydedildi.`, "basari");
    onerileriCiz();
  });

  form.addEventListener("reset", () => {
    try { localStorage.removeItem(TASLAK); } catch (hata) { /* yoksay */ }
    form.querySelectorAll(".alan__hata").forEach((k) => { k.textContent = ""; });
    form.querySelectorAll(".alan--hatali").forEach((k) => k.classList.remove("alan--hatali"));
    form.querySelectorAll("[aria-invalid]").forEach((a) => a.removeAttribute("aria-invalid"));
    nedenSayac.textContent = "0 / 600";
    geriBildirim.hidden = true;
  });

  taslagiYukle();
  akimlariDoldur();
  onerileriCiz();
})();
