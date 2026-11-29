import { router, Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LoanCard } from '@/components/LoanCard';
import { PrimaryButton } from '@/components/PrimaryButton';
import { buildPaymentsCalendar, calendarEventCount } from '@/domain/calendar';
import { todayISO } from '@/domain/dates';
import { formatDaysUntil, formatFullDate, formatInMonth, formatMoney, formatMonths, plural } from '@/domain/format';
import { sortLoans, summarize } from '@/domain/portfolio';
import { useLoans } from '@/loans-context';
import { isInstalledApp, pickTextFile, shareTextFile } from '@/phone-files';
import { parseLoansBackup } from '@/storage';
import { theme } from '@/theme';

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { loans, ready, notificationsAllowed, replaceLoans } = useLoans();
  const [installed, setInstalled] = useState(false);
  const today = todayISO();
  const rows = sortLoans(loans, today);
  const summary = summarize(rows);
  const remindersOn = loans.some((loan) => loan.remindOnPaymentDay || (loan.remindDaysBefore ?? 0) > 0);
  const onWeb = Platform.OS === 'web';

  useEffect(() => {
    if (!onWeb) return;
    setInstalled(isInstalledApp());
  }, [onWeb]);

  const saveCopy = async () => {
    try {
      await shareTextFile(`kredity-${today}.json`, 'application/json', JSON.stringify(loans, null, 2));
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      Alert.alert('Не удалось сохранить копию');
    }
  };

  const loadCopy = async () => {
    try {
      const raw = await pickTextFile();
      const next = parseLoansBackup(raw);
      if (!next) {
        Alert.alert('Этот файл не является копией кредитов');
        return;
      }
      Alert.alert('Заменить кредиты копией?', `В файле ${next.length} ${plural(next.length, 'кредит', 'кредита', 'кредитов')}.`, [
        { text: 'Отмена', style: 'cancel' },
        { text: 'Заменить', style: 'destructive', onPress: () => void replaceLoans(next) },
      ]);
    } catch (error) {
      if (error instanceof Error && error.message === 'cancel') return;
      Alert.alert('Не удалось прочитать файл');
    }
  };

  const addToCalendar = async () => {
    const ics = buildPaymentsCalendar(loans, today);
    if (calendarEventCount(ics) === 0) {
      Alert.alert('Предстоящих платежей нет');
      return;
    }
    try {
      await shareTextFile('platezhi.ics', 'text/calendar', ics);
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      Alert.alert('Не удалось открыть календарь');
    }
  };

  return (
    <View style={styles.flex}>
      <Stack.Screen
        options={{
          title: 'Кредиты',
          headerRight: () => (
            <Pressable accessibilityRole="button" hitSlop={12} onPress={() => router.push('/loan/new')}>
              <Text style={styles.add}>Добавить</Text>
            </Pressable>
          ),
        }}
      />
      {!ready ? (
        <View style={styles.center}>
          <ActivityIndicator color={theme.accent} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 28 }]}>
          {onWeb && !installed ? (
            <View style={styles.banner}>
              <Text style={styles.bannerText}>
                В Safari нажмите «Поделиться», затем «На экран Домой». После этого «Кредиты» открываются с иконки без
                компьютера и без сети.
              </Text>
            </View>
          ) : null}
          {onWeb && installed ? (
            <Text style={styles.note}>Данные хранятся на этом iPhone. Сохраните копию, прежде чем чистить Safari.</Text>
          ) : null}
          {!onWeb && notificationsAllowed === false && remindersOn ? (
            <View style={styles.banner}>
              <Text style={styles.bannerText}>
                Напоминания не придут: уведомления запрещены. Разрешите их в настройках iOS для «Кредиты».
              </Text>
            </View>
          ) : null}

          {rows.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>Пока пусто</Text>
              <Text style={styles.emptyText}>
                Добавьте квартиру и кухню, а машину — когда возьмёте кредит. Приложение посчитает остаток, следующий
                платёж и сколько ещё осталось по времени.
              </Text>
              <PrimaryButton label="Добавить кредит" onPress={() => router.push('/loan/new')} />
            </View>
          ) : (
            <>
              <View style={styles.hero}>
                <Text style={styles.heroLabel}>Осталось выплатить</Text>
                <Text style={styles.heroValue}>{formatMoney(summary.balance)}</Text>
                <Text style={styles.heroMeta}>
                  {summary.activeCount === 0
                    ? 'Все кредиты закрыты'
                    : `${summary.activeCount} ${plural(summary.activeCount, 'кредит', 'кредита', 'кредитов')} ещё ${
                        summary.activeCount % 10 === 1 && summary.activeCount % 100 !== 11 ? 'открыт' : 'открыты'
                      }`}
                </Text>
              </View>

              {summary.next ? (
                <View style={styles.panel}>
                  <Text style={styles.panelLabel}>Ближайший платёж</Text>
                  <Text style={styles.panelValue}>{formatMoney(summary.next.amount)}</Text>
                  <Text style={styles.panelMeta}>
                    {formatFullDate(summary.next.date)} · {formatDaysUntil(today, summary.next.date)}
                  </Text>
                  <Text style={styles.panelMeta}>{summary.next.parts.map((part) => part.name).join(', ')}</Text>
                </View>
              ) : null}

              {summary.longest ? (
                <Text style={styles.longest}>
                  Дольше всего ещё платить по «{summary.longest.name}»: {formatMonths(summary.longest.monthsLeft)},
                  закрытие {formatInMonth(summary.longest.payoffDate)}
                </Text>
              ) : null}

              <View style={styles.list}>
                {rows.map((row) => (
                  <LoanCard
                    key={row.loan.id}
                    loan={row.loan}
                    forecast={row.forecast}
                    onPress={() => router.push({ pathname: '/loan/[id]', params: { id: row.loan.id } })}
                  />
                ))}
              </View>
            </>
          )}

          {onWeb ? (
            <View style={styles.tools}>
              {rows.length > 0 ? (
                <Pressable accessibilityRole="button" onPress={() => void addToCalendar()} style={styles.tool}>
                  <Text style={styles.toolLabel}>Платежи в календарь</Text>
                </Pressable>
              ) : null}
              <Pressable accessibilityRole="button" onPress={() => void saveCopy()} style={styles.tool}>
                <Text style={styles.toolLabel}>Сохранить копию</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => void loadCopy()} style={styles.tool}>
                <Text style={styles.toolLabel}>Загрузить копию</Text>
              </Pressable>
            </View>
          ) : null}
        </ScrollView>
      )}
    </View>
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
    gap: 16,
  },
  add: {
    color: theme.accent,
    fontSize: 17,
    fontWeight: '600',
  },
  banner: {
    backgroundColor: '#F8EBD9',
    borderRadius: 14,
    padding: 12,
  },
  bannerText: {
    color: '#6B4A1B',
    fontSize: 14,
    lineHeight: 19,
  },
  hero: {
    gap: 4,
  },
  heroLabel: {
    color: theme.muted,
    fontSize: 14,
    fontWeight: '600',
  },
  heroValue: {
    color: theme.ink,
    fontSize: 36,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  heroMeta: {
    color: theme.muted,
    fontSize: 14,
  },
  panel: {
    backgroundColor: theme.accent,
    borderRadius: 18,
    padding: 16,
    gap: 4,
  },
  panelLabel: {
    color: '#D7EFE7',
    fontSize: 13,
    fontWeight: '600',
  },
  panelValue: {
    color: theme.white,
    fontSize: 28,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  panelMeta: {
    color: '#F4FFFB',
    fontSize: 15,
  },
  longest: {
    color: theme.ink,
    fontSize: 15,
    lineHeight: 21,
  },
  list: {
    gap: 12,
  },
  note: {
    color: theme.muted,
    fontSize: 14,
    lineHeight: 20,
  },
  tools: {
    gap: 8,
  },
  tool: {
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: theme.card,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  toolLabel: {
    color: theme.ink,
    fontSize: 16,
    fontWeight: '600',
  },
  empty: {
    gap: 14,
    paddingTop: 24,
  },
  emptyTitle: {
    color: theme.ink,
    fontSize: 28,
    fontWeight: '700',
  },
  emptyText: {
    color: theme.muted,
    fontSize: 16,
    lineHeight: 22,
  },
});
