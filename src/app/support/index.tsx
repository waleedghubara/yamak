import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, View } from 'react-native';
import { Button, Card, Empty, Header, Icon, ListItem, Pill, Row, Screen, T } from '../../components/ui';
import { currentLang } from '../../i18n';
import { api } from '../../lib/api';
import { CallRequestButton } from '../../components/CallRequest';
import { IS_CAPTAIN } from '../../config';
import { dateTime } from '../../lib/format';
import { colors, space } from '../../theme';

interface Ticket {
  id: string;
  subject: string;
  status: 'open' | 'answered' | 'closed';
  rideId: string | null;
  updatedAt: string;
  lastMessage: string | null;
}

/** المساعدة والدعم: مراسلة الدعم + طلب مكالمة (ماكو أرقام بالتطبيق) + أسئلة شائعة */
export default function SupportScreen() {
  const { t } = useTranslation();
  const [faq, setFaq] = useState<{ q: string; a: string }[]>([]);
  const [open, setOpen] = useState<number | null>(null);
  const [tickets, setTickets] = useState<Ticket[]>([]);

  useEffect(() => {
    api<{ q: string; a: string }[]>('/api/content/faq', { query: { lang: currentLang() } })
      .then(setFaq)
      .catch(() => {});
  }, []);
  useFocusEffect(
    useCallback(() => {
      api<Ticket[]>('/api/support/tickets').then(setTickets).catch(() => {});
    }, []),
  );

  return (
    <Screen>
      <Header title={t('support.title')} />
      <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.lg }}>
        {IS_CAPTAIN ? (
          <Card onPress={() => router.push('/guide')} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <Icon name="school" size={30} color={colors.primary} />
            <View style={{ flex: 1, gap: 2 }}>
              <T v="bodyBold">{t('v15.guideTitle')}</T>
              <T v="caption">{t('v15.guideSubtitle')}</T>
            </View>
            <Icon name="chevron-right" flip color={colors.muted} />
          </Card>
        ) : null}
        <Button title={t('support.newTicket')} icon="message-text" onPress={() => router.push('/support/new')} />
        <CallRequestButton />

        <T v="h3">{t('support.myTickets')}</T>
        {tickets.length ? (
          <Card style={{ padding: space.sm }}>
            {tickets.map((tk) => (
              <ListItem
                key={tk.id}
                icon="message-text"
                title={t(`support.topics.${tk.subject}`, { defaultValue: tk.subject })}
                subtitle={`${dateTime(tk.updatedAt)} · ${tk.lastMessage ?? ''}`}
                onPress={() => router.push(`/support/${tk.id}`)}
                right={<Pill label={t(`support.ticketStatus.${tk.status}`)} tone={tk.status === 'answered' ? 'success' : tk.status === 'open' ? 'warning' : 'muted'} />}
              />
            ))}
          </Card>
        ) : (
          <Empty icon="message-text" text={t('support.noTickets')} />
        )}

        <T v="h3">{t('support.faq')}</T>
        <Card style={{ padding: space.sm }}>
          {faq.map((f, i) => (
            <Pressable key={i} onPress={() => setOpen(open === i ? null : i)} style={{ padding: space.md, gap: space.xs }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T v="bodyBold" style={{ flex: 1 }}>
                  {f.q}
                </T>
                <Icon name={open === i ? 'minus' : 'plus'} color={colors.primary} size={18} />
              </Row>
              {open === i ? <T v="body" color={colors.textSoft}>{f.a}</T> : null}
            </Pressable>
          ))}
        </Card>
        <View style={{ height: space.xl }} />
      </ScrollView>
    </Screen>
  );
}
