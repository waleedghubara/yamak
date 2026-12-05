import { useTranslation } from 'react-i18next';
import { ltr } from '../lib/format';
import { colors } from '../theme';
import { Icon, Row, T } from './ui';

/** شروط الخط (تحديث 1.5.0): مدة الاتفاق، وقت الرجعة، أيام الدوام، ونهاية الاتفاق المؤكد */
export function KhattiTerms({
  agreementDays,
  returnTime,
  workDays,
  endsAt,
}: {
  agreementDays?: number | null;
  returnTime?: string | null;
  workDays?: number[] | null;
  endsAt?: string | null;
}) {
  const { t } = useTranslation();
  const parts: string[] = [];
  if (agreementDays) parts.push(agreementDays % 30 === 0 ? t('v15.months', { count: agreementDays / 30 }) : t('v15.days', { count: agreementDays }));
  if (returnTime) parts.push(`${t('v15.returnShort')} ${ltr(returnTime)}`);
  if (workDays?.length) parts.push([6, 0, 1, 2, 3, 4, 5].filter((d) => workDays.includes(d)).map((d) => t(`v15.weekday.${d}`)).join('، '));
  if (!parts.length && !endsAt) return null;
  return (
    <Row gap={6} style={{ alignItems: 'flex-start' }}>
      <Icon name="calendar-range" size={16} color={colors.primary} />
      <T v="small" color={colors.textSoft} style={{ flex: 1 }}>
        {parts.join(' · ')}
        {endsAt ? `${parts.length ? ' · ' : ''}${t('v15.endsOn', { date: ltr(new Date(endsAt).toLocaleDateString('en-GB')) })}` : ''}
      </T>
    </Row>
  );
}
