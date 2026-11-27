// Hesap mantığı testleri: npx tsx scripts/selftest.ts
import assert from 'node:assert/strict';
import { formatKurus, parseMoney, tl, tlShort, kurusToInput } from '../src/logic/money';
import { normalizeCode } from '../src/logic/codes';
import { buildDay, summaryText, hourRange, reportHtml, lowStock } from '../src/logic/report';
import { analyzeRows } from '../src/logic/excelImport';
import { addDays, longDate, relativeStamp } from '../src/logic/dates';
import { Product, Sale, SaleItem } from '../src/logic/types';
import { cleanShopCode, formatShopCode, isShopCode, newShopCode, newUid } from '../src/logic/ids';
import { eanCheckDigit, ean13Modules, ean13Svg, EAN13_WIDTH_MODULES, isEan13, isShopMadeCode, newShopBarcode } from '../src/logic/barcode';
import { contentHeight, labelsHtml, pageCount, perPage, sheetById } from '../src/logic/labels';
import { createScanGate } from '../src/logic/scanGate';

let n = 0;
function t(name: string, fn: () => void) {
  fn();
  n++;
  console.log('✓', name);
}

t('para biçimi', () => {
  assert.equal(formatKurus(0), '0,00');
  assert.equal(formatKurus(4250), '42,50');
  assert.equal(formatKurus(384250), '3.842,50');
  assert.equal(formatKurus(123456789), '1.234.567,89');
  assert.equal(tl(21700), '217,00 ₺');
  assert.equal(kurusToInput(384250), '3842,50');
  assert.equal(tlShort(1500), '15 ₺');
  assert.equal(tlShort(4250), '42,50 ₺');
  assert.equal(tlShort(125000), '1.250 ₺');
});

t('fiyat okuma', () => {
  assert.equal(parseMoney('42,50'), 4250);
  assert.equal(parseMoney('42.50'), 4250);
  assert.equal(parseMoney('42'), 4200);
  assert.equal(parseMoney('42,5'), 4250);
  assert.equal(parseMoney('1.250,00'), 125000);
  assert.equal(parseMoney('1,250.00'), 125000);
  assert.equal(parseMoney('1.250'), 125000);
  assert.equal(parseMoney('₺ 15'), 1500);
  assert.equal(parseMoney('15 TL'), 1500);
  assert.equal(parseMoney(42.5), 4250);
  assert.equal(parseMoney(0.1 + 0.2), 30);
  assert.equal(parseMoney(19.99), 1999);
  assert.equal(parseMoney(''), null);
  assert.equal(parseMoney('abc'), null);
  assert.equal(parseMoney('-5'), null);
  assert.equal(parseMoney('1,2,3'), null);
});

t('barkod ve QR tek biçim', () => {
  assert.equal(normalizeCode(' 8690000100015 '), '8690000100015');
  assert.equal(normalizeCode('08690000100015'), '8690000100015');
  assert.equal(normalizeCode('https://id.gs1.org/01/08690000100015'), '8690000100015');
  assert.equal(normalizeCode('https://marka.com.tr/01/08690000100015/10/ABC?x=1'), '8690000100015');
  assert.equal(normalizeCode('(01)08690000100015(17)271231'), '8690000100015');
  assert.equal(normalizeCode('\u001d010869000010001517271231'), '8690000100015');
  assert.equal(normalizeCode('0108690000100015'), '8690000100015');
  assert.equal(normalizeCode('036000291452'), '0036000291452'); // UPC-A
  assert.equal(normalizeCode('00000096385074'), '96385074'); // EAN-8 GTIN-14
  assert.equal(normalizeCode('96385074'), '96385074');
  assert.equal(normalizeCode('https://marka.com/kampanya'), 'https://marka.com/kampanya');
  assert.equal(normalizeCode(8690000100015 as unknown as string), '8690000100015');
  assert.equal(normalizeCode('8.690000100015E+12'), '8690000100015');
  assert.equal(normalizeCode(''), '');
});

const P = (id: number, code: string | null, name: string, price: number, stock: number, threshold = 10, quick = 0): Product => ({ id, code, name, price, stock, threshold, quick });
const products: Product[] = [
  P(1, '8690000100015', 'Süt 1 L', 4250, 4),
  P(2, null, 'Ekmek', 1500, 0, 10, 1),
  P(3, '8690000100022', 'Ayran 300 ml', 2000, 26),
  P(4, '8690000100039', 'Çikolata 80 g', 3500, 3),
];

