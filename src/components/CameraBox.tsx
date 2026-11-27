// Kamera görüntüsü + okutma çerçevesi. Barkod ve QR'ı birlikte okur.
import React, { useEffect, useRef, useState } from 'react';
import { Linking, Modal, StyleSheet, View } from 'react-native';
import { BarcodeScanningResult, BarcodeType, CameraView, useCameraPermissions } from 'expo-camera';
import { useInsets } from '../insets';
import { normalizeCode } from '../logic/codes';
import { createScanGate } from '../logic/scanGate';
import { C, F } from '../theme';
import { Btn, IconBtn, T } from '../ui';
import { IClose, IFlash, IScan } from '../icons';

const TYPES: BarcodeType[] = ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39', 'code93', 'itf14', 'codabar', 'qr', 'datamatrix', 'pdf417', 'aztec'];

type Props = {
  height?: number;
  onCode: (code: string) => void;
  active?: boolean;
  frame?: { w: number; h: number };
  hint?: string;
  overlay?: React.ReactNode; // çerçevenin altına konan bildirim
  extraButtons?: React.ReactNode;
  style?: object;
};

export function CameraBox({ height, onCode, active = true, frame = { w: 260, h: 120 }, hint = 'Barkodu ya da QR kodu çerçeveye tutun', overlay, extraButtons, style }: Props) {
  const [perm, request] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const onCodeRef = useRef(onCode);
  onCodeRef.current = onCode;
  // aynı kod iki kez okunmadan eklenmez; kamerada duran ürün tekrar eklenmez (logic/scanGate)
  const gate = useRef(createScanGate());

  useEffect(() => {
    if (perm && !perm.granted && perm.canAskAgain) request();
  }, [perm, request]);

  const handle = (r: BarcodeScanningResult) => {
    const code = normalizeCode(r.data);
    if (!code) return;
    if (gate.current(code, Date.now())) onCodeRef.current(code);
  };

  const box = [st.box, height ? { height } : { flex: 1 }, style];

  if (!perm) return <View style={box} />;
  if (!perm.granted) {
    return (
      <View style={[box, st.center]}>
        <IScan size={28} color={C.text3} />
        <T style={st.permText}>Barkod okutmak için kamera izni gerekiyor.</T>
        {perm.canAskAgain ? (
          <Btn title="Kameraya izin ver" kind="primary" height={44} onPress={request} />
        ) : (
          <Btn title="Telefon ayarlarını aç" kind="secondary" height={44} onPress={() => Linking.openSettings()} />
        )}
      </View>
    );
  }

  return (
    <View style={box}>
      {active ? (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          enableTorch={torch}
          barcodeScannerSettings={{ barcodeTypes: TYPES }}
          onBarcodeScanned={handle}
        />
      ) : null}
      <View pointerEvents="none" style={st.center}>
        <View style={{ width: frame.w, height: frame.h }}>
          <View style={[st.corner, { left: 0, top: 0, borderLeftWidth: 3, borderTopWidth: 3, borderTopLeftRadius: 8 }]} />
          <View style={[st.corner, { right: 0, top: 0, borderRightWidth: 3, borderTopWidth: 3, borderTopRightRadius: 8 }]} />
          <View style={[st.corner, { left: 0, bottom: 0, borderLeftWidth: 3, borderBottomWidth: 3, borderBottomLeftRadius: 8 }]} />
          <View style={[st.corner, { right: 0, bottom: 0, borderRightWidth: 3, borderBottomWidth: 3, borderBottomRightRadius: 8 }]} />
          <View style={[st.line, { top: frame.h / 2 - 1 }]} />
        </View>
      </View>
      {hint ? (
        <View pointerEvents="none" style={st.hintWrap}>
          <T style={st.hint}>{hint}</T>
        </View>
      ) : null}
      {overlay ? <View pointerEvents="box-none" style={st.overlay}>{overlay}</View> : null}
      <View style={st.buttons}>
        {extraButtons}
        <IconBtn label={torch ? 'Feneri kapat' : 'Feneri aç'} round onPress={() => setTorch((v) => !v)} style={torch ? { backgroundColor: C.accent } : null}>
          <IFlash size={20} color={torch ? C.bg : C.text} />
        </IconBtn>
      </View>
    </View>
  );
}

/** Tam ekran okutma penceresi: tek kod okur ve kapanır */
export function ScannerModal({ visible, onClose, onCode, title = 'Barkod / QR okut' }: { visible: boolean; onClose: () => void; onCode: (code: string) => void; title?: string }) {
  const insets = useInsets();
  return (
    <Modal visible={visible} onRequestClose={onClose} animationType="slide" statusBarTranslucent navigationBarTranslucent>
      <View style={{ flex: 1, backgroundColor: C.camera, paddingTop: insets.top, paddingBottom: insets.bottom }}>
        <View style={st.modalBar}>
          <T style={{ fontFamily: F.semibold, fontSize: 17 }}>{title}</T>
          <IconBtn label="Kapat" onPress={onClose}>
            <IClose />
          </IconBtn>
        </View>
        {visible ? (
          <CameraBox
            frame={{ w: 280, h: 160 }}
            onCode={(c) => {
              onCode(c);
              onClose();
            }}
          />
        ) : null}
      </View>
    </Modal>
  );
}

const st = StyleSheet.create({
  box: { backgroundColor: C.camera, overflow: 'hidden' },
  center: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 20 },
  permText: { color: C.text2, textAlign: 'center', fontSize: 14 },
  corner: { position: 'absolute', width: 26, height: 26, borderColor: C.accent },
  line: { position: 'absolute', left: 14, right: 14, height: 2, backgroundColor: C.accent, shadowColor: C.accent, shadowOpacity: 0.9, shadowRadius: 8, elevation: 4 },
  hintWrap: { position: 'absolute', left: 0, right: 0, top: 6, alignItems: 'center' },
  hint: { fontSize: 13, color: C.text2, backgroundColor: 'rgba(6,12,22,0.55)', paddingHorizontal: 10, paddingVertical: 2, borderRadius: 10, overflow: 'hidden' },
  overlay: { position: 'absolute', left: 12, right: 64, bottom: 10 },
  buttons: { position: 'absolute', right: 10, bottom: 6, gap: 8 },
  modalBar: { height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 16, paddingRight: 8, backgroundColor: C.bg },
});
