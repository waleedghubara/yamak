import * as Notifications from 'expo-notifications';
import { AppState, Platform } from 'react-native';
import { TRIP_NOTIFICATION_ID } from './device';

/**
 * يمسح إشعارات الرحلات القديمة من شريط الإشعارات أول ما يفتح التطبيق أو يرجع للواجهة:
 *   الزبون: الكابتن ألغى، قبل، بالطريق، وصل، بدأت، انتهت…  الكابتن: الطلبات اللي فاتت، الزبون ألغى…
 * ما ينمسح: متابعة الرحلة الشغالة (الشريط)، وإشعارات الإدارة والعروض والدعم.
 */
const KEEP_TYPES = new Set(['notification', 'broadcast', 'game_morning', 'game_box_ready', 'game_goal_reached', 'game_birthday']);

export async function clearStaleRideNotifications() {
  // أندرويد بس: بالآيفون (1.5.0) التطبيقين انهاروا عند الفتح، وهذا النداء لنظام الآيفون هو المشتبه الأول
  if (Platform.OS !== 'android') return;
  try {
    const shown = await Notifications.getPresentedNotificationsAsync();
    for (const n of shown) {
      if (n.request.identifier === TRIP_NOTIFICATION_ID) continue;
      const d = (n.request.content.data ?? {}) as Record<string, unknown>;
      if (typeof d.type === 'string' && KEEP_TYPES.has(d.type)) continue;
      if (typeof d.ticketId === 'string') continue;
      if (typeof d.rideId === 'string') await Notifications.dismissNotificationAsync(n.request.identifier).catch(() => {});
    }
  } catch {
    // ignore
  }
}

/** يشتغل مرة عند الفتح وكل ما يرجع التطبيق للواجهة */
export function startNotificationCleanup(): () => void {
  if (Platform.OS !== 'android') return () => {};
  clearStaleRideNotifications();
  const sub = AppState.addEventListener('change', (st) => {
    if (st === 'active') clearStaleRideNotifications();
  });
  return () => sub.remove();
}
