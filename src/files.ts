// Dosya üretme (PDF, Excel, yedek) ve gönderme (WhatsApp, e-posta, paylaş menüsü)
import { Linking, Share } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as Print from 'expo-print';
import * as MailComposer from 'expo-mail-composer';
import * as DocumentPicker from 'expo-document-picker';
import * as XLSX from 'xlsx';

export const MIME = {
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pdf: 'application/pdf',
  json: 'application/json',
};

export async function writeCacheFile(name: string, content: string | Uint8Array): Promise<File> {
  const f = new File(Paths.cache, name);
  if (f.exists) f.delete();
  f.create();
  await f.write(content);
  return f;
}

export function xlsxBytes(sheets: { name: string; rows: (string | number | null)[][]; widths?: number[] }[]): Uint8Array {
  const wb = XLSX.utils.book_new();
  for (const sh of sheets) {
    const ws = XLSX.utils.aoa_to_sheet(sh.rows);
    const cols = sh.widths ?? (sh.rows[0] || []).map((_, i) => Math.min(40, Math.max(10, ...sh.rows.map((r) => String(r[i] ?? '').length + 2))));
    ws['!cols'] = cols.map((w) => ({ wch: w }));
    XLSX.utils.book_append_sheet(wb, ws, sh.name.slice(0, 31));
  }
  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  return new Uint8Array(out);
}

export async function makePdf(html: string, name: string): Promise<File> {
  const r = await Print.printToFileAsync({ html, width: 595, height: 842 });
  const src = new File(r.uri);
  const dest = new File(Paths.cache, name);
  if (dest.exists) dest.delete();
  await src.move(dest);
  return new File(Paths.cache, name);
}

/** Excel ya da CSV dosyası seçtirir ve ilk sayfayı satır dizisi olarak döner */
export async function pickSheet(): Promise<{ name: string; rows: unknown[][] } | null> {
  const res = await DocumentPicker.getDocumentAsync({
    type: [MIME.xlsx, 'application/vnd.ms-excel', 'text/csv', 'text/comma-separated-values', 'application/octet-stream', '*/*'],
    copyToCacheDirectory: true,
  });
  if (res.canceled || !res.assets?.length) return null;
  const a = res.assets[0];
  const bytes = await new File(a.uri).bytes();
  const wb = XLSX.read(bytes, { type: 'array' });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: true, defval: '' });
  return { name: a.name, rows };
}

export async function pickJson(): Promise<unknown | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: [MIME.json, 'text/plain', 'application/octet-stream', '*/*'], copyToCacheDirectory: true });
  if (res.canceled || !res.assets?.length) return null;
  const text = await new File(res.assets[0].uri).text();
  return JSON.parse(text);
}

export async function shareFile(f: File, mimeType: string, title: string) {
  await Sharing.shareAsync(f.uri, { mimeType, dialogTitle: title });
}

/** "0532 123 45 67" -> "905321234567" */
export function waDigits(phone: string): string {
  let d = (phone || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('0')) d = '90' + d.slice(1);
  else if (d.length === 10 && d.startsWith('5')) d = '90' + d;
  return d;
}

export type Dest = 'whatsapp' | 'email' | 'other';

export async function sendText(text: string, dest: Dest, opts: { phone?: string; email?: string; subject: string }) {
  if (dest === 'whatsapp') {
    const phone = waDigits(opts.phone || '');
    const enc = encodeURIComponent(text);
    const tries = phone
      ? [`whatsapp://send?phone=${phone}&text=${enc}`, `https://wa.me/${phone}?text=${enc}`]
      : [`whatsapp://send?text=${enc}`, `https://api.whatsapp.com/send?text=${enc}`];
    for (const u of tries) {
      try {
        await Linking.openURL(u);
        return;
      } catch {}
    }
    throw new Error('WhatsApp açılamadı. Telefonda WhatsApp kurulu mu?');
  }
  if (dest === 'email') {
    if (await MailComposer.isAvailableAsync()) {
      await MailComposer.composeAsync({ recipients: opts.email ? [opts.email] : [], subject: opts.subject, body: text });
    } else {
      await Linking.openURL(`mailto:${encodeURIComponent(opts.email || '')}?subject=${encodeURIComponent(opts.subject)}&body=${encodeURIComponent(text)}`);
    }
    return;
  }
  await Share.share({ message: text, title: opts.subject });
}

export async function sendFile(f: File, mimeType: string, dest: Dest, opts: { email?: string; subject: string; body: string }) {
  if (dest === 'email' && (await MailComposer.isAvailableAsync())) {
    await MailComposer.composeAsync({ recipients: opts.email ? [opts.email] : [], subject: opts.subject, body: opts.body, attachments: [f.uri] });
    return;
  }
  await shareFile(f, mimeType, opts.subject);
}
