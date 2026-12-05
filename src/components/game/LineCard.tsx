import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Image, Pressable, StyleSheet, View } from 'react-native';
import { iqd } from '../../lib/format';
import { colors, fonts, radius, space } from '../../theme';
import { Row, T } from '../ui';

const BOX = require('../../../assets/game/box_closed.webp');

/**
 * كارت «خط يمك» بالرئيسية: شريط يتعبى من المبلغ اللي دفعه الزبون لحد الصندوق.
 * يتعبى → الصندوق يلمع ومكتوب «صندوقك جاهز». الضغط يفتح صفحة هداياي.
 */
export function LineCard({
  amount,
  target,
  ready,
  vouchers,
  wheelReady,
}: {
  amount: number;
  target: number;
  ready: boolean;
  vouchers: number;
  wheelReady: boolean;
}) {
  const { t } = useTranslation();
  const p = Math.max(0, Math.min(1, target ? amount / target : 0));
  const fill = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(fill, { toValue: p, duration: 900, useNativeDriver: false }).start();
  }, [p, fill]);
  useEffect(() => {
    if (!ready) return;
    const a = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 600, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 600, useNativeDriver: true }),
      ]),
    );
    a.start();
    return () => a.stop();
  }, [ready, pulse]);

  return (
    <Pressable onPress={() => router.push('/game')} style={({ pressed }) => [styles.card, pressed && { opacity: 0.9 }]}>
      <Row style={{ justifyContent: 'space-between' }}>
        <View style={{ flex: 1, gap: 2 }}>
          <T v="bodyBold" color={colors.white}>
            {ready ? t('game.boxReady') : t('game.lineTitle')}
          </T>
          <T v="small" color="#E7DAF7">
            {ready ? t('game.boxReadyHint') : t('game.lineLeft', { amount: iqd(Math.max(0, target - amount)) })}
          </T>
        </View>
        <Animated.View style={{ transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) }] }}>
          <Image source={BOX} style={{ width: 48, height: 53, opacity: ready ? 1 : 0.85 }} resizeMode="contain" />
        </Animated.View>
      </Row>
      <View style={styles.bar}>
        <Animated.View style={[styles.fill, { width: fill.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
      </View>
      {vouchers > 0 || wheelReady ? (
        <Row gap={space.sm} style={{ flexWrap: 'wrap' }}>
          {vouchers > 0 ? (
            <View style={styles.pill}>
              <T style={styles.pillText}>{t('game.vouchersCount', { count: vouchers })}</T>
            </View>
          ) : null}
          {wheelReady ? (
            <View style={styles.pill}>
              <T style={styles.pillText}>{t('game.wheelReadyPill')}</T>
            </View>
          ) : null}
        </Row>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#4B0A8C', borderRadius: radius.lg, padding: space.md, gap: space.sm },
  bar: { height: 12, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.18)', overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill, backgroundColor: '#FFC928' },
  pill: { backgroundColor: 'rgba(255,201,40,0.18)', borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 2 },
  pillText: { fontFamily: fonts.bold, fontSize: 12, lineHeight: 18, color: '#FFD84D' },
});
