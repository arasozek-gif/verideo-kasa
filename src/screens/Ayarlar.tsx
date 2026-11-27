import React, { useEffect, useMemo, useState } from 'react';
import { Alert, KeyboardTypeOptions, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Constants from 'expo-constants';
import { C, F } from '../theme';
import { Btn, Field, T, Toggle, TopBar } from '../ui';
import { IChevron } from '../icons';
import { useApp } from '../state';
import { exportAll, getProduct, getSettings, importAll, isBackup, listProducts, setSetting, Settings } from '../db';
import { TEMPLATE_HEADER } from '../logic/excelImport';
import { dayKey, relativeStamp, stamp } from '../logic/dates';
import { MIME, pickJson, shareFile, waDigits, writeCacheFile, xlsxBytes } from '../files';
import { ShopGroup } from './Dukkan';

type EditKey = 'shopName' | 'waPhone' | 'email' | 'defaultThreshold';

const EDIT: Record<EditKey, { title: string; keyboard: KeyboardTypeOptions; placeholder: string; hint?: string }> = {
  shopName: { title: 'Dükkân adı', keyboard: 'default', placeholder: 'ör. Köşe Market', hint: 'Raporların başında görünür.' },
  waPhone: { title: 'Rapor için WhatsApp numarası', keyboard: 'phone-pad', placeholder: '0532 123 45 67', hint: 'Gün sonu raporu WhatsApp\'ta doğrudan bu kişiye açılır.' },
  email: { title: 'Rapor için e-posta', keyboard: 'email-address', placeholder: 'ornek@eposta.com', hint: 'E-posta ile gönderirken alıcı olarak yazılır.' },
  defaultThreshold: { title: 'Yeni ürünlerde uyarı sınırı', keyboard: 'number-pad', placeholder: '10', hint: 'Stok bu sayının altına inince uyarı çıkar. Var olan ürünler değişmez.' },
};

export function Ayarlar() {
  const { version, bump, push, refreshCart, showToast } = useApp();
  const s = useMemo(() => getSettings(), [version]);
  const [edit, setEdit] = useState<EditKey | null>(null);

  const toggle = (k: 'beep' | 'vibrate') => {
    setSetting(k, !s[k]);
    bump();
  };

  const exportProducts = async () => {
    try {
      const rows = listProducts().map((p) => [p.code ?? '', p.name, p.price / 100, p.stock, p.threshold, p.quick ? 'Evet' : 'Hayır']);
      const f = await writeCacheFile(`Urun-listesi-${dayKey()}.xlsx`, xlsxBytes([{ name: 'Ürünler', rows: [TEMPLATE_HEADER, ...rows] }]));
      await shareFile(f, MIME.xlsx, 'Ürün listesi');
    } catch {
      showToast('Excel dosyası hazırlanamadı', { kind: 'warn' });
    }
  };

  const backup = async () => {
    try {
      const data = exportAll();
      const f = await writeCacheFile(`VERIDEO-Kasa-yedek-${dayKey()}.json`, JSON.stringify(data));
      await shareFile(f, MIME.json, 'Yedeği kaydet');
      setSetting('lastBackup', stamp());
      bump();
    } catch {
      showToast('Yedek alınamadı', { kind: 'warn' });
    }
  };

  const restore = async () => {
    if (s.shopCode) {
      showToast('Dükkâna bağlıyken yedekten geri yüklenemez. Önce Dükkândan ayrıl\'ı seçin.', { kind: 'warn', ms: 4000 });
      return;
    }
    let data: unknown;
    try {
      data = await pickJson();
    } catch {
      showToast('Dosya okunamadı', { kind: 'warn' });
      return;
    }
    if (!data) return;
    if (!isBackup(data)) {
      showToast('Bu dosya bir VERIDEO Kasa yedeği değil', { kind: 'warn' });
      return;
    }
    Alert.alert(
      'Yedekten geri yüklensin mi?',
      `Telefondaki ürünler ve satışlar silinip yedektekiler yüklenecek: ${data.products.length} ürün, ${data.sales.length} satış (${relativeStamp(data.created)} alınmış).`,
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Geri yükle',
          style: 'destructive',
          onPress: () => {
            try {
              importAll(data as any);
              bump();
              refreshCart(getProduct);
              showToast('Yedek geri yüklendi');
            } catch {
              showToast('Geri yükleme başarısız oldu, veriler değişmedi', { kind: 'warn' });
            }
          },
        },
      ]
    );
  };

  return (
    <View style={{ flex: 1 }}>
      <TopBar />
      <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
        <T style={{ fontFamily: F.semibold, fontSize: 20, paddingHorizontal: 16, paddingTop: 14 }}>Ayarlar</T>

        <ShopGroup />

        <Group title="Dükkân">
          <Row label="Dükkân adı" value={s.shopName || 'Yazılmadı'} muted={!s.shopName} onPress={() => setEdit('shopName')} />
          <Row label="Rapor için WhatsApp" value={s.waPhone || 'Ekle'} link={!s.waPhone} mono={!!s.waPhone} onPress={() => setEdit('waPhone')} />
          <Row label="Rapor için e-posta" value={s.email || 'Ekle'} link={!s.email} onPress={() => setEdit('email')} last />
        </Group>

        <Group title="Kasa">
          <SwitchRow label="Okutunca bip sesi" value={s.beep} onPress={() => toggle('beep')} />
          <SwitchRow label="Okutunca titreşim" value={s.vibrate} onPress={() => toggle('vibrate')} />
          <Row label="Yeni ürünlerde uyarı sınırı" value={`${s.defaultThreshold} adet`} onPress={() => setEdit('defaultThreshold')} last />
        </Group>

        <Group title="Veriler">
          <Row label="Excel'den ürün yükle" onPress={() => push({ name: 'excel' })} />
          <Row label="Ürün listesini Excel'e aktar" onPress={exportProducts} />
          <Row label="Yedek al" sub={s.lastBackup ? `Son yedek: ${relativeStamp(s.lastBackup)}` : 'Henüz yedek alınmadı'} subWarn={!s.lastBackup} onPress={backup} />
          <Row label="Yedekten geri yükle" onPress={restore} last />
        </Group>
        <T style={{ fontSize: 13, color: C.text3, paddingHorizontal: 16, paddingTop: 8, lineHeight: 19 }}>
          Yedek dosyasını kendinize WhatsApp'tan gönderin ya da Google Drive'a kaydedin. Telefon değişirse ya da bozulursa ürünler ve satışlar bu dosyadan geri yüklenir.
        </T>

        <T style={{ fontSize: 12, color: C.text4, paddingHorizontal: 16, paddingTop: 16 }}>VERIDEO Kasa · sürüm {Constants.expoConfig?.version ?? '1.0.0'}</T>
      </ScrollView>

      <EditModal
        k={edit}
        settings={s}
        onClose={() => setEdit(null)}
        onSave={(k, v) => {
          setSetting(k, v);
          bump();
          setEdit(null);
        }}
      />
    </View>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View>
      <T style={{ fontSize: 13, color: C.text3, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 6 }}>{title}</T>
      <View style={st.group}>{children}</View>
    </View>
  );
}

