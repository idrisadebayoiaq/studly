import { Stack } from 'expo-router';
import { useTheme } from '@/contexts/ThemeContext';

export default function SettingsLayout() {
  const { colors } = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: true,
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.primary,
        headerTitleStyle: { fontWeight: '700', color: colors.text },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.background },
      }}>
      <Stack.Screen name="index" options={{ title: 'Settings' }} />
      <Stack.Screen name="security" options={{ title: 'Security' }} />
      <Stack.Screen name="academic-access" options={{ title: 'Academic access' }} />
      <Stack.Screen name="privacy" options={{ title: 'Privacy Policy' }} />
      <Stack.Screen name="terms" options={{ title: 'Terms of Service' }} />
      <Stack.Screen name="support" options={{ title: 'Support' }} />
      <Stack.Screen name="appeal" options={{ title: 'Account Appeal' }} />
      <Stack.Screen name="guidelines" options={{ title: 'Community Guidelines' }} />
      <Stack.Screen name="data" options={{ title: 'Data & Privacy' }} />
      <Stack.Screen name="about" options={{ title: 'About Studly' }} />
      <Stack.Screen name="notifications" options={{ title: 'Notification preferences' }} />
      <Stack.Screen name="privacy-controls" options={{ title: 'Privacy controls' }} />
      <Stack.Screen name="blocked" options={{ title: 'Muted & blocked' }} />
    </Stack>
  );
}
