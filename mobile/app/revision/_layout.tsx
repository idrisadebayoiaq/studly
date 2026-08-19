import { Stack } from 'expo-router';
import { ThemedStack } from '@/components/ui/ThemedStack';
export default function RevisionLayout() { return <ThemedStack>
  <Stack.Screen name="index" options={{ title: 'Revision plans' }} />
  <Stack.Screen name="create" options={{ title: 'New revision plan', presentation: 'modal' }} />
  <Stack.Screen name="[id]" options={{ title: 'Revision plan' }} />
</ThemedStack>; }
