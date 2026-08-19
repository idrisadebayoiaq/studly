import { Stack } from 'expo-router';
import { useTheme } from '@/contexts/ThemeContext';

export default function ResultsLayout() {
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
      <Stack.Screen name="index" options={{ title: 'Academic Results' }} />
      <Stack.Screen name="create" options={{ title: 'Add Semester Result' }} />
      <Stack.Screen name="[id]" options={{ title: 'Result Details' }} />
      <Stack.Screen name="edit/[id]" options={{ title: 'Edit Result' }} />
      <Stack.Screen name="journey" options={{ title: 'Academic Journey' }} />
      <Stack.Screen name="report" options={{ title: 'Result Reports' }} />
    </Stack>
  );
}
