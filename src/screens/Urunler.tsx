import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { C, F } from '../theme';
import { Badge, Btn, Chip, IconBtn, T, TopBar } from '../ui';
import { IBox, IPlus, IScan, ISearch, ISheet, ITag } from '../icons';
import { ScannerModal } from '../components/CameraBox';
import { useApp } from '../state';
import { findByCode, listProducts } from '../db';
import { tl } from '../logic/money';
import { norm } from '../logic/excelImport';
import { Product, PRODUCT_LIMIT } from '../logic/types';
import { TextInput } from 'react-native';

type Filter = 'all' | 'low' | 'quick';

export function Urunler() {
  const { push, version, showToast } = useApp();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [scan, setScan] = useState(false);

  const all = useMemo(() => listProducts(), [version]);
  const low = all.filter((p) => p.stock < p.threshold || p.stock <= 0);
  const quick = all.filter((p) => p.quick === 1);
  const full = all.length >= PRODUCT_LIMIT;

  const shown = useMemo(() => {
    let list = filter === 'low' ? low : filter === 'quick' ? quick : all;
    const nq = norm(q);
    if (nq) list = list.filter((p) => norm(p.name).includes(nq) || (p.code ?? '').includes(q.trim()));
    return list;
  }, [all, filter, q]);

  const newProduct = () => {
    if (full) {
      showToast(`En fazla ${PRODUCT_LIMIT} ürün kaydedilebilir.`, { kind: 'warn' });
      return;
    }
    push({ name: 'urunEkle' });
  };

  return (
    <View style={{ flex: 1 }}>
      <TopBar right={<Btn title="Yeni ürün" kind="primary" height={40} icon={<IPlus size={18} color="#fff" />} onPress={newProduct} />} />
      <View style={{ paddingHorizontal: 16, paddingTop: 12, gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
          <T style={{ fontFamily: F.semibold, fontSize: 20 }}>Ürünler</T>
          <T style={{ fontSize: 13, color: full ? C.warnText : C.text3 }}>{all.length} / {PRODUCT_LIMIT} ürün</T>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <View style={{ position: 'absolute', left: 12, zIndex: 1 }} pointerEvents="none">
              <ISearch size={18} color={C.text4} />
            </View>
            <TextInput
              value={q}
              onChangeText={setQ}
              placeholder="Ürün adı ya da barkod"
              placeholderTextColor={C.faint}
              cursorColor={C.accent}
              accessibilityLabel="Ürün ara"
              style={st.search}
            />
          </View>
          <IconBtn label="Barkod okutarak ara" onPress={() => setScan(true)} style={st.scanBtn}>
            <IScan />
          </IconBtn>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Btn title="Mal geldi" style={st.tool} textStyle={st.toolText} height={44} icon={<IBox size={18} color={C.text} />} onPress={() => push({ name: 'stok' })} />
          <Btn title="Excel" accessibilityLabel="Excel'den yükle" style={st.tool} textStyle={st.toolText} height={44} icon={<ISheet size={18} color={C.text} />} onPress={() => push({ name: 'excel' })} />
          <Btn title="Etiket" accessibilityLabel="Barkod etiketi bas" style={st.tool} textStyle={st.toolText} height={44} icon={<ITag size={18} color={C.text} />} onPress={() => push({ name: 'etiket' })} />
        </View>
        <View style={{ flexDirection: 'row', gap: 8, paddingBottom: 8, flexWrap: 'wrap' }}>
          <Chip title={`Tümü ${all.length}`} selected={filter === 'all'} onPress={() => setFilter('all')} />
          <Chip title="Stoku azalan" selected={filter === 'low'} onPress={() => setFilter('low')} extra={<T style={{ color: C.warnText, fontFamily: F.semibold, fontSize: 14 }}>{low.length}</T>} />
          <Chip title={`Kasada tuş ${quick.length}`} selected={filter === 'quick'} onPress={() => setFilter('quick')} />
        </View>
      </View>
      <FlatList
        style={{ flex: 1, borderTopWidth: 1, borderTopColor: C.line }}
        data={shown}
        keyExtractor={(p) => String(p.id)}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <View style={{ padding: 28, gap: 6 }}>
            <T style={{ color: C.text3, textAlign: 'center' }}>
              {all.length === 0
                ? 'Henüz ürün yok. "Yeni ürün" ile tek tek ekleyin ya da "Excel\'den yükle" ile listeyi bir seferde yükleyin.'
                : 'Aramaya uyan ürün yok.'}
            </T>
          </View>
        }
        renderItem={({ item }) => <Row p={item} onPress={() => push({ name: 'urunEkle', id: item.id })} />}
      />
      <ScannerModal
        visible={scan}
        onClose={() => setScan(false)}
        onCode={(code) => {
          const p = findByCode(code);
          if (p) push({ name: 'urunEkle', id: p.id });
          else if (full) showToast(`Bu kod kayıtlı değil. ${PRODUCT_LIMIT} ürün sınırı dolu.`, { kind: 'warn' });
          else push({ name: 'urunEkle', code });
        }}
      />
    </View>
  );
}

function Row({ p, onPress }: { p: Product; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" android_ripple={{ color: 'rgba(255,255,255,0.08)' }} style={st.row}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T style={{ fontFamily: F.medium }} numberOfLines={1}>{p.name}</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
          <T style={{ fontFamily: F.mono, fontSize: 12, color: C.text4 }} numberOfLines={1}>{p.code ?? 'barkodsuz'}</T>
          {p.quick ? <Badge kind="accent">kasada tuş</Badge> : null}
        </View>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 3 }}>
        <T style={{ fontFamily: F.semibold }}>{tl(p.price)}</T>
        {p.stock <= 0 ? (
          <Badge kind="crit">Bitti</Badge>
        ) : p.stock < p.threshold ? (
          <Badge kind="warn">{p.stock} kaldı</Badge>
        ) : (
          <T style={{ fontSize: 12, color: C.text3 }}>{p.stock} adet</T>
        )}
      </View>
    </Pressable>
  );
}

const st = StyleSheet.create({
  search: { height: 48, paddingLeft: 38, paddingRight: 12, backgroundColor: C.field, borderWidth: 1, borderColor: C.lineStrong, borderRadius: 8, color: C.text, fontFamily: F.regular, fontSize: 15 },
  tool: { flexGrow: 1, paddingHorizontal: 10, gap: 6 },
  toolText: { fontSize: 15 },
  scanBtn: { width: 48, height: 48, backgroundColor: C.surface, borderWidth: 1, borderColor: C.lineStrong },
  row: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.lineSoft },
});
