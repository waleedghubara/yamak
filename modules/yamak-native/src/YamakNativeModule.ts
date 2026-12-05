import { requireOptionalNativeModule } from 'expo';
import type { EventSubscription } from 'expo-modules-core';
import { Platform } from 'react-native';

export interface OfferOverlay {
  rideId: string;
  title: string;
  fare: string;
  line2: string;
  line3: string;
  accept: string;
  decline: string;
  seconds: number;
}

export interface TripProgress {
  title: string;
  text: string;
  /** 0..100، أو -1 = متحرك */
  progress: number;
  /** وقت الوصول ms للعداد التنازلي (0 = بدون) */
  endsAt: number;
  url: string;
  channelId: string;
}

type Events = {
  onOfferAction: (e: { action: 'accept' | 'decline'; rideId: string }) => void;
  onBubbleTap: (e: { at: number }) => void;
};

interface Native {
  canDrawOverlays(): boolean;
  openOverlaySettings(): void;
  canUseFullScreenIntent(): boolean;
  openFullScreenIntentSettings(): void;
  isIgnoringBatteryOptimizations(): boolean;
  openBatterySettings(): void;
  /** نافذة «سماح / رفض» للبطارية (تطبيق 1.5.0 وأحدث) */
  requestBatteryExemption?(): boolean;
  openAppSettings(): void;
  showBubble(label: string): void;
  hideBubble(): void;
  showOffer(o: OfferOverlay): void;
  hideOffer(rideId: string): void;
  bringToFront(): void;
  setWidgetEnabled(enabled: boolean): void;
  updateWidget(online: boolean, title: string, line: string): void;
  /** 1.5.0: إشعار متابعة الرحلة بشريط تقدّم حقيقي وعداد */
  showTripProgress?(p: TripProgress): void;
  clearTripProgress?(): void;
  /** 0 صامت، 1 هزاز، 2 عادي */
  ringerMode?(): number;
  addListener<K extends keyof Events>(event: K, listener: Events[K]): EventSubscription;
}

/** أدوات يمك كابتن الأصلية (أندرويد بس). بالآيفون والويب null — كل الاستدعاءات تتجاهل بأمان */
export const YamakNative: Native | null = Platform.OS === 'android' ? requireOptionalNativeModule<Native>('YamakNative') : null;
