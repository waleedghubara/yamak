import { colors } from '../theme';

/** لون كل فئة على الخريطة (السيارات القريبة): التكسي أصفر، الخصوصي لون يمك */
const CATEGORY_COLORS: Record<string, string> = {
  taxi: '#E0A100',
  private: colors.primary,
};

export function categoryColor(code: string | null | undefined): string {
  return (code && CATEGORY_COLORS[code]) || colors.primaryDark;
}
