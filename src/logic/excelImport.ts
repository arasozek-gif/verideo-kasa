// Excel'den gelen satırları inceler: hangileri yeni ürün, hangileri güncelleme, hangileri sorunlu.
// Satır dizisi biçimi: rows[satır][sütun] (SheetJS sheet_to_json(header:1) çıktısı).
import { normalizeCode } from './codes';
import { isShopMadeCode } from './barcode';
import { parseMoney } from './money';
import { Product, PRODUCT_LIMIT } from './types';

export type ImportItem = {
  row: number; // Excel satır numarası (1'den başlar)
  code: string | null;
  name: string;
  price: number;
  stock: number | null;
  threshold: number | null;
  quick: number | null;
  action: 'new' | 'update';
  existingId?: number;
  priceChanged?: boolean;
};

export type ImportProblem = { row: number; reason: string };

export type ImportAnalysis = {
  items: ImportItem[];
  newCount: number;
  updateCount: number;
  sameCount: number;
  problems: ImportProblem[];
  totalAfter: number;
  headerFound: boolean;
  dataRows: number;
};

type Col = 'code' | 'name' | 'price' | 'stock' | 'threshold' | 'quick';

export function norm(s: unknown): string {
  return String(s ?? '')
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's').replace(/ö/g, 'o').replace(/ç/g, 'c')
    .replace(/[^a-z0-9]/g, '');
}

const HEADERS: Record<Col, string[]> = {
  code: ['barkod', 'barkodno', 'barkodnumarasi', 'barcode', 'qr', 'qrkod', 'kod', 'barkodqr'],
  name: ['urunadi', 'urun', 'ad', 'adi', 'isim', 'urunismi', 'name', 'aciklama'],
  price: ['fiyat', 'fiyati', 'satisfiyati', 'satisfiyat', 'price', 'tutar', 'birimfiyat'],
  stock: ['stok', 'stokadedi', 'adet', 'miktar', 'stock', 'mevcut'],
  threshold: ['uyarisiniri', 'sinir', 'minstok', 'minimumstok', 'kritikstok', 'uyari', 'enaz'],
  quick: ['kasadatus', 'tus', 'hizlitus', 'kasatus'],
};

function findColumns(row: unknown[]): Partial<Record<Col, number>> | null {
  const map: Partial<Record<Col, number>> = {};
  row.forEach((cell, i) => {
    const n = norm(cell);
    if (!n) return;
    (Object.keys(HEADERS) as Col[]).forEach((col) => {
      if (map[col] === undefined && HEADERS[col].includes(n)) map[col] = i;
    });
  });
  return map.name !== undefined && (map.price !== undefined || map.code !== undefined) ? map : null;
}

const isEmpty = (v: unknown) => v === null || v === undefined || String(v).trim() === '';

function parseCount(v: unknown): number | null | 'bad' {
  if (isEmpty(v)) return null;
  const n = typeof v === 'number' ? v : Number(String(v).replace(/\s/g, '').replace(',', '.'));
  if (!isFinite(n) || n < 0) return 'bad';
  return Math.round(n);
}

function parseYesNo(v: unknown): number | null {
  if (isEmpty(v)) return null;
  const n = norm(v);
  if (['evet', 'e', '1', 'x', 'var', 'yes', 'true', 'acik'].includes(n)) return 1;
  if (['hayir', 'h', '0', 'yok', 'no', 'false', 'kapali'].includes(n)) return 0;
  return null;
}

