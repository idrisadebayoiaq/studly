import { Stack } from 'expo-router';
import { useTheme } from '@/contexts/ThemeContext';

export default function PostLayout() {
  const { colors } = useTheme();
  return (
    <Stack screenOptions={{ headerStyle: { backgroundColor: colors.background }, headerTintColor: colors.primary, headerTitleStyle: { fontWeight: '700', color: colors.text }, headerShadowVisible: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Screen name="create" options={{ title: 'Create Post', presentation: 'modal' }} />
      <Stack.Screen name="[id]" options={{ title: 'Post' }} />
    </Stack>
  );
}
