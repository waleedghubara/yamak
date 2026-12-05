import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { api } from '../lib/api';
import type { AppFeatures, PublicConfig } from '../lib/types';

/** الافتراضي إذا السيرفر قديم أو ما رد (نفس افتراضي السيرفر) */
export const DEFAULT_FEATURES: AppFeatures = {
  floatingBubble: true,
  nearbyCars: true,
  callStaff: true,
  aiSupport: false,
  captainLocationSec: 30,
  alertRepeatSec: 30,
  sounds: { newRide: 1, customerCancelled: 2, customerWaiting: 3 },
  permissions: { overlay: 'required', fullScreenIntent: 'required', battery: 'required', backgroundLocation: 'required' },
  maxOffers: 1,
};

/** إعدادات عامة من السيرفر (الفئات، أرقام الطوارئ، أسباب الإلغاء...) — تتغير من لوحة الإدارة */
const FALLBACK: PublicConfig = {
  serviceArea: { lat: 35.4681, lng: 44.3922, radiusKm: 35 },
  categories: [
    { code: 'taxi', name: { ar: 'أجرة', ckb: 'تەکسی', tk: 'Taksi' } },
    { code: 'private', name: { ar: 'خصوصي', ckb: 'تایبەت', tk: 'Hususi' } },
  ],
  emergencyNumbers: [{ label: 'الطوارئ', number: '911' }],
  // ماكو رقم دعم بالتطبيق من 1.5.0 — الدعم برسالة أو «اطلب مكالمة»
  supportPhone: null,
  termsUrl: '',
  privacyUrl: '',
  cancelPenaltyPercent: 1,
  deliveryEnabled: false,
  otpChannel: 'sms',
  features: DEFAULT_FEATURES,
  cancelRules: null,
  lists: {
    cancelReasonsCustomer: ['captain_far', 'captain_late', 'changed_mind', 'ordered_by_mistake', 'other'],
    cancelReasonsCaptain: ['customer_no_show', 'customer_asked', 'car_problem', 'unsafe_location', 'other'],
    reportCategories: ['captain_behavior', 'different_car', 'price_issue', 'car_cleanliness', 'bad_driving', 'other'],
    ratingTags: ['excellent_driving', 'respectful', 'clean_car', 'arrived_fast'],
    quickMessagesCustomer: ['where_are_you', 'wait_one_minute', 'at_the_door', 'coming_now'],
    quickMessagesCaptain: ['im_here', 'on_my_way', 'wait_one_minute', 'at_the_door'],
    supportTopics: ['ride_issue', 'lost_item', 'payment', 'account', 'suggestion', 'other'],
    deliveryItemTypes: ['documents', 'food', 'clothes', 'electronics', 'home', 'medicine', 'other'],
  },
};

const ConfigContext = createContext<PublicConfig>(FALLBACK);
const PatchContext = createContext<(p: Partial<PublicConfig>) => void>(() => {});

export function AppConfigProvider({ children }: { children: ReactNode }) {
  const [cfg, setCfg] = useState<PublicConfig>(FALLBACK);
  useEffect(() => {
    let cancelled = false;
    const load = (attempt: number) =>
      api<PublicConfig>('/api/config')
        .then((c) => !cancelled && setCfg(c))
        .catch(() => {
          if (!cancelled && attempt < 5) setTimeout(() => load(attempt + 1), 3000 * (attempt + 1));
        });
    load(0);
    // كل ما يرجع للتطبيق نحدث الإعدادات (مثلاً الإدارة شغلت أو وقفت طلبات الزبائن)
    const sub = AppState.addEventListener('change', (st) => st === 'active' && load(4));
    return () => {
      cancelled = true;
      sub.remove();
    };
  }, []);
  const patch = useCallback((p: Partial<PublicConfig>) => setCfg((c) => ({ ...c, ...p })), []);
  return (
    <PatchContext.Provider value={patch}>
      <ConfigContext.Provider value={cfg}>{children}</ConfigContext.Provider>
    </PatchContext.Provider>
  );
}

export function useAppConfig() {
  return useContext(ConfigContext);
}

/** مفاتيح تطبيق 1.5.0 ويا الافتراضي لأي شي ناقص */
export function useFeatures(): AppFeatures {
  const f = useContext(ConfigContext).features;
  return {
    ...DEFAULT_FEATURES,
    ...f,
    sounds: { ...DEFAULT_FEATURES.sounds, ...f?.sounds },
    permissions: { ...DEFAULT_FEATURES.permissions, ...f?.permissions },
  };
}

/** تحديث فوري لجزء من الإعدادات (من حدث الـ socket) */
export function usePatchAppConfig() {
  return useContext(PatchContext);
}
