import { useEffect, useRef } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { usePrivateVault } from '@/contexts/PrivateVaultContext';

type Props = {
  children: React.ReactNode;
  enabled?: boolean;
  durationMs?: number;
};

/** Hidden long-press trigger — no visible UI hint (default: 2s on profile avatar). */
export function PrivateTrigger({ children, enabled = true, durationMs = 2000 }: Props) {
  const router = useRouter();
  const { settings } = usePrivateVault();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const triggerType = settings?.private_trigger_type ?? 'long_press';
  const triggerEnabled = enabled && triggerType === 'long_press';

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  if (!triggerEnabled) return <>{children}</>;

  return (
    <Pressable
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onPressIn={() => {
        timer.current = setTimeout(() => {
          router.push('/private/auth');
        }, durationMs);
      }}
      onPressOut={() => {
        if (timer.current) clearTimeout(timer.current);
      }}>
      <View>{children}</View>
    </Pressable>
  );
}
