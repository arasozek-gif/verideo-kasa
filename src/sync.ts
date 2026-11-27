// Dükkân eşitlemesi: aynı dükkân koduna bağlı telefonlar (en fazla 3) ürünleri, stoku, satışları ve
// mal girişlerini Firebase (Firestore) üzerinden paylaşır. Telefon internetsizken de çalışır; yapılanlar
// "gönderilecekler" listesinde bekler ve bağlantı gelince gönderilir.
// Kotayı korumak için telefonlar açılışta her şeyi baştan okumaz, yalnız son görülenden sonra değişenleri okur.
import { useSyncExternalStore } from 'react';
import { getApps, initializeApp } from 'firebase/app';
import {
  collection, deleteDoc, doc, Firestore, getDocFromServer, getDocsFromServer, increment, initializeFirestore,
  memoryLocalCache, onSnapshot, query, QueryDocumentSnapshot, runTransaction, serverTimestamp, setDoc, Timestamp,
  Unsubscribe, where, writeBatch,
} from 'firebase/firestore';
import { FIREBASE } from './config';
import {
  allForUpload, applyRemoteMove, applyRemoteProduct, applyRemoteSale, fillDeviceName, getSettings, hasSalesOn, onOutboxChange,
  outboxClear, outboxCount, outboxDone, outboxList, OutboxRow, RemoteMove, RemoteProduct, RemoteSale,
  removeRemoteSale, setSetting, wipeLocalData,
} from './db';
import { addDays, dayKey, stamp } from './logic/dates';
import { isShopCode, newShopCode, newUid } from './logic/ids';

export const MAX_PHONES = 3;
const HISTORY_DAYS = 30; // buluta taşınan / yeni telefona getirilen satış geçmişi
const SLOTS = ['1', '2', '3'];
const MARGIN = 2 * 60 * 1000; // saat farklarına karşı 2 dakika geriden oku

// ---------- durum ----------
export type SyncStatus = { linked: boolean; online: boolean; pending: number; error: string | null };
let status: SyncStatus = { linked: false, online: false, pending: 0, error: null };
const subs = new Set<() => void>();

function setStatus(p: Partial<SyncStatus>) {
  status = { ...status, ...p };
  subs.forEach((f) => f());
}
export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => status
  );
}

export const firebaseReady = () => !!FIREBASE.apiKey && !!FIREBASE.projectId;

let fs: Firestore | null = null;
function store(): Firestore {
  if (!fs) {
    const app = getApps()[0] ?? initializeApp({ apiKey: FIREBASE.apiKey, projectId: FIREBASE.projectId });
    fs = initializeFirestore(app, { experimentalForceLongPolling: true, localCache: memoryLocalCache() });
  }
  return fs;
}
const shopRef = (code: string) => doc(store(), 'shops', code);
const col = (code: string, name: string) => collection(store(), 'shops', code, name);
const slotRef = (code: string, slot: string) => doc(store(), 'shops', code, 'devices', slot);

// ---------- telefon yuvaları (en fazla 3 telefon) ----------
class FullError extends Error {}

/** Bu telefona dükkânda bir yuva ayırır (zaten varsa onu kullanır). Yuva numarasını döner. */
async function claimSlot(code: string, deviceId: string, name: string): Promise<string> {
  const fsx = store();
  return runTransaction(fsx, async (tx) => {
    const snaps = [];
    for (const s of SLOTS) snaps.push(await tx.get(slotRef(code, s)));
    const mine = snaps.find((d) => d.exists() && d.data().deviceId === deviceId);
    const slot = mine ? mine.id : snaps.find((d) => !d.exists())?.id;
    if (!slot) throw new FullError(`Bu dükkâna en fazla ${MAX_PHONES} telefon bağlanabilir. Yeni telefon eklemek için bağlı bir telefonda Ayarlar → Bağlı telefonlar'dan kullanılmayan telefonu çıkarın.`);
    tx.set(slotRef(code, slot), { deviceId, name, lastSeen: serverTimestamp() });
    return slot;
  });
}

