import { Pressable, StyleSheet, Text } from 'react-native';

import { theme } from '@/theme';

interface ChoiceProps {
  label: string;
  description: string;
  selected: boolean;
  onPress: () => void;
}

export function Choice({ label, description, selected, onPress }: ChoiceProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.choice, selected && styles.selected]}
    >
      <Text style={[styles.label, selected && styles.selectedLabel]}>{label}</Text>
      <Text style={styles.description}>{description}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  choice: {
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: theme.card,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 4,
  },
  selected: {
    borderColor: theme.accent,
    backgroundColor: theme.accentSoft,
  },
  label: {
    color: theme.ink,
    fontSize: 16,
    fontWeight: '600',
  },
  selectedLabel: {
    color: theme.accent,
  },
  description: {
    color: theme.muted,
    fontSize: 14,
    lineHeight: 19,
  },
});
