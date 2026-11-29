import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';

import { parseISODate, toISODate } from '@/domain/dates';
import { formatFullDate } from '@/domain/format';
import { theme } from '@/theme';

interface DateFieldProps {
  label: string;
  value: string;
  onChange: (iso: string) => void;
  minimum?: string;
  maximum?: string;
}

export function DateField({ label, value, onChange, minimum, maximum }: DateFieldProps) {
  const [open, setOpen] = useState(false);

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <Pressable accessibilityRole="button" onPress={() => setOpen((current) => !current)} style={styles.button}>
        <Text style={styles.value}>{formatFullDate(value)}</Text>
      </Pressable>
      {open ? (
        <DateTimePicker
          value={parseISODate(value)}
          mode="date"
          display={Platform.OS === 'ios' ? 'inline' : 'default'}
          locale="ru-RU"
          minimumDate={minimum ? parseISODate(minimum) : undefined}
          maximumDate={maximum ? parseISODate(maximum) : undefined}
          themeVariant="light"
          onChange={(_event, date) => {
            if (Platform.OS !== 'ios') setOpen(false);
            if (date) onChange(toISODate(date));
          }}
        />
      ) : null}
      {open && Platform.OS === 'ios' ? (
        <Pressable accessibilityRole="button" onPress={() => setOpen(false)}>
          <Text style={styles.done}>Готово</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 6,
  },
  label: {
    color: theme.muted,
    fontSize: 13,
    fontWeight: '600',
  },
  button: {
    backgroundColor: theme.card,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  value: {
    color: theme.ink,
    fontSize: 17,
  },
  done: {
    color: theme.accent,
    fontSize: 16,
    fontWeight: '600',
    alignSelf: 'flex-end',
  },
});
