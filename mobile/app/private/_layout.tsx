import { Stack } from 'expo-router';
import { useTheme } from '@/contexts/ThemeContext';

export default function PrivateLayout() {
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
      <Stack.Screen name="auth" options={{ title: 'Private Area', headerShown: true, presentation: 'modal' }} />
      <Stack.Screen name="index" options={{ title: 'Private' }} />
      <Stack.Screen name="note/create" options={{ title: 'Private Note', presentation: 'modal' }} />
      <Stack.Screen name="note/[id]" options={{ title: 'Note' }} />
      <Stack.Screen name="journal/create" options={{ title: 'Journal Entry', presentation: 'modal' }} />
      <Stack.Screen name="goal/create" options={{ title: 'Private Goal', presentation: 'modal' }} />
      <Stack.Screen name="personal/create" options={{ title: 'Personal Info', presentation: 'modal' }} />
      <Stack.Screen name="document/upload" options={{ title: 'Upload Document', presentation: 'modal' }} />
    </Stack>
  );
}
