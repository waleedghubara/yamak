import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { Alert, Vibration } from 'react-native';
import i18n from '../i18n';

/**
 * تنبيه «الزبون ألغى الرحلة» للكابتن: صوت إنذار عالي + اهتزاز قوي + رسالة واضحة ما تنسد إلا بزر.
 * الكباتن كانوا يطلعون للزبون وهو ملغي، لأن الإلغاء كان يطلع بنافذة صامتة تضيع وهو سايق.
 *
 * يوصل من ثلاث طرق (socket، إشعار والتطبيق مفتوح، أو لما يرجع للتطبيق ويطلع إن الرحلة انلغت)،
 * فنمنع التكرار لنفس الرحلة.
 */
const CANCEL_SOUND = require('../../assets/yamak_cancel.wav');
const alerted = new Set<string>();
let player: AudioPlayer | null = null;

function stop() {
  Vibration.cancel();
  try {
    player?.remove();
  } catch {}
  player = null;
}

export function alertCustomerCancelled(rideId?: string | null) {
  if (rideId) {
    if (alerted.has(rideId)) return;
    alerted.add(rideId);
  }
  stop();
  // يشتغل حتى والتلفون على الصامت، ويخفض صوت الملاحة (كوكل ماب) بدل ما يوقفه
  setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'duckOthers' }).catch(() => {});
  try {
    player = createAudioPlayer(CANCEL_SOUND);
    player.volume = 1;
    player.play();
  } catch {}
  Vibration.vibrate([0, 900, 300, 900, 300, 900, 300, 900]);
  const p = player;
  setTimeout(() => {
    if (player === p) stop();
  }, 9000);
  Alert.alert(
    i18n.t('captain.cancelAlertTitle'),
    i18n.t('captain.cancelAlertBody'),
    [{ text: i18n.t('common.ok'), onPress: stop }],
    { cancelable: false },
  );
}
