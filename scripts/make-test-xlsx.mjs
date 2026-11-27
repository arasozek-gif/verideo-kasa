// Deneme için örnek ürün listesi: node scripts/make-test-xlsx.mjs -> deneme-urunler.xlsx
import * as XLSX from 'xlsx';
import { writeFileSync } from 'node:fs';

const rows = [
  ['Barkod', 'Ürün adı', 'Fiyat', 'Stok', 'Uyarı sınırı', 'Kasada tuş'],
  [8690000100015, 'Süt 1 L', 42.5, 4, 10, ''],
  [8690000100022, 'Ayran 300 ml', 20, 26, 10, ''],
  [8690000100039, 'Çikolata 80 g', 35, 3, 10, ''],
  [8690000100046, 'Makarna 500 g', 32, 31, 10, ''],
  [8690000100053, 'Su 0,5 L', 10, 48, 12, ''],
  ['', 'Ekmek', 15, 0, 10, 'Evet'],
  ['', 'Simit', 15, 20, 10, 'Evet'],
  ['', 'Gazete', 10, 12, 5, 'Evet'],
  ['', 'Poğaça', 20, 15, 5, 'Evet'],
  [8690000100060, 'Peynir 500 g', '', 5, '', ''],
  [8690000100022, 'Ayran tekrar', 20, 1, '', ''],
];
const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), 'Ürünler');
writeFileSync('deneme-urunler.xlsx', XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }));
console.log('deneme-urunler.xlsx yazıldı');