/** Açılışta: yuva hâlâ bu telefonun mu? Değilse telefon dükkândan çıkarılmıştır. */
async function confirmSlot(code: string, slot: string, deviceId: string, name: string): Promise<boolean> {
  const fsx = store();
  return runTransaction(fsx, async (tx) => {
    const ref = slotRef(code, slot);
    const d = await tx.get(ref);
    if (!d.exists() || d.data().deviceId !== deviceId) return false;
    tx.update(ref, { name, lastSeen: serverTimestamp() });
    return true;
  });
}

// ---------- dinleme ----------
let unsubs: Unsubscribe[] = [];
let timer: ReturnType<typeof setInterval> | null = null;
let onDataCb: (() => void) | null = null;
let onKickedCb: (() => void) | null = null;
let changeTimer: ReturnType<typeof setTimeout> | null = null;
let generation = 0;

function dataChanged() {
  // art arda gelen değişiklikleri tek yenilemede topla
  if (changeTimer) return;
  changeTimer = setTimeout(() => {
    changeTimer = null;
    onDataCb?.();
  }, 150);
}

export function stopSync() {
  generation++;
  unsubs.forEach((u) => u());
  unsubs = [];
  if (timer) clearInterval(timer);
  timer = null;
  onOutboxChange(null);
  setStatus({ linked: false, online: false, pending: 0 });
}

/** Telefon dükkândan çıkarıldıysa: bağlantıyı kes, telefon tek başına çalışmaya devam etsin */
function kicked() {
  stopSync();
  outboxClear();
  setSetting('shopCode', '');
  setSetting('slot', '');
  resetCursors();
  onKickedCb?.();
  onDataCb?.();
}

function resetCursors() {
  setSetting('cursorP', 0);
  setSetting('cursorS', 0);
  setSetting('cursorM', 0);
}

function millis(v: unknown): number {
  return v && typeof (v as Timestamp).toMillis === 'function' ? (v as Timestamp).toMillis() : 0;
}

