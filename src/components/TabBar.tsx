import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { C, F } from '../theme';
import { T } from '../ui';
import { IBox, IChart, IScan, ISliders } from '../icons';
import { Tab, useApp } from '../state';

const ITEMS: { tab: Tab; label: string; Icon: typeof IScan }[] = [
  { tab: 'kasa', label: 'Kasa', Icon: IScan },
  { tab: 'urunler', label: 'Ürünler', Icon: IBox },
  { tab: 'gunsonu', label: 'Gün sonu', Icon: IChart },
  { tab: 'ayarlar', label: 'Ayarlar', Icon: ISliders },
];

export function TabBar({ bottomInset }: { bottomInset: number }) {
  const { tab, setTab } = useApp();
  return (
    <View style={[st.bar, { paddingBottom: bottomInset, height: 64 + bottomInset }]} accessibilityRole="tablist">
      {ITEMS.map(({ tab: t, label, Icon }) => {
        const on = t === tab;
        return (
          <Pressable
            key={t}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => setTab(t)}
            style={[st.item, on ? st.itemOn : null]}
          >
            <Icon color={on ? C.accent : C.text3} />
            <T style={[st.label, on ? { color: C.accent, fontFamily: F.semibold } : null]}>{label}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

const st = StyleSheet.create({
  bar: { flexDirection: 'row', backgroundColor: C.bg, borderTopWidth: 1, borderTopColor: C.line },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, borderTopWidth: 2, borderTopColor: 'transparent', marginTop: -1 },
  itemOn: { borderTopColor: C.accent },
  label: { fontSize: 12, color: C.text3 },
});
