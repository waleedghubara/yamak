import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Dimensions, Modal, Pressable, StyleSheet, View } from 'react-native';
import { colors, space } from '../../theme';
import { T } from '../ui';
import { GoldButton } from './GoldButton';
import { Confetti } from './Confetti';
import { VoucherTicket } from './VoucherTicket';

/** نافذة الفوز: «مبروك!» + القسيمة + ورق ملوّن. أي ضغطة برا الزر تسكرها */
export function WinModal({
  visible,
  title,
  ticket,
  note,
  onClose,
}: {
  visible: boolean;
  title: string;
  ticket: { kicker: string; value: string; line: string } | null;
  note: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const drop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!visible) return;
    drop.setValue(0);
    Animated.spring(drop, { toValue: 1, friction: 5, tension: 70, useNativeDriver: true }).start();
  }, [visible, drop]);
  const w = Math.min(Dimensions.get('window').width - space.xl * 2, 420);
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.back} onPress={onClose}>
        <Confetti run={visible ? Date.now() : 0} />
        <View style={{ width: w, alignItems: 'center', gap: space.md }}>
          <T v="h1" color={colors.white} center>
            {title}
          </T>
          {ticket ? (
            <Animated.View
              style={{
                opacity: drop,
                transform: [
                  { translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [-40, 0] }) },
                  { scale: drop.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) },
                ],
              }}
            >
              <VoucherTicket width={w} {...ticket} />
            </Animated.View>
          ) : null}
          <T v="body" color="#E7DAF7" center>
            {note}
          </T>
          <GoldButton title={t('game.ok')} onPress={onClose} />
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  back: { flex: 1, backgroundColor: 'rgba(20,4,45,0.82)', alignItems: 'center', justifyContent: 'center', padding: space.lg },
});
