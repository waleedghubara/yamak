import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, Linking, Platform, View } from 'react-native';
import { YamakNative } from '../../modules/yamak-native';
import { registerForPush } from '../lib/device';
import type { AppFeatures, PermLevel } from '../lib/types';
import { colors, radius, space } from '../theme';
import { BottomModal, Button, Icon, Row, T, type IconName } from './ui';

/**
 * شاشة «تجهيز استلام الطلبات» (تطبيق الكابتن، أندرويد).
 * زر واحد «جهّز التطبيق» يطلب الصلاحيات ورا بعض بنوافذ «سماح / رفض»:
 *   الإشعارات (نافذة) ← الموقع (نافذة + «طوال الوقت») ← البطارية (نافذة) ← الظهور فوق التطبيقات (مفتاح يمك) ← ملء الشاشة (مفتاح يمك، أندرويد 14+)
 * كل ما يرجع الكابتن من نافذة أو صفحة، الخطوة اللي بعدها تطلع وحدها. السيرفر يحدد أي وحدة إجبارية (features.permissions).
 */
export type PermKey = keyof AppFeatures['permissions'];
type StepKey = 'notifications' | PermKey;
/** الترتيب: النوافذ أول (أسهل)، وبعدها الصفحات اللي بيها مفتاح */
const STEPS: StepKey[] = ['notifications', 'backgroundLocation', 'battery', 'overlay', 'fullScreenIntent'];
const META: Record<StepKey, { icon: IconName; title: string; hint: string }> = {
  notifications: { icon: 'bell-ring', title: 'v15.permNotifications', hint: 'v15.permNotificationsHint' },
  backgroundLocation: { icon: 'map-marker-radius', title: 'v15.permLocation', hint: 'v15.permLocationHint' },
  battery: { icon: 'battery-heart-variant', title: 'v15.permBattery', hint: 'v15.permBatteryHint' },
  overlay: { icon: 'layers-outline', title: 'v15.permOverlay', hint: 'v15.permOverlayHint' },
  fullScreenIntent: { icon: 'cellphone-screenshot', title: 'v15.permFullScreen', hint: 'v15.permFullScreenHint' },
};

/** الإشعارات ما إلها مفتاح بالسيرفر: إجبارية دائماً (بدونها ما يوصل صوت الطلب والتطبيق مسكر) */
function levelOf(levels: AppFeatures['permissions'], k: StepKey): PermLevel {
  return k === 'notifications' ? 'required' : levels[k];
}

/** الشاشة تشتغل بس بأندرويد ويا الوحدة الأصلية (الآيفون ما بيه هالصلاحيات) */
export const PERMISSIONS_SUPPORTED = Platform.OS === 'android' && !!YamakNative;

type Status = Record<StepKey, boolean>;

export async function permissionStatus(): Promise<Status> {
  const n = YamakNative;
  const bg = await Location.getBackgroundPermissionsAsync()
    .then((r) => r.granted)
    .catch(() => false);
  const notif = await Notifications.getPermissionsAsync()
    .then((r) => r.granted)
    .catch(() => true);
  const safe = (f: () => boolean) => {
    try {
      return f();
    } catch {
      return true;
    }
  };
  return {
    notifications: notif,
    overlay: n ? safe(() => n.canDrawOverlays()) : true,
    fullScreenIntent: n ? safe(() => n.canUseFullScreenIntent()) : true,
    battery: n ? safe(() => n.isIgnoringBatteryOptimizations()) : true,
    backgroundLocation: bg,
  };
}

/** الصلاحيات الإجبارية الناقصة */
export async function missingRequired(levels: AppFeatures['permissions']): Promise<StepKey[]> {
  if (!PERMISSIONS_SUPPORTED) return [];
  const st = await permissionStatus();
  return STEPS.filter((k) => levelOf(levels, k) === 'required' && !st[k]);
}