export function analyzeRows(rows: unknown[][], existing: Product[], defaultThreshold: number, limit = PRODUCT_LIMIT): ImportAnalysis {
  // başlık satırını ilk 10 satırda ara
  let header = -1;
  let cols: Partial<Record<Col, number>> = { code: 0, name: 1, price: 2, stock: 3, threshold: 4, quick: 5 };
  for (let i = 0; i < Math.min(10, rows.length); i++) {
    const found = findColumns(rows[i] || []);
    if (found) {
      header = i;
      cols = found;
      break;
    }
  }

  const byCode = new Map<string, Product>();
  const byName = new Map<string, Product>();
  for (const p of existing) {
    if (p.code) byCode.set(p.code, p);
    else byName.set(norm(p.name), p);
  }
  // Uygulamanın etiket için barkod verdiği ürün, Excel'de barkodu boş satırla da adından bulunur
  for (const p of existing) {
    if (isShopMadeCode(p.code) && !byName.has(norm(p.name))) byName.set(norm(p.name), p);
  }

  const items: ImportItem[] = [];
  const problems: ImportProblem[] = [];
  const seenCodes = new Map<string, number>();
  const seenNames = new Map<string, number>();
  let newCount = 0, updateCount = 0, sameCount = 0, dataRows = 0;
  const room = Math.max(0, limit - existing.length);

  for (let i = header + 1; i < rows.length; i++) {
    const r = rows[i] || [];
    const get = (c: Col) => (cols[c] === undefined ? undefined : r[cols[c] as number]);
    if (r.every(isEmpty)) continue;
    dataRows++;
    const rowNo = i + 1;

    const name = String(get('name') ?? '').trim();
    const code = normalizeCode(get('code') as string) || null;
    if (!name) { problems.push({ row: rowNo, reason: 'ürün adı boş' }); continue; }
    if (name.length > 80) { problems.push({ row: rowNo, reason: 'ürün adı çok uzun' }); continue; }

    const rawPrice = get('price');
    if (isEmpty(rawPrice)) { problems.push({ row: rowNo, reason: 'fiyat boş' }); continue; }
    const price = parseMoney(rawPrice);
    if (price === null) { problems.push({ row: rowNo, reason: 'fiyat okunamadı' }); continue; }

    const stock = parseCount(get('stock'));
    if (stock === 'bad') { problems.push({ row: rowNo, reason: 'stok sayı değil' }); continue; }
    const threshold = parseCount(get('threshold'));
    if (threshold === 'bad') { problems.push({ row: rowNo, reason: 'uyarı sınırı sayı değil' }); continue; }
    const quick = parseYesNo(get('quick'));

    if (code) {
      if (seenCodes.has(code)) { problems.push({ row: rowNo, reason: `aynı barkod ${seenCodes.get(code)}. satırda da var` }); continue; }
      seenCodes.set(code, rowNo);
    } else {
      const nk = norm(name);
      if (seenNames.has(nk)) { problems.push({ row: rowNo, reason: `aynı barkodsuz ürün ${seenNames.get(nk)}. satırda da var` }); continue; }
      seenNames.set(nk, rowNo);
    }

    const ex = code ? byCode.get(code) : byName.get(norm(name));
    if (ex) {
      const changed =
        ex.name !== name || ex.price !== price ||
        (threshold !== null && ex.threshold !== threshold) ||
        (quick !== null && ex.quick !== quick);
      if (!changed) { sameCount++; continue; }
      items.push({ row: rowNo, code, name, price, stock, threshold, quick, action: 'update', existingId: ex.id, priceChanged: ex.price !== price });
      updateCount++;
    } else {
      if (newCount >= room) { problems.push({ row: rowNo, reason: `${limit} ürün sınırı doldu` }); continue; }
      items.push({ row: rowNo, code, name, price, stock: stock ?? 0, threshold: threshold ?? defaultThreshold, quick: quick ?? 0, action: 'new' });
      newCount++;
    }
  }

  return {
    items,
    newCount,
    updateCount,
    sameCount,
    problems,
    totalAfter: existing.length + newCount,
    headerFound: header >= 0,
    dataRows,
  };
}

export const TEMPLATE_HEADER = ['Barkod', 'Ürün adı', 'Fiyat', 'Stok', 'Uyarı sınırı', 'Kasada tuş'];
