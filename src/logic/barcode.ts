// Barkodsuz ürünlere dükkân içi barkod (EAN-13) verme ve barkodu çizme.
// "200" ile başlayan kodlar dükkân içi kullanıma ayrılmıştır (GS1), gerçek bir ürünün
// barkoduyla çakışmaz. Son hane kontrol hanesidir; yanlışsa kamera kodu okumaz.

const SHOP_PREFIX = '200';

/** 12 hanenin EAN-13 kontrol hanesi */
export function eanCheckDigit(d12: string): number {
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(d12[i]) * (i % 2 ? 3 : 1);
  return (10 - (sum % 10)) % 10;
}

/** 13 haneli ve kontrol hanesi doğru mu */
export function isEan13(code: string | null | undefined): code is string {
  return !!code && /^\d{13}$/.test(code) && eanCheckDigit(code) === Number(code[12]);
}

/** Bu uygulamanın verdiği (dükkân içi) kod mu */
export function isShopMadeCode(code: string | null | undefined): boolean {
  return isEan13(code) && code.startsWith(SHOP_PREFIX);
}

/** "200" + 9 rastgele hane + kontrol hanesi; başka üründe varsa yenisini dener */
export function newShopBarcode(taken: (code: string) => boolean, rnd: () => number = Math.random): string {
  for (;;) {
    let d = SHOP_PREFIX;
    for (let i = 0; i < 9; i++) d += Math.floor(rnd() * 10);
    const code = d + eanCheckDigit(d);
    if (!taken(code)) return code;
  }
}

// ---------- EAN-13 çizimi ----------
const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
const R = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100'];
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];

/** 95 modülün dizisi ("1" = siyah çizgi) */
export function ean13Modules(code: string): string {
  const p = PARITY[Number(code[0])];
  let s = '101';
  for (let i = 1; i <= 6; i++) s += (p[i - 1] === 'L' ? L : G)[Number(code[i])];
  s += '01010';
  for (let i = 7; i <= 12; i++) s += R[Number(code[i])];
  return s + '101';
}

const QUIET_LEFT = 11;
const QUIET_RIGHT = 7;
export const EAN13_WIDTH_MODULES = QUIET_LEFT + 95 + QUIET_RIGHT;

/**
 * Barkodun SVG çizimi (rakamlar altında). Ölçüler milimetre:
 * module = en ince çizginin eni, barH = çizgi boyu, digitH = rakam boyu.
 */
export function ean13Svg(code: string, o: { module: number; barH: number; digitH: number }): string {
  const m = ean13Modules(code);
  const bar = o.barH / o.module; // modül biriminde
  const font = o.digitH / o.module;
  const guardExt = font * 0.55;
  const h = bar + font * 1.05;
  const isGuard = (i: number) => i < 3 || (i >= 45 && i < 50) || i >= 92;
  let rects = '';
  for (let i = 0; i < 95; ) {
    if (m[i] !== '1') { i++; continue; }
    let j = i;
    while (j < 95 && m[j] === '1') j++;
    const bh = isGuard(i) ? bar + guardExt : bar;
    rects += `<rect x="${QUIET_LEFT + i}" y="0" width="${j - i}" height="${bh.toFixed(2)}"/>`;
    i = j;
  }
  const ty = (bar + font * 0.95).toFixed(2);
  const digit = (x: number, d: string) => `<text x="${x.toFixed(2)}" y="${ty}">${d}</text>`;
  let texts = digit(QUIET_LEFT - 4.5, code[0]);
  for (let k = 0; k < 6; k++) texts += digit(QUIET_LEFT + 3 + 7 * k + 3.5, code[1 + k]);
  for (let k = 0; k < 6; k++) texts += digit(QUIET_LEFT + 50 + 7 * k + 3.5, code[7 + k]);
  const w = EAN13_WIDTH_MODULES;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${(w * o.module).toFixed(2)}mm" height="${(h * o.module).toFixed(2)}mm" viewBox="0 0 ${w} ${h.toFixed(2)}" shape-rendering="crispEdges">` +
    `<g fill="#000">${rects}</g>` +
    `<g fill="#000" font-family="Roboto, Arial, sans-serif" font-size="${font.toFixed(2)}" text-anchor="middle">${texts}</g>` +
    `</svg>`
  );
}