/**
 * يطلب صلاحية وحدة. يرجع true إذا انفتحت صفحة أو نافذة من النظام وننتظر الكابتن يرجع للتطبيق،
 * و false إذا خلصت هنا (نافذة انتظرنا نتيجتها).
 */
async function grant(k: StepKey): Promise<boolean> {
  const n = YamakNative;
  try {
    if (k === 'notifications') {
      const r = await Notifications.requestPermissionsAsync();
      if (r.granted) {
        registerForPush().catch(() => {});
        return false;
      }
      if (r.canAskAgain === false) {
        await Linking.openSettings();
        return true;
      }
      return false;
    }
    if (k === 'backgroundLocation') {
      // نافذة الموقع العادية أول، وبعدها أندرويد (11+) يفتح صفحة يختار بيها «السماح طوال الوقت»
      const fg = await Location.requestForegroundPermissionsAsync();
      if (!fg.granted) {
        if (fg.canAskAgain === false) {
          await Linking.openSettings();
          return true;
        }
        return false;
      }
      const bg = await Location.requestBackgroundPermissionsAsync();
      if (!bg.granted && bg.canAskAgain === false) {
        await Linking.openSettings();
        return true;
      }
      return false;
    }
    if (k === 'battery') {
      if (n?.requestBatteryExemption) n.requestBatteryExemption();
      else n?.openBatterySettings();
      return true;
    }
    if (k === 'overlay') n?.openOverlaySettings();
    else n?.openFullScreenIntentSettings();
    return true;
  } catch {
    Linking.openSettings().catch(() => {});
    return true;
  }
}

