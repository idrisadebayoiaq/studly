import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useTheme } from '@/contexts/ThemeContext';
import { useAdmin } from '@/hooks/useAdmin';
import { LoadingScreen } from '@/components/ui/LoadingScreen';

export default function AdminLayout() {
  const { colors } = useTheme();
  const router = useRouter();
  const { isAdmin, loading } = useAdmin();

  useEffect(() => {
    if (!loading && !isAdmin) router.replace('/(tabs)');
  }, [loading, isAdmin, router]);

  if (loading) return <LoadingScreen />;

  if (!isAdmin) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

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
      <Stack.Screen name="index" options={{ title: 'Admin Dashboard' }} />
      <Stack.Screen name="announcements/index" options={{ title: 'Announcements' }} />
      <Stack.Screen name="announcements/create" options={{ title: 'New Announcement' }} />
      <Stack.Screen name="announcements/[id]" options={{ title: 'Announcement' }} />
      <Stack.Screen name="appeals" options={{ title: 'Account Appeals' }} />
      <Stack.Screen name="moderation" options={{ title: 'Moderation Queue' }} />
      <Stack.Screen name="users" options={{ title: 'User Management' }} />
      <Stack.Screen name="institutions" options={{ title: 'Institution Requests' }} />
      <Stack.Screen name="reports/index" options={{ title: 'Reports' }} />
      <Stack.Screen name="reports/[id]" options={{ title: 'Report Detail' }} />
      <Stack.Screen name="audit" options={{ title: 'Audit Logs' }} />
      <Stack.Screen name="team" options={{ title: 'Admin Team' }} />
    </Stack>
  );
}
