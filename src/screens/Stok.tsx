import React, { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { C, F } from '../theme';
import { Badge, Btn, IconBtn, SubBar, T } from '../ui';
import { IAlert, ICheck, IClose, IMinus, IPlus, ISearch } from '../icons';
import { CameraBox } from '../components/CameraBox';
import { useApp } from '../state';
import { addStock, dayMoves, findByCode, getProduct, listProducts } from '../db';
import { dayKey, hhmm } from '../logic/dates';
import { tl } from '../logic/money';
import { norm } from '../logic/excelImport';
import { Product } from '../logic/types';
import { scanFeedback } from '../feedback';
import { useKeyboardHeight } from '../insets';

const QUICK = [6, 12, 24, 48];

export function Stok() {
  const { pop, push, version, bump, showToast } = useApp();
  const [pid, setPid] = useState<number | null>(null);
  const [unknown, setUnknown] = useState<string | null>(null);
  const [qty, setQty] = useState('');
  const [pick, setPick] = useState(false);
  const kb = useKeyboardHeight();

  const product = useMemo(() => (pid ? getProduct(pid) : null), [pid, version]);
  const moves = useMemo(() => dayMoves(dayKey()), [version]);
  const n = Number(qty);
  const valid = Number.isInteger(n) && n > 0;

  const choose = (p: Product) => {
    setPid(p.id);
    setUnknown(null);
    setQty('');
  };

  const onCode = (code: string) => {
    const p = findByCode(code);
    if (p) {
      scanFeedback('ok');
      choose(p);
    } else {
      scanFeedback('unknown');
      setPid(null);
      setUnknown(code);
    }
  };

  const save = () => {
    if (!product || !valid) return;
    addStock(product.id, n);
    bump();
    showToast(`${product.name}: ${n} adet eklendi, stok ${product.stock + n}`);
    setPid(null);
    setQty('');
  };

  return (
    <View style={{ flex: 1 }}>
      <SubBar title="Mal girişi" onBack={pop} right={<T style={{ fontSize: 13, color: C.text3, marginRight: 6 }}>Gelen ürünü okutun</T>} />
      <CameraBox height={150} frame={{ w: 220, h: 100 }} hint="" onCode={onCode} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 24 + kb }} keyboardShouldPersistTaps="handled">
        {product ? (
          <View style={[st.card]}>
            <View style={{ flex: 1 }}>
              <T style={{ fontFamily: F.semibold, fontSize: 17 }}>{product.name}</T>
              <T style={{ fontFamily: F.mono, fontSize: 12, color: C.text4 }}>{product.code ?? 'barkodsuz'} · {tl(product.price)}</T>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <T style={{ fontSize: 12, color: C.text3 }}>Şu an stokta</T>
              <Badge kind={product.stock <= 0 ? 'crit' : product.stock < product.threshold ? 'warn' : 'ok'}>{product.stock} adet</Badge>
            </View>
          </View>
        ) : unknown ? (
          <View style={st.unknown}>
            <IAlert size={20} color={C.warn} />
            <View style={{ flex: 1 }}>
              <T style={{ color: C.warnText, fontFamily: F.semibold, fontSize: 14 }}>Bu kod kayıtlı değil</T>
              <T style={{ fontFamily: F.mono, fontSize: 12, color: C.text2 }} numberOfLines={1}>{unknown}</T>
            </View>
            <Btn title="Ürün ekle" kind="primary" height={40} onPress={() => push({ name: 'urunEkle', code: unknown })} />
          </View>
        ) : (
          <View style={[st.card, { justifyContent: 'center' }]}>
            <T style={{ color: C.text3, fontSize: 14, flex: 1 }}>Ürünü kameraya okutun ya da barkodsuz bir ürün seçin.</T>
          </View>
        )}

        <Btn title="Listeden ürün seç" height={44} onPress={() => setPick(true)} />

        <View style={{ gap: 8, opacity: product ? 1 : 0.45 }} pointerEvents={product ? 'auto' : 'none'}>
          <T style={{ fontSize: 13, color: C.text3 }}>Gelen adet</T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Pressable accessibilityRole="button" accessibilityLabel="Azalt" style={st.big} onPress={() => setQty(String(Math.max(0, (Number(qty) || 0) - 1)))}>
              <IMinus />
            </Pressable>
            <TextInput
              value={qty}
              onChangeText={(t) => setQty(t.replace(/[^0-9]/g, ''))}
              keyboardType="number-pad"
              placeholder="0"
              placeholderTextColor={C.faint}
              accessibilityLabel="Gelen adet"
              style={st.qty}
            />
            <Pressable accessibilityRole="button" accessibilityLabel="Artır" style={st.big} onPress={() => setQty(String((Number(qty) || 0) + 1))}>
              <IPlus />
            </Pressable>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {QUICK.map((q) => (
              <Pressable key={q} accessibilityRole="button" onPress={() => setQty(String(q))} style={[st.chip, Number(qty) === q ? st.chipOn : null]}>
                <T style={[{ color: C.text2 }, Number(qty) === q ? { color: C.accentText, fontFamily: F.semibold } : null]}>{q}</T>
              </Pressable>
            ))}
          </View>
        </View>

        {product && valid ? (
          <View style={st.result}>
            <T style={{ fontSize: 14, color: C.text2 }}>Yeni stok</T>
            <T style={{ color: C.okText, fontFamily: F.semibold }}>{product.stock} + {n} = {product.stock + n} adet</T>
          </View>
        ) : null}

        <Btn title="Stoka ekle" kind="primary" height={52} disabled={!product || !valid} icon={<ICheck size={20} color="#fff" />} onPress={save} textStyle={{ fontSize: 17 }} />

        <View>
          <T style={{ fontSize: 13, color: C.text3, marginBottom: 4 }}>Bugün gelenler</T>
          {moves.length ? (
            moves.map((m) => (
              <View key={m.id} style={st.move}>
                <T style={{ width: 48, fontFamily: F.mono, fontSize: 12, color: C.text4 }}>{hhmm(m.created_at)}</T>
                <T style={{ flex: 1 }} numberOfLines={1}>{m.name}</T>
                <T style={{ color: C.okText, fontFamily: F.semibold }}>+{m.qty}</T>
              </View>
            ))
          ) : (
            <T style={{ fontSize: 14, color: C.text4 }}>Bugün henüz mal girişi yok.</T>
          )}
        </View>
      </ScrollView>
      <ProductPicker visible={pick} onClose={() => setPick(false)} onPick={(p) => { setPick(false); choose(p); }} />
    </View>
  );
}

