import { Stack } from 'expo-router';
import { useTheme } from '@/contexts/ThemeContext';

export default function AnnouncementsLayout() {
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
      <Stack.Screen name="index" options={{ title: 'From Studly Team' }} />
      <Stack.Screen name="[id]" options={{ title: 'Announcement' }} />
    </Stack>
  );
}
