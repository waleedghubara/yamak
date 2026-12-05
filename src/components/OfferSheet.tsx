import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { localName } from '../i18n';
import { iqd, km, shortAddress } from '../lib/format';
import type { Offer } from '../lib/types';
import { useAppConfig } from '../state/appConfig';
import { colors, fonts, radius, shadow, space } from '../theme';
import { Icon, Row, T } from './ui';

/**
 * نافذة الطلب (تطبيق الكابتن 1.5.0) — نفس ترتيب النموذج:
 *   فوق: الخريطة (سيارتك ← الانطلاق، وبعدها الانطلاق ← الوجهة)
 *   تحت: الأجرة الكبيرة + الفئة، الانطلاق (كم دقيقة وكم كيلومتر منك) والوجهة (وقت ومسافة الرحلة)،
 *   صافيك والعمولة، وزر «قبول الرحلة» يتعبّى ويا الوقت + زر رفض صغير.
 */
export function OfferSheet({
  offer,
  busy,
  onAccept,
  onDecline,
  onExpire,
  header,
  bottomInset,
}: {
  offer: Offer;
  busy: boolean;
  onAccept: () => void;
  onDecline: () => void;
  onExpire: () => void;
  /** «طلب 1 من 2» إذا أكثر من طلب */
  header?: React.ReactNode;
  bottomInset: number;
}) {
  const { t } = useTranslation();
  const cfg = useAppConfig();
  const total = Math.max(1, offer.timeoutSec || 20);
  const leftNow = () => Math.max(0, (new Date(offer.expiresAt).getTime() - Date.now()) / 1000);
  const [left, setLeft] = useState(() => Math.round(leftNow()));

  // الوقت: الزر يتعبّى من اليسار لحد ما يخلص
  const fill = useRef(new Animated.Value(1 - leftNow() / total)).current;
  const slide = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const l = leftNow();
    fill.setValue(Math.min(1, Math.max(0, 1 - l / total)));
    const anim = Animated.timing(fill, { toValue: 1, duration: l * 1000, easing: Easing.linear, useNativeDriver: false });
    anim.start();
    const id = setInterval(() => {
      const s = Math.round(leftNow());
      setLeft(s);
      if (s <= 0) onExpire();
    }, 500);
    // الطلب يطلع من تحت
    slide.setValue(0);
    Animated.timing(slide, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    return () => {
      anim.stop();
      clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offer.rideId]);

  const isDelivery = offer.serviceType === 'delivery';
  const cat = cfg.categories.find((c) => c.code === offer.category);
  const catLabel = isDelivery ? t('captain.newDelivery') : cat ? localName(cat.name) : '';
  const pickupEta = offer.pickupEtaMin ?? Math.max(1, Math.round(offer.pickupDistanceKm * 2.4));

  return (
    <Animated.View
      style={[
        styles.sheet,
        { paddingBottom: Math.max(bottomInset, space.md) },
        { transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [400, 0] }) }] },
      ]}
    >
      {header}
      {/* الأجرة + الفئة */}
      <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <Row gap={6} style={{ alignItems: 'baseline' }}>
          <T style={styles.fare}>{Math.round(offer.fare).toLocaleString('en-US')}</T>
          <T v="body" color={colors.textSoft}>
            {t('currency')}
          </T>
        </Row>
        <View style={styles.catChip}>
          <Icon name={isDelivery ? 'package-variant-closed' : 'car'} size={16} color={colors.primary} />
          <T v="small" color={colors.primaryDark} style={{ fontFamily: fonts.bold }}>
            {catLabel}
          </T>
        </View>
      </Row>
      {offer.discount ? (
        <T v="small" color={colors.success}>
          {t('captain.offerDiscount', { amount: iqd(offer.discount) })}
        </T>
      ) : null}

      {/* الانطلاق والوجهة */}
      <View style={{ gap: 2 }}>
        <Row gap={space.sm} style={{ alignItems: 'flex-start' }}>
          <View style={styles.dotCol}>
            <View style={styles.pickupDot} />
            <View style={styles.dash} />
          </View>
          <View style={{ flex: 1 }}>
            <T v="bodyBold">{t('v15.etaKm', { min: pickupEta, km: km(offer.pickupDistanceKm) })}</T>
            <T v="small" color={colors.textSoft} numberOfLines={2}>
              {shortAddress(offer.pickup)}
            </T>
          </View>
        </Row>
        {offer.stops.map((s, i) => (
          <Row key={i} gap={space.sm} style={{ alignItems: 'flex-start' }}>
            <View style={styles.dotCol}>
              <View style={styles.stopDot} />
              <View style={styles.dash} />
            </View>
            <T v="small" color={colors.textSoft} numberOfLines={1} style={{ flex: 1 }}>
              {t('v15.stopN', { n: i + 1 })}: {shortAddress(s)}
            </T>
          </Row>
        ))}
        <Row gap={space.sm} style={{ alignItems: 'flex-start' }}>
          <View style={styles.dotCol}>
            <View style={styles.dropSquare}>
              <T style={styles.dropNum}>{offer.stops.length + 1}</T>
            </View>
          </View>
          <View style={{ flex: 1 }}>
            <T v="bodyBold">{t('v15.etaKm', { min: Math.max(1, Math.round(offer.durationMin)), km: km(offer.distanceKm) })}</T>
            <T v="small" color={colors.textSoft} numberOfLines={2}>
              {shortAddress(offer.dropoff)}
              {offer.roundTrip ? ` (${t('book.roundTrip')})` : ''}
            </T>
          </View>
        </Row>
      </View>

      {/* صافيك والعمولة */}
      {offer.net != null && offer.commission != null ? (
        <Row style={{ justifyContent: 'flex-end' }}>
          <View style={styles.netChip}>
            <Icon name="cash-check" size={16} color={colors.success} />
            <T v="small" color={colors.text} style={{ fontFamily: fonts.bold }}>
              {t('v15.net', { amount: iqd(offer.net) })}
            </T>
            <T v="small" color={colors.textSoft}>
              · {t('v15.commission', { amount: iqd(offer.commission) })}
            </T>
          </View>
        </Row>
      ) : null}
      {offer.note && !isDelivery ? (
        <T v="small" color={colors.textSoft}>
          {offer.note}
        </T>
      ) : null}

      {/* قبول (يتعبّى ويا الوقت) + رفض */}
      <Row gap={space.sm}>
        <Pressable disabled={busy} onPress={onAccept} style={({ pressed }) => [styles.accept, pressed && { opacity: 0.9 }]}>
          <Animated.View
            style={[styles.acceptFill, { width: fill.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]}
          />
          <T v="h3" color={colors.white}>
            {busy ? '…' : t('v15.acceptRide')}
          </T>
          <T v="small" color={colors.primaryMuted} style={styles.secs}>
            {left}
          </T>
        </Pressable>
        <Pressable onPress={onDecline} style={styles.decline} hitSlop={6} accessibilityLabel={t('captain.decline')}>
          <Icon name="close" size={28} color={colors.textSoft} />
        </Pressable>
      </Row>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.card,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
    gap: space.md,
    zIndex: 40,
    ...shadow,
  },
  fare: { fontFamily: fonts.black, fontSize: 36, lineHeight: 50, color: colors.text },
  catChip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.primarySoft, borderRadius: radius.md, paddingHorizontal: 10, paddingVertical: 6 },
  dotCol: { width: 22, alignItems: 'center', paddingTop: 6 },
  pickupDot: { width: 14, height: 14, borderRadius: 7, borderWidth: 4, borderColor: '#F28C28', backgroundColor: colors.white },
  stopDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primaryLight },
  dash: { width: 0, height: 26, borderLeftWidth: 2, borderStyle: 'dashed', borderColor: colors.border, marginTop: 4 },
  dropSquare: { width: 18, height: 18, borderRadius: 4, backgroundColor: colors.text, alignItems: 'center', justifyContent: 'center' },
  dropNum: { color: colors.white, fontFamily: fonts.bold, fontSize: 11, lineHeight: 16 },
  netChip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.successSoft, borderRadius: radius.md, paddingHorizontal: 10, paddingVertical: 6 },
  accept: {
    flex: 1,
    height: 60,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  // الوقت اللي مضى: لون أفتح يتمدد من اليسار
  acceptFill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: 'rgba(255,255,255,0.28)' },
  secs: { position: 'absolute', right: space.md, fontFamily: fonts.bold },
  decline: { width: 60, height: 60, borderRadius: radius.md, backgroundColor: colors.border, alignItems: 'center', justifyContent: 'center' },
});
