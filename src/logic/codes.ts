// Barkod ve QR kodlarını tek biçime getirir. Böylece aynı ürün çizgili barkoddan da,
// içinde barkod numarası olan yeni tür (GS1) QR'dan da okutulsa aynı ürün bulunur.

function gtinToCode(gtin: string): string {
  let d = gtin.padStart(14, '0');
  if (d.startsWith('0')) d = d.slice(1); // GTIN-14 -> 13 hane (EAN-13)
  if (/^00000\d{8}$/.test(d)) return d.slice(5); // EAN-8
  return d;
}

export function normalizeCode(raw: string | number | null | undefined): string {
  if (raw === null || raw === undefined) return '';
  let s = String(raw).trim();
  if (!s) return '';

  // GS1 Digital Link QR: https://ornek.com/01/08690000100015/...
  const link = s.match(/^https?:\/\/[^\s]*?\/01\/(\d{8,14})(?:[/?#]|$)/i);
  if (link) return gtinToCode(link[1]);

  // Parantezli GS1 yazımı: (01)08690000100015(17)...
  const paren = s.match(/^\(01\)(\d{14})/);
  if (paren) return gtinToCode(paren[1]);

  // Kare kod (DataMatrix / QR) içindeki ham GS1 dizisi: [FNC1]01 + 14 hane + başka alanlar
  const stripped = s.replace(/^\][dQC][0-9]/, '').replace(/^\u001d/, '');
  if (stripped.length >= 16 && /^01\d{14}/.test(stripped) && (stripped.length === 16 || /^01\d{14}(\u001d|1[0-9]|2[0-9])/.test(stripped))) {
    return gtinToCode(stripped.slice(2, 16));
  }

  if (/^\d{14}$/.test(s)) return gtinToCode(s);
  if (/^\d{12}$/.test(s)) return '0' + s; // UPC-A -> EAN-13

  // Excel bazen sayıyı "8.69000010001E+12" biçiminde verir
  if (/^\d(\.\d+)?e\+\d+$/i.test(s)) {
    const n = Number(s);
    if (Number.isSafeInteger(n)) return normalizeCode(String(n));
  }
  return s;
}

/** Kod yalnız rakamsa okunaklı yazım için olduğu gibi, değilse kısaltılmış gösterim */
export function displayCode(code: string | null): string {
  if (!code) return 'barkodsuz';
  if (code.length > 24) return code.slice(0, 22) + '…';
  return code;
}
