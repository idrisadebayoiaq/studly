import { Stack } from 'expo-router';
import { ThemedStack } from '@/components/ui/ThemedStack';

export default function TasksLayout() {
  return (
    <ThemedStack>
      <Stack.Screen name="index" options={{ title: 'Tasks' }} />
      <Stack.Screen name="[id]" options={{ title: 'Task details' }} />
      <Stack.Screen name="create" options={{ title: 'New Task', presentation: 'modal' }} />
    </ThemedStack>
  );
}