t('gün sonu hesabı', () => {
  const sales: Sale[] = [
    { id: 1, created_at: '2026-11-13 08:15:00', total: 21700, item_count: 8 },
    { id: 2, created_at: '2026-11-13 18:40:00', total: 4500, item_count: 3 },
  ];
  const items: SaleItem[] = [
    { id: 1, sale_id: 1, product_id: 1, code: '8690000100015', name: 'Süt 1 L', unit_price: 4250, qty: 2, line_total: 8500, stock_taken: 2 },
    { id: 2, sale_id: 1, product_id: 2, code: null, name: 'Ekmek', unit_price: 1500, qty: 3, line_total: 4500, stock_taken: 3 },
    { id: 3, sale_id: 1, product_id: 3, code: '8690000100022', name: 'Ayran 300 ml', unit_price: 2000, qty: 1, line_total: 2000, stock_taken: 1 },
    { id: 4, sale_id: 1, product_id: 4, code: '8690000100039', name: 'Çikolata 80 g', unit_price: 3500, qty: 2, line_total: 7000, stock_taken: 2 },
    { id: 5, sale_id: 2, product_id: 2, code: null, name: 'Ekmek', unit_price: 1500, qty: 3, line_total: 4500, stock_taken: 3 },
  ];
  const r = buildDay('2026-11-13', sales, items, products);
  assert.equal(r.ciro, 26200);
  assert.equal(r.saleCount, 2);
  assert.equal(r.itemCount, 11);
  assert.equal(r.avg, 13100);
  assert.equal(r.hourly[8], 21700);
  assert.equal(r.hourly[18], 4500);
  assert.deepEqual(r.sold.map((x) => [x.name, x.qty, x.amount]), [
    ['Ekmek', 6, 9000],
    ['Süt 1 L', 2, 8500],
    ['Çikolata 80 g', 2, 7000],
    ['Ayran 300 ml', 1, 2000],
  ]);
  assert.deepEqual(r.low.map((p) => p.name), ['Ekmek', 'Çikolata 80 g', 'Süt 1 L']);
  const text = summaryText(r, 'Köşe Market');
  assert.match(text, /Köşe Market · Gün sonu 13\.11\.2026/);
  assert.match(text, /Ciro: 262,00 ₺ · 2 satış · 11 ürün/);
  assert.match(text, /Biten: Ekmek/);
  assert.match(text, /Azalan: Çikolata 80 g 3, Süt 1 L 4/);
  assert.deepEqual(hourRange(r.hourly), [8, 21]);
  assert.deepEqual(hourRange([...new Array(23).fill(0), 5]), [8, 23]);
  const html = reportHtml(r, 'Köşe <Market>');
  assert.match(html, /Köşe &lt;Market&gt;/);
  assert.match(html, /262,00 ₺/);
});

t('boş gün', () => {
  const r = buildDay('2026-11-14', [], [], []);
  assert.equal(r.avg, 0);
  assert.match(summaryText(r, ''), /Ciro: 0,00 ₺ · 0 satış/);
  assert.deepEqual(lowStock([P(9, null, 'A', 100, 10, 10)]), []);
});

t('Excel inceleme', () => {
  const rows: unknown[][] = [
    ['Ürün listesi'],
    ['Barkod', 'Ürün adı', 'Fiyat', 'Stok', 'Uyarı sınırı', 'Kasada tuş'],
    [8690000100060, 'Peynir 500 g', 165, 10, '', ''],
    ['8690000100077', 'Çay 1 kg', '210,00', '', 5, 'evet'],
    ['8690000100015', 'Süt 1 L', 45, 99, '', ''], // fiyatı değişen var olan ürün
    ['8690000100022', 'Ayran 300 ml', '20', '', '', ''], // değişmeyen
    ['', 'Simit', 15, 20, '', 'evet'],
    ['', 'Ekmek', 15, '', '', ''], // var olan barkodsuz, değişmeyen
    ['8690000100084', 'Bisküvi 150 g', '', 5, '', ''], // fiyat boş
    ['8690000100077', 'Çay tekrar', 1, 1, '', ''], // aynı barkod
    ['', '', '', '', '', ''], // boş satır
    ['8690000100091', '', 10, 1, '', ''], // ad boş
    ['8690000100107', 'Kola 1 L', 'abc', 1, '', ''], // fiyat okunamadı
  ];
  const a = analyzeRows(rows, products, 10);
  assert.equal(a.headerFound, true);
  assert.equal(a.newCount, 3);
  assert.equal(a.updateCount, 1);
  assert.equal(a.sameCount, 2);
  assert.deepEqual(a.problems.map((p) => p.row), [9, 10, 12, 13]);
  assert.match(a.problems[0].reason, /fiyat boş/);
  assert.match(a.problems[1].reason, /4\. satırda/);
  const peynir = a.items.find((i) => i.name === 'Peynir 500 g')!;
  assert.equal(peynir.code, '8690000100060');
  assert.equal(peynir.price, 16500);
  assert.equal(peynir.threshold, 10);
  const cay = a.items.find((i) => i.name === 'Çay 1 kg')!;
  assert.equal(cay.quick, 1);
  assert.equal(cay.stock, 0);
  assert.equal(cay.threshold, 5);
  const sut = a.items.find((i) => i.action === 'update')!;
  assert.equal(sut.existingId, 1);
  assert.equal(sut.priceChanged, true);
  assert.equal(a.totalAfter, 7);
});

