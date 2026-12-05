import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Dimensions, ScrollView, StyleSheet, View } from 'react-native';
import { Wheel, type WheelHandle } from '../../components/game/Wheel';
import { WinModal } from '../../components/game/WinModal';
import { GoldButton } from '../../components/game/GoldButton';
import { Header, Icon, Loading, Row, Screen, T } from '../../components/ui';
import { IS_CAPTAIN } from '../../config';
import { showError } from '../../lib/device';
import { iqd } from '../../lib/format';
import { gameApi, playGameSound, playWinSound, remaining, type CaptainGame, type CustomerGame } from '../../lib/game';
import { colors, radius, space } from '../../theme';

/**
 * عجلة الحظ (الزبون كل 48 ساعة، الكابتن مرة بالأسبوع).
 * الضغط على العجلة أو الزر → السيرفر يحدد الجائزة → العجلة تدور 4 ثواني وتوگف على خانتها → صوت + قسيمة.
 */
export default function WheelScreen() {
  const { t } = useTranslation();
  const [state, setState] = useState<CustomerGame | CaptainGame | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [win, setWin] = useState<{ value: string; line: string; note: string } | null>(null);
  const wheel = useRef<WheelHandle>(null);
  const width = Math.min(Dimensions.get('window').width - space.lg * 2, 440);

  const load = useCallback(() => (IS_CAPTAIN ? gameApi.captain() : gameApi.customer()).then(setState).catch(() => {}), []);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  if (!state) {
    return (
      <Screen>
        <Header title={t('game.wheelTitle')} />
        <Loading />
      </Screen>
    );
  }

  const cap = IS_CAPTAIN ? (state as CaptainGame) : null;
  const available = state.enabled && !state.paused && state.wheel.available;

  const spin = async () => {
    if (spinning || !available) return;
    setSpinning(true);
    try {
      const r = IS_CAPTAIN ? await gameApi.spinCaptain() : await gameApi.spinCustomer();
      playGameSound('spin');
      await wheel.current?.spinTo(r.segmentIndex);
      playWinSound(IS_CAPTAIN ? 'captain' : 'wheel');
      if (IS_CAPTAIN) {
        setWin({
          value: t('game.freeRidesValue', { count: r.prize }),
          line: t('game.freeRidesLine', { days: (state as CaptainGame).wheel.validDays }),
          note: t('game.winCaptainNote'),
        });
      } else {
        const v = r.voucher!;
        setWin({
          value: `${v.value}%`,
          line: t('game.voucherLinePercent', { max: iqd(v.maxDiscount ?? 0), left: remaining(v.expiresAt, t) }),
          note: t('game.winWheelNote'),
        });
      }
      load();
    } catch (e) {
      showError(e);
      load();
    } finally {
      setSpinning(false);
    }
  };

  let status = '';
  if (!state.enabled) status = t('game.off');
  else if (state.paused) status = t('game.paused');
  else if (cap && !cap.wheel.eligible) status = t('game.captainWheelNeed', { need: cap.wheel.minRides, done: cap.wheel.ridesLastWeek });
  else if (!state.wheel.available) status = t('game.wheelNext', { left: remaining(state.wheel.nextAt, t) });

  return (
    <Screen>
      <Header title={IS_CAPTAIN ? t('game.captainWheelTitle') : t('game.wheelTitle')} onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      <ScrollView contentContainerStyle={{ padding: space.lg, alignItems: 'center', gap: space.md }}>
        <Wheel
          ref={wheel}
          width={width}
          segments={state.wheel.segments}
          label={(v) => (IS_CAPTAIN ? String(v) : `${v}%`)}
          sub={IS_CAPTAIN ? (v) => (v === 1 ? t('game.rideWord') : t('game.ridesWord')) : t('game.discountWord')}
          hubText={available && !spinning ? t('game.spinShort') : undefined}
          onPress={spin}
          disabled={!available || spinning}
        />
        {available ? (
          <GoldButton title={spinning ? t('game.spinning') : t('game.spin')} onPress={spin} loading={spinning} />
        ) : (
          <Row style={styles.notice}>
            <Icon name="clock-outline" color={colors.primary} />
            <T v="body" style={{ flex: 1 }}>
              {status}
            </T>
          </Row>
        )}
        {cap && cap.freeRides.left > 0 ? (
          <T v="small" color={colors.success} center>
            {t('game.freeRidesLeft', { count: cap.freeRides.left, left: remaining(cap.freeRides.expiresAt, t) })}
          </T>
        ) : null}
      </ScrollView>
      <WinModal
        visible={!!win}
        title={t('game.congrats')}
        ticket={win ? { kicker: IS_CAPTAIN ? t('game.freeRidesKicker') : t('game.voucher'), value: win.value, line: win.line } : null}
        note={win?.note ?? ''}
        onClose={() => setWin(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  notice: { backgroundColor: colors.card, borderRadius: radius.md, padding: space.md, alignSelf: 'stretch' },
});
