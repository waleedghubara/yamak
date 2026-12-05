import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { Platform } from 'react-native';
import { YamakNative } from '../../modules/yamak-native';
import { VARIANT } from '../config';
import { currentLang } from '../i18n';
import { api } from './api';
import { storage } from './storage';

/**
 * التحفيز (1.5.0) — كل الأرقام والجوائز من السيرفر. التطبيق بس يعرض ويحرّك:
 *   العجلة تدور لحد الخانة اللي يرجعها السيرفر، والصندوق ينفتح على القسيمة اللي يرجعها السيرفر.
 * الصور والأصوات خفيفة ومحفوظة داخل التطبيق (~400KB كلها).
 */

export interface Voucher {
  id: string;
  code: string;
  source: 'box' | 'wheel' | 'birthday';
  kind: 'percent' | 'fixed';
  value: number;
  maxDiscount: number | null;
  expiresAt: string;
}

export interface GamePopup {
  key: string;
  target: 'box' | 'wheel' | 'goal';
  imageUrl: string | null;
}

export interface CustomerGame {
  enabled: boolean;
  paused: boolean;
  line: { amount: number; target: number; ready: boolean };
  wheel: { available: boolean; nextAt: string | null; segments: number[]; validHours: number; maxDiscount: number };
  box: { validDays: number; amounts: number[] };
  vouchers: Voucher[];
  popup: GamePopup | null;
}

export interface CaptainGame {
  enabled: boolean;
  paused: boolean;
  goal: { amount: number; target: number; freeRides: number; validDays: number };
  freeRides: { left: number; expiresAt: string | null };
  wheel: {
    available: boolean;
    eligible: boolean;
    spun: boolean;
    ridesLastWeek: number;
    minRides: number;
    nextAt: string;
    segments: number[];
    validDays: number;
  };
  leaderboard: boolean;
  popup: GamePopup | null;
}

export interface SpinResult {
  prize: number;
  segments: number[];
  segmentIndex: number;
  voucher?: Voucher;
  freeRides?: { left: number; expiresAt: string | null };
  nextAt: string;
}

export interface LeaderRow {
  rank: number | null;
  code: number | null;
  rides: number;
  net: number | null;
  me: boolean;
}

export interface Leaderboard {
  weekStart: string;
  weekEnd: string;
  showAmounts: boolean;
  rows: LeaderRow[];
  me: LeaderRow | null;
}

export const gameApi = {
  customer: () => api<CustomerGame>('/api/game/customer'),
  openBox: () => api<{ amount: number; voucher: Voucher }>('/api/game/customer/box', { method: 'POST' }),
  spinCustomer: () => api<SpinResult>('/api/game/customer/spin', { method: 'POST' }),
  captain: () => api<CaptainGame>('/api/game/captain'),
  spinCaptain: () => api<SpinResult>('/api/game/captain/spin', { method: 'POST' }),
  leaderboard: () => api<Leaderboard>('/api/game/captain/leaderboard'),
};

// ───────── الأصوات (تحترم الوضع الصامت) ─────────

const SOUNDS = {
  spin: require('../../assets/sounds/game_spin.mp3'),
  winCustomer: require('../../assets/sounds/game_win_customer.mp3'),
  winBox: require('../../assets/sounds/game_win_box.mp3'),
  winCaptain: require('../../assets/sounds/game_win_captain.mp3'),
  winMusic: require('../../assets/sounds/game_win_music.mp3'),
  arrived: require('../../assets/sounds/arrived_door.mp3'),
};
export type GameSound = keyof typeof SOUNDS;

let player: AudioPlayer | null = null;
let cleanup: ReturnType<typeof setTimeout> | null = null;

/** الأندرويد: صامت أو هزاز = بدون صوت. الآيفون: النظام يكتمه بنفسه بالوضع الصامت */
function silent(): boolean {
  if (Platform.OS !== 'android') return false;
  try {
    const m = YamakNative?.ringerMode?.();
    return m != null && m !== 2;
  } catch {
    return false;
  }
}

export function stopGameSound() {
  if (cleanup) clearTimeout(cleanup);
  cleanup = null;
  try {
    player?.pause();
    player?.remove();
  } catch {}
  player = null;
}

export function playGameSound(name: GameSound) {
  if (silent()) return;
  stopGameSound();
  setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
  try {
    player = createAudioPlayer(SOUNDS[name]);
    player.volume = 0.9;
    player.play();
    cleanup = setTimeout(stopGameSound, 6000);
  } catch {}
}

/** صوت الفوز: بالعربي صوت «ربحت ويا يمك»، وبالكردي والتركماني موسيقى بس */
export function playWinSound(kind: 'wheel' | 'box' | 'captain') {
  if (currentLang() !== 'ar') return playGameSound('winMusic');
  playGameSound(kind === 'box' ? 'winBox' : kind === 'captain' ? 'winCaptain' : 'winCustomer');
}

// ───────── الصورة المنبثقة: مرة وحدة باليوم ─────────

const POPUP_KEY = `yamak_game_popup_${VARIANT}`;
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};

export async function popupDue(): Promise<boolean> {
  try {
    return (await storage.get(POPUP_KEY)) !== today();
  } catch {
    return true;
  }
}

export async function markPopupShown() {
  await storage.set(POPUP_KEY, today()).catch(() => {});
}

/** وقت متبقي «2 س 15 د» */
export function remaining(iso: string | null, t: (k: string, o?: any) => string): string {
  if (!iso) return '';
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return '';
  const h = Math.floor(ms / 3600_000);
  const m = Math.floor((ms % 3600_000) / 60_000);
  if (h >= 24) return t('game.daysLeft', { d: Math.floor(h / 24), h: h % 24 });
  return t('game.hoursLeft', { h, m });
}
