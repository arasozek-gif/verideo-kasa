import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, FlatList, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { C, F } from '../theme';
import { Btn, Field, IconBtn, T, TopBar } from '../ui';
import { ICheck, ICheckCircle, IAlert, IClose, IKeyboard, IMinus, IPlus, ITrash } from '../icons';
import { CameraBox } from '../components/CameraBox';
import { useApp } from '../state';
import { findByCode, finishSale, quickProducts, undoSale } from '../db';
import { normalizeCode } from '../logic/codes';
import { tl, tlShort } from '../logic/money';
import { CartLine, Product } from '../logic/types';
import { scanFeedback } from '../feedback';
import { SyncPill } from '../components/SyncPill';

export function Kasa() {
  const { cart, addToCart, setQty, clearCart, setCartLines, push, version, bump, showToast } = useApp();
  const [added, setAdded] = useState<{ name: string; price: number; n: number } | null>(null);
  const [unknown, setUnknown] = useState<string | null>(null);
  const [manual, setManual] = useState(false);
  const addedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const quick = useMemo(() => quickProducts(), [version]);
  const total = cart.reduce((s, l) => s + l.price * l.qty, 0);
  const count = cart.reduce((s, l) => s + l.qty, 0);

  useEffect(() => () => {
    if (addedTimer.current) clearTimeout(addedTimer.current);
  }, []);

  const flashAdded = (p: Product) => {
    if (addedTimer.current) clearTimeout(addedTimer.current);
    setAdded({ name: p.name, price: p.price, n: Date.now() });
    addedTimer.current = setTimeout(() => setAdded(null), 2500);
  };

  const add = (p: Product) => {
    addToCart(p);
    flashAdded(p);
  };

  const onCode = (code: string) => {
    const p = findByCode(code);
    if (p) {
      scanFeedback('ok');
      setUnknown(null);
      add(p);
    } else {
      scanFeedback('unknown');
      setUnknown(code);
    }
  };

  const finish = () => {
    if (!cart.length) return;
    const snapshot: CartLine[] = cart.map((l) => ({ ...l }));
    const sum = total;
    const id = finishSale(cart);
    clearCart();
    setAdded(null);
    setUnknown(null);
    bump();
    showToast(`Satış kaydedildi · ${tl(sum)}`, {
      action: {
        label: 'Geri al',
        run: () => {
          undoSale(id);
          setCartLines(snapshot);
          bump();
          showToast('Satış geri alındı, ürünler sepette', { kind: 'info' });
        },
      },
    });
  };

  const askClear = () => {
    if (!cart.length) return;
    Alert.alert('Sepet temizlensin mi?', 'Sepetteki bütün ürünler çıkarılacak.', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Temizle', style: 'destructive', onPress: clearCart },
    ]);
  };

  return (
    <View style={{ flex: 1 }}>
      <TopBar
        right={
          <>
            <SyncPill />
            <IconBtn label="Barkodu elle yaz" onPress={() => setManual(true)}>
              <IKeyboard />
            </IconBtn>
          </>
        }
      />
      <CameraBox
        height={150}
        frame={{ w: 250, h: 84 }}
        onCode={onCode}
        overlay={
          added ? (
            <View style={st.addedPill}>
              <ICheckCircle size={18} color={C.ok} />
              <T style={st.addedText} numberOfLines={1}>{added.name} eklendi</T>
              <T style={[st.addedText, { fontFamily: F.mono }]}>+{tl(added.price)}</T>
            </View>
          ) : null
        }
      />

      {unknown ? (
        <View style={st.unknown}>
          <IAlert size={20} color={C.warn} />
          <View style={{ flex: 1 }}>
            <T style={{ color: C.warnText, fontFamily: F.semibold, fontSize: 14 }}>Bu kod kayıtlı değil</T>
            <T style={{ fontFamily: F.mono, fontSize: 12, color: C.text2 }} numberOfLines={1}>{unknown}</T>
          </View>
          <Btn title="Ürün ekle" kind="primary" height={40} onPress={() => { const c = unknown; setUnknown(null); push({ name: 'urunEkle', code: c, toCart: true }); }} />
          <IconBtn label="Kapat" onPress={() => setUnknown(null)}>
            <IClose size={18} color={C.text3} />
          </IconBtn>
        </View>
      ) : null}

      {quick.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={st.quickRow} keyboardShouldPersistTaps="handled">
          <T style={st.quickLabel}>{'Hızlı\ntuş'}</T>
          {quick.map((p) => (
            <Pressable
              key={p.id}
              accessibilityRole="button"
              accessibilityLabel={`${p.name} ekle, ${tl(p.price)}`}
              onPress={() => {
                scanFeedback('ok');
                setUnknown(null);
                add(p);
              }}
              style={({ pressed }) => [st.quickBtn, pressed ? { backgroundColor: C.selected } : null]}
            >
              <T style={st.quickName}>{p.name}</T>
              <T style={st.quickPrice}>{tlShort(p.price)}</T>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      <View style={st.cartHead}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
          <T style={{ fontFamily: F.semibold, fontSize: 16 }}>Sepet</T>
          <T style={{ fontSize: 13, color: C.text3 }}>{cart.length} çeşit · {count} adet</T>
        </View>
        {cart.length ? (
          <Pressable accessibilityRole="button" onPress={askClear} style={st.clearBtn}>
            <ITrash size={18} color={C.text3} />
            <T style={{ color: C.text3, fontSize: 14 }}>Temizle</T>
          </Pressable>
        ) : null}
      </View>

      <FlatList
        style={{ flex: 1 }}
        data={cart}
        keyExtractor={(l) => String(l.productId)}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <View style={st.empty}>
            <T style={{ color: C.text3, textAlign: 'center', fontSize: 14 }}>
              Ürünleri kameraya okutun{quick.length ? ' ya da hızlı tuşlara dokunun' : ''}.
            </T>
          </View>
        }
        renderItem={({ item }) => (
          <View style={st.row}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T style={st.rowName} numberOfLines={1}>{item.name}</T>
              <T style={st.rowSub} numberOfLines={1}>{tl(item.price)}</T>
            </View>
            <View style={st.stepper}>
              <Pressable accessibilityRole="button" accessibilityLabel="Azalt" onPress={() => setQty(item.productId, item.qty - 1)} style={st.stepBtn}>
                {item.qty === 1 ? <ITrash size={16} color={C.text3} /> : <IMinus size={16} />}
              </Pressable>
              <T style={st.qty}>{item.qty}</T>
              <Pressable accessibilityRole="button" accessibilityLabel="Artır" onPress={() => setQty(item.productId, item.qty + 1)} style={st.stepBtn}>
                <IPlus size={16} />
              </Pressable>
            </View>
            <T style={st.lineTotal}>{tl(item.price * item.qty)}</T>
          </View>
        )}
      />

      {/* toplam ve düğme tek satırda: sepete daha çok yer kalsın */}
      <View style={st.totalBox}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T style={{ color: C.text3, fontSize: 13 }}>Toplam</T>
          <T style={st.total} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{tl(total)}</T>
        </View>
        <Btn title="Satışı bitir" kind="primary" height={52} disabled={!cart.length} onPress={finish} icon={<ICheck size={20} color="#fff" />} textStyle={{ fontSize: 17 }} style={{ flex: 1 }} />
      </View>

      <ManualCode
        visible={manual}
        onClose={() => setManual(false)}
        onSubmit={(c) => {
          setManual(false);
          onCode(c);
        }}
      />
    </View>
  );
}

function ManualCode({ visible, onClose, onSubmit }: { visible: boolean; onClose: () => void; onSubmit: (code: string) => void }) {
  const [v, setV] = useState('');
  useEffect(() => {
    if (visible) setV('');
  }, [visible]);
  const ok = () => {
    const c = normalizeCode(v);
    if (c) onSubmit(c);
  };
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={st.dim} onPress={onClose}>
        <Pressable style={st.dialog} onPress={() => {}}>
          <T style={{ fontFamily: F.semibold, fontSize: 17 }}>Barkodu elle yaz</T>
          <Field
            autoFocus
            value={v}
            onChangeText={setV}
            keyboardType="number-pad"
            placeholder="ör. 8690000100015"
            returnKeyType="done"
            onSubmitEditing={ok}
            inputStyle={{ fontFamily: F.mono }}
          />
          <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'flex-end' }}>
            <Btn title="Vazgeç" kind="ghost" onPress={onClose} />
            <Btn title="Ekle" kind="primary" onPress={ok} disabled={!v.trim()} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const st = StyleSheet.create({
  addedPill: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, height: 36, paddingHorizontal: 12, borderRadius: 18, borderWidth: 1, borderColor: C.okLine, backgroundColor: 'rgba(12,26,48,0.92)', maxWidth: '100%' },
  addedText: { color: C.okText, fontSize: 14, fontFamily: F.medium, flexShrink: 1 },
  unknown: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 16, marginTop: 10, paddingLeft: 12, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: C.warnLine, backgroundColor: C.warnSoft },
  quickRow: { paddingLeft: 16, paddingRight: 8, paddingTop: 10, gap: 8, alignItems: 'center' },
  quickLabel: { fontSize: 12, lineHeight: 15, color: C.text3 },
  quickBtn: { height: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, borderRadius: 22, borderWidth: 1, borderColor: C.lineStrong, backgroundColor: C.surface },
  quickName: { fontFamily: F.medium, fontSize: 15 },
  quickPrice: { fontSize: 14, color: C.text3 },
  cartHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 16, paddingRight: 8, paddingTop: 6, paddingBottom: 2 },
  clearBtn: { height: 36, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 8 },
  empty: { padding: 28, alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 5, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: C.lineSoft },
  rowName: { fontFamily: F.medium, fontSize: 15 },
  rowSub: { fontFamily: F.mono, fontSize: 12, color: C.text4 },
  stepper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: C.lineStrong, borderRadius: 8 },
  stepBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  qty: { width: 26, textAlign: 'center', fontFamily: F.semibold },
  lineTotal: { width: 84, textAlign: 'right', fontFamily: F.semibold },
  totalBox: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 16, gap: 12, backgroundColor: C.panel, borderTopWidth: 1, borderTopColor: C.line },
  total: { fontSize: 30, fontFamily: F.semibold, lineHeight: 36 },
  dim: { flex: 1, backgroundColor: C.overlay, justifyContent: 'flex-start', padding: 20, paddingTop: 110 },
  dialog: { backgroundColor: C.panel, borderRadius: 12, borderWidth: 1, borderColor: C.line, padding: 16, gap: 14 },
});
