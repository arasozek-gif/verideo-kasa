// Barkod etiketi sayfası: A4 yapışkan etiket kâğıdına basılacak PDF'in HTML'i.
// Ölçüler milimetre; kâğıt ölçüleri yaygın A4 etiket kâğıtlarından.
import { ean13Svg, EAN13_WIDTH_MODULES } from './barcode';
import { tl } from './money';

export type SheetId = '65' | '24';

export type Sheet = {
  id: SheetId;
  title: string; // "65'li"
  size: string; // "38 × 21 mm"
  cols: number;
  rows: number;
  w: number; // etiketin eni
  h: number; // etiketin boyu
  left: number; // sayfanın solundan ilk etikete
  top: number; // sayfanın üstünden ilk etikete
  dx: number; // yan yana iki etiketin başlangıçları arası
  dy: number; // alt alta iki etiketin başlangıçları arası
  pad: number; // etiketin iç boşluğu
  module: number; // barkodun en ince çizgisi
  barH: number; // barkod çizgilerinin boyu
  digitH: number; // barkod altındaki rakamların boyu
  nameH: number; // ürün adının yazı boyu
  nameLines: number; // ürün adı en çok kaç satır
  priceH: number; // fiyatın yazı boyu
  gap: number; // ad, fiyat ve barkod arasındaki boşluk
};

export const SHEETS: Sheet[] = [
  { id: '65', title: "65'li", size: '38 × 21 mm', cols: 5, rows: 13, w: 38.1, h: 21.2, left: 4.65, top: 10.7, dx: 40.6, dy: 21.2, pad: 0.9, module: 0.32, barH: 7.5, digitH: 2, nameH: 2.2, nameLines: 1, priceH: 4.4, gap: 0.3 },
  { id: '24', title: "24'lü", size: '70 × 37 mm', cols: 3, rows: 8, w: 70, h: 37, left: 0, top: 0.5, dx: 70, dy: 37, pad: 2.5, module: 0.33, barH: 10, digitH: 2.6, nameH: 3.2, nameLines: 2, priceH: 7.5, gap: 0.5 },
];

export const sheetById = (id: string): Sheet => SHEETS.find((s) => s.id === id) ?? SHEETS[0];

export const perPage = (s: Sheet) => s.cols * s.rows;

/** Atlanan etiketler dahil kaç sayfa tutar */
export function pageCount(count: number, skip: number, s: Sheet): number {
  return count > 0 ? Math.ceil((skip + count) / perPage(s)) : 0;
}

export type Label = { name: string; code: string; price: number }; // fiyat kuruş

/** Etiketin içeriğinin en fazla boyu (ad en çok satırda): etiketin içine sığmalı */
export const contentHeight = (s: Sheet) => s.nameH * 1.15 * s.nameLines + s.gap + s.priceH * 1.1 + s.gap + s.barH + s.digitH * 1.05;

const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const mm = (n: number) => `${+n.toFixed(2)}mm`;

/**
 * Etiket sayfalarının HTML'i. skip = ilk sayfada daha önce kullanılmış (boş geçilecek) etiket sayısı.
 * outline = etiket sınırlarını çiz (yalnız deneme için).
 */
export function labelsHtml(labels: Label[], s: Sheet, skip = 0, outline = false): string {
  const per = perPage(s);
  const total = skip + labels.length;
  const pages: string[] = [];
  const svgW = EAN13_WIDTH_MODULES * s.module;
  for (let p = 0; p * per < total; p++) {
    let cells = '';
    for (let k = 0; k < per; k++) {
      const i = p * per + k - skip;
      if (i < 0 || i >= labels.length) continue;
      const lb = labels[i];
      const col = k % s.cols;
      const row = Math.floor(k / s.cols);
      const svg = ean13Svg(lb.code, { module: s.module, barH: s.barH, digitH: s.digitH });
      cells +=
        `<div class="l" style="left:${mm(s.left + col * s.dx)};top:${mm(s.top + row * s.dy)};width:${mm(s.w)};height:${mm(s.h)};padding:${mm(s.pad)}">` +
        `<div class="n" style="font-size:${mm(s.nameH)};-webkit-line-clamp:${s.nameLines};max-height:${mm(s.nameH * 1.15 * s.nameLines + 0.2)};max-width:${mm(Math.max(svgW, s.w - 2 * s.pad))}">${esc(lb.name)}</div>` +
        `<div class="p" style="font-size:${mm(s.priceH)};margin:${mm(s.gap)} 0">${esc(tl(lb.price))}</div>${svg}</div>`;
    }
    pages.push(`<div class="page">${cells}</div>`);
  }
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@page { size: 210mm 297mm; margin: 0 }
html, body { margin: 0; padding: 0; background: #fff }
.page { position: relative; width: 210mm; height: 296.5mm; overflow: hidden; break-after: page; page-break-after: always }
.page:last-child { break-after: auto; page-break-after: auto }
.l { position: absolute; box-sizing: border-box; display: flex; flex-direction: column; align-items: center; justify-content: center; overflow: hidden${outline ? '; outline: 0.2mm dashed #999; outline-offset: -0.1mm' : ''} }
.n { font-family: Roboto, Arial, sans-serif; font-weight: 600; color: #000; text-align: center; line-height: 1.15; overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; word-break: break-word; flex-shrink: 0 }
.p { font-family: Roboto, Arial, sans-serif; font-weight: 700; color: #000; line-height: 1.1; white-space: nowrap; flex-shrink: 0 }
svg { display: block; flex-shrink: 0 }
</style></head><body>${pages.join('')}</body></html>`;
}
