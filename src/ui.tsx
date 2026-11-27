// Ortak görsel parçalar
import React from 'react';
import { Image, Pressable, StyleProp, StyleSheet, Text, TextInput, TextInputProps, TextProps, TextStyle, View, ViewStyle } from 'react-native';
import { C, F } from './theme';
import { IBack } from './icons';

export function T({ style, ...rest }: TextProps & { style?: StyleProp<TextStyle> }) {
  return <Text {...rest} style={[s.t, style]} />;
}

type BtnKind = 'primary' | 'secondary' | 'ghost' | 'ok' | 'danger';

export function Btn({
  title, onPress, kind = 'secondary', icon, disabled, style, height = 48, textStyle, accessibilityLabel,
}: {
  title?: string; onPress?: () => void; kind?: BtnKind; icon?: React.ReactNode; disabled?: boolean;
  style?: StyleProp<ViewStyle>; height?: number; textStyle?: StyleProp<TextStyle>; accessibilityLabel?: string;
}) {
  const bg = { primary: C.primary, secondary: C.surface, ghost: 'transparent', ok: C.ok, danger: C.danger }[kind];
  const fg = kind === 'ok' ? C.bg : kind === 'ghost' ? C.text2 : kind === 'secondary' ? C.text : '#ffffff';
  const border = kind === 'secondary' ? C.lineStrong : 'transparent';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      disabled={disabled}
      onPress={onPress}
      android_ripple={{ color: 'rgba(255,255,255,0.12)' }}
      style={({ pressed }) => [
        s.btn,
        { height, backgroundColor: bg, borderColor: border, opacity: disabled ? 0.45 : pressed ? 0.85 : 1 },
        style,
      ]}
    >
      {icon}
      {title ? <Text style={[s.btnText, { color: fg }, kind === 'primary' || kind === 'ok' ? { fontFamily: F.semibold } : null, textStyle]}>{title}</Text> : null}
    </Pressable>
  );
}

export function IconBtn({ onPress, label, children, style, round }: { onPress?: () => void; label: string; children: React.ReactNode; style?: StyleProp<ViewStyle>; round?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [s.iconBtn, round && s.iconRound, { opacity: pressed ? 0.6 : 1 }, style]}
    >
      {children}
    </Pressable>
  );
}

export function Logo({ height = 26 }: { height?: number }) {
  return <Image source={require('../assets/logo.png')} style={{ height, width: (height * 1459) / 392 }} resizeMode="contain" accessibilityLabel="VERIDEO" />;
}

/** Ana sekmelerin üst çubuğu: logo + sağda isteğe bağlı parça */
export function TopBar({ right }: { right?: React.ReactNode }) {
  return (
    <View style={s.topBar}>
      <Logo />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>{right}</View>
    </View>
  );
}

/** Alt ekranların üst çubuğu: geri + başlık */
export function SubBar({ title, onBack, right }: { title: string; onBack: () => void; right?: React.ReactNode }) {
  return (
    <View style={[s.topBar, { paddingLeft: 4 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
        <IconBtn label="Geri" onPress={onBack}>
          <IBack />
        </IconBtn>
        <T style={s.subTitle} numberOfLines={1}>{title}</T>
      </View>
      {right}
    </View>
  );
}

export function Field({ label, error, hint, style, inputStyle, right, ...rest }: TextInputProps & { label?: string; error?: string | null; hint?: string; inputStyle?: StyleProp<TextStyle>; right?: React.ReactNode }) {
  return (
    <View style={[{ gap: 6 }, style]}>
      {label ? <T style={s.label}>{label}</T> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <TextInput
          placeholderTextColor={C.faint}
          selectionColor={C.accent}
          cursorColor={C.accent}
          {...rest}
          style={[s.input, error ? { borderColor: C.crit } : null, inputStyle]}
        />
        {right}
      </View>
      {error ? <T style={s.error}>{error}</T> : hint ? <T style={s.hint}>{hint}</T> : null}
    </View>
  );
}

export function Toggle({ value }: { value: boolean }) {
  return (
    <View style={[s.track, value ? s.trackOn : null]}>
      <View style={[s.knob, value ? s.knobOn : null]} />
    </View>
  );
}

export function Badge({ kind, children }: { kind: 'ok' | 'warn' | 'crit' | 'accent' | 'info'; children: React.ReactNode }) {
  const bg = { ok: C.okSoft, warn: C.warnSoft, crit: C.critSoft, accent: C.accentSoft, info: 'rgba(106,168,255,0.15)' }[kind];
  const fg = { ok: C.okText, warn: C.warnText, crit: C.critText, accent: C.accentText, info: C.info }[kind];
  return (
    <View style={[s.badge, { backgroundColor: bg }]}>
      <T style={[s.badgeText, { color: fg }]}>{children}</T>
    </View>
  );
}

export function Chip({ title, selected, onPress, extra }: { title: string; selected?: boolean; onPress?: () => void; extra?: React.ReactNode }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={({ pressed }) => [s.chip, selected ? s.chipOn : null, { opacity: pressed ? 0.8 : 1 }]}
    >
      <T style={[s.chipText, selected ? { color: C.accentText, fontFamily: F.semibold } : null]}>{title}</T>
      {extra}
    </Pressable>
  );
}

export function SectionTitle({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <View style={s.section}>
      <T style={s.sectionText}>{children}</T>
      {right}
    </View>
  );
}

export const s = StyleSheet.create({
  t: { color: C.text, fontFamily: F.regular, fontSize: 15 },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 14, borderRadius: 8, borderWidth: 1, overflow: 'hidden' },
  btnText: { fontFamily: F.medium, fontSize: 16 },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  iconRound: { borderRadius: 22, backgroundColor: 'rgba(15,30,54,0.75)', borderWidth: 1, borderColor: C.line },
  topBar: { height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 16, paddingRight: 10, borderBottomWidth: 1, borderBottomColor: C.line, backgroundColor: C.bg },
  subTitle: { fontFamily: F.semibold, fontSize: 18, marginLeft: 2, flexShrink: 1 },
  label: { fontSize: 13, color: C.text3 },
  input: { flex: 1, height: 48, paddingHorizontal: 12, backgroundColor: C.field, borderWidth: 1, borderColor: C.lineStrong, borderRadius: 8, color: C.text, fontFamily: F.regular, fontSize: 16 },
  error: { fontSize: 13, color: C.critText },
  hint: { fontSize: 13, color: C.text3 },
  track: { width: 48, height: 28, borderRadius: 14, padding: 3, backgroundColor: C.line, borderWidth: 1, borderColor: C.lineStrong, justifyContent: 'center' },
  trackOn: { backgroundColor: C.primary, borderColor: C.primary },
  knob: { width: 20, height: 20, borderRadius: 10, backgroundColor: C.text3 },
  knobOn: { alignSelf: 'flex-end', backgroundColor: '#ffffff' },
  badge: { paddingHorizontal: 7, paddingVertical: 1, borderRadius: 4 },
  badgeText: { fontSize: 12, fontFamily: F.semibold },
  chip: { height: 40, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1, borderColor: C.line, flexDirection: 'row', alignItems: 'center', gap: 6 },
  chipOn: { backgroundColor: C.accentSoft, borderColor: C.accentLine },
  chipText: { fontSize: 14, color: C.text2 },
  section: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6 },
  sectionText: { fontSize: 15, fontFamily: F.semibold },
  panel: { backgroundColor: C.panel, borderWidth: 1, borderColor: C.line, borderRadius: 10 },
  mono: { fontFamily: F.mono },
});
