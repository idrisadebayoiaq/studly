import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { registerForPushNotifications } from '@/lib/notifications';
import { navigateFromNotification, type NotificationPayload } from '@/lib/notification-router';
import { sendWelcomePush } from '@/lib/welcome';

export function usePushNotifications() {
  const { user } = useAuth();
  const router = useRouter();
  const registered = useRef(false);
  const handledColdStart = useRef(false);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    if (!user || registered.current) return;
    registered.current = true;

    registerForPushNotifications(user.id)
      .then(async () => {
        // Server enforces once-only welcome via profiles.welcome_sent_at
        const name = user.user_metadata?.display_name as string | undefined;
        await sendWelcomePush(user.id, name);
      })
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    if (handledColdStart.current) return;
    handledColdStart.current = true;

    Notifications.getLastNotificationResponseAsync().then((response) => {
      if (!response) return;
      const data = response.notification.request.content.data as NotificationPayload;
      setTimeout(() => navigateFromNotification(router, data), 600);
    });
  }, [router]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as NotificationPayload;
      navigateFromNotification(router, data);
    });
    return () => sub.remove();
  }, [router]);
}