t('Excel başlıksız ve sınır', () => {
  const rows: unknown[][] = [
    ['111', 'A', 1],
    ['222', 'B', 2],
    ['333', 'C', 3],
  ];
  const a = analyzeRows(rows, products, 10, 6); // 4 var, 2 yer kaldı
  assert.equal(a.headerFound, false);
  assert.equal(a.newCount, 2);
  assert.equal(a.problems.length, 1);
  assert.match(a.problems[0].reason, /6 ürün sınırı/);
});

t('dükkân kodu ve kasa kasa ciro', () => {
  const c = newShopCode();
  assert.equal(c.length, 10);
  assert.ok(isShopCode(c));
  assert.equal(cleanShopCode(' abcde-12345 '), 'ABCDE12345');
  assert.equal(cleanShopCode('ikl2m-9xyzq'), 'IKL2M9XYZQ');
  assert.equal(formatShopCode('ABCDE12345'), 'ABCDE-12345');
  assert.equal(isShopCode('ABCDE1234'), false);
  assert.equal(newUid().length, 20);
  const sales: Sale[] = [
    { id: 1, created_at: '2026-11-13 09:00:00', total: 1000, item_count: 1, device_name: 'Kasa 1' },
    { id: 2, created_at: '2026-11-13 10:00:00', total: 3000, item_count: 2, device_name: 'Kasa 2' },
    { id: 3, created_at: '2026-11-13 11:00:00', total: 500, item_count: 1, device_name: 'Kasa 1' },
  ];
  const r = buildDay('2026-11-13', sales, [], []);
  assert.deepEqual(r.byDevice, [
    { name: 'Kasa 2', total: 3000, count: 1 },
    { name: 'Kasa 1', total: 1500, count: 2 },
  ]);
  assert.match(summaryText(r, ''), /Kasalar: Kasa 2 30,00 ₺, Kasa 1 15,00 ₺/);
  assert.match(reportHtml(r, ''), /<h2>Kasalar<\/h2>/);
  const tek = buildDay('2026-11-13', [sales[0]], [], []);
  assert.doesNotMatch(summaryText(tek, ''), /Kasalar/);
});

t('tarihler', () => {
  assert.equal(longDate('2026-11-13'), '13 Kasım 2026 Cuma');
  assert.equal(addDays('2026-11-30', 1), '2026-12-01');
  assert.equal(addDays('2026-01-01', -1), '2025-12-31');
  const now = new Date(2026, 10, 13, 12, 0, 0);
  assert.equal(relativeStamp('2026-11-12 21:04:00', now), 'dün 21:04');
  assert.equal(relativeStamp('2026-11-13 09:10:00', now), 'bugün 09:10');
  assert.equal(relativeStamp('2026-11-01 09:10:00', now), '01.11.2026 09:10');
});

t('barkod üretme', () => {
  assert.equal(eanCheckDigit('400638133393'), 1);
  assert.equal(eanCheckDigit('590123412345'), 7);
  assert.ok(isEan13('4006381333931'));
  assert.ok(!isEan13('4006381333932'));
  assert.ok(!isEan13('400638133393'));
  // sırayla 0,1,2... veren sahte rastgele: ilk kod "alınmış", ikinci kod verilir
  let k = 0;
  const seq = () => ((k++ % 10) + 0.5) / 10;
  const first = newShopBarcode(() => false, seq);
  assert.equal(first, '200012345678' + eanCheckDigit('200012345678'));
  k = 0;
  const second = newShopBarcode((c) => c === first, seq);
  assert.notEqual(second, first);
  assert.ok(isEan13(second) && second.startsWith('200'));
  assert.ok(isShopMadeCode(second));
  assert.ok(!isShopMadeCode('8690000100022'));
  for (let i = 0; i < 200; i++) assert.ok(isShopMadeCode(newShopBarcode(() => false)));
});

t('barkod çizimi', () => {
  const m = ean13Modules('5901234123457');
  assert.equal(m.length, 95);
  assert.equal(m.slice(0, 3), '101');
  assert.equal(m.slice(45, 50), '01010');
  assert.equal(m.slice(92), '101');
  assert.equal(m.slice(3, 10), '0001011'); // 9, L
  assert.equal(m.slice(10, 17), '0100111'); // 0, G (ilk hane 5: LGGLLG)
  assert.equal(m.slice(50, 57), '1100110'); // 1, R
  const svg = ean13Svg('5901234123457', { module: 0.33, barH: 17, digitH: 3 });
  assert.match(svg, /^<svg[^>]*width="37\.29mm"/);
  assert.equal((svg.match(/<text /g) || []).length, 13);
});

