// Dükkâna bağlı telefonda bağlantı durumu: Çevrimiçi / Çevrimdışı / N kayıt bekliyor
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { C, F } from '../theme';
import { T } from '../ui';
import { useSyncStatus } from '../sync';

export function SyncPill() {
  const s = useSyncStatus();
  if (!s.linked) return null;
  let color = C.ok;
  let text = 'Çevrimiçi';
  if (!s.online) {
    color = s.pending ? C.warn : C.faint;
    text = s.pending ? `${s.pending} kayıt bekliyor` : 'Çevrimdışı';
  } else if (s.pending) {
    color = C.accent;
    text = 'Gönderiliyor';
  }
  return (
    <View style={st.pill} accessibilityLabel={`Dükkân bağlantısı: ${text}`}>
      <View style={[st.dot, { backgroundColor: color }]} />
      <T style={[st.text, { color: s.online || s.pending ? C.text2 : C.text3 }]}>{text}</T>
    </View>
  );
}

const st = StyleSheet.create({
  pill: { height: 28, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, borderRadius: 14, borderWidth: 1, borderColor: C.line, backgroundColor: C.panel },
  dot: { width: 8, height: 8, borderRadius: 4 },
  text: { fontSize: 12, fontFamily: F.medium },
});
