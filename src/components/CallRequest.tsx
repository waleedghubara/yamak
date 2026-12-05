import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, View } from 'react-native';
import { api } from '../lib/api';
import { showError } from '../lib/device';
import { ltr } from '../lib/format';
import { useAuth } from '../state/auth';
import { useFeatures } from '../state/appConfig';
import { colors, radius, space } from '../theme';
import { Button, Icon, T } from './ui';

interface CallState {
  pending: boolean;
  ticketId: string | null;
}

/** طلب مكالمة من أي مكان (مثلاً من شاشة الرحلة): تأكيد ويا رقم المستخدم، بعدين يوصل الطلب للدعم */
export function useCallRequest() {
  const { t } = useTranslation();
  const { me } = useAuth();
  const feats = useFeatures();
  const ask = (opts: { ticketId?: string; rideId?: string } = {}) => {
    const phone = me?.user.phone;
    Alert.alert(t('v15.callRequest'), t('v15.callRequestConfirm', { phone: phone ? ltr(phone) : '' }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('v15.callRequestSend'),
        onPress: () => {
          api<{ ticketId: string; already: boolean }>('/api/support/call-request', {
            body: { ticketId: opts.ticketId ?? null, rideId: opts.rideId ?? null },
          })
            .then(() => Alert.alert('', t('v15.callRequestPending')))
            .catch(showError);
        },
      },
    ]);
  };
  return { enabled: feats.callStaff, ask };
}

/**
 * «اطلب مكالمة»: ماكو أي رقم دعم بالتطبيق. الطلب يوصل قسم الدعم بالداشبورد،
 * والموظف يتصل بالمستخدم على رقمه. طلب واحد ينتظر بالمرة.
 */
export function CallRequestButton({ ticketId, rideId, onSent }: { ticketId?: string; rideId?: string; onSent?: (ticketId: string) => void }) {
  const { t } = useTranslation();
  const feats = useFeatures();
  const { me } = useAuth();
  const [state, setState] = useState<CallState | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api<CallState>('/api/support/call-request')
      .then(setState)
      .catch(() => setState({ pending: false, ticketId: null }));
  }, []);
  useEffect(load, [load]);

  const send = async () => {
    setBusy(true);
    try {
      const r = await api<{ ticketId: string; already: boolean }>('/api/support/call-request', {
        body: { ticketId: ticketId ?? null, rideId: rideId ?? null },
      });
      setState({ pending: true, ticketId: r.ticketId });
      onSent?.(r.ticketId);
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
    }
  };

  const ask = () => {
    const phone = me?.user.phone;
    Alert.alert(t('v15.callRequest'), t('v15.callRequestConfirm', { phone: phone ? ltr(phone) : '' }), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('v15.callRequestSend'), onPress: send },
    ]);
  };

  if (!feats.callStaff) return null;
  if (state?.pending) {
    return (
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.sm,
          padding: space.md,
          borderRadius: radius.lg,
          backgroundColor: colors.primarySoft,
        }}
      >
        <Icon name="phone-clock" size={24} color={colors.primary} />
        <View style={{ flex: 1, gap: 2 }}>
          <T v="bodyBold">{t('v15.callRequestPending')}</T>
          <T v="caption">{t('v15.callRequestPendingHint')}</T>
        </View>
      </View>
    );
  }
  return (
    <View style={{ gap: space.xs }}>
      <Button title={t('v15.callRequest')} icon="phone-in-talk" kind="secondary" loading={busy || !state} onPress={ask} />
      <T v="caption" center>
        {t('v15.callRequestHint')}
      </T>
    </View>
  );
}
