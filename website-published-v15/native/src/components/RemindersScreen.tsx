import React, { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import type { ReminderStatus } from '../reminders/service';
import { defaultPreferences, displayTime, effectiveMinute, type ReminderPreferences } from '../reminders/planner';
import { Button, Chip } from './controls';
import { theme as t } from './theme';

export function RemindersScreen({ status, busy, onChange, onSnooze, onDone }: {
  status: ReminderStatus | null; busy: boolean;
  onChange: (patch: Partial<ReminderPreferences>, ask?: boolean) => void; onSnooze: () => void; onDone: () => void;
}) {
  const prefs = status?.preferences ?? defaultPreferences;
  const [picker, setPicker] = useState<'minuteOfDay' | 'quietStart' | 'quietEnd' | null>(null);
  const pickerDate = new Date(); pickerDate.setHours(Math.floor(prefs[picker ?? 'minuteOfDay'] / 60), prefs[picker ?? 'minuteOfDay'] % 60, 0, 0);
  return <ScrollView contentContainerStyle={s.page}>
    <Text style={s.kicker}>A LITTLE FOLLOW-THROUGH</Text><Text style={s.title}>Your moments.\nA gentle nudge.</Text>
    <Text style={s.description}>You already have something worth sharing. Choose when you want a little encouragement.</Text>
    <View style={s.panel}><View style={s.switchRow}><View style={{ flex: 1 }}><Text style={s.label}>Creative reminders</Text><Text style={s.small}>Silent · no badge count · your schedule</Text></View>
      <Switch accessibilityLabel="Enable creative reminders" value={prefs.enabled} disabled={busy} onValueChange={enabled => onChange({ enabled }, enabled)} trackColor={{ false: t.line, true: t.lime }} thumbColor={prefs.enabled ? t.bg : t.muted} />
    </View></View>
    <Text style={s.label}>Your rhythm</Text><View style={s.row}><Chip label="3 times a week" active={JSON.stringify(prefs.days) === '[1,3,5]'} onPress={() => onChange({ days: [1,3,5] })} /><Chip label="Daily" active={prefs.days.length === 7} onPress={() => onChange({ days: [0,1,2,3,4,5,6] })} /></View>
    <View style={s.row}>{['S','M','T','W','T','F','S'].map((name, index) => <Pressable accessibilityRole="button" key={index} accessibilityLabel={['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][index]} accessibilityState={{ selected: prefs.days.includes(index) }} onPress={() => {
      if (prefs.days.length === 1 && prefs.days.includes(index)) return;
      onChange({ days: prefs.days.includes(index) ? prefs.days.filter(day => day !== index) : [...prefs.days, index].sort() });
    }} style={[s.day, prefs.days.includes(index) && { backgroundColor: t.lime }]}><Text style={{ color: prefs.days.includes(index) ? t.bg : t.text }}>{name}</Text></Pressable>)}</View>
    <View style={s.panel}>{(['minuteOfDay','quietStart','quietEnd'] as const).map(field => <Pressable accessibilityRole="button" key={field} onPress={() => setPicker(picker === field ? null : field)} style={s.timeRow}><Text style={s.label}>{field === 'minuteOfDay' ? 'Nudge me at' : field === 'quietStart' ? 'Quiet hours begin' : 'Quiet hours end'}</Text><Text style={s.time}>{displayTime(prefs[field])}</Text></Pressable>)}
      {picker && <DateTimePicker value={pickerDate} mode="time" display="spinner" themeVariant="dark" onChange={(_, value) => value && onChange({ [picker]: value.getHours() * 60 + value.getMinutes() })} />}
    </View>
    {effectiveMinute(prefs) !== prefs.minuteOfDay && <Text style={s.small}>Your selected time is quiet. Your reminder will wait until {displayTime(effectiveMinute(prefs))}.</Text>}
    {status?.permission === 'blocked' && <Button secondary onPress={() => void Linking.openSettings()}>Open notification settings</Button>}
    <Text accessibilityLiveRegion="polite" style={s.small}>{!prefs.enabled ? 'Reminders are off. Turn them on whenever you want.' : prefs.pausedUntil && Date.parse(prefs.pausedUntil) > Date.now() ? `Paused until ${new Date(prefs.pausedUntil).toLocaleDateString()}.` : status?.nextDate ? `Next nudge: ${new Date(status.nextDate).toLocaleString(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' })}.` : 'No reminder is currently scheduled.'}</Text>
    <View style={s.row}><Chip label="Done for today" onPress={onDone} /><Chip label="In an hour" onPress={onSnooze} /></View>
    <Button secondary disabled={busy || !prefs.enabled} onPress={() => { const date = new Date(); date.setDate(date.getDate() + 7); onChange({ pausedUntil: prefs.pausedUntil ? null : date.toISOString() }); }}>{prefs.pausedUntil ? 'Resume reminders' : 'Pause for a week'}</Button>
    <Text style={s.small}>One routine reminder per chosen day. No missed-day guilt. Saving a draft also clears today’s reminder.</Text>
  </ScrollView>;
}

const s = StyleSheet.create({
  page: { padding: 22, gap: 19, paddingBottom: 36 }, kicker: { color: t.lime, fontSize: 10, letterSpacing: 1.6 },
  title: { color: t.text, fontFamily: 'Inter_700Bold', fontSize: 32, lineHeight: 35, letterSpacing: -1.2 },
  description: { color: t.muted, fontSize: 14, lineHeight: 22 }, panel: { backgroundColor: t.panel, padding: 17, borderRadius: 22, gap: 10 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 15 }, label: { color: t.text, fontSize: 13, fontFamily: 'Inter_700Bold' },
  small: { color: t.muted, fontSize: 12, lineHeight: 19, marginTop: 4 }, row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  day: { minWidth: 36, minHeight: 44, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: t.elevated },
  timeRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, time: { color: t.lime, fontSize: 16 },
});
