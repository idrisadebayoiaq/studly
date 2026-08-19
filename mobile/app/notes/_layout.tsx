import { Stack } from 'expo-router';
import { ThemedStack } from '@/components/ui/ThemedStack';

export default function NotesLayout() {
  return (
    <ThemedStack>
      <Stack.Screen name="index" options={{ title: 'Notes' }} />
      <Stack.Screen name="create" options={{ title: 'New Note', presentation: 'modal' }} />
    </ThemedStack>
  );
}
