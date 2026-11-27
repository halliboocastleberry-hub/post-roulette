export type ReminderPreferences = {
  enabled: boolean;
  days: number[];
  minuteOfDay: number;
  quietStart: number;
  quietEnd: number;
  pausedUntil: string | null;
  snoozedUntil: string | null;
  completedDate: string | null;
};

export const defaultPreferences: ReminderPreferences = {
  enabled: false, days: [1, 3, 5], minuteOfDay: 18 * 60,
  quietStart: 21 * 60, quietEnd: 9 * 60,
  pausedUntil: null, snoozedUntil: null, completedDate: null,
};

export type PlannedReminder = { id: string; date: Date; kind: 'routine' | 'snooze' };
export const REMINDER_PREFIX = 'postroulette_';
export const HORIZON_DAYS = 56;

export function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function validPreferences(value: Partial<ReminderPreferences>): ReminderPreferences {
  const defaults = defaultPreferences;
  const minute = (n: unknown, fallback: number) => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < 1440 ? n : fallback;
  const date = (s: unknown) => typeof s === 'string' && Number.isFinite(Date.parse(s)) ? s : null;
  return {
    enabled: value.enabled === true,
    days: Array.isArray(value.days) ? [...new Set(value.days.filter(n => Number.isInteger(n) && n >= 0 && n <= 6))].sort() : [...defaults.days],
    minuteOfDay: minute(value.minuteOfDay, defaults.minuteOfDay),
    quietStart: minute(value.quietStart, defaults.quietStart), quietEnd: minute(value.quietEnd, defaults.quietEnd),
    pausedUntil: date(value.pausedUntil), snoozedUntil: date(value.snoozedUntil),
    completedDate: typeof value.completedDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.completedDate) ? value.completedDate : null,
  };
}

export function isQuiet(minute: number, prefs: ReminderPreferences): boolean {
  if (prefs.quietStart === prefs.quietEnd) return false;
  return prefs.quietStart < prefs.quietEnd
    ? minute >= prefs.quietStart && minute < prefs.quietEnd
    : minute >= prefs.quietStart || minute < prefs.quietEnd;
}

export function effectiveMinute(prefs: ReminderPreferences): number {
  return isQuiet(prefs.minuteOfDay, prefs) ? prefs.quietEnd : prefs.minuteOfDay;
}

function atLocalMinute(day: Date, minute: number): Date {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(minute / 60), minute % 60, 0, 0);
}

export function snoozeDate(now: Date, prefs: ReminderPreferences): Date {
  const result = new Date(now.getTime() + 60 * 60_000);
  if (!isQuiet(result.getHours() * 60 + result.getMinutes(), prefs)) return result;
  const end = atLocalMinute(result, prefs.quietEnd);
  if (end <= result) end.setDate(end.getDate() + 1);
  return end;
}

export function buildReminderPlan(raw: ReminderPreferences, now: Date = new Date()): PlannedReminder[] {
  const prefs = validPreferences(raw);
  if (!prefs.enabled || prefs.days.length === 0) return [];
  const start = Math.max(now.getTime(), prefs.pausedUntil ? Date.parse(prefs.pausedUntil) : 0);
  const byDay = new Map<string, PlannedReminder>();
  for (let offset = 0; offset < HORIZON_DAYS; offset++) {
    // Construct local dates, rather than adding 24h: preserve the chosen wall time across DST.
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, 12);
    if (!prefs.days.includes(day.getDay())) continue;
    const date = atLocalMinute(day, effectiveMinute(prefs));
    const key = localDateKey(date);
    // A spring-forward gap can normalize into quiet hours. Skip rather than wake the user.
    if (date.getTime() <= start || key === prefs.completedDate || isQuiet(date.getHours() * 60 + date.getMinutes(), prefs)) continue;
    byDay.set(key, { id: `${REMINDER_PREFIX}${key}`, date, kind: 'routine' });
  }
  if (prefs.snoozedUntil) {
    const date = new Date(prefs.snoozedUntil);
    const key = localDateKey(date);
    if (date.getTime() > start && key !== prefs.completedDate && !isQuiet(date.getHours() * 60 + date.getMinutes(), prefs)) {
      byDay.set(key, { id: `${REMINDER_PREFIX}${key}`, date, kind: 'snooze' });
    }
  }
  return [...byDay.values()].sort((a, b) => a.date.getTime() - b.date.getTime()).slice(0, HORIZON_DAYS);
}

export function displayTime(minute: number): string {
  return `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
}
