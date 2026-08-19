import { Alert, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { fetchAdminUsers } from '@/services/admin';
import { adminBanUser, adminRestoreUser } from '@/services/admin-moderation';
import { AdminPermissionGate } from '@/components/admin/AdminPermissionGate';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Avatar } from '@/components/ui/Avatar';
import { FontSize, Spacing } from '@/constants/theme';
import type { AdminProfile } from '@/types/admin';

export default function AdminUsersScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');

  const { data: users = [], refetch, isRefetching } = useQuery({
    queryKey: ['admin-users', search],
    queryFn: () => fetchAdminUsers(search),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['admin-users'] });

  const handleBan = (profile: AdminProfile, days?: number) => {
    Alert.prompt
      ? Alert.prompt(
          days ? `Temporary ban (${days} days)` : 'Suspend account',
          'Enter reason for the user:',
          async (reason) => {
            if (!reason?.trim()) return;
            try {
              await adminBanUser(user!.id, profile.id, reason.trim(), { temporaryDays: days });
              Alert.alert('Done', days ? `Banned for ${days} days.` : 'Account suspended.');
              invalidate();
            } catch (e) {
              Alert.alert('Error', e instanceof Error ? e.message : 'Failed');
            }
          }
        )
      : Alert.alert('Ban user', 'Enter reason in the next step', [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Continue',
            onPress: () =>
              adminBanUser(user!.id, profile.id, 'Policy violation', { temporaryDays: days }).then(invalidate),
          },
        ]);
  };

  const handleRestore = async (profile: AdminProfile) => {
    await adminRestoreUser(user!.id, profile.id);
    Alert.alert('Restored', 'Account is active again.');
    invalidate();
  };

  return (
    <AdminPermissionGate permission="users">
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}>
      <Input label="Search users" value={search} onChangeText={setSearch} placeholder="Name or username" />

      {users.map((profile) => (
        <Card key={profile.id} style={styles.row}>
          <Avatar uri={profile.avatar_url} name={profile.display_name} size={44} />
          <View style={styles.info}>
            <Text style={[styles.name, { color: colors.text }]}>{profile.display_name ?? 'Unnamed'}</Text>
            <Text style={[styles.sub, { color: colors.textSecondary }]}>
              @{profile.username ?? 'no-username'} · {profile.account_status}
            </Text>
            {profile.ban_reason ? (
              <Text style={[styles.ban, { color: colors.error }]} numberOfLines={1}>
                {profile.ban_reason}
                {profile.banned_until ? ` · until ${new Date(profile.banned_until).toLocaleDateString()}` : ''}
              </Text>
            ) : null}
          </View>
          <View style={styles.actions}>
            {profile.account_status !== 'active' ? (
              <Button title="Restore" variant="secondary" onPress={() => handleRestore(profile)} style={styles.actionBtn} />
            ) : (
              <>
                <Button title="7d ban" variant="outline" onPress={() => handleBan(profile, 7)} style={styles.actionBtn} />
                <Button title="Suspend" variant="danger" onPress={() => handleBan(profile)} style={styles.actionBtn} />
              </>
            )}
          </View>
        </Card>
      ))}
    </ScrollView>
    </AdminPermissionGate>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, gap: Spacing.md, paddingBottom: Spacing.xl },
  row: { gap: Spacing.md },
  info: { gap: 2 },
  name: { fontSize: FontSize.md, fontWeight: '700' },
  sub: { fontSize: FontSize.xs },
  ban: { fontSize: FontSize.xs, marginTop: 2 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  actionBtn: { minWidth: 88 },
});
