// Barkod etiketi basma: ürünleri ve adetleri seç, A4 etiket kâğıdına PDF hazırla, yazdır ya da gönder.
// Barkodsuz ürünlere program kendi barkodunu (200 ile başlayan) verir.
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';
import * as Print from 'expo-print';
import { C, F } from '../theme';
import { Btn, Chip, SubBar, T } from '../ui';
import { IMinus, IPlus, IPrinter, ISearch, IShare } from '../icons';
import { useApp } from '../state';
import { getProduct, getSettings, giveShopBarcode, listProducts, setSetting } from '../db';
import { isEan13 } from '../logic/barcode';
import { Label, labelsHtml, pageCount, perPage, SHEETS, sheetById } from '../logic/labels';
import { norm } from '../logic/excelImport';
import { tl } from '../logic/money';
import { Product } from '../logic/types';
import { makePdf, MIME, shareFile } from '../files';

type Filter = 'nocode' | 'all';

const printable = (p: Product) => !p.code || isEan13(p.code);

export function Etiket() {
  const { pop, version, bump, showToast } = useApp();
  const all = useMemo(() => listProducts(), [version]);
  const noCodeCount = all.filter((p) => !p.code).length;
  const [filter, setFilter] = useState<Filter>(noCodeCount ? 'nocode' : 'all');
  const [q, setQ] = useState('');
  const [counts, setCounts] = useState<Record<number, number>>({});
  const [sheetId, setSheetId] = useState(() => getSettings().labelSheet);
  const [skip, setSkip] = useState(0);
  const [busy, setBusy] = useState(false);
  const sheet = sheetById(sheetId);

  const shown = useMemo(() => {
    let list = filter === 'nocode' ? all.filter((p) => !p.code) : [...all.filter((p) => !p.code), ...all.filter((p) => p.code)];
    const nq = norm(q);
    if (nq) list = list.filter((p) => norm(p.name).includes(nq) || (p.code ?? '').includes(q.trim()));
    return list;
  }, [all, filter, q]);

  const chosen = all.filter((p) => (counts[p.id] ?? 0) > 0 && printable(p));
  const total = chosen.reduce((s, p) => s + counts[p.id], 0);
  const willGive = chosen.filter((p) => !p.code).length;
  const pages = pageCount(total, skip, sheet);
  const shownPrintable = shown.filter(printable);
  const allShownChosen = shownPrintable.length > 0 && shownPrintable.every((p) => (counts[p.id] ?? 0) > 0);

  const setCount = (id: number, n: number) => setCounts((c) => ({ ...c, [id]: Math.max(0, Math.min(999, n)) }));
  const toggleAll = () =>
    setCounts((c) => {
      const next = { ...c };
      for (const p of shownPrintable) next[p.id] = allShownChosen ? 0 : Math.max(1, next[p.id] ?? 0);
      return next;
    });
  const chooseSheet = (id: string) => {
    setSheetId(id);
    setSkip((s) => Math.min(s, perPage(sheetById(id)) - 1));
    setSetting('labelSheet', id);
  };

  const run = async (mode: 'print' | 'share') => {
    if (!total || busy) return;
    setBusy(true);
    let given = 0;
    try {
      const labels: Label[] = [];
      for (const p0 of chosen) {
        let p = p0;
        if (!p.code) {
          if (!giveShopBarcode(p.id)) continue;
          given++;
          p = getProduct(p.id) ?? p;
        }
        if (!isEan13(p.code)) continue;
        for (let i = 0; i < counts[p.id]; i++) labels.push({ name: p.name, code: p.code, price: p.price });
      }
      if (given) bump();
      const f = await makePdf(labelsHtml(labels, sheet, skip), 'Barkod-etiketleri.pdf');
      if (given) showToast(`${given} ürüne barkod verildi`);
      if (mode === 'print') await Print.printAsync({ uri: f.uri });
      else await shareFile(f, MIME.pdf, 'Barkod etiketleri');
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (!/cancel|iptal/i.test(msg)) showToast('Etiketler hazırlanamadı: ' + msg, { kind: 'warn' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <SubBar title="Barkod etiketi" onBack={pop} />
      <View style={{ paddingHorizontal: 16, paddingTop: 12, gap: 10 }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {SHEETS.map((s) => {
            const on = s.id === sheet.id;
            return (
              <Pressable key={s.id} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => chooseSheet(s.id)} style={[st.sheetOpt, on ? st.sheetOn : null]}>
                <T style={[{ fontFamily: F.semibold }, on ? { color: C.accentText } : null]}>A4 {s.title}</T>
                <T style={{ fontSize: 12, color: on ? C.accentText : C.text3 }}>{s.size} etiket</T>
              </Pressable>
            );
          })}
        </View>
        <View style={st.skipRow}>
          <View style={{ flex: 1 }}>
            <T style={{ fontSize: 14 }}>Kâğıtta kullanılmış etiket</T>
            <T style={{ fontSize: 12, color: C.text3 }}>Yarım kâğıtta bu kadar etiket boş geçilir</T>
          </View>
          <Stepper value={skip} onChange={(n) => setSkip(Math.max(0, Math.min(perPage(sheet) - 1, n)))} label="Kullanılmış etiket" />
        </View>
        <View style={{ justifyContent: 'center' }}>
          <View style={{ position: 'absolute', left: 12, zIndex: 1 }} pointerEvents="none">
            <ISearch size={18} color={C.text4} />
          </View>
          <TextInput value={q} onChangeText={setQ} placeholder="Ürün adı ya da barkod" placeholderTextColor={C.faint} cursorColor={C.accent} accessibilityLabel="Ürün ara" style={st.search} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 8 }}>
          <Chip title={`Barkodsuz ${noCodeCount}`} selected={filter === 'nocode'} onPress={() => setFilter('nocode')} />
          <Chip title={`Tümü ${all.length}`} selected={filter === 'all'} onPress={() => setFilter('all')} />
          <View style={{ flex: 1 }} />
          {shownPrintable.length ? (
            <Pressable accessibilityRole="button" onPress={toggleAll} hitSlop={6} style={{ paddingVertical: 8 }}>
              <T style={{ color: C.link, fontSize: 14 }}>{allShownChosen ? 'Seçimi kaldır' : 'Hepsini seç'}</T>
            </Pressable>
          ) : null}
        </View>
      </View>
      <FlatList
        style={{ flex: 1, borderTopWidth: 1, borderTopColor: C.line }}
        data={shown}
        keyExtractor={(p) => String(p.id)}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <T style={{ color: C.text3, textAlign: 'center', padding: 28 }}>
            {q.trim() ? 'Aramaya uyan ürün yok.' : filter === 'nocode' ? 'Barkodsuz ürün yok. Barkodlu ürünler için "Tümü"ne dokunun.' : 'Henüz ürün yok.'}
          </T>
        }
        renderItem={({ item }) => <Row p={item} n={counts[item.id] ?? 0} onChange={(n) => setCount(item.id, n)} />}
      />
      <View style={st.bottom}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <T style={{ fontFamily: F.semibold }}>{total ? `${total} etiket · ${pages} sayfa` : 'Etiket basılacak ürünleri seçin'}</T>
          {willGive ? <T style={{ fontSize: 12, color: C.accentText }}>{willGive} ürüne barkod verilecek</T> : null}
        </View>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <Btn title="PDF gönder" height={48} disabled={!total || busy} icon={<IShare size={18} color={C.text} />} onPress={() => run('share')} style={{ flex: 1 }} />
          <Btn title="Yazdır" kind="primary" height={48} disabled={!total || busy} icon={busy ? <ActivityIndicator color="#fff" /> : <IPrinter size={20} color="#fff" />} onPress={() => run('print')} style={{ flex: 1 }} />
        </View>
      </View>
    </View>
  );
}

