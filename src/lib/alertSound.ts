import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { Vibration } from 'react-native';
import type { SoundNo } from './types';

/**
 * أصوات تنبيه الكابتن (داخل التطبيق). أي صوت لأي حدث وكم ثانية يتكرر: من السيرفر (features).
 *   1 = طلب جديد · 2 = الزبون ألغى · 3 = الزبون ينتظرك (الافتراضي)
 * يتكرر لحد ما تخلص المدة أو الكابتن يقبل/يرفض/يسد التنبيه (stopAlert).
 * والتطبيق بالخلفية: الصوت يجي من قناة الإشعار (yamak_ring / yamak_cancel / yamak_wait).
 */
const FILES: Record<SoundNo, number> = {
  1: require('../../assets/sounds/yamak_alert_1.mp3'),
  2: require('../../assets/sounds/yamak_alert_2.mp3'),
  3: require('../../assets/sounds/yamak_alert_3.mp3'),
};

let player: AudioPlayer | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let current: string | null = null;

export function stopAlert(tag?: string) {
  if (tag && current !== tag) return;
  if (timer) clearTimeout(timer);
  timer = null;
  current = null;
  Vibration.cancel();
  try {
    player?.pause();
    player?.remove();
  } catch {}
  player = null;
}

/**
 * يشغّل الصوت ويكرره seconds ثانية. tag يميز التنبيه (مثلاً رقم الطلب) حتى stopAlert(tag)
 * ما يوقف تنبيه ثاني بدأ بعده.
 */
export function playAlert(sound: SoundNo, seconds: number, tag = String(sound)) {
  stopAlert();
  current = tag;
  // يشتغل حتى والتلفون على الصامت، ويخفض صوت تطبيق الملاحة بدل ما يوقفه
  setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'duckOthers' }).catch(() => {});
  try {
    player = createAudioPlayer(FILES[sound] ?? FILES[1]);
    player.loop = true;
    player.volume = 1;
    player.play();
  } catch {}
  Vibration.vibrate([0, 700, 500, 700, 500], true);
  timer = setTimeout(() => stopAlert(tag), Math.max(1, seconds) * 1000);
}
