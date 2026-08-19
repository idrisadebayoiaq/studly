import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

const OFFLINE_NOTIFICATION_ID = 'studly-offline-access';

let androidChannelReady = false;

async function ensureOfflineChannel() {
  if (Platform.OS !== 'android' || androidChannelReady) return;
  await Notifications.setNotificationChannelAsync('system', {
    name: 'System alerts',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 200, 100, 200],
  });
  androidChannelReady = true;
}

export async function showOfflineNotification() {
  if (Platform.OS === 'web') return;
  await ensureOfflineChannel();

  await Notifications.scheduleNotificationAsync({
    identifier: OFFLINE_NOTIFICATION_ID,
    content: {
      title: 'No internet access',
      body: 'You are offline. Some Studly features may not work until you reconnect.',
      sound: true,
      data: { type: 'offline' },
      ...(Platform.OS === 'android' ? { channelId: 'system' } : {}),
    },
    trigger: null,
  });
}

export async function isDeviceOffline(): Promise<boolean> {
  const NetInfo = await import('@react-native-community/netinfo');
  const state = await NetInfo.default.fetch();
  return !(state.isConnected && state.isInternetReachable !== false);
}
