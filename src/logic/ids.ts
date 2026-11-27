// Kimlikler ve dükkân kodu

const B62 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

/** 20 karakterlik rastgele ortak kimlik (Firestore belge kimliği gibi) */
export function newUid(): string {
  let s = '';
  for (let i = 0; i < 20; i++) s += B62[Math.floor(Math.random() * B62.length)];
  return s;
}

// Karışabilecek harfler yok (0/O, 1/I)
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function newShopCode(): string {
  let s = '';
  for (let i = 0; i < 10; i++) s += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  return s;
}

/** Kullanıcının yazdığı kodu sadeleştirir: "abcde-12345" -> "ABCDE12345" */
export function cleanShopCode(input: string): string {
  return input
    .toLocaleUpperCase('tr')
    .replace(/İ/g, 'I')
    .replace(/[^A-Z0-9]/g, '');
}

export function isShopCode(code: string): boolean {
  return /^[A-Z0-9]{10}$/.test(code);
}

/** "ABCDE12345" -> "ABCDE-12345" */
export function formatShopCode(code: string): string {
  return code.length === 10 ? `${code.slice(0, 5)}-${code.slice(5)}` : code;
}
