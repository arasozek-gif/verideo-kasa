import React, { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { C, F } from '../theme';
import { Btn, Field, SubBar, T, Toggle } from '../ui';
import { ICheck, IScan, ITag, ITrash } from '../icons';
import { ScannerModal } from '../components/CameraBox';
import { useApp } from '../state';
import { deleteProduct, findByCode, getProduct, getSettings, saveProduct } from '../db';
import { normalizeCode } from '../logic/codes';
import { isShopMadeCode, newShopBarcode } from '../logic/barcode';
import { kurusToInput, parseMoney } from '../logic/money';
import { useKeyboardHeight } from '../insets';

export function UrunEkle({ id, code: initialCode, toCart }: { id?: number; code?: string; toCart?: boolean }) {
  const { pop, bump, refreshCart, addToCart, showToast } = useApp();
  const existing = useMemo(() => (id ? getProduct(id) : null), [id]);
  const defaults = useMemo(() => getSettings(), []);

  const [code, setCode] = useState(existing?.code ?? initialCode ?? '');
  const [noCode, setNoCode] = useState(existing ? existing.code === null : false);
  const [name, setName] = useState(existing?.name ?? '');
  const [price, setPrice] = useState(existing ? kurusToInput(existing.price) : '');
  const [stock, setStock] = useState(existing ? String(existing.stock) : '');
  const [threshold, setThreshold] = useState(String(existing?.threshold ?? defaults.defaultThreshold));
  const [quick, setQuick] = useState(existing ? existing.quick === 1 : false);
  const [err, setErr] = useState<Record<string, string>>({});
  const [formErr, setFormErr] = useState<string | null>(null);
  const [scan, setScan] = useState(false);
  const kb = useKeyboardHeight();

  const reset = () => {
    setCode('');
    setNoCode(false);
    setName('');
    setPrice('');
    setStock('');
    setThreshold(String(defaults.defaultThreshold));
    setQuick(false);
    setErr({});
    setFormErr(null);
  };

  const save = (andNew: boolean) => {
    const e: Record<string, string> = {};
    const c = noCode ? null : normalizeCode(code) || null;
    if (!noCode && !c) e.code = 'Barkodu okutun ya da "Bu ürünün barkodu yok" kutusunu işaretleyin.';
    const n = name.trim();
    if (!n) e.name = 'Ürün adını yazın.';
    const pr = parseMoney(price);
    if (pr === null) e.price = price.trim() ? 'Fiyat okunamadı. Örnek: 42,50' : 'Fiyatı yazın.';
    const sk = stock.trim() === '' ? 0 : Number(stock.trim());
    if (!Number.isInteger(sk) || sk < 0) e.stock = 'Tam sayı yazın.';
    const th = threshold.trim() === '' ? 0 : Number(threshold.trim());
    if (!Number.isInteger(th) || th < 0) e.threshold = 'Tam sayı yazın.';
    setErr(e);
    if (Object.keys(e).length) return;

    const r = saveProduct({ id: existing?.id, code: c, name: n, price: pr!, stock: sk, threshold: th, quick: quick ? 1 : 0 });
    if ('error' in r) {
      setFormErr(r.error);
      return;
    }
    bump();
    refreshCart(getProduct);
    const saved = getProduct(r.id);
    if (toCart && saved) {
      addToCart(saved);
      showToast(`${saved.name} kaydedildi ve sepete eklendi`);
    } else {
      // fiyatı etikette yazan ürün: eski etiket yanlış fiyat gösterir
      if (existing && existing.price !== pr && isShopMadeCode(c)) showToast(`${n} kaydedildi. Fiyat değişti, etiketini yeniden basın.`, { kind: 'info', ms: 5000 });
      else showToast(`${n} kaydedildi`);
    }
    if (andNew) reset();
    else pop();
  };

  // Etiket basmak için dükkân içi barkod (200 ile başlayan); kaydedince ürüne yazılır
  const generate = () => {
    const c = newShopBarcode((x) => {
      const o = findByCode(x);
      return !!o && o.id !== existing?.id;
    });
    setCode(c);
    setNoCode(false);
    setFormErr(null);
    setErr((e) => ({ ...e, code: '' }));
  };

  const remove = () => {
    if (!existing) return;
    Alert.alert('Ürün silinsin mi?', `"${existing.name}" ürün listesinden silinecek. Geçmiş satışlar raporlarda kalır.`, [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: () => {
          deleteProduct(existing.id);
          bump();
          refreshCart(getProduct);
          showToast(`${existing.name} silindi`, { kind: 'info' });
          pop();
        },
      },
    ]);
  };

  return (
    <View style={{ flex: 1 }}>
      <SubBar
        title={existing ? 'Ürünü düzenle' : 'Yeni ürün'}
        onBack={pop}
        right={
          existing ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Ürünü sil" onPress={remove} style={st.del}>
              <ITrash size={20} color={C.critText} />
            </Pressable>
          ) : null
        }
      />
      <ScrollView contentContainerStyle={[st.form, { paddingBottom: 40 + kb }]} keyboardShouldPersistTaps="handled">
        {formErr ? (
          <View style={st.formErr}>
            <T style={{ color: C.critText, fontSize: 14 }}>{formErr}</T>
          </View>
        ) : null}

        {!noCode ? (
          <Field
            label="Barkod / QR"
            value={code}
            onChangeText={(t) => {
              setCode(t);
              setFormErr(null);
            }}
            keyboardType="default"
            autoCapitalize="none"
            placeholder="Okutun ya da yazın"
            error={err.code}
            hint={isShopMadeCode(normalizeCode(code)) ? 'Bu barkodu program üretti. Etiketini Ürünler › Etiket ekranından basabilirsiniz.' : undefined}
            inputStyle={{ fontFamily: F.mono }}
            right={<Btn title="Okut" height={48} icon={<IScan size={20} color={C.text} />} onPress={() => setScan(true)} />}
          />
        ) : null}
        <View style={st.checkRow}>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: noCode }}
            onPress={() => {
              const v = !noCode;
              setNoCode(v);
              if (v && !existing) setQuick(true);
              setErr((e) => ({ ...e, code: '' }));
            }}
            style={[st.check, { flex: 1 }]}
          >
            <View style={[st.box, noCode ? st.boxOn : null]}>{noCode ? <ICheck size={14} color={C.bg} /> : null}</View>
            <T style={{ fontSize: 14, color: C.text2 }}>Bu ürünün barkodu yok</T>
          </Pressable>
          {noCode || !code.trim() ? (
            <Btn title="Barkod üret" accessibilityLabel="Etiket için barkod üret" kind="ghost" height={40} icon={<ITag size={18} color={C.link} />} textStyle={{ color: C.link, fontSize: 15 }} style={{ paddingHorizontal: 8 }} onPress={generate} />
          ) : null}
        </View>

        <Field label="Ürün adı" value={name} onChangeText={setName} placeholder="ör. Su 0,5 L" error={err.name} autoCapitalize="sentences" maxLength={80} />

        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Field style={{ flex: 1 }} label="Satış fiyatı (₺)" value={price} onChangeText={setPrice} keyboardType="decimal-pad" placeholder="0,00" error={err.price} />
          <Field style={{ flex: 1 }} label="Stoktaki adet" value={stock} onChangeText={setStock} keyboardType="number-pad" placeholder="0" error={err.stock} />
        </View>

        <Field
          label="Uyarı sınırı"
          value={threshold}
          onChangeText={setThreshold}
          keyboardType="number-pad"
          error={err.threshold}
          inputStyle={{ flex: 0, width: 96 }}
          right={<T style={{ flex: 1, fontSize: 13, color: C.text3 }}>Stok bu sayının altına inince Gün sonu'nda uyarır</T>}
        />

        <Pressable accessibilityRole="switch" accessibilityState={{ checked: quick }} onPress={() => setQuick((v) => !v)} style={st.quick}>
          <View style={{ flex: 1 }}>
            <T style={{ fontFamily: F.medium }}>Kasada tuş olarak göster</T>
            <T style={{ fontSize: 13, color: C.text3, marginTop: 2 }}>Barkodsuz ya da çok satılan ürünler kasada tek dokunuşla eklenir</T>
          </View>
          <Toggle value={quick} />
        </Pressable>

        <View style={{ gap: 8, marginTop: 8 }}>
          <Btn title="Kaydet" kind="primary" height={52} icon={<ICheck size={20} color="#fff" />} onPress={() => save(false)} textStyle={{ fontSize: 17 }} />
          {!existing && !toCart ? <Btn title="Kaydet ve yenisini ekle" kind="ghost" style={{ borderColor: C.lineStrong }} onPress={() => save(true)} /> : null}
        </View>
      </ScrollView>
      <ScannerModal
        visible={scan}
        onClose={() => setScan(false)}
        onCode={(c) => {
          setCode(c);
          setNoCode(false);
          setFormErr(null);
          setErr((e) => ({ ...e, code: '' }));
        }}
      />
    </View>
  );
}

const st = StyleSheet.create({
  form: { padding: 16, gap: 16, paddingBottom: 40 },
  formErr: { padding: 12, borderRadius: 8, borderWidth: 1, borderColor: C.critLine, backgroundColor: C.critSoft },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: -8 },
  check: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 10 },
  box: { width: 22, height: 22, borderRadius: 4, borderWidth: 2, borderColor: C.lineStrong, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: C.accent, borderColor: C.accent },
  quick: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, backgroundColor: C.panel, borderWidth: 1, borderColor: C.line, borderRadius: 10 },
  del: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