function Row({ label, value, sub, onPress, last, muted, link, mono, subWarn }: { label: string; value?: string; sub?: string; onPress: () => void; last?: boolean; muted?: boolean; link?: boolean; mono?: boolean; subWarn?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} android_ripple={{ color: 'rgba(255,255,255,0.08)' }} style={[st.row, last ? null : st.sep]}>
      <View style={{ flex: 1 }}>
        <T>{label}</T>
        {sub ? <T style={{ fontSize: 12, color: subWarn ? C.warnText : C.text3 }}>{sub}</T> : null}
      </View>
      {value ? (
        <T style={[{ fontSize: 14, color: link ? C.link : muted ? C.text4 : C.text3, maxWidth: '50%' }, mono ? { fontFamily: F.mono, fontSize: 13 } : null]} numberOfLines={1}>{value}</T>
      ) : null}
      <IChevron size={18} color={C.faint} />
    </Pressable>
  );
}

function SwitchRow({ label, value, onPress }: { label: string; value: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: value }} onPress={onPress} style={[st.row, st.sep]}>
      <T style={{ flex: 1 }}>{label}</T>
      <Toggle value={value} />
    </Pressable>
  );
}

function EditModal({ k, settings, onClose, onSave }: { k: EditKey | null; settings: Settings; onClose: () => void; onSave: (k: EditKey, v: string | number) => void }) {
  const [v, setV] = useState('');
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (k) {
      setV(String(settings[k] ?? ''));
      setErr(null);
    }
  }, [k]);
  if (!k) return null;
  const cfg = EDIT[k];
  const save = () => {
    const t = v.trim();
    if (k === 'defaultThreshold') {
      const n = Number(t);
      if (!Number.isInteger(n) || n < 0) return setErr('Tam sayı yazın.');
      return onSave(k, n);
    }
    if (k === 'email' && t && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)) return setErr('E-posta adresi geçerli görünmüyor.');
    if (k === 'waPhone' && t && waDigits(t).length < 11) return setErr('Numarayı alan koduyla yazın: 0532 123 45 67');
    onSave(k, t);
  };
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={st.dim} onPress={onClose}>
        <Pressable style={st.dialog} onPress={() => {}}>
          <T style={{ fontFamily: F.semibold, fontSize: 17 }}>{cfg.title}</T>
          <Field autoFocus value={v} onChangeText={(t) => { setV(t); setErr(null); }} keyboardType={cfg.keyboard} placeholder={cfg.placeholder} error={err} hint={cfg.hint} autoCapitalize={k === 'shopName' ? 'words' : 'none'} onSubmitEditing={save} />
          <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'flex-end' }}>
            <Btn title="Vazgeç" kind="ghost" onPress={onClose} />
            <Btn title="Kaydet" kind="primary" onPress={save} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const st = StyleSheet.create({
  group: { marginHorizontal: 16, backgroundColor: C.panel, borderWidth: 1, borderColor: C.line, borderRadius: 10, overflow: 'hidden' },
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 14, paddingRight: 10, paddingVertical: 6 },
  sep: { borderBottomWidth: 1, borderBottomColor: C.lineSoft },
  dim: { flex: 1, backgroundColor: C.overlay, justifyContent: 'flex-start', padding: 20, paddingTop: 110 },
  dialog: { backgroundColor: C.panel, borderRadius: 12, borderWidth: 1, borderColor: C.line, padding: 16, gap: 14 },
});
