<div align="center">

# VERIDEO Kasa

**Barcode sales, stock, end-of-day reports and label printing for small shops (Android). Free and open source.**

[Türkçe](README.md) · Version 1.4.2 · Android · MIT licence

</div>

---

## Overview

In a neighbourhood shop, sales are often tracked with a cash register, a notebook or memory. VERIDEO Kasa turns an Android phone into a till with a barcode reader: the product is scanned with the phone camera, added to the basket, and the sale is completed. At the end of the day, turnover, hour-by-hour sales and best-selling products appear on one screen and can be shared as a report.

The app also works offline. With optional sync, up to three phones in the same shop can share products, stock and sales.

<p align="center">
  <img src="docs/kasa.png" width="300" alt="Till screen" />
  &nbsp;&nbsp;&nbsp;
  <img src="docs/gun-sonu.png" width="300" alt="End-of-day report" />
</p>

<p align="center"><sub>The screenshots were made with sample products. The interface is in Turkish.</sub></p>

---

## Features

**Till**
- Barcode and QR code scanning with the phone camera (including EAN and the newer GS1 QR codes).
- Protection against the same barcode being read twice by accident.
- Quick keys for products without a barcode (bread, newspapers and so on).
- Basket, quantity changes and one-tap sale.

**Products and stock**
- Adding and editing products, stock tracking and goods receipts.
- Warnings for products running low.
- Bulk product import from Excel.

**Labels**
- In-store EAN-13 barcodes for products that have none.
- Printing labels with product name, price and barcode on A4 label sheets (65 or 24 per sheet).

**End of day**
- Daily turnover, number of sales, average basket and an hour-by-hour sales chart.
- Sales per till and best-selling products.
- Sharing the report as PDF or Excel via WhatsApp, email or another app.

**Shop sync (optional)**
- Up to three phones linked to the same shop code share products, stock, sales and goods receipts.
- Changes made offline wait on the phone and are sent when the connection returns.

---

## Privacy

- Data is kept on the phone (SQLite). With sync off, no data leaves the phone.
- The app asks only for camera (to scan barcodes) and vibration permissions; it does not ask for the microphone.
- With sync on, product, stock and sales data is sent to the Firebase project you connect.

---

## Installation

⬇ [Download the APK (Android, 60 MB)](https://github.com/arasozek-gif/verideo-kasa/releases/download/v1.4.2/VERIDEO-Kasa-1.4.2.apk) · all versions: [Releases](../../releases). Shop sync is off in this APK. Android may ask for permission to install from unknown sources.

The app was developed and tested on Android.

---

## Building from source

Requires Node.js and the Android SDK (Java 17).

```
npm install
npx expo run:android
```

**To sign a release APK**, provide your own key details as environment variables: `VK_STORE_FILE`, `VK_STORE_PASSWORD`, `VK_KEY_ALIAS`, `VK_KEY_PASSWORD` (`plugins/withReleaseSigning.js`). Without them, Expo's debug key is used. Never put your signing key in the repository.

**To turn on sync**, create your own Firebase project, put its `apiKey` and `projectId` into `src/config.ts`, and deploy the security rules in `firestore.rules` to Firestore. These rules limit access by the 10-character shop code. If `src/config.ts` is left empty, sync is off.

Type check: `npx tsc --noEmit` · Logic tests: `npx tsx scripts/selftest.ts`

---

## Licence

The source code is offered under the [MIT licence](LICENSE). The "VERIDEO" name and logo are not covered by this licence; modified versions of the app should not be distributed under this name and logo.

The IBM Plex fonts used in the interface are distributed under the SIL Open Font License.

---

<sub>Android, Firebase, WhatsApp, Excel and other product and brand names mentioned are trademarks of their respective owners. This project is not affiliated with or endorsed by any of these companies.</sub>
