import { Platform } from 'react-native';
import {
  AndroidImportance, IosAuthorizationStatus, SchedulableTriggerInputTypes,
  cancelAllScheduledNotificationsAsync, getPermissionsAsync, requestPermissionsAsync,
  scheduleNotificationAsync, setNotificationChannelAsync, setNotificationHandler,
  type NotificationPermissionsStatus,
} from 'expo-notifications';

import { addDays, atTime, todayISO } from '@/domain/dates';
import { formatMoney, plural } from '@/domain/format';
import { bankAmountOn, buildSchedule, isUpcoming } from '@/domain/schedule';
import type { Loan } from '@/domain/types';

const CHANNEL_ID = 'payments';
const MAX_NOTIFICATIONS = 60;
const HORIZON = 8;

if (Platform.OS !== 'web') {
  setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

function reminderBody(daysBefore: number, amount: number): string {
  const money = formatMoney(amount);
  if (daysBefore <= 0) return `Сегодня платёж ${money}`;
  if (daysBefore === 1) return `Завтра платёж ${money}`;
  return `Через ${daysBefore} ${plural(daysBefore, 'день', 'дня', 'дней')} платёж ${money}`;
}

function permissionGranted(settings: NotificationPermissionsStatus): boolean {
  if (settings.ios) {
    return (
      settings.ios.status === IosAuthorizationStatus.AUTHORIZED ||
      settings.ios.status === IosAuthorizationStatus.PROVISIONAL ||
      settings.ios.status === IosAuthorizationStatus.EPHEMERAL
    );
  }
  return settings.granted;
}

async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Платежи по кредитам',
    importance: AndroidImportance.HIGH,
  });
}

export async function getNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const settings = await getPermissionsAsync();
    return permissionGranted(settings);
  } catch {
    return false;
  }
}

export async function ensureNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    await ensureAndroidChannel();
    const current = await getPermissionsAsync();
    if (permissionGranted(current)) return true;
    const requested = await requestPermissionsAsync({
      ios: { allowAlert: true, allowBadge: false, allowSound: true },
    });
    return permissionGranted(requested);
  } catch {
    return false;
  }
}

async function schedule(loans: Loan[]): Promise<void> {
  if (Platform.OS === 'web') return;
  const allowed = await getNotificationPermission();
  await cancelAllScheduledNotificationsAsync();
  if (!allowed) return;

  await ensureAndroidChannel();
  const today = todayISO();
  const planned: { at: Date; title: string; body: string }[] = [];

  for (const loan of loans) {
    const daysBefore = loan.remindDaysBefore;
    if (!daysBefore && !loan.remindOnPaymentDay) continue;
    const forecast = buildSchedule(loan, today);
    const upcoming = forecast.entries
      .filter((entry) => entry.type === 'installment' && !entry.recorded && isUpcoming(entry, today))
      .slice(0, HORIZON);

    for (const entry of upcoming) {
      const amount = bankAmountOn(loan, entry.date) ?? entry.amount;
      if (loan.remindOnPaymentDay) {
        const at = atTime(entry.date, 10, 0);
        if (at.getTime() > Date.now()) {
          planned.push({ at, title: loan.name, body: reminderBody(0, amount) });
        }
      }
      if (daysBefore && daysBefore > 0) {
        const at = atTime(addDays(entry.date, -daysBefore), 10, 0);
        if (at.getTime() > Date.now()) {
          planned.push({ at, title: loan.name, body: reminderBody(daysBefore, amount) });
        }
      }
    }
  }

  planned.sort((a, b) => a.at.getTime() - b.at.getTime());

  for (const item of planned.slice(0, MAX_NOTIFICATIONS)) {
    await scheduleNotificationAsync({
      content: { title: item.title, body: item.body, sound: true },
      trigger:
        Platform.OS === 'android'
          ? { type: SchedulableTriggerInputTypes.DATE, date: item.at, channelId: CHANNEL_ID }
          : { type: SchedulableTriggerInputTypes.DATE, date: item.at },
    });
  }
}

let chain: Promise<void> = Promise.resolve();

export function syncNotifications(loans: Loan[]): Promise<void> {
  chain = chain.then(() => schedule(loans)).catch(() => undefined);
  return chain;
}
