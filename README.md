<div align="center">

# VERIDEO Kasa

**Küçük işletmeler için barkodlu satış, stok, gün sonu raporu ve etiket basma uygulaması (Android). Ücretsiz ve açık kaynak.**

[English](README.en.md) · Sürüm 1.4.2 · Android · MIT lisansı

</div>

---

## Genel bakış

Bir mahalle dükkânında satış çoğu zaman yazar kasa, defter ya da hafızayla takip edilir. VERIDEO Kasa, bir Android telefonu barkod okuyuculu bir kasaya dönüştürür: ürün telefonun kamerasıyla okutulur, sepete eklenir, satış biter. Gün sonunda ciro, saat saat satış ve en çok satan ürünler tek ekranda görünür ve rapor olarak paylaşılır.

Uygulama internetsiz de çalışır. İsteğe bağlı eşitlemeyle aynı dükkândaki en çok üç telefon ürünleri, stoku ve satışları paylaşabilir.

<p align="center">
  <img src="docs/kasa.png" width="300" alt="Kasa ekranı" />
  &nbsp;&nbsp;&nbsp;
  <img src="docs/gun-sonu.png" width="300" alt="Gün sonu raporu" />
</p>

<p align="center"><sub>Ekran görüntüleri deneme ürünleriyle çekilmiştir.</sub></p>

---

## Özellikler

**Kasa**
- Telefon kamerasıyla barkod ve QR kod okutma (EAN ve yeni tür GS1 QR kodları dahil).
- Aynı barkodun yanlışlıkla iki kez okunmasına karşı koruma.
- Barkodsuz ürünler (ekmek, gazete gibi) için hızlı tuşlar.
- Sepet, adet değiştirme ve tek dokunuşla satış.

**Ürünler ve stok**
- Ürün ekleme ve düzenleme, stok takibi ve mal girişi.
- Stoku azalan ürünler için uyarı.
- Excel'den toplu ürün yükleme.

**Etiket**
- Barkodu olmayan ürünlere mağaza içi EAN-13 barkod üretme.
- A4 etiket kâğıdına (65'li ya da 24'lü) ürün adı, fiyat ve barkodlu etiket basma.

**Gün sonu**
- Günlük ciro, satış sayısı, ortalama sepet, saat saat satış grafiği.
- Kasa kasa satışlar ve en çok satan ürünler.
- Raporu PDF ya da Excel olarak WhatsApp, e-posta veya başka bir uygulamayla paylaşma.

**Dükkân eşitlemesi (isteğe bağlı)**
- Aynı dükkân koduna bağlı en çok üç telefon ürünleri, stoku, satışları ve mal girişlerini paylaşır.
- İnternet yokken yapılanlar telefonda bekler, bağlantı gelince gönderilir.

---

## Gizlilik

- Veriler telefonda tutulur (SQLite). Eşitleme kapalıyken hiçbir veri telefondan çıkmaz.
- Uygulama yalnızca kamera (barkod okutmak için) ve titreşim izni ister; mikrofon izni istemez.
- Eşitleme açıksa ürün, stok ve satış bilgileri sizin bağladığınız Firebase projesine gönderilir.

---

## Kurulum

⬇ [APK dosyasını indir (Android, 60 MB)](https://github.com/arasozek-gif/verideo-kasa/releases/download/v1.4.2/VERIDEO-Kasa-1.4.2.apk) · tüm sürümler: [Releases](../../releases). Bu APK'da dükkân eşitlemesi kapalıdır. Android'de "bilinmeyen kaynaklardan yükleme" izni gerekebilir.

Uygulama Android'de geliştirildi ve denendi.

---

## Kaynaktan derleme

Node.js ve Android SDK (Java 17) gerekir.

```
npm install
npx expo run:android
```

**Sürüm APK'sını imzalamak için** kendi anahtarınızın bilgilerini ortam değişkenleriyle verin: `VK_STORE_FILE`, `VK_STORE_PASSWORD`, `VK_KEY_ALIAS`, `VK_KEY_PASSWORD` (`plugins/withReleaseSigning.js`). Verilmezse Expo'nun deneme anahtarı kullanılır. İmza anahtarınızı depoya koymayın.

**Eşitlemeyi açmak için** kendi Firebase projenizi oluşturun, `src/config.ts` dosyasına `apiKey` ve `projectId` değerlerini yazın ve `firestore.rules` dosyasındaki güvenlik kurallarını Firestore'a yükleyin. Bu kurallar erişimi 10 karakterlik dükkân koduna göre sınırlar. `src/config.ts` boş bırakılırsa eşitleme kapalıdır.

Tür denetimi: `npx tsc --noEmit` · Hesap mantığı testleri: `npx tsx scripts/selftest.ts`

---

## Lisans

Kaynak kod [MIT lisansı](LICENSE) ile sunulur. "VERIDEO" adı ve logosu bu lisansın kapsamında değildir; uygulamanın değiştirilmiş sürümleri bu ad ve logoyla dağıtılmamalıdır.

Arayüzde kullanılan IBM Plex yazı tipleri SIL Open Font License ile dağıtılır.

---

<sub>Android, Firebase, WhatsApp, Excel ve metinde geçen diğer ürün ve marka adları, sahiplerinin ticari markalarıdır. Bu proje bu şirketlerden hiçbiriyle bağlantılı değildir ve onlar tarafından onaylanmamıştır.</sub>
