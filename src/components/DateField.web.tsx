import { Pressable, StyleSheet, Text, View } from 'react-native';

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
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <input
        type="date"
        value={value}
        min={minimum}
        max={maximum}
        aria-label={label}
        onChange={(event) => {
          if (event.target.value) onChange(event.target.value);
        }}
        style={{
          backgroundColor: theme.card,
          border: `1px solid ${theme.line}`,
          borderRadius: 12,
          padding: '12px 14px',
          fontSize: 17,
          color: theme.ink,
          fontFamily: 'inherit',
        }}
      />
      <Text style={styles.hint}>{formatFullDate(value)}</Text>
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
  hint: {
    color: theme.muted,
    fontSize: 13,
  },
});