export function startSync(onData: () => void, onKicked?: () => void) {
  stopSync();
  onDataCb = onData;
  if (onKicked) onKickedCb = onKicked;
  const st = getSettings();
  if (!st.shopCode || !firebaseReady()) return;
  const code = st.shopCode;
  const yesterday = addDays(dayKey(), -1);
  const from = st.syncFrom && st.syncFrom < yesterday ? st.syncFrom : yesterday;
  setStatus({ linked: true, pending: outboxCount(), error: null });
  const onErr = (e: Error) => setStatus({ error: e.message });

  const gen = ++generation;
  // yuvası silinirse (öbür telefondan "Çıkar") bağlantıyı hemen kes
  const watchSlot = (slot: string) => {
    if (gen !== generation) return; // bu arada eşitleme yeniden başlatıldı
    unsubs.push(
      onSnapshot(slotRef(code, slot), (d) => {
        if (d.metadata.fromCache) return;
        if (!d.exists() || d.data().deviceId !== st.deviceId) kicked();
      }, onErr)
    );
  };
  if (st.slot) {
    watchSlot(st.slot);
    confirmSlot(code, st.slot, st.deviceId, st.deviceName)
      .then((ok) => {
        if (!ok) kicked();
      })
      .catch(() => {});
  } else {
    // eski sürümden gelen telefona yuva ayır
    claimSlot(code, st.deviceId, st.deviceName)
      .then((s) => {
        setSetting('slot', s);
        watchSlot(s);
      })
      .catch((e) => {
        if (e instanceof FullError) kicked();
      });
  }

  // ürünler: ilk kez tamamı, sonra yalnız değişenler
  let cursorP = st.cursorP;
  const pq = cursorP ? query(col(code, 'products'), where('updatedAt', '>', Timestamp.fromMillis(cursorP - MARGIN))) : col(code, 'products');
  unsubs.push(
    onSnapshot(pq, { includeMetadataChanges: true }, (snap) => {
      const online = !snap.metadata.fromCache;
      let changed = false;
      for (const ch of snap.docChanges()) {
        if (ch.type === 'removed') continue;
        applyRemoteProduct(ch.doc.id, ch.doc.data() as RemoteProduct);
        cursorP = Math.max(cursorP, millis(ch.doc.data().updatedAt));
        changed = true;
      }
      if (changed) {
        setSetting('cursorP', cursorP);
        dataChanged();
      }
      if (online !== status.online) setStatus({ online, error: online ? null : status.error });
      if (online) {
        setSetting('syncFrom', yesterday);
        flush();
      }
    }, onErr)
  );

  // satışlar ve mal girişleri: ilk kez son günlerinkiler, sonra yalnız yeni gelenler
  const watch = (name: 'sales' | 'moves', key: 'cursorS' | 'cursorM', apply: (d: QueryDocumentSnapshot) => void, remove?: (id: string) => void) => {
    let cursor = st[key];
    const q = cursor
      ? query(col(code, name), where('at', '>', Timestamp.fromMillis(cursor - MARGIN)))
      : query(col(code, name), where('day', '>=', from));
    unsubs.push(
      onSnapshot(q, (snap) => {
        for (const ch of snap.docChanges()) {
          if (ch.type === 'removed') remove?.(ch.doc.id);
          else {
            apply(ch.doc);
            cursor = Math.max(cursor, millis(ch.doc.data().at));
          }
        }
        if (snap.docChanges().length) {
          if (cursor) setSetting(key, cursor);
          dataChanged();
        }
      }, onErr)
    );
  };
  watch('sales', 'cursorS', (d) => applyRemoteSale(d.id, d.data() as RemoteSale), removeRemoteSale);
  watch('moves', 'cursorM', (d) => applyRemoteMove(d.id, d.data() as RemoteMove));

  onOutboxChange(() => {
    setStatus({ pending: outboxCount() });
    setTimeout(flush, 300);
  });
  timer = setInterval(flush, 8000);
}

// ---------- gönderme ----------
let flushing = false;

async function pushRow(code: string, row: OutboxRow, deviceId: string) {
  const p = JSON.parse(row.payload);
  const fsx = store();
  const pref = (uid: string) => doc(fsx, 'shops', code, 'products', uid);
  const stockChange = (n: number) => ({ stock: increment(n), updatedAt: serverTimestamp() });
  switch (row.kind) {
    case 'product':
      await setDoc(pref(row.doc_id), { ...p, deleted: false, updatedAt: serverTimestamp(), by: deviceId }, { merge: true });
      return;
    case 'productDelete':
      await setDoc(pref(row.doc_id), { deleted: true, updatedAt: serverTimestamp(), by: deviceId }, { merge: true });
      return;
    case 'sale':
      await runTransaction(fsx, async (tx) => {
        const ref = doc(fsx, 'shops', code, 'sales', row.doc_id);
        if ((await tx.get(ref)).exists()) return; // daha önce gönderilmiş
        tx.set(ref, { ...p, device: deviceId, at: serverTimestamp() });
        for (const it of p.items) if (it.p) tx.set(pref(it.p), stockChange(-it.qty), { merge: true });
      });
      return;
    case 'saleUndo':
      await runTransaction(fsx, async (tx) => {
        const ref = doc(fsx, 'shops', code, 'sales', row.doc_id);
        if (!(await tx.get(ref)).exists()) return;
        tx.delete(ref);
        for (const it of p.items) if (it.p) tx.set(pref(it.p), stockChange(it.qty), { merge: true });
      });
      return;
    case 'move':
      await runTransaction(fsx, async (tx) => {
        const ref = doc(fsx, 'shops', code, 'moves', row.doc_id);
        if ((await tx.get(ref)).exists()) return;
        tx.set(ref, { ...p, device: deviceId, at: serverTimestamp() });
        if (p.p) tx.set(pref(p.p), stockChange(p.qty), { merge: true });
      });
      return;
    case 'shop':
      await setDoc(shopRef(code), { name: p.name }, { merge: true });
      return;
  }
}

