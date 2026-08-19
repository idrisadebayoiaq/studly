import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useLayoutEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigation, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useActionMessage } from '@/contexts/ActionMessageContext';
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/services/notifications';
import { navigateFromNotification, type NotificationPayload } from '@/lib/notification-router';
import { Card } from '@/components/ui/Card';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { Spacing } from '@/constants/theme';

export default function NotificationsScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const navigation = useNavigation();
  const { colors, fontSize: fs } = useTheme();
  const { success, error: showError } = useActionMessage();
  const queryClient = useQueryClient();

  const { data: notifications = [], isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['notifications', user?.id],
    queryFn: () => fetchNotifications(user!.id),
    enabled: !!user,
  });

  const unreadCount = notifications.filter((n) => !n.read_at).length;

  const readMutation = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-unread'] });
    },
    onError: (e: Error) => showError('Could not update', e.message),
  });

  const readAllMutation = useMutation({
    mutationFn: () => markAllNotificationsRead(user!.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-unread'] });
      success('All caught up', 'All notifications marked as read');
    },
    onError: (e: Error) => showError('Could not update', e.message),
  });

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () =>
        unreadCount > 0 ? (
          <Pressable
            onPress={() => readAllMutation.mutate()}
            disabled={readAllMutation.isPending}
            style={{ paddingHorizontal: Spacing.sm }}>
            <Text style={{ color: colors.primary, fontWeight: '700', fontSize: fs.sm }}>
              Mark all read
            </Text>
          </Pressable>
        ) : null,
    });
  }, [navigation, unreadCount, colors.primary, fs.sm, readAllMutation]);

  const openNotification = (item: (typeof notifications)[0]) => {
    if (!item.read_at) readMutation.mutate(item.id);
    const payload: NotificationPayload = {
      type: item.type,
      ...(typeof item.data === 'object' && item.data !== null ? (item.data as NotificationPayload) : {}),
    };
    navigateFromNotification(router, payload);
  };

  if (isLoading) return <LoadingScreen />;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {unreadCount > 0 ? (
        <View style={[styles.banner, { backgroundColor: colors.surfaceSecondary, borderColor: colors.border }]}>
          <Text style={{ color: colors.text, fontSize: fs.sm, flex: 1 }}>
            {unreadCount} unread notification{unreadCount === 1 ? '' : 's'}
          </Text>
          <Pressable onPress={() => readAllMutation.mutate()} disabled={readAllMutation.isPending}>
            <Text style={{ color: colors.primary, fontWeight: '700', fontSize: fs.sm }}>Mark all as read</Text>
          </Pressable>
        </View>
      ) : null}

      <FlatList
        data={notifications}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={[styles.empty, { color: colors.textMuted, fontSize: fs.sm }]}>No notifications yet</Text>
        }
        renderItem={({ item }) => {
          const unread = !item.read_at;
          return (
            <Pressable
              onPress={() => openNotification(item)}
              onLongPress={() => {
                if (unread) readMutation.mutate(item.id);
              }}>
              <Card
                style={StyleSheet.flatten([
                  styles.card,
                  unread
                    ? { borderColor: colors.primary, backgroundColor: colors.surfaceSecondary }
                    : { opacity: 0.85 },
                ])}>
                <View style={styles.row}>
                  <View style={[styles.dot, { backgroundColor: unread ? colors.primary : 'transparent' }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.title, { color: colors.text, fontSize: fs.md }]}>{item.title}</Text>
                    <Text style={[styles.body, { color: colors.textSecondary, fontSize: fs.sm }]}>{item.body}</Text>
                    <View style={styles.metaRow}>
                      <Text style={[styles.time, { color: colors.textMuted, fontSize: fs.xs }]}>
                        {new Date(item.created_at).toLocaleString()}
                      </Text>
                      {unread ? (
                        <Pressable
                          onPress={(e) => {
                            e.stopPropagation?.();
                            readMutation.mutate(item.id);
                          }}
                          hitSlop={8}>
                          <Text style={{ color: colors.primary, fontWeight: '700', fontSize: fs.xs }}>Mark as read</Text>
                        </Pressable>
                      ) : (
                        <Text style={{ color: colors.textMuted, fontSize: fs.xs }}>Read</Text>
                      )}
                    </View>
                  </View>
                </View>
              </Card>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginHorizontal: Spacing.md,
    marginTop: Spacing.sm,
    padding: Spacing.md,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  list: { padding: Spacing.md, paddingBottom: Spacing.xl },
  card: { marginBottom: Spacing.sm },
  row: { flexDirection: 'row', gap: Spacing.sm },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 6 },
  title: { fontWeight: '700' },
  body: { marginTop: 4 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  time: {},
  empty: { textAlign: 'center', marginTop: 80 },
});
