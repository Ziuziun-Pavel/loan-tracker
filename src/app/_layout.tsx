import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { LoansProvider } from '@/loans-context';
import { theme } from '@/theme';

export default function RootLayout() {
  return (
    <LoansProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShadowVisible: false,
          headerStyle: { backgroundColor: theme.bg },
          headerTintColor: theme.ink,
          headerTitleStyle: { fontWeight: '600', fontSize: 17 },
          contentStyle: { backgroundColor: theme.bg },
        }}
      />
    </LoansProvider>
  );
}
