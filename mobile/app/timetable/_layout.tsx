import { Stack } from 'expo-router';
import { useTheme } from '@/contexts/ThemeContext';

export default function TimetableLayout() {
  const { colors } = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: true,
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.primary,
        headerTitleStyle: { fontWeight: '700', color: colors.text },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.background },
      }}>
      <Stack.Screen name="method" options={{ title: 'Add Timetable' }} />
      <Stack.Screen name="manual" options={{ title: 'Manual Entry' }} />
      <Stack.Screen name="import" options={{ title: 'Import File' }} />
      <Stack.Screen name="scan" options={{ title: 'Scan Timetable' }} />
      <Stack.Screen name="review" options={{ title: 'Review & Confirm' }} />
      <Stack.Screen name="index" options={{ title: 'My Timetable' }} />
    </Stack>
  );
}
