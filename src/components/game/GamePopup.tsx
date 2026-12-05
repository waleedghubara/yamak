import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Dimensions, Image, Modal, Pressable, StyleSheet, View } from 'react-native';
import { markPopupShown, popupDue, type GamePopup as Popup } from '../../lib/game';
import { space } from '../../theme';
import { T } from '../ui';

/**
 * الصورة المنبثقة: مرة وحدة باليوم، أي ضغطة تسكرها، والضغط على الزر يفتح العجلة أو الصندوق.
 * ما تطلع أثناء طلب أو رحلة (الشاشة اللي تستدعيها تقرر `allowed`).
 * الصورة من السيرفر (تتغير من الداشبورد) — العنوان والزر بلغة المستخدم فوگ الثلث الفوگاني الفاضي.
 */
export function GamePopup({ popup, allowed, captain }: { popup: Popup | null; allowed: boolean; captain?: boolean }) {
  const { t } = useTranslation();
  const [show, setShow] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!popup?.imageUrl || !allowed) return;
    (async () => {
      if (!(await popupDue())) return;
      // ننتظر الصورة تتحمل أول (ما نطلع نافذة فاضية)
      const ok = await Image.prefetch(popup.imageUrl!).catch(() => false);
      if (cancelled || !ok) return;
      setLoaded(true);
      setShow(true);
      markPopupShown();
    })();
    return () => {
      cancelled = true;
    };
  }, [popup?.imageUrl, popup?.key, allowed]);

  useEffect(() => {
    if (!allowed) setShow(false);
  }, [allowed]);

  if (!popup || !loaded) return null;
  const { width, height } = Dimensions.get('window');
  const w = Math.min(width - space.xl * 2, 380, (height - 120) * (720 / 1290));
  const h = w * (1290 / 720);
  const key = popup.key as 'customerWheel' | 'customerLine' | 'captainWheel' | 'captainGoal';
  const go = () => {
    setShow(false);
    if (popup.target === 'wheel') router.push('/game/wheel');
    else router.push(captain ? '/game/captain' : '/game');
  };
  return (
    <Modal visible={show} transparent animationType="fade" onRequestClose={() => setShow(false)} statusBarTranslucent>
      <Pressable style={styles.back} onPress={() => setShow(false)}>
        <View style={{ width: w, height: h, borderRadius: 24, overflow: 'hidden' }}>
          <Image source={{ uri: popup.imageUrl! }} style={{ width: w, height: h }} resizeMode="cover" />
          <View style={[styles.top, { height: h * 0.33 }]}>
            <T style={styles.title} numberOfLines={2} adjustsFontSizeToFit>
              {t(`game.popup.${key}.title`)}
            </T>
            <T style={styles.sub} numberOfLines={2}>
              {t(`game.popup.${key}.sub`)}
            </T>
          </View>
          <Pressable onPress={go} style={styles.cta} hitSlop={8}>
            <T style={styles.ctaText}>{t(`game.popup.${key}.cta`)}</T>
          </Pressable>
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  back: { flex: 1, backgroundColor: 'rgba(15,3,35,0.75)', alignItems: 'center', justifyContent: 'center' },
  top: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.lg, gap: 6 },
  title: { fontFamily: 'Vazirmatn_900Black', fontSize: 30, lineHeight: 42, color: '#FFFFFF', textAlign: 'center' },
  sub: { fontFamily: 'Vazirmatn_700Bold', fontSize: 15, lineHeight: 24, color: '#FFD84D', textAlign: 'center' },
  cta: { position: 'absolute', bottom: 18, alignSelf: 'center', backgroundColor: '#FFC928', borderRadius: 999, paddingHorizontal: 28, paddingVertical: 12 },
  ctaText: { fontFamily: 'Vazirmatn_900Black', fontSize: 17, lineHeight: 26, color: '#2A0B5C' },
});
