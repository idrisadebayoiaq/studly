import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import NetInfo from '@react-native-community/netinfo';
import { useTheme } from '@/contexts/ThemeContext';
import { FontSize, Spacing } from '@/constants/theme';

export function OfflineBanner() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const sub = NetInfo.addEventListener((state) => {
      setOffline(!(state.isConnected && state.isInternetReachable !== false));
    });
    return () => sub();
  }, []);

  if (!offline) return null;

  return (
    <View style={[styles.banner, { backgroundColor: colors.warning, paddingTop: insets.top + Spacing.xs }]}>
      <Text style={[styles.text, { color: colors.onWarning }]}>You&apos;re offline — some features may be unavailable</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { paddingVertical: Spacing.sm, paddingHorizontal: Spacing.md, alignItems: 'center' },
  text: { fontSize: FontSize.sm, fontWeight: '600' },
});