function Row({ p, n, onChange }: { p: Product; n: number; onChange: (n: number) => void }) {
  const ok = printable(p);
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: n > 0, disabled: !ok }}
      disabled={!ok}
      onPress={() => onChange(n > 0 ? 0 : 1)}
      android_ripple={{ color: 'rgba(255,255,255,0.08)' }}
      style={[st.row, n > 0 ? { backgroundColor: C.sunken } : null]}
    >
      <View style={{ flex: 1, minWidth: 0, opacity: ok ? 1 : 0.5 }}>
        <T style={{ fontFamily: F.medium }} numberOfLines={1}>{p.name}</T>
        {p.code ? (
          <T style={{ fontFamily: F.mono, fontSize: 12, color: C.text4 }} numberOfLines={1}>{ok ? `${p.code} · ${tl(p.price)}` : 'bu kod etikete basılamaz'}</T>
        ) : (
          <T style={{ fontSize: 12, color: C.text4 }} numberOfLines={1}><T style={{ fontSize: 12, color: C.accentText }}>barkod verilecek</T> · {tl(p.price)}</T>
        )}
      </View>
      {ok ? <Stepper value={n} onChange={onChange} label={`${p.name} etiket adedi`} /> : null}
    </Pressable>
  );
}

function Stepper({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label} azalt`} hitSlop={4} onPress={() => onChange(value - 1)} style={[st.step, value <= 0 ? { opacity: 0.4 } : null]} disabled={value <= 0}>
        <IMinus size={18} />
      </Pressable>
      <TextInput
        value={String(value)}
        onChangeText={(t) => onChange(Number(t.replace(/[^0-9]/g, '')) || 0)}
        selectTextOnFocus
        keyboardType="number-pad"
        accessibilityLabel={label}
        style={[st.num, value > 0 ? { color: C.text, borderColor: C.accentLine } : null]}
      />
      <Pressable accessibilityRole="button" accessibilityLabel={`${label} artır`} hitSlop={4} onPress={() => onChange(value + 1)} style={st.step}>
        <IPlus size={18} />
      </Pressable>
    </View>
  );
}

const st = StyleSheet.create({
  sheetOpt: { flex: 1, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: C.line, gap: 1 },
  sheetOn: { backgroundColor: C.accentSoft, borderColor: C.accentLine },
  skipRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  search: { height: 46, paddingLeft: 38, paddingRight: 12, backgroundColor: C.field, borderWidth: 1, borderColor: C.lineStrong, borderRadius: 8, color: C.text, fontFamily: F.regular, fontSize: 15 },
  row: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: C.lineSoft },
  step: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 8, borderWidth: 1, borderColor: C.lineStrong, backgroundColor: C.surface },
  num: { width: 48, height: 40, padding: 0, textAlign: 'center', borderRadius: 8, borderWidth: 1, borderColor: C.line, backgroundColor: C.field, color: C.text3, fontFamily: F.semibold, fontSize: 16 },
  bottom: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 12, gap: 10, backgroundColor: C.panel, borderTopWidth: 1, borderTopColor: C.line },
});
