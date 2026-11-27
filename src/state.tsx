// Uygulama durumu: hangi ekran açık, sepet, veri değişikliği sayacı, kısa bildirimler
import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { CartLine, Product } from './logic/types';
import { startSync } from './sync';
import { getProduct } from './db';

export type Tab = 'kasa' | 'urunler' | 'gunsonu' | 'ayarlar';
export type Route =
  | { name: 'urunEkle'; id?: number; code?: string; toCart?: boolean }
  | { name: 'stok' }
  | { name: 'excel' }
  | { name: 'etiket' };

type ToastMsg = { id: number; text: string; kind: 'ok' | 'warn' | 'info'; action?: { label: string; run: () => void }; ms: number };

type AppState = {
  tab: Tab;
  setTab: (t: Tab) => void;
  stack: Route[];
  push: (r: Route) => void;
  pop: () => void;
  version: number;
  bump: () => void;
  cart: CartLine[];
  addToCart: (p: Product, qty?: number) => void;
  setQty: (productId: number, qty: number) => void;
  clearCart: () => void;
  setCartLines: (lines: CartLine[]) => void;
  refreshCart: (find: (id: number) => Product | null) => void;
  toast: ToastMsg | null;
  showToast: (text: string, opts?: { kind?: ToastMsg['kind']; action?: ToastMsg['action']; ms?: number }) => void;
  hideToast: () => void;
  restartSync: () => void;
};

const Ctx = createContext<AppState>(null as unknown as AppState);
export const useApp = () => useContext(Ctx);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [tab, setTabState] = useState<Tab>('kasa');
  const [stack, setStack] = useState<Route[]>([]);
  const [version, setVersion] = useState(0);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [toast, setToast] = useState<ToastMsg | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const setTab = useCallback((t: Tab) => {
    setStack([]);
    setTabState(t);
  }, []);
  const push = useCallback((r: Route) => setStack((st) => [...st, r]), []);
  const pop = useCallback(() => setStack((st) => st.slice(0, -1)), []);
  const bump = useCallback(() => setVersion((v) => v + 1), []);

  const addToCart = useCallback((p: Product, qty = 1) => {
    setCart((c) => {
      const i = c.findIndex((l) => l.productId === p.id);
      if (i >= 0) {
        const copy = c.slice();
        const line = { ...copy[i], qty: copy[i].qty + qty };
        copy.splice(i, 1);
        return [line, ...copy]; // son okutulan en üstte
      }
      return [{ productId: p.id, code: p.code, name: p.name, price: p.price, qty }, ...c];
    });
  }, []);
  const setQty = useCallback((productId: number, qty: number) => {
    setCart((c) => (qty <= 0 ? c.filter((l) => l.productId !== productId) : c.map((l) => (l.productId === productId ? { ...l, qty } : l))));
  }, []);
  const clearCart = useCallback(() => setCart([]), []);
  const setCartLines = useCallback((lines: CartLine[]) => setCart(lines), []);
  // ürün düzenlenince/silinince sepetteki ad ve fiyatı güncel tut
  const refreshCart = useCallback((find: (id: number) => Product | null) => {
    setCart((c) =>
      c.flatMap((l) => {
        const p = find(l.productId);
        return p ? [{ ...l, name: p.name, price: p.price, code: p.code }] : [];
      })
    );
  }, []);

  const hideToast = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    setToast(null);
  }, []);
  const showToast = useCallback<AppState['showToast']>((text, opts = {}) => {
    if (timer.current) clearTimeout(timer.current);
    const ms = opts.ms ?? (opts.action ? 6000 : 2500);
    const msg: ToastMsg = { id: Date.now(), text, kind: opts.kind ?? 'ok', action: opts.action, ms };
    setToast(msg);
    timer.current = setTimeout(() => setToast((t) => (t && t.id === msg.id ? null : t)), ms);
  }, []);

  // dükkândaki öbür telefonlardan veri gelince ekranları ve sepetteki fiyatları yenile
  const restartSync = useCallback(() => {
    startSync(
      () => {
        bump();
        refreshCart(getProduct);
      },
      () => showToast('Dükkân bağlantısı kesildi: telefon çıkarıldı ya da dükkân kodu yenilendi. Yeni kodla yeniden katılabilirsiniz.', { kind: 'warn', ms: 8000 })
    );
    bump();
  }, [bump, refreshCart, showToast]);

  const value = useMemo(
    () => ({ tab, setTab, stack, push, pop, version, bump, cart, addToCart, setQty, clearCart, setCartLines, refreshCart, toast, showToast, hideToast, restartSync }),
    [tab, setTab, stack, push, pop, version, bump, cart, addToCart, setQty, clearCart, setCartLines, refreshCart, toast, showToast, hideToast, restartSync]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
