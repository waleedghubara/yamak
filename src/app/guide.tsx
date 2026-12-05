import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CallRequestButton } from '../components/CallRequest';
import { Button, Card, Empty, Header, Icon, Loading, Screen, T, type IconName } from '../components/ui';
import { IS_CAPTAIN } from '../config';
import { api, fileUrl } from '../lib/api';
import { colors, radius, space } from '../theme';

interface GuideItem {
  id: string;
  icon: string;
  title: string;
  body: string;
  imageUrl: string | null;
}

/**
 * تعليم الكابتن: كل خاصية بصورة وشرح. المحتوى من لوحة الإدارة («📘 تعليم الكابتن»)
 * فالصور والنصوص تتبدل بدون تحديث التطبيق. فوگ: «اطلب مكالمة» من الدعم.
 */
export default function GuideScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<GuideItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [zoom, setZoom] = useState<string | null>(null);

  const load = useCallback(() => {
    setFailed(false);
    api<GuideItem[]>('/api/content/guide', { query: { app: IS_CAPTAIN ? 'captain' : 'customer' } })
      .then((r) => {
        setItems(r);
        // أول خاصية مفتوحة حتى الكابتن يعرف إن كل وحدة تنفتح
        if (r.length) setOpen((prev) => prev ?? r[0].id);
      })
      .catch(() => setFailed(true));
  }, []);
  useEffect(load, [load]);

  return (
    <Screen>
      <Header title={t('v15.guideTitle')} />
      <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: space.xl + insets.bottom }}>
        <T v="caption">{t('v15.guideIntro')}</T>
        <CallRequestButton />
        <Button title={t('support.newTicket')} kind="ghost" icon="message-text" small onPress={() => router.push('/support')} />

        {items === null && !failed ? <Loading /> : null}
        {failed ? (
          <View style={{ gap: space.sm }}>
            <Empty icon="wifi-off" text={t('v15.guideFailed')} />
            <Button title={t('common.retry')} kind="secondary" small onPress={load} />
          </View>
        ) : null}
        {items && !items.length ? <Empty icon="school" text={t('v15.guideEmpty')} /> : null}

        {items?.map((g, i) => {
          const expanded = open === g.id;
          const img = fileUrl(g.imageUrl);
          return (
            <Card key={g.id} style={{ padding: 0, overflow: 'hidden' }}>
              <Pressable
                onPress={() => setOpen(expanded ? null : g.id)}
                style={({ pressed }) => [styles.head, pressed && { opacity: 0.85 }]}
                accessibilityRole="button"
                accessibilityState={{ expanded }}
              >
                <View style={styles.iconWrap}>
                  <Icon name={(g.icon || 'information-outline') as IconName} size={22} color={colors.primary} />
                </View>
                <T v="bodyBold" style={{ flex: 1 }}>
                  {i + 1}. {g.title}
                </T>
                <Icon name={expanded ? 'chevron-up' : 'chevron-down'} size={22} color={colors.muted} />
              </Pressable>
              {expanded ? (
                <View style={{ paddingHorizontal: space.md, paddingBottom: space.md, gap: space.md }}>
                  {img ? (
                    <Pressable onPress={() => setZoom(img)} accessibilityRole="imagebutton" accessibilityLabel={g.title}>
                      <Image source={{ uri: img }} style={styles.shot} resizeMode="contain" />
                      <T v="small" center color={colors.muted}>
                        {t('v15.guideTapToZoom')}
                      </T>
                    </Pressable>
                  ) : null}
                  <T v="body" color={colors.textSoft} style={{ lineHeight: 26 }}>
                    {g.body}
                  </T>
                </View>
              ) : null}
            </Card>
          );
        })}
      </ScrollView>

      {/* الصورة بكامل الشاشة */}
      <Modal visible={!!zoom} transparent animationType="fade" onRequestClose={() => setZoom(null)}>
        <Pressable style={styles.zoomBg} onPress={() => setZoom(null)}>
          {zoom ? <Image source={{ uri: zoom }} style={{ width: '100%', height: '100%' }} resizeMode="contain" /> : null}
          <View style={[styles.zoomClose, { top: insets.top + space.md }]}>
            <Icon name="close" size={26} color="#fff" />
          </View>
        </Pressable>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  shot: { width: '100%', height: 380, borderRadius: radius.md, backgroundColor: colors.bg },
  zoomBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', alignItems: 'center', justifyContent: 'center', padding: space.md },
  zoomClose: {
    position: 'absolute',
    end: space.lg,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
});
