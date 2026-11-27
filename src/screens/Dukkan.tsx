// Ayarlar → Dükkân bağlantısı: dükkân oluştur, dükkâna katıl, kod, bağlı telefonlar, ayrıl
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { C, F } from '../theme';
import { Btn, Field, IconBtn, T } from '../ui';
import { IChevron, IClose, IShare } from '../icons';
import { useApp } from '../state';
import { getSettings, outboxCount, productCount } from '../db';
import { cleanShopCode, formatShopCode, isShopCode } from '../logic/ids';
import { checkShop, createShop, Device, firebaseReady, hasRoom, joinShop, leaveShop, listDevices, MAX_PHONES, removeDevice, renameDevice, rotateShopCode, useSyncStatus } from '../sync';

export function ShopGroup() {
  const { version, bump, restartSync, showToast } = useApp();
  const s = useMemo(() => getSettings(), [version]);
  const sync = useSyncStatus();
  const [mode, setMode] = useState<'create' | 'join' | 'rename' | null>(null);
  const [devices, setDevices] = useState(false);
  const [busy, setBusy] = useState(false);

  const shareCode = (code: string) =>
    Share.share({ message: `VERIDEO Kasa dükkân kodu: ${formatShopCode(code)}\nUygulamada Ayarlar → Dükkâna katıl'a bu kodu yazın.` }).catch(() => {});

  const rotate = () => {
    Alert.alert(
      'Yeni dükkân kodu üretilsin mi?',
      'Kaybolan bir telefon ya da ayrılan bir çalışan artık yeni satışları göremez. Ürünler ve son 30 gün yeni koda taşınır. Dükkândaki öbür telefonların bağlantısı kesilir; onlara yeni kodu Dükkâna katıl ile girin, eski geçmişleri silinmez.',
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Yeni kod üret',
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            try {
              const code = await rotateShopCode(s.deviceName);
              restartSync();
              Alert.alert('Yeni dükkân kodu', `${formatShopCode(code)}\n\nBu kodu dükkândaki öbür telefonlara Ayarlar → Dükkâna katıl ile girin.`, [
                { text: 'Paylaş', onPress: () => shareCode(code) },
                { text: 'Tamam' },
              ]);
            } catch (e: any) {
              showToast(e.message, { kind: 'warn' });
              restartSync();
            } finally {
              setBusy(false);
            }
          },
        },
      ]
    );
  };

  const leave = () => {
    const pending = outboxCount();
    Alert.alert(
      'Dükkândan ayrılınsın mı?',
      (pending ? `Henüz gönderilmemiş ${pending} kayıt var; ayrılırsanız gönderilmeyecek. ` : '') +
        'Bu telefon tek başına çalışmaya devam eder, ürünler ve satışlar telefonda kalır. Öbür telefonlardaki değişiklikler artık gelmez.',
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Ayrıl',
          style: 'destructive',
          onPress: () => {
            leaveShop();
            bump();
            showToast('Dükkândan ayrıldınız', { kind: 'info' });
          },
        },
      ]
    );
  };

  if (!s.shopCode) {
    return (
      <View>
        <T style={st.groupTitle}>Dükkân bağlantısı</T>
        <View style={[st.group, { padding: 14, gap: 12 }]}>
          <T style={{ fontSize: 14, color: C.text2, lineHeight: 20 }}>
            Bu telefon tek başına çalışıyor. Birden fazla telefon (en fazla {MAX_PHONES}) aynı ürünleri, stoku ve satışları paylaşsın isterseniz ilk telefonda dükkân oluşturun, öbürlerinde dükkâna katılın.
          </T>
          {!firebaseReady() ? <T style={{ fontSize: 13, color: C.warnText }}>Bulut bilgileri bu sürüme henüz girilmedi.</T> : null}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Btn title="Dükkân oluştur" kind="primary" style={{ flex: 1 }} height={44} disabled={!firebaseReady()} onPress={() => setMode('create')} />
            <Btn title="Dükkâna katıl" style={{ flex: 1 }} height={44} disabled={!firebaseReady()} onPress={() => setMode('join')} />
          </View>
        </View>
        <LinkModal
          mode={mode === 'create' || mode === 'join' ? mode : null}
          onClose={() => setMode(null)}
          onDone={(code, created) => {
            setMode(null);
            restartSync();
            if (created) {
              Alert.alert('Dükkân oluşturuldu', `Dükkân kodu: ${formatShopCode(code)}\n\nÖbür telefonlarda Ayarlar → Dükkâna katıl'a bu kodu yazın.`, [
                { text: 'Paylaş', onPress: () => shareCode(code) },
                { text: 'Tamam' },
              ]);
            } else {
              showToast('Dükkâna katıldınız, bilgiler geliyor');
            }
          }}
        />
      </View>
    );
  }

  const statusText = sync.online
    ? sync.pending ? `Çevrimiçi · ${sync.pending} kayıt gönderiliyor` : 'Çevrimiçi · her şey gönderildi'
    : sync.pending ? `Çevrimdışı · ${sync.pending} kayıt bekliyor` : 'Çevrimdışı · bağlantı bekleniyor';

  return (
    <View>
      <T style={st.groupTitle}>Dükkân bağlantısı</T>
      <View style={st.group}>
        <View style={[st.row, st.sep]}>
          <View style={{ flex: 1 }}>
            <T>Dükkân kodu</T>
            <T style={{ fontFamily: F.monoSemi, fontSize: 16, color: C.accentText, marginTop: 2 }}>{formatShopCode(s.shopCode)}</T>
          </View>
          <Btn title="Paylaş" height={40} icon={<IShare size={18} color={C.text} />} onPress={() => shareCode(s.shopCode)} />
        </View>
        <Row label="Bu telefonun adı" value={s.deviceName || 'Adsız'} onPress={() => setMode('rename')} />
        <View style={[st.row, st.sep]}>
          <View style={[st.dot, { backgroundColor: sync.online ? C.ok : sync.pending ? C.warn : C.faint }]} />
          <View style={{ flex: 1 }}>
            <T style={{ fontSize: 14 }}>{statusText}</T>
            {sync.error && !sync.online ? <T style={{ fontSize: 12, color: C.text4 }} numberOfLines={2}>{sync.error}</T> : null}
          </View>
        </View>
        <Row label="Bağlı telefonlar" onPress={() => setDevices(true)} />
        <Row label="Yeni dükkân kodu üret" sub="Kaybolan telefon ya da ayrılan çalışan için" onPress={rotate} />
        <Row label="Dükkândan ayrıl" danger onPress={leave} last />
      </View>
      {busy ? <ActivityIndicator color={C.accent} style={{ marginTop: 8 }} /> : null}
      <RenameModal
        visible={mode === 'rename'}
        current={s.deviceName}
        onClose={() => setMode(null)}
        onSave={(n) => {
          renameDevice(n);
          setMode(null);
          bump();
        }}
      />
      <DevicesModal visible={devices} onClose={() => setDevices(false)} myId={s.deviceId} />
    </View>
  );
}