export async function flush() {
  const st = getSettings();
  if (flushing || !st.shopCode || !status.online) return;
  flushing = true;
  try {
    for (;;) {
      const rows = outboxList(20);
      if (!rows.length) break;
      for (const r of rows) {
        await pushRow(st.shopCode, r, st.deviceId);
        outboxDone(r.id);
        setStatus({ pending: outboxCount() });
      }
    }
    setStatus({ error: null });
  } catch (e: any) {
    setStatus({ error: e?.message ?? 'Gönderilemedi' });
  } finally {
    flushing = false;
    setStatus({ pending: outboxCount() });
  }
}

// ---------- dükkân oluşturma / katılma ----------
function friendly(e: any): Error {
  if (e instanceof FullError) return e;
  const m = String(e?.message ?? e);
  if (/offline|unavailable|network|Failed to get/i.test(m)) return new Error('İnternet bağlantısı gerekli. Mobil veriyi ya da Wi-Fi\'ı açıp tekrar deneyin.');
  if (/permission/i.test(m)) return new Error('Sunucu izin vermedi. Firestore kuralları güncel mi?');
  return new Error(m);
}

/** Bu telefondaki ürünleri ve son 30 günün satış/mal girişlerini verilen dükkân koduna yükler */
async function uploadAll(code: string, deviceName: string) {
  const fsx = store();
  const { products, sales, items, moves } = allForUpload(addDays(dayKey(), -HISTORY_DAYS));
  const itemsBySale = new Map<number, typeof items>();
  for (const it of items) itemsBySale.set(it.sale_id, [...(itemsBySale.get(it.sale_id) || []), it]);
  const writes: [ReturnType<typeof doc>, Record<string, unknown>][] = [];
  for (const p of products) {
    writes.push([doc(fsx, 'shops', code, 'products', p.uid), { code: p.code, name: p.name, price: p.price, stock: p.stock, threshold: p.threshold, quick: p.quick, deleted: false, updatedAt: serverTimestamp() }]);
  }
  for (const s of sales) {
    const its = (itemsBySale.get(s.id) || []).map((i) => ({ p: i.product_uid ?? null, code: i.code, name: i.name, unit_price: i.unit_price, qty: i.qty, line_total: i.line_total }));
    writes.push([doc(fsx, 'shops', code, 'sales', s.uid), { created_at: s.created_at, day: s.created_at.slice(0, 10), total: s.total, item_count: s.item_count, deviceName: s.device_name || deviceName, items: its, at: serverTimestamp() }]);
  }
  for (const m of moves) {
    writes.push([doc(fsx, 'shops', code, 'moves', m.uid), { p: m.product_uid ?? null, name: m.name, qty: m.qty, created_at: m.created_at, day: m.created_at.slice(0, 10), deviceName: m.device_name || deviceName, at: serverTimestamp() }]);
  }
  for (let i = 0; i < writes.length; i += 400) {
    const b = writeBatch(fsx);
    for (const [ref, data] of writes.slice(i, i + 400)) b.set(ref, data);
    await b.commit();
  }
}

/** Yeni dükkân kodu açar, bu telefonu 1. yuvaya koyar ve ürünlerle son 30 günü yükler */
async function openShop(deviceName: string, lineage: string): Promise<string> {
  const st = getSettings();
  let code = newShopCode();
  for (let i = 0; i < 3 && (await getDocFromServer(shopRef(code))).exists(); i++) code = newShopCode();
  await setDoc(shopRef(code), { name: st.shopName, created_at: stamp(), lineage });
  const slot = await claimSlot(code, st.deviceId, deviceName);
  fillDeviceName(deviceName);
  await uploadAll(code, deviceName);
  setSetting('slot', slot);
  return code;
}

