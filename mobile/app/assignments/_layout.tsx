import { Stack } from 'expo-router';
import { ThemedStack } from '@/components/ui/ThemedStack';

export default function AssignmentsLayout() {
  return <ThemedStack>
    <Stack.Screen name="index" options={{ title: 'Assignments' }} />
    <Stack.Screen name="[id]" options={{ title: 'Assignment details' }} />
  </ThemedStack>;
}
