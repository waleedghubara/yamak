import * as Haptics from 'expo-haptics';
import { forwardRef, useImperativeHandle, useMemo, useRef } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, G, Path, RadialGradient, Stop } from 'react-native-svg';
import { fonts } from '../../theme';

/**
 * عجلة الحظ: الإطار (الشخصية + الحافة + السهم + الكف) صورة ثابتة فوگ،
 * والخانات مرسومة بالكود وتدور تحتها. الجائزة يحددها السيرفر — العجلة توگف على خانته.
 * المقاسات من صورة wheel_frame.webp (840×1030).
 */
const FRAME = require('../../../assets/game/wheel_frame.webp');
const FW = 840;
const FH = 1030;
const CX = 389.3;
const CY = 572.5;
const R = 352.9;
const HUB = 93.8;

const PURPLE = ['#7A33CF', '#4A138F'];
const YELLOW = ['#FFD84D', '#F0A800'];
export const SPIN_MS = 4200;

export interface WheelHandle {
  spinTo(index: number): Promise<void>;
}

function arc(i: number, n: number, r: number) {
  const a0 = ((i * 360) / n - 90 - 180 / n) * (Math.PI / 180);
  const a1 = a0 + (2 * Math.PI) / n;
  const x0 = r + r * Math.cos(a0);
  const y0 = r + r * Math.sin(a0);
  const x1 = r + r * Math.cos(a1);
  const y1 = r + r * Math.sin(a1);
  return `M ${r} ${r} L ${x0} ${y0} A ${r} ${r} 0 0 1 ${x1} ${y1} Z`;
}

export const Wheel = forwardRef<
  WheelHandle,
  { width: number; segments: number[]; label: (v: number) => string; sub: string | ((v: number) => string); onPress?: () => void; disabled?: boolean; hubText?: string }
>(function Wheel({ width, segments, label, sub, onPress, disabled, hubText }, ref) {
  const k = width / FW;
  const height = FH * k;
  const rot = useRef(new Animated.Value(0)).current;
  const current = useRef(0);
  const n = segments.length || 8;
  const size = R * 2 * k;

  useImperativeHandle(ref, () => ({
    spinTo(index: number) {
      return new Promise<void>((resolve) => {
        const step = 360 / n;
        const center = index * step;
        const jitter = (Math.random() * 2 - 1) * step * 0.3;
        const start = current.current;
        const base = (((-center - start) % 360) + 360) % 360;
        const end = start + 360 * 5 + base + jitter;
        // نبضة خفيفة كل ما تعبر خانة (بدون ما نثقل: نحسبها من نفس منحنى الحركة)
        const t0 = Date.now();
        let last = Math.floor((start + step / 2) / step);
        const ease = (t: number) => 1 - Math.pow(1 - t, 4);
        const tick = setInterval(() => {
          const t = Math.min(1, (Date.now() - t0) / SPIN_MS);
          const a = start + (end - start) * ease(t);
          const s = Math.floor((a + step / 2) / step);
          if (s !== last) {
            last = s;
            Haptics.selectionAsync().catch(() => {});
          }
          if (t >= 1) clearInterval(tick);
        }, 45);
        Animated.timing(rot, { toValue: end, duration: SPIN_MS, easing: Easing.out(Easing.poly(4)), useNativeDriver: true }).start(() => {
          clearInterval(tick);
          current.current = end % 360;
          rot.setValue(current.current);
          resolve();
        });
      });
    },
  }));

  const disk = useMemo(
    () => (
      <Svg width={size} height={size} viewBox={`0 0 ${R * 2} ${R * 2}`}>
        <Defs>
          <RadialGradient id="gp" cx="50%" cy="50%" r="50%">
            <Stop offset="0.2" stopColor={PURPLE[1]} />
            <Stop offset="1" stopColor={PURPLE[0]} />
          </RadialGradient>
          <RadialGradient id="gy" cx="50%" cy="50%" r="50%">
            <Stop offset="0.2" stopColor={YELLOW[1]} />
            <Stop offset="1" stopColor={YELLOW[0]} />
          </RadialGradient>
        </Defs>
        {segments.map((v, i) => {
          const purple = i % 2 === 0;
          return (
            <G key={i}>
              <Path d={arc(i, n, R)} fill={purple ? 'url(#gp)' : 'url(#gy)'} stroke="#FFECAA" strokeWidth={4} />
            </G>
          );
        })}
      </Svg>
    ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [segments.join(','), size],
  );

  const spin = rot.interpolate({ inputRange: [0, 360], outputRange: ['0deg', '360deg'], extrapolate: 'extend' });
  return (
    // الاتجاه ثابت LTR: الصورة ما تنعكس، فالعجلة لازم تبقى بمكانها بالضبط
    <Pressable onPress={disabled ? undefined : onPress} style={{ width, height, direction: 'ltr' }} accessibilityRole="button">
      <Animated.View style={{ position: 'absolute', left: (CX - R) * k, top: (CY - R) * k, width: size, height: size, transform: [{ rotate: spin }] }}>
        {disk}
        {/* النصوص بـ Text العادي (يربط الحروف العربية صح) — تدور ويا العجلة */}
        {segments.map((v, i) => {
          const purple = i % 2 === 0;
          const r = size / 2;
          return (
            <View key={i} pointerEvents="none" style={[StyleSheet.absoluteFill, { transform: [{ rotate: `${(i * 360) / n}deg` }] }]}>
              <View style={{ position: 'absolute', top: r * 0.2, left: 0, right: 0, alignItems: 'center' }}>
                <Text style={[styles.num, { fontSize: r * 0.2, lineHeight: r * 0.25, color: purple ? '#FFD84D' : '#4A138F' }]}>{label(v)}</Text>
                <Text style={[styles.sub, { fontSize: r * 0.085, lineHeight: r * 0.12, color: purple ? '#F3E8FF' : '#5B1FA8' }]}>{typeof sub === 'function' ? sub(v) : sub}</Text>
              </View>
            </View>
          );
        })}
      </Animated.View>
      <Image source={FRAME} style={{ position: 'absolute', left: 0, top: 0, width, height }} resizeMode="stretch" />
      {hubText ? (
        <View style={[styles.hub, { left: (CX - HUB) * k, top: (CY - HUB) * k, width: HUB * 2 * k, height: HUB * 2 * k, borderRadius: HUB * k }]} pointerEvents="none">
          <Animated.Text style={[styles.hubText, { fontSize: Math.max(14, HUB * k * 0.42) }]}>{hubText}</Animated.Text>
        </View>
      ) : null}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  hub: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  hubText: { fontFamily: fonts.black, color: '#5B1FA8', textAlign: 'center' },
  num: { fontFamily: fonts.black, textAlign: 'center', includeFontPadding: false },
  sub: { fontFamily: fonts.bold, textAlign: 'center', includeFontPadding: false, writingDirection: 'rtl' },
});