export function CaptainPermissions({
  visible,
  levels,
  onClose,
  onReady,
}: {
  visible: boolean;
  levels: AppFeatures['permissions'];
  onClose: () => void;
  /** كل الإجبارية مفعّلة: يسكّر الشاشة ويشغّل الاستقبال */
  onReady: () => void;
}) {
  const { t } = useTranslation();
  const [st, setSt] = useState<Status | null>(null);
  const [running, setRunning] = useState(false);
  /** خطوات جرّبناها بهالجولة (حتى إذا رفض ما نعيدها عليه بلا نهاية) */
  const [tried, setTried] = useState<StepKey[]>([]);
  const triedRef = useRef(new Set<StepKey>());
  const runningRef = useRef(false);
  const busy = useRef(false);
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;
  const levelsRef = useRef(levels);
  levelsRef.current = levels;

  const keys = STEPS.filter((k) => levelOf(levels, k) !== 'off');
  const missing = st ? keys.filter((k) => levelOf(levels, k) === 'required' && !st[k]) : keys;
  const anyMissing = st ? keys.some((k) => !st[k]) : true;

  const refresh = useCallback(() => {
    permissionStatus().then(setSt).catch(() => {});
  }, []);

  const stop = useCallback(() => {
    runningRef.current = false;
    setRunning(false);
  }, []);

  /** انفتحت صفحة أو نافذة من النظام وننتظر الكابتن يرجع للتطبيق */
  const waitingReturn = useRef(false);

  /** الخطوة الجاية: أول صلاحية ناقصة ما جربناها بهالجولة */
  const next = useCallback(async () => {
    if (busy.current || !runningRef.current) return;
    busy.current = true;
    try {
      const s = await permissionStatus();
      setSt(s);
      const lv = levelsRef.current;
      const order = STEPS.filter((k) => levelOf(lv, k) !== 'off');
      const k = order.find((x) => !s[x] && !triedRef.current.has(x));
      if (!k) {
        stop();
        // كلشي إجباري مفعّل: نسكّر ونشغّل الاستقبال مباشرة
        if (!order.some((x) => levelOf(lv, x) === 'required' && !s[x])) onReadyRef.current();
        return;
      }
      triedRef.current.add(k);
      setTried([...triedRef.current]);
      const external = await grant(k);
      if (!external) {
        // نافذة وخلصت هنا: الخطوة الجاية مباشرة
        setTimeout(() => next(), 350);
        return;
      }
      waitingReturn.current = true;
      // احتياط: إذا الصفحة ما انفتحت أصلاً (التطبيق ضل قدام) نكمل وحدنا
      setTimeout(() => {
        if (waitingReturn.current && AppState.currentState === 'active') {
          waitingReturn.current = false;
          next();
        }
      }, 4000);
    } catch {
      stop();
    } finally {
      busy.current = false;
    }
  }, [stop]);

  const start = () => {
    triedRef.current = new Set();
    setTried([]);
    waitingReturn.current = false;
    runningRef.current = true;
    setRunning(true);
    next();
  };

  // رجع من نافذة أو صفحة الإعدادات: نحدّث الحالة، وإذا الجولة شغالة نطلع الخطوة الجاية
  useEffect(() => {
    if (!visible) return;
    refresh();
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') return;
      if (runningRef.current && waitingReturn.current) {
        waitingReturn.current = false;
        setTimeout(() => next(), 600);
      } else {
        refresh();
      }
    });
    return () => sub.remove();
  }, [visible, refresh, next]);

  // الشاشة تسكّرت: الجولة توقف
  useEffect(() => {
    if (!visible) stop();
  }, [visible, stop]);

  const overlayStuck = !running && tried.includes('overlay') && st && !st.overlay;
  const batteryStuck = !running && tried.includes('battery') && st && !st.battery;

  return (
    <BottomModal visible={visible} onClose={onClose} title={t('v15.permTitle')}>
      <T v="body" color={colors.textSoft}>
        {t('v15.permIntro')}
      </T>
      <View style={{ gap: space.xs }}>
        {keys.map((k) => {
          const ok = !!st?.[k];
          return (
            <Row key={k} gap={space.sm} style={{ alignItems: 'center', paddingVertical: space.xs, paddingHorizontal: space.sm, borderRadius: radius.md, backgroundColor: ok ? colors.successSoft : colors.card }}>
              <Icon name={ok ? 'check-circle' : META[k].icon} size={24} color={ok ? colors.success : colors.primary} />
              <View style={{ flex: 1 }}>
                <T v="bodyBold">{t(META[k].title)}</T>
                {!ok ? (
                  <T v="small" color={colors.textSoft}>
                    {t(META[k].hint)}
                  </T>
                ) : null}
              </View>
              {ok ? (
                <T v="small" color={colors.success}>
                  {t('v15.permDone')}
                </T>
              ) : !running ? (
                <Button small kind="ghost" title={t('v15.permGrant')} onPress={() => grant(k).then(() => refresh())} />
              ) : null}
            </Row>
          );
        })}
      </View>

      {overlayStuck ? (
        <View style={{ gap: space.xs, padding: space.sm, borderRadius: radius.md, backgroundColor: colors.card }}>
          <T v="small" color={colors.warning}>
            {t('v15.permRestrictedHint')}
          </T>
          <Button small kind="secondary" icon="cog" title={t('v15.permOpenAppSettings')} onPress={() => YamakNative?.openAppSettings()} />
        </View>
      ) : null}
      {batteryStuck ? (
        <T v="small" color={colors.warning}>
          {t('v15.permBatteryListHint')}
        </T>
      ) : null}

      {anyMissing ? (
        <>
          <Button title={t('v15.permSetupAll')} icon="shield-check" loading={running} onPress={start} />
          <T v="small" center color={colors.textSoft}>
            {t('v15.permSetupHint')}
          </T>
        </>
      ) : null}
      {!anyMissing || !missing.length ? <Button title={t('v15.permContinue')} kind={anyMissing ? 'secondary' : 'primary'} onPress={onReady} /> : null}
      {missing.length && !running ? (
        <T v="small" center color={colors.warning}>
          {t('v15.permRequired')}
        </T>
      ) : null}
    </BottomModal>
  );
}

export type { PermLevel };
