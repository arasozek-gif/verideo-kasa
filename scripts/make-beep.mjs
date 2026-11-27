// Okutma sesi: 0,09 sn, 2000 Hz, yumuşak başlayıp biten kısa bip (assets/beep.wav)
import { writeFileSync } from 'node:fs';

const rate = 22050, dur = 0.09, freq = 2000;
const n = Math.floor(rate * dur);
const data = Buffer.alloc(n * 2);
for (let i = 0; i < n; i++) {
  const t = i / rate;
  const env = Math.min(1, i / 120, (n - i) / 300);
  const v = Math.sin(2 * Math.PI * freq * t) * 0.55 * env;
  data.writeInt16LE(Math.round(v * 32767), i * 2);
}
const h = Buffer.alloc(44);
h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8);
h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
h.write('data', 36); h.writeUInt32LE(data.length, 40);
writeFileSync(new URL('../assets/beep.wav', import.meta.url), Buffer.concat([h, data]));
console.log('beep.wav yazıldı', data.length + 44, 'bayt');
