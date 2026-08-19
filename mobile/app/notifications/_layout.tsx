import { Stack } from 'expo-router';
import { ThemedStack } from '@/components/ui/ThemedStack';

export default function NotificationsLayout() {
  return (
    <ThemedStack>
      <Stack.Screen name="index" options={{ title: 'Notifications' }} />
    </ThemedStack>
  );
}
