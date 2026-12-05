import { useEffect, useMemo, useRef } from 'react';
import { Animated, Dimensions, Easing, StyleSheet, View } from 'react-native';

const COLORS = ['#FFD84D', '#B46CFF', '#FF7AC8', '#FFFFFF', '#FFB300'];

/** ورق ملوّن ينزل مرة وحدة (40 قطعة بس، كله على الـ native driver — ما يثقل) */
export function Confetti({ run, count = 40 }: { run: number; count?: number }) {
  const { width, height } = Dimensions.get('window');
  const p = useRef(new Animated.Value(0)).current;
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        x: Math.random() * width,
        drift: (Math.random() - 0.5) * 120,
        delay: Math.random() * 0.25,
        size: 6 + Math.random() * 7,
        spin: 360 + Math.random() * 720,
        color: COLORS[i % COLORS.length],
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [run],
  );
  useEffect(() => {
    if (!run) return;
    p.setValue(0);
    Animated.timing(p, { toValue: 1, duration: 2800, easing: Easing.linear, useNativeDriver: true }).start();
  }, [run, p]);
  if (!run) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {pieces.map((c, i) => {
        const prog = p.interpolate({ inputRange: [c.delay, 1], outputRange: [0, 1], extrapolate: 'clamp' });
        return (
          <Animated.View
            key={i}
            style={{
              position: 'absolute',
              left: c.x,
              top: -20,
              width: c.size,
              height: c.size / 2,
              backgroundColor: c.color,
              opacity: p.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] }),
              transform: [
                { translateY: prog.interpolate({ inputRange: [0, 1], outputRange: [0, height + 40] }) },
                { translateX: prog.interpolate({ inputRange: [0, 1], outputRange: [0, c.drift] }) },
                { rotate: prog.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${c.spin}deg`] }) },
              ],
            }}
          />
        );
      })}
    </View>
  );
}
