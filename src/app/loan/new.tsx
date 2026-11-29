import { router, Stack } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { LoanForm } from '@/components/LoanForm';
import { useLoans } from '@/loans-context';
import { theme } from '@/theme';

export default function NewLoanScreen() {
  const { ready, addLoan } = useLoans();

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: 'Новый кредит' }} />
      {!ready ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={theme.accent} />
        </View>
      ) : (
        <LoanForm
          submitLabel="Сохранить"
          onSubmit={(draft) => {
            void addLoan(draft).then((id) => {
              router.replace({ pathname: '/loan/[id]', params: { id } });
            });
          }}
        />
      )}
    </View>
  );
}
