// Telefondaki veritabanı (SQLite). İnternet gerekmez; her şey bu dosyada durur.
// Telefon bir dükkâna bağlıysa yapılan her değişiklik ayrıca "gönderilecekler" (outbox) listesine
// yazılır; eşitleme modülü bunları internet varken buluta gönderir.
import * as SQLite from 'expo-sqlite';
import { CartLine, Product, PRODUCT_LIMIT, Sale, SaleItem, StockMove } from './logic/types';
import { addDays, stamp } from './logic/dates';
import { ImportItem } from './logic/excelImport';
import { newUid } from './logic/ids';
import { newShopBarcode } from './logic/barcode';

const db = SQLite.openDatabaseSync('kasa.db');

function hasColumn(table: string, col: string): boolean {
  return db.getAllSync<{ name: string }>(`PRAGMA table_info(${table})`).some((c) => c.name === col);
}
function addColumn(table: string, col: string, def: string) {
  if (!hasColumn(table, col)) db.execSync(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`);
}

export function migrate() {
  db.execSync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE,
      name TEXT NOT NULL,
      price INTEGER NOT NULL,
      stock INTEGER NOT NULL DEFAULT 0,
      threshold INTEGER NOT NULL DEFAULT 10,
      quick INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sales (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      created_at TEXT NOT NULL,
      total INTEGER NOT NULL,
      item_count INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS sales_created ON sales(created_at);
    CREATE TABLE IF NOT EXISTS sale_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sale_id INTEGER NOT NULL,
      product_id INTEGER,
      code TEXT,
      name TEXT NOT NULL,
      unit_price INTEGER NOT NULL,
      qty INTEGER NOT NULL,
      line_total INTEGER NOT NULL,
      stock_taken INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS sale_items_sale ON sale_items(sale_id);
    CREATE TABLE IF NOT EXISTS stock_moves (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER,
      name TEXT NOT NULL,
      qty INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS stock_moves_created ON stock_moves(created_at);
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS outbox (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kind TEXT NOT NULL,
      doc_id TEXT NOT NULL,
      payload TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);
  // 2. sürüm: eşitleme için ortak kimlikler ve telefon adı
  addColumn('products', 'uid', 'TEXT');
  addColumn('sales', 'uid', 'TEXT');
  addColumn('sales', 'device_name', "TEXT NOT NULL DEFAULT ''");
  addColumn('sale_items', 'product_uid', 'TEXT');
  addColumn('stock_moves', 'uid', 'TEXT');
  addColumn('stock_moves', 'product_uid', 'TEXT');
  addColumn('stock_moves', 'device_name', "TEXT NOT NULL DEFAULT ''");
  db.execSync(`
    CREATE UNIQUE INDEX IF NOT EXISTS products_uid ON products(uid);
    CREATE UNIQUE INDEX IF NOT EXISTS sales_uid ON sales(uid);
    CREATE UNIQUE INDEX IF NOT EXISTS stock_moves_uid ON stock_moves(uid);
  `);
  for (const t of ['products', 'sales', 'stock_moves']) {
    for (const r of db.getAllSync<{ id: number }>(`SELECT id FROM ${t} WHERE uid IS NULL`)) {
      db.runSync(`UPDATE ${t} SET uid = ? WHERE id = ?`, newUid(), r.id);
    }
  }
  db.execSync(`
    UPDATE sale_items SET product_uid = (SELECT uid FROM products p WHERE p.id = sale_items.product_id) WHERE product_uid IS NULL AND product_id IS NOT NULL;
    UPDATE stock_moves SET product_uid = (SELECT uid FROM products p WHERE p.id = stock_moves.product_id) WHERE product_uid IS NULL AND product_id IS NOT NULL;
  `);
  if (!getSettings().deviceId) setSetting('deviceId', newUid());
}

// ---------- Ayarlar ----------
export type Settings = {
  shopName: string;
  waPhone: string;
  email: string;
  beep: boolean;
  vibrate: boolean;
  defaultThreshold: number;
  lastBackup: string;
  shopCode: string; // bağlı olunan dükkânın kodu ("" = tek başına)
  deviceId: string;
  deviceName: string;
  syncFrom: string; // satışların hangi günden beri dinlendiği
  slot: string; // dükkândaki telefon yuvası: "1", "2" ya da "3"
  cursorP: number; // en son görülen ürün değişikliğinin sunucu zamanı (ms)
  cursorS: number; // en son görülen satışın sunucu zamanı (ms)
  cursorM: number; // en son görülen mal girişinin sunucu zamanı (ms)
  lineage: string; // dükkânın kalıcı kimliği (kod yenilense de aynı kalır)
  historyFrom: string; // bu telefonda hangi günden beri satış geçmişi var ("" = hepsi)
  fetchedDays: string; // sunucudan bir kez getirilmiş eski günler (virgüllü)
  labelSheet: string; // etiket kâğıdı: "65" ya da "24"
};

export function getSettings(): Settings {
  const rows = db.getAllSync<{ key: string; value: string }>('SELECT key, value FROM settings');
  const m = new Map(rows.map((r) => [r.key, r.value]));
  return {
    shopName: m.get('shopName') ?? '',
    waPhone: m.get('waPhone') ?? '',
    email: m.get('email') ?? '',
    beep: (m.get('beep') ?? '1') === '1',
    vibrate: (m.get('vibrate') ?? '1') === '1',
    defaultThreshold: Number(m.get('defaultThreshold') ?? '10') || 0,
    lastBackup: m.get('lastBackup') ?? '',
    shopCode: m.get('shopCode') ?? '',
    deviceId: m.get('deviceId') ?? '',
    deviceName: m.get('deviceName') ?? '',
    syncFrom: m.get('syncFrom') ?? '',
    slot: m.get('slot') ?? '',
    cursorP: Number(m.get('cursorP') ?? '0') || 0,
    cursorS: Number(m.get('cursorS') ?? '0') || 0,
    cursorM: Number(m.get('cursorM') ?? '0') || 0,
    lineage: m.get('lineage') ?? '',
    historyFrom: m.get('historyFrom') ?? '',
    fetchedDays: m.get('fetchedDays') ?? '',
    labelSheet: m.get('labelSheet') ?? '65',
  };
}

export function setSetting(key: keyof Settings, value: string | number | boolean) {
  const v = typeof value === 'boolean' ? (value ? '1' : '0') : String(value);
  db.runSync('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', key, v);
  if (key === 'shopName' && isLinked()) enqueue('shop', '', { name: v });
}

export const isLinked = () => !!getSettings().shopCode;

// ---------- Gönderilecekler (outbox) ----------
export type OutboxRow = { id: number; kind: string; doc_id: string; payload: string; created_at: string };

function enqueue(kind: string, docId: string, payload: unknown) {
  if (!isLinked()) return;
  db.runSync('INSERT INTO outbox (kind, doc_id, payload, created_at) VALUES (?, ?, ?, ?)', kind, docId, JSON.stringify(payload), stamp());
  outboxListener?.();
}

let outboxListener: (() => void) | null = null;
export function onOutboxChange(fn: (() => void) | null) {
  outboxListener = fn;
}

export function outboxList(limit = 50): OutboxRow[] {
  return db.getAllSync<OutboxRow>('SELECT * FROM outbox ORDER BY id LIMIT ?', limit);
}
export function outboxCount(): number {
  return db.getFirstSync<{ n: number }>('SELECT COUNT(*) AS n FROM outbox')?.n ?? 0;
}
export function outboxDone(id: number) {
  db.runSync('DELETE FROM outbox WHERE id = ?', id);
}
export function outboxClear() {
  db.runSync('DELETE FROM outbox');
}

/** Henüz gönderilmemiş kendi işlemlerimizin bir ürünün stokuna etkisi */
function pendingDelta(productUid: string): { delta: number; absolute: boolean } {
  let delta = 0;
  let absolute = false;
  for (const r of db.getAllSync<OutboxRow>("SELECT * FROM outbox WHERE kind IN ('sale','saleUndo','move','product')")) {
    const p = JSON.parse(r.payload);
    if (r.kind === 'product' && r.doc_id === productUid && typeof p.stock === 'number') absolute = true;
    if (r.kind === 'sale') for (const it of p.items) if (it.p === productUid) delta -= it.qty;
    if (r.kind === 'saleUndo') for (const it of p.items) if (it.p === productUid) delta += it.qty;
    if (r.kind === 'move' && p.p === productUid) delta += p.qty;
  }
  return { delta, absolute };
}

// ---------- Ürünler ----------
const PCOLS = 'id, code, name, price, stock, threshold, quick, uid';

export function listProducts(): Product[] {
  return db.getAllSync<Product>(`SELECT ${PCOLS} FROM products`).sort((a, b) => a.name.localeCompare(b.name, 'tr'));
}

export function quickProducts(): Product[] {
  return listProducts().filter((p) => p.quick === 1);
}

export function productCount(): number {
  return db.getFirstSync<{ n: number }>('SELECT COUNT(*) AS n FROM products')?.n ?? 0;
}

export function getProduct(id: number): Product | null {
  return db.getFirstSync<Product>(`SELECT ${PCOLS} FROM products WHERE id = ?`, id);
}

export function findByCode(code: string): Product | null {
  return db.getFirstSync<Product>(`SELECT ${PCOLS} FROM products WHERE code = ?`, code);
}

function productPayload(p: Omit<Product, 'id'>, withStock: boolean) {
  const out: Record<string, unknown> = { code: p.code, name: p.name, price: p.price, threshold: p.threshold, quick: p.quick };
  if (withStock) out.stock = p.stock;
  return out;
}

export type ProductInput = Omit<Product, 'id'> & { id?: number };

/** Kaydeder; sorun varsa açıklayan bir hata metni döner, yoksa ürün kimliği */
export function saveProduct(p: ProductInput): { id: number } | { error: string } {
  if (p.code) {
    const other = findByCode(p.code);
    if (other && other.id !== p.id) return { error: `Bu barkod "${other.name}" ürününe ait.` };
  } else {
    const same = db.getFirstSync<Product>('SELECT id, name FROM products WHERE code IS NULL AND name = ? COLLATE NOCASE', p.name);
    if (same && same.id !== p.id) return { error: `"${same.name}" adlı barkodsuz bir ürün zaten var.` };
  }
  const now = stamp();
  if (p.id) {
    const old = getProduct(p.id);
    if (!old) return { error: 'Ürün bulunamadı.' };
    db.runSync(
      'UPDATE products SET code = ?, name = ?, price = ?, stock = ?, threshold = ?, quick = ?, updated_at = ? WHERE id = ?',
      p.code, p.name, p.price, p.stock, p.threshold, p.quick, now, p.id
    );
    enqueue('product', old.uid!, productPayload(p, old.stock !== p.stock));
    return { id: p.id };
  }
  if (productCount() >= PRODUCT_LIMIT) return { error: `En fazla ${PRODUCT_LIMIT} ürün kaydedilebilir.` };
  const uid = newUid();
  const r = db.runSync(
    'INSERT INTO products (code, name, price, stock, threshold, quick, created_at, updated_at, uid) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    p.code, p.name, p.price, p.stock, p.threshold, p.quick, now, now, uid
  );
  enqueue('product', uid, productPayload(p, true));
  return { id: Number(r.lastInsertRowId) };
}

/** Barkodsuz ürüne dükkân içi barkod verir (etiket için); ürünün barkodunu döner */
export function giveShopBarcode(id: number): string | null {
  const p = getProduct(id);
  if (!p) return null;
  if (p.code) return p.code;
  const code = newShopBarcode((c) => !!findByCode(c));
  const r = saveProduct({ ...p, code });
  return 'error' in r ? null : code;
}

export function deleteProduct(id: number) {
  const p = getProduct(id);
  db.runSync('DELETE FROM products WHERE id = ?', id);
  if (p?.uid) enqueue('productDelete', p.uid, {});
}

// ---------- Satış ----------
export function finishSale(cart: CartLine[]): number {
  let saleId = 0;
  const st = getSettings();
  db.withTransactionSync(() => {
    const total = cart.reduce((s, l) => s + l.price * l.qty, 0);
    const count = cart.reduce((s, l) => s + l.qty, 0);
    const uid = newUid();
    const created = stamp();
    const r = db.runSync(
      'INSERT INTO sales (created_at, total, item_count, uid, device_name) VALUES (?, ?, ?, ?, ?)',
      created, total, count, uid, st.deviceName
    );
    saleId = Number(r.lastInsertRowId);
    const items: { p: string | null; code: string | null; name: string; unit_price: number; qty: number; line_total: number }[] = [];
    for (const l of cart) {
      const p = getProduct(l.productId);
      if (p) db.runSync('UPDATE products SET stock = stock - ? WHERE id = ?', l.qty, p.id);
      db.runSync(
        'INSERT INTO sale_items (sale_id, product_id, code, name, unit_price, qty, line_total, stock_taken, product_uid) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        saleId, l.productId, l.code, l.name, l.price, l.qty, l.price * l.qty, p ? l.qty : 0, p?.uid ?? null
      );
      items.push({ p: p?.uid ?? null, code: l.code, name: l.name, unit_price: l.price, qty: l.qty, line_total: l.price * l.qty });
    }
    enqueue('sale', uid, { created_at: created, day: created.slice(0, 10), total, item_count: count, deviceName: st.deviceName, items });
  });
  return saleId;
}

/** Az önce bitirilen satışı geri alır, düşülen stoku geri koyar */
export function undoSale(saleId: number) {
  db.withTransactionSync(() => {
    const sale = db.getFirstSync<Sale>('SELECT * FROM sales WHERE id = ?', saleId);
    const items = db.getAllSync<SaleItem>('SELECT * FROM sale_items WHERE sale_id = ?', saleId);
    for (const it of items) {
      if (it.product_id && it.stock_taken > 0) db.runSync('UPDATE products SET stock = stock + ? WHERE id = ?', it.stock_taken, it.product_id);
    }
    db.runSync('DELETE FROM sale_items WHERE sale_id = ?', saleId);
    db.runSync('DELETE FROM sales WHERE id = ?', saleId);
    if (sale?.uid) {
      // satış henüz gönderilmediyse yalnız gönderilecekler listesinden çıkar
      const pending = db.getFirstSync<{ id: number }>("SELECT id FROM outbox WHERE kind = 'sale' AND doc_id = ?", sale.uid);
      if (pending) db.runSync('DELETE FROM outbox WHERE id = ?', pending.id);
      else enqueue('saleUndo', sale.uid, { items: items.filter((i) => i.product_uid && i.stock_taken > 0).map((i) => ({ p: i.product_uid, qty: i.stock_taken })) });
    }
  });
}

export function daySales(day: string): { sales: Sale[]; items: SaleItem[] } {
  const from = day + ' 00:00:00';
  const to = addDays(day, 1) + ' 00:00:00';
  const sales = db.getAllSync<Sale>('SELECT * FROM sales WHERE created_at >= ? AND created_at < ? ORDER BY created_at', from, to);
  const items = db.getAllSync<SaleItem>(
    'SELECT i.* FROM sale_items i JOIN sales s ON s.id = i.sale_id WHERE s.created_at >= ? AND s.created_at < ?',
    from, to
  );
  return { sales, items };
}

/** Bugünün cirosu (Kasa ekranı için) */
export function dayTotal(day: string): number {
  return db.getFirstSync<{ t: number }>(
    'SELECT COALESCE(SUM(total), 0) AS t FROM sales WHERE created_at >= ? AND created_at < ?',
    day + ' 00:00:00', addDays(day, 1) + ' 00:00:00'
  )?.t ?? 0;
}

// ---------- Stok ----------
export function addStock(productId: number, qty: number) {
  const p = getProduct(productId);
  if (!p || qty <= 0) return;
  const st = getSettings();
  db.withTransactionSync(() => {
    const uid = newUid();
    const created = stamp();
    db.runSync('UPDATE products SET stock = stock + ?, updated_at = ? WHERE id = ?', qty, created, productId);
    db.runSync(
      'INSERT INTO stock_moves (product_id, name, qty, created_at, uid, product_uid, device_name) VALUES (?, ?, ?, ?, ?, ?, ?)',
      productId, p.name, qty, created, uid, p.uid ?? null, st.deviceName
    );
    enqueue('move', uid, { p: p.uid, name: p.name, qty, created_at: created, day: created.slice(0, 10), deviceName: st.deviceName });
  });
}

export function dayMoves(day: string): StockMove[] {
  return db.getAllSync<StockMove>(
    'SELECT * FROM stock_moves WHERE created_at >= ? AND created_at < ? ORDER BY created_at DESC',
    day + ' 00:00:00', addDays(day, 1) + ' 00:00:00'
  );
}

// ---------- Excel'den toplu yükleme ----------
export function applyImport(items: ImportItem[]): number {
  let done = 0;
  const now = stamp();
  db.withTransactionSync(() => {
    for (const it of items) {
      if (it.action === 'update' && it.existingId) {
        const ex = getProduct(it.existingId);
        if (!ex) continue;
        const next = { ...ex, name: it.name, price: it.price, threshold: it.threshold ?? ex.threshold, quick: it.quick ?? ex.quick };
        db.runSync('UPDATE products SET name = ?, price = ?, threshold = ?, quick = ?, updated_at = ? WHERE id = ?', next.name, next.price, next.threshold, next.quick, now, ex.id);
        enqueue('product', ex.uid!, productPayload(next, false));
        done++;
      } else if (it.action === 'new') {
        if (productCount() >= PRODUCT_LIMIT) break;
        if (it.code && findByCode(it.code)) continue;
        const uid = newUid();
        const p = { code: it.code, name: it.name, price: it.price, stock: it.stock ?? 0, threshold: it.threshold ?? 10, quick: it.quick ?? 0 };
        db.runSync(
          'INSERT INTO products (code, name, price, stock, threshold, quick, created_at, updated_at, uid) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
          p.code, p.name, p.price, p.stock, p.threshold, p.quick, now, now, uid
        );
        enqueue('product', uid, productPayload(p, true));
        done++;
      }
    }
  });
  return done;
}

// ---------- Buluttan gelenler (dükkândaki öbür telefonlar) ----------
export type RemoteProduct = { code: string | null; name: string; price: number; stock?: number; threshold: number; quick: number; deleted?: boolean };

export function applyRemoteProduct(uid: string, r: RemoteProduct) {
  const local = db.getFirstSync<Product>(`SELECT ${PCOLS} FROM products WHERE uid = ?`, uid);
  if (r.deleted) {
    if (local) db.runSync('DELETE FROM products WHERE id = ?', local.id);
    return;
  }
  const pendingEdit = !!db.getFirstSync("SELECT id FROM outbox WHERE kind IN ('product','productDelete') AND doc_id = ?", uid);
  const { delta, absolute } = pendingDelta(uid);
  const remoteStock = typeof r.stock === 'number' ? r.stock : null;
  const now = stamp();
  if (local) {
    const stock = absolute || remoteStock === null ? local.stock : remoteStock + delta;
    if (pendingEdit) {
      db.runSync('UPDATE products SET stock = ? WHERE id = ?', stock, local.id);
    } else {
      // aynı barkod yerelde başka bir üründe varsa (iki telefon aynı anda eklediyse) yereldekini çıkar
      if (r.code) {
        const clash = findByCode(r.code);
        if (clash && clash.id !== local.id) mergeInto(clash, uid);
      }
      db.runSync(
        'UPDATE products SET code = ?, name = ?, price = ?, stock = ?, threshold = ?, quick = ?, updated_at = ? WHERE id = ?',
        r.code, r.name, r.price, stock, r.threshold, r.quick, now, local.id
      );
    }
    return;
  }
  // yeni ürün: aynı barkodlu yerel ürün varsa ona bu kimliği ver
  const clash = r.code ? findByCode(r.code) : db.getFirstSync<Product>(`SELECT ${PCOLS} FROM products WHERE code IS NULL AND name = ? COLLATE NOCASE`, r.name);
  if (clash) {
    const oldUid = clash.uid;
    db.runSync('UPDATE products SET uid = ?, name = ?, price = ?, threshold = ?, quick = ?, updated_at = ? WHERE id = ?', uid, r.name, r.price, r.threshold, r.quick, now, clash.id);
    if (remoteStock !== null) db.runSync('UPDATE products SET stock = ? WHERE id = ?', remoteStock + pendingDelta(uid).delta, clash.id);
    if (oldUid) renameUid(oldUid, uid);
    return;
  }
  db.runSync(
    'INSERT INTO products (code, name, price, stock, threshold, quick, created_at, updated_at, uid) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    r.code, r.name, r.price, (remoteStock ?? 0) + delta, r.threshold, r.quick, now, now, uid
  );
}

/** Yereldeki kopya ürünü buluttaki ürüne katar (satış kayıtları korunur) */
function mergeInto(dup: Product, keepUid: string) {
  const keep = db.getFirstSync<Product>(`SELECT ${PCOLS} FROM products WHERE uid = ?`, keepUid);
  if (!keep) return;
  db.runSync('UPDATE sale_items SET product_id = ?, product_uid = ? WHERE product_id = ?', keep.id, keepUid, dup.id);
  db.runSync('UPDATE stock_moves SET product_id = ?, product_uid = ? WHERE product_id = ?', keep.id, keepUid, dup.id);
  db.runSync('DELETE FROM products WHERE id = ?', dup.id);
  if (dup.uid) renameUid(dup.uid, keepUid);
}

/** Gönderilecekler listesinde ve kayıtlarda eski ürün kimliğini yenisiyle değiştirir */
function renameUid(oldUid: string, newUidValue: string) {
  db.runSync('UPDATE outbox SET payload = REPLACE(payload, ?, ?), doc_id = CASE WHEN doc_id = ? THEN ? ELSE doc_id END', oldUid, newUidValue, oldUid, newUidValue);
  db.runSync('UPDATE sale_items SET product_uid = ? WHERE product_uid = ?', newUidValue, oldUid);
  db.runSync('UPDATE stock_moves SET product_uid = ? WHERE product_uid = ?', newUidValue, oldUid);
}

export type RemoteSale = {
  created_at: string;
  total: number;
  item_count: number;
  deviceName?: string;
  items: { p: string | null; code: string | null; name: string; unit_price: number; qty: number; line_total: number }[];
};

export function applyRemoteSale(uid: string, r: RemoteSale) {
  if (db.getFirstSync('SELECT id FROM sales WHERE uid = ?', uid)) return;
  if (db.getFirstSync("SELECT id FROM outbox WHERE kind = 'saleUndo' AND doc_id = ?", uid)) return;
  db.withTransactionSync(() => {
    const s = db.runSync(
      'INSERT INTO sales (created_at, total, item_count, uid, device_name) VALUES (?, ?, ?, ?, ?)',
      r.created_at, r.total, r.item_count, uid, r.deviceName ?? ''
    );
    const saleId = Number(s.lastInsertRowId);
    for (const it of r.items || []) {
      const p = it.p ? db.getFirstSync<{ id: number }>('SELECT id FROM products WHERE uid = ?', it.p) : null;
      db.runSync(
        'INSERT INTO sale_items (sale_id, product_id, code, name, unit_price, qty, line_total, stock_taken, product_uid) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        saleId, p?.id ?? null, it.code, it.name, it.unit_price, it.qty, it.line_total, it.qty, it.p
      );
    }
  });
}

export function removeRemoteSale(uid: string) {
  const s = db.getFirstSync<{ id: number }>('SELECT id FROM sales WHERE uid = ?', uid);
  if (!s) return;
  db.runSync('DELETE FROM sale_items WHERE sale_id = ?', s.id);
  db.runSync('DELETE FROM sales WHERE id = ?', s.id);
}

export type RemoteMove = { p: string | null; name: string; qty: number; created_at: string; deviceName?: string };

export function applyRemoteMove(uid: string, r: RemoteMove) {
  if (db.getFirstSync('SELECT id FROM stock_moves WHERE uid = ?', uid)) return;
  const p = r.p ? db.getFirstSync<{ id: number }>('SELECT id FROM products WHERE uid = ?', r.p) : null;
  db.runSync(
    'INSERT INTO stock_moves (product_id, name, qty, created_at, uid, product_uid, device_name) VALUES (?, ?, ?, ?, ?, ?, ?)',
    p?.id ?? null, r.name, r.qty, r.created_at, uid, r.p, r.deviceName ?? ''
  );
}

/** Dükkâna katılırken bu telefondaki ürün ve satışları siler (dükkândakiler gelecek) */
export function wipeLocalData() {
  db.execSync('DELETE FROM products; DELETE FROM sales; DELETE FROM sale_items; DELETE FROM stock_moves; DELETE FROM outbox;');
}

/** Dükkân kurulmadan önceki adsız satış ve mal girişlerine bu telefonun adını yaz */
export function fillDeviceName(name: string) {
  db.runSync("UPDATE sales SET device_name = ? WHERE device_name = ''", name);
  db.runSync("UPDATE stock_moves SET device_name = ? WHERE device_name = ''", name);
}

/** Buluta yüklenecekler: bütün ürünler + verilen günden beri satışlar ve mal girişleri */
export function allForUpload(sinceDay: string) {
  const from = sinceDay + ' 00:00:00';
  const products = db.getAllSync<Product & { uid: string }>(`SELECT ${PCOLS} FROM products`);
  const sales = db.getAllSync<Sale & { uid: string }>('SELECT * FROM sales WHERE created_at >= ?', from);
  const items = db.getAllSync<SaleItem>('SELECT i.* FROM sale_items i JOIN sales s ON s.id = i.sale_id WHERE s.created_at >= ?', from);
  const moves = db.getAllSync<StockMove & { uid: string }>('SELECT * FROM stock_moves WHERE created_at >= ?', from);
  return { products, sales, items, moves };
}

/** Bu telefonda o güne ait satış var mı */
export function hasSalesOn(day: string): boolean {
  return !!db.getFirstSync('SELECT id FROM sales WHERE created_at >= ? AND created_at < ? LIMIT 1', day + ' 00:00:00', addDays(day, 1) + ' 00:00:00');
}

// ---------- Yedek ----------
export type Backup = {
  app: 'VERIDEO Kasa';
  format: 1;
  created: string;
  products: (Product & { created_at?: string; updated_at?: string })[];
  sales: Sale[];
  sale_items: SaleItem[];
  stock_moves: StockMove[];
  settings: { key: string; value: string }[];
};

const LOCAL_ONLY = ['lastBackup', 'shopCode', 'deviceId', 'deviceName', 'syncFrom', 'slot', 'cursorP', 'cursorS', 'cursorM', 'lineage', 'historyFrom', 'fetchedDays'];

export function exportAll(): Backup {
  return {
    app: 'VERIDEO Kasa',
    format: 1,
    created: stamp(),
    products: db.getAllSync('SELECT * FROM products'),
    sales: db.getAllSync('SELECT * FROM sales'),
    sale_items: db.getAllSync('SELECT * FROM sale_items'),
    stock_moves: db.getAllSync('SELECT * FROM stock_moves'),
    settings: db
      .getAllSync<{ key: string; value: string }>('SELECT key, value FROM settings')
      .filter((s) => !LOCAL_ONLY.includes(s.key)),
  };
}

export function isBackup(x: any): x is Backup {
  return !!x && x.app === 'VERIDEO Kasa' && x.format === 1 && Array.isArray(x.products) && Array.isArray(x.sales) && Array.isArray(x.sale_items);
}

export function importAll(b: Backup) {
  const now = stamp();
  db.withTransactionSync(() => {
    db.execSync('DELETE FROM products; DELETE FROM sales; DELETE FROM sale_items; DELETE FROM stock_moves; DELETE FROM outbox;');
    for (const p of b.products) {
      db.runSync(
        'INSERT INTO products (id, code, name, price, stock, threshold, quick, created_at, updated_at, uid) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        p.id, p.code ?? null, String(p.name), Number(p.price) || 0, Number(p.stock) || 0, Number(p.threshold) || 0, p.quick ? 1 : 0, p.created_at ?? now, p.updated_at ?? now, p.uid ?? newUid()
      );
    }
    for (const s of b.sales) {
      db.runSync('INSERT INTO sales (id, created_at, total, item_count, uid, device_name) VALUES (?, ?, ?, ?, ?, ?)', s.id, s.created_at, s.total, s.item_count, s.uid ?? newUid(), s.device_name ?? '');
    }
    for (const i of b.sale_items) {
      db.runSync(
        'INSERT INTO sale_items (id, sale_id, product_id, code, name, unit_price, qty, line_total, stock_taken, product_uid) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        i.id, i.sale_id, i.product_id ?? null, i.code ?? null, i.name, i.unit_price, i.qty, i.line_total, i.stock_taken ?? 0, i.product_uid ?? null
      );
    }
    for (const m of b.stock_moves || []) {
      db.runSync(
        'INSERT INTO stock_moves (id, product_id, name, qty, created_at, uid, product_uid, device_name) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        m.id, m.product_id ?? null, m.name, m.qty, m.created_at, m.uid ?? newUid(), m.product_uid ?? null, m.device_name ?? ''
      );
    }
    for (const s of b.settings || []) {
      if (LOCAL_ONLY.includes(s.key)) continue;
      db.runSync('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', s.key, s.value);
    }
  });
  // eski yedeklerde ortak kimlik olmayan satırların kimlik bağlarını tamamla
  migrate();
}