export function ProductPicker({ visible, onClose, onPick }: { visible: boolean; onClose: () => void; onPick: (p: Product) => void }) {
  const [q, setQ] = useState('');
  const all = useMemo(() => (visible ? listProducts() : []), [visible]);
  const nq = norm(q);
  const list = nq ? all.filter((p) => norm(p.name).includes(nq)) : [...all.filter((p) => !p.code), ...all.filter((p) => p.code)];
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={st.dim}>
        <View style={st.sheet}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <T style={{ fontFamily: F.semibold, fontSize: 17 }}>Ürün seç</T>
            <IconBtn label="Kapat" onPress={onClose}>
              <IClose />
            </IconBtn>
          </View>
          <View style={{ justifyContent: 'center' }}>
            <View style={{ position: 'absolute', left: 12, zIndex: 1 }} pointerEvents="none">
              <ISearch size={18} color={C.text4} />
            </View>
            <TextInput value={q} onChangeText={setQ} placeholder="Ürün adı" placeholderTextColor={C.faint} style={st.search} accessibilityLabel="Ürün ara" />
          </View>
          <FlatList
            data={list}
            keyExtractor={(p) => String(p.id)}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => (
              <Pressable accessibilityRole="button" onPress={() => onPick(item)} style={st.pickRow}>
                <View style={{ flex: 1 }}>
                  <T numberOfLines={1}>{item.name}</T>
                  <T style={{ fontFamily: F.mono, fontSize: 12, color: C.text4 }}>{item.code ?? 'barkodsuz'}</T>
                </View>
                <T style={{ fontSize: 13, color: C.text3 }}>{item.stock} adet</T>
              </Pressable>
            )}
            ListEmptyComponent={<T style={{ color: C.text3, padding: 16 }}>Ürün bulunamadı.</T>}
          />
        </View>
      </View>
    </Modal>
  );
}

const st = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, minHeight: 70, backgroundColor: C.panel, borderWidth: 1, borderColor: C.line, borderRadius: 10 },
  unknown: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: C.warnLine, backgroundColor: C.warnSoft },
  big: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center', backgroundColor: C.surface, borderWidth: 1, borderColor: C.lineStrong, borderRadius: 10 },
  qty: { flex: 1, height: 56, textAlign: 'center', backgroundColor: C.field, borderWidth: 1, borderColor: C.lineStrong, borderRadius: 10, color: C.text, fontFamily: F.semibold, fontSize: 28 },
  chip: { flex: 1, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, borderWidth: 1, borderColor: C.line },
  chipOn: { backgroundColor: C.accentSoft, borderColor: C.accentLine },
  result: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 12, borderRadius: 8, borderWidth: 1, borderColor: C.okLine, backgroundColor: 'rgba(76,199,146,0.12)' },
  move: { height: 42, flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 1, borderBottomColor: C.lineSoft },
  dim: { flex: 1, backgroundColor: C.overlay, justifyContent: 'flex-end' },
  sheet: { maxHeight: '80%', backgroundColor: C.panel, borderTopLeftRadius: 20, borderTopRightRadius: 20, borderWidth: 1, borderColor: C.line, padding: 16, paddingBottom: 28, gap: 12 },
  search: { height: 48, paddingLeft: 38, paddingRight: 12, backgroundColor: C.field, borderWidth: 1, borderColor: C.lineStrong, borderRadius: 8, color: C.text, fontFamily: F.regular, fontSize: 15 },
  pickRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 1, borderBottomColor: C.lineSoft, paddingVertical: 6 },
});
