import { Stack } from 'expo-router';
import { ThemedStack } from '@/components/ui/ThemedStack';

export default function ExamsLayout() {
  return (
    <ThemedStack>
      <Stack.Screen name="index" options={{ title: 'Exams' }} />
      <Stack.Screen name="[id]" options={{ title: 'Personal exam' }} />
      <Stack.Screen name="official/[id]" options={{ title: 'Official exam' }} />
      <Stack.Screen name="create" options={{ title: 'New Exam', presentation: 'modal' }} />
    </ThemedStack>
  );
}
