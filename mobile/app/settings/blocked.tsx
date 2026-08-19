import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import {
  fetchBlockedUsers,
  fetchMutedUsers,
  unblockUser,
  unmuteUser,
} from '@/services/social';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Spacing } from '@/constants/theme';

export default function BlockedMutedScreen() {
  const { user } = useAuth();
  const { colors, fontSize: fs } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data: muted = [], refetch: refetchMuted, isRefetching: muteRefreshing } = useQuery({
    queryKey: ['muted', user?.id],
    queryFn: () => fetchMutedUsers(user!.id),
    enabled: !!user,
  });

  const { data: blocked = [], refetch: refetchBlocked, isRefetching: blockRefreshing } = useQuery({
    queryKey: ['blocked', user?.id],
    queryFn: () => fetchBlockedUsers(user!.id),
    enabled: !!user,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['muted'] });
    queryClient.invalidateQueries({ queryKey: ['blocked'] });
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={muteRefreshing || blockRefreshing}
          onRefresh={() => {
            refetchMuted();
            refetchBlocked();
          }}
          tintColor={colors.primary}
        />
      }>
      <Text style={[styles.section, { color: colors.textMuted, fontSize: fs.xs }]}>Muted</Text>
      {muted.length === 0 ? (
        <Text style={{ color: colors.textSecondary, fontSize: fs.sm }}>Nobody muted</Text>
      ) : (
        muted.map((m: any) => (
          <Card key={m.muted_id} style={styles.row}>
            <Pressable style={styles.user} onPress={() => router.push(`/user/${m.muted_id}`)}>
              <Avatar uri={m.profiles?.avatar_url} name={m.profiles?.display_name} size={40} />
              <Text style={{ color: colors.text, fontWeight: '600', fontSize: fs.sm, flex: 1 }}>
                {m.profiles?.display_name ?? 'User'}
              </Text>
            </Pressable>
            <Button title="Unmute" variant="secondary" onPress={() => unmuteUser(user!.id, m.muted_id).then(invalidate)} />
          </Card>
        ))
      )}

      <Text style={[styles.section, { color: colors.textMuted, fontSize: fs.xs }]}>Blocked</Text>
      {blocked.length === 0 ? (
        <Text style={{ color: colors.textSecondary, fontSize: fs.sm }}>Nobody blocked</Text>
      ) : (
        blocked.map((b: any) => (
          <Card key={b.blocked_id} style={styles.row}>
            <View style={styles.user}>
              <Avatar uri={b.profiles?.avatar_url} name={b.profiles?.display_name} size={40} />
              <Text style={{ color: colors.text, fontWeight: '600', fontSize: fs.sm, flex: 1 }}>
                {b.profiles?.display_name ?? 'User'}
              </Text>
            </View>
            <Button title="Unblock" variant="secondary" onPress={() => unblockUser(user!.id, b.blocked_id).then(invalidate)} />
          </Card>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, gap: Spacing.md, paddingBottom: Spacing.xl },
  section: { fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginTop: Spacing.sm },
  row: { gap: Spacing.sm },
  user: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
});
