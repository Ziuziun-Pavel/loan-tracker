import { StyleSheet, Text, TextInput, View } from 'react-native';

import { theme } from '@/theme';

interface FieldProps {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'decimal-pad' | 'number-pad';
  error?: string;
}

export function Field({ label, value, onChangeText, placeholder, keyboardType = 'default', error }: FieldProps) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#A39C93"
        keyboardType={keyboardType}
        style={[styles.input, error ? styles.inputError : null]}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 6,
    flex: 1,
  },
  label: {
    color: theme.muted,
    fontSize: 13,
    fontWeight: '600',
  },
  input: {
    backgroundColor: theme.card,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 17,
    color: theme.ink,
    fontVariant: ['tabular-nums'],
  },
  inputError: {
    borderColor: theme.danger,
  },
  error: {
    color: theme.danger,
    fontSize: 13,
  },
});
