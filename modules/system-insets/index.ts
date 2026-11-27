import { requireOptionalNativeModule } from 'expo';

interface SystemInsetsModule {
  getInsets(): { top: number; bottom: number };
}

const native = requireOptionalNativeModule<SystemInsetsModule>('SystemInsets');

/** Durum/gezinme çubuğu boşlukları (dp). Modül yoksa (web vb.) null. */
export function getSystemInsets(): { top: number; bottom: number } | null {
  try {
    return native?.getInsets() ?? null;
  } catch {
    return null;
  }
}
