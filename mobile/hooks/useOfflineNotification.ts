import { useEffect, useRef } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { isDeviceOffline, showOfflineNotification } from '@/lib/offline-notifications';

/** Shows a local push notification when the user opens Studly without internet. */
export function useOfflineNotification() {
  const offlineNotified = useRef(false);

  useEffect(() => {
    const maybeNotify = async () => {
      const offline = await isDeviceOffline();
      if (offline && !offlineNotified.current) {
        offlineNotified.current = true;
        await showOfflineNotification();
      }
      if (!offline) {
        offlineNotified.current = false;
      }
    };

    maybeNotify();

    const netSub = NetInfo.addEventListener((state) => {
      const offline = !(state.isConnected && state.isInternetReachable !== false);
      if (!offline) offlineNotified.current = false;
    });

    const appSub = AppState.addEventListener('change', (status: AppStateStatus) => {
      if (status === 'active') maybeNotify();
    });

    return () => {
      netSub();
      appSub.remove();
    };
  }, []);
}
