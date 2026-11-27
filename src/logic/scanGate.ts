// Kameradan gelen barkod okumalarını süzer. Kamera saniyede birkaç kare okur:
// - Aynı numara kısa sürede iki kez görülmeden kabul edilmez (tek karelik yanlış okuma sepete girmez).
// - Ürün kamerada durdukça tekrar eklenmez.
// - Bir ürün eklendikten hemen sonra başka bir kod eklenmez (paketteki ikinci barkod gibi).

export type ScanGateOpts = {
  confirmMs: number; // iki okuma arası en çok bu kadar olursa "doğrulandı" sayılır
  holdMs: number; // bu kadar süre görülmeyen ürün yeniden eklenebilir
  gapMs: number; // iki ekleme arası en az süre
};

export const SCAN_GATE: ScanGateOpts = { confirmMs: 1000, holdMs: 1200, gapMs: 700 };

/** Her okumada (kod, zaman ms) ile çağrılır; ürün eklenecekse true döner */
export function createScanGate(o: ScanGateOpts = SCAN_GATE) {
  const raw = new Map<string, number>(); // kodun en son okunduğu an
  const held = new Map<string, number>(); // doğrulanmış kodun en son görüldüğü an
  let lastAccept = -Infinity;

  const prune = (m: Map<string, number>, now: number) => {
    if (m.size < 64) return;
    for (const [k, t] of m) if (now - t > 10000) m.delete(k);
  };

  return (code: string, now: number): boolean => {
    const prevRaw = raw.get(code);
    raw.set(code, now);
    prune(raw, now);
    if (prevRaw === undefined || now - prevRaw > o.confirmMs) return false; // ilk görülüş: doğrulanmadı

    const prevHeld = held.get(code) ?? -Infinity;
    held.set(code, now);
    prune(held, now);
    if (now - prevHeld < o.holdMs) return false; // ürün hâlâ kamerada
    if (now - lastAccept < o.gapMs) return false;
    lastAccept = now;
    return true;
  };
}
