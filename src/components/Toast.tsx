import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { C, F } from '../theme';
import { T } from '../ui';
import { IAlert, ICheckCircle } from '../icons';
import { useApp } from '../state';

/** Ekranın altında beliren kısa bildirim (ör. "Satış kaydedildi · Geri al") */
export function ToastHost({ top }: { top: number }) {
  const { toast, hideToast } = useApp();
  if (!toast) return null;
  const color = toast.kind === 'warn' ? C.warn : toast.kind === 'info' ? C.accent : C.ok;
  return (
    <View pointerEvents="box-none" style={[st.wrap, { top }]}>
      <View style={[st.toast, { borderColor: color }]} accessibilityLiveRegion="polite">
        {toast.kind === 'warn' ? <IAlert size={20} color={color} /> : <ICheckCircle size={20} color={color} />}
        <T style={st.text}>{toast.text}</T>
        {toast.action ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              toast.action!.run();
              hideToast();
            }}
            style={st.action}
          >
            <T style={st.actionText}>{toast.action.label}</T>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12, alignItems: 'center' },
  toast: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingLeft: 14, paddingRight: 6, borderRadius: 10, borderWidth: 1, backgroundColor: '#0c1a30', elevation: 8, shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 12, maxWidth: 520, alignSelf: 'stretch' },
  text: { flex: 1, fontSize: 14, color: C.text, paddingVertical: 10 },
  action: { height: 40, paddingHorizontal: 12, justifyContent: 'center', borderRadius: 6, backgroundColor: C.surface },
  actionText: { color: C.link, fontFamily: F.semibold, fontSize: 14 },
});