t('etiket sayfası', () => {
  const s65 = sheetById('65');
  const s24 = sheetById('24');
  assert.equal(perPage(s65), 65);
  assert.equal(perPage(s24), 24);
  assert.equal(sheetById('yok').id, '65');
  assert.equal(pageCount(0, 10, s65), 0);
  assert.equal(pageCount(65, 0, s65), 1);
  assert.equal(pageCount(3, 64, s65), 2);
  const html = labelsHtml([{ name: 'Simit <taze>', code: '2000123456782', price: 1500 }, { name: 'Poğaça', code: '2000123456782', price: 2250 }, { name: 'Ekmek', code: '2000123456782', price: 125000 }], s65, 64);
  assert.equal((html.match(/class="page"/g) || []).length, 2);
  assert.equal((html.match(/class="l"/g) || []).length, 3);
  assert.match(html, /Simit &lt;taze&gt;/);
  assert.match(html, /class="p"[^>]*>15,00 ₺</);
  assert.match(html, />1.250,00 ₺</);
  // 65. etiket: 13. satır 5. sütun
  assert.match(html, /left:167\.05mm;top:265\.1mm/);
  // sayfadan taşan etiket yok, barkod ve ad etikete sığar
  for (const s of [s65, s24]) {
    assert.ok(s.left + (s.cols - 1) * s.dx + s.w <= 210.01, s.title + ' en');
    assert.ok(s.top + (s.rows - 1) * s.dy + s.h <= 297.01, s.title + ' boy');
    assert.ok(EAN13_WIDTH_MODULES * s.module <= s.w - 2 * s.pad, s.title + ' barkod sığar');
    assert.ok(contentHeight(s) <= s.h - 2 * s.pad, s.title + ' boy sığar');
    assert.ok('99.999,99 ₺'.length * 0.62 * s.priceH <= s.w - 2 * s.pad, s.title + ' uzun fiyat sığar');
    assert.ok(s.priceH >= 2 * s.nameH - 0.1, s.title + ' fiyat addan iki kat büyük');
  }
});

t('Excel: etiket barkodu verilmiş ürün adından bulunur', () => {
  const ex: Product[] = [{ id: 7, code: '2000123456782', name: 'Simit', price: 1500, stock: 3, threshold: 5, quick: 1 }];
  const r = analyzeRows([['Barkod', 'Ürün adı', 'Fiyat'], ['', 'Simit', '17,50']], ex, 10);
  assert.equal(r.newCount, 0);
  assert.equal(r.updateCount, 1);
  assert.equal(r.items[0].existingId, 7);
});

t('kamera: iki kez aynı okunmadan eklenmez', () => {
  // kareler: [kod, ms]; dönen: eklenen kodlar ve anları
  const run = (frames: [string, number][]) => {
    const g = createScanGate();
    return frames.filter(([c, ms]) => g(c, ms)).map(([c, ms]) => `${c}@${ms}`);
  };
  const every = (c: string, from: number, to: number, step = 100): [string, number][] => {
    const out: [string, number][] = [];
    for (let t = from; t <= to; t += step) out.push([c, t]);
    return out;
  };
  // tek kare: eklenmez (yanlış okuma)
  assert.deepEqual(run([['X', 0]]), []);
  // ikinci karede eklenir
  assert.deepEqual(run([['A', 0], ['A', 100]]), ['A@100']);
  // kamerada 3 sn durursa bir kez eklenir
  assert.deepEqual(run(every('A', 0, 3000)), ['A@100']);
  // arada bir kez yanlış okunan X eklenmez, doğrusu eklenir
  assert.deepEqual(run([['A', 0], ['X', 100], ['A', 200], ['A', 300]]), ['A@200']);
  // yanlış okuma 1 sn'den seyrek tekrarlanırsa yine eklenmez
  assert.deepEqual(run([['X', 0], ['X', 1500], ['X', 3000]]), []);
  // çekip 1,4 sn sonra yeniden tutunca ikinci kez eklenir
  assert.deepEqual(run([...every('A', 0, 200), ...every('A', 1600, 1800)]), ['A@100', 'A@1700']);
  // çok kısa çekip tutmak (kamerada duruyor sayılır): tekrar eklenmez
  assert.deepEqual(run([...every('A', 0, 200), ...every('A', 900, 1100)]), ['A@100']);
  // ardı ardına iki farklı ürün
  assert.deepEqual(run([...every('A', 0, 200), ...every('B', 1000, 1200)]), ['A@100', 'B@1100']);
  // seyrek kare veren yavaş telefon (500 ms arayla) da ekler
  assert.deepEqual(run(every('A', 0, 1000, 500)), ['A@500']);
});

console.log(`\n${n} test geçti`);
