import { Stack } from 'expo-router';
import { useTheme } from '@/contexts/ThemeContext';

export default function ChatLayout() {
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
      <Stack.Screen name="new" options={{ title: 'New Message', presentation: 'modal' }} />
      <Stack.Screen name="group/create" options={{ title: 'New Group', presentation: 'modal' }} />
      <Stack.Screen name="group/[id]" options={{ title: 'Group Info' }} />
      <Stack.Screen name="[id]" options={{ title: 'Chat' }} />
    </Stack>
  );
}
