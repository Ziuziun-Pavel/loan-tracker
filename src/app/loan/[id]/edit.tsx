import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Alert, Text, View } from 'react-native';

import { LoanForm } from '@/components/LoanForm';
import { useLoans } from '@/loans-context';
import { theme } from '@/theme';

function paramId(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default function EditLoanScreen() {
  const { id: rawId } = useLocalSearchParams<{ id: string }>();
  const id = paramId(rawId);
  const { loans, ready, updateLoan, deleteLoan } = useLoans();
  const loan = loans.find((item) => item.id === id);

  const confirmDelete = () => {
    if (!loan) return;
    Alert.alert('Удалить кредит?', `«${loan.name}» и его история платежей исчезнут с телефона.`, [
      { text: 'Оставить', style: 'cancel' },
      {
        text: 'Удалить',
        style: 'destructive',
        onPress: () => {
          void deleteLoan(loan.id).then(() => router.replace('/'));
        },
      },
    ]);
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Stack.Screen options={{ title: 'Условия' }} />
      {!ready || !loan ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          {ready ? <Text style={{ color: theme.muted }}>Кредит не найден</Text> : <ActivityIndicator color={theme.accent} />}
        </View>
      ) : (
        <LoanForm
          initial={loan}
          submitLabel="Сохранить"
          onSubmit={(draft) => {
            void updateLoan({ ...loan, ...draft, earlyRepayments: loan.earlyRepayments }).then(() => router.back());
          }}
          onDelete={confirmDelete}
        />
      )}
    </View>
  );
}
