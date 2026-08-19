import { Stack } from 'expo-router';
import { useTheme } from '@/contexts/ThemeContext';

export default function InstitutionsLayout() {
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
      <Stack.Screen name="index" options={{ title: 'Institutions' }} />
      <Stack.Screen name="request" options={{ title: 'Request an institution' }} />
    </Stack>
  );
}
