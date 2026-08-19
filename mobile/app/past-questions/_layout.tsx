import { Stack } from 'expo-router'; import { ThemedStack } from '@/components/ui/ThemedStack';
export default function PastQuestionsLayout() { return <ThemedStack>
  <Stack.Screen name="index" options={{ title: 'Past questions' }} /><Stack.Screen name="create" options={{ title: 'New past question', presentation: 'modal' }} />
  <Stack.Screen name="[id]" options={{ title: 'Past question' }} />
</ThemedStack>; }
