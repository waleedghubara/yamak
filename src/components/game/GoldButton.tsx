import { ActivityIndicator, Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { fonts } from '../../theme';
import { T } from '../ui';

/** زر أصفر بنص بنفسجي غامق (هوية يمك) — للعجلة والصندوق والنوافذ */
export function GoldButton({ title, onPress, loading, style }: { title: string; onPress?: () => void; loading?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      onPress={loading ? undefined : onPress}
      style={({ pressed }) => [styles.btn, pressed && { transform: [{ translateY: 2 }], shadowOpacity: 0.1 }, style]}
      accessibilityRole="button"
    >
      {loading ? <ActivityIndicator color="#2A0B5C" /> : <T style={styles.text}>{title}</T>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    minWidth: 200,
    minHeight: 52,
    paddingHorizontal: 26,
    borderRadius: 16,
    backgroundColor: '#FFC928',
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 4,
    borderBottomColor: '#C48A00',
  },
  text: { fontFamily: fonts.black, fontSize: 18, lineHeight: 28, color: '#2A0B5C' },
});
