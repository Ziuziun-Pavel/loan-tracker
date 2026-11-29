import { Pressable, StyleSheet, Text, View } from 'react-native';

import { todayISO } from '@/domain/dates';
import { formatDaysUntil, formatMoney, formatMonths, formatShortDate } from '@/domain/format';
import type { Loan, LoanForecast } from '@/domain/types';
import { theme } from '@/theme';

interface LoanCardProps {
  loan: Loan;
  forecast: LoanForecast;
  onPress: () => void;
}

export function LoanCard({ loan, forecast, onPress }: LoanCardProps) {
  const today = todayISO();
  const progress = Math.round(forecast.progress * 100);

  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.top}>
        <Text style={styles.name}>{loan.name}</Text>
        <Text style={styles.balance}>{formatMoney(forecast.balance)}</Text>
      </View>
      <Text style={styles.meta}>
        {forecast.closed ? 'Закрыт' : `Осталось ${formatMonths(forecast.monthsLeft)}`}
      </Text>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${progress}%` }]} />
      </View>
      {forecast.nextPayment ? (
        <Text style={styles.next}>
          {formatShortDate(forecast.nextPayment.date)} · {formatMoney(forecast.nextPayment.amount)} ·{' '}
          {formatDaysUntil(today, forecast.nextPayment.date)}
        </Text>
      ) : (
        <Text style={styles.next}>Платежей больше нет</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.line,
    padding: 16,
    gap: 8,
  },
  pressed: {
    opacity: 0.92,
  },
  top: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: 12,
  },
  name: {
    color: theme.ink,
    fontSize: 17,
    fontWeight: '600',
    flexShrink: 1,
  },
  balance: {
    color: theme.ink,
    fontSize: 20,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  meta: {
    color: theme.muted,
    fontSize: 14,
  },
  track: {
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.line,
    overflow: 'hidden',
  },
  fill: {
    height: 6,
    backgroundColor: theme.accent,
  },
  next: {
    color: theme.ink,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
});