export async function createShop(deviceName: string): Promise<string> {
  if (!firebaseReady()) throw new Error('Firebase bilgileri henüz uygulamaya girilmedi.');
  try {
    const lineage = newUid();
    const code = await openShop(deviceName, lineage);
    setSetting('deviceName', deviceName);
    setSetting('lineage', lineage);
    setSetting('historyFrom', ''); // geçmişin tamamı bu telefonda
    setSetting('syncFrom', addDays(dayKey(), -1));
    resetCursors();
    outboxClear();
    setSetting('shopCode', code);
    return code;
  } catch (e) {
    throw friendly(e);
  }
}

export type ShopInfo = { name: string; keepsLocal: boolean };

/** Kodu doğrular. keepsLocal: bu telefon aynı dükkânın eski kodundaydı, geçmişi silinmeyecek. */
export async function checkShop(code: string): Promise<ShopInfo> {
  if (!firebaseReady()) throw new Error('Firebase bilgileri henüz uygulamaya girilmedi.');
  if (!isShopCode(code)) throw new Error('Dükkân kodu 10 harf/rakam olmalı.');
  try {
    const s = await getDocFromServer(shopRef(code));
    if (!s.exists()) throw new Error('Bu kodla bir dükkân bulunamadı. Kodu kontrol edin.');
    const lineage = String(s.data().lineage ?? '');
    const mine = getSettings().lineage;
    return { name: String(s.data().name ?? ''), keepsLocal: !!lineage && lineage === mine };
  } catch (e) {
    throw friendly(e);
  }
}

async function shopLineage(code: string): Promise<string> {
  const s = await getDocFromServer(shopRef(code));
  return String(s.data()?.lineage ?? '');
}

/** Dükkânda boş yer var mı (katılmadan önce, telefondaki bilgiler silinmeden bakmak için) */
export async function hasRoom(code: string): Promise<boolean> {
  const st = getSettings();
  try {
    const snap = await getDocsFromServer(col(code, 'devices'));
    const used = snap.docs.filter((d) => SLOTS.includes(d.id));
    return used.length < MAX_PHONES || used.some((d) => d.data().deviceId === st.deviceId);
  } catch (e) {
    throw friendly(e);
  }
}

export async function joinShop(code: string, deviceName: string) {
  const info = await checkShop(code);
  const st = getSettings();
  let slot: string;
  let lineage: string;
  try {
    slot = await claimSlot(code, st.deviceId, deviceName);
    lineage = await shopLineage(code);
  } catch (e) {
    throw friendly(e);
  }
  stopSync();
  const since = addDays(dayKey(), -HISTORY_DAYS);
  if (info.keepsLocal) {
    // aynı dükkânın yenilenmiş kodu: telefondaki geçmiş kalır, yalnız eksikler gelir
    outboxClear();
  } else {
    wipeLocalData();
    setSetting('historyFrom', since);
  }
  setSetting('lineage', lineage);
  setSetting('fetchedDays', '');
  setSetting('shopName', info.name);
  setSetting('deviceName', deviceName);
  setSetting('slot', slot);
  setSetting('syncFrom', since); // son 30 günün satışlarını getir
  resetCursors();
  setSetting('shopCode', code);
}

export function leaveShop() {
  const st = getSettings();
  stopSync();
  outboxClear();
  // yuvayı boşalt (internet yoksa öbür telefonlardan "Çıkar" ile boşaltılabilir)
  if (st.shopCode && st.slot && firebaseReady()) {
    const ref = slotRef(st.shopCode, st.slot);
    runTransaction(store(), async (tx) => {
      const d = await tx.get(ref);
      if (d.exists() && d.data().deviceId === st.deviceId) tx.delete(ref);
    }).catch(() => {});
  }
  setSetting('shopCode', '');
  setSetting('slot', '');
  setSetting('syncFrom', '');
  resetCursors();
}

