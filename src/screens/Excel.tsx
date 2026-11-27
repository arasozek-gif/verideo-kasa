import React, { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { C, F } from '../theme';
import { Btn, SubBar, T } from '../ui';
import { IAlert, IDownload, ISheet, IUpload } from '../icons';
import { useApp } from '../state';
import { applyImport, getProduct, getSettings, listProducts } from '../db';
import { analyzeRows, ImportAnalysis, TEMPLATE_HEADER } from '../logic/excelImport';
import { tl } from '../logic/money';
import { PRODUCT_LIMIT } from '../logic/types';
import { MIME, pickSheet, shareFile, writeCacheFile, xlsxBytes } from '../files';

export function Excel() {
  const { pop, bump, refreshCart, showToast } = useApp();
  const [file, setFile] = useState<string | null>(null);
  const [a, setA] = useState<ImportAnalysis | null>(null);
  const [busy, setBusy] = useState(false);

  const choose = async () => {
    setBusy(true);
    try {
      const res = await pickSheet();
      if (!res) return;
      setFile(res.name);
      setA(analyzeRows(res.rows, listProducts(), getSettings().defaultThreshold));
    } catch (e: any) {
      showToast('Dosya okunamadı. Excel (.xlsx) ya da CSV olmalı.', { kind: 'warn' });
    } finally {
      setBusy(false);
    }
  };

  const template = async () => {
    try {
      const f = await writeCacheFile(
        'VERIDEO-Kasa-urun-sablonu.xlsx',
        xlsxBytes([{ name: 'Ürünler', rows: [TEMPLATE_HEADER, ['8690000100015', 'Süt 1 L', 42.5, 24, 10, 'Hayır'], ['', 'Ekmek', 15, 60, 10, 'Evet']] }])
      );
      await shareFile(f, MIME.xlsx, 'Ürün şablonu');
    } catch {
      showToast('Şablon hazırlanamadı', { kind: 'warn' });
    }
  };

  const load = () => {
    if (!a) return;
    const n = applyImport(a.items);
    bump();
    refreshCart(getProduct);
    showToast(`${n} ürün yüklendi`);
    pop();
  };

  const count = a ? a.newCount + a.updateCount : 0;

  return (
    <View style={{ flex: 1 }}>
      <SubBar title="Excel'den yükle" onBack={pop} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}>
        {!a ? (
          <>
            <View style={st.panel}>
              <T style={{ fontFamily: F.semibold }}>Ürün listesini bir seferde yükleyin</T>
              <T style={st.p}>Excel'deki sütunlar: Barkod · Ürün adı · Fiyat · Stok · Uyarı sınırı · Kasada tuş. Yalnız "Ürün adı" ve "Fiyat" zorunlu; barkodu boş bırakılan ürün barkodsuz kaydedilir.</T>
              <T style={st.p}>Aynı barkodlu ürün zaten varsa adı, fiyatı ve uyarı sınırı güncellenir, stoğu değişmez. Stok eklemek için "Mal geldi"yi kullanın.</T>
              <T style={st.p}>Yüklemeden önce özet gösterilir; sorunlu satırlar atlanır.</T>
            </View>
            <Btn title="Excel dosyası seç" kind="primary" height={52} icon={<ISheet size={20} color="#fff" />} onPress={choose} disabled={busy} />
            <Btn title="Boş şablonu indir" height={48} icon={<IDownload size={20} color={C.text} />} onPress={template} />
            {busy ? <ActivityIndicator color={C.accent} /> : null}
          </>
        ) : (
          <>
            <View style={[st.panel, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
              <View style={st.fileIcon}>
                <ISheet size={24} color={C.ok} />
              </View>
              <View style={{ flex: 1 }}>
                <T style={{ fontFamily: F.semibold }} numberOfLines={1}>{file}</T>
                <T style={{ fontSize: 13, color: C.text3 }}>{a.dataRows} satır okundu{a.headerFound ? '' : ' · başlık satırı yok, sütun sırası kullanıldı'}</T>
              </View>
              <Btn title="Değiştir" kind="ghost" height={40} onPress={choose} textStyle={{ color: C.link, fontSize: 14 }} />
            </View>

            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Cell n={a.newCount} label="yeni ürün" color={C.okText} />
              <Cell n={a.updateCount} label="güncellenecek" color={C.info} />
              <Cell n={a.problems.length} label="sorunlu satır" color={C.warnText} />
            </View>
            <T style={{ fontSize: 13, color: C.text3 }}>
              Yüklemeden sonra toplam {a.totalAfter} / {PRODUCT_LIMIT} ürün olacak.{a.sameCount ? ` ${a.sameCount} ürün zaten aynı, değişmeyecek.` : ''}
            </T>

            {a.problems.length ? (
              <View style={st.warn}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <IAlert size={18} color={C.warnText} />
                  <T style={{ fontFamily: F.semibold, color: C.warnText }}>{a.problems.length} satır atlanacak</T>
                </View>
                {a.problems.slice(0, 8).map((p) => (
                  <T key={p.row} style={{ fontSize: 14, color: C.text2 }}>Satır {p.row} · {p.reason}</T>
                ))}
                {a.problems.length > 8 ? <T style={{ fontSize: 14, color: C.text3 }}>ve {a.problems.length - 8} satır daha</T> : null}
              </View>
            ) : null}

            {a.items.length ? (
              <View>
                <T style={{ fontSize: 13, color: C.text3, marginBottom: 4 }}>Önizleme · ilk {Math.min(5, a.items.length)} satır</T>
                <View style={[st.panel, { padding: 0 }]}>
                  {a.items.slice(0, 5).map((it) => (
                    <View key={it.row} style={st.prow}>
                      <T style={{ width: 108, fontFamily: F.mono, fontSize: 12, color: C.text4 }} numberOfLines={1}>{it.code ?? 'barkodsuz'}</T>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <T style={{ fontSize: 14 }} numberOfLines={1}>{it.name}</T>
                        {it.action === 'update' ? <T style={{ fontSize: 12, color: C.info }}>{it.priceChanged ? 'fiyat güncellenecek' : 'bilgileri güncellenecek'}</T> : null}
                      </View>
                      <T style={{ fontSize: 14, fontFamily: F.semibold }}>{tl(it.price)}</T>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            <Btn title={count ? `${count} ürünü yükle` : 'Yüklenecek ürün yok'} kind="primary" height={52} disabled={!count} icon={<IUpload size={20} color="#fff" />} onPress={load} textStyle={{ fontSize: 17 }} />
          </>
        )}
      </ScrollView>
    </View>
  );
}

function Cell({ n, label, color }: { n: number; label: string; color: string }) {
  return (
    <View style={[st.panel, { flex: 1, paddingVertical: 10 }]}>
      <T style={{ fontSize: 22, fontFamily: F.semibold, color }}>{n}</T>
      <T style={{ fontSize: 12, color: C.text3 }}>{label}</T>
    </View>
  );
}

const st = StyleSheet.create({
  panel: { padding: 14, gap: 8, backgroundColor: C.panel, borderWidth: 1, borderColor: C.line, borderRadius: 10 },
  p: { fontSize: 14, color: C.text2, lineHeight: 20 },
  fileIcon: { width: 44, height: 44, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: C.okSoft },
  warn: { padding: 12, gap: 6, borderRadius: 10, borderWidth: 1, borderColor: C.warnLine, backgroundColor: 'rgba(240,185,90,0.12)' },
  prow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: C.lineSoft },
});
