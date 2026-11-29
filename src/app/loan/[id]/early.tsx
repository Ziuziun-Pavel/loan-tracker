import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Choice } from '@/components/Choice';
import { DateField } from '@/components/DateField';
import { Field } from '@/components/Field';
import { PrimaryButton } from '@/components/PrimaryButton';
import { todayISO } from '@/domain/dates';
import { formatMoney, formatMonths, parseDecimal } from '@/domain/format';
import { buildSchedule } from '@/domain/schedule';
import type { EarlyStrategy } from '@/domain/types';
import { createId } from '@/id';
import { useLoans } from '@/loans-context';
import { theme } from '@/theme';

function paramId(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default function EarlyRepaymentScreen() {
  const insets = useSafeAreaInsets();
  const { id: rawId } = useLocalSearchParams<{ id: string }>();
  const id = paramId(rawId);
  const { loans, ready, addEarlyRepayment } = useLoans();
  const loan = loans.find((item) => item.id === id);
  const today = todayISO();
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today);
  const [strategy, setStrategy] = useState<EarlyStrategy>('reduce_payment');
  const [error, setError] = useState<string | null>(null);

  const parsedAmount = parseDecimal(amount);
  const current = useMemo(() => (loan ? buildSchedule(loan, today) : null), [loan, today]);
  const preview = useMemo(() => {
    if (!loan || parsedAmount == null || parsedAmount <= 0) return null;
    return buildSchedule(
      {
        ...loan,
        earlyRepayments: [
          ...loan.earlyRepayments,
          { id: 'preview', date, amount: parsedAmount, strategy },
        ],
      },
      today,
    );
  }, [date, loan, parsedAmount, strategy, today]);

  if (!ready || !loan || !current) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: 'Досрочное' }} />
        <Text style={styles.muted}>{ready ? 'Кредит не найден' : 'Загрузка…'}</Text>
      </View>
    );
  }

  const applied = preview?.entries.some((entry) => entry.id === 'early-preview') ?? false;
  const paymentAfter = preview?.entries.find((entry) => entry.type === 'installment' && entry.date > date);
  const paymentBefore = current.entries.find((entry) => entry.type === 'installment' && entry.date > date);
  const savedInterest = current.overpayment - (preview?.overpayment ?? current.overpayment);

  const save = () => {
    if (parsedAmount == null || parsedAmount <= 0) {
      setError('Сумма должна быть больше нуля');
      return;
    }
    if (date < loan.startDate) {
      setError('Дата не может быть раньше выдачи кредита');
      return;
    }
    if (!applied) {
      setError('К этой дате кредит уже закрыт. Выберите более ранний день');
      return;
    }
    setError(null);
    void addEarlyRepayment(loan.id, { id: createId(), date, amount: parsedAmount, strategy }).then(() => router.back());
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ title: 'Досрочное' }} />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 28 }]}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.lead}>Остаток сейчас {formatMoney(current.balance)}</Text>
        <Field
          label="Сумма"
          value={amount}
          onChangeText={setAmount}
          placeholder="100000"
          keyboardType="decimal-pad"
          error={error ?? undefined}
        />
        <DateField label="Дата" value={date} onChange={setDate} minimum={loan.startDate} />
        <Choice
          label="Уменьшить платёж"
          description="Срок договора останется прежним, ежемесячный платёж станет меньше"
          selected={strategy === 'reduce_payment'}
          onPress={() => setStrategy('reduce_payment')}
        />
        <Choice
          label="Уменьшить срок"
          description="Ежемесячный платёж останется прежним, кредит закроется раньше"
          selected={strategy === 'reduce_term'}
          onPress={() => setStrategy('reduce_term')}
        />

        {preview && applied ? (
          <View style={styles.preview}>
            <Text style={styles.previewTitle}>После этого погашения</Text>
            <Text style={styles.line}>Осталось {formatMonths(preview.monthsLeft)}</Text>
            {paymentAfter ? (
              <Text style={styles.line}>
                Следующий после этой даты платёж {formatMoney(paymentAfter.amount)}
                {paymentBefore && Math.round(paymentBefore.amount * 100) !== Math.round(paymentAfter.amount * 100)
                  ? ` вместо ${formatMoney(paymentBefore.amount)}`
                  : ''}
              </Text>
            ) : (
              <Text style={styles.line}>Кредит закроется этим погашением</Text>
            )}
            {savedInterest > 1 ? <Text style={styles.line}>Переплата меньше на {formatMoney(savedInterest)}</Text> : null}
          </View>
        ) : null}

        <PrimaryButton label="Записать" onPress={save} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    padding: 20,
    gap: 14,
  },
  lead: {
    color: theme.ink,
    fontSize: 16,
    fontVariant: ['tabular-nums'],
  },
  muted: {
    color: theme.muted,
    fontSize: 15,
  },
  preview: {
    backgroundColor: theme.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.line,
    padding: 14,
    gap: 6,
  },
  previewTitle: {
    color: theme.ink,
    fontSize: 15,
    fontWeight: '700',
  },
  line: {
    color: theme.ink,
    fontSize: 15,
    lineHeight: 21,
    fontVariant: ['tabular-nums'],
  },
});
