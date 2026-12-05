import * as Haptics from 'expo-haptics';
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Pressable, View } from 'react-native';
import { VoucherTicket } from './VoucherTicket';

/**
 * صندوق المفاجآت: يتهزهز ويلمع → ضغطة → يهتز، ينفتح، تطير عملات، وتطلع القسيمة من جوه.
 * المبلغ يرجعه السيرفر (open يرجع Promise)، والحركة تكمل بعد ما يوصل الجواب.
 */
const CLOSED = require('../../../assets/game/box_closed.webp');
const OPEN = require('../../../assets/game/box_open.webp');

export interface GiftBoxHandle {
  reset(): void;
}

export const GiftBox = forwardRef<
  GiftBoxHandle,
  {
    size: number;
    ready: boolean;
    /** ينادي السيرفر — يرجع نص القسيمة */
    onOpen: () => Promise<{ kicker: string; value: string; line: string } | null>;
    onOpened?: () => void;
    onShakeStart?: () => void;
  }
>(function GiftBox({ size, ready, onOpen, onOpened, onShakeStart }, ref) {
  const [phase, setPhase] = useState<'closed' | 'shaking' | 'open'>('closed');
  const [ticket, setTicket] = useState<{ kicker: string; value: string; line: string } | null>(null);
  const bob = useRef(new Animated.Value(0)).current;
  const shake = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(0)).current;
  const burst = useRef(new Animated.Value(0)).current;
  const glow = useRef(new Animated.Value(0)).current;

  useImperativeHandle(ref, () => ({
    reset() {
      setPhase('closed');
      setTicket(null);
      shake.setValue(0);
      pop.setValue(0);
      rise.setValue(0);
      burst.setValue(0);
    },
  }));

  useEffect(() => {
    if (phase !== 'closed' || !ready) return;
    const a = Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(bob, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          Animated.timing(bob, { toValue: 0, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        ]),
        Animated.sequence([
          Animated.timing(glow, { toValue: 1, duration: 900, useNativeDriver: true }),
          Animated.timing(glow, { toValue: 0, duration: 900, useNativeDriver: true }),
        ]),
      ]),
    );
    a.start();
    return () => a.stop();
  }, [phase, ready, bob, glow]);

  const coins = useMemo(
    () =>
      Array.from({ length: 22 }, (_, i) => {
        const ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
        const sp = size * (0.35 + Math.random() * 0.45);
        return { dx: Math.cos(ang) * sp, dy: Math.sin(ang) * sp, r: 6 + Math.random() * 8, coin: i % 3 !== 0, color: ['#FFD84D', '#B46CFF', '#FF7AC8'][i % 3] };
      }),
    [size],
  );

  const tap = async () => {
    if (phase !== 'closed' || !ready) return;
    setPhase('shaking');
    onShakeStart?.();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const shaking = Animated.timing(shake, { toValue: 1, duration: 700, easing: Easing.linear, useNativeDriver: true });
    shaking.start();
    const res = await onOpen().catch(() => null);
    if (!res) {
      shaking.stop();
      shake.setValue(0);
      setPhase('closed');
      return;
    }
    setTicket(res);
    // ننتظر الهزة تكمل
    await new Promise((r) => setTimeout(r, 300));
    setPhase('open');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    Animated.parallel([
      Animated.spring(pop, { toValue: 1, friction: 4, tension: 120, useNativeDriver: true }),
      Animated.timing(burst, { toValue: 1, duration: 1300, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.sequence([
        Animated.delay(250),
        Animated.spring(rise, { toValue: 1, friction: 6, tension: 60, useNativeDriver: true }),
      ]),
    ]).start(() => onOpened?.());
  };

  const shakeRot = shake.interpolate({ inputRange: [0, 0.15, 0.3, 0.45, 0.6, 0.8, 1], outputRange: ['0deg', '-7deg', '7deg', '-6deg', '6deg', '-3deg', '0deg'] });
  const shakeScale = shake.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1.08, 1.04] });
  const bobY = bob.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.04] });
  const tw = size * 1.15;

  return (
    <Pressable onPress={tap} style={{ width: size, height: size * 1.25, alignItems: 'center', justifyContent: 'flex-end', direction: 'ltr' }}>
      {ready ? (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            width: size,
            height: size,
            bottom: size * 0.05,
            borderRadius: size / 2,
            backgroundColor: 'rgba(255,214,90,0.35)',
            opacity: glow.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }),
            transform: [{ scale: glow.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }],
          }}
        />
      ) : null}
      {phase !== 'open' ? (
        <Animated.Image
          source={CLOSED}
          style={{
            width: size * 0.82,
            height: size * 0.82 * (533 / 480),
            opacity: ready ? 1 : 0.55,
            transform: [{ translateY: phase === 'closed' ? bobY : 0 }, { rotate: shakeRot }, { scale: shakeScale }],
          }}
          resizeMode="contain"
        />
      ) : (
        <Animated.Image
          source={OPEN}
          style={{
            width: size * 0.82,
            height: size * 0.82 * (562 / 480),
            transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }],
          }}
          resizeMode="contain"
        />
      )}
      {phase === 'open'
        ? coins.map((c, i) => (
            <Animated.View
              key={i}
              pointerEvents="none"
              style={{
                position: 'absolute',
                bottom: size * 0.45,
                width: c.r * 2,
                height: c.coin ? c.r * 2 : c.r,
                borderRadius: c.coin ? c.r : 2,
                backgroundColor: c.coin ? '#FFC928' : c.color,
                borderWidth: c.coin ? 2 : 0,
                borderColor: '#B07800',
                opacity: burst.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }),
                transform: [
                  { translateX: burst.interpolate({ inputRange: [0, 1], outputRange: [0, c.dx] }) },
                  { translateY: burst.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, c.dy, c.dy + size * 0.5] }) },
                ],
              }}
            />
          ))
        : null}
      {phase === 'open' && ticket ? (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: (size - tw) / 2,
            bottom: size * 0.35,
            opacity: rise.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 1] }),
            transform: [
              { translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [size * 0.2, -size * 0.32] }) },
              { scale: rise.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }) },
              { rotate: rise.interpolate({ inputRange: [0, 1], outputRange: ['8deg', '-3deg'] }) },
            ],
          }}
        >
          <VoucherTicket width={tw} {...ticket} />
        </Animated.View>
      ) : null}
    </Pressable>
  );
});
