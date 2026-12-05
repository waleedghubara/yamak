import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import i18n from '../i18n';
import { YamakNative } from '../../modules/yamak-native';
import { iqd, km } from './format';
import type { Offer } from './types';

/**
 * ربط الأدوات الأصلية بتطبيق الكابتن (أندرويد):
 *  - الفقاعة العائمة: تطلع لما يطلع من التطبيق وهو «متصل»، وتختفي أول ما يرجع
 *  - نافذة الطلب فوق التطبيقات: الطلب يوصل والتطبيق بالخلفية (كوكل ماب مفتوح مثلاً)
 *  - الويدجت: متصل لو لا + أرباح اليوم
 * كلها تنطفي من السيرفر (features.floatingBubble) وبدون الوحدة الأصلية ما تسوي شي.
 */
export function useFloatingBubble(online: boolean, enabled: boolean) {
  useEffect(() => {
    const n = YamakNative;
    if (!n) return;
    const apply = (state: string) => {
      try {
        if (enabled && online && state !== 'active' && n.canDrawOverlays()) n.showBubble(i18n.t('appName'));
        else n.hideBubble();
      } catch {}
    };
    apply(AppState.currentState);
    const sub = AppState.addEventListener('change', apply);
    return () => {
      sub.remove();
      try {
        n.hideBubble();
      } catch {}
    };
  }, [online, enabled]);
}

/** الطلب وصل والتطبيق مو بالواجهة: نافذة فوق التطبيقات (أو ملء الشاشة إذا التلفون مقفول) */
export function showOfferOverlay(o: Offer, enabled: boolean) {
  const n = YamakNative;
  if (!n || !enabled || AppState.currentState === 'active') return;
  const left = Math.max(1, Math.round((new Date(o.expiresAt).getTime() - Date.now()) / 1000));
  const t = i18n.t.bind(i18n);
  try {
    n.showOffer({
      rideId: o.rideId,
      title: o.serviceType === 'delivery' ? t('captain.newDelivery') : t('captain.newRequest'),
      fare: iqd(o.fare),
      line2: [t('captain.pickupDistance', { km: km(o.pickupDistanceKm) }), `${t('captain.tripDistance')}: ${km(o.distanceKm)}`].join(' · '),
      line3: o.net != null && o.commission != null ? `${t('v15.net', { amount: iqd(o.net) })} · ${t('v15.commission', { amount: iqd(o.commission) })}` : '',
      accept: t('captain.accept'),
      decline: t('captain.decline'),
      seconds: left,
    });
  } catch {}
}

export function hideOfferOverlay(rideId = '') {
  try {
    YamakNative?.hideOffer(rideId);
  } catch {}
}

/** ضغط قبول أو رفض بنافذة الطلب فوق التطبيقات */
export function useOfferOverlayActions(onAction: (action: 'accept' | 'decline', rideId: string) => void) {
  const ref = useRef(onAction);
  useEffect(() => {
    ref.current = onAction;
  }, [onAction]);
  useEffect(() => {
    const n = YamakNative;
    if (!n) return;
    const sub = n.addListener('onOfferAction', (e) => ref.current(e.action, e.rideId));
    return () => sub.remove();
  }, []);
}

/** الويدجت: يتشغل بتطبيق الكابتن بس، ويتحدث بالحالة وأرباح اليوم */
export function useCaptainWidget(online: boolean, today: { cash: number; trips: number } | null) {
  useEffect(() => {
    try {
      YamakNative?.setWidgetEnabled(true);
    } catch {}
  }, []);
  useEffect(() => {
    const n = YamakNative;
    if (!n) return;
    const t = i18n.t.bind(i18n);
    try {
      n.updateWidget(
        online,
        `${t('captainAppName')} · ${online ? t('v15.widgetOnline') : t('v15.widgetOffline')}`,
        today ? `${t('v15.widgetToday')}: ${iqd(today.cash)} · ${t('v15.widgetTrips', { count: today.trips })}` : '',
      );
    } catch {}
  }, [online, today?.cash, today?.trips]);
}
