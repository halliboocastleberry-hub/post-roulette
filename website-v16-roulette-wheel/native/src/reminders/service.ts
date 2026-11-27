import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { PostDraft } from '../models';
import { buildReminderPlan, defaultPreferences, localDateKey, REMINDER_PREFIX, snoozeDate, validPreferences, type ReminderPreferences } from './planner';

const key = 'postroulette_reminders_v1';
export const category = 'POSTROULETTE_CREATIVE';
export const CREATE_ACTION = 'CREATE_POST';
export const SNOOZE_ACTION = 'SNOOZE_HOUR';
export const DONE_ACTION = 'DONE_TODAY';
export type ReminderStatus = { preferences: ReminderPreferences; permission: 'allowed' | 'blocked' | 'not-requested'; scheduled: number; nextDate: string | null };
let work: Promise<unknown> = Promise.resolve();
let latestDraft: PostDraft | undefined;

function serial<T>(fn: () => Promise<T>): Promise<T> {
  const next = work.then(fn);
  work = next.catch(() => undefined);
  return next;
}

// No sound, no badges, no foreground banner while a person is already creating.
Notifications.setNotificationHandler({ handleNotification: async () => ({
  shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false,
}) });

export async function configureReminders(): Promise<void> {
  if (Platform.OS === 'web') return;
  await Notifications.setNotificationCategoryAsync(category, [
    { identifier: CREATE_ACTION, buttonTitle: 'Create a post', options: { opensAppToForeground: true } },
    { identifier: SNOOZE_ACTION, buttonTitle: 'In an hour', options: { opensAppToForeground: true } },
    { identifier: DONE_ACTION, buttonTitle: 'Done for today', options: { opensAppToForeground: true } },
  ]);
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('creative', {
    name: 'Creative reminders', importance: Notifications.AndroidImportance.LOW,
    sound: null, enableVibrate: false, showBadge: false,
  });
}

async function readPreferences(): Promise<ReminderPreferences> {
  const raw = await AsyncStorage.getItem(key);
  return raw ? validPreferences(JSON.parse(raw)) : { ...defaultPreferences, days: [...defaultPreferences.days] };
}

async function apply(preferences: ReminderPreferences): Promise<ReminderStatus> {
  const permission = await Notifications.getPermissionsAsync();
  const allowed = permission.granted || permission.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
  const status: ReminderStatus['permission'] = allowed ? 'allowed' : permission.canAskAgain ? 'not-requested' : 'blocked';
  const pending = await Notifications.getAllScheduledNotificationsAsync();
  for (const request of pending) {
    if (request.identifier.startsWith(REMINDER_PREFIX)) await Notifications.cancelScheduledNotificationAsync(request.identifier);
  }
  const plan = allowed ? buildReminderPlan(preferences) : [];
  try {
    for (const item of plan) await Notifications.scheduleNotificationAsync({
      identifier: item.id,
      content: {
        title: 'Your next post is in there.',
        body: latestDraft ? 'Pick up a draft, or spin for a fresh idea. A few minutes is enough.' : 'One photo. One small creative step. Spin when you are ready.',
        sound: false, threadIdentifier: 'postroulette_creative',
        interruptionLevel: 'passive', categoryIdentifier: category,
        data: { feature: 'creative-reminder', draftId: latestDraft?.id ?? null },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: item.date, channelId: 'creative' },
    });
  } catch (error) {
    // Never leave a partial, misleading schedule after a native scheduling failure.
    const remaining = await Notifications.getAllScheduledNotificationsAsync();
    for (const request of remaining) if (request.identifier.startsWith(REMINDER_PREFIX)) await Notifications.cancelScheduledNotificationAsync(request.identifier);
    throw error;
  }
  return { preferences, permission: status, scheduled: plan.length, nextDate: plan[0]?.date.toISOString() ?? null };
}

export function refreshReminders(draft?: PostDraft): Promise<ReminderStatus> {
  latestDraft = draft;
  return serial(async () => apply(await readPreferences()));
}

export function changeReminders(patch: Partial<ReminderPreferences>, askPermission = false): Promise<ReminderStatus> {
  return serial(async () => {
    let preferences = validPreferences({ ...await readPreferences(), ...patch });
    if (askPermission && patch.enabled) {
      const permission = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: false, allowBadge: false } });
      if (!permission.granted && permission.ios?.status !== Notifications.IosAuthorizationStatus.PROVISIONAL) preferences = { ...preferences, enabled: false };
    }
    // Persist off before cancelling, so the next launch also honours a pause or opt-out.
    await AsyncStorage.setItem(key, JSON.stringify(preferences));
    return apply(preferences);
  });
}

export function snoozeReminder(): Promise<ReminderStatus> {
  return serial(async () => {
    const prefs = await readPreferences();
    const preferences = { ...prefs, snoozedUntil: snoozeDate(new Date(), prefs).toISOString() };
    await AsyncStorage.setItem(key, JSON.stringify(preferences));
    return apply(preferences);
  });
}

export async function doneForToday(): Promise<ReminderStatus> {
  const result = await changeReminders({ completedDate: localDateKey(new Date()), snoozedUntil: null });
  const delivered = await Notifications.getPresentedNotificationsAsync();
  for (const notification of delivered) if (notification.request.identifier.startsWith(REMINDER_PREFIX)) await Notifications.dismissNotificationAsync(notification.request.identifier);
  return result;
}
