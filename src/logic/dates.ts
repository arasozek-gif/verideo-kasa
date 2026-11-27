// Tarihler veritabanında telefonun yerel saatiyle "YYYY-AA-GG SS:DD:ss" olarak tutulur.

const p2 = (n: number) => String(n).padStart(2, '0');

export function stamp(d: Date = new Date()): string {
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
}

/** "YYYY-AA-GG" */
export function dayKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
}

export function parseDayKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(key: string, n: number): string {
  const d = parseDayKey(key);
  d.setDate(d.getDate() + n);
  return dayKey(d);
}

const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const GUNLER = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

/** "13 Kasım 2026 Cuma" */
export function longDate(key: string): string {
  const d = parseDayKey(key);
  return `${d.getDate()} ${AYLAR[d.getMonth()]} ${d.getFullYear()} ${GUNLER[d.getDay()]}`;
}

/** "13.11.2026" */
export function shortDate(key: string): string {
  const [y, m, d] = key.split('-');
  return `${d}.${m}.${y}`;
}

/** "2026-11-13 09:10:05" -> "09:10" */
export function hhmm(s: string): string {
  return s.slice(11, 16);
}

/** "dün 21:04", "bugün 09:10" ya da "12.11.2026 21:04" */
export function relativeStamp(s: string, now: Date = new Date()): string {
  const key = s.slice(0, 10);
  const today = dayKey(now);
  if (key === today) return 'bugün ' + hhmm(s);
  if (key === addDays(today, -1)) return 'dün ' + hhmm(s);
  return shortDate(key) + ' ' + hhmm(s);
}
