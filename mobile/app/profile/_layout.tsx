import { Stack } from 'expo-router';
import { ThemedStack } from '@/components/ui/ThemedStack';

export default function ProfileLayout() {
  return (
    <ThemedStack>
      <Stack.Screen name="edit" options={{ title: 'Edit Profile', presentation: 'modal' }} />
    </ThemedStack>
  );
}
