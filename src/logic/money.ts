// Para tutarları uygulama içinde kuruş olarak (tam sayı) tutulur: 42,50 ₺ = 4250.

/** 425050 -> "4.250,50" */
export function formatKurus(k: number): string {
  const neg = k < 0;
  const a = Math.abs(Math.round(k));
  const lira = Math.floor(a / 100);
  const kr = a % 100;
  const s = String(lira).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (neg ? '-' : '') + s + ',' + String(kr).padStart(2, '0');
}

/** 425050 -> "4.250,50 ₺" */
export function tl(k: number): string {
  return formatKurus(k) + ' ₺';
}

/**
 * Kullanıcının ya da Excel'in verdiği fiyatı kuruşa çevirir.
 * "42,50" "42.50" "1.250,00" "1,250.00" "42" "₺42,5" 42.5 -> kuruş; okunamazsa null.
 */
export function parseMoney(input: unknown): number | null {
  if (typeof input === 'number') {
    if (!isFinite(input) || input < 0) return null;
    return Math.round(input * 100 + 1e-9);
  }
  if (typeof input !== 'string') return null;
  let s = input.replace(/\s/g, '').replace(/₺|tl|try/gi, '');
  if (!s) return null;
  if (!/^[0-9.,]+$/.test(s)) return null;
  const lastDot = s.lastIndexOf('.');
  const lastComma = s.lastIndexOf(',');
  if (lastDot >= 0 && lastComma >= 0) {
    // ikisi birden: sondaki ondalık ayırıcıdır
    if (lastComma > lastDot) s = s.replace(/\./g, '').replace(',', '.');
    else s = s.replace(/,/g, '');
  } else if (lastComma >= 0) {
    if ((s.match(/,/g) || []).length > 1) return null;
    s = s.replace(',', '.');
  } else if (lastDot >= 0) {
    // "1.250" binlik mi ondalık mı? 3 haneli gruplar varsa binlik say
    if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    else if ((s.match(/\./g) || []).length > 1) return null;
  }
  const v = Number(s);
  if (!isFinite(v) || v < 0) return null;
  return Math.round(v * 100 + 1e-9);
}

/** Kısa gösterim: 1500 -> "15 ₺", 4250 -> "42,50 ₺" (hızlı tuşlar için) */
export function tlShort(k: number): string {
  return k % 100 === 0 ? formatKurus(k).slice(0, -3) + ' ₺' : tl(k);
}

/** Kuruşu düzenleme kutusuna yazılacak hale getirir: 4250 -> "42,50" */
export function kurusToInput(k: number): string {
  return formatKurus(k).replace(/\./g, '');
}
