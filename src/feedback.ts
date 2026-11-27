// Okutunca bip sesi ve titreşim
import * as Haptics from 'expo-haptics';
import { AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { getSettings } from './db';

let player: AudioPlayer | null = null;

function ensurePlayer(): AudioPlayer | null {
  if (player) return player;
  try {
    setAudioModeAsync({ playsInSilentMode: false, shouldPlayInBackground: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
    player = createAudioPlayer(require('../assets/beep.wav'));
    player.volume = 0.8;
  } catch {
    player = null;
  }
  return player;
}

export function scanFeedback(kind: 'ok' | 'unknown' = 'ok') {
  const st = getSettings();
  if (st.beep) {
    const p = ensurePlayer();
    if (p) {
      try {
        Promise.resolve(p.seekTo(0)).catch(() => {});
        p.play();
      } catch {}
    }
  }
  if (st.vibrate) {
    Haptics.notificationAsync(kind === 'ok' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning).catch(() => {});
  }
}

export function preloadFeedback() {
  ensurePlayer();
}
