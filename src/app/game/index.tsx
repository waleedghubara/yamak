import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Dimensions, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { GiftBox, type GiftBoxHandle } from '../../components/game/GiftBox';
import { VoucherTicket } from '../../components/game/VoucherTicket';
import { WinModal } from '../../components/game/WinModal';
import { Card, Header, Icon, Loading, Row, Screen, T } from '../../components/ui';
import { showError } from '../../lib/device';
import { iqd } from '../../lib/format';
import { gameApi, playGameSound, playWinSound, remaining, type CustomerGame, type Voucher } from '../../lib/game';
import { useAuth } from '../../state/auth';
import { useSocketEvent } from '../../state/socket';
import { colors, radius, space } from '../../theme';

/** هداياي (الزبون): خط يمك + الصندوق، عجلة الحظ، والقسائم الصالحة */
export default function GameScreen() {
  const { t } = useTranslation();
  const { me } = useAuth();
  const [g, setG] = useState<CustomerGame | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [win, setWin] = useState<{ ticket: { kicker: string; value: string; line: string } } | null>(null);
  const box = useRef<GiftBoxHandle>(null);
  const opened = useRef<{ kicker: string; value: string; line: string } | null>(null);
  const width = Dimensions.get('window').width - space.lg * 2;

  const load = useCallback(() => gameApi.customer().then(setG).catch(() => {}), []);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );
  useSocketEvent<{ app: string }>('game:update', (d) => {
    if (d?.app === 'customer') load();
  });

  const ticketOf = (v: Voucher) => ({
    kicker: t('game.voucher'),
    value: v.kind === 'percent' ? `${v.value}%` : iqd(v.value),
    line:
      v.kind === 'percent' && v.maxDiscount
        ? t('game.voucherLinePercent', { max: iqd(v.maxDiscount), left: remaining(v.expiresAt, t) })
        : t('game.voucherLine', { left: remaining(v.expiresAt, t) }),
  });

  if (!g) {
    return (
      <Screen>
        <Header title={t('game.title')} />
        <Loading />
      </Screen>
    );
  }

  const p = g.line.target ? Math.min(1, g.line.amount / g.line.target) : 0;
  const boxSize = Math.min(width * 0.72, 300);

  return (
    <Screen>
      <Header title={t('game.title')} onBack={() => (router.canGoBack() ? router.back() : router.replace('/(customer)/home'))} />
      <ScrollView
        contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: space.xl }}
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
        {!g.enabled ? (
          <Card>
            <T v="body">{t('game.off')}</T>
          </Card>
        ) : null}
        {g.paused ? (
          <Row style={styles.notice}>
            <Icon name="clock-outline" color={colors.warning} />
            <T v="small" color={colors.textSoft} style={{ flex: 1 }}>
              {t('game.paused')}
            </T>
          </Row>
        ) : null}

        {/* الخط والصندوق */}
        <View style={styles.lineCard}>
          <T v="h3" color={colors.white}>
            {g.line.ready ? t('game.boxReady') : t('game.lineTitle')}
          </T>
          <T v="small" color="#E7DAF7">
            {g.line.ready ? t('game.tapBox') : t('game.lineExplain', { target: iqd(g.line.target) })}
          </T>
          <View style={{ alignItems: 'center' }}>
            <GiftBox
              ref={box}
              size={boxSize}
              ready={g.line.ready && !g.paused && g.enabled}
              onShakeStart={() => playGameSound('spin')}
              onOpen={async () => {
                try {
                  const r = await gameApi.openBox();
                  opened.current = ticketOf(r.voucher);
                  return opened.current;
                } catch (e) {
                  showError(e);
                  return null;
                }
              }}
              onOpened={() => {
                playWinSound('box');
                const ticket = opened.current;
                setTimeout(() => ticket && setWin({ ticket }), 500);
                load();
              }}
            />
          </View>
          <View style={styles.bar}>
            <View style={[styles.fill, { width: `${Math.round(p * 100)}%` }]} />
          </View>
          <Row style={{ justifyContent: 'space-between' }}>
            <T v="small" color="#E7DAF7">
              {iqd(g.line.amount)}
            </T>
            <T v="small" color="#FFD84D">
              {iqd(g.line.target)}
            </T>
          </Row>
        </View>

        {/* العجلة */}
        <Card onPress={() => router.push('/game/wheel')} style={{ gap: space.sm }}>
          <Row>
            <View style={styles.wheelIcon}>
              <Icon name="ferris-wheel" color={colors.white} />
            </View>
            <View style={{ flex: 1 }}>
              <T v="bodyBold">{t('game.wheelTitle')}</T>
              <T v="small">{g.wheel.available ? t('game.wheelReady') : t('game.wheelNext', { left: remaining(g.wheel.nextAt, t) })}</T>
            </View>
            <Icon name="chevron-right" flip color={colors.muted} />
          </Row>
        </Card>

        {/* القسائم */}
        <View style={{ gap: space.sm }}>
          <T v="h3">{t('game.myVouchers')}</T>
          {g.vouchers.length ? (
            <>
              <T v="caption">{t('game.autoApply')}</T>
              {g.vouchers.map((v) => (
                <View key={v.id} style={{ alignItems: 'center' }}>
                  <VoucherTicket width={Math.min(width, 420)} {...ticketOf(v)} />
                  <T v="small" color={colors.muted}>
                    {t(`game.source.${v.source}`)}
                  </T>
                </View>
              ))}
            </>
          ) : (
            <T v="caption">{t('game.noVouchers')}</T>
          )}
        </View>

        {!me?.user.birthDate ? (
          <Card onPress={() => router.push('/profile-setup')} style={{ gap: 4 }}>
            <Row>
              <Icon name="cake-variant" color={colors.primary} />
              <T v="bodyBold" style={{ flex: 1 }}>
                {t('game.birthdayHint')}
              </T>
              <Icon name="chevron-right" flip color={colors.muted} />
            </Row>
          </Card>
        ) : null}

      </ScrollView>
      <WinModal
        visible={!!win}
        title={t('game.congrats')}
        ticket={win?.ticket ?? null}
        note={t('game.winBoxNote')}
        onClose={() => {
          setWin(null);
          box.current?.reset();
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  lineCard: { backgroundColor: '#3B0F86', borderRadius: radius.xl, padding: space.lg, gap: space.sm },
  bar: { height: 14, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill, backgroundColor: '#FFC928' },
  wheelIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  notice: { backgroundColor: colors.card, borderRadius: radius.md, padding: space.md },
});
