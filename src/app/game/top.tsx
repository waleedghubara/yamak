import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { Empty, Header, Loading, Row, Screen, T } from '../../components/ui';
import { iqd } from '../../lib/format';
import { gameApi, type Leaderboard, type LeaderRow } from '../../lib/game';
import { colors, fonts, radius, space } from '../../theme';

const MEDAL = ['#F5B301', '#B8BCC6', '#CD7F32'];

/** أفضل 20 كابتن هالأسبوع (السبت → الجمعة): رقم الكابتن + عدد الرحلات + الصافي — بدون أسماء */
export default function TopCaptainsScreen() {
  const { t } = useTranslation();
  const [lb, setLb] = useState<Leaderboard | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const load = useCallback(() => gameApi.leaderboard().then(setLb).catch(() => {}), []);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const row = (r: LeaderRow) => (
    <Row style={[styles.row, r.me && styles.me]}>
      <View style={[styles.rank, r.rank && r.rank <= 3 ? { backgroundColor: MEDAL[r.rank - 1] } : null]}>
        <T style={styles.rankText}>{r.rank ?? '—'}</T>
      </View>
      <View style={{ flex: 1 }}>
        <T v="bodyBold">{r.me ? t('game.topYou') : t('game.topCaptain', { code: r.code ?? '' })}</T>
        <T v="small">{t('game.topRides', { count: r.rides })}</T>
      </View>
      {r.net != null ? (
        <T v="bodyBold" color={colors.success}>
          {iqd(r.net)}
        </T>
      ) : null}
    </Row>
  );

  if (!lb) {
    return (
      <Screen>
        <Header title={t('game.topTitle')} />
        <Loading />
      </Screen>
    );
  }
  const meInTop = lb.rows.some((r) => r.me);

  return (
    <Screen>
      <Header title={t('game.topTitle')} onBack={() => (router.canGoBack() ? router.back() : router.replace('/(captain)/home'))} />
      <FlatList
        data={lb.rows}
        keyExtractor={(r) => String(r.rank)}
        contentContainerStyle={{ padding: space.lg, gap: space.sm }}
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
        ListHeaderComponent={
          <View style={{ gap: space.sm, marginBottom: space.sm }}>
            <T v="caption">{t('game.topWeek')}</T>
            {!meInTop && lb.me ? (
              <View style={{ gap: 4 }}>
                <T v="small">{t('game.topYourRank')}</T>
                {row(lb.me)}
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={<Empty icon="trophy-outline" text={t('game.topEmpty')} />}
        renderItem={({ item }) => row(item)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { backgroundColor: colors.card, borderRadius: radius.md, padding: space.md, gap: space.md },
  me: { borderWidth: 2, borderColor: colors.primary },
  rank: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  rankText: { fontFamily: fonts.black, fontSize: 15, lineHeight: 22, color: colors.primaryDark },
});
