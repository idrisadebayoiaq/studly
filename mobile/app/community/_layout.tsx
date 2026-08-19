import { Stack } from 'expo-router';
import { useTheme } from '@/contexts/ThemeContext';

export default function CommunityLayout() {
  const { colors } = useTheme();
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.primary,
        headerTitleStyle: { fontWeight: '700', color: colors.text },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.background },
      }}>
      <Stack.Screen name="[id]" options={{ title: 'Community' }} />
      <Stack.Screen name="discover" options={{ title: 'Browse Communities' }} />
      <Stack.Screen name="create" options={{ title: 'Create Community', presentation: 'modal' }} />
      <Stack.Screen name="edit/[id]" options={{ title: 'Edit Community', presentation: 'modal' }} />
    </Stack>
  );
}
