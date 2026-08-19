import { Stack } from 'expo-router';
import { useTheme } from '@/contexts/ThemeContext';

export default function AcademicAnnouncementsLayout() {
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
      <Stack.Screen name="index" options={{ title: 'Official announcements' }} />
      <Stack.Screen name="[id]" options={{ title: 'Official announcement' }} />
      <Stack.Screen name="create" options={{ title: 'Publish announcement' }} />
      <Stack.Screen name="schedule-change" options={{ title: 'Change schedule' }} />
    </Stack>
  );
}
