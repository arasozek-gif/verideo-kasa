// Uygulama kenardan kenara çizildiği için üst (durum çubuğu) ve alt (gezinme çubuğu) boşlukları.
// react-native-safe-area-context yerine küçük yerel modül: o paketin C++ kodu Windows'ta yol sınırına takılıyor.
import React, { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { AppState as RNAppState, Keyboard, StatusBar } from 'react-native';
import { getSystemInsets } from '../modules/system-insets';

export type Insets = { top: number; bottom: number };

const fallback = (): Insets => ({ top: StatusBar.currentHeight ?? 24, bottom: 0 });

function read(): Insets {
  const n = getSystemInsets();
  return n && n.top > 0 ? n : fallback();
}

const Ctx = createContext<Insets>(fallback());

export function InsetsProvider({ children }: { children: ReactNode }) {
  const [insets, setInsets] = useState<Insets>(read);
  useEffect(() => {
    // ilk okumada pencere henüz bağlanmamış olabilir
    const update = () =>
      setInsets((cur) => {
        const n = read();
        return n.top === cur.top && n.bottom === cur.bottom ? cur : n;
      });
    const t1 = setTimeout(update, 50);
    const t2 = setTimeout(update, 500);
    const sub = RNAppState.addEventListener('change', (s) => s === 'active' && update());
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      sub.remove();
    };
  }, []);
  return <Ctx.Provider value={insets}>{children}</Ctx.Provider>;
}

export const useInsets = () => useContext(Ctx);

/** Klavye açıkken yüksekliği (formun altına boşluk bırakıp kaydırılabilsin diye) */
export function useKeyboardHeight(): number {
  const [h, setH] = useState(0);
  useEffect(() => {
    const a = Keyboard.addListener('keyboardDidShow', (e) => setH(e.endCoordinates.height));
    const b = Keyboard.addListener('keyboardDidHide', () => setH(0));
    return () => {
      a.remove();
      b.remove();
    };
  }, []);
  return h;
}
