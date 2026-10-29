import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildReminderPlan, defaultPreferences, displayTime, effectiveMinute, isQuiet, localDateKey, snoozeDate, validPreferences } from '../src/reminders/planner.ts';

const enabled = () => ({ ...defaultPreferences, enabled: true, days: [1, 3, 5] });

test('reminders start off; disabled and empty schedules have no pending notifications', () => {
  assert.deepEqual(buildReminderPlan(defaultPreferences), []);
  assert.deepEqual(buildReminderPlan({ ...enabled(), days: [] }), []);
});

test('default rhythm is three selected weekdays with at most one reminder per local day', () => {
  const plan = buildReminderPlan(enabled(), new Date(2026, 9, 25, 10));
  assert.equal(plan.length, 24);
  assert.equal(new Set(plan.map(p => localDateKey(p.date))).size, plan.length);
  for (const item of plan) {
    assert.ok([1, 3, 5].includes(item.date.getDay()));
    assert.equal(item.date.getHours(), 18);
    assert.equal(item.date.getMinutes(), 0);
  }
});

test('quiet hours work across midnight and in the daytime', () => {
  const prefs = enabled();
  assert.equal(isQuiet(21 * 60, prefs), true);
  assert.equal(isQuiet(8 * 60 + 59, prefs), true);
  assert.equal(isQuiet(9 * 60, prefs), false);
  assert.equal(isQuiet(20 * 60 + 59, prefs), false);
  assert.equal(isQuiet(13 * 60, { ...prefs, quietStart: 12 * 60, quietEnd: 14 * 60 }), true);
  assert.equal(isQuiet(13 * 60, { ...prefs, quietStart: 12 * 60, quietEnd: 12 * 60 }), false);
});

test('a reminder selected during quiet hours moves to the end of quiet hours', () => {
  const prefs = { ...enabled(), minuteOfDay: 23 * 60 };
  assert.equal(effectiveMinute(prefs), 9 * 60);
  const plan = buildReminderPlan(prefs, new Date(2026, 9, 25, 10));
  assert.ok(plan.every(p => p.date.getHours() === 9));
});

test('done for today removes today, without disabling the next scheduled day', () => {
  const prefs = { ...enabled(), completedDate: '2026-10-26' };
  const plan = buildReminderPlan(prefs, new Date(2026, 9, 26, 10));
  assert.equal(localDateKey(plan[0].date), '2026-10-28');
  assert.equal(plan.length, 23);
});

test('pause excludes all earlier dates and resume restores the rhythm', () => {
  const now = new Date(2026, 9, 25, 10);
  const pausedUntil = new Date(2026, 10, 1, 10).toISOString();
  const plan = buildReminderPlan({ ...enabled(), pausedUntil }, now);
  assert.ok(plan.every(p => p.date.getTime() > Date.parse(pausedUntil)));
  assert.equal(buildReminderPlan(enabled(), now).length - plan.length, 3);
});

test('snooze crosses into quiet hours and waits until morning', () => {
  const now = new Date(2026, 9, 26, 20, 30);
  const date = snoozeDate(now, enabled());
  assert.equal(localDateKey(date), '2026-10-27');
  assert.equal(date.getHours(), 9);
  assert.equal(date.getMinutes(), 0);
});

test('snooze replaces that day’s routine reminder rather than duplicating it', () => {
  const now = new Date(2026, 9, 26, 10);
  const date = new Date(2026, 9, 26, 11);
  const plan = buildReminderPlan({ ...enabled(), snoozedUntil: date.toISOString() }, now);
  const today = plan.filter(p => localDateKey(p.date) === '2026-10-26');
  assert.equal(today.length, 1);
  assert.equal(today[0].kind, 'snooze');
  assert.equal(today[0].date.getHours(), 11);
});

test('stale snooze cannot revive an opted-out, paused, or completed day', () => {
  const now = new Date(2026, 9, 26, 10);
  const snoozedUntil = new Date(2026, 9, 26, 11).toISOString();
  assert.deepEqual(buildReminderPlan({ ...enabled(), enabled: false, snoozedUntil }, now), []);
  const plan = buildReminderPlan({ ...enabled(), snoozedUntil, completedDate: '2026-10-26' }, now);
  assert.ok(plan.every(p => localDateKey(p.date) !== '2026-10-26'));
});

test('daily plans fit inside iOS pending-notification limits', () => {
  const plan = buildReminderPlan({ ...enabled(), days: [0, 1, 2, 3, 4, 5, 6] }, new Date(2026, 9, 25, 10));
  assert.equal(plan.length, 56);
  assert.ok(plan.length < 64);
});

test('fall daylight-saving transition keeps 18:00 wall time', () => {
  const plan = buildReminderPlan({ ...enabled(), days: [0, 1, 2, 3, 4, 5, 6] }, new Date(2026, 9, 30, 10));
  assert.ok(plan.every(p => p.date.getHours() === 18));
  assert.equal(localDateKey(plan[0].date), '2026-10-30');
  assert.equal(localDateKey(plan[3].date), '2026-11-02');
});

test('invalid persisted preference values cannot create invalid dates', () => {
  const prefs = validPreferences({ enabled: true, days: [-1, 1, 1, 8], minuteOfDay: NaN, quietStart: -1, pausedUntil: 'invalid' });
  assert.deepEqual(prefs.days, [1]);
  assert.equal(prefs.minuteOfDay, 18 * 60);
  assert.equal(prefs.pausedUntil, null);
  assert.equal(displayTime(9 * 60 + 5), '09:05');
});
