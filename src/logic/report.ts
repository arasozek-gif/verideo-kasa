import { Product, Sale, SaleItem, StockMove } from './types';
import { formatKurus, tl } from './money';
import { hhmm, longDate, shortDate } from './dates';

export type TopRow = { name: string; qty: number; amount: number };

export type DayReport = {
  day: string;
  ciro: number;
  saleCount: number;
  itemCount: number;
  avg: number;
  hourly: number[]; // 24 saat, kuruş
  sold: TopRow[]; // tutara göre büyükten küçüğe
  sales: Sale[];
  low: Product[]; // stoku uyarı sınırının altındakiler (bitenler önce)
  moves: StockMove[];
  byDevice: { name: string; total: number; count: number }[]; // kasa kasa ciro (dükkâna bağlıysa)
};

export function devicesOf(sales: Sale[]): { name: string; total: number; count: number }[] {
  const m = new Map<string, { name: string; total: number; count: number }>();
  for (const s of sales) {
    const name = s.device_name || 'Bu telefon';
    const row = m.get(name) || { name, total: 0, count: 0 };
    row.total += s.total;
    row.count += 1;
    m.set(name, row);
  }
  return [...m.values()].sort((a, b) => b.total - a.total);
}

export function lowStock(products: Product[]): Product[] {
  return products
    .filter((p) => p.stock < p.threshold || p.stock <= 0)
    .sort((a, b) => a.stock - b.stock || a.name.localeCompare(b.name, 'tr'));
}

export function buildDay(day: string, sales: Sale[], items: SaleItem[], products: Product[], moves: StockMove[] = []): DayReport {
  const ciro = sales.reduce((s, x) => s + x.total, 0);
  const itemCount = items.reduce((s, x) => s + x.qty, 0);
  const hourly = new Array(24).fill(0);
  for (const s of sales) {
    const h = Number(s.created_at.slice(11, 13));
    if (h >= 0 && h < 24) hourly[h] += s.total;
  }
  const map = new Map<string, TopRow>();
  for (const it of items) {
    const key = it.product_id != null ? 'p' + it.product_id : 'n' + it.name;
    const row = map.get(key) || { name: it.name, qty: 0, amount: 0 };
    row.qty += it.qty;
    row.amount += it.line_total;
    row.name = it.name;
    map.set(key, row);
  }
  const sold = [...map.values()].sort((a, b) => b.amount - a.amount || b.qty - a.qty || a.name.localeCompare(b.name, 'tr'));
  return {
    day,
    ciro,
    saleCount: sales.length,
    itemCount,
    avg: sales.length ? Math.round(ciro / sales.length) : 0,
    hourly,
    sold,
    sales,
    low: lowStock(products),
    moves,
    byDevice: devicesOf(sales),
  };
}

/** Grafikte gösterilecek saat aralığı: en az 08-21, satış varsa onu da kapsar */
export function hourRange(hourly: number[]): [number, number] {
  let from = 8, to = 21;
  hourly.forEach((v, h) => {
    if (v > 0) {
      from = Math.min(from, h);
      to = Math.max(to, h);
    }
  });
  return [from, to];
}

function stockWord(p: Product): string {
  return p.stock <= 0 ? 'bitti' : String(p.stock);
}

