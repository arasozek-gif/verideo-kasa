// Sürüm (release) APK'sını kendi anahtarımızla imzalar.
// Anahtar bilgileri ortam değişkenlerinden gelir (VK_STORE_FILE, VK_STORE_PASSWORD,
// VK_KEY_ALIAS, VK_KEY_PASSWORD). Değişkenler yoksa (ör. emülatör denemesi)
// Expo'nun hazır deneme anahtarı kullanılır.
const { withAppBuildGradle } = require('expo/config-plugins');

const RELEASE_CONFIG = `
        release {
            if (System.getenv("VK_STORE_FILE")) {
                storeFile file(System.getenv("VK_STORE_FILE"))
                storePassword System.getenv("VK_STORE_PASSWORD")
                keyAlias System.getenv("VK_KEY_ALIAS")
                keyPassword System.getenv("VK_KEY_PASSWORD")
            }
        }`;

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let src = cfg.modResults.contents;
    if (!src.includes('VK_STORE_FILE')) {
      src = src.replace(/signingConfigs\s*\{/, (m) => m + RELEASE_CONFIG);
      src = src.replace(
        /(release\s*\{[^{}]*?)signingConfig\s+signingConfigs\.debug/,
        '$1signingConfig System.getenv("VK_STORE_FILE") ? signingConfigs.release : signingConfigs.debug'
      );
    }
    cfg.modResults.contents = src;
    return cfg;
  });
};
