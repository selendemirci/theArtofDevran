/* ==========================================================
   met.js — The Metropolitan Museum of Art Koleksiyon API'si
   (herkese açık, anahtarsız: https://metmuseum.github.io/)

   Devlet sayfasında, seçilen yüzyılda o toprakların sanat geleneğinden
   Met Müzesi'nde bulunan kamu malı resimleri canlı olarak getirir.
   - Arama: /v1.1/search  (sayfalı: offset + limit)
   - Ayrıntı: /v1/objects/{id}
   ========================================================== */
const Met = (function () {
  "use strict";

  const API = "https://collectionapi.metmuseum.org/public/collection";
  const BOLUMLER = { avrupa: 11, asya: 6, islam: 14, amerika: 1, ortacag: 17 };

  /* Haritadaki devlet adı → Met'te nasıl aranacağı.
     uyruk: ressamın artistNationality alanında beklenen değerler (süzmek için). */
  const KURALLAR = [
    { desen: /habsburg netherlands|flanders|belgium|luxembourg|burgund/i, bolum: "avrupa", sorgular: ["Flemish", "Netherlandish"], uyruk: ["Flemish", "Netherlandish", "Belgian"] },
    { desen: /dutch|netherlands|holland/i, bolum: "avrupa", sorgular: ["Dutch"], uyruk: ["Dutch"] },
    { desen: /france|french|navarre/i, bolum: "avrupa", sorgular: ["French"], uyruk: ["French"] },
    { desen: /florence|venice|papal|milan|tuscany|ital|naples|sicily|genoa|benevento|savoy|sardinia|mantua|ferrara|modena|parma|lucca|siena/i, bolum: "avrupa", sorgular: ["Italian"], uyruk: ["Italian"] },
    { desen: /holy roman|german|swabia|bavaria|saxony|prussia|austria|bohemia/i, bolum: "avrupa", sorgular: ["German", "Austrian"], uyruk: ["German", "Austrian", "Swiss"] },
    { desen: /spain|castile|aragon|leon|portugal/i, bolum: "avrupa", sorgular: ["Spanish", "Portuguese"], uyruk: ["Spanish", "Portuguese"] },
    { desen: /england|britain|united kingdom|english|scotland|ireland/i, bolum: "avrupa", sorgular: ["British"], uyruk: ["British", "English", "Scottish", "Irish"] },
    { desen: /sweden|norway|denmark/i, bolum: "avrupa", sorgular: ["Swedish", "Norwegian", "Danish"], uyruk: ["Swedish", "Norwegian", "Danish"] },
    { desen: /russia|moscow|ussr|novgorod|kyiv|kiev/i, bolum: "avrupa", sorgular: ["Russian"], uyruk: ["Russian"] },
    { desen: /united states|america/i, bolum: "amerika", sorgular: ["American"], uyruk: ["American"] },
    { desen: /byzantine/i, bolum: "ortacag", sorgular: ["Byzantine"] },
    { desen: /song|ming|qing|yuan|great khanate|china|chinese|manchu|liao|jin empire/i, bolum: "asya", sorgular: ["China"] },
    { desen: /japan|shogun|tokugawa|kamakura|ashikaga|fujiwara/i, bolum: "asya", sorgular: ["Japan"] },
    { desen: /korea|joseon|goryeo/i, bolum: "asya", sorgular: ["Korea"] },
    { desen: /mughal|delhi|india|raj|vijayanagar/i, bolum: "islam", yerler: "India" },
    { desen: /ottoman|turkey|rum/i, bolum: "islam", yerler: "Turkey" },
    { desen: /safavid|persia|iran|ilkhan|timurid|seljuk/i, bolum: "islam", yerler: "Iran" },
    { desen: /mamluk|egypt|syria|abbasid|fatimid/i, bolum: "islam", yerler: "Egypt|Syria|Iraq" }
  ];

  // Asya ve İslam bölümlerinde yalnızca resim türündeki eserleri tut
  const RESIM_TURU = /painting|codices|manuscript|album|scroll|folio|screen/i;

  const kuralBul = (devlet) => KURALLAR.find((k) => k.desen.test(devlet)) || null;

  /* Yanıtlar oturum boyunca sessionStorage'da saklanır: aynı sayfaya dönünce
     müzeye yeniden istek atılmaz. Met, kısa sürede çok istek gelirse geçici
     olarak engelliyor; bu yüzden istekler azaltılmış ve yavaşlatılmıştır. */
  async function jsonGetir(adres) {
    try {
      const kayitli = sessionStorage.getItem(adres);
      if (kayitli) return JSON.parse(kayitli);
    } catch (hata) { /* depolama kapalıysa doğrudan iste */ }
    const yanit = await fetch(adres);
    if (!yanit.ok) throw new Error(`Met API yanıt vermedi (HTTP ${yanit.status})`);
    const veri = await yanit.json();
    try { sessionStorage.setItem(adres, JSON.stringify(veri)); } catch (hata) { /* yer yoksa geç */ }
    return veri;
  }

  const bekle = (ms) => new Promise((coz) => setTimeout(coz, ms));

  /* Ayrıntıları aynı anda en fazla 3 istekle, gruplar arasında kısa bir bekleyişle getir */
  async function ayrintilariGetir(kimlikler) {
    const sonuc = [];
    let hataSayisi = 0;
    for (let i = 0; i < kimlikler.length; i += 3) {
      const grup = kimlikler.slice(i, i + 3);
      const parca = await Promise.all(grup.map((id) =>
        jsonGetir(`${API}/v1/objects/${id}`).catch(() => { hataSayisi++; return null; })));
      sonuc.push(...parca.filter(Boolean));
      if (hataSayisi >= 3 && !sonuc.length) throw new Error("Met API şu an istekleri kabul etmiyor.");
      await bekle(150);
    }
    return sonuc;
  }

  /* Met nesnesini sitenin eser biçimine çevirir */
  function eserYap(nesne, yuzyil) {
    const baslangic = nesne.objectBeginDate || nesne.objectEndDate || 0;
    return {
      id: `met-${nesne.objectID}`,
      kaynak: "met",
      baslik: nesne.title || "Adsız eser",
      ressam: nesne.artistDisplayName || (nesne.culture ? `${nesne.culture} ustası` : "Bilinmeyen usta"),
      yil: nesne.objectDate || String(baslangic),
      yilSayi: baslangic,
      yuzyil: yuzyil || Math.min(20, Math.max(11, Math.ceil(baslangic / 100))),
      sehir: nesne.city || nesne.country || nesne.artistNationality || nesne.culture || "—",
      akim: nesne.period || nesne.dynasty || "Met koleksiyonu",
      uslup: nesne.medium || nesne.classification || "—",
      gorsel: nesne.primaryImageSmall,
      metAdres: nesne.objectURL,
      metBilgi: {
        biyografi: nesne.artistDisplayBio || "",
        teknik: nesne.medium || "",
        boyut: nesne.dimensions || "",
        kredi: nesne.creditLine || "",
        bolum: nesne.department || ""
      }
    };
  }

  function uygunMu(nesne, kural, yuzyil) {
    if (!nesne.isPublicDomain || !nesne.primaryImageSmall) return false;
    const yil = nesne.objectBeginDate;
    if (yil && (yil < (yuzyil - 1) * 100 - 10 || yil > yuzyil * 100 + 10)) return false;
    if (kural.uyruk && !kural.uyruk.some((u) => (nesne.artistNationality || "").includes(u))) return false;
    if (kural.bolum !== "avrupa" && kural.bolum !== "amerika" &&
        !RESIM_TURU.test(`${nesne.classification} ${nesne.objectName}`)) return false;
    return true;
  }

  /* Bir devlet + yüzyıl için arama durumunu tutan "sayfalayıcı" döndürür.
     sonraki(adet) her çağrıldığında yeni eserler getirir. */
  function sayfalayici(devlet, yuzyil) {
    const kural = kuralBul(devlet);
    let kimlikler = null;
    let sira = 0;

    async function kimlikleriHazirla() {
      const bas = (yuzyil - 1) * 100 + 1;
      const son = yuzyil * 100;
      const temel = `hasImages=true&departmentId=${BOLUMLER[kural.bolum]}&dateBegin=${bas}&dateEnd=${son}&limit=120`;
      const adresler = kural.yerler
        ? [`${API}/v1.1/search?${temel}&geoLocation=${encodeURIComponent(kural.yerler)}&q=painting`]
        : kural.sorgular.map((s) => `${API}/v1.1/search?${temel}&q=${encodeURIComponent(s)}`);
      const yanitlar = await Promise.all(adresler.map(jsonGetir));
      kimlikler = [...new Set(yanitlar.flatMap((y) => y.objectIDs || []))];
    }

    return {
      destekleniyor: Boolean(kural),
      bitti: () => kimlikler !== null && sira >= kimlikler.length,
      async sonraki(adet) {
        if (!kural) return [];
        if (kimlikler === null) await kimlikleriHazirla();
        const bulunan = [];
        // Süzgece takılanlar olabileceği için hedeften biraz fazlasını iste
        while (bulunan.length < adet && sira < kimlikler.length) {
          const dilim = kimlikler.slice(sira, sira + Math.max(6, Math.ceil((adet - bulunan.length) * 1.5)));
          sira += dilim.length;
          const nesneler = await ayrintilariGetir(dilim);
          for (const n of nesneler) if (uygunMu(n, kural, yuzyil)) bulunan.push(eserYap(n, yuzyil));
        }
        return bulunan.slice(0, adet);
      }
    };
  }

  /* Koleksiyon sayfası için: kimliği bilinen tek bir Met eserini getir */
  async function eserGetir(id) {
    const nesne = await jsonGetir(`${API}/v1/objects/${String(id).replace("met-", "")}`);
    return eserYap(nesne);
  }

  return { sayfalayici, eserGetir, kuralBul };
})();
