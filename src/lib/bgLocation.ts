import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { AppState } from 'react-native';
import { colors } from '../theme';
import { api, getAuthToken } from './api';
import { makeLocationGate } from './location';
import { KEYS, storage } from './storage';

/**
 * موقع الكابتن بالخلفية: لما يطلع من التطبيق أو يطفي الشاشة، الزبون يظل يشوف السيارة تتحرك.
 *   أندرويد: خدمة أمامية بإشعار ثابت "يمك كابتن — أنت متصل" (ما تحتاج إذن الموقع "دائماً")
 *   آيفون: وضع الموقع بالخلفية + الشريط الأزرق بأعلى الشاشة
 * والتطبيق بالواجهة: watchPositionAsync بشاشة الكابتن يرسل عبر الـ socket، وهذي المهمة ما ترسل شي.
 * وبالخلفية: هذي المهمة ترسل عبر HTTP (POST /api/captain/location).
 */
export const BG_LOCATION_TASK = 'yamak-captain-location';
const MIN_SEND_MS = 4000;
/**
 * متحرك: كل 4 ثواني. واقف: نبضة كل heartbeatSec (30 ثانية من السيرفر) حتى السيرفر يعرف إنه بعده
 * موجود (وإلا بعد 10 دقايق ما توصله طلبات). يشتغل حتى لو الكابتن سد التطبيق من قائمة التطبيقات.
 */
let heartbeatSec = 30;
let gate = makeLocationGate(MIN_SEND_MS, heartbeatSec * 1000);

/** من السيرفر (features.captainLocationSec): ينحفظ حتى المهمة بالخلفية تقراه بعد إعادة التشغيل */
export function setBackgroundHeartbeat(sec: number) {
  const s = Math.max(10, Math.min(120, Math.round(sec)));
  if (s !== heartbeatSec) {
    heartbeatSec = s;
    gate = makeLocationGate(MIN_SEND_MS, s * 1000);
  }
  storage.set(KEYS.bgHeartbeatSec, String(s)).catch(() => {});
}
storage
  .get(KEYS.bgHeartbeatSec)
  .then((v) => v && setBackgroundHeartbeat(Number(v)))
  .catch(() => {});

TaskManager.defineTask<{ locations?: Location.LocationObject[] }>(BG_LOCATION_TASK, async ({ data, error }) => {
  if (error || AppState.currentState === 'active') return;
  const l = data?.locations?.[data.locations.length - 1];
  if (!l) return;
  if (!gate({ lat: l.coords.latitude, lng: l.coords.longitude })) return;
  // الآيفون يشغّل التطبيق بالخلفية (بعد ما الكابتن يسده من الشاشة) وهذي المهمة تشتغل قبل ما ينقرا التوكن:
  // نقرا التوكن هنا، وإذا ما انقرا ما نرسل — وأبداً ما نطلّع الكابتن من حسابه من الخلفية
  const token = getAuthToken() ?? (await storage.get(KEYS.token));
  if (!token) return;
  // النت منقطع؟ ما نحفظ المواقع القديمة بالطابور (ما تفيد بعدين) — نرسل آخر واحد بس
  await api('/api/captain/location', {
    headers: { Authorization: `Bearer ${token}` },
    keepSession: true,
    body: {
      lat: l.coords.latitude,
      lng: l.coords.longitude,
      heading: l.coords.heading != null && l.coords.heading >= 0 ? l.coords.heading : null,
      accuracy: l.coords.accuracy,
    },
    timeoutMs: 8000,
  }).catch(() => {});
});

export async function startBackgroundLocation(texts: { title: string; body: string }): Promise<boolean> {
  try {
    if (await Location.hasStartedLocationUpdatesAsync(BG_LOCATION_TASK)) return true;
    await Location.startLocationUpdatesAsync(BG_LOCATION_TASK, {
      accuracy: Location.Accuracy.High,
      timeInterval: MIN_SEND_MS,
      // 0 = قراءات حتى وهو واقف (البوابة فوق تقرر متى نرسل) — بدونها الواقف ما يرسل شي ويعلگ
      distanceInterval: 0,
      activityType: Location.ActivityType.AutomotiveNavigation,
      pausesUpdatesAutomatically: false,
      showsBackgroundLocationIndicator: true,
      foregroundService: {
        notificationTitle: texts.title,
        notificationBody: texts.body,
        notificationColor: colors.primary,
        // سدّ التطبيق من قائمة التطبيقات وهو «متصل»: الموقع يضل يوصل والإشعار الثابت يبين إنه متصل
        killServiceOnDestroy: false,
      },
    });
    return true;
  } catch (err) {
    console.warn('[bgLocation] start failed', err);
    return false;
  }
}

export async function stopBackgroundLocation() {
  try {
    if (await Location.hasStartedLocationUpdatesAsync(BG_LOCATION_TASK)) await Location.stopLocationUpdatesAsync(BG_LOCATION_TASK);
  } catch {
    // ignore
  }
}