/** WhatsApp'a / e-postaya gidecek kısa özet */
export function summaryText(r: DayReport, shopName: string): string {
  const lines: string[] = [];
  lines.push(`${shopName ? shopName + ' · ' : ''}Gün sonu ${shortDate(r.day)}`);
  lines.push(`Ciro: ${tl(r.ciro)} · ${r.saleCount} satış · ${r.itemCount} ürün`);
  if (r.saleCount) lines.push(`Ortalama sepet: ${tl(r.avg)}`);
  if (r.byDevice.length > 1) lines.push('Kasalar: ' + r.byDevice.map((d) => `${d.name} ${tl(d.total)}`).join(', '));
  if (r.sold.length) {
    lines.push('En çok satanlar: ' + r.sold.slice(0, 5).map((t) => `${t.name} ${t.qty}`).join(', '));
  }
  const bitti = r.low.filter((p) => p.stock <= 0);
  const azalan = r.low.filter((p) => p.stock > 0);
  if (bitti.length) lines.push('Biten: ' + bitti.map((p) => p.name).join(', '));
  if (azalan.length) lines.push('Azalan: ' + azalan.map((p) => `${p.name} ${p.stock}`).join(', '));
  lines.push('— VERIDEO Kasa');
  return lines.join('\n');
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** PDF için yazdırılabilir sayfa */
export function reportHtml(r: DayReport, shopName: string): string {
  const soldRows = r.sold
    .map((t, i) => `<tr><td class="n">${i + 1}</td><td>${esc(t.name)}</td><td class="r">${t.qty}</td><td class="r">${formatKurus(t.amount)}</td></tr>`)
    .join('');
  const lowRows = r.low
    .map((p) => `<tr><td>${esc(p.name)}</td><td class="r ${p.stock <= 0 ? 'crit' : 'warn'}">${p.stock <= 0 ? 'Bitti' : p.stock + ' kaldı'}</td><td class="r">${p.threshold}</td></tr>`)
    .join('');
  const moveRows = r.moves
    .map((m) => `<tr><td>${hhmm(m.created_at)}</td><td>${esc(m.name)}</td><td class="r">+${m.qty}</td></tr>`)
    .join('');
  const multi = r.byDevice.length > 1;
  const saleRows = r.sales
    .map((s) => `<tr><td>${hhmm(s.created_at)}</td>${multi ? `<td>${esc(s.device_name || '')}</td>` : ''}<td class="r">${s.item_count}</td><td class="r">${formatKurus(s.total)}</td></tr>`)
    .join('');
  const deviceRows = r.byDevice
    .map((d) => `<tr><td>${esc(d.name)}</td><td class="r">${d.count}</td><td class="r">${formatKurus(d.total)}</td></tr>`)
    .join('');
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8">
<style>
body{font-family:sans-serif;color:#141b26;margin:28px;font-size:12px}
h1{font-size:20px;margin:0}h2{font-size:14px;margin:22px 0 6px}
.sub{color:#434d5e;margin-top:2px}
.band{background:#0f1e36;color:#fff;padding:14px 18px;border-radius:8px;margin-top:14px;display:flex;justify-content:space-between;align-items:flex-end}
.band .big{font-size:26px;font-weight:700}
.stats{display:flex;gap:28px;margin-top:10px}
.stats b{display:block;font-size:15px}
table{width:100%;border-collapse:collapse}
th{text-align:left;font-weight:600;color:#434d5e;border-bottom:1px solid #b4bdc9;padding:5px 4px}
td{border-bottom:1px solid #e1e5ea;padding:5px 4px}
.r{text-align:right}.n{color:#6e7888;width:24px}
.crit{color:#9c1f30;font-weight:600}.warn{color:#7a4800;font-weight:600}
.empty{color:#6e7888}
.foot{margin-top:24px;color:#6e7888;font-size:10px}
</style></head><body>
<h1>${esc(shopName || 'Gün sonu raporu')}</h1>
<div class="sub">Gün sonu raporu · ${esc(longDate(r.day))}</div>
<div class="band"><div><div>Ciro</div><div class="big">${tl(r.ciro)}</div></div>
<div class="stats"><div><b>${r.saleCount}</b>satış</div><div><b>${r.itemCount}</b>ürün</div><div><b>${tl(r.avg)}</b>ortalama sepet</div></div></div>
${multi ? `<h2>Kasalar</h2><table><tr><th>Kasa</th><th class="r">Satış</th><th class="r">Ciro (₺)</th></tr>${deviceRows}</table>` : ''}
<h2>Satılan ürünler</h2>
${r.sold.length ? `<table><tr><th></th><th>Ürün</th><th class="r">Adet</th><th class="r">Tutar (₺)</th></tr>${soldRows}</table>` : '<div class="empty">Bu gün satış yok.</div>'}
<h2>Stok uyarıları</h2>
${r.low.length ? `<table><tr><th>Ürün</th><th class="r">Stok</th><th class="r">Uyarı sınırı</th></tr>${lowRows}</table>` : '<div class="empty">Stoku azalan ürün yok.</div>'}
${r.moves.length ? `<h2>Gelen mallar</h2><table><tr><th>Saat</th><th>Ürün</th><th class="r">Adet</th></tr>${moveRows}</table>` : ''}
${r.sales.length ? `<h2>Satışlar</h2><table><tr><th>Saat</th>${multi ? '<th>Kasa</th>' : ''}<th class="r">Ürün adedi</th><th class="r">Tutar (₺)</th></tr>${saleRows}</table>` : ''}
<div class="foot">VERIDEO Kasa</div>
</body></html>`;
}

/** Excel raporu için sayfalar (her biri satır dizisi) */
export function reportSheets(r: DayReport, shopName: string): { name: string; rows: (string | number)[][] }[] {
  return [
    {
      name: 'Özet',
      rows: [
        ['Dükkân', shopName || ''],
        ['Tarih', shortDate(r.day)],
        ['Ciro (₺)', r.ciro / 100],
        ['Satış sayısı', r.saleCount],
        ['Satılan ürün adedi', r.itemCount],
        ['Ortalama sepet (₺)', r.avg / 100],
        ...(r.byDevice.length > 1 ? r.byDevice.map((d) => [`${d.name} (₺)`, d.total / 100]) : []),
      ],
    },
    {
      name: 'Satılan ürünler',
      rows: [['Ürün', 'Adet', 'Tutar (₺)'], ...r.sold.map((t) => [t.name, t.qty, t.amount / 100])],
    },
    {
      name: 'Satışlar',
      rows: [['Saat', 'Kasa', 'Ürün adedi', 'Tutar (₺)'], ...r.sales.map((s) => [hhmm(s.created_at), s.device_name || '', s.item_count, s.total / 100])],
    },
    {
      name: 'Stok uyarıları',
      rows: [['Ürün', 'Stok', 'Uyarı sınırı'], ...r.low.map((p) => [p.name, p.stock, p.threshold])],
    },
    {
      name: 'Gelen mallar',
      rows: [['Saat', 'Ürün', 'Adet'], ...r.moves.map((m) => [hhmm(m.created_at), m.name, m.qty])],
    },
  ];
}

export { stockWord };
