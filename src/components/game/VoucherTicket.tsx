import { Image, StyleSheet, Text, View } from 'react-native';
import { fonts } from '../../theme';

const TICKET = require('../../../assets/game/voucher_ticket.webp');
const RATIO = 900 / 448;

/** القسيمة: صورة التذكرة + النصوص بالكود (بلغة المستخدم). الجزء الفاضي يمين الصورة */
export function VoucherTicket({ width, kicker, value, line }: { width: number; kicker: string; value: string; line: string }) {
  const h = width / RATIO;
  return (
    <View style={{ width, height: h, direction: 'ltr' }}>
      <Image source={TICKET} style={{ width, height: h }} resizeMode="contain" />
      <View style={[styles.txt, { left: width * 0.41, right: width * 0.05, top: h * 0.12, bottom: h * 0.12 }]}>
        <Text style={[styles.k, { fontSize: Math.max(11, width * 0.04) }]} numberOfLines={1}>
          {kicker}
        </Text>
        <Text style={[styles.v, { fontSize: Math.max(22, width * 0.12) }]} numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </Text>
        <Text style={[styles.s, { fontSize: Math.max(10, width * 0.032) }]} numberOfLines={2}>
          {line}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  txt: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  k: { fontFamily: fonts.bold, color: '#F3E8FF', textAlign: 'center' },
  v: { fontFamily: fonts.black, color: '#FFC928', textAlign: 'center', textShadowColor: 'rgba(60,10,120,0.6)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 0 },
  s: { fontFamily: fonts.medium, color: '#EFE3FF', textAlign: 'center' },
});
