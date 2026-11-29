import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Choice } from '@/components/Choice';
import { DateField } from '@/components/DateField';
import { Field } from '@/components/Field';
import { PrimaryButton } from '@/components/PrimaryButton';
import { todayISO } from '@/domain/dates';
import { formatFullDate, formatInMonth, formatMoney, formatMonths, parseDecimal } from '@/domain/format';
import { buildSchedule } from '@/domain/schedule';
import type { Loan, LoanDraft, PaymentKind } from '@/domain/types';
import { theme } from '@/theme';

interface LoanFormProps {
  initial?: Loan;
  submitLabel: string;
  onSubmit: (draft: LoanDraft) => void;
  onDelete?: () => void;
}

interface Errors {
  name?: string;
  principal?: string;
  rate?: string;
  term?: string;
  paymentDay?: string;
  remind?: string;
}

function initialYears(loan?: Loan): string {
  if (!loan) return '';
  const years = Math.floor(loan.termMonths / 12);
  return years ? String(years) : '';
}

function initialMonths(loan?: Loan): string {
  if (!loan) return '';
  return String(loan.termMonths % 12);
}

export function LoanForm({ initial, submitLabel, onSubmit, onDelete }: LoanFormProps) {
  const insets = useSafeAreaInsets();
  const [name, setName] = useState(initial?.name ?? '');
  const [principal, setPrincipal] = useState(initial ? String(initial.principal).replace('.', ',') : '');
  const [rate, setRate] = useState(initial ? String(initial.annualRatePercent).replace('.', ',') : '');
  const [years, setYears] = useState(initialYears(initial));
  const [months, setMonths] = useState(initialMonths(initial));
  const [startDate, setStartDate] = useState(initial?.startDate ?? todayISO());
  const [paymentDay, setPaymentDay] = useState(initial ? String(initial.paymentDay) : '15');
  const [paymentKind, setPaymentKind] = useState<PaymentKind>(initial?.paymentKind ?? 'annuity');
  const [remindEarly, setRemindEarly] = useState(initial ? initial.remindDaysBefore != null : true);
  const [remindDays, setRemindDays] = useState(initial?.remindDaysBefore ? String(initial.remindDaysBefore) : '3');
  const [remindOnPaymentDay, setRemindOnPaymentDay] = useState(initial?.remindOnPaymentDay ?? true);
  const [errors, setErrors] = useState<Errors>({});

  const previewTerms = useMemo(() => {
    const amount = parseDecimal(principal);
    const annualRate = parseDecimal(rate);
    const yearCount = years.trim() === '' ? 0 : parseDecimal(years);
    const monthCount = months.trim() === '' ? 0 : parseDecimal(months);
    const day = parseDecimal(paymentDay);
    if (
      amount == null ||
      annualRate == null ||
      yearCount == null ||
      monthCount == null ||
      day == null ||
      amount <= 0 ||
      yearCount * 12 + monthCount < 1
    ) {
      return null;
    }
    return {
      principal: amount,
      annualRatePercent: annualRate,
      termMonths: Math.round(yearCount) * 12 + Math.round(monthCount),
      startDate,
      paymentDay: Math.round(day),
      paymentKind,
      earlyRepayments: initial?.earlyRepayments ?? [],
    };
  }, [initial?.earlyRepayments, months, paymentDay, paymentKind, principal, rate, startDate, years]);

  const preview = useMemo(
    () => (previewTerms ? buildSchedule(previewTerms, todayISO()) : null),
    [previewTerms],
  );

  const submit = () => {
    const nextErrors: Errors = {};
    const trimmedName = name.trim();
    const amount = parseDecimal(principal);
    const annualRate = parseDecimal(rate);
    const yearCount = years.trim() === '' ? 0 : parseDecimal(years);
    const monthCount = months.trim() === '' ? 0 : parseDecimal(months);
    const day = parseDecimal(paymentDay);
    const days = parseDecimal(remindDays);
    const termMonths =
      yearCount != null && monthCount != null ? Math.round(yearCount) * 12 + Math.round(monthCount) : 0;

    if (!trimmedName) nextErrors.name = 'Укажите название';
    if (amount == null || amount <= 0) nextErrors.principal = 'Сумма должна быть больше нуля';
    else if (amount > 1_000_000_000_000) nextErrors.principal = 'Слишком большая сумма';
    if (annualRate == null || annualRate < 0 || annualRate > 100) nextErrors.rate = 'Ставка от 0 до 100';
    if (
      yearCount == null ||
      monthCount == null ||
      termMonths < 1 ||
      termMonths > 600 ||
      Math.round(yearCount) !== yearCount ||
      Math.round(monthCount) !== monthCount
    ) {
      nextErrors.term = 'Срок от 1 месяца до 50 лет, целые числа';
    }
    if (day == null || day < 1 || day > 31 || Math.round(day) !== day) nextErrors.paymentDay = 'День от 1 до 31';
    if (remindEarly && (days == null || days < 1 || days > 30 || Math.round(days) !== days)) {
      nextErrors.remind = 'От 1 до 30 дней';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || amount == null || annualRate == null || day == null) return;

    const draft: LoanDraft = {
      name: trimmedName,
      principal: Math.round(amount * 100) / 100,
      annualRatePercent: Math.round(annualRate * 100) / 100,
      termMonths,
      startDate,
      paymentDay: day,
      paymentKind,
      remindDaysBefore: remindEarly && days != null ? days : null,
      remindOnPaymentDay,
    };
    onSubmit(draft);
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 28 }]}
        keyboardShouldPersistTaps="handled"
      >
        <Field label="Название" value={name} onChangeText={setName} placeholder="Квартира" error={errors.name} />
        <Field
          label="Сумма кредита"
          value={principal}
          onChangeText={setPrincipal}
          placeholder="4500000"
          keyboardType="decimal-pad"
          error={errors.principal}
        />
        <View style={styles.row}>
          <Field
            label="Ставка, % годовых"
            value={rate}
            onChangeText={setRate}
            placeholder="16,9"
            keyboardType="decimal-pad"
            error={errors.rate}
          />
          <Field
            label="День платежа"
            value={paymentDay}
            onChangeText={setPaymentDay}
            placeholder="15"
            keyboardType="number-pad"
            error={errors.paymentDay}
          />
        </View>
        <View style={styles.row}>
          <Field label="Срок, лет" value={years} onChangeText={setYears} placeholder="15" keyboardType="number-pad" />
          <Field label="и месяцев" value={months} onChangeText={setMonths} placeholder="0" keyboardType="number-pad" />
        </View>
        {errors.term ? <Text style={styles.error}>{errors.term}</Text> : null}
        <DateField label="Дата выдачи" value={startDate} onChange={setStartDate} />
        <Text style={styles.hint}>
          Первый платёж — в ближайший день платежа после даты выдачи. Если кредит выдан 10 января, а день платежа 15,
          первый платёж 15 января. Если выдан 20 января — 15 февраля.
        </Text>

        <Text style={styles.section}>Тип платежа</Text>
        <Choice
          label="Аннуитет"
          description="Одинаковый платёж каждый месяц"
          selected={paymentKind === 'annuity'}
          onPress={() => setPaymentKind('annuity')}
        />
        <Choice
          label="Дифференцированный"
          description="Платёж уменьшается, основной долг гасится равными частями"
          selected={paymentKind === 'differentiated'}
          onPress={() => setPaymentKind('differentiated')}
        />

        <Text style={styles.section}>Напоминания</Text>
        <View style={styles.switchRow}>
          <View style={styles.switchText}>
            <Text style={styles.switchTitle}>Заранее</Text>
            <Text style={styles.hint}>Уведомление в 10:00 за несколько дней</Text>
          </View>
          <Switch
            value={remindEarly}
            onValueChange={setRemindEarly}
            trackColor={{ false: '#D9D3C8', true: theme.accent }}
          />
        </View>
        {remindEarly ? (
          <Field
            label="За сколько дней"
            value={remindDays}
            onChangeText={setRemindDays}
            placeholder="3"
            keyboardType="number-pad"
            error={errors.remind}
          />
        ) : null}
        <View style={styles.switchRow}>
          <View style={styles.switchText}>
            <Text style={styles.switchTitle}>В день платежа</Text>
            <Text style={styles.hint}>Уведомление в 10:00 в дату платежа</Text>
          </View>
          <Switch
            value={remindOnPaymentDay}
            onValueChange={setRemindOnPaymentDay}
            trackColor={{ false: '#D9D3C8', true: theme.accent }}
          />
        </View>

        {preview?.nextPayment ? (
          <View style={styles.preview}>
            <Text style={styles.previewTitle}>Как это считается</Text>
            <Text style={styles.previewLine}>Остаток {formatMoney(preview.balance)}</Text>
            <Text style={styles.previewLine}>
              Следующий платёж {formatFullDate(preview.nextPayment.date)} — {formatMoney(preview.nextPayment.amount)}
            </Text>
            <Text style={styles.previewLine}>
              Осталось {formatMonths(preview.monthsLeft)}, закрытие {formatInMonth(preview.payoffDate ?? preview.nextPayment.date)}
            </Text>
            <Text style={styles.previewLine}>Переплата {formatMoney(preview.overpayment)}</Text>
          </View>
        ) : null}

        <Text style={styles.hint}>
          Проценты за месяц считаются как остаток × ставка / 12. Банк может округлять иначе, обычно на несколько рублей.
          Уже прошедшие месяцы считаются оплаченными по графику.
        </Text>

        <PrimaryButton label={submitLabel} onPress={submit} />
        {onDelete ? (
          <Pressable accessibilityRole="button" onPress={onDelete} style={styles.delete}>
            <Text style={styles.deleteLabel}>Удалить кредит</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    padding: 20,
    gap: 14,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  section: {
    marginTop: 4,
    color: theme.ink,
    fontSize: 17,
    fontWeight: '700',
  },
  hint: {
    color: theme.muted,
    fontSize: 13,
    lineHeight: 18,
  },
  error: {
    color: theme.danger,
    fontSize: 13,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  switchText: {
    flex: 1,
    gap: 2,
  },
  switchTitle: {
    color: theme.ink,
    fontSize: 16,
    fontWeight: '600',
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
  previewLine: {
    color: theme.ink,
    fontSize: 15,
    lineHeight: 21,
    fontVariant: ['tabular-nums'],
  },
  delete: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  deleteLabel: {
    color: theme.danger,
    fontSize: 16,
    fontWeight: '600',
  },
});
