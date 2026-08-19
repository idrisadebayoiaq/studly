import { Stack } from 'expo-router';
import { useTheme } from '@/contexts/ThemeContext';

export default function FinanceLayout() {
  const { colors } = useTheme();

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.primary,
        headerTitleStyle: { color: colors.text, fontWeight: '700' },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.background },
      }}>
      <Stack.Screen name="index" options={{ title: 'Finance' }} />
      <Stack.Screen name="create" options={{ title: 'Add Expense' }} />
      <Stack.Screen name="[id]" options={{ title: 'Expense Details' }} />
      <Stack.Screen name="reports" options={{ title: 'Finance Reports' }} />
      <Stack.Screen name="share" options={{ title: 'Share Report' }} />
      <Stack.Screen name="settings" options={{ title: 'Finance Settings' }} />
    </Stack>
  );
}
