import { Stack } from 'expo-router';
import { useTheme } from '@/contexts/ThemeContext';

export default function AcademicCommunityLayout() {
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
      <Stack.Screen name="index" options={{ title: 'Academic community' }} />
      <Stack.Screen name="[id]" options={{ title: 'Discussions' }} />
      <Stack.Screen name="create" options={{ title: 'Start discussion' }} />
    </Stack>
  );
}