export type Device = { slot: string; deviceId: string; name: string; lastSeen: Date | null };

export async function listDevices(): Promise<Device[]> {
  const st = getSettings();
  if (!st.shopCode) return [];
  try {
    const snap = await getDocsFromServer(col(st.shopCode, 'devices'));
    return snap.docs
      .filter((d) => SLOTS.includes(d.id))
      .map((d) => ({ slot: d.id, deviceId: String(d.data().deviceId ?? ''), name: String(d.data().name ?? ''), lastSeen: d.data().lastSeen?.toDate?.() ?? null }))
      .sort((a, b) => a.slot.localeCompare(b.slot));
  } catch (e) {
    throw friendly(e);
  }
}

/** Öbür bir telefonu dükkândan çıkarır; o telefon bağlantısını kendiliğinden keser, yeri boşalır */
export async function removeDevice(slot: string) {
  const st = getSettings();
  if (!st.shopCode) return;
  try {
    await deleteDoc(slotRef(st.shopCode, slot));
  } catch (e) {
    throw friendly(e);
  }
}

export async function renameDevice(name: string) {
  setSetting('deviceName', name);
  const st = getSettings();
  if (st.shopCode && st.slot && firebaseReady()) {
    confirmSlot(st.shopCode, st.slot, st.deviceId, name).catch(() => {});
  }
}

/**
 * Yeni dükkân kodu: kaybolan telefon ya da ayrılan çalışan artık yeni satışları göremesin diye.
 * Ürünler ve son 30 gün yeni koda taşınır; eski koddaki telefon yuvaları silinir, o telefonların
 * bağlantısı kendiliğinden kesilir. Eski geçmiş telefonlarda kalır; yeniden katılan telefonlar onu kaybetmez.
 */
export async function rotateShopCode(deviceName: string): Promise<string> {
  const st = getSettings();
  const old = st.shopCode;
  if (!old) throw new Error('Telefon bir dükkâna bağlı değil.');
  if (outboxCount() > 0) await flush();
  stopSync();
  const fsx = store();
  try {
    const lineage = st.lineage || newUid();
    const code = await openShop(deviceName, lineage);
    // eski koddaki yuvaları sil (en fazla 3 silme): eski koddaki telefonların bağlantısı kesilir
    const b = writeBatch(fsx);
    for (const s of SLOTS) b.delete(slotRef(old, s));
    await b.commit();
    outboxClear();
    resetCursors();
    setSetting('lineage', lineage);
    setSetting('shopCode', code);
    setSetting('syncFrom', addDays(dayKey(), -1));
    return code;
  } catch (e) {
    throw friendly(e);
  }
}

/**
 * Bu telefon dükkâna sonradan katıldıysa, katılmadan önceki eski bir gün açılınca o günün
 * satışlarını sunucudan bir kez getirir. Telefonda zaten olan günler için sunucu hiç okunmaz.
 */
export async function fetchDay(day: string): Promise<boolean> {
  const st = getSettings();
  if (!st.shopCode || !status.online || !st.historyFrom || day >= st.historyFrom) return false;
  const done = st.fetchedDays ? st.fetchedDays.split(',') : [];
  if (done.includes(day) || hasSalesOn(day)) return false;
  setSetting('fetchedDays', [...done, day].slice(-90).join(','));
  try {
    const sales = await getDocsFromServer(query(col(st.shopCode, 'sales'), where('day', '==', day)));
    sales.forEach((d) => applyRemoteSale(d.id, d.data() as RemoteSale));
    const moves = await getDocsFromServer(query(col(st.shopCode, 'moves'), where('day', '==', day)));
    moves.forEach((d) => applyRemoteMove(d.id, d.data() as RemoteMove));
    return !sales.empty || !moves.empty;
  } catch {
    setSetting('fetchedDays', done.join(','));
    return false;
  }
}