function Row({ label, value, sub, onPress, last, danger }: { label: string; value?: string; sub?: string; onPress: () => void; last?: boolean; danger?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} android_ripple={{ color: 'rgba(255,255,255,0.08)' }} style={[st.row, last ? null : st.sep]}>
      <View style={{ flex: 1 }}>
        <T style={danger ? { color: C.critText } : null}>{label}</T>
        {sub ? <T style={{ fontSize: 12, color: C.text3 }}>{sub}</T> : null}
      </View>
      {value ? <T style={{ fontSize: 14, color: C.text3, maxWidth: '50%' }} numberOfLines={1}>{value}</T> : null}
      <IChevron size={18} color={C.faint} />
    </Pressable>
  );
}

function LinkModal({ mode, onClose, onDone }: { mode: 'create' | 'join' | null; onClose: () => void; onDone: (code: string, created: boolean) => void }) {
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const local = useMemo(() => (mode ? productCount() : 0), [mode]);

  useEffect(() => {
    if (mode) {
      setCode('');
      setName(mode === 'create' ? 'Kasa 1' : 'Kasa 2');
      setErr(null);
    }
  }, [mode]);
  if (!mode) return null;

  const go = async () => {
    const n = name.trim();
    if (!n) return setErr('Bu telefona bir ad verin, ör. Kasa 1');
    setBusy(true);
    setErr(null);
    try {
      if (mode === 'create') {
        const c = await createShop(n);
        onDone(c, true);
      } else {
        const c = cleanShopCode(code);
        if (!isShopCode(c)) throw new Error('Dükkân kodu 10 harf/rakam olmalı, ör. ABCDE-12345');
        const info = await checkShop(c);
        const shopName = info.name;
        if (!(await hasRoom(c))) {
          throw new Error(`Bu dükkâna en fazla ${MAX_PHONES} telefon bağlanabilir ve hepsi dolu. Bağlı bir telefonda Ayarlar → Bağlı telefonlar'dan kullanılmayan telefonu çıkarın, sonra tekrar deneyin.`);
        }
        const proceed = await new Promise<boolean>((resolve) => {
          if (local === 0 || info.keepsLocal) return resolve(true);
          Alert.alert(
            shopName ? `"${shopName}" dükkânına katılınsın mı?` : 'Dükkâna katılınsın mı?',
            `Bu telefondaki ${local} ürün ve satış kayıtları silinip dükkândaki bilgiler yüklenecek. İsterseniz önce Ayarlar → Yedek al ile yedek alın.`,
            [
              { text: 'Vazgeç', style: 'cancel', onPress: () => resolve(false) },
              { text: 'Katıl', style: 'destructive', onPress: () => resolve(true) },
            ]
          );
        });
        if (!proceed) return;
        await joinShop(c, n);
        onDone(c, false);
      }
    } catch (e: any) {
      setErr(e?.message ?? 'Olmadı, tekrar deneyin');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={st.dim} onPress={busy ? undefined : onClose}>
        <Pressable style={st.dialog} onPress={() => {}}>
          <T style={{ fontFamily: F.semibold, fontSize: 17 }}>{mode === 'create' ? 'Dükkân oluştur' : 'Dükkâna katıl'}</T>
          <T style={{ fontSize: 14, color: C.text2, lineHeight: 20 }}>
            {mode === 'create'
              ? `Bu telefondaki ${local} ürün ve son 30 günün satışları dükkâna yüklenir (daha eskisi bu telefonda kalır). Sonra çıkan dükkân kodunu öbür telefonlara yazın.`
              : 'İlk telefonda Ayarlar → Dükkân bağlantısı bölümünde görünen 10 haneli kodu yazın.'}
          </T>
          {mode === 'join' ? (
            <Field label="Dükkân kodu" value={code} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false} placeholder="ABCDE-12345" inputStyle={{ fontFamily: F.mono, letterSpacing: 1 }} maxLength={14} />
          ) : null}
          <Field label="Bu telefonun adı" value={name} onChangeText={setName} placeholder="ör. Kasa 1, Ahmet" hint="Gün sonunda hangi satışı kimin yaptığı bu adla görünür." maxLength={24} />
          {err ? <T style={{ color: C.critText, fontSize: 14 }}>{err}</T> : null}
          <T style={{ fontSize: 12, color: C.text4 }}>İnternet bağlantısı gerekir (mobil veri yeterli).</T>
          <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'flex-end', alignItems: 'center' }}>
            {busy ? <ActivityIndicator color={C.accent} /> : null}
            <Btn title="Vazgeç" kind="ghost" onPress={onClose} disabled={busy} />
            <Btn title={mode === 'create' ? 'Oluştur' : 'Katıl'} kind="primary" onPress={go} disabled={busy} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function RenameModal({ visible, current, onClose, onSave }: { visible: boolean; current: string; onClose: () => void; onSave: (n: string) => void }) {
  const [v, setV] = useState(current);
  useEffect(() => {
    if (visible) setV(current);
  }, [visible]);
  if (!visible) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={st.dim} onPress={onClose}>
        <Pressable style={st.dialog} onPress={() => {}}>
          <T style={{ fontFamily: F.semibold, fontSize: 17 }}>Bu telefonun adı</T>
          <Field autoFocus value={v} onChangeText={setV} placeholder="ör. Kasa 1, Ahmet" hint="Yeni satışlar bu adla görünür." maxLength={24} onSubmitEditing={() => v.trim() && onSave(v.trim())} />
          <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'flex-end' }}>
            <Btn title="Vazgeç" kind="ghost" onPress={onClose} />
            <Btn title="Kaydet" kind="primary" onPress={() => v.trim() && onSave(v.trim())} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function ago(d: Date | null): string {
  if (!d) return 'bilinmiyor';
  const min = Math.round((Date.now() - d.getTime()) / 60000);
  if (min < 2) return 'şimdi';
  if (min < 60) return `${min} dk önce`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} sa önce`;
  return `${Math.round(h / 24)} gün önce`;
}

function DevicesModal({ visible, onClose, myId }: { visible: boolean; onClose: () => void; myId: string }) {
  const [list, setList] = useState<Device[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const load = () => {
    setList(null);
    setErr(null);
    listDevices().then(setList).catch((e) => setErr(e.message));
  };
  useEffect(() => {
    if (visible) load();
  }, [visible]);
  if (!visible) return null;

  const remove = (d: Device) => {
    Alert.alert(
      `"${d.name || 'Adsız'}" çıkarılsın mı?`,
      'Bu telefonun dükkân bağlantısı kesilir ve yeri boşalır. O telefon tek başına çalışmaya devam eder; yeniden bağlanmak için Dükkâna katıl gerekir.',
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Çıkar',
          style: 'destructive',
          onPress: () => {
            removeDevice(d.slot).then(load).catch((e) => setErr(e.message));
          },
        },
      ]
    );
  };
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={st.sheetDim}>
        <View style={st.sheet}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <T style={{ fontFamily: F.semibold, fontSize: 17 }}>Bağlı telefonlar</T>
            <IconBtn label="Kapat" onPress={onClose}>
              <IClose />
            </IconBtn>
          </View>
          {err ? <T style={{ color: C.warnText }}>{err}</T> : null}
          {!list && !err ? <ActivityIndicator color={C.accent} /> : null}
          {list ? <T style={{ fontSize: 13, color: C.text3 }}>{list.length} / {MAX_PHONES} telefon bağlı</T> : null}
          <ScrollView>
            {(list || []).map((d) => (
              <View key={d.slot} style={[st.row, st.sep, { paddingLeft: 0 }]}>
                <View style={{ flex: 1 }}>
                  <T>{d.name || 'Adsız'}{d.deviceId === myId ? '  (bu telefon)' : ''}</T>
                  <T style={{ fontSize: 12, color: C.text3 }}>Son görülme: {ago(d.lastSeen)}</T>
                </View>
                {d.deviceId !== myId ? <Btn title="Çıkar" height={40} onPress={() => remove(d)} textStyle={{ color: C.critText, fontSize: 14 }} /> : null}
              </View>
            ))}
          </ScrollView>
          <T style={{ fontSize: 13, color: C.text3, lineHeight: 19 }}>
            Kullanılmayan telefonu "Çıkar" ile çıkarın, yeri boşalır. Telefon kaybolduysa ayrıca "Yeni dükkân kodu üret" ile eski kodu geçersiz kılın.
          </T>
        </View>
      </View>
    </Modal>
  );
}

const st = StyleSheet.create({
  groupTitle: { fontSize: 13, color: C.text3, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 6 },
  group: { marginHorizontal: 16, backgroundColor: C.panel, borderWidth: 1, borderColor: C.line, borderRadius: 10, overflow: 'hidden' },
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 14, paddingRight: 10, paddingVertical: 6 },
  sep: { borderBottomWidth: 1, borderBottomColor: C.lineSoft },
  dot: { width: 10, height: 10, borderRadius: 5 },
  dim: { flex: 1, backgroundColor: C.overlay, justifyContent: 'flex-start', padding: 20, paddingTop: 90 },
  dialog: { backgroundColor: C.panel, borderRadius: 12, borderWidth: 1, borderColor: C.line, padding: 16, gap: 12 },
  sheetDim: { flex: 1, backgroundColor: C.overlay, justifyContent: 'flex-end' },
  sheet: { maxHeight: '75%', backgroundColor: C.panel, borderTopLeftRadius: 20, borderTopRightRadius: 20, borderWidth: 1, borderColor: C.line, padding: 16, paddingBottom: 28, gap: 12 },
});
