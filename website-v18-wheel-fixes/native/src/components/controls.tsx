import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Slider from '@react-native-community/slider';
import { theme as t } from './theme';

export function Button({ children, onPress, secondary = false, disabled = false, icon }: {
  children: string; onPress: () => void; secondary?: boolean; disabled?: boolean; icon?: React.ComponentProps<typeof Ionicons>['name'];
}) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.button, secondary && styles.secondary, pressed && { transform: [{ scale: 0.97 }] }, disabled && { opacity: 0.4 }]}>
    {icon && <Ionicons name={icon} color={secondary ? t.text : t.bg} size={20} />}
    <Text style={[styles.buttonText, secondary && { color: t.text }]}>{children}</Text>
  </Pressable>;
}

export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ selected: !!active }} onPress={onPress} style={[styles.chip, active && { backgroundColor: t.lime, borderColor: t.lime }]}>
    <Text style={[styles.chipText, active && { color: t.bg }]}>{label}</Text>
  </Pressable>;
}

export function Control({ label, value, min, max, step = 1, onChange }: {
  label: string; value: number; min: number; max: number; step?: number; onChange: (n: number) => void;
}) {
  return <View style={styles.control}><Text style={styles.label}>{label}</Text>
    <Slider accessibilityLabel={label} minimumValue={min} maximumValue={max} value={value} step={step}
      onValueChange={onChange} minimumTrackTintColor={t.lime} maximumTrackTintColor={t.line} thumbTintColor={t.lime} style={{ flex: 1 }} />
    <Text style={styles.value}>{Math.round(value * (step < 1 ? 100 : 1))}{step < 1 ? '%' : ''}</Text>
  </View>;
}

const styles = StyleSheet.create({
  button: { minHeight: 52, borderRadius: 18, backgroundColor: t.lime, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  secondary: { backgroundColor: t.elevated, borderWidth: 1, borderColor: t.line },
  buttonText: { color: t.bg, fontFamily: 'Inter_700Bold', fontSize: 14 },
  chip: { minHeight: 44, borderRadius: 15, borderColor: t.line, borderWidth: 1, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  chipText: { color: t.text, fontFamily: 'Inter_400Regular', fontSize: 12 },
  control: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46 },
  label: { color: t.muted, width: 82, fontSize: 12 }, value: { color: t.text, width: 40, fontSize: 11, textAlign: 'right' },
});
