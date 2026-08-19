import { Stack } from 'expo-router';
import { ThemedStack } from '@/components/ui/ThemedStack';

export default function GoalsLayout() {
  return (
    <ThemedStack>
      <Stack.Screen name="index" options={{ title: 'Goals' }} />
      <Stack.Screen name="create" options={{ title: 'New Goal', presentation: 'modal' }} />
    </ThemedStack>
  );
}
