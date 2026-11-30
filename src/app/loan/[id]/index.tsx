import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { todayISO } from '@/domain/dates';
import {
  earlyStrategyLabel,
  formatDaysUntil,
  formatFullDate,
  formatInMonth,
  formatMoney,
  formatMonths,
  formatPercent,
  formatShortDate,
  paymentKindLabel,
  plural,
} from '@/domain/format';
import { buildSchedule, isUpcoming } from '@/domain/schedule';
import type { ScheduleEntry } from '@/domain/types';
import { useLoans } from '@/loans-context';
import { theme } from '@/theme';

function paramId(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function reminderText(days: number | null, onDay: boolean): string {
  const parts: string[] = [];
  if (days) parts.push(`за ${days} ${plural(days, 'день', 'дня', 'дней')}`);
  if (onDay) parts.push('в день платежа');
  if (parts.length === 0) return 'Напоминания выключены';
  return `Напоминание ${parts.join(' и ')}, в 10:00`;
}

export default function LoanDetailScreen() {
  const insets = useSafeAreaInsets();
  const { id: rawId } = useLocalSearchParams<{ id: string }>();
  const id = paramId(rawId);
  const { loans, ready, deleteEarlyRepayment } = useLoans();
  const loan = loans.find((item) => item.id === id);
  const today = todayISO();
  const forecast = useMemo(() => (loan ? buildSchedule(loan, today) : null), [loan, today]);
  const [mode, setMode] = useState<'upcoming' | 'history'>('upcoming');

  if (!ready || !loan || !forecast) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: 'Кредит' }} />
        <Text style={styles.missing}>{ready ? 'Кредит не найден' : 'Загрузка…'}</Text>
      </View>
    );
  }

  const rows =
    mode === 'upcoming'
      ? forecast.entries.filter((entry) => isUpcoming(entry, today))
      : forecast.entries.filter((entry) => !isUpcoming(entry, today)).reverse();

  const confirmDeleteEarly = (repaymentId: string, amount: number) => {
    Alert.alert('Удалить досрочное погашение?', `Сумма ${formatMoney(amount)} пропадёт из графика.`, [
      { text: 'Оставить', style: 'cancel' },
      {
        text: 'Удалить',
        style: 'destructive',
        onPress: () => {
          void deleteEarlyRepayment(loan.id, repaymentId);
        },
      },
    ]);
  };

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          title: loan.name,
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              hitSlop={12}
              onPress={() => router.push({ pathname: '/loan/[id]/edit', params: { id: loan.id } })}
            >
              <Text style={styles.link}>Изменить</Text>
            </Pressable>
          ),
        }}
      />
      <FlatList
      data={rows}
      keyExtractor={(item) => item.id}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 28 }]}
      ListHeaderComponent={
        <View style={styles.header}>
          <Text style={styles.kicker}>
            {paymentKindLabel(loan.paymentKind)} · {formatPercent(loan.annualRatePercent)} · день {loan.paymentDay}
          </Text>
          <Text style={styles.label}>Остаток</Text>
          <Text style={styles.balance}>{formatMoney(forecast.balance)}</Text>
          <Text style={styles.time}>
            {forecast.closed
              ? `Закрыт ${forecast.payoffDate ? formatInMonth(forecast.payoffDate) : ''}`.trim()
              : `Осталось ${formatMonths(forecast.monthsLeft)}`}
          </Text>
          {forecast.payoffDate && !forecast.closed ? (
            <Text style={styles.meta}>Закрытие {formatInMonth(forecast.payoffDate)}</Text>
          ) : null}
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${Math.round(forecast.progress * 100)}%` }]} />
          </View>
          <Text style={styles.meta}>
            Выплачено {formatMoney(loan.principal - forecast.balance)} из {formatMoney(loan.principal)}
          </Text>

          {forecast.nextPayment ? (
            <View style={styles.panel}>
              <Text style={styles.panelLabel}>Следующий платёж</Text>
              <Text style={styles.panelValue}>{formatMoney(forecast.nextPayment.amount)}</Text>
              <Text style={styles.panelMeta}>
                {formatFullDate(forecast.nextPayment.date)} · {formatDaysUntil(today, forecast.nextPayment.date)}
              </Text>
              <Text style={styles.panelMeta}>
                проценты {formatMoney(forecast.nextPayment.interest)} · долг {formatMoney(forecast.nextPayment.principalPart)}
              </Text>
            </View>
          ) : null}

          <Text style={styles.meta}>Переплата по графику {formatMoney(forecast.overpayment)}</Text>
          <Text style={styles.meta}>{reminderText(loan.remindDaysBefore, loan.remindOnPaymentDay)}</Text>

          <Pressable
            accessibilityRole="button"
            style={styles.earlyButton}
            onPress={() => router.push({ pathname: '/loan/[id]/early', params: { id: loan.id } })}
          >
            <Text style={styles.earlyLabel}>Досрочное погашение</Text>
          </Pressable>

          {loan.earlyRepayments.length > 0 ? (
            <View style={styles.earlyList}>
              {[...loan.earlyRepayments]
                .sort((a, b) => (a.date < b.date ? -1 : 1))
                .map((item) => {
                  const applied = forecast.entries.some((entry) => entry.id === `early-${item.id}`);
                  return (
                    <View key={item.id} style={styles.earlyItem}>
                      <View style={styles.earlyText}>
                        <Text style={styles.earlyTitle}>
                          {formatShortDate(item.date)} · {formatMoney(item.amount)}
                        </Text>
                        <Text style={styles.meta}>
                          {earlyStrategyLabel(item.strategy)}
                          {applied ? '' : ' · в график не вошло'}
                        </Text>
                      </View>
                      <Pressable accessibilityRole="button" hitSlop={8} onPress={() => confirmDeleteEarly(item.id, item.amount)}>
                        <Text style={styles.delete}>Удалить</Text>
                      </Pressable>
                    </View>
                  );
                })}
            </View>
          ) : null}

          <View style={styles.toggle}>
            <Pressable
              accessibilityRole="button"
              onPress={() => setMode('upcoming')}
              style={[styles.toggleItem, mode === 'upcoming' && styles.toggleOn]}
            >
              <Text style={[styles.toggleText, mode === 'upcoming' && styles.toggleTextOn]}>Предстоящие</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => setMode('history')}
              style={[styles.toggleItem, mode === 'history' && styles.toggleOn]}
            >
              <Text style={[styles.toggleText, mode === 'history' && styles.toggleTextOn]}>История</Text>
            </Pressable>
          </View>
          <Text style={styles.note}>Прошедшие платежи считаются внесёнными по графику.</Text>
        </View>
      }
      ListEmptyComponent={<Text style={styles.missing}>{mode === 'history' ? 'Пока нет прошедших платежей' : 'Платежей больше нет'}</Text>}
      renderItem={({ item }) => <ScheduleRow entry={item} today={today} />}
      />
    </View>
  );
}

function ScheduleRow({ entry, today }: { entry: ScheduleEntry; today: string }) {
  return (
    <View style={styles.row}>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>
          {formatShortDate(entry.date)}
          {entry.date === today ? ' · сегодня' : ''}
        </Text>
        <Text style={styles.meta}>
          {entry.type === 'correction' ? 'Остаток по выписке банка' : entry.type === 'early'
            ? `Досрочно · ${entry.strategy === 'reduce_term' ? 'короче срок' : 'меньше платёж'}`
            : `проценты ${formatMoney(entry.interest)} · долг ${formatMoney(entry.principalPart)}`}
        </Text>
        <Text style={styles.meta}>остаток {formatMoney(entry.balanceAfter)}</Text>
      </View>
      <Text style={styles.rowAmount}>{formatMoney(entry.amount)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    padding: 20,
    gap: 10,
  },
  header: {
    gap: 8,
    marginBottom: 8,
  },
  link: {
    color: theme.accent,
    fontSize: 17,
    fontWeight: '600',
  },
  kicker: {
    color: theme.muted,
    fontSize: 14,
  },
  label: {
    color: theme.muted,
    fontSize: 13,
    fontWeight: '600',
    marginTop: 8,
  },
  balance: {
    color: theme.ink,
    fontSize: 34,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  time: {
    color: theme.ink,
    fontSize: 18,
    fontWeight: '600',
  },
  meta: {
    color: theme.muted,
    fontSize: 14,
    lineHeight: 19,
  },
  track: {
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.line,
    overflow: 'hidden',
    marginTop: 4,
  },
  fill: {
    height: 6,
    backgroundColor: theme.accent,
  },
  panel: {
    marginTop: 8,
    backgroundColor: theme.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.line,
    padding: 14,
    gap: 4,
  },
  panelLabel: {
    color: theme.muted,
    fontSize: 13,
    fontWeight: '600',
  },
  panelValue: {
    color: theme.ink,
    fontSize: 24,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  panelMeta: {
    color: theme.ink,
    fontSize: 14,
    lineHeight: 19,
  },
  earlyButton: {
    marginTop: 8,
    backgroundColor: theme.accent,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  earlyLabel: {
    color: theme.white,
    fontSize: 16,
    fontWeight: '600',
  },
  earlyList: {
    gap: 8,
  },
  earlyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: theme.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.line,
    padding: 12,
  },
  earlyText: {
    flex: 1,
    gap: 2,
  },
  earlyTitle: {
    color: theme.ink,
    fontSize: 15,
    fontWeight: '600',
  },
  delete: {
    color: theme.danger,
    fontSize: 14,
    fontWeight: '600',
  },
  toggle: {
    flexDirection: 'row',
    backgroundColor: '#E7E1D7',
    borderRadius: 12,
    padding: 3,
    marginTop: 8,
  },
  toggleItem: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: 'center',
  },
  toggleOn: {
    backgroundColor: theme.card,
  },
  toggleText: {
    color: theme.muted,
    fontSize: 14,
    fontWeight: '600',
  },
  toggleTextOn: {
    color: theme.ink,
  },
  note: {
    color: theme.muted,
    fontSize: 13,
    lineHeight: 18,
  },
  missing: {
    color: theme.muted,
    fontSize: 15,
    paddingVertical: 12,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: theme.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.line,
    padding: 12,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    color: theme.ink,
    fontSize: 15,
    fontWeight: '600',
  },
  rowAmount: {
    color: theme.ink,
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
