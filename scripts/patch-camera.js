// expo-camera düzeltmesi: kamera görüntüsü bazı telefonlarda (SurfaceView ile çizilince)
// kendi kutusundan taşıp üstteki şeridi örtüyor. TextureView ("COMPATIBLE") her telefonda
// kutunun içinde kalır. package.json'daki buildFromSource ile expo-camera kaynaktan derlenir.
// Her "npm install" sonrası (postinstall) ve her derlemede çalışır; ikinci kez değiştirmez.
const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, '..', 'node_modules', 'expo-camera', 'android', 'src', 'main', 'java', 'expo', 'modules', 'camera', 'ExpoCameraView.kt');
const MARK = 'PreviewView.ImplementationMode.COMPATIBLE';
const ANCHOR = 'private var previewView = PreviewView(context).apply {\n    elevation = 0f\n';

let src = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
if (src.includes(MARK)) {
  console.log('patch-camera: zaten uygulanmış');
  process.exit(0);
}
if (!src.includes(ANCHOR)) {
  console.error('patch-camera: expo-camera kodu değişmiş, düzeltme uygulanamadı: ' + file);
  process.exit(1);
}
src = src.replace(ANCHOR, ANCHOR + '    // VERIDEO Kasa: TextureView ile çiz, görüntü kutusundan taşmasın\n    implementationMode = ' + MARK + '\n');
fs.writeFileSync(file, src);
console.log('patch-camera: uygulandı');
