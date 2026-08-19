import { Stack } from 'expo-router';
import { ThemedStack } from '@/components/ui/ThemedStack';

export default function CoursesLayout() {
  return (
    <ThemedStack>
      <Stack.Screen name="index" options={{ title: 'Courses' }} />
      <Stack.Screen name="create" options={{ title: 'New Course', presentation: 'modal' }} />
      <Stack.Screen name="join" options={{ title: 'Join Course' }} />
      <Stack.Screen name="[id]" options={{ title: 'Course' }} />
    </ThemedStack>
  );
}
