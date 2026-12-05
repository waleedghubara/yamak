import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Card, Header, Icon, Loading, Row, Screen, T } from '../../components/ui';
import { iqd } from '../../lib/format';
import { gameApi, remaining, type CaptainGame } from '../../lib/game';
import { useSocketEvent } from '../../state/socket';
import { colors, fonts, radius, space } from '../../theme';

/** التحفيز (الكابتن): هدف الصافي → رحلات بدون عمولة، عجلة الأسبوع، أفضل 20 */
export default function CaptainGameScreen() {
  const { t } = useTranslation();
  const [g, setG] = useState<CaptainGame | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const load = useCallback(() => gameApi.captain().then(setG).catch(() => {}), []);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );
  useSocketEvent<{ app: string }>('game:update', (d) => {
    if (d?.app === 'captain') load();
  });

  if (!g) {
    return (
      <Screen>
        <Header title={t('game.captainTitle')} />
        <Loading />
      </Screen>
    );
  }
  const p = g.goal.target ? Math.min(1, g.goal.amount / g.goal.target) : 0;

  return (
    <Screen>
      <Header title={t('game.captainTitle')} onBack={() => (router.canGoBack() ? router.back() : router.replace('/(captain)/home'))} />
      <ScrollView
        contentContainerStyle={{ padding: space.lg, gap: space.lg }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={colors.primary}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
          />
        }
      >
        {g.paused ? (
          <Row style={styles.notice}>
            <Icon name="clock-outline" color={colors.warning} />
            <T v="small" color={colors.textSoft} style={{ flex: 1 }}>
              {t('game.paused')}
            </T>
          </Row>
        ) : null}

        {/* رحلات بدون عمولة */}
        {g.freeRides.left > 0 ? (
          <View style={styles.free}>
            <T style={styles.freeNum}>{g.freeRides.left}</T>
            <View style={{ flex: 1 }}>
              <T v="bodyBold" color={colors.white}>
                {t('game.freeRidesTitle')}
              </T>
              <T v="small" color="#E7DAF7">
                {t('game.freeRidesAuto', { left: remaining(g.freeRides.expiresAt, t) })}
              </T>
            </View>
          </View>
        ) : null}

        {/* الهدف */}
        <View style={styles.goal}>
          <T v="h3" color={colors.white}>
            {t('game.goalTitle', { net: iqd(g.goal.target) })}
          </T>
          <T v="small" color="#E7DAF7">
            {t('game.goalExplain', { rides: g.goal.freeRides, days: g.goal.validDays })}
          </T>
          <View style={styles.bar}>
            <View style={[styles.fill, { width: `${Math.round(p * 100)}%` }]} />
          </View>
          <Row style={{ justifyContent: 'space-between' }}>
            <T v="small" color="#E7DAF7">
              {iqd(g.goal.amount)}
            </T>
            <T v="small" color="#FFD84D">
              {t('game.goalLeft', { amount: iqd(Math.max(0, g.goal.target - g.goal.amount)) })}
            </T>
          </Row>
        </View>

        {/* عجلة الأسبوع */}
        <Card onPress={() => router.push('/game/wheel')} style={{ gap: space.sm }}>
          <Row>
            <View style={styles.icon}>
              <Icon name="ferris-wheel" color={colors.white} />
            </View>
            <View style={{ flex: 1 }}>
              <T v="bodyBold">{t('game.captainWheelTitle')}</T>
              <T v="small">
                {g.wheel.available
                  ? t('game.wheelReady')
                  : !g.wheel.eligible
                    ? t('game.captainWheelNeed', { need: g.wheel.minRides, done: g.wheel.ridesLastWeek })
                    : t('game.wheelNext', { left: remaining(g.wheel.nextAt, t) })}
              </T>
            </View>
            <Icon name="chevron-right" flip color={colors.muted} />
          </Row>
        </Card>

        {g.leaderboard ? (
          <Card onPress={() => router.push('/game/top')} style={{ gap: space.sm }}>
            <Row>
              <View style={[styles.icon, { backgroundColor: '#F5B301' }]}>
                <Icon name="trophy" color={colors.white} />
              </View>
              <View style={{ flex: 1 }}>
                <T v="bodyBold">{t('game.topTitle')}</T>
                <T v="small">{t('game.topHint')}</T>
              </View>
              <Icon name="chevron-right" flip color={colors.muted} />
            </Row>
          </Card>
        ) : null}

        {/* مكافآت الإدارة (عدد رحلات بفترة) — نفس الصفحة القديمة */}
        <Card onPress={() => router.push('/captain/rewards')} style={{ gap: space.sm }}>
          <Row>
            <View style={[styles.icon, { backgroundColor: colors.success }]}>
              <Icon name="medal-outline" color={colors.white} />
            </View>
            <T v="bodyBold" style={{ flex: 1 }}>
              {t('captain.rewards.title')}
            </T>
            <Icon name="chevron-right" flip color={colors.muted} />
          </Row>
        </Card>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  notice: { backgroundColor: colors.card, borderRadius: radius.md, padding: space.md },
  free: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.success, borderRadius: radius.lg, padding: space.md },
  freeNum: { fontFamily: fonts.black, fontSize: 40, lineHeight: 52, color: colors.white, minWidth: 48, textAlign: 'center' },
  goal: { backgroundColor: '#3B0F86', borderRadius: radius.xl, padding: space.lg, gap: space.sm },
  bar: { height: 14, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill, backgroundColor: '#FFC928' },
  icon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
});
